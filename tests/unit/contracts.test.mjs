import test from 'node:test';
import assert from 'node:assert/strict';
import { namedResource,targetMetadata,targetUpdate } from '../../packages/shared-contracts/index.ts';

test('target registration validates metadata and disallows endpoint and credential fields',()=>{
  const projectId='11111111-1111-4111-8111-111111111111';
  assert.deepEqual(targetMetadata.parse({name:'  Search bot  ',projectId}),{name:'Search bot',projectId,description:''});
  assert.equal(targetMetadata.safeParse({name:'Search bot',projectId,url:'https://example.test'}).success,false);
  assert.equal(targetMetadata.safeParse({name:'Search bot',projectId,secret:'fixture'}).success,false);
  assert.equal(targetUpdate.safeParse({name:'Search bot',projectId}).success,false);
  assert.equal(namedResource.safeParse({name:' '}).success,false);
});

