import {observer,FILM_WAVELENGTHS,linearToSrgb} from './thinFilm';
export const DISK={radius:.025,thickness:.005,stressOptic:20e-12,contactMask:.12,maxLoad:1000} as const;
export type Polariscope='linear'|'circular';
export type SpectralMode='white'|450|550|650;
/** Hondros concentrated diametral load; x,y in units of disk radius.
 * P is magnitude of EACH of the two equal and opposite compressive forces. */
export function diskStress(x:number,y:number,load:number){
 if(![x,y,load].every(Number.isFinite)||x*x+y*y>1+1e-10||load<0||load>DISK.maxLoad)throw new RangeError('Invalid disk coordinates/load');
 const up=1-y,down=1+y,rp=x*x+up*up,rm=x*x+down*down;
 if(Math.min(rp,rm)<DISK.contactMask**2)return null;
 const c=2*load/(Math.PI*DISK.thickness*DISK.radius);
 const xx=c*(.5-up*x*x/(rp*rp)-down*x*x/(rm*rm));
 const yy=c*(.5-up**3/(rp*rp)-down**3/(rm*rm));
 const xy=c*(x*up*up/(rp*rp)-x*down*down/(rm*rm));
 const difference=Math.hypot(xx-yy,2*xy);
 return {xx,yy,xy,difference,angle:difference>1e-8?.5*Math.atan2(2*xy,xx-yy):null,
 retardanceNm:DISK.stressOptic*DISK.thickness*difference*1e9};
}
export function orientationFactor(angle:number|null,polarizerDeg:number,mode:Polariscope){
 if(mode==='circular')return 1;
 return angle===null?0:Math.sin(2*(angle-polarizerDeg*Math.PI/180))**2;
}
export function transmission(retardanceNm:number,nm:number,orientation=1){
 return Math.sin(Math.PI*retardanceNm/nm)**2*orientation;
}
type RGB=[number,number,number];
const weights=FILM_WAVELENGTHS.map(observer);
const xyzRgb=([x,y,z]:RGB):RGB=>[3.2406*x-1.5372*y-.4986*z,-.9689*x+1.8758*y+.0415*z,.0557*x-.204*y+1.057*z];
const white=xyzRgb(weights.reduce<RGB>((a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],[0,0,0]));
/** Equal-energy illuminant, approximate CIE 1931 CMFs and white-normalized
 * display RGB. No per-sample gain. Negative RGB clipped only for display. */
export function whiteTransmission(retardanceNm:number):RGB{
 const xyz:RGB=[0,0,0];
 for(let i=0;i<FILM_WAVELENGTHS.length;i++){const t=transmission(retardanceNm,FILM_WAVELENGTHS[i]),v=weights[i];xyz[0]+=t*v[0];xyz[1]+=t*v[1];xyz[2]+=t*v[2]}
 return xyzRgb(xyz).map((v,i)=>v/white[i]) as RGB;
}
export const LUT_STEP_NM=1;
export const LUT_MAX_NM=7000;
export function makePhotoelasticLut(){
 const out=new Float32Array((LUT_MAX_NM/LUT_STEP_NM+1)*3);
 for(let i=0;i<=LUT_MAX_NM/LUT_STEP_NM;i++)out.set(whiteTransmission(i*LUT_STEP_NM),i*3);
 return out;
}
export function lookupPhotoelasticLut(lut:Float32Array,retardanceNm:number,out:RGB){
 if(!Number.isFinite(retardanceNm)||retardanceNm<0||retardanceNm>LUT_MAX_NM)throw new RangeError('Retardance outside controlled range');
 const u=retardanceNm/LUT_STEP_NM,i=Math.floor(u),f=u-i,j=Math.min(i+1,LUT_MAX_NM/LUT_STEP_NM);
 for(let c=0;c<3;c++)out[c]=lut[i*3+c]*(1-f)+lut[j*3+c]*f;
 return out;
}
export function displayPhotoelastic(rgb:RGB,orientation=1):RGB{
 return rgb.map(v=>Math.round(255*linearToSrgb(v*orientation))) as RGB;
}
