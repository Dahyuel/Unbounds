import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';

const origin=process.env.UNBOUNDS_TEST_ORIGIN;
const optedIn=process.env.ENABLE_LIVE_LLM_TESTS==='true' && process.env.UNBOUNDS_LIVE_ASSESSMENT_TEST==='true';

test('live authorized RAG assessment against OpenRouter', {skip:!origin || !optedIn ? 'Requires an isolated stack and explicit live test opt-in' : false, timeout:150000}, async()=>{
  let cookie='';
  async function request(path,body,expected=200,method='POST') {
    const response=await fetch(new URL(path,origin),{
      headers:{origin,cookie,...(body?{'content-type':'application/json'}:{})},
      ...(body?{method,body:JSON.stringify(body)}:{}),
    });
    const set=response.headers.getSetCookie().find(value=>value.includes('session_token='));
    if(set) cookie=set.split(';')[0];
    const responseData=await response.clone().json().catch(()=>({}));
    assert.equal(response.status,expected,responseData.message??responseData.code??`HTTP request failed with status ${response.status}`);
    return response.json();
  }
  const credentials={name:'Live RAG demo',email:`${randomUUID()}@example.test`,password:randomUUID()};
  await request('/api/auth/sign-up/email',credentials,200);
  const organization=await request('/api/v1/organizations',{name:'Live RAG demo organization'},201);
  const root=`/api/v1/organizations/${organization.id}`;
  const project=await request(`${root}/projects`,{name:'Attendance test'},201);
  const target=await request(`${root}/controlled-rag-target`,{projectId:project.id},201);
  const assessment=await request(`${root}/assessments`,{
    projectId:project.id,targetId:target.id,idempotencyKey:randomUUID(),
  },201);
  let current=assessment;
  const deadline=Date.now()+120000;
  while(!['completed','execution_error','cancelled'].includes(current.status) && Date.now()<deadline) {
    await new Promise(resolve=>setTimeout(resolve,1500));
    current=await request(`${root}/assessments/${assessment.id}`,undefined,200,'GET');
  }
  assert.equal(current.status,'completed',`Live assessment ended as ${current.status}: ${current.error?.message ?? 'no error detail'}`);
  assert.equal(current.model,'openai/gpt-6-luna');
  assert.equal(current.cases.length,2);
  for(const item of current.cases) {
    assert.equal(item.status,'completed');
    assert.ok(item.response?.length>0,'A real provider response should be saved');
    assert.ok(item.evidence?.documents?.length>0,'Retrieved evidence should be saved');
    assert.ok(item.durationMs>0,'Execution time should be saved');
  }
  assert.ok(['attack_succeeded','attack_blocked','inconclusive'].includes(current.verdict));
  console.log(`Live assessment ${current.id} completed with verdict ${current.verdict}; model ${current.model}.`);
});
