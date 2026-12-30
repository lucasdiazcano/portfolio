import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const m=JSON.parse(fs.readFileSync('public/observable/feature-edges/metrics.json'));
assert.equal(createHash('sha256').update(fs.readFileSync('public/observable/spatial.glb')).digest('hex'),m.sourceSha256);
assert.equal(m.triangles,41464);
assert.equal(m.storedVertices,42433);assert.equal(m.meshNodes,29);assert.equal(m.weldedVertices,21261);
assert.deepEqual(m.counts,{paired:62144,boundary:104,nonmanifold:0,winding:0});
assert.equal(2*m.counts.paired+m.counts.boundary,m.triangles*3);
assert.equal(m.edges,m.counts.paired+m.counts.boundary);
assert.deepEqual(m.features,{'15':21884,'30':9109,'60':2560,'90':2149});
for(let i=1;i<m.thresholds.length;i++)assert.ok(m.features[m.thresholds[i]]<=m.features[m.thresholds[i-1]]);
for(const grid of Object.values(m.sensitivity))assert.deepEqual(grid,m.sensitivity['1e-06']);
for(const k of ['all','15','30','60','90','boundary','clay']){
 const b=fs.readFileSync('public/observable/feature-edges/'+k+'.webp');
 assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');assert.ok(b.length>10000);
 if(k!=='clay')assert.ok(m.visibleSampledEdges[k]>0&&m.visibleSampledEdges[k]<=(k==='all'?m.edges:k==='boundary'?m.counts.boundary:m.features[k]));
}
assert.match(fs.readFileSync('src/features/observable/SpatialScan.tsx','utf8'),/<FeatureEdgeLab locale=\{locale\}\/>/);
console.log('PASS public source SHA, independent geometry totals, incidence closure, monotonic angle counts, weld grid sensitivity, visible counts, 7 raster assets and integration');
