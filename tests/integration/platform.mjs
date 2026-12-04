import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';

const origin = process.env.UNBOUNDS_TEST_ORIGIN;
test('isolated PostgreSQL vertical slice', {skip:!origin && 'Set UNBOUNDS_TEST_ORIGIN for a disposable stack'}, async () => {
  function session() {
    let cookie = '';
    return async (path, body, expected=200, method='POST') => {
      const response = await fetch(new URL(path,origin), {
        headers:{origin,cookie,...(body ? {'content-type':'application/json'}:{})},
        ...(body ? {method,body:JSON.stringify(body)}:{})
      });
      assert.equal(response.status,expected,await response.clone().text());
      const set = response.headers.getSetCookie().find(value=>value.includes('session_token='));
      if(set) {
        assert.match(set,/HttpOnly/i);
        cookie=set.split(';')[0];
      }
      return response.json();
    };
  }
  const first=session();
  const second=session();
  const account=()=>({name:'Test user',email:randomUUID()+'@example.test',password:randomUUID()});
  const credentials=account();
  await first('/api/v1/me',undefined,401);
  await first('/api/v1/modules/rag-assessment/health',undefined,401);
  await first('/api/auth/sign-up/email',credentials);
  await second('/api/auth/sign-up/email',account());
  const org=await first('/api/v1/organizations',{name:'Integration organization'},201);
  const root='/api/v1/organizations/'+org.id;
  await second(root+'/projects',undefined,403);
  const project=await first(root+'/projects',{name:'Integration project'},201);
  assert.deepEqual(await first(root+'/projects'),[project]);
  const target=await first(root+'/targets',{name:'Metadata only',projectId:project.id,description:'Fixture'},201);
  assert.equal(target.adapterType,'external-metadata');
  assert.deepEqual(target.capabilities,[]);
  assert.deepEqual(await first(root+'/targets'),[target]);
  await second(root+'/targets/'+target.id,undefined,403);
  await second(root+'/controlled-rag-target',{projectId:project.id},403);
  const controlled=await first(root+'/controlled-rag-target',{projectId:project.id},201);
  assert.equal(controlled.adapterType,'controlled-local-rag');
  assert.deepEqual(controlled.capabilities,['answer-only','retrieval-observable','writable-test']);
  await second(root+'/assessments',undefined,403);
  const unsupported=await first(root+'/assessments',{projectId:project.id,targetId:target.id,idempotencyKey:randomUUID()},400);
  assert.equal(unsupported.statusCode,400);
  const other=await second('/api/v1/organizations',{name:'Other organization'},201);
  assert.deepEqual(await second('/api/v1/organizations/'+other.id+'/assessments'),[]);
  await second('/api/v1/organizations/'+other.id+'/targets',{name:'Wrong project',projectId:project.id},404);
  assert.equal((await first(root+'/audit')).length,4);
  const modules=await first('/api/v1/modules');
  assert.equal(modules.find(module=>module.id==='rag-assessment')?.status,'available');
  assert.equal(modules.find(module=>module.id==='safe-harbor')?.status,'not-installed');
  const health = await first('/api/v1/modules/rag-assessment/health');
  if (process.env.UNBOUNDS_TEST_EXPECT_MODULE_HEALTH === 'ready') {
    assert.deepEqual(health, { status: 'ready', inferenceConfigured: false });
  } else if (!process.env.RAG_ENGINE_TOKEN) assert.equal(health.status, 'unconfigured');
  else assert.ok(['ready','unavailable','unconfigured'].includes(health.status));
  for (const field of ['token','host','model','target','capabilities']) assert.equal(field in health, false);

  await first('/api/auth/sign-out',{});
  await first('/api/v1/me',undefined,401);
  await first('/api/auth/sign-in/email',{email:credentials.email,password:'incorrect password'},401);
  await first('/api/auth/sign-in/email',{email:credentials.email,password:credentials.password});
  const user=await first('/api/v1/me');
  assert.equal(user.email,credentials.email);
  process.loadEnvFile();
  const requireApi=createRequire(new URL('../../apps/platform-api/package.json',import.meta.url));
  const pool=new (requireApi('pg').Pool)({connectionString:process.env.DATABASE_URL});
  try { await pool.query('update session set "expiresAt"=now() where "userId"=$1',[user.id]); }
  finally { await pool.end(); }
  await first('/api/v1/me',undefined,401);
});


