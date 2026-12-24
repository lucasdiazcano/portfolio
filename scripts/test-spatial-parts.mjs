import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
const read=p=>readFileSync(new URL('../'+p,import.meta.url));const hash=b=>createHash('sha256').update(b).digest('hex');
test('actual seven render files are paired with the unchanged validated GLB',()=>{
 const val=JSON.parse(read('public/observable/spatial/validation.json'));const record=JSON.parse(read('public/observable/spatial/parts/record.json'));
 assert.equal(record.sourceSha256,hash(read('public/observable/spatial.glb')));
 assert.deepEqual(record.parts.map(p=>p.component).sort(),[...val.components].sort());
 assert.equal(record.parts.reduce((n,p)=>n+p.meshes,0),val.meshes);
 for(const p of record.parts){const b=read('public'+p.path);assert.equal(p.sha256,hash(b));assert.equal(p.bytes,b.length);assert.equal(b.toString('ascii',8,12),'WEBP');assert.ok(p.boundsMeters.every(n=>Number.isFinite(n)&&n>0));}
 assert.ok(record.parts.reduce((n,p)=>n+p.bytes,0)<100_000);
});
test('component inspection remains available without WebGL; only continuous separation is disabled',()=>{
 const s=read('src/features/observable/SpatialScan.tsx').toString();assert.match(s,/partPoster/);assert.match(s,/disabled=\{!ready\}/);assert.doesNotMatch(s,/<fieldset[^>]+disabled/);assert.match(s,/framed independently/);assert.match(s,/partReference/);
});
