import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bakeNebulaAtlas, nebulaBudget, NEBULA_FIELD_SIZE } from '../src/features/observable/matter/nebulaBackgroundField.ts';

test('nebula atlas is bounded, seeded, deterministic, and has continuous tile boundaries',()=>{
  const n=NEBULA_FIELD_SIZE,a=bakeNebulaAtlas(),b=bakeNebulaAtlas(),c=bakeNebulaAtlas(n,33);
  assert.equal(a.length,n*n*n*4);
  assert.deepEqual(a,b);
  assert.notDeepEqual(a,c);
  assert.ok(Math.max(...a.subarray(0,16384))-Math.min(...a.subarray(0,16384))>100);
  const idx=(x,y,z)=>((z*n+y)*n+x)*4;
  let seam=0,inside=0,count=0;
  for(let z=0;z<n;z++)for(let y=0;y<n;y++){
    seam+=Math.abs(a[idx(0,y,z)]-a[idx(n-1,y,z)]);
    for(let x=1;x<n;x++){inside+=Math.abs(a[idx(x,y,z)]-a[idx(x-1,y,z)]);count++;}
  }
  assert.ok(seam/(n*n)<1.6*inside/count);
});
test('mobile and degraded quality reduce local volume and dust budgets',()=>{
  assert.deepEqual(nebulaBudget(false,1),{steps:26,particles:5600});
  assert.deepEqual(nebulaBudget(true,1),{steps:14,particles:2100});
  assert.ok(nebulaBudget(false,.58).particles<5600);
  assert.equal(nebulaBudget(false,.58).steps,18);
  assert.deepEqual(nebulaBudget(false,Infinity),nebulaBudget(false,1));
});
