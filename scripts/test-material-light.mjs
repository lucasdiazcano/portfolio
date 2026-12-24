import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
const read=path=>readFileSync(new URL('../'+path,import.meta.url));
const data=JSON.parse(read('src/features/observable/generated/materialLight.json'));
test('published light bench is tied to the original GLB with exact finite evidence',()=>{
  assert.equal(createHash('sha256').update(read('public/observable/spatial.glb')).digest('hex'),data.sourceSha256);
  assert.deepEqual(JSON.parse(read('public/observable/material-light/metrics.json')),data);
  assert.equal(data.material,'Bead-blasted titanium');
  assert.ok(Math.abs(data.finishes.original-.29)<1e-6);
  assert.equal(data.finishes.matte,.78);
  assert.equal(Object.keys(data.samplesByState).length,6);
  assert.ok(data.maskPixels>1000 && data.maskPixels<data.width*data.height*.5);
  for(const [id,metrics] of Object.entries(data.samplesByState)){
    assert.ok(statSync(new URL('../public/observable/material-light/'+id+'.webp',import.meta.url)).size>1000);
    assert.ok(metrics.meanCode>=0 && metrics.meanCode<=255 && metrics.p95Code>=0 && metrics.p95Code<=255 && metrics.medianCode>=0 && metrics.medianCode<=255);
    assert.ok(metrics.brightFraction>=0 && metrics.brightFraction<=1);
  }
  assert.ok(statSync(new URL('../public/observable/material-light/shell-mask.webp',import.meta.url)).size>100);
});
test('material-light bench is independent and uses stills only',()=>{
  const scan=read('src/features/observable/SpatialScan.tsx').toString();
  const lab=read('src/features/observable/MaterialLightLab.tsx').toString();
  assert.match(scan,/<MaterialLightLab locale=\{locale\}/);
  assert.match(lab,/id="material-light" tabIndex=\{-1\} data-case-stop/);
  assert.doesNotMatch(lab,/getContext\(|requestAnimationFrame|<canvas|three\/|WebGLRenderer/);
  assert.match(lab,/aria-pressed/);
  assert.match(lab,/not physical luminance or a lux measurement/);
});
