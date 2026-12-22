import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bakeNebulaAtlas, nebulaBudget, nebulaPaletteAt, NEBULA_FIELD_SIZE } from '../src/features/observable/matter/nebulaBackgroundField.ts';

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

test('home background has bounded separate budget and hue transitions are continuous',()=>{
  assert.deepEqual(nebulaBudget(false,1,true),{steps:18,particles:2400});
  assert.deepEqual(nebulaBudget(true,1,true),{steps:12,particles:900});
  assert.ok(nebulaBudget(false,.58,true).steps<18);
  const wrap=(x)=>Math.atan2(Math.sin(x),Math.cos(x));
  const names=new Set();
  for(let t=0;t<=90;t+=.125){
    const a=nebulaPaletteAt(t),b=nebulaPaletteAt(t+.125);
    names.add(a.name);
    for(let j=0;j<3;j++){
      assert.ok(Math.abs(wrap(a.bands[j].h-b.bands[j].h))<.10);
      assert.ok(a.bands[j].l>=.34&&a.bands[j].l<=.75);
      assert.ok(a.bands[j].c>=.08&&a.bands[j].c<=.17);
    }
  }
  assert.equal(names.size,6);
  assert.deepEqual(nebulaPaletteAt(NaN),nebulaPaletteAt(0));
});
