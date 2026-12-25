// Fresh educational model: independent dilute overdamped tracers in unbounded bulk water.
// µm, s, pN, K. The harmonic well is ideal and isotropic; not a calibrated optical trap.
export const BOLTZMANN_PN_UM_K=1.380649e-5;
export const BOLTZMANN_J_K=1.380649e-23;
export const RADIUS_UM=.5;
export const STEP_SECONDS=1/120;
export const ENSEMBLE_SIZE=128;
export const FIELD_UM=6;
export type TrapParameters=Readonly<{temperatureC:number;stiffnessPnPerUm:number}>;
export const DEFAULT_PARAMETERS:TrapParameters=Object.freeze({temperatureC:25,stiffnessPnPerUm:.08});

export function viscosityPaS(tC:number):number {
 if(!Number.isFinite(tC)||tC<15||tC>35)throw new RangeError('Temperature must be within 15–35 °C');
 // Approximate piecewise linear interpolation of rounded liquid-water values near 1 atm.
 const v=[1.138,1.002,.890,.797,.719],u=(tC-15)/5,i=Math.min(3,Math.floor(u));
 return .001*(v[i]+(v[i+1]-v[i])*(u-i));
}
function positive(x:number){if(!Number.isFinite(x)||x<=0)throw new RangeError('Expected positive finite value');}
export function diffusionUm2S(tC:number,radiusUm=RADIUS_UM):number {
 positive(radiusUm);
 return BOLTZMANN_J_K*(tC+273.15)/(6*Math.PI*viscosityPaS(tC)*radiusUm*1e-6)*1e12;
}
export function trapCoefficients(p:TrapParameters,dt=STEP_SECONDS) {
 if(!Number.isFinite(dt)||dt<0)throw new RangeError('Invalid dt');
 positive(p.stiffnessPnPerUm);
 if(p.stiffnessPnPerUm<.05||p.stiffnessPnPerUm>1)throw new RangeError('Stiffness outside illustrative range');
 const kBT=BOLTZMANN_PN_UM_K*(p.temperatureC+273.15),D=diffusionUm2S(p.temperatureC);
 const variance=kBT/p.stiffnessPnPerUm,rate=D/variance;
 return {D,kBT,variance,rate,tau:1/rate,decay:Math.exp(-rate*dt),noiseStd:Math.sqrt(variance*(-Math.expm1(-2*rate*dt))),freeNoiseStd:Math.sqrt(2*D*dt)};
}
export function ouStep(x:number,normal:number,c:ReturnType<typeof trapCoefficients>):number {
 return c.decay*x+c.noiseStd*normal;
}
export function freeStep(x:number,normal:number,c:ReturnType<typeof trapCoefficients>):number {
 return x+c.freeNoiseStd*normal;
}
export function expectedFreeRms(D:number,seconds:number):number {
 positive(D);if(!Number.isFinite(seconds)||seconds<0)throw new RangeError('Invalid time');
 return Math.sqrt(4*D*seconds);
}
export function stationaryTrapRms(variance:number):number{positive(variance);return Math.sqrt(2*variance)}
export function stationaryMsd(variance:number,tau:number,lag:number):number {
 positive(variance);positive(tau);if(!Number.isFinite(lag)||lag<0)throw new RangeError('Invalid lag');
 return 4*variance*(-Math.expm1(-lag/tau));
}

/** Seeded xorshift32 + Box–Muller. Independent streams for free, trap and init. */
export function normalSource(seed:number):()=>number {
 if(!Number.isSafeInteger(seed))throw new RangeError('Seed must be an integer');
 let state=(seed>>>0)||0x9e3779b9,spare:number|undefined;
 const uniform=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return ((state>>>0)+.5)/4294967296};
 return ()=>{if(spare!==undefined){const n=spare;spare=undefined;return n}
  const r=Math.sqrt(-2*Math.log(uniform())),a=2*Math.PI*uniform();spare=r*Math.sin(a);return r*Math.cos(a)};
}
export type Point=readonly [number,number];
export type Snapshot=Readonly<{seconds:number;free:Point;trap:Point;freeRms:number;trapRms:number;expectedFree:number;expectedTrap:number}>;
export function createExperiment(p:TrapParameters,seed=4711,n=ENSEMBLE_SIZE){
 if(!Number.isSafeInteger(n)||n<1||n>8192)throw new RangeError('Invalid ensemble size');
 const c=trapCoefficients(p);
 const init=normalSource(seed^0x9184),rf=normalSource(seed^0x7c4a),rt=normalSource(seed^0xcb31);
 const free=new Float64Array(2*n),trap=new Float64Array(2*n);
 for(let i=0;i<trap.length;i++)trap[i]=Math.sqrt(c.variance)*init();
 let steps=0;
 const sample=():Snapshot=>{
  let sf=0,st=0;for(let i=0;i<free.length;i++){sf+=free[i]**2;st+=trap[i]**2}
  const seconds=steps*STEP_SECONDS;
  return {seconds,free:[free[0],free[1]],trap:[trap[0],trap[1]],freeRms:Math.sqrt(sf/n),trapRms:Math.sqrt(st/n),expectedFree:expectedFreeRms(c.D,seconds),expectedTrap:stationaryTrapRms(c.variance)};
 };
 return {coefficients:c,step(count=1){
  if(!Number.isSafeInteger(count)||count<0||count>1200)throw new RangeError('Invalid step count');
  for(let k=0;k<count;k++){for(let i=0;i<free.length;i++){free[i]=freeStep(free[i],rf(),c);trap[i]=ouStep(trap[i],rt(),c)}steps++}
  return sample();
 },snapshot:sample};
}
