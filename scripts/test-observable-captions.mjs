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

import { matchDemoCue } from '../src/app/[locale]/projects/demoCaptions.ts';
test('literal caption search preserves original accented text and exact offsets',()=>{
 assert.deepEqual(matchDemoCue('Percepción y PERCEPCIÓN', 'percepcion'),[{start:0,end:10},{start:13,end:23}]);
 const decomposed='cafe\u0301';
 const result=matchDemoCue(decomposed,'CAFE');
 assert.equal(decomposed.slice(result[0].start,result[0].end),decomposed);
 assert.deepEqual(matchDemoCue('🌊 acción','accion'),[{start:3,end:9}]);
 assert.deepEqual(matchDemoCue('a [b] c','[b]'),[{start:2,end:5}]);
 assert.deepEqual(matchDemoCue('one two','two!'),[]);
 assert.deepEqual(matchDemoCue('something','   '),[]);
});
test('search works on each actual caption file, without changing timestamps or text',()=>{
 for(const project of ['documentary-engine','wiel'])for(const lang of ['es','en']){
  const input=readFileSync(new URL(`../public/demos/${project}-${lang}.vtt`,import.meta.url),'utf8');
  const cues=parseDemoCaptions(input);
  for(const cue of cues){
   const word=cue.text.match(/[\p{L}]{3,}/u)?.[0];
   if(!word)continue;
   const ranges=matchDemoCue(cue.text,word.toUpperCase());
   assert.ok(ranges.some(r=>cue.text.slice(r.start,r.end)===word));
  }
 }
});
