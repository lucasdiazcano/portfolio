import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';import zlib from 'node:zlib';import sharp from 'sharp';
const {validateLightFieldManifest,restorePupilCodes,prepareLightField,pupilShift,lightFieldRows,compandedValue}=await import('../src/features/observable/lightfieldFocus.ts');
const root=new URL('../public/observable/lightfield-focus/',import.meta.url),m=JSON.parse(fs.readFileSync(new URL('../src/features/observable/generated/lightfieldFocus.json',import.meta.url))),metrics=JSON.parse(fs.readFileSync(new URL('metrics.json',root))),sha=b=>createHash('sha256').update(b).digest('hex');
const bytes=Buffer.concat(m.chunks.map(c=>{const b=fs.readFileSync(new URL(c.file,root));assert.equal(b.length,c.bytes);assert.equal(sha(b),c.sha256);return b}));
const residual=zlib.inflateSync(bytes);
test('exact source/chunk/aggregate/residual and decoded bank identity',()=>{
 validateLightFieldManifest(m);assert.equal(bytes.length,m.bytes);assert.equal(sha(bytes),m.sha256);assert.equal(residual.length,m.rawBytes);assert.equal(sha(residual),m.residualSha256);assert.equal(sha(fs.readFileSync(new URL('../public/observable/spatial.glb',import.meta.url))),m.sourceSha256);
 assert.throws(()=>validateLightFieldManifest({...m,bytes:m.bytes+1}));assert.throws(()=>validateLightFieldManifest({...m,chunks:[{...m.chunks[0],file:'../bad'}]}));assert.throws(()=>restorePupilCodes(m,new Uint8Array(10)));
 assert.equal(compandedValue(0),0);assert.equal(compandedValue(255),64);assert(compandedValue(100)>0);assert.equal(metrics.manifest.sha256,m.sha256);
});
const bank=restorePupilCodes(m,new Uint8Array(residual));assert.equal(sha(bank),m.codesSha256);
test('physical pupil projection sign and exact full focus range within the genuine overscan',()=>{
 const k=m.width*m.focalMm/m.sensorMm;for(let f=330;f<=400;f+=.1){const a=prepareLightField(m,f);assert.equal(a.length,32);for(const q of a)assert(Math.abs(q.w00+q.w01+q.w10+q.w11-1)<1e-12);}
 for(const v of m.views){const q=pupilShift(m,v,365);assert(Math.abs(q.dx-k*v.dxM*(1/m.referenceM-1/.365))<1e-12);assert(Math.abs(q.dy+k*v.dyM*(1/m.referenceM-1/.365))<1e-12);}
 assert.throws(()=>prepareLightField(m,401));assert.throws(()=>prepareLightField(m,NaN));
});
test('actual packed-browser refocus parity with independent Python companded witnesses',async()=>{
 let max=0;for(const [name,f] of [['near',330],['mid',365],['far',400]]){const out=new Uint8ClampedArray(m.width*m.height*4),t=performance.now();lightFieldRows(m,bank,prepareLightField(m,f),out);const elapsed=performance.now()-t;
 const rgb=await sharp(fs.readFileSync(new URL('mix-'+name+'.webp',root))).ensureAlpha().raw().toBuffer();
 let sum=0,local=0;for(let i=0;i<out.length;i++){const d=Math.abs(out[i]-rgb[i]);local=Math.max(local,d);sum+=d;}max=Math.max(max,local);assert(local<=1);assert(sum/out.length<.005);
 const chunked=new Uint8ClampedArray(out.length);for(let y=0;y<m.height;y+=12)lightFieldRows(m,bank,prepareLightField(m,f),chunked,y,Math.min(y+12,m.height));assert.deepEqual(out,chunked);
 console.log({name,elapsed,max:local,mae:sum/out.length});
 }
 assert(max<=1);
});
