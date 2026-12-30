// Leading-order weak-viscosity damping of a clean deep gravity-capillary wave.
// SI units; illustrative viscosity varies independently of density and tension.
import {srgbCode} from './sceneLinearLightMix';
export const DAMP_WATER={density:998.2,surfaceTension:.07275,g:9.80665} as const;
export const DAMP_WAVELENGTHS=[5,10,17.2] as const;
export const DAMP_VISCOSITIES=[1,2,4] as const;
export const DAMP_DURATION=.5;
export const DAMP_STEEPNESS=.04;
export function dampWave(wavelengthMm:number,viscosityCst:number,t:number){
 if(![wavelengthMm,viscosityCst,t].every(Number.isFinite)||wavelengthMm<5||wavelengthMm>17.2||viscosityCst<0||viscosityCst>4||t<0||t>DAMP_DURATION)throw new RangeError('Unsupported weak-wave domain');
 const k=2*Math.PI/(wavelengthMm/1000),nu=viscosityCst*1e-6;
 const omega=Math.sqrt(DAMP_WATER.g*k+DAMP_WATER.surfaceTension/DAMP_WATER.density*k**3),beta=2*nu*k*k;
 const a0=DAMP_STEEPNESS/k,ratio=Math.exp(-beta*t);
 return {k,omega,beta,a0,a:a0*ratio,ratio,energy:ratio*ratio,t,halfLife:beta===0?Infinity:Math.log(2)/beta};
}
export type DampedWave=ReturnType<typeof dampWave>;
export function dampSurface(w:DampedWave,x:number){
 const phase=w.k*x-w.omega*w.t;
 return {z:w.a*Math.cos(phase),slope:-w.k*w.a*Math.sin(phase)};
}
// Fixed 40mm × 22mm sheet, orthographic 35° elevation, 30° azimuth.
export const VIEW={xHalf:.020,yHalf:.011,screenHalfWidth:.026,az:Math.PI/6,elevation:35*Math.PI/180} as const;
const ca=Math.cos(VIEW.az),sa=Math.sin(VIEW.az),se=Math.sin(VIEW.elevation),ce=Math.cos(VIEW.elevation);
const vx=sa*ce,vy=-ca*ce,vz=se;
const rx=ca,ry=sa,ux=-sa*se,uy=ca*se,uz=ce;
export function flatRay(sx:number,sy:number){
 const q=-sy*uz/vz;
 return {x:sx*rx+sy*ux+q*vx,y:sx*ry+sy*uy+q*vy};
}
/** Newton intersection with relief depending only on x. The derivative is
 * bounded by 1−|vx/vz|ka>0.97, so the single intersection is stable. */
export function rayWave(w:DampedWave,x0:number){
 const c=vx/vz;
 let z=0;
 for(let i=0;i<4;i++){const s=dampSurface(w,x0+c*z);z-=(z-s.z)/(1-c*s.slope)}
 const x=x0+c*z,slope=dampSurface(w,x).slope;
 return {x,z,yOffset:z*vy/vz,slope};
}
/** A fixed studio environment reflected by the actual local water normal.
 * Narrow white softbox plus broad cool illumination; Schlick Fresnel for
 * air→water, fixed deep-body tint, no calibrated or measured radiance. */
export function shadeWave(slope:number):[number,number,number]{
 const l=1/Math.hypot(slope,1),nx=-slope*l,nz=l,ndv=nx*vx+nz*vz;
 const reflectedX=2*ndv*nx-vx,reflectedZ=2*ndv*nz-vz,dx=reflectedX+vx;
 const f0=((1.333-1)/(1.333+1))**2,f=f0+(1-f0)*(1-ndv)**5;
 const strip=20*Math.exp(-(((dx-.028)/.012)**2)),wide=1.25*Math.exp(-(((dx+.045)/.041)**2));
 const sky=.15+.2*reflectedZ;
 return [(1-f)*.004+f*(sky+strip+wide*.40),(1-f)*.022+f*(sky*1.3+strip*.94+wide*.85),(1-f)*.048+f*(sky*1.7+strip*.88+wide*1.3)];
}
export const WAVE_RASTER_WIDTH=420,WAVE_RASTER_HEIGHT=248;
export function surfaceRays(width=WAVE_RASTER_WIDTH,height=WAVE_RASTER_HEIGHT){
 const n=width*height,x=new Float64Array(n),y=new Float64Array(n);
 const syHalf=VIEW.screenHalfWidth*height/width;
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){const r=flatRay(((i+.5)/width*2-1)*VIEW.screenHalfWidth,(1-(j+.5)/height*2)*syHalf),k=j*width+i;x[k]=r.x;y[k]=r.y}
 return {x,y,width,height};
}
export const SURFACE_LUT_MIN=-.021,SURFACE_LUT_STEP=.00001,SURFACE_LUT_N=4201;
/** Rays with the same flat x coordinate share the analytic intersection and
 * normal, regardless of y: interpolate a fine 1D table in linear radiance. */
export function waveSurfaceLut(w:DampedWave){
 const table=new Float64Array(SURFACE_LUT_N*5);
 for(let i=0;i<SURFACE_LUT_N;i++){const r=rayWave(w,SURFACE_LUT_MIN+i*SURFACE_LUT_STEP),rgb=shadeWave(r.slope),j=i*5;
 table[j]=r.x;table[j+1]=r.yOffset;table[j+2]=rgb[0];table[j+3]=rgb[1];table[j+4]=rgb[2]}
 return table;
}
export function renderDampedSurface(w:DampedWave,rays:ReturnType<typeof surfaceRays>,out:Uint8ClampedArray){
 const table=waveSurfaceLut(w);
 for(let k=0;k<rays.x.length;k++){const p=k*4,u=(rays.x[k]-SURFACE_LUT_MIN)/SURFACE_LUT_STEP,j=Math.floor(u),f=u-j;
  out[p]=7;out[p+1]=15;out[p+2]=24;out[p+3]=255;
  if(j<0||j>=SURFACE_LUT_N-1)continue;
  const a=j*5,b=a+5,x=table[a]+f*(table[b]-table[a]),y=rays.y[k]+table[a+1]+f*(table[b+1]-table[a+1]);
  if(Math.abs(x)>VIEW.xHalf||Math.abs(y)>VIEW.yHalf)continue;
  out[p]=srgbCode(table[a+2]+f*(table[b+2]-table[a+2]));out[p+1]=srgbCode(table[a+3]+f*(table[b+3]-table[a+3]));out[p+2]=srgbCode(table[a+4]+f*(table[b+4]-table[a+4]));
 }
}
