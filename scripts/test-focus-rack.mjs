import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {circleOfConfusionPx} from '../src/features/observable/focusRack.ts';
const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const data=read('src/features/observable/generated/focusRack.json');
const root='public/observable/focus-rack/';
test('fixed-focus blur is zero, linear in reciprocal distance and inverse f-stop',()=>{
  assert.equal(circleOfConfusionPx(960,72,36,2.8,340,340),0);
  const a=circleOfConfusionPx(960,72,36,2.8,340,384);
  assert(Math.abs(a-circleOfConfusionPx(960,72,36,5.6,340,384)*2)<1e-12);
  assert.equal(a,circleOfConfusionPx(960,72,36,2.8,384,340));
  assert(Math.abs(a-circleOfConfusionPx(480,72,36,2.8,340,384)*2)<1e-12);
  for(const bad of [0,-1,NaN,Infinity])assert.throws(()=>circleOfConfusionPx(960,72,36,2.8,bad,384),RangeError);
});
test('actual focus planes are ordered and bound to their original public geometry',()=>{
  assert(data.samples.length>=3);
  let prev=0;
  for(const sample of data.samples){
    assert(sample.distanceMm>prev);prev=sample.distanceMm;assert(sample.label.en!==sample.label.es);
    assert.match(sample.id,/^[a-z-]+$/);
  }
  // Publish only if evidence & images exist and bytes match the manifest.
  const meta=read(root+'metrics.json');
  const sha=p=>createHash('sha256').update(readFileSync(new URL('../'+p,import.meta.url))).digest('hex');
  assert.equal(sha('public/observable/spatial.glb'),meta.assetSha256);
  for(const sample of [...data.samples,data.reference]){
    assert(existsSync(new URL('../'+root+sample.id+'.webp',import.meta.url)));
    assert.equal(sha(root+sample.id+'.webp'),meta.images[sample.id].sha256);
    assert(meta.images[sample.id].bytes>0&&meta.images[sample.id].bytes<500000);
  }
});
test('single lazy actual image and stale decode cancellation, no new rendering context',()=>{
  const source=readFileSync(new URL('../src/features/observable/FocusRackLab.tsx',import.meta.url),'utf8');
  assert.match(source,/img\.decode\(\)\.then\(ready,failed\)/);
  assert.match(source,/live=false/);
  assert.equal((source.match(/<Image /g)||[]).length,1);
  assert(!source.includes('requestAnimationFrame'));
  assert(!source.includes('WebGLRenderer'));
});
