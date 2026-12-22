import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { displayCueTime, parseDemoCaptions } from '../src/app/[locale]/projects/demoCaptions.ts';
test('all actual tracks are parsed with exact cue bounds and readable lines',()=>{
 for(const project of ['documentary-engine','wiel'])for(const lang of ['es','en']){
  const input=readFileSync(new URL(`../public/demos/${project}-${lang}.vtt`,import.meta.url),'utf8');
  const cues=parseDemoCaptions(input);
  assert.equal(cues.length,(input.match(/-->/g)||[]).length);
  assert.ok(cues.every(c=>c.start>=0&&c.end>c.start&&c.text.length>0));
  assert.ok(cues.every((c,i)=>i===0||c.start>=cues[i-1].start));
 }
 assert.equal(displayCueTime(63.85),'1:03');
 assert.deepEqual(parseDemoCaptions('WEBVTT\n\nNOTE ignore\n\nabc\n00:02.345 --> 00:03.100 align:start\nFirst line\nSecond line'),[{start:2.345,end:3.1,text:'First line Second line'}]);
 assert.deepEqual(parseDemoCaptions('invalid'),[]);
 assert.deepEqual(parseDemoCaptions('WEBVTT\n\n00:03.000 --> 00:02.000\ninvalid'),[]);
});
