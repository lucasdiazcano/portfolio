/** Fixed parallel pinhole views; globally log-companded scene-linear RGB, then reversible predictor/DEFLATE. */
export type LightFieldView={dxM:number;dyM:number};
export type LightFieldChunk={file:string;bytes:number;sha256:string};
export type LightFieldManifest={width:number;height:number;paddedWidth:number;paddedHeight:number;padX:number;padY:number;referenceM:number;focalMm:number;sensorMm:number;fStop:number;minMm:number;maxMm:number;bytes:number;rawBytes:number;sha256:string;residualSha256:string;codesSha256:string;encoding:string;compandK:number;maxRadiance:number;levels:number;chunks:readonly LightFieldChunk[];sourceSha256:string;views:readonly LightFieldView[]};
export const LIGHTFIELD_MAX_BYTES=4_200_000;
const RADIANCE=Float32Array.from({length:256},(_,i)=>.02*Math.expm1(i/255*Math.log1p(64/.02)));
export function compandedValue(v:number){return RADIANCE[v];}
const shaPattern=/^[a-f0-9]{64}$/;
export function validateLightFieldManifest(m:LightFieldManifest){
 if(m.views.length!==32||m.width!==352||m.height!==242||m.paddedWidth!==386||m.paddedHeight!==266||m.padX!==17||m.padY!==12||m.rawBytes!==m.paddedWidth*m.paddedHeight*3*m.views.length||m.bytes>LIGHTFIELD_MAX_BYTES||m.bytes<1||m.encoding!=='log8-g-rg-bg-paeth-planar-deflate'||m.compandK!==.02||m.maxRadiance!==64||m.levels!==255)throw new RangeError('Invalid light-field dimensions or encoding');
 if(!Number.isFinite(m.referenceM)||m.referenceM<=0||m.minMm!==330||m.maxMm!==400||m.focalMm!==72||m.sensorMm!==36||m.fStop!==2.8||![m.sha256,m.residualSha256,m.codesSha256,m.sourceSha256].every(s=>shaPattern.test(s))||m.views.some(p=>!Number.isFinite(p.dxM)||!Number.isFinite(p.dyM)||Math.hypot(p.dxM,p.dyM)>.072/(2*2.8)+1e-12))throw new RangeError('Invalid pupil geometry');
 if(m.chunks.length<1||m.chunks.length>8||m.chunks.reduce((sum,c)=>sum+c.bytes,0)!==m.bytes||m.chunks.some((c,i)=>c.file!=='pupils-'+String(i).padStart(2,'0')+'.bin'||!Number.isSafeInteger(c.bytes)||c.bytes<1||c.bytes>600000||!shaPattern.test(c.sha256)))throw new RangeError('Invalid pupil chunks');
}
function paeth(a:number,b:number,c:number){const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;}
/** Restore modulo-256 Paeth residuals in view/channel/row layout, then invert G,R-G,B-G decorrelation.
 * Returns contiguous RGB bytes. Prediction is lossless relative to the globally quantized codes. */
export function restorePupilCodes(m:LightFieldManifest,residual:Uint8Array){
 validateLightFieldManifest(m);if(residual.byteLength!==m.rawBytes)throw new RangeError('Wrong expanded bank length');
 const n=m.paddedWidth*m.paddedHeight,w=m.paddedWidth,h=m.paddedHeight,out=new Uint8Array(residual.length);
 for(let view=0;view<m.views.length;view++){const base=view*n*3;
  for(let channel=0;channel<3;channel++){const off=base+channel*n;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const at=off+y*w+x,a=x?residual[at-1]:0,b=y?residual[at-w]:0,c=x&&y?residual[at-w-1]:0;residual[at]=(residual[at]+paeth(a,b,c))&255;}}
  for(let i=0;i<n;i++){const g=residual[base+i],j=base+3*i;out[j]=(g+residual[base+n+i])&255;out[j+1]=g;out[j+2]=(g+residual[base+2*n+i])&255;}
 }
 return out;
}
/** Pixel sampling displacement relative to central reference-plane aligned pupil views.
 * Camera +y is image-up, so row displacement has opposite sign. */
export function pupilShift(m:LightFieldManifest,view:LightFieldView,focusMm:number){
 if(!Number.isFinite(focusMm)||focusMm<m.minMm||focusMm>m.maxMm)throw new RangeError('Unsupported focus distance');
 const k=m.width*m.focalMm/m.sensorMm*(1/m.referenceM-1000/focusMm);
 return {dx:k*view.dxM,dy:-k*view.dyM};
}
type Sample={base:number;w00:number;w01:number;w10:number;w11:number};
export function prepareLightField(m:LightFieldManifest,focusMm:number){
 const stride=m.paddedWidth*3,viewSize=m.paddedHeight*stride;
 return m.views.map((v,i):Sample=>{
  const {dx,dy}=pupilShift(m,v,focusMm),sx=dx+m.padX,sy=dy+m.padY,x=Math.floor(sx),y=Math.floor(sy),fx=sx-x,fy=sy-y;
  if(x<0||y<0||x+m.width>=m.paddedWidth||y+m.height>=m.paddedHeight)throw new RangeError('Refocus outside verified overscan');
  return {base:i*viewSize+y*stride+x*3,w00:(1-fx)*(1-fy),w01:fx*(1-fy),w10:(1-fx)*fy,w11:fx*fy};
 });
}
export const sceneDisplay=(r:number,g:number,b:number):readonly[number,number,number]=>{
 const Y=.6*(.2126*r+.7152*g+.0722*b),scale=.6/(1+Y);
 const s=(x:number)=>{const v=Math.max(0,Math.min(1,x*scale));return Math.round(255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055));};
 return [s(r),s(g),s(b)];
};
/** Sum bilinearly reprojected linear radiance, then apply one common fixed display transform.
 * A bounded row block gives localization/cancellation without weakening quadrature. */
export function lightFieldRows(m:LightFieldManifest,bank:Uint8Array,samples:readonly Sample[],output:Uint8ClampedArray,startY=0,endY=m.height){
 const stride=m.paddedWidth*3,span=m.width*3,n=(endY-startY)*span,acc=new Float64Array(n);
 for(const v of samples){for(let y=startY;y<endY;y++){let src=v.base+y*stride,dst=(y-startY)*span;const limit=src+span;for(;src<limit;src++,dst++){
   acc[dst]+=RADIANCE[bank[src]]*v.w00+RADIANCE[bank[src+3]]*v.w01+RADIANCE[bank[src+stride]]*v.w10+RADIANCE[bank[src+stride+3]]*v.w11;
 }}}
 const inv=1/samples.length;
 for(let i=0,j=startY*m.width*4;i<n;i+=3,j+=4){const [r,g,b]=sceneDisplay(acc[i]*inv,acc[i+1]*inv,acc[i+2]*inv);output[j]=r;output[j+1]=g;output[j+2]=b;output[j+3]=255;}
}
const digest=async(data:Uint8Array<ArrayBuffer>)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');
async function readExact(stream:ReadableStream<Uint8Array>,bytes:number,signal:AbortSignal,progress?:(n:number)=>void){
 const data=new Uint8Array(bytes),reader=stream.getReader();let offset=0;
 try{while(true){if(signal.aborted)throw new DOMException('Aborted','AbortError');const {done,value}=await reader.read();if(done)break;if(!value||offset+value.length>data.length)throw new Error('Pupil bank too long');data.set(value,offset);offset+=value.length;progress?.(offset);}if(offset!==data.length)throw new Error('Pupil bank truncated');}
 finally{await reader.cancel().catch(()=>{});}
 return data;
}
export async function fetchLightField(m:LightFieldManifest,base:string,signal:AbortSignal,progress:(fraction:number)=>void){
 validateLightFieldManifest(m);
 const compressed=new Uint8Array(m.bytes);let offset=0;
 for(const chunk of m.chunks){const response=await fetch(base+chunk.file,{signal});if(!response.ok||!response.body)throw new Error('Pupil bank unavailable');
  const declared=response.headers.get('content-length');if(declared!==null&&!response.headers.get('content-encoding')&&Number(declared)!==chunk.bytes)throw new Error('Pupil chunk size mismatch');
  const b=await readExact(response.body,chunk.bytes,signal,n=>progress((offset+n)/m.bytes));if(await digest(b)!==chunk.sha256)throw new Error('Pupil chunk digest mismatch');compressed.set(b,offset);offset+=b.length;
 }
 if(await digest(compressed)!==m.sha256)throw new Error('Pupil aggregate digest mismatch');
 if(typeof DecompressionStream==='undefined')throw new Error('Browser decompression unavailable');
 const residual=await readExact(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate')),m.rawBytes,signal);
 if(await digest(residual)!==m.residualSha256)throw new Error('Pupil residual digest mismatch');
 if(signal.aborted)throw new DOMException('Aborted','AbortError');
 const codes=restorePupilCodes(m,residual);if(await digest(codes)!==m.codesSha256)throw new Error('Pupil decoded digest mismatch');
 if(signal.aborted)throw new DOMException('Aborted','AbortError');return codes;
}
