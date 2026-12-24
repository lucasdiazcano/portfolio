import { Group, Vector3, type Camera, type WebGLRenderer } from 'three';
import { createMatterNebula } from './nebula';
import { createMatterDroplets } from './droplets';
import { createMatterMembrane } from './membrane';
import { createMatterPlasma } from './plasma';
import { matterAt } from './cycle';
import { createMatterInk } from './ink';
import { inkCue, MATTER_WITH_INK_DURATION } from './inkCue';
import {homeMatterAt} from './homeMatter';
import {NO_MATTER_EXPERIMENT,type MatterExperiment} from './opticalExperiments';
import type {MatterAtlas} from './matterAtlas';
import {createCloudLiquidHero} from './cloudLiquidHero';
import {createMatterGenome} from './matterGenome';
export type MatterControls={pause?:boolean;quality?:0|1;engagement?:number;viewport?:number;header?:boolean;profile?:boolean;compact?:boolean;lightX?:number;lightY?:number;pixelRatio?:number;experiment?:MatterExperiment};

export function createMatter(seed?:number,atlas?:MatterAtlas){
 const root=new Group();root.name='Prisma / field of matter';
 // Keep the compatibility handle empty and invisible; there is no second home object.
 const backdrop=new Group();backdrop.visible=false;
 const newLegacy=()=>({
  film:createMatterMembrane(),drops:createMatterDroplets(new Vector3(.4,.06,.025)),
  cloud:createMatterNebula(),plasma:createMatterPlasma(),ink:createMatterInk()
 });
 let legacy:ReturnType<typeof newLegacy>|null=null;
 let hero:ReturnType<typeof createCloudLiquidHero>|null=null;
 let homeTime=0, profileTime=0, beat=0;
 let profileGenome:ReturnType<typeof createMatterGenome>|undefined;
 let liveGenome:ReturnType<typeof createMatterGenome>|undefined;
 let labGenome:ReturnType<typeof createMatterGenome>|undefined,labSeed:number|undefined;
 let telemetry:{id:string;species:string}|undefined;
 let elapsed=0,previous:number|undefined,wasPaused=false;
 let stage='membrane',done=false;
 function show(seconds:number, q:0|1,viewport:number, engagement=0){
  telemetry=undefined;
  backdrop.visible=false;
  if(hero)hero.root.visible=false;
  if(!legacy){
   legacy=newLegacy();
   for(const piece of Object.values(legacy))root.add(piece.root);
  }
  const {film,drops,ink,cloud,plasma}=legacy;
  const cue=inkCue(seconds);
  const k=matterAt(cue.oldTime);
  film.update(seconds,k.tear,k.film,q);
  drops.update(k.t,k.drops*cue.grains,k.granulize,q,viewport,k.tear);
  ink.update(cue.inkTime,cue.paint,q);
  cloud.update(k.t,k.cloud*cue.gas,k.charge,q);
  plasma.update(k.t,k.charge);
  // Keep the nebula full-size; opacity and turbulent density drive the handoff.
  cloud.root.position.set(.07*(1-k.cloud),.06,-.03);
  stage=cue.paint>.48?'ink':k.t<2.45||k.t>14.5?'membrane':k.t<6.36?'droplets':k.t<10.76?'cloud':'plasma';
  root.rotation.set(.055*Math.sin(seconds*2*Math.PI/MATTER_WITH_INK_DURATION),.18+.29*Math.sin(seconds*2*Math.PI/MATTER_WITH_INK_DURATION),.045*engagement);
 }
 function showHome(seconds:number,genome:ReturnType<typeof createMatterGenome>,q:0|1,compact:boolean,lightX=0,lightY=0,pixelRatio=1,experiment:MatterExperiment=NO_MATTER_EXPERIMENT){
  if(legacy)for(const piece of Object.values(legacy))piece.root.visible=false;
  if(!hero){hero=createCloudLiquidHero(atlas);root.add(hero.root);}
  const cue=homeMatterAt(seconds);
  hero.root.scale.set(compact?.62:.985,compact?.70:1.15,compact?.66:1.01);
  const frame=genome(seconds);
  const granularFallback=cue.state==='granular'&&!atlas?.ready;
  const states=granularFallback?{cloud:1,liquid:0,crystal:0,granular:0}:cue.states;
  hero.update(frame,states,compact?0:q,lightX,lightY,cue.sublimation,seconds,compact,pixelRatio,experiment);
  if(telemetry?.id!==frame.active.id)telemetry={id:frame.active.id,species:frame.active.species};
  stage=granularFallback?'cloud':cue.state;
  beat={cloud:0,condensing:1,liquid:2,crystallizing:3,crystal:4,sublimating:5,granular:6}[granularFallback?'cloud':cue.state];
  root.rotation.set(.035*Math.sin(frame.drift[2]),.08+.14*Math.sin(frame.drift[1]),-.025);

 }
 return {root,backdrop,parts:[],stage:()=>stage,beat:()=>beat,matterGenome:()=>telemetry,
  setMatterAtlas(next?:MatterAtlas){if(done)return;atlas=next;hero?.setAtlas(next);},
  async precompileMatterVariants(renderer:WebGLRenderer,camera:Camera,signal?:AbortSignal){if(done)return;await hero?.precompileVariants(renderer,camera,signal);},
  inspect(t:number,q:0|1,viewport:number,includeHeader=false,compact=false,lightX=0,lightY=0,inspectSeed=0,experiment:MatterExperiment=NO_MATTER_EXPERIMENT){
   if(done)return;
   if(includeHeader){
    if(!labGenome||labSeed!==inspectSeed){labGenome=createMatterGenome(inspectSeed);labSeed=inspectSeed;}
    showHome(t,labGenome,q,compact,lightX,lightY,1,experiment);
   }else show(t,q,viewport);
  },
  update(t:number,activity:number,c:MatterControls={}){
   if(done)return;
   const dt=previous===undefined?0:t-previous;
   previous=t;const paused=!!c.pause;
   // The analytic home can follow real elapsed time without simulation
   // catch-up. A suspended tab or paused interval is not part of the cycle.
   if(!paused&&!wasPaused&&dt>0){
    if(c.header&&dt<4){if(c.profile)profileTime+=dt;else homeTime+=dt;}
    else if(!c.header&&dt<.26)elapsed+=dt;
   }
   wasPaused=paused;
   const q=c.quality??1;
   if(c.header)showHome(c.profile?profileTime:homeTime,c.profile?(profileGenome??=createMatterGenome(26)):(liveGenome??=createMatterGenome(seed)),q,c.compact===true,c.lightX,c.lightY,c.pixelRatio,c.experiment);
   else show(elapsed,q,c.viewport??540,Math.min(1,c.engagement??activity));
  },
  dispose(){if(done)return;done=true;if(legacy)for(const piece of Object.values(legacy))piece.dispose();legacy=null;hero?.dispose();hero=null;root.clear();backdrop.clear();}
 };
}
