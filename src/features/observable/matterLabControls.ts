import type { MatterControls } from './matter/createMatter';
export type LabPhase = 'cloud'|'liquid'|'crystal'|'cycle'|'refraction'|'dispersion';
export type MatterLabControls = MatterControls & { lab?: { phase: LabPhase; seed: number; time: number; playing: boolean; incidence?: number; refraction?:{ior:number} } };
export const LAB_SEED = 26;
const phases = {'cloud':1,'liquid':6,'crystal':12,'cycle':1,'refraction':6,'dispersion':1} as const;
export const labPhaseTime=(phase:LabPhase)=>phases[phase];
const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));
export function readRefractionComparison(d:DOMStringMap):{ior:number}|undefined {
 if(d.labPhase!=='refraction'||d.labRefractionCompare!=='true'||d.labIor===undefined||!/^1(?:\.\d{1,3})?$/.test(d.labIor))return;
 const ior=Number(d.labIor);return ior>=1&&ior<=1.6?{ior}:undefined;
}
export function readLabControls(d:DOMStringMap):NonNullable<MatterLabControls['lab']>{
 const phase = d.labPhase==='liquid'||d.labPhase==='crystal'||d.labPhase==='cycle'||d.labPhase==='refraction'||d.labPhase==='dispersion'?d.labPhase:'cloud';
 const rawSeed=Number(d.labSeed),rawTime=Number(d.labTime),refraction=readRefractionComparison(d);
 return {phase,seed:Number.isSafeInteger(rawSeed)&&rawSeed>=0&&rawSeed<=0xffffffff?rawSeed:LAB_SEED,
   time:Number.isFinite(rawTime)?clamp(rawTime,0,21.9):phases[phase],playing:d.labPlaying==='true',...(phase==='dispersion'?{incidence:d.labIncidence && Number.isFinite(Number(d.labIncidence))?clamp(Number(d.labIncidence),42,64):48}:{}),...(refraction?{refraction}:{})};
}
