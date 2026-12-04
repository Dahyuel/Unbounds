import { createHash, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { Queue, createPostgresBackend } from 'bullmq';
import IORedis from 'ioredis';

const backend = process.env.PROBE_BACKEND;
if (!['redis', 'postgres'].includes(backend)) throw new Error('PROBE_BACKEND must be redis or postgres');
const count = Number(process.env.PROBE_COUNT ?? 100);
if (!Number.isInteger(count) || count < 1 || count > 1000) throw new Error('PROBE_COUNT must be 1..1000');
const connection = backend === 'redis' ? process.env.REDIS_URL : process.env.DATABASE_URL;
if (!connection) throw new Error(`missing connection for ${backend}`);
const queueName = `day12-probe-${backend}-${randomUUID()}`;
const temp = `/tmp/${queueName}`;
const ready = `${temp}.ready`;
const receiptsPath = `${temp}.jsonl`;
const address = new URL(connection);
if (!['127.0.0.1', 'localhost', '[::1]'].includes(address.hostname)) {
  throw new Error('Synthetic probe only accepts a loopback test service');
}
let queue, redis, worker, failed;

const percentile = (values, p) => values.length ? values.slice().sort((a,b)=>a-b)[Math.min(values.length-1, Math.ceil(p*values.length)-1)] : null;
const started = performance.now();
try {
  if (backend === 'postgres') {
    queue = new Queue(queueName, { connection: { connectionString: connection, migrate: true } }, createPostgresBackend);
  } else {
    redis = new IORedis(connection, { maxRetriesPerRequest: null });
    redis.on('error', () => { failed = new Error('Redis connection error'); });
    queue = new Queue(queueName, { connection: redis });
  }
  // Initialize the isolated queue/schema before either client consumes jobs.
  queue.on('error', () => { failed = new Error('Queue connection error'); });
  await queue.waitUntilReady();
  await queue.getJobCounts('waiting');
  worker = spawn('python', ['scripts/day12-queue-probe/worker.py'], {
    stdio: ['ignore', 'inherit', 'inherit'],
    env: { ...process.env, PROBE_BACKEND: backend, PROBE_COUNT: String(count),
      PROBE_QUEUE: queueName, PROBE_CONNECTION: connection, PROBE_READY: ready, PROBE_RECEIPTS: receiptsPath }
  });
  worker.on('error', error => { failed = error; });
  worker.on('exit', (code, signal) => { if (code !== 0) failed = new Error(`Python worker exited code=${code} signal=${signal}`); });
  const readyUntil = Date.now() + 60_000;
  while (Date.now() < readyUntil) {
    if (failed) throw failed;
    try { await readFile(ready, 'utf8'); break; } catch { await delay(100); }
  }
  if (Date.now() >= readyUntil) throw new Error('worker readiness timeout (60s)');
  const items = Array.from({ length: count }, (_, sequence) => {
    const id = randomUUID();
    const digest = createHash('sha256').update(`${sequence}:${id}:day12-probe`).digest('hex');
    return { name: 'synthetic-numbered-job', data: { sequence, id, digest }, opts: { jobId: id, attempts: 1 } };
  });
  const enqueueStart = performance.now();
  await queue.addBulk(items);
  const enqueueMs = performance.now() - enqueueStart;
  const deadline = Date.now() + 120_000;
  let counts;
  while (Date.now() < deadline) {
    counts = await queue.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed');
    if (counts.completed === count || failed) break;
    await delay(250);
  }
  if (failed) throw failed;
  if (counts?.completed !== count) throw new Error(`completion timeout/count mismatch: ${JSON.stringify(counts)}`);
  const jobs = await queue.getJobs(['completed'], 0, count - 1);
  const jobIds = new Set(jobs.map(job => job.id));
  const receipts = (await readFile(receiptsPath, 'utf8')).trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
  const receiptIds = receipts.map(row => row.id);
  const idCounts = receiptIds.reduce((map, id) => map.set(id, (map.get(id) ?? 0) + 1), new Map());
  const duplicateReceipts = [...idCounts.values()].filter(n => n > 1).reduce((a, n) => a + n - 1, 0);
  const missingReceipts = items.filter(item => !idCounts.has(item.data.id)).length;
  const unexpectedReceipts = receiptIds.filter(id => !items.some(item => item.data.id === id)).length;
  const wrongDigests = receipts.filter(row => {
    const item = items.find(candidate => candidate.data.id === row.id);
    return !item || row.digest !== item.data.digest;
  }).length;
  const startLatencies = jobs.map(job => Math.max(0, job.processedOn - job.timestamp));
  const totalMs = performance.now() - started;
  const report = { backend, queueName, bullmqNode: '6.7.12', bullmqPython: '3.7.0', jobsEnqueued: items.length,
    completed: counts.completed, failed: counts.failed, completedReadback: jobs.length,
    distinctCompletedIds: jobIds.size, receiptCount: receipts.length, duplicateReceipts,
    missingReceipts, unexpectedReceipts, wrongDigests, enqueueMs: +enqueueMs.toFixed(2),
    elapsedMs: +totalMs.toFixed(2), jobsPerSecond: +(count / (totalMs / 1000)).toFixed(2),
    enqueueToStartMs: { p50: percentile(startLatencies, .50), p95: percentile(startLatencies, .95) },
    workerExitCode: worker.exitCode };
  console.log(`PROBE_RESULT ${JSON.stringify(report)}`);
  if (process.env.PROBE_REPORT) await writeFile(process.env.PROBE_REPORT, JSON.stringify(report, null, 2)+'\n', { mode: 0o600 });
  if (counts.failed || jobs.length !== count || jobIds.size !== count || receipts.length !== count || duplicateReceipts || missingReceipts || unexpectedReceipts || wrongDigests) {
    throw new Error('identity, uniqueness, digest, or completed-job acceptance check failed');
  }
} catch (error) {
  console.error(`PROBE_ERROR backend=${backend} class=${error?.name ?? 'unknown'} message=${String(error?.message ?? '').replaceAll(connection, '[connection]')}`);
  if (process.env.PROBE_REPORT) await writeFile(process.env.PROBE_REPORT,
    JSON.stringify({ backend, status: 'failed', errorClass: error?.name ?? 'unknown' })+'\n', { mode: 0o600 });
  worker?.kill('SIGTERM');
  process.exitCode = 1;
} finally {
  if (worker && worker.exitCode === null) {
    worker.kill('SIGTERM');
    await Promise.race([new Promise(resolve => worker.once('exit', resolve)), delay(5000)]);
  }
  try { await queue?.close(); } catch { process.exitCode = 1; }
  redis?.disconnect();
  await rm(ready, { force: true });
  await rm(receiptsPath, { force: true });
  // Queue name is unique per invocation. Do not delete it here: retained state is
  // available to getJobs/counts until the ephemeral service is discarded.
}
