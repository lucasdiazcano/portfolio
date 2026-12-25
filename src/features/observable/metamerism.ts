import data from './metamerismData.json' with {type:'json'};
export type Illuminant='D65'|'A';
export type Vec3=readonly [number,number,number];
const X=(v:readonly number[]):Vec3=>[v[0],v[1],v[2]];
const dot=(a:readonly number[],b:readonly number[])=>a.reduce((v,x,i)=>v+x*b[i],0);
const M=[[.8951,.2664,-.1614],[-.7502,1.7135,.0367],[.0389,-.0685,1.0296]] as const;
const MI=[[.9869929054667121,-.14705425642099013,.15996265166373125],[.43230526972339456,.5183602715367776,.0492912282128556],[-.008528664575177328,.04004282165408486,.96848669578755]] as const;
const RGB=[[3.2404542,-1.5371385,-.4985314],[-.9692660,1.8760108,.0415560],[.0556434,-.2040259,1.0572252]] as const;
const mul=(m:readonly(readonly number[])[],v:Vec3):Vec3=>X(m.map(row=>dot(row,v)));

export const wavelengthsNm=Object.freeze(data.reflectances[0].map((_,i)=>data.wavelengthStartNm+i*data.wavelengthStepNm));
export const reflectances=Object.freeze(data.reflectances.map(v=>Object.freeze([...v])));
export const reference=data.reference as typeof data.reference;
export const metamerSourceIds=Object.freeze([...data.sources]);

export function integrateXYZ(values:readonly number[],illuminant:Illuminant):Vec3 {
 const weights=data.weights[illuminant];
 if(!weights||values.length!==weights.length||values.some(v=>!Number.isFinite(v)||v<0||v>1))throw new RangeError('Reflectance must be bounded and sampled on the supplied wavelength grid');
 let x=0,y=0,z=0;
 for(let i=0;i<weights.length;i++){const c=values[i],w=weights[i];x+=c*w[0];y+=c*w[1];z+=c*w[2]}
 return [x,y,z];
}
export function illuminantWhite(illuminant:Illuminant):Vec3 {
 return integrateXYZ(wavelengthsNm.map(()=>1),illuminant);
}
export function labFromXYZ(xyz:Vec3,white:Vec3):Vec3 {
 if(![...xyz,...white].every(Number.isFinite)||white.some(x=>x<=0)||xyz.some(x=>x<0))throw new RangeError('Invalid relative tristimulus');
 const d=6/29;
 const f=(q:number)=>q>d**3?Math.cbrt(q):q/(3*d*d)+4/29;
 const [x,y,z]=xyz.map((v,i)=>f(v/white[i]));
 return [116*y-16,500*(x-y),200*(y-z)];
}
export function deltaE76(a:Vec3,b:Vec3):number {
 return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
}
/** Bradford white adaptation, source XYZ relative to source white Y=1. */
export function adaptToDisplayD65(xyz:Vec3,sourceWhite:Vec3):Vec3 {
 const src=mul(M,sourceWhite),dst=mul(M,X(data.whiteD65DisplayXYZ)),cone=mul(M,xyz);
 if(src.some(x=>!Number.isFinite(x)||x===0))throw new RangeError('Invalid source white');
 return mul(MI,X(cone.map((x,i)=>x*dst[i]/src[i])));
}
export function linearToSrgb(x:number):number {
 if(!Number.isFinite(x))throw new RangeError('Nonfinite linear RGB');
 return x<=.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055;
}
export function displayRGB(xyz:Vec3,white:Vec3):Vec3 {
 return mul(RGB,adaptToDisplayD65(xyz,white));
}
export function cssRGB(linear:Vec3):string {
 return 'rgb('+linear.map(x=>Math.round(255*linearToSrgb(Math.max(0,Math.min(1,x))))).join(' ')+')';
}
export function metamerReading(illuminant:Illuminant){
 const white=illuminantWhite(illuminant);
 const xyz=reflectances.map(r=>integrateXYZ(r,illuminant));
 const labs=xyz.map(v=>labFromXYZ(v,white));
 const rgb=xyz.map(v=>displayRGB(v,white));
 return {white,xyz,labs,rgb,deltaE:deltaE76(labs[0],labs[1])};
}
