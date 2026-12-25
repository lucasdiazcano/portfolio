import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {clampSourceCursor,activeCue,relativePosition,overlapCue,sourceTimeLabel} from '../src/app/[locale]/components/demos/audioScope.ts';
import {SHOTS} from '../src/app/[locale]/components/demos/documentaryEdit.ts';
const read=p=>fs.readFileSync(p),sha=p=>crypto.createHash('sha256').update(read(p)).digest('hex');
const m=JSON.parse(read('public/demos/audio-scope/metrics.json')),e=JSON.parse(read('src/app/[locale]/components/demos/audioScopeEvidence.json'));
assert.equal(sha('public/demos/documentary-engine-en.mp4'),m.sha256);
assert.equal(m.decoded_frames,28800000);
assert.equal(m.nfft,4096);assert.equal(m.hop_samples,960);
assert.ok(Math.abs(m.sanity.tone_measured_dBFS+6.020599913279624)<1e-10);
assert.equal(m.sanity.DC_dBFS,0);assert.equal(m.sanity.Nyquist_dBFS,0);
for(const lang of ['en','es']) assert.equal(sha('public/demos/documentary-engine-'+lang+'.vtt'),m.cue_source_hashes[lang]);
assert.equal(e.tiles.length,SHOTS.length);assert.equal(m.clips.length,SHOTS.length);
for(const s of SHOTS){
const c=m.clips.find(x=>x.id===s.id),t=e.tiles.find(x=>x.id===s.id);
assert.equal(c.start_s,s.lo);assert.equal(c.end_s,s.hi);
assert.equal(t.width,(s.hi-s.lo)*50);assert.equal(t.height,128);
const file='public/demos/audio-scope/'+t.file,b=read(file);
assert.equal(sha(file),c.png_sha256);assert.equal(b.readUInt32BE(16),t.width);assert.equal(b.readUInt32BE(20),t.height);
assert.ok(Math.abs(c.first_window_center_s-s.lo-.01)<1e-10);
assert.ok(Math.abs(c.last_window_center_s-s.hi+.01)<1e-10);
for(const lang of ['en','es']){
const events=e.cues[lang].filter(x=>overlapCue(x,s.lo,s.hi));
assert.equal(events.length,c.cues[lang].length);
}
}
assert.equal(clampSourceCursor(0,10,20),10);assert.equal(clampSourceCursor(21,10,20),19.99);
assert.equal(relativePosition(15,10,20),.5);
assert.equal(relativePosition(30,10,20),1);
assert.equal(overlapCue({start:2,end:3,text:'x'},3,4),null);
assert.deepEqual(overlapCue({start:2,end:5,text:'x'},3,4),{start:3,end:4});
assert.equal(activeCue([{start:2,end:3,text:'x'}],3),undefined);
assert.equal(activeCue([{start:2,end:3,text:'x'}],2).text,'x');
assert.equal(sourceTimeLabel(61.234),'01:01.234');
assert.throws(()=>clampSourceCursor(NaN,0,5));
console.log('Audio scope: 8 source-bound lossless tiles; calibration, cue overlaps, and half-open timing passed.');
