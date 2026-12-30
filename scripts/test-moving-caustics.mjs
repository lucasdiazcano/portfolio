import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {frameAtTime,seekTime,physicalTime,MOTION_FRAMES,MOTION_FPS,PHYSICAL_RATE} from '../src/features/observable/movingCausticClock.ts';
const base='public/observable/caustic-motion/',m=JSON.parse(fs.readFileSync(base+'metrics.json')),e=JSON.parse(fs.readFileSync('src/features/observable/generated/movingCausticEvidence.json'));
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
assert.equal(m.sourceScriptSha256,sha('scripts/generate-water-caustics.py'));
assert.deepEqual([m.frames,m.fps,m.physicalTimeRate,m.grid,m.rays],[96,24,240,192,2**21]);
assert.equal(MOTION_FRAMES,m.frames);assert.equal(MOTION_FPS,m.fps);assert.equal(PHYSICAL_RATE,m.physicalTimeRate);
assert(m.maxModeSteepness<.09&&m.slopeSum<.42&&m.peakClosure<1e-12&&m.peakNormError<1e-12);
assert.equal(m.frameMetrics.length,96);assert.equal(e.frameMetrics.length,96);
for(let i=0;i<96;i++){
 const v=m.frameMetrics[i];
 assert.equal(v.frame,i);assert.equal(v.physicalTime,physicalTime(i));assert.equal(frameAtTime(seekTime(i)),i);assert.equal(frameAtTime(i/24),i);
 assert(Math.abs(v.incident-v.reflected-v.absorbed-v.deposited)<1e-12);
 assert(Math.abs(v.deposited-.966424)<1e-5);assert(v.cv>.7&&v.p95>1.5);
 assert.deepEqual(e.frameMetrics[i],{deposited:v.deposited,cv:v.cv,p95:v.p95});
}
assert.equal(frameAtTime(4),95);assert.equal(frameAtTime(-1),0);assert.throws(()=>seekTime(96));assert.throws(()=>frameAtTime(NaN));
assert(Math.abs(m.flatRayControl.deposited-m.flatExpected)<1e-10);
assert(Math.abs(m.noIndexControl.deposited-m.noIndexControl.incident)<1e-11);
assert(m.refinement.every(x=>x.l1<.06&&x.l1Block2<.04));
assert(m.basisBenchmark.maxAbsStateDifference<1e-13);
for(const asset of ['video','poster','flat']){
 const a=m.delivery[asset];assert.equal(sha(base+a.file),a.sha256);assert.deepEqual(e[asset],a);assert.equal(fs.statSync(base+a.file).size,a.bytes);
}
assert.equal(m.delivery.decodedUnique,96);assert.equal(m.delivery.videoFrames,96);
assert(m.delivery.decodedRGBRMSE<4);
console.log('Moving caustics: 96 frame clocks, flux, flat/no-index controls, seed refinement, source and native asset hashes passed.');
