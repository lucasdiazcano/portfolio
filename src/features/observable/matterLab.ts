import { Group } from 'three';
import { createPrismSpectrometer } from './prismSpectrometer';
import { createFilamentLab } from './matterLabSurfaces';
import type { MatterAtlas } from './matter/matterAtlas';
import { createCloudLiquidHero } from './matter/cloudLiquidHero';
import { createMatterGenome } from './matter/matterGenome';
import { homeMatterAt, type HeroStates } from './matter/homeMatter';

import { LAB_SEED, type LabPhase, type MatterLabControls } from './matterLabControls';

/** Actual Prisma shader, independent instance and clock; no modification to the home hero. */
export function createMatterLab(atlas?:MatterAtlas){
 const hero=createCloudLiquidHero(atlas),root=new Group(),filament=createFilamentLab();
 const backdrop=new Group();backdrop.add(filament.backdrop);
 let spectrometer:ReturnType<typeof createPrismSpectrometer>|undefined;
 root.add(hero.root,filament.root);filament.root.visible=false;filament.backdrop.visible=false;
 let seed=LAB_SEED,genome=createMatterGenome(seed),phase:LabPhase='cloud',requested=1,clock=1,prev:number|undefined;
 let state='cloud',telemetry:{id:string;species:string}|undefined,wasPlaying=false;
 function update(t:number,_activity:number,c:MatterLabControls={}){
   const lab=c.lab??{phase:'cloud' as const,seed:LAB_SEED,time:1,playing:false};
   if(seed!==lab.seed){seed=lab.seed;genome=createMatterGenome(seed);}
   if(phase!==lab.phase||requested!==lab.time){phase=lab.phase;requested=lab.time;clock=requested;prev=undefined;}
   const playing=lab.playing&&!c.pause&&!lab.refraction;
   if(playing&&wasPlaying&&prev!==undefined&&t-prev>0&&t-prev<2)clock+=Math.min(.2,t-prev);
   prev=t;wasPlaying=playing;
   const optical=phase==='refraction',dispersion=phase==='dispersion';
   filament.setComparison(optical?lab.refraction?.ior:undefined);
   if(dispersion&&!spectrometer){spectrometer=createPrismSpectrometer();root.add(spectrometer.root);backdrop.add(spectrometer.backdrop);}
   hero.root.visible=!optical&&!dispersion;filament.root.visible=optical;filament.backdrop.visible=optical;
   if(spectrometer){spectrometer.root.visible=dispersion;spectrometer.backdrop.visible=dispersion;}
   if(dispersion){const a=lab.incidence??48;state=phase;telemetry={id:a.toFixed(2),species:'fused-silica-spectrometer'};spectrometer!.update(a);return;}
   if(optical){state=phase;telemetry={id:seed.toString(16),species:'capillary-optical-bench'};filament.update(clock+(seed%97)*.05);return;}
   const cue=homeMatterAt(clock);
   let states:HeroStates=phase==='cycle'?cue.states:{cloud:phase==='cloud'?1:0,liquid:phase==='liquid'?1:0,crystal:phase==='crystal'?1:0,granular:0};
   // The cycle may contain granular material after 16s. Without a baked atlas,
   // preserve the existing analytical cloud fallback rather than pretending.
   if(states.granular>0&&!atlas?.ready)states={cloud:1,liquid:0,crystal:0,granular:0};
   const timed=genome(clock);
   const anchored=phase==='cycle'?timed:genome(requested);
   const frame=phase==='cycle'?timed:{...anchored,drift:timed.drift};
   state=phase==='cycle'?(cue.state==='granular'&&!atlas?.ready?'cloud':cue.state):phase;
   telemetry={id:frame.active.id,species:frame.active.species};
   hero.update(frame,states,c.quality??0,c.lightX??0,c.lightY??0,phase==='cycle'?cue.sublimation:0,clock,c.compact===true,c.pixelRatio??1);
 }
 update(0,0);
 return {root,backdrop,parts:[],update,matterStage:()=>state,matterGenome:()=>telemetry,
   refractionReading:filament.reading,resetRefractionComparison:()=>filament.setComparison(undefined),
   setMatterAtlas(next?:MatterAtlas){atlas=next;hero.setAtlas(next);},dispose:()=>{hero.dispose();filament.dispose();spectrometer?.dispose();backdrop.clear();root.clear();}};
}
