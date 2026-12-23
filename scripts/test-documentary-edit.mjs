import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {SOURCE,SHOTS,initialEdit,moveClip,validEdit,manifest,sha256} from '../src/app/[locale]/components/demos/documentaryEdit.ts';
test('frame-exact contiguous edit and reorder',()=>{
 const c=initialEdit();assert.equal(validEdit(c),true);
 const m=manifest(moveClip(c,'mist',1)); assert.equal(m.edit[0].id,'refraction');
 assert.equal(m.edit[0].outputFrame,0);for(let i=1;i<m.edit.length;i++)assert.equal(m.edit[i].outputFrame,m.edit[i-1].outputFrame+m.edit[i-1].frames);
 assert.equal(m.totalFrames,2376);
 assert.equal(validEdit([{id:'mist',start:1,end:1}]),false);assert.equal(validEdit([c[0],c[0]]),false);
 assert.throws(()=>manifest([{id:'missing',start:1,end:2}]));
});
test('actual public film commitment matches assembled bytes and poster references',async()=>{
 const data=readFileSync('public/demos/documentary-engine-en.mp4');assert.equal(data.length,SOURCE.bytes);assert.equal(createHash('sha256').update(data).digest('hex'),SOURCE.sha256);assert.equal(await sha256(data),SOURCE.sha256);
 for(const s of SHOTS){assert.ok(s.at>=s.lo&&s.at<s.hi);assert.ok(readFileSync('public/demos/editor/shot-'+s.at+'.webp').length>1000);}
});
