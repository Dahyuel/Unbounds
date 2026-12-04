import test from 'node:test';
import assert from 'node:assert/strict';
import { readRagModuleHealth } from '../../apps/platform-api/src/module-health.ts';

const token = 't'.repeat(32);

test('module health reports missing or unsafe configuration without a network request', async () => {
  let calls = 0;
  const fetcher = async () => { calls++; throw new Error('must not fetch'); };
  assert.deepEqual(await readRagModuleHealth({token}, fetcher), {status:'unconfigured',reason:'missing_configuration'});
  assert.deepEqual(await readRagModuleHealth({engineUrl:'https://example.com',token}, fetcher), {status:'unconfigured',reason:'invalid_configuration'});
  assert.deepEqual(await readRagModuleHealth({engineUrl:'http://127.0.0.1:8000',token:'short'}, fetcher), {status:'unconfigured',reason:'invalid_configuration'});
  assert.equal(calls, 0);
});

test('module health checks only the authenticated fixed local availability endpoint', async () => {
  let observed;
  const health = await readRagModuleHealth({engineUrl:'http://127.0.0.1:8000',token}, async (url, init) => {
    observed = {url:String(url),init};
    return Response.json({configured:true,target:'controlled-university-rag',capabilities:['answer-only']});
  });
  assert.deepEqual(health, {status:'ready',inferenceConfigured:true});
  assert.equal(observed.url, 'http://127.0.0.1:8000/internal/availability');
  assert.equal(observed.init.method, 'GET');
  assert.equal(observed.init.headers.Authorization, `Bearer ${token}`);
  assert.equal(observed.init.redirect, 'error');
  assert.equal(observed.init.signal.aborted, false);
});

test('reachable service reports ready independently from optional inference configuration', async () => {
  const health = await readRagModuleHealth({engineUrl:'http://localhost:8000',token}, async () =>
    Response.json({configured:false,target:'controlled-university-rag',capabilities:[]}));
  assert.deepEqual(health, {status:'ready',inferenceConfigured:false});
  const malformed = await readRagModuleHealth({engineUrl:'http://localhost:8000',token}, async () => Response.json({ok:true}));
  assert.deepEqual(malformed, {status:'unavailable',reason:'invalid_response'});
});

test('network errors and HTTP errors return bounded non-sensitive states', async () => {
  const failed = await readRagModuleHealth({engineUrl:'http://127.0.0.1:8000',token}, async () => { throw new Error('secret details'); });
  assert.deepEqual(failed, {status:'unavailable',reason:'request_failed'});
  const httpError = await readRagModuleHealth({engineUrl:'http://127.0.0.1:8000',token}, async () => new Response(null,{status:503}));
  assert.deepEqual(httpError, {status:'unavailable',reason:'engine_not_ready'});
});
