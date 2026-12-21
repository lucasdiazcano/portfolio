export const PHASE_NAMES = [
  'Optical Cathedral','Singularity','Split Crystal','Spectral Lens',
  'Helical Lamellae','Turbine','Fibonacci','Origami',
  'Gyroid','Schwarz P','Diamond Lattice','Voronoi Chamber',
  'Liquid Mercury','Möbius','Liquid Knot','Minimal Saddle',
  'Metamaterial','Neural Core','Interference','Genesis',
] as const;
export const PHASE_HOLD = 2.35;
export const PHASE_MOTION = 1.08;
export const PHASE_STEP = PHASE_HOLD+PHASE_MOTION;
export const smoothPhase=(x:number)=>{
  const u=Math.max(0,Math.min(1,x));
  return u*u*u*(10+u*(-15+6*u));
};
export const phaseAt=(seconds:number)=>{
  const t=Number.isFinite(seconds)?Math.max(0,seconds):0;
  const n=Math.floor(t/PHASE_STEP);
  const i=n%PHASE_NAMES.length;
  return {i,next:(i+1)%PHASE_NAMES.length,p:Math.max(0,Math.min(1,(t-n*PHASE_STEP-PHASE_HOLD)/PHASE_MOTION))};
};

export const OPERATORS = [
  'split','crystallize','assemble','twist','fold','expand','reorder','perforate','compress','assemble',
  'divide','ripple','twist','fold','expand','reorder','perforate','crystallize','compress','reassemble',
] as const;

export function docking(p:number,index:number,count:number) {
  const offset=(index/Math.max(1,count-1))*.10;
  return {
    old:1-smoothPhase((p-.025-offset)/.375),
    fresh:smoothPhase((p-.47-offset*.77)/.415),
  };
}
