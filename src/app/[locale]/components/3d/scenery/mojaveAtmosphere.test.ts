import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {Color,Vector3,NoColorSpace,HalfFloatType,LinearFilter} from 'three';
import {ATM_W,ATM_H,ATM_LAYERS,ATM_ATLAS_H,ATM_R,ATM_TOP,ATM_EYE,ATM_VISUAL_RANGE,ATM_G,ATM_BETA_R,ATM_BETA_M_EXT,ATM_BETA_M_SCAT,fetchVerifiedMojaveAtmosphere,makeMojaveAtmosphereTexture,getMojaveAtmosphereMode,atmosphereGLSL} from './mojaveAtmosphere';
import {SCENIC_LIGHT_DIRS} from './mojaveLighting';
import {readFileSync} from 'node:fs';
test('bounded actual atmosphere texture contract, exact constants and exposure provenance, fail-closed synthetic corrupted atlas',async()=>{
 assert.equal(getMojaveAtmosphereMode(''),true);assert.equal(getMojaveAtmosphereMode('?mojaveAtmosphere=physical'),true);assert.equal(getMojaveAtmosphereMode('?mojaveAtmosphere=artist'),false);
 const size=ATM_W*ATM_ATLAS_H*4,bits=new Uint16Array(size);for(let i=3;i<size;i+=4)bits[i]=15360;
 const raw=new Uint8Array(bits.length*2),dv=new DataView(raw.buffer);for(let i=0;i<size;i++)dv.setUint16(i*2,bits[i],true);
 const sha=()=>createHash('sha256').update(raw).digest('hex'),top='#326fa9',ref=[.006,.009,.016],luma=(v:number[])=>.2126*v[0]+.7152*v[1]+.0722*v[2],target=luma(new Color(top).toArray());
 const m={version:1,width:ATM_W,height:ATM_H,layers:ATM_LAYERS,gutter:1,sha256:sha(),sunDirections:SCENIC_LIGHT_DIRS.map(d=>new Vector3(...d).normalize().toArray()),dayTop:top,dayReferenceRadiance:ref,dayTargetLuminance:target,displayScale:target/luma(ref),observerAltitude:ATM_EYE,earthRadius:ATM_R,topAltitude:ATM_TOP,rayleighScale:8000,aerosolScale:1200,betaR:ATM_BETA_R,betaMExt:ATM_BETA_M_EXT,betaMScat:ATM_BETA_M_SCAT,visualRange:ATM_VISUAL_RANGE,g:ATM_G,demScale:.034};
 const original=globalThis.fetch;try{
  globalThis.fetch=async(input)=>String(input).endsWith('.json')?new Response(JSON.stringify(m)):new Response(raw);
  const r=await fetchVerifiedMojaveAtmosphere(new AbortController().signal,top);assert.deepEqual(r.bits,bits);
  const tex=makeMojaveAtmosphereTexture(r.bits);assert.equal(tex.image.width,128);assert.equal(tex.image.height,264);assert.equal(tex.type,HalfFloatType);assert.equal(tex.colorSpace,NoColorSpace);assert.equal(tex.minFilter,LinearFilter);assert.equal(tex.generateMipmaps,false);tex.dispose();
  m.displayScale*=1.1;await assert.rejects(()=>fetchVerifiedMojaveAtmosphere(new AbortController().signal,top),/exposure anchor/);m.displayScale/=1.1;
  raw[0]^=1;await assert.rejects(()=>fetchVerifiedMojaveAtmosphere(new AbortController().signal,top),/atlas mismatch/);raw[0]^=1;
  const k=3*(ATM_H+2)*ATM_W*4;dv.setUint16(k*2,15361,true);m.sha256=sha();await assert.rejects(()=>fetchVerifiedMojaveAtmosphere(new AbortController().signal,top),/transmittance exceeds one/);dv.setUint16(k*2,0,true);m.sha256=sha();
  await assert.rejects(()=>fetchVerifiedMojaveAtmosphere(new AbortController().signal,'#000000'),/physical constants changed/);
 }finally{globalThis.fetch=original;}
});
test('source keeps near neutral, shared far metric, same day LUT and explicit night/rain fallback',()=>{
 assert.match(atmosphereGLSL,/vDepth=max\(0\.,-p.z\);/);assert.match(atmosphereGLSL,/if\(vDepth<=14\.\)return artistHaze/);assert.match(atmosphereGLSL,/smoothstep\(14\.,64\.,vDepth\)/);assert.match(atmosphereGLSL,/smoothstep\(28\.,54\.,-p.z\)/);assert.match(atmosphereGLSL,/atmDisplayShoulder\(rgb\*T\+scatter\)/);assert.match(atmosphereGLSL,/return atmDisplayShoulder\(light\)/);assert.match(atmosphereGLSL,/knee=\.62,cap=\.94/);
 const s=readFileSync('src/app/[locale]/components/3d/scenery/mojaveMaterials.ts','utf8');assert.match(s,/uAtmosphereMode>\.5&&uTime<2\.5/);assert.match(s,/mix\(atmAerial\(rgb,artistHaze,vWorld,uEye,uSunDir\),artistHaze,clamp\(uRain,0\.,1\.\)\)/);assert.match(s,/uTime<2\.5&&d.y>0\./);assert.match(s,/mix\(rgb,atmSky\(d,uSunDir,uTime\),smoothstep\(0\.,\.06,d.y\)\*\(1\.-clamp\(uRain,0\.,1\.\)\)\)/);
});
test('actual generated half LUT and manifest match runtime verified atlas binding',async()=>{
 const original=globalThis.fetch;try{
  globalThis.fetch=async(input)=>new Response(new Uint8Array(readFileSync('public'+String(input))));
  const r=await fetchVerifiedMojaveAtmosphere(new AbortController().signal,'#326fa9');
  assert.equal(r.bits.length,ATM_W*ATM_ATLAS_H*4);assert.ok(r.displayScale>16&&r.displayScale<17);
  const t=makeMojaveAtmosphereTexture(r.bits);assert.equal(t.image.height,264);t.dispose();
 }finally{globalThis.fetch=original;}
});
