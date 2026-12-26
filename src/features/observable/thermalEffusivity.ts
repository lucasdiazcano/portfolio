/** Short-time perfect planar contact: two homogeneous semi-infinite media.
 * Ho & Jones (2006); Yang, Kwon & Jones (2009), material table. SI units.
 * Skin bulk k and volumetric heat capacity: Ho (2017), PMC5902225.
 */
export type Medium={k:number;C:number}
export const initialSkin=32,initialObject=22;
export const skin:Medium={k:.37,C:3.7e6};
export const contactMaterials={
 wood:{k:.17,C:545*2385},
 copper:{k:401,C:8933*385}
} as const satisfies Record<string,Medium>;
export type ContactMaterial=keyof typeof contactMaterials;
export const diffusivity=(m:Medium)=>m.k/m.C;
export const effusivity=(m:Medium)=>Math.sqrt(m.k*m.C);
export function erfc(x:number){
 if(!Number.isFinite(x)||x<0)throw new RangeError('nonnegative finite x required');
 if(x===0)return 1;
 const z=1/(1+.3275911*x);
 return (((((1.061405429*z-1.453152027)*z)+1.421413741)*z-.284496736)*z+.254829592)*z*Math.exp(-x*x);
}
export function contact(m:Medium,time:number,ts=initialSkin,to=initialObject){
 if(!Number.isFinite(time)||time<=0||!Number.isFinite(ts)||!Number.isFinite(to)||!Number.isFinite(m.k)||!Number.isFinite(m.C)||m.k<=0||m.C<=0)throw new RangeError('invalid contact');
 const a=effusivity(skin),b=effusivity(m),eq=a*b/(a+b),delta=ts-to;
 return {temperature:(a*ts+b*to)/(a+b),flux:eq*delta/Math.sqrt(Math.PI*time),energy:2*eq*delta*Math.sqrt(time/Math.PI),effusivity:b};
}
export function temperature(depth:number,time:number,m:Medium,initial:number,interfaceC:number){
 if(!Number.isFinite(depth)||depth<0||!Number.isFinite(time)||time<=0||m.k<=0||m.C<=0)throw new RangeError('invalid depth or time');
 return initial+(interfaceC-initial)*erfc(depth/(2*Math.sqrt(diffusivity(m)*time)));
}
