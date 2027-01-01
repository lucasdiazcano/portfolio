import {Data3DTexture,RGBAFormat,UnsignedByteType,NoColorSpace,LinearFilter,ClampToEdgeWrapping,Vector3} from 'three';
import {SCENIC_LIGHT_DIRS} from './mojaveLighting';
export const CLOUD_VOLUME_PATH='/pipboy/mojave-materials/cloud-volume-v2';
export const CLOUD_W=96,CLOUD_H=64,CLOUD_Z=64,CLOUD_GUTTER=1,CLOUD_LAYERS=2,CLOUD_D=(CLOUD_Z+2*CLOUD_GUTTER)*CLOUD_LAYERS;
export const CLOUD_BETA=.006;
export const CLOUD_STEPS=24;
export const CLOUD_MOBILE_STEPS=16;
export const getMojaveCloudVolumeMode=(search:string)=>new URLSearchParams(search).get('mojaveClouds')!=='artist';
type V3=readonly [number,number,number];
export type CloudVolumeBounds={min:V3;max:V3};
type Manifest={version:number;shadowMethod:string;width:number;height:number;depth:number;layerDepth:number;gutter:number;beta:number;sha256:string;encoding:string;compressedBytes:number;compressedSha256:string;sunDirections:number[][];clouds:CloudVolumeBounds[];validation:{n:number;mean:number;p95:number;max:number}[][]};
const near=(a:number,b:number)=>Number.isFinite(a)&&Math.abs(a-b)<1e-10;
const finite3=(a:unknown):a is V3=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
async function sha(bytes:ArrayBuffer){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');}
// Do not buffer arbitrary-length bodies or inflate past the fixed atlas
// contract, including malformed same-origin/CDN responses.
async function readBounded(body:ReadableStream<Uint8Array>|null,limit:number,signal:AbortSignal){
 if(!body)throw Error('Cloud transport empty');
 const reader=body.getReader(),bytes=new Uint8Array(limit);let offset=0;
 const abort=()=>{void reader.cancel(signal.reason).catch(()=>{});};
 signal.addEventListener('abort',abort,{once:true});
 try{
  signal.throwIfAborted();
  while(true){
   const {value,done}=await reader.read();signal.throwIfAborted();
   if(done)break;
   if(value.byteLength>limit-offset){await reader.cancel();throw Error('Cloud transport exceeds size limit');}
   bytes.set(value,offset);offset+=value.byteLength;
  }
  return offset===limit?bytes.buffer:bytes.slice(0,offset).buffer;
 }finally{signal.removeEventListener('abort',abort);reader.releaseLock();}
}
export async function fetchVerifiedMojaveCloudVolume(signal:AbortSignal){
 const get=async(path:string)=>{const r=await fetch(path,{signal});if(!r.ok)throw Error('Cloud volume unavailable');return r;};
 const [raw,metadata]=await Promise.all([get(CLOUD_VOLUME_PATH+'.rgba.gz'),get(CLOUD_VOLUME_PATH+'.json')]);
 const expected=CLOUD_W*CLOUD_H*CLOUD_D*4;
 const [transfer,metadataBytes]=await Promise.all([readBounded(raw.body,expected,signal),readBounded(metadata.body,16384,signal)]);
 const m=JSON.parse(new TextDecoder().decode(metadataBytes)) as Manifest;
 if(m.encoding!=='gzip'||!Number.isInteger(m.compressedBytes)||m.compressedBytes<=0||m.compressedBytes>=expected||!(/^[a-f0-9]{64}$/).test(m.compressedSha256))throw Error('Cloud transport metadata mismatch');
 let bytes=transfer;
 // Some CDNs may transparently decode gzip before Fetch exposes the body.
 // Always verify the final exact raw SHA, and never decode it twice.
 if(transfer.byteLength!==expected){
  if(transfer.byteLength!==m.compressedBytes||await sha(transfer)!==m.compressedSha256)throw Error('Cloud transport integrity mismatch');
  if(typeof DecompressionStream==='undefined')throw Error('Cloud gzip unsupported');
  bytes=await readBounded(new Blob([transfer]).stream().pipeThrough(new DecompressionStream('gzip')),expected,signal);
 }
 if(m.version!==1||m.shadowMethod!=='sheared-light-prefix-v1'||m.width!==CLOUD_W||m.height!==CLOUD_H||m.depth!==CLOUD_D||m.layerDepth!==CLOUD_Z||m.gutter!==CLOUD_GUTTER||!near(m.beta,CLOUD_BETA)||bytes.byteLength!==CLOUD_W*CLOUD_H*CLOUD_D*4||await sha(bytes)!==m.sha256)throw Error('Cloud volume atlas mismatch');
 if(m.sunDirections?.length!==3||!m.sunDirections.every((d,i)=>finite3(d)&&d.every((v,j)=>near(v,new Vector3(...SCENIC_LIGHT_DIRS[i]).normalize().toArray()[j]))))throw Error('Cloud lighting changed');
 if(m.clouds?.length!==2||!m.clouds.every(c=>finite3(c.min)&&finite3(c.max)&&c.min.every((v,i)=>v<c.max[i]&&Math.abs(v)<15000&&Math.abs(c.max[i])<15000)&&c.min[1]>100&&c.max[2]<-1000)||m.clouds[1].max[2]>=m.clouds[0].min[2])throw Error('Cloud bounds invalid');
 if(m.validation?.length!==2||!m.validation.every(row=>row.length===3&&row.every(r=>r.n===100&&Number.isFinite(r.mean)&&r.mean>=0&&Number.isFinite(r.p95)&&r.p95>=0&&r.p95<.08&&Number.isFinite(r.max)&&r.max>=r.p95&&r.max<.2)))throw Error('Cloud shadow reference validation unavailable');
 const data=new Uint8Array(bytes);
 // Each cloud's density is strictly zero on every boundary plane; the
 // duplicate z gutters must match adjacent planes exactly in every channel.
 const plane=CLOUD_W*CLOUD_H*4;
 for(let c=0;c<2;c++){
  const z0=c*(CLOUD_Z+2)+1,z1=z0+CLOUD_Z-1;
  for(let k=0;k<plane;k++)if(data[(z0-1)*plane+k]!==data[z0*plane+k]||data[(z1+1)*plane+k]!==data[z1*plane+k])throw Error('Cloud atlas gutter mismatch');
  let dense=false;
  for(let z=z0;z<=z1;z++)for(let y=0;y<CLOUD_H;y++)for(let x=0;x<CLOUD_W;x++){
   const value=data[((z*CLOUD_H+y)*CLOUD_W+x)*4];if(value>0)dense=true;
   if((z===z0||z===z1||y===0||y===CLOUD_H-1||x===0||x===CLOUD_W-1)&&value!==0)throw Error('Cloud density touches atlas boundary');
  }
  if(!dense)throw Error('Empty cloud field');
 }
 return {data,bounds:m.clouds};
}
export function makeCloudVolumeTexture(data:Uint8Array){
 if(data.byteLength!==CLOUD_W*CLOUD_H*CLOUD_D*4)throw Error('Cloud 3D texture size');
 const t=new Data3DTexture(data,CLOUD_W,CLOUD_H,CLOUD_D);
 t.format=RGBAFormat;t.type=UnsignedByteType;t.colorSpace=NoColorSpace;t.minFilter=t.magFilter=LinearFilter;t.wrapS=t.wrapT=t.wrapR=ClampToEdgeWrapping;t.generateMipmaps=false;t.unpackAlignment=1;t.needsUpdate=true;return t;
}
export function makeEmptyCloudVolumeTexture(){
 const t=new Data3DTexture(new Uint8Array([0,255,255,255]),1,1,1);t.format=RGBAFormat;t.type=UnsignedByteType;t.minFilter=t.magFilter=LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;
}
export const cloudVolumeGLSL=`
#if defined(MOJAVE_CLOUD_VOLUME) && defined(MOJAVE_ATMOSPHERE)
uniform highp sampler3D uCloudVolume;
uniform vec3 uCloudEye,uCloudMin0,uCloudMax0,uCloudMin1,uCloudMax1;
uniform int uCloudSteps;
uniform float uCloudMode;
vec2 cloudSlab(float o,float d,float lo,float hi){
 if(abs(d)<1.e-10)return o>=lo&&o<=hi?vec2(-1.e7,1.e7):vec2(1.,-1.);
 float a=(lo-o)/d,b=(hi-o)/d;return vec2(min(a,b),max(a,b));
}
vec2 cloudBox(vec3 o,vec3 d,vec3 lo,vec3 hi){
 vec2 x=cloudSlab(o.x,d.x,lo.x,hi.x),y=cloudSlab(o.y,d.y,lo.y,hi.y),z=cloudSlab(o.z,d.z,lo.z,hi.z);
 if(x.y<x.x||y.y<y.x||z.y<z.x)return vec2(0.,-1.);
 return vec2(max(0.,max(x.x,max(y.x,z.x))),min(x.y,min(y.y,z.y)));
}
// Texel-center mapping. Both 64-slice cloud fields have duplicate z gutters.
// World bounds are inclusive grid endpoints, not half-cell centers.
vec4 cloudSample(vec3 p,vec3 lo,vec3 hi,float layer){
 vec3 u=clamp((p-lo)/(hi-lo),0.,1.);
 vec3 tex=(vec3(.5,.5,layer*66.+1.5)+u*vec3(95.,63.,63.))/vec3(96.,64.,132.);
 return texture(uCloudVolume,tex);
}
float cloudHG(float c,float g){return (1.-g*g)/(4.*ATM_PI*pow(max(1.+g*g-2.*g*c,1.e-6),1.5));}
vec3 cloudLayer(vec3 o,vec3 d,vec3 sun,vec3 bg,vec3 lo,vec3 hi,float layer,int steps){
 vec2 range=cloudBox(o,d,lo,hi);if(range.y<=range.x)return bg;
 float ds=(range.y-range.x)/float(steps),T=1.;vec3 L=vec3(0.);
 vec3 direct=atmSunT(ATM_EYE+(lo.y+hi.y)*.5,sun.y);
 float phase=4.*ATM_PI*cloudHG(dot(d,sun),.55);
 // Broad height-dependent sky fill approximates unresolved multiple scattering;
 // it is not a calibrated radiative transfer solution.
 vec3 ambient=mix(uTop,uHorizon,.48)*.82+vec3(.055);
 for(int s=0;s<${CLOUD_STEPS};s++){
  if(s>=steps||T<.004)break;
  vec3 x=o+d*(range.x+(float(s)+.5)*ds);
  vec4 sampleValue=cloudSample(x,lo,hi,layer);
  float tau=sampleValue.r*${CLOUD_BETA}*ds;
  if(tau<1.e-5)continue;
  // Direct self-shadow transmission baked from the exact quantized density
  // for the actual three sun presets; no runtime shadow ray loop.
  float sunlight=uTime<.5?sampleValue.g:uTime<1.5?sampleValue.b:sampleValue.a;
  float height=clamp((x.y-lo.y)/(hi.y-lo.y),0.,1.);
  vec3 source=ambient*mix(.66,1.,height)+direct*(1.55*phase*sunlight);
  float segmentT=exp(-tau);L+=T*(1.-segmentT)*source;T*=segmentT;
 }
 float alpha=1.-T;if(alpha<1.e-6)return bg;
 float distance=(range.x+range.y)*.5,h0=ATM_EYE+o.y,h1=max(0.,h0+d.y*distance);
 vec3 airT=exp(-ATM_BR*atmColumn(h0,h1,distance,8000.)-ATM_BME*atmColumn(h0,h1,distance,1200.));
 vec3 tone=atmDisplayShoulder(L/max(alpha,1.e-6));
 return bg+airT*alpha*(tone-bg);
}
vec3 cloudVolumeSky(vec3 d,vec3 sun,vec3 bg){
 vec3 o=(uCloudEye-vec3(0.,1.9,0.))/.034;
 vec3 farCloud=cloudLayer(o,d,sun,bg,uCloudMin1,uCloudMax1,1.,uCloudSteps);
 return cloudLayer(o,d,sun,farCloud,uCloudMin0,uCloudMax0,0.,uCloudSteps);
}
#endif
`;
