/** Independent ideal plane air/dielectric interface, unpolarized nonabsorbing. */
export const REFRACTION_DEFAULT_IOR=1.333;
export function refractionGuide(n:number){
 if(!Number.isFinite(n)||n<1||n>1.6)throw new RangeError('profile index');
 if(n===1)return {transmittedDegrees:45,reflectance:0};
 const i=Math.PI/4,t=Math.asin(Math.sin(i)/n),ci=Math.cos(i),ct=Math.cos(t);
 const rs=(ci-n*ct)/(ci+n*ct),rp=(n*ci-ct)/(n*ci+ct);
 return {transmittedDegrees:t*180/Math.PI,reflectance:(rs*rs+rp*rp)/2};
}
