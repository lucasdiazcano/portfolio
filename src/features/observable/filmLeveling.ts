import {observer,FILM_WAVELENGTHS,linearToSrgb} from './thinFilm';
export const FILM_LEVEL={meanNm:500,domainM:280e-6,viscosity:.025,tension:.020,n0:1,n1:1.4,n2:1.8,gain:8,duration:16,resolution:480} as const;
const H=FILM_LEVEL.meanNm*1e-9;
export const DIFFUSIVITY4=FILM_LEVEL.tension*H**3/(3*FILM_LEVEL.viscosity);
export const LEVEL_MODES=[
 [1,2,12.5,.4],[2,0,12.5,1.7],[3,1,12.5,3.1],[4,-2,10,4.9],[6,1,7.5,2.3],[8,0,5,5.7],
].map(([m,n,amplitudeNm,phase])=>{
 const kx=2*Math.PI*m/FILM_LEVEL.domainM,ky=2*Math.PI*n/FILM_LEVEL.domainM,k=Math.hypot(kx,ky),rate=DIFFUSIVITY4*k**4;
 return {m,n,amplitudeNm,phase,kx,ky,k,rate,halfLife:Math.LN2/rate,wavelengthM:2*Math.PI/k};
});
export const HALF_RANGE_NM=LEVEL_MODES.reduce((x,m)=>x+m.amplitudeNm,0);
export const FLUX_SPEED_BOUND=LEVEL_MODES.reduce((x,m)=>x+DIFFUSIVITY4*m.k**3*m.amplitudeNm*1e-9/H,0)*1e6;
export const LEVEL_MIN=FILM_LEVEL.meanNm-HALF_RANGE_NM,LEVEL_MAX=FILM_LEVEL.meanNm+HALF_RANGE_NM,LUT_STEP=.05;
type RGB=[number,number,number];
export function levelWeights(t:number){
 if(!Number.isFinite(t)||t<0||t>FILM_LEVEL.duration)throw new RangeError('Invalid leveling time');
 return LEVEL_MODES.map(m=>Math.exp(-m.rate*t));
}
export function levelPoint(x:number,y:number,t:number){
 if(![x,y].every(Number.isFinite))throw new RangeError('Invalid film coordinate');
 const w=levelWeights(t);
 let h=FILM_LEVEL.meanNm,ut=0,v=0,dhdt=0,laplacian=0;
 for(let i=0;i<LEVEL_MODES.length;i++){
  const m=LEVEL_MODES[i],phi=2*Math.PI*(m.m*x+m.n*y)+m.phase,a=m.amplitudeNm*w[i],cos=Math.cos(phi),sin=Math.sin(phi);
  h+=a*cos;dhdt-=m.rate*a*cos;laplacian-=m.k**2*a*1e-9*cos;
  const flux=DIFFUSIVITY4*m.k**2*a*1e-9*sin/H;
  ut+=flux*m.kx;v+=flux*m.ky;
 }
 return {thicknessNm:h,duUmS:ut*1e6,dvUmS:v*1e6,dhdtNmS:dhdt,laplacian};
}
export function levelMetrics(t:number){
 const w=levelWeights(t),a=LEVEL_MODES.map((m,i)=>m.amplitudeNm*w[i]);
 const variance=a.reduce((x,v)=>x+v*v/2,0);
 const energy=a.reduce((x,v,i)=>x+FILM_LEVEL.tension/4*(v*1e-9*LEVEL_MODES[i].k)**2,0);
 const dissipation=a.reduce((x,v,i)=>x+FILM_LEVEL.tension*DIFFUSIVITY4/2*(v*1e-9)**2*LEVEL_MODES[i].k**6,0);
 return {amplitudesNm:a,meanNm:FILM_LEVEL.meanNm,rmsNm:Math.sqrt(variance),energyJm2:energy,dissipationWm2:dissipation};
}
export function supportedReflectance(nm:number,thicknessNm:number){
 if(!Number.isFinite(nm)||nm<=0||!Number.isFinite(thicknessNm)||thicknessNm<0)throw new RangeError('Invalid optical parameters');
 const {n0,n1,n2}=FILM_LEVEL,a=(n0-n1)/(n0+n1),b=(n1-n2)/(n1+n2);
 const c=Math.cos(4*Math.PI*n1*thicknessNm/nm);
 return (a*a+b*b+2*a*b*c)/(1+(a*b)**2+2*a*b*c);
}
const xyzToRgb=([x,y,z]:RGB):RGB=>[3.2406*x-1.5372*y-.4986*z,-.9689*x+1.8758*y+.0415*z,.0557*x-.204*y+1.057*z];
const cmf=FILM_WAVELENGTHS.map(observer);
const white=xyzToRgb(cmf.reduce<RGB>((a,p)=>[a[0]+p[0],a[1]+p[1],a[2]+p[2]],[0,0,0]));
export function supportedRGB(thicknessNm:number):RGB{
 let x=0,y=0,z=0;
 for(let i=0;i<FILM_WAVELENGTHS.length;i++){
  const r=supportedReflectance(FILM_WAVELENGTHS[i],thicknessNm),w=cmf[i];x+=r*w[0];y+=r*w[1];z+=r*w[2];
 }
 return xyzToRgb([x,y,z]).map((c,i)=>c/white[i]) as RGB;
}
export const displayRGB=(h:number)=>supportedRGB(h).map(c=>255*linearToSrgb(FILM_LEVEL.gain*c)) as RGB;
export function makeLevelLut(){
 const n=Math.round((LEVEL_MAX-LEVEL_MIN)/LUT_STEP)+1,out=new Float32Array(n*3);
 for(let i=0;i<n;i++)out.set(displayRGB(LEVEL_MIN+i*LUT_STEP),i*3);
 return out;
}
export function lookupLevelInto(h:number,lut:Float32Array,out:RGB){
 const u=Math.max(0,Math.min(lut.length/3-1,(h-LEVEL_MIN)/LUT_STEP)),i=Math.floor(u),f=u-i,j=Math.min(i+1,lut.length/3-1);
 for(let k=0;k<3;k++)out[k]=lut[i*3+k]*(1-f)+lut[j*3+k]*f;
 return out;
}
export function buildLevelBasis(n:number){
 if(!Number.isInteger(n)||n<1||n>FILM_LEVEL.resolution)throw new RangeError('Invalid raster size');
 return LEVEL_MODES.map(m=>{
  const a=new Float32Array(n*n);
  // Cell centers, with y increasing downward in the displayed coordinate system.
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)a[y*n+x]=m.amplitudeNm*Math.cos(2*Math.PI*(m.m*(x+.5)/n+m.n*(y+.5)/n)+m.phase);
  return a;
 });
}
export function paintLevel(data:Uint8ClampedArray,basis:Float32Array[],lut:Float32Array,t:number,mode:'colour'|'height'){
 const w=levelWeights(t),[a,b,c,d,e,f]=basis;
 if(basis.length!==6||data.length!==a.length*4||basis.some(x=>x.length!==a.length))throw new RangeError('Invalid raster buffers');
 const max=lut.length/3-1;
 for(let i=0;i<a.length;i++){
  const h=FILM_LEVEL.meanNm+a[i]*w[0]+b[i]*w[1]+c[i]*w[2]+d[i]*w[3]+e[i]*w[4]+f[i]*w[5],j=4*i;
  if(mode==='colour'){
   const u=Math.max(0,Math.min(max,(h-LEVEL_MIN)/LUT_STEP)),k=Math.floor(u),l=Math.min(k+1,max),r=u-k;
   data[j]=lut[3*k]*(1-r)+lut[3*l]*r;
   data[j+1]=lut[3*k+1]*(1-r)+lut[3*l+1]*r;
   data[j+2]=lut[3*k+2]*(1-r)+lut[3*l+2]*r;
  }else data[j]=data[j+1]=data[j+2]=255*(h-LEVEL_MIN)/(LEVEL_MAX-LEVEL_MIN);
  data[j+3]=255;
 }
}
