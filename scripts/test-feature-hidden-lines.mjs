import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const base='public/observable/feature-edges/',old=JSON.parse(fs.readFileSync(base+'metrics.json')),m=JSON.parse(fs.readFileSync(base+'exact-metrics.json'));
const sha=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
assert.equal(m.sourceSha256,sha('public/observable/spatial.glb'));assert.equal(m.sourceSha256,old.sourceSha256);assert.equal(m.claySha256,sha(base+'clay.webp'));
assert.deepEqual(m.rasterSize,[720,540]);assert.equal(m.triangleCount,41464);assert.equal(m.depthToleranceM,1e-6);
const expected={'15':[7971,1430,60.12849933222881,15.84797911066147],'30':[3965,945,23.79859186039052,5.947582810623381],'60':[1298,542,8.650965489912005,2.3554901136984676],'90':[1214,515,4.975277906345801,2.3459574064468645],boundary:[13,4,.17645573590163421,.015692731151644608]};
for(const [k,v] of Object.entries(m.modes)){
 assert.equal(v.total,k==='boundary'?old.counts.boundary:old.features[k]);
 assert.equal(v.visible+v.hidden,v.total);assert(v.partial<=v.visible);
 assert(v.visibleLengthM>=0&&v.visibleLengthM<=v.totalLengthM);assert.equal(v.projectedDegenerate,0);
 if(expected[k]){const [count,partial,total,visible]=expected[k];assert.equal(v.visible,count);assert.equal(v.partial,partial);assert(Math.abs(v.totalLengthM-total)<1e-8);assert(Math.abs(v.visibleLengthM-visible)<1e-8);}
 for(const method of ['visible','hidden']){const x=m.images[k+'-'+method],b=fs.readFileSync(base+x.file);assert.equal(b.length,x.bytes);assert.equal(sha(base+x.file),x.sha256);assert.equal(b.toString('ascii',8,12),'WEBP');assert.ok(b.length>10000);}
}
assert.equal(Object.keys(m.images).length,10);
console.log('Exact geometry/control assets passed',m.modes);
