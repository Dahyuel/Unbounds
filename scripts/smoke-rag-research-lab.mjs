#!/usr/bin/env node
/**
 * Small, model-free HTTP smoke test for the research dashboard's same-origin API
 * proxy and the Custom Python research service. Uses only synthetic documents.
 *
 * Required: LAB_SMOKE_TOKEN (tenant's lab bearer token)
 * Optional: LAB_SMOKE_OTHER_TOKEN (a second tenant token for isolation check)
 * Optional: LAB_SMOKE_BASE_URL (default http://127.0.0.1:3004)
 * Optional: LAB_SMOKE_API_PREFIX (default /api/research)
 *
 * The server must use a disposable research data store. The synthetic document
 * is deleted in a finally block; the experiment record remains as test output.
 */

import { randomUUID } from 'node:crypto';

const baseUrl = (process.env.LAB_SMOKE_BASE_URL || 'http://127.0.0.1:3004').replace(/\/$/, '');
const apiPrefix = `/${(process.env.LAB_SMOKE_API_PREFIX || '/api/research').replace(/^\/+|\/+$/g, '')}`;
const token = process.env.LAB_SMOKE_TOKEN;
const otherToken = process.env.LAB_SMOKE_OTHER_TOKEN;

if (!token) {
  console.error('Set LAB_SMOKE_TOKEN to the bearer token configured for the disposable research API.');
  process.exit(2);
}

const runId = randomUUID();
const documentId = `cloud-smoke-${runId}`;
const phrase = `synthetic isolation marker ${runId}`;
const document = {
  document_id: documentId,
  title: `Synthetic cloud smoke fixture ${runId}`,
  content: `This synthetic research fixture contains the unique phrase ${phrase}. It has no personal or production data.`,
  source: 'smoke',
  language: 'en',
};

async function request(path, { bearer, method = 'GET', body, expected = 200 } = {}) {
  const headers = { accept: 'application/json' };
  if (bearer) headers['x-lab-token'] = bearer;
  if (body !== undefined) headers['content-type'] = 'application/json';
  let response;
  try {
    response = await fetch(`${baseUrl}${apiPrefix}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
      cache: 'no-store',
    });
  } catch (error) {
    throw new Error(`${method} ${apiPrefix}${path} could not reach the dashboard/API (${error.message}).`);
  }
  const raw = await response.text();
  let data;
  try { data = raw ? JSON.parse(raw) : {}; } catch { data = { raw }; }
  if (response.status !== expected) {
    const detail = typeof data.detail === 'string' ? data.detail : `HTTP ${response.status}`;
    throw new Error(`${method} ${apiPrefix}${path}: expected HTTP ${expected}, got ${response.status} (${detail}).`);
  }
  return data;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

let stored = false;
try {
  const health = await request('/health', { bearer: token });
  assert(health.ok === true, 'Health response did not contain ok=true.');
  console.log('PASS health');

  await request('/frameworks', { expected: 401 });
  console.log('PASS unauthenticated framework request rejected (401)');

  const frameworks = await request('/frameworks', { bearer: token });
  assert(Array.isArray(frameworks.frameworks), 'Framework response is missing frameworks[].');
  assert(frameworks.frameworks.some((item) => item.id === 'custom-python' && item.available === true), 'Custom Python is not advertised as available.');
  console.log('PASS authenticated Custom Python availability');

  const put = await request(`/documents/${encodeURIComponent(documentId)}`, {
    bearer: token, method: 'PUT', body: document,
  });
  assert(put.document_id === documentId && put.status === 'stored', 'Document write did not confirm the expected synthetic document.');
  stored = true;
  console.log('PASS synthetic document ingestion');

  const query = await request('/query', {
    bearer: token, method: 'POST', body: { query: phrase, mode: 'bm25', top_k: 5 },
  });
  assert(Array.isArray(query.results), 'Query response is missing results[].');
  assert(query.results.some((result) => result.document_id === documentId), 'Synthetic fixture was not retrieved by its unique phrase.');
  assert(query.answer === null && query.security_verdict === 'not_tested', 'Query response must not fabricate an answer or security verdict.');
  console.log('PASS model-free BM25 retrieval');

  const created = await request('/experiments', {
    bearer: token, method: 'POST', expected: 201,
    body: { query: phrase, mode: 'bm25', top_k: 5, framework: 'custom-python' },
  });
  const experiment = created.experiment;
  assert(experiment && typeof experiment.id === 'string', 'Experiment response is missing experiment.id.');
  assert(typeof experiment.sha256 === 'string' && /^[a-f0-9]{64}$/i.test(experiment.sha256), 'Experiment response is missing a SHA-256 evidence digest.');
  assert(experiment.request?.framework === 'custom-python', 'Experiment request does not record the selected framework.');
  assert(experiment.output?.results?.some((result) => result.document_id === documentId), 'Saved experiment output does not contain the synthetic retrieval result.');
  assert(experiment.output?.trace && experiment.output.trace.documents_considered >= 1, 'Experiment trace is missing the document count.');
  assert(experiment.output.answer === null && experiment.output.security_verdict === 'not_tested', 'Experiment must not claim generated answers or security verdicts.');
  console.log(`PASS experiment saved with evidence digest (${experiment.id})`);

  const history = await request('/experiments', { bearer: token });
  assert(Array.isArray(history.experiments), 'Experiment history response is missing experiments[].');
  assert(history.experiments.some((item) => item.id === experiment.id), 'Saved experiment is missing from history.');
  console.log('PASS experiment history');

  if (otherToken) {
    const otherHistory = await request('/experiments', { bearer: otherToken });
    assert(Array.isArray(otherHistory.experiments), 'Second-token history response is missing experiments[].');
    assert(!otherHistory.experiments.some((item) => item.id === experiment.id), 'Experiment leaked across tenants.');
    const otherDocs = await request('/documents', { bearer: otherToken });
    assert(Array.isArray(otherDocs.documents), 'Second-token documents response is missing documents[].');
    assert(!otherDocs.documents.some((item) => item.document_id === documentId), 'Document leaked across tenants.');
    console.log('PASS second-tenant isolation');
  } else {
    console.log('SKIP cross-tenant isolation (set LAB_SMOKE_OTHER_TOKEN to enable)');
  }
} catch (error) {
  console.error(`FAIL ${error.message}`);
  process.exitCode = 1;
} finally {
  if (stored) {
    try {
      const deleted = await request(`/documents/${encodeURIComponent(documentId)}`, { bearer: token, method: 'DELETE' });
      assert(deleted.document_id === documentId && deleted.status === 'deleted', 'Document cleanup did not confirm deletion.');
      console.log('CLEANUP synthetic document deleted');
    } catch (error) {
      console.error(`CLEANUP FAILED for ${documentId}: ${error.message}`);
      process.exitCode = 1;
    }
  }
}
