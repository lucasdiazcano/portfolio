import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fieldSuspension } from '../src/features/observable/fieldVisibility.ts';
test('fullscreen overlay stops only an occluded renderer',()=>{
  const canvas={};
  const wrapper={contains:node=>node===canvas};
  const unrelated={contains:()=>false};
  assert.equal(fieldSuspension(false,null,canvas,false),undefined);
  assert.equal(fieldSuspension(false,wrapper,canvas,false),undefined);
  assert.equal(fieldSuspension(false,unrelated,canvas,false),'fullscreen');
  assert.equal(fieldSuspension(false,null,canvas,true),'fullscreen');
  assert.equal(fieldSuspension(true,wrapper,canvas,false),'hidden');
  assert.equal(fieldSuspension(true,unrelated,canvas,true),'hidden');
});
