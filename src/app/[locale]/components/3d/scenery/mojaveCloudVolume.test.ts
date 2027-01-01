import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {Data3DTexture,Vector3,UnsignedByteType,NoColorSpace,LinearFilter} from 'three';
import {CLOUD_W,CLOUD_H,CLOUD_Z,CLOUD_D,CLOUD_BETA,CLOUD_STEPS,CLOUD_MOBILE_STEPS,fetchVerifiedMojaveCloudVolume,makeCloudVolumeTexture,makeEmptyCloudVolumeTexture,getMojaveCloudVolumeMode,cloudVolumeGLSL} from './mojaveCloudVolume';
import {SCENIC_LIGHT_DIRS} from './mojaveLighting';
import {readFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
function fixture(){
 const raw=new Uint8Array(CLOUD_W*CLOUD_H*CLOUD_D*4);
 for(let i=0;i<raw.length;i+=4){raw[i+1]=255;raw[i+2]=255;raw[i+3]=255;}
 for(const z of [32,98])raw[((z*CLOUD_H+32)*CLOUD_W+48)*4]=170;
 const hash=()=>createHash('sha256').update(raw).digest('hex');
 const m={version:1,shadowMethod:"sheared-light-prefix-v1",width:CLOUD_W,height:CLOUD_H,depth:CLOUD_D,layerDepth:CLOUD_Z,gutter:1,beta:CLOUD_BETA,sha256:hash(),encoding:'gzip',compressedBytes:123,compressedSha256:'0'.repeat(64),sunDirections:SCENIC_LIGHT_DIRS.slice(0,3).map(d=>new Vector3(...d).normalize().toArray()),clouds:[{min:[-3000,400,-6200],max:[0,2100,-4700]},{min:[300,800,-8900],max:[3500,2500,-6900]}],validation:Array.from({length:2},()=>Array.from({length:3},()=>({n:100,mean:.01,p95:.03,max:.08})))};
 return{raw,m,hash};
}
test('exact volume transfer size, one trilinear linear-color 3D texture and default mode with explicit artist override',()=>{
 const {raw}=fixture(),t=makeCloudVolumeTexture(raw);
 assert.ok(t instanceof Data3DTexture);assert.equal(t.image.data,raw);assert.equal(raw.byteLength,3244032);assert.equal(t.image.width,96);assert.equal(t.image.height,64);assert.equal(t.image.depth,132);assert.equal(t.type,UnsignedByteType);assert.equal(t.colorSpace,NoColorSpace);assert.equal(t.minFilter,LinearFilter);assert.equal(t.magFilter,LinearFilter);assert.equal(t.generateMipmaps,false);assert.equal(t.unpackAlignment,1);t.dispose();
 const neutral=makeEmptyCloudVolumeTexture();assert.equal(neutral.image.width,1);assert.ok(neutral.image.data);assert.deepEqual(Array.from(neutral.image.data),[0,255,255,255]);neutral.dispose();
 assert.equal(getMojaveCloudVolumeMode(''),true);assert.equal(getMojaveCloudVolumeMode('?mojaveClouds=volume'),true);assert.equal(getMojaveCloudVolumeMode('?mojaveClouds=artist'),false);
});
test('integrity, bounds, sun preset, gutter, density boundary, validation and missing resource guards',async()=>{
 const original=globalThis.fetch,{raw,m,hash}=fixture();
 try{
  globalThis.fetch=async input=>String(input).endsWith('.json')?new Response(JSON.stringify(m)):new Response(raw);
  const signal=new AbortController().signal;const good=await fetchVerifiedMojaveCloudVolume(signal);assert.deepEqual(good.bounds,m.clouds);
  m.shadowMethod="old-repeated";await assert.rejects(()=>fetchVerifiedMojaveCloudVolume(signal),/atlas mismatch/);m.shadowMethod="sheared-light-prefix-v1";
  raw[1]=254;await assert.rejects(()=>fetchVerifiedMojaveCloudVolume(signal),/atlas mismatch/);
  m.sha256=hash();await assert.rejects(()=>fetchVerifiedMojaveCloudVolume(signal),/gutter mismatch/);raw[1]=255;m.sha256=hash();
  raw[((1*CLOUD_H+0)*CLOUD_W)*4]=1;raw[0]=1;m.sha256=hash();await assert.rejects(()=>fetchVerifiedMojaveCloudVolume(signal),/boundary/);raw[((1*CLOUD_H+0)*CLOUD_W)*4]=0;raw[0]=0;m.sha256=hash();
  m.clouds[1].max[2]=-6000;await assert.rejects(()=>fetchVerifiedMojaveCloudVolume(signal),/bounds invalid/);m.clouds[1].max[2]=-6900;
  m.sunDirections[0][0]+=1;await assert.rejects(()=>fetchVerifiedMojaveCloudVolume(signal),/lighting changed/);m.sunDirections[0][0]-=1;
  m.validation[0][0].p95=.081;await assert.rejects(()=>fetchVerifiedMojaveCloudVolume(signal),/validation/);m.validation[0][0].p95=.03;
  globalThis.fetch=async()=>new Response('',{status:404});await assert.rejects(()=>fetchVerifiedMojaveCloudVolume(signal),/unavailable/);
 }finally{globalThis.fetch=original;}
});
test('source actual atlas coordinate centers, bounded raymarch, original fallback and optional lifecycle',()=>{
 assert.equal(CLOUD_STEPS,24);assert.equal(CLOUD_MOBILE_STEPS,16);
 assert.match(cloudVolumeGLSL,/layer\*66\.\+1\.5/);assert.match(cloudVolumeGLSL,/vec3\(95\.,63\.,63\.\)/);assert.match(cloudVolumeGLSL,/texture\(uCloudVolume,tex\)/);
 assert.match(cloudVolumeGLSL,/if\(range\.y<=range\.x\)return bg/);assert.match(cloudVolumeGLSL,/float segmentT=exp\(-tau\)/);assert.match(cloudVolumeGLSL,/sampleValue\.g:uTime<1\.5\?sampleValue\.b:sampleValue\.a/);
 const mat=readFileSync('src/app/[locale]/components/3d/scenery/mojaveMaterials.ts','utf8'),cached=readFileSync('src/app/[locale]/components/3d/scenery/MojaveScenery.tsx','utf8'),direct=readFileSync('src/app/[locale]/components/3d/scenery/MojaveDirectScenery.tsx','utf8');
 assert.match(mat,/uAtmosphereMode>\.5&&uCloudMode>\.5&&uTime<2\.5&&uRain<1\./);assert.match(mat,/width<600\?CLOUD_MOBILE_STEPS:CLOUD_STEPS/);assert.match(direct,/createMojaveMaterials\(physicalAtmosphere\)/);
 assert.match(cached,/atmosphereDone&&!mapsReady.current/);assert.match(cached,/cloudReady.current=true;data.revision.invalidate/);assert.match(cached,/if\(cloudReady.current\)canvas.setAttribute\('data-mojave-clouds','volume'\)/);assert.match(cached,/fetchVerifiedMojaveCloudVolume\(abort.signal\)/);assert.match(cached,/maps\[MOJAVE_TEXTURE_PATHS.length\+3\]=t/);assert.match(cached,/catch\(cloudFallback\)/);assert.match(cached,/data.m.setCloudQuality\(reference.width\)/);
});

test('actual baked cloud asset passes runtime integrity and texture contract',async()=>{
 const prefix='public/pipboy/mojave-materials/cloud-volume-v2',packed=readFileSync(prefix+'.rgba.gz'),raw=gunzipSync(packed),manifest=readFileSync(prefix+'.json','utf8'),original=globalThis.fetch;
 try{
  globalThis.fetch=async input=>String(input).endsWith('.json')?new Response(manifest):new Response(new Uint8Array(packed));
  const verified=await fetchVerifiedMojaveCloudVolume(new AbortController().signal);assert.equal(verified.data.length,3244032);assert.equal(verified.bounds.length,2);assert.deepEqual(verified.data,new Uint8Array(raw));
  globalThis.fetch=async input=>String(input).endsWith('.json')?new Response(manifest):new Response(new Uint8Array(raw));
  assert.deepEqual((await fetchVerifiedMojaveCloudVolume(new AbortController().signal)).data,new Uint8Array(raw));
  const t=makeCloudVolumeTexture(verified.data);assert.equal(t.image.depth,132);t.dispose();
 }finally{globalThis.fetch=original;}
});

test('gzip transport integrity and unsupported decode fail closed',async()=>{
 const {raw,m}=fixture(),packed=gzipSync(raw),original=globalThis.fetch,decoder=globalThis.DecompressionStream;
 m.compressedBytes=packed.length;m.compressedSha256=createHash('sha256').update(packed).digest('hex');
 try{
  globalThis.fetch=async input=>String(input).endsWith('.json')?new Response(JSON.stringify(m)):new Response(new Uint8Array(packed));
  const signal=new AbortController().signal;
  assert.deepEqual((await fetchVerifiedMojaveCloudVolume(signal)).data,raw);
  m.compressedSha256='0'.repeat(64);await assert.rejects(()=>fetchVerifiedMojaveCloudVolume(signal),/transport integrity/);
  m.compressedSha256=createHash('sha256').update(packed).digest('hex');
  Object.defineProperty(globalThis,'DecompressionStream',{value:undefined,configurable:true,writable:true});
  await assert.rejects(()=>fetchVerifiedMojaveCloudVolume(signal),/unsupported/);
  globalThis.fetch=async input=>String(input).endsWith('.json')?new Response(JSON.stringify(m)):new Response(raw);
  assert.deepEqual((await fetchVerifiedMojaveCloudVolume(signal)).data,raw);
 }finally{globalThis.fetch=original;Object.defineProperty(globalThis,'DecompressionStream',{value:decoder,configurable:true,writable:true});}
});

test('oversize transfer/metadata/inflated data and pre-abort fail closed',async()=>{
 const original=globalThis.fetch,{raw,m}=fixture(),signal=new AbortController().signal;
 try{
  globalThis.fetch=async input=>String(input).endsWith('.json')?new Response(JSON.stringify(m)):new Response(new Uint8Array(raw.byteLength+1));
  await assert.rejects(()=>fetchVerifiedMojaveCloudVolume(signal),/size limit/);
  globalThis.fetch=async input=>String(input).endsWith('.json')?new Response('x'.repeat(16385)):new Response(raw);
  await assert.rejects(()=>fetchVerifiedMojaveCloudVolume(signal),/size limit/);
  const over=gzipSync(new Uint8Array(raw.byteLength+1));m.compressedBytes=over.length;m.compressedSha256=createHash('sha256').update(over).digest('hex');
  globalThis.fetch=async input=>String(input).endsWith('.json')?new Response(JSON.stringify(m)):new Response(new Uint8Array(over));
  await assert.rejects(()=>fetchVerifiedMojaveCloudVolume(signal),/size limit/);
  const ac=new AbortController();ac.abort();await assert.rejects(()=>fetchVerifiedMojaveCloudVolume(ac.signal),/abort/i);
 }finally{globalThis.fetch=original;}
});
