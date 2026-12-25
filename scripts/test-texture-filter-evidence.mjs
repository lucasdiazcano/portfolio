import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const data=JSON.parse(readFileSync(new URL('../src/features/observable/generated/textureFiltering.json',import.meta.url),'utf8'));
const raw=JSON.parse(readFileSync(new URL('../docs/observable/texture-filtering-evidence.json',import.meta.url),'utf8'));
test('all 15 real lossless WebP assets match their published hashes and native dimensions',()=>{
 assert.equal(data.width,640);assert.equal(data.height,400);assert.equal(data.views.length,3);
 for(const v of data.views){
  for(const [name,sha] of Object.entries(v.hashes)){
   const b=readFileSync(new URL('../public/observable/texture-filtering/'+v.id+'-'+name+'.webp',import.meta.url));
   assert.equal(createHash('sha256').update(b).digest('hex'),sha);
   assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');
   const pos=b.indexOf(Buffer.from('VP8L'),12);assert(pos>=12,'lossless VP8L chunk');assert.equal(b[pos+8],0x2f);const bits=b.readUInt32LE(pos+9);assert.equal((bits&0x3fff)+1,data.width);assert.equal(((bits>>>14)&0x3fff)+1,data.height);
  }
  assert.equal(Object.keys(v.hashes).length,5);
 }
});
test('published metrics are actual native evidence; anisotropic improved against isotropic in this fixture',()=>{
 for(const v of data.views){
  const j=raw[v.pitchDeg];assert.equal(j.reference_samples,256);assert.equal(j.heldout_pixels,12000);
  for(const [name,m] of Object.entries(v.metrics)){const key=name==='mip'?'isotropic':name;assert.equal(m.mae,j.whole[key].mae);assert.equal(m.farMae,j.far[key].mae);assert.equal(m.temporalRMSE,j.temporal_delta_heldout[key].rmse);}
  assert(v.metrics.anisotropic.mae<v.metrics.mip.mae);assert(v.metrics.anisotropic.farMae<v.metrics.mip.farMae);assert(v.metrics.anisotropic.heldoutRMSE<v.metrics.mip.heldoutRMSE);assert(v.metrics.anisotropic.temporalRMSE<v.metrics.mip.temporalRMSE);
 }
 assert(data.views[0].maxAnisotropy>15);
});
