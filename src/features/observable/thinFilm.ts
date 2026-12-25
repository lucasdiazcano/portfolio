// Air / transparent film / air, no absorption, coherent monochromatic Airy equation.
// References: OpenStax University Physics vol. 3 §3.4; Wyman, Sloan & Shirley,
// JCGT 2(2), 2013, eq. 4 (analytic approximation to CIE 1931 observer).
export const FILM_INDEX = 1.333;
export const FILM_MAX_NM = 1200;
export const FILM_WAVELENGTHS = Array.from({length:81},(_,i)=>380+5*i);
type RGB = [number,number,number];
export type FilmPolarization = 'mean'|'s'|'p';
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
export function reflectance(nm:number,thickness:number,cosI:number,index=FILM_INDEX) {
 if (![nm,thickness,cosI,index].every(Number.isFinite)||nm<=0||thickness<0||cosI<0||cosI>1||index<1)throw new RangeError('Invalid optical parameter');
 if(thickness===0||index===1)return {s:0,p:0,mean:0,transmittance:1};
 const cosT=Math.sqrt(Math.max(0,1-(1-cosI*cosI)/(index*index)));
 const rs=(cosI-index*cosT)/(cosI+index*cosT);
 const rp=(index*cosI-cosT)/(index*cosI+cosT);
 const sin2=Math.sin(2*Math.PI*index*thickness*cosT/nm)**2;
 const airy=(rho:number)=>{const a=4*rho*sin2,b=(1-rho)**2;return a+b===0?0:a/(a+b);};
 const s=airy(rs*rs),p=airy(rp*rp),mean=(s+p)*.5;
 return {s,p,mean,transmittance:1-mean};
}
const gaussian=(nm:number,center:number,l:number,r:number)=>Math.exp(-.5*((nm-center)*(nm<center?l:r))**2);
export function observer(nm:number):RGB{
 return [
  1.056*gaussian(nm,599.8,.0264,.0323)+.362*gaussian(nm,442,.0624,.0374)-.065*gaussian(nm,501.1,.049,.0382),
  .821*gaussian(nm,568.8,.0213,.0247)+.286*gaussian(nm,530.9,.0613,.0322),
  1.217*gaussian(nm,437,.0845,.0278)+.681*gaussian(nm,459,.0385,.0725),
 ];
}
const weights=FILM_WAVELENGTHS.map(observer);
const toRgb=([x,y,z]:RGB):RGB=>[3.2406*x-1.5372*y-.4986*z,-.9689*x+1.8758*y+.0415*z,.0557*x-.204*y+1.057*z];
const xyzWhite=weights.reduce<RGB>((s,w)=>[s[0]+w[0],s[1]+w[1],s[2]+w[2]],[0,0,0]);
const white=toRgb(xyzWhite);
export function spectrum(thickness:number,cosI:number){return FILM_WAVELENGTHS.map(nm=>({nm,...reflectance(nm,thickness,cosI)}));}
export function reflectedPeak(data:ReturnType<typeof spectrum>){
 const p=data.reduce((a,b)=>a.mean>b.mean?a:b);return p.mean>1e-12?p:null;
}
export function integratedRGB(thickness:number,cosI:number,polarization:FilmPolarization='mean'):RGB{
 const xyz:RGB=[0,0,0];
 // The renderer integrates an equal-energy incident spectrum, with white
 // normalization in display RGB and clipping only when plotting the color.
 for(let j=0;j<FILM_WAVELENGTHS.length;j++){
  const r=reflectance(FILM_WAVELENGTHS[j],thickness,cosI)[polarization];const w=weights[j];
  xyz[0]+=w[0]*r;xyz[1]+=w[1]*r;xyz[2]+=w[2]*r;
 }
 return toRgb(xyz).map((x,i)=>x/white[i]) as RGB;
}
export const FILM_COS_STEPS=192;
export const FILM_THICKNESS_STEPS=240;
// Factor the angle-dependent Fresnel terms once per cosine row. This is
// the same lossless Airy equation and wavelength quadrature as integratedRGB.
export function makeFilmLut(polarization:FilmPolarization='mean'){
 const width=FILM_THICKNESS_STEPS+1,height=FILM_COS_STEPS+1;
 const data=new Float32Array(width*height*3);
 for(let j=0;j<height;j++){
  const cosI=Math.max(1e-5,(j/FILM_COS_STEPS)**2),index=FILM_INDEX;
  const ct=Math.sqrt(Math.max(0,1-(1-cosI*cosI)/(index*index)));
  const rs=(cosI-index*ct)/(cosI+index*ct),rp=(index*cosI-ct)/(index*cosI+ct);
  const rhoS=rs*rs,rhoP=rp*rp,as=4*rhoS,ap=4*rhoP,bs=(1-rhoS)**2,bp=(1-rhoP)**2;
  // i=0 is exact zero; typed array starts zeroed.
  for(let i=1;i<width;i++){
   const d=i*FILM_MAX_NM/FILM_THICKNESS_STEPS;
   const phase=2*Math.PI*index*d*ct;
   let X=0,Y=0,Z=0;
   for(let k=0;k<FILM_WAVELENGTHS.length;k++){
    const sine2=Math.sin(phase/FILM_WAVELENGTHS[k])**2;
    const aS=as*sine2,aP=ap*sine2;
    const rS=aS+bs===0?0:aS/(aS+bs),rP=aP+bp===0?0:aP/(aP+bp);
    const r=polarization==='s'?rS:polarization==='p'?rP:(rS+rP)*.5;
    const w=weights[k];X+=w[0]*r;Y+=w[1]*r;Z+=w[2]*r;
   }
   const rgb=toRgb([X,Y,Z]),offset=(j*width+i)*3;
   for(let c=0;c<3;c++)data[offset+c]=rgb[c]/white[c];
  }
 }
 return data;
}
export function lookupFilmInto(lut:Float32Array,thickness:number,cosI:number,out:RGB):RGB{
 const u=clamp(thickness,0,FILM_MAX_NM)/FILM_MAX_NM*FILM_THICKNESS_STEPS,
 v=Math.sqrt(clamp(cosI,0,1))*FILM_COS_STEPS;
 const a=Math.floor(u),b=Math.floor(v),x=u-a,y=v-b;
 const w=FILM_THICKNESS_STEPS+1,i=(b*w+a)*3,ib=(b*w+Math.min(a+1,FILM_THICKNESS_STEPS))*3,
 j=(Math.min(b+1,FILM_COS_STEPS)*w+a)*3,jb=(Math.min(b+1,FILM_COS_STEPS)*w+Math.min(a+1,FILM_THICKNESS_STEPS))*3;
 for(let c=0;c<3;c++)out[c]=(lut[i+c]*(1-x)+lut[ib+c]*x)*(1-y)+(lut[j+c]*(1-x)+lut[jb+c]*x)*y;
 return out;
}
export function lookupFilm(lut:Float32Array,thickness:number,cosI:number):RGB{return lookupFilmInto(lut,thickness,cosI,[0,0,0]);}
export function surfaceSample(x:number,y:number,thickness:number,gradient:number){
 if(![x,y,thickness,gradient].every(Number.isFinite))throw new RangeError('Invalid film sample');
 const r2=x*x+y*y;
 const z=Math.sqrt(Math.max(0,1-r2));
 // Prescribed static drainage profile, not a fluid simulation. In the model
 // y increases upwards; the lower hemisphere has the thicker film.
 const d=clamp(thickness-gradient*y+gradient*(.16*Math.sin(3*x+2*z)+.055*Math.sin(13*x+6*z+3*y)*Math.cos(7*y-4*z)+.035*Math.sin(23*y+5*Math.sin(4*x+2*z)))*(1-y*y),0,FILM_MAX_NM);
 return {x,y,z,inside:r2<=1,thickness:d,cosI:z,angle:Math.acos(clamp(z,0,1))*180/Math.PI};
}
export const linearToSrgb=(x:number)=>{const u=clamp(x,0,1);return u<=.0031308?12.92*u:1.055*u**(1/2.4)-.055;};

/** Exact rectangular detector average for a locally affine, nonabsorbing film.
 * dx/dy are full thickness changes (nm) across a pixel, not physical pixel
 * lengths. Incident cosine is constant within that footprint. The harmonic
 * truncation is bounded; near-singular grazing cases fail closed.
 */
const sinc=(z:number)=>Math.abs(z)<1e-7?1-z*z/6:Math.sin(z)/z;
export function footprintReflectance(nm:number,h:number,cosI:number,dx:number,dy:number,index=FILM_INDEX){
 if(![nm,h,cosI,dx,dy,index].every(Number.isFinite)||nm<=0||h<0||cosI<=0||cosI>1||index<1||
    h<(Math.abs(dx)+Math.abs(dy))*.5)throw new RangeError('Invalid affine film footprint');
 if(dx===0&&dy===0)return reflectance(nm,h,cosI,index);
 if(index===1)return {s:0,p:0,mean:0,transmittance:1};
 const ct=Math.sqrt(1-(1-cosI*cosI)/(index*index)),k=4*Math.PI*index*ct/nm;
 const rs=(cosI-index*ct)/(cosI+index*ct),rp=(index*cosI-ct)/(index*cosI+ct);
 function averaged(rho:number){
  if(rho<=1e-15)return 0;
  const terms=Math.max(0,Math.ceil(Math.log(1e-11*(1+rho)/2)/Math.log(rho))-1);
  if(!Number.isFinite(terms)||terms>2048)throw new RangeError('Grazing footprint requires refined quadrature');
  let sum=1,pow=rho;
  for(let m=1;m<=terms;m++,pow*=rho){
   sum+=2*pow*Math.cos(m*k*h)*sinc(m*k*dx*.5)*sinc(m*k*dy*.5);
  }
  const r=1-(1-rho)/(1+rho)*sum;
  if(r< -2e-10||r>1+2e-10)throw new RangeError('Footprint energy bound exceeded');
  return clamp(r,0,1);
 }
 const s=averaged(rs*rs),p=averaged(rp*rp),mean=(s+p)*.5;
 return {s,p,mean,transmittance:1-mean};
}
export function integratedFootprintRGB(h:number,cosI:number,dx:number,dy:number,polarization:FilmPolarization='mean'):RGB{
 const xyz:RGB=[0,0,0];
 for(let j=0;j<FILM_WAVELENGTHS.length;j++){
  const r=footprintReflectance(FILM_WAVELENGTHS[j],h,cosI,dx,dy)[polarization];
  const w=weights[j];xyz[0]+=w[0]*r;xyz[1]+=w[1]*r;xyz[2]+=w[2]*r;
 }
 return toRgb(xyz).map((x,i)=>x/white[i]) as RGB;
}
