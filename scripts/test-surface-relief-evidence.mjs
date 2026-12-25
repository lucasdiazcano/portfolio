import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const get=p=>readFileSync(new URL('../'+p,import.meta.url)),json=p=>JSON.parse(get(p));
const data=json('src/features/observable/generated/surfaceRelief.json'),ev=json('docs/observable/surface-relief-evidence.json');
assert.equal(data.assetTitle,'Cobblestone Floor 01');assert.equal(data.sampleWidthM,1);
assert.equal(data.bumpTriangles,2);assert.equal(data.displacedTriangles,131072);assert.equal(data.heightAmplitudeMm,35);
assert(Math.abs(data.observedReliefMm-(ev.metrics.displacement.height_range_mm[1]-ev.metrics.displacement.height_range_mm[0]))<1e-9);
assert.equal(data.views.length,2);assert(ev.metrics.residual.max_reconstruction_error<1e-10);
assert(ev.metrics.residual.rms_m>0&&ev.metrics.residual.rms_m<0.001);
const names=new Set();
for(const v of data.views)for(const mode of ['bump','displaced','hybrid']){
 const file=v[mode],bytes=get('public/observable/surface-relief/'+file);assert(!names.has(file));names.add(file);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),ev.images[file].sha256);assert.equal(bytes.length,ev.images[file].bytes);
 assert.equal(bytes.subarray(0,4).toString(),'RIFF');assert.equal(bytes.subarray(8,12).toString(),'WEBP');
}
assert.equal(names.size,6);
console.log('PASS: exact assets, geometry counts, height residual and two matched views');
