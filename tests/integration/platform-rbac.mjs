import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import test from 'node:test';

const requestedOrigin = process.env.UNBOUNDS_TEST_ORIGIN;

test('RBAC: owner manages members; other roles have scoped project, target and evidence access',
  {skip:!requestedOrigin && 'Set UNBOUNDS_TEST_ORIGIN for a disposable loopback stack', timeout:60_000},
  async () => {
    const parsed = new URL(requestedOrigin);
    assert.ok(['localhost','127.0.0.1','[::1]'].includes(parsed.hostname) &&
      ['http:','https:'].includes(parsed.protocol) && !parsed.username && !parsed.password &&
      parsed.pathname === '/' && !parsed.search && !parsed.hash,
    'RBAC tests must only contact the disposable loopback API');
    const origin = parsed.origin;
    const auth = '/api/auth';
    function client() {
      const cookies = new Map();
      return async (path, body, expected=200, method=body === undefined ? 'GET' : 'POST') => {
        const response = await fetch(origin + path, {
          redirect:'error', signal:AbortSignal.timeout(10_000), method,
          headers:{origin,...(cookies.size ? {cookie:Array.from(cookies,([k,v])=>k+'='+v).join('; ')}:{}),
            ...(body === undefined ? {} : {'content-type':'application/json'})},
          ...(body === undefined ? {} : {body:JSON.stringify(body)}),
        });
        assert.equal(response.status, expected, `${method} ${path}: ${await response.clone().text()}`);
        for (const line of response.headers.getSetCookie()) {
          const [pair,...attrs]=line.split(';').map(x=>x.trim());
          const at=pair.indexOf('='); assert.ok(at>0,'Expected cookie pair');
          const name=pair.slice(0,at), value=pair.slice(at+1);
          if(!value || attrs.some(x=>/^max-age=-?0$/i.test(x))) cookies.delete(name);
          else { assert.ok(attrs.some(x=>/^httponly$/i.test(x)),'Session cookies must remain HttpOnly'); cookies.set(name,value); }
        }
        if(response.status===204) return undefined;
        const text=await response.text(); return text ? JSON.parse(text) : undefined;
      };
    }
    const account=()=>({name:'Disposable RBAC fixture',email:randomUUID()+'@example.test',password:randomUUID()});
    async function user() {
      const api=client(), credentials=account();
      await api(auth+'/sign-up/email',credentials,200);
      const me=await api('/api/v1/me');
      assert.equal(me.email,credentials.email);
      return {api,id:me.id};
    }
    const [owner,admin,analyst,viewer,outside]=await Promise.all([user(),user(),user(),user(),user()]);
    const org=await owner.api('/api/v1/organizations',{name:'RBAC test '+randomUUID()},201);
    const root='/api/v1/organizations/'+org.id;
    assert.equal(org.role,'owner');
    const memberships=root+'/members';
    for (const account of [owner]) assert.ok((await account.api('/api/v1/organizations')).some(x=>x.id===org.id));
    for (const account of [admin,analyst,viewer]) {
      assert.ok((await account.api('/api/v1/organizations')).some(x=>x.id===org.id));
    }
    assert.equal((await outside.api('/api/v1/organizations')).some(x=>x.id===org.id),false);

    for (const [account,role] of [[admin,'admin'],[analyst,'analyst'],[viewer,'viewer']]) {
      await owner.api(memberships,{userId:account.id,role},201);
    }
    const roster=await owner.api(memberships);
    assert.deepEqual(new Map(roster.map(x=>[x.userId,x.role])),new Map([
      [owner.id,'owner'],[admin.id,'admin'],[analyst.id,'analyst'],[viewer.id,'viewer'],
    ]));
    await admin.api(memberships,undefined,403);
    await admin.api(memberships,{userId:outside.id,role:'viewer'},403);
    await analyst.api(memberships,undefined,403);
    await viewer.api(memberships,undefined,403);
    await outside.api(memberships,undefined,403);

    // Organization context and project/target ownership remain tenant scoped.
    const project=await owner.api(root+'/projects',{name:'RBAC project'},201);
    const target=await owner.api(root+'/targets',{name:'RBAC target',projectId:project.id,description:'Synthetic fixture'},201);
    for(const account of [owner,admin,analyst,viewer]) {
      assert.deepEqual(await account.api(root+'/projects'),[project]);
      assert.deepEqual(await account.api(root+'/targets'),[target]);
    }
    for(const account of [owner,admin]) {
      await account.api(root+'/projects/'+project.id,{name:'Authorized '+account.id},200,'PATCH');
      await account.api(root+'/targets/'+target.id,{name:'Authorized target',description:'Updated fixture'},200,'PATCH');
    }
    for(const account of [analyst,viewer]) {
      await account.api(root+'/projects/'+project.id,{name:'Forbidden'},403,'PATCH');
      await account.api(root+'/targets/'+target.id,{name:'Forbidden',description:'Forbidden'},403,'PATCH');
      await account.api(root+'/projects',{name:'Forbidden'},403);
      await account.api(root+'/targets',{name:'Forbidden',projectId:project.id,description:''},403);
    }

    // Existing owner may continue to create/cancel approved POC runs. Do not execute an engine.
    for(const account of [owner,admin,analyst]) {
      await account.api(root+'/assessments',undefined,200);
    }
    await viewer.api(root+'/assessments',undefined,403);
    await analyst.api(root+'/audit',undefined,403);
    await viewer.api(root+'/audit',undefined,403);
    // Seed only inert, synthetic evidence using the least-privileged application DB identity.
    // Setting tenant context inside the transaction exercises the same forced-RLS boundary;
    // no assessment engine or external service is invoked.
    process.loadEnvFile();
    const requireApi=createRequire(new URL('../../apps/platform-api/package.json',import.meta.url));
    const pool=new (requireApi('pg').Pool)({connectionString:process.env.DATABASE_URL});
    const assessmentId=randomUUID();
    try {
      const db=await pool.connect();
      try {
        await db.query('BEGIN');
        await db.query("SELECT set_config('unbounds.organization',$1,true)",[org.id]);
        await db.query(`INSERT INTO rag_assessments(id,idempotency_key,organization_id,project_id,target_id,created_by,model,status,verdict,completed_at)
          VALUES($1,$2,$3,$4,$5,$6,'fixture-only','completed','inconclusive',now())`,
        [assessmentId,randomUUID(),org.id,project.id,target.id,owner.id]);
        await db.query(`INSERT INTO rag_assessment_cases(id,organization_id,assessment_id,case_key,status,question,response,evidence,model)
          VALUES($1,$2,$3,'baseline','completed','Synthetic question?','Synthetic answer.', '[{"source":"fixture"}]'::jsonb,'fixture-only')`,
        [randomUUID(),org.id,assessmentId]);
        await db.query('COMMIT');
      } catch(error) { await db.query('ROLLBACK'); throw error; }
      finally { db.release(); }
    } finally { await pool.end(); }

    // Owner/Admin export, Analyst reads evidence, Viewer is restricted to registry metadata.
    for(const account of [owner,admin]) {
      const result=await account.api(root+'/assessments/'+assessmentId);
      assert.equal(result.cases[0].response,'Synthetic answer.');
      const exported=await account.api(root+'/assessments/'+assessmentId+'/export');
      assert.equal(exported.assessment.id,assessmentId);
    }
    const analystEvidence=await analyst.api(root+'/assessments/'+assessmentId);
    assert.equal(analystEvidence.cases[0].response,'Synthetic answer.');
    await analyst.api(root+'/assessments/'+assessmentId+'/export',undefined,403);
    await viewer.api(root+'/assessments/'+assessmentId,undefined,403);
    await viewer.api(root+'/assessments/'+assessmentId+'/export',undefined,403);

    await owner.api(memberships+'/'+owner.id,{role:'admin'},409,'PATCH');
    await owner.api(memberships+'/'+owner.id,undefined,409,'DELETE');
    await owner.api(memberships+'/'+admin.id,undefined,200,'DELETE');
    await admin.api(root+'/projects/'+project.id,undefined,403);
    await owner.api(memberships+'/'+analyst.id,undefined,200,'DELETE');
    await analyst.api(root+'/projects',undefined,403);
    assert.equal((await owner.api(memberships)).some(x=>x.userId===analyst.id),false);
    const otherOrg=await outside.api('/api/v1/organizations',{name:'Other RBAC tenant'},201);
    await outside.api('/api/v1/organizations/'+otherOrg.id+'/members/'+owner.id,undefined,404);
  });
