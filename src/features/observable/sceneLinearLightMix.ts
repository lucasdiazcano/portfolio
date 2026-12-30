/** Bounded local mixer of three disjoint scene-linear Cycles radiance bases.
 * The only varying quantities are fixed-position key-light powers; no geometry
 * changes or interpolation of display-encoded imagery.
 */
export const LIGHT_MIX_WIDTH=480,LIGHT_MIX_HEIGHT=360;
export const LIGHT_MIX_PIXELS=LIGHT_MIX_WIDTH*LIGHT_MIX_HEIGHT;
export const LIGHT_MIX_CHANNELS=LIGHT_MIX_PIXELS*3;
export const LIGHT_MIX_BYTES=LIGHT_MIX_CHANNELS*3*2;
export interface LightMixManifest{
 width:number;height:number;order:string[];encoding:string;sourceSha256:string;assetSha256:string;bytes:number;exposure:number;samples:number;
}
export const LIGHT_MIX_SOURCE='6320a555dc3da0b755335d19af9b3d3bf9095f3e52a58afca27d22b2bdef98b1';
export function validateLightMixManifest(m:LightMixManifest){
 if(m.width!==LIGHT_MIX_WIDTH||m.height!==LIGHT_MIX_HEIGHT||m.bytes!==LIGHT_MIX_BYTES||m.encoding!=='float16le-rgb'||m.order.join(',')!=='base,left,right'||m.sourceSha256!==LIGHT_MIX_SOURCE||!/^[a-f0-9]{64}$/.test(m.assetSha256)||!Number.isFinite(m.exposure)||m.exposure<=0)throw new RangeError('Invalid bounded light-mix manifest');
 return m;
}
export function decodePositiveHalf(word:number){
 if(!Number.isInteger(word)||word<0||word>65535)throw new RangeError('Invalid half-float word');
 const sign=word&0x8000,exp=(word>>10)&31,mant=word&1023;
 if(exp===31||(sign&&(exp||mant)))throw new RangeError('Nonfinite or negative radiance');
 return exp===0?mant*2**-24:(1024+mant)*2**(exp-25);
}
let half:Float32Array|null=null;
const halfTable=()=>half??=Float32Array.from({length:0x7c00},(_,i)=>decodePositiveHalf(i));
export function decodeLightMix(buffer:ArrayBuffer):Float32Array{
 if(buffer.byteLength!==LIGHT_MIX_BYTES)throw new RangeError('Incorrect light-mix byte length');
 const HALF=halfTable(),data=new DataView(buffer),out=new Float32Array(LIGHT_MIX_CHANNELS*3);
 for(let i=0;i<out.length;i++){
  const word=data.getUint16(i*2,true),mag=word&0x7fff;
  if(mag>=HALF.length||((word&0x8000)&&mag!==0))throw new RangeError('Invalid scene-linear half-float sample');
  out[i]=HALF[mag];
 }
 return out;
}
export function srgbCodeReference(x:number):number{
 const v=Math.max(0,Math.min(1,x));
 return Math.round(255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055));
}
const inverseSrgb=(v:number)=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
// Table plus exact rounding-boundary correction: a bin spans <0.051 sRGB
// output code at the steepest (dark) part of the transfer, so at most one
// increment is required. Avoid 518k fractional powers per slider update.
let oetf:Uint8Array|null=null,boundary:Float64Array|null=null;
const transferTables=()=>{oetf??=Uint8Array.from({length:65536},(_,i)=>srgbCodeReference(i/65535));boundary??=Float64Array.from({length:255},(_,i)=>inverseSrgb((i+.5)/255));};
export function srgbCode(x:number){
 if(x<=0)return 0;if(x>=1)return 255;
 if(!oetf||!boundary)transferTables();
 const k=oetf![Math.floor(x*65535)];
 return k<255&&x>=boundary![k]?k+1:k;
}
export function displayLightMixPixel(r:number,g:number,b:number,exposure:number){
 const y=exposure*(.2126*r+.7152*g+.0722*b),scale=exposure/(1+y);
 return [srgbCode(r*scale),srgbCode(g*scale),srgbCode(b*scale)] as const;
}
export type LightMixStats={leftPercent:number;meanSceneLinear:number;clippedFraction:number};
export function renderLightMix(data:Float32Array,leftPercent:number,exposure:number,out:Uint8ClampedArray):LightMixStats{
 if(data.length!==LIGHT_MIX_CHANNELS*3||out.length!==LIGHT_MIX_PIXELS*4||!Number.isFinite(leftPercent)||leftPercent<0||leftPercent>100||!Number.isFinite(exposure)||exposure<=0)throw new RangeError('Invalid bounded light mix');
 const w=leftPercent/100,v=1-w,n=LIGHT_MIX_CHANNELS;let totalY=0,clipped=0;
 for(let i=0,j=0;i<n;i+=3,j+=4){
  const r=data[i]+w*data[n+i]+v*data[2*n+i],g=data[i+1]+w*data[n+i+1]+v*data[2*n+i+1],b=data[i+2]+w*data[n+i+2]+v*data[2*n+i+2];
  const y=.2126*r+.7152*g+.0722*b;totalY+=y;
  const s=exposure/(1+exposure*y),rr=r*s,gg=g*s,bb=b*s;
  if(rr>1||gg>1||bb>1)clipped++;
  out[j]=srgbCode(rr);out[j+1]=srgbCode(gg);out[j+2]=srgbCode(bb);out[j+3]=255;
 }
 return {leftPercent,meanSceneLinear:totalY/LIGHT_MIX_PIXELS,clippedFraction:clipped/LIGHT_MIX_PIXELS};
}
export async function fetchLightMix(manifest:LightMixManifest,signal:AbortSignal,reload=false):Promise<Float32Array>{
 const m=validateLightMixManifest(manifest);
 if(!globalThis.crypto?.subtle)throw new Error('Secure browser digest unavailable');
 const response=await fetch('/observable/light-mix/bases.bin',{signal,cache:reload?'reload':'force-cache'});
 if(!response.ok)throw new Error('Light-mix asset unavailable');
 const length=response.headers.get('content-length');
 if(length!==null&&!response.headers.get('content-encoding')&&Number(length)!==m.bytes)throw new Error('Unexpected light-mix content length');
 // Read only the admitted byte count even if a bad response has no length.
 if(!response.body)throw new Error('Light-mix stream unavailable');
 const reader=response.body.getReader(),bytes=new Uint8Array(m.bytes);let offset=0;
 try{
  while(true){const {done,value}=await reader.read();if(done)break;if(offset+value.length>bytes.length){await reader.cancel();throw new Error('Oversized light-mix asset')}bytes.set(value,offset);offset+=value.length;}
 }finally{reader.releaseLock()}
 if(signal.aborted)throw new DOMException('Light mix cancelled','AbortError');
 if(offset!==bytes.length)throw new Error('Incomplete light-mix asset');
 const digest=await crypto.subtle.digest('SHA-256',bytes),hex=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
 if(hex!==m.assetSha256)throw new Error('Light-mix digest mismatch');
 return decodeLightMix(bytes.buffer);
}
