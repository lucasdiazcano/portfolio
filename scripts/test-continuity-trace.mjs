import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const dir='src/app/[locale]/components/demos/';
const evidence=JSON.parse(fs.readFileSync(dir+'continuityTraceEvidence.json'));
const old=JSON.parse(fs.readFileSync(dir+'continuityEvidence.json'));
assert.equal(evidence.sourceSha256,old.filmSha256);
assert.equal(evidence.sourceSha256,JSON.parse(fs.readFileSync('media/perception/manifest.json')).sha256);
assert.deepEqual([evidence.fps,evidence.count,evidence.columns,evidence.rows,evidence.pairOffset],[24,25,5,5,12]);
assert.deepEqual(evidence.timeBase,[1,12288]);assert.equal(evidence.frameStepPts,512);
let bytes=0;
for(const clip of evidence.clips){
 const pair=old.pairs.find(p=>p.id===clip.id);
 assert.equal(clip.startFrame,pair.frame-12);assert.equal(clip.endFrame,pair.frame+12);
 assert.deepEqual(clip.pts,Array.from({length:25},(_,i)=>(clip.startFrame+i)*512));
 assert.equal(clip.mean.length,24);assert.equal(clip.changed.length,24);
 assert.ok(clip.mean.every(v=>v>=0&&v<=255));assert.ok(clip.changed.every(v=>v>=0&&v<=100));
 assert.ok(Math.abs(clip.mean[12]-pair.mean)<.00051);assert.ok(Math.abs(clip.changed[12]-pair.changed)<.00051);
 const b=fs.readFileSync('public'+clip.atlas);assert.equal(b.length,clip.bytes);assert.equal(createHash('sha256').update(b).digest('hex'),clip.atlasSha256);
 assert.equal(b.toString('ascii',8,12),'WEBP');assert.ok(b.length<800000);bytes+=b.length;
}
assert.ok(bytes<1500000);
assert.equal(evidence.clips[0].mean.indexOf(Math.max(...evidence.clips[0].mean)),12);
assert.ok(Math.max(...evidence.clips[1].mean)>1&&Math.max(...evidence.clips[1].mean)<1.1);
assert.ok(Math.max(...evidence.clips[2].mean)>0&&Math.max(...evidence.clips[2].mean)<.002);
assert.match(fs.readFileSync(dir+'DocumentaryContinuityLab.tsx','utf8'),/mode==='trace'\?<DocumentaryTemporalTrace/);
console.log('PASS exact source, timestamps, 72 measured intervals, old pair correspondence, atlas bytes/hashes, integration and transfer budget');
