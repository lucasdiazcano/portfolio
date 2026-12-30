// Symmetric lossless glass-air-glass plane-wave transfer. All lengths nm.
// Convention exp(i k_parallel x - i omega t), tangential E normalized to incident E.
import {srgbCode} from './sceneLinearLightMix';
export const FTIR={glass:1.5,air:1,zMin:-600,zMax:1400,xHalf:562.5,critical:Math.asin(1/1.5)*180/Math.PI} as const;
export const FTIR_WAVELENGTHS=[450,550,650] as const;
export const FTIR_WIDTH=560,FTIR_HEIGHT=315;
export type Polarization='s'|'p';
type Complex=readonly [number,number];
export type FtirState=ReturnType<typeof frustratedTir>;
export function multiply(a:Complex,b:Complex):Complex{return [a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]]}
const cis=(phase:number):Complex=>[Math.cos(phase),Math.sin(phase)];
export function frustratedTir(wavelength:number,angle:number,gap:number,polarization:Polarization){
 if(!FTIR_WAVELENGTHS.some(v=>v===wavelength)||!Number.isFinite(angle)||angle<42||angle>75||!Number.isFinite(gap)||gap<0||gap>800||!['s','p'].includes(polarization))throw new RangeError('Invalid FTIR parameters');
 const theta=angle*Math.PI/180,k0=2*Math.PI/wavelength,n=FTIR.glass,parallel=n*Math.sin(theta),q=n*Math.cos(theta),kappa=Math.sqrt(parallel*parallel-1);
 const kz=k0*q,K=k0*kappa,kx=k0*parallel,Y=polarization==='s'?q:n*n/q;
 // Y/Y_gap = i b, including TM tangential-electric-field sign.
 const b=polarization==='s'?-q/kappa:n*n*kappa/q;
 const h=K*gap,C=Math.cosh(h),S=Math.sinh(h),imag=.5*(b-1/b)*S;
 const T=1/(C*C+imag*imag),t:Complex=[C*T,-imag*T];
 const r=multiply(t,[0,.5*(b+1/b)*S]);
 return {wavelength,angle,gap,polarization,kz,K,kx,Y,b,T,R:r[0]*r[0]+r[1]*r[1],t,r,penetration:1/K};
}
/** Complex normalized tangential E and H (H uses a common dimensionless admittance). */
export function opticalField(s:FtirState,z:number):{E:Complex;H:Complex}{
 if(!Number.isFinite(z))throw new RangeError('Invalid coordinate');
 if(z<0){
  const i=cis(s.kz*z),r=multiply(s.r,cis(-s.kz*z));
  return {E:[i[0]+r[0],i[1]+r[1]],H:[s.Y*(i[0]-r[0]),s.Y*(i[1]-r[1])]};
 }
 if(z>s.gap){const E=multiply(s.t,cis(s.kz*(z-s.gap)));return {E,H:[E[0]*s.Y,E[1]*s.Y]}}
 const h=s.K*(s.gap-z),C=Math.cosh(h),S=Math.sinh(h);
 return {E:multiply(s.t,[C,s.b*S]),H:multiply(s.t,[s.Y*C,-s.Y*S/s.b])};
}
export function signedField(state:FtirState,z:number,x:number,phase:number){
 const E=opticalField(state,z).E,phi=state.kx*x-phase;
 return E[0]*Math.cos(phi)-E[1]*Math.sin(phi);
}
export function fieldColor(value:number):[number,number,number]{
 const a=Math.min(1,Math.abs(value)/2),base=[.008,.017,.035],end=value<0?[.022,.48,.86]:[1,.38,.065];
 return [srgbCode(base[0]+a*(end[0]-base[0])),srgbCode(base[1]+a*(end[1]-base[1])),srgbCode(base[2]+a*(end[2]-base[2]))];
}
const LUT_N=8193;
let palette:Uint8Array|undefined;
function makePalette(){const p=new Uint8Array(LUT_N*3);for(let i=0;i<LUT_N;i++)p.set(fieldColor(4*i/(LUT_N-1)-2),3*i);return p}
export function ftirRaster(state:FtirState,phase:number,out:Uint8ClampedArray,width=FTIR_WIDTH,height=FTIR_HEIGHT){
 if(!Number.isFinite(phase)||out.length!==width*height*4)throw new RangeError('Invalid field raster');
 palette??=makePalette();const P=palette,re=new Float64Array(width),im=new Float64Array(width);
 for(let i=0;i<width;i++){const z=FTIR.zMin+(FTIR.zMax-FTIR.zMin)*(i+.5)/width,E=opticalField(state,z).E;re[i]=E[0];im[i]=E[1]}
 for(let j=0;j<height;j++){
  const x=FTIR.xHalf*(1-2*(j+.5)/height),arg=state.kx*x-phase,c=Math.cos(arg),s=Math.sin(arg);
  for(let i=0;i<width;i++){const v=Math.max(-2,Math.min(2,re[i]*c-im[i]*s)),k=3*Math.round((v+2)*(LUT_N-1)/4),p=(j*width+i)*4;out[p]=P[k];out[p+1]=P[k+1];out[p+2]=P[k+2];out[p+3]=255}
 }
}
