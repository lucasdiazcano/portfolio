import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {validateSpectrum,readSpectrum,frameColumn,rowHz,frequencyRow,powerDb,powerShare,MAX_BYTES,STRIDE,ROWS,loadSpectrum} from '../src/app/[locale]/components/demos/audioMicroscope.ts';
import {SOURCE,SHOTS} from '../src/app/[locale]/components/demos/documentaryEdit.ts';
const m=JSON.parse(fs.readFileSync('src/app/[locale]/components/demos/audioMicroscopeEvidence.json'));
assert.equal(m.sourceSha256,SOURCE.sha256);
assert.equal(crypto.createHash('sha256').update(fs.readFileSync('public'+SOURCE.file)).digest('hex'),SOURCE.sha256);
assert.equal(m.shots.length,8);
let windows=0,bytes=0,largest=0;
for(const entry of m.shots){
 const shot=SHOTS.find(x=>x.id===entry.id);assert.deepEqual([entry.lo,entry.hi],[shot.lo,shot.hi]);
 const b=fs.readFileSync('public/demos/audio-scope/'+entry.file);
 assert.equal(crypto.createHash('sha256').update(b).digest('hex'),entry.sha256);
 assert.ok(entry.bytes<=MAX_BYTES);assert.ok(entry.parsevalMaxAbs<1e-12);
 const v=validateSpectrum(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),entry);
 for(let i=0;i<entry.columns;i++){
   const at=entry.lo+(i+.5)*.02,f=readSpectrum(v,entry,at);
   assert.equal(f.column,i); assert.equal(frameColumn(entry.lo+i*.02,entry),i);
   assert.ok(Math.abs(f.center-at)<1e-10);
   assert.equal(f.db.length,ROWS);
   assert.ok(f.db.every(x=>x>=-150));
   const sum=f.powers.reduce((x,y)=>x+y,0);
   assert.ok(Math.abs(sum-f.total)<=Math.max(1e-12,f.total*1e-6));
   if(f.total>0)assert.ok(Math.abs(f.powers.reduce((x,y)=>x+powerShare(y,f.total),0)-100)<.0001);
   windows++;
 }
 assert.equal(frameColumn(entry.hi,entry),entry.columns-1);
 assert.equal(frameColumn(entry.lo-1,entry),0);
 bytes+=b.length;largest=Math.max(largest,b.length);
}
assert.deepEqual([windows,bytes,largest],[4950,1405800,241400]);
const entry=m.shots[0],buf=fs.readFileSync('public/demos/audio-scope/'+entry.file);
const data=buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length),v=validateSpectrum(data,entry);
const f=readSpectrum(v,entry,8.09);
assert.equal(f.column,404);
assert.ok(Math.abs(powerDb(f.total)+21.5554210476)<1e-5);
assert.ok(Math.abs(powerShare(f.powers[4],f.total)-86.42908)<1e-4);
assert.deepEqual([f.db[0],f.db[31],f.db[63],f.db[95],f.db[127]],[-42.90,-50.80,-70.19,-64.37,-40.45]);
assert.equal(powerDb(0),null);assert.equal(powerShare(0,0),null);
assert.equal(rowHz(0),8000);assert.equal(rowHz(127),80);assert.equal(frequencyRow(1),127);
assert.equal(frequencyRow(0),0);assert.throws(()=>frameColumn(NaN,entry));
for(const [off,val] of [[256,NaN],[256,-1],[280,1e8]]){const corrupt=data.slice(0);new DataView(corrupt).setFloat32(off,val,true);assert.throws(()=>validateSpectrum(corrupt,entry));}
{const corrupt=data.slice(0);new DataView(corrupt).setInt16(0,-15001,true);assert.throws(()=>validateSpectrum(corrupt,entry));}
assert.throws(()=>validateSpectrum(data.slice(0,-1),entry));
const original=globalThis.fetch;
try{
 globalThis.fetch=async()=>new Response(data);
 assert.equal((await loadSpectrum(entry,new AbortController().signal)).byteLength,entry.bytes);
 globalThis.fetch=async()=>new Response(data.slice(0,-1));await assert.rejects(()=>loadSpectrum(entry,new AbortController().signal));
 globalThis.fetch=async()=>new Response(new Uint8Array(entry.bytes+1));await assert.rejects(()=>loadSpectrum(entry,new AbortController().signal));
 globalThis.fetch=async()=>new Response(new Uint8Array(entry.bytes));await assert.rejects(()=>loadSpectrum(entry,new AbortController().signal),/digest/);
 const aborted=new AbortController();aborted.abort();await assert.rejects(()=>loadSpectrum(entry,aborted.signal));
}finally{globalThis.fetch=original;}
console.log({windows,bytes,largest,stride:STRIDE,probe:{center:f.center,total:f.total,powers:f.powers}});
