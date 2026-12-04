import { createHash, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { Queue, createPostgresBackend } from 'bullmq';
import IORedis from 'ioredis';

// Small, synthetic-only recovery check. Both stages are bounded by watchdogs;
// the queue backend itself is the only place pending jobs survive the restart.
const backend = process.env.PROBE_BACKEND;
if (!['redis', 'postgres'].includes(backend)) throw new Error('PROBE_BACKEND must be redis or postgres');
const connection = backend === 'redis' ? process.env.REDIS_URL : process.env.DATABASE_URL;
if (!connection) throw new Error(`missing connection for ${backend}`);
const address = new URL(connection);
if (!['127.0.0.1', 'localhost', '[::1]'].includes(address.hostname)) throw new Error('loopback-only test service required');
const total = 12;
const queueName = `day12-recovery-${backend}-${randomUUID()}`;
const prefix = `/tmp/${queueName}`;
const ready = `${prefix}.ready`, holdStarted = `${prefix}.hold`, receiptsPath = `${prefix}.jsonl`;
let queue, redis, active;
const children = new Set();
const startWorker = (mode) => {
  const child = spawn('python', ['scripts/day12-queue-probe/durability_worker.py'], {
    stdio: ['ignore', 'inherit', 'inherit'],
    env: { ...process.env, PROBE_BACKEND: backend, PROBE_QUEUE: queueName,
      PROBE_CONNECTION: connection, PROBE_READY: ready, PROBE_HOLD: holdStarted,
      PROBE_RECEIPTS: receiptsPath, PROBE_MODE: mode, PROBE_TOTAL: String(total) }
  });
  children.add(child);
  child.on('exit', () => children.delete(child));
  return child;
};
const fail = (message) => { throw new Error(message); };
const waitFor = async (predicate, ms, message) => {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (await predicate()) return;
    await delay(100);
  }
  fail(message);
};
const waitReady = async () => waitFor(async () => {
  try { await readFile(ready); return true; } catch { return false; }
}, 30_000, 'worker readiness timeout (30s)');
const gracefulStop = async (child) => {
  if (child.exitCode !== null) return;
  child.kill('SIGTERM');
  await Promise.race([
    new Promise((resolve) => child.once('exit', resolve)),
    delay(10_000, undefined, { ref: false }).then(() => fail('worker graceful-shutdown timeout (10s)'))
  ]);
  if (child.exitCode !== 0) fail(`worker shutdown exit code ${child.exitCode}`);
};

try {
  if (backend === 'postgres') {
    queue = new Queue(queueName, { connection: { connectionString: connection, migrate: true } }, createPostgresBackend);
  } else {
    redis = new IORedis(connection, { maxRetriesPerRequest: null });
    queue = new Queue(queueName, { connection: redis });
  }
  await queue.waitUntilReady();
  await queue.getJobCounts('waiting');
  const items = Array.from({ length: total }, (_, sequence) => {
    const id = randomUUID();
    return { name: sequence === total - 1 ? 'synthetic-retry-once' : sequence === 0 ? 'synthetic-hold' : 'synthetic-pending-job',
      data: { sequence, id, digest: createHash('sha256').update(`${sequence}:${id}:day12-recovery`).digest('hex') },
      opts: { jobId: id, attempts: sequence === total - 1 ? 2 : 1,
        ...(sequence === total - 1 ? { backoff: { type: 'fixed', delay: 250 } } : {}) } };
  });
  // Submit the held job before the rest so the experiment is not dependent
  // on a backend's tie-breaking when timestamps in the same bulk coincide.
  await queue.addBulk(items.slice(0, 1));
  active = startWorker('drain-one');
  await waitReady();
  await waitFor(async () => { try { await readFile(holdStarted); return true; } catch { return false; } },
    30_000, 'first-job hold marker timeout (30s)');
  await queue.addBulk(items.slice(1));
  const queued = await queue.getJobCounts('waiting', 'active');
  if (queued.waiting !== total - 1 || queued.active !== 1) {
    fail(`expected one active and ${total - 1} pending jobs before shutdown: ${JSON.stringify(queued)}`);
  }
  await gracefulStop(active);
  active = null;
  const afterRestart = await queue.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed');
  if (afterRestart.completed !== 1 || afterRestart.waiting < total - 1 || afterRestart.active !== 0) {
    fail(`pending-work persistence check failed: ${JSON.stringify(afterRestart)}`);
  }

  await rm(ready, { force: true });
  await rm(holdStarted, { force: true });
  active = startWorker('drain-rest');
  await waitReady();
  const deadline = Date.now() + 90_000;
  let counts;
  while (Date.now() < deadline) {
    counts = await queue.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed');
    if (counts.completed === total || counts.failed > 0) break;
    await delay(150);
  }
  if (counts?.completed !== total || counts.failed !== 0) fail(`final completion timeout/count mismatch: ${JSON.stringify(counts)}`);
  await gracefulStop(active);
  active = null;

  const jobs = await queue.getJobs(['completed'], 0, total - 1);
  const receipts = (await readFile(receiptsPath, 'utf8')).trim().split('\n').filter(Boolean).map(JSON.parse);
  const receiptCounts = receipts.reduce((map, row) => map.set(row.id, (map.get(row.id) ?? 0) + 1), new Map());
  const missing = items.filter(({ data }) => !receiptCounts.has(data.id)).length;
  const duplicates = [...receiptCounts.values()].reduce((sum, n) => sum + Math.max(0, n - 1), 0);
  const badDigests = receipts.filter(row => {
    const item = items.find(({ data }) => data.id === row.id);
    return !item || row.digest !== item.data.digest;
  }).length;
  const retryJob = jobs.find(job => job.name === 'synthetic-retry-once');
  const retryReceipt = receipts.find(row => row.id === retryJob?.id);
  const report = { backend, scenario: 'planned-transient-failure-and-graceful-worker-restart',
    queueName, syntheticJobs: total, completed: counts.completed, failed: counts.failed,
    completedReadback: jobs.length, receipts: receipts.length, missingReceipts: missing,
    duplicateReceipts: duplicates, wrongDigests: badDigests,
    waitingAfterGracefulShutdown: afterRestart.waiting, activeAfterGracefulShutdown: afterRestart.active,
    completedBeforeShutdown: afterRestart.completed,
    priorFailedAttemptsObservedByRecoveryWorker: retryReceipt?.attempts_made ?? null,
    finishedJobAttemptsMade: retryJob?.attemptsMade ?? null,
    uniqueCompletedIds: new Set(jobs.map(job => job.id)).size };
  console.log(`RECOVERY_RESULT ${JSON.stringify(report)}`);
  if (report.completedReadback !== total || report.uniqueCompletedIds !== total || missing || duplicates || badDigests ||
      report.priorFailedAttemptsObservedByRecoveryWorker !== 1 || report.completedBeforeShutdown !== 1 || report.waitingAfterGracefulShutdown < total - 1) {
    fail('recovery, retry, uniqueness, receipt, or digest acceptance check failed');
  }
  if (process.env.PROBE_RECOVERY_REPORT) {
    await writeFile(process.env.PROBE_RECOVERY_REPORT, JSON.stringify(report, null, 2) + '\n', { mode: 0o600 });
  }
} catch (error) {
  console.error(`RECOVERY_ERROR backend=${backend} message=${String(error?.message ?? error).replaceAll(connection, '[connection]')}`);
  process.exitCode = 1;
} finally {
  for (const child of children) {
    if (child.exitCode === null) {
      child.kill('SIGTERM');
      await Promise.race([new Promise(resolve => child.once('exit', resolve)), delay(5000)]);
      if (child.exitCode === null) child.kill('SIGKILL');
    }
  }
  try { await queue?.close(); } catch { process.exitCode = 1; }
  redis?.disconnect();
  await Promise.all([ready, holdStarted, receiptsPath].map(path => rm(path, { force: true })));
}
