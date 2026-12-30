// Linear inviscid gravity-capillary progressive wave, impermeable horizontal bed.
// All dimensional quantities SI, z=0 mean free surface, z=-h bed.
export const WAVE_WATER={density:998.2,surfaceTension:.07275,g:9.80665} as const;
export const STEEPNESS=.05;
export const DEPTH_RATIOS=[.125,.25,.5,1] as const;
export const ORBIT_WAVELENGTHS=[5,17.2,60] as const;
export function finiteWave(wavelengthMm:number,depthRatio:number){
 if(!Number.isFinite(wavelengthMm)||!Number.isFinite(depthRatio)||wavelengthMm<=0||depthRatio<=0||depthRatio>10)throw new RangeError('Invalid wave geometry');
 const lambda=wavelengthMm/1000,k=2*Math.PI/lambda,h=lambda*depthRatio,a=Math.min(STEEPNESS/k,.025*h,.08*k*k*h*h*h);
 const tau=WAVE_WATER.surfaceTension/WAVE_WATER.density,b=WAVE_WATER.g*k+tau*k**3;
 const tanh=Math.tanh(k*h),omega=Math.sqrt(b*tanh);
 const group=((WAVE_WATER.g+3*tau*k*k)*tanh+b*h/(Math.cosh(k*h)**2))/(2*omega);
 return {lambda,k,h,a,omega,phase:omega/k,group,frequency:omega/(2*Math.PI),depthRatio};
}
export type FiniteWave=ReturnType<typeof finiteWave>;
export function orbitalAxes(w:FiniteWave,z:number){
 if(!Number.isFinite(z)||z< -w.h-1e-12||z>1e-12)throw new RangeError('Equilibrium point outside water');
 const q=w.k*(z+w.h),den=Math.sinh(w.k*w.h);
 return {horizontal:w.a*Math.cosh(q)/den,vertical:w.a*Math.sinh(q)/den};
}
/** Phase in radians. Each position is relative to the equilibrium point. */
export function waveParticle(w:FiniteWave,x:number,z:number,phase:number){
 const theta=w.k*x-phase,{horizontal,vertical}=orbitalAxes(w,z);
 return {dx:-horizontal*Math.sin(theta),dz:vertical*Math.cos(theta),
  u:w.omega*horizontal*Math.cos(theta),v:w.omega*vertical*Math.sin(theta)};
}
export function surfaceElevation(w:FiniteWave,x:number,phase:number){return w.a*Math.cos(w.k*x-phase)}
