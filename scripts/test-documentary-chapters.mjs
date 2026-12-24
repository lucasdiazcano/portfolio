import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const read=p=>readFileSync(new URL('../'+p,import.meta.url));
const hash=x=>createHash('sha256').update(x).digest('hex');
const r=JSON.parse(read('src/features/observable/generated/documentaryChapters.json'));
test('actual film chapter stills are bound to existing source and exact chapter clocks',()=>{
 assert.equal(r.sourceSha256,hash(read('public/demos/documentary-engine-en.mp4')));
 assert.equal(r.durationSeconds,600);assert.equal(r.entries.length,10);assert.equal(r.frameRate,24);
 let bytes=0;for(const [i,c] of r.entries.entries()){
  assert.equal(c.id,i+1);assert.equal(c.start,i*60);assert.ok(c.thumbnailSecond>=c.start&&c.thumbnailSecond<c.start+60);
  const b=read('public'+c.path);assert.equal(hash(b),c.sha256);assert.equal(c.bytes,b.length);bytes+=b.length;
  assert.equal(b.subarray(0,4).toString(),'RIFF');assert.equal(b.subarray(8,12).toString(),'WEBP');
 }
 assert.ok(bytes<120000);
});
test('chapter selection stays on the original video with no autoplay and native accessibility',()=>{
 const s=read('src/app/[locale]/projects/CaseDemo.tsx').toString();
 assert.match(s,/preload="none"/);assert.match(s,/aria-current=\{activeChapter/);assert.match(s,/jumpChapter\(entry.start\)/);assert.match(s,/progress value=\{currentSecond\}/);assert.doesNotMatch(s,/autoplay=|\.play\(/i);
 assert.match(s,/DemoTranscript/);assert.match(s,/documentaryEvidenceEvent/);
});
