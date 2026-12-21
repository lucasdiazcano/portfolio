import { Group, Vector3 } from 'three';
import { createMatterNebula } from './nebula';
import { createMatterDroplets } from './droplets';
import { createMatterMembrane } from './membrane';
import { createMatterPlasma } from './plasma';
import { matterAt } from './cycle';
import { createMatterInk } from './ink';
import { inkCue, MATTER_WITH_INK_DURATION } from './inkCue';
import {createPigmentDiffusion} from './pigmentDiffusion';
import {createClosedLiquid} from './closedLiquid';
import {HOME_MATTER_DURATION, homeMatterAt} from './homeMatter';
import {createBackgroundInk} from './backgroundInk';
export type MatterControls={pause?:boolean;quality?:0|1;engagement?:number;viewport?:number;header?:boolean;compact?:boolean};

export function createMatter(){
 const root=new Group();root.name='Prisma / field of matter';
 const backdrop=new Group();backdrop.visible=false;
 let rear:ReturnType<typeof createBackgroundInk>|null=null;
 const newLegacy=()=>({
  film:createMatterMembrane(),drops:createMatterDroplets(new Vector3(.4,.06,.025)),
  cloud:createMatterNebula(),plasma:createMatterPlasma(),ink:createMatterInk()
 });
 let legacy:ReturnType<typeof newLegacy>|null=null;
 let header:ReturnType<typeof createMatterInk>|null=null, veil:ReturnType<typeof createPigmentDiffusion>|null=null;
 let splash:ReturnType<typeof createClosedLiquid>|null=null;
 let homeTime=0, beat=0;
 let elapsed=0,previous:number|undefined,wasPaused=false;
 let stage='membrane',done=false;
 function show(seconds:number, q:0|1,viewport:number, engagement=0){
  backdrop.visible=false;
  if(header)header.root.visible=false;
  if(veil)veil.root.visible=false;
  if(splash)splash.root.visible=false;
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
 function showHome(seconds:number,q:0|1,compact:boolean,useBackdrop=true){
  if(legacy)for(const piece of Object.values(legacy))piece.root.visible=false;
  const cue=homeMatterAt(seconds);
  if(!header){header=createMatterInk(true);root.add(header.root);}
  header.look(cue.intent,cue.blend);
  header.update(cue.inkTime,cue.ink,compact?0:q);
  header.root.scale.setScalar(compact?.89:1.04);
  header.root.position.set(0,-.035,0);
  if(cue.diffusion>.003){
   if(!veil){veil=createPigmentDiffusion();root.add(veil.root);}
   const expand=1+0.12*cue.phase;
   veil.root.scale.setScalar((compact?1.08:1.34)*expand);
   veil.root.position.set(0,-.04,0);
   veil.root.rotation.x=.14;
   veil.update(cue.veilTime,cue.diffusion,compact?0:q,cue.phase);
  }else if(veil)veil.root.visible=false;
  if(cue.splash>.003){
   if(!splash){splash=createClosedLiquid();root.add(splash.root);}
   splash.root.scale.setScalar(compact?1.02:1.28);
   splash.root.rotation.x=.19;
   splash.update(cue.splashTime,cue.splash,compact?0:q);
  }else if(splash)splash.root.visible=false;
  beat=cue.intent;
  if(useBackdrop){
   if(!rear){rear=createBackgroundInk();backdrop.add(rear.root);}
   backdrop.visible=true;
   backdrop.position.set(compact?0:-.27,compact?.01:.30,compact?-1.65:-2.55);
   backdrop.scale.set(compact?1.32:2.04,compact?1.29:1.78,compact?1.08:1.30);
   rear.update(seconds,(compact?.39:.73)*(1-.52*(1-cue.phase)*cue.veil),compact?0:q,compact);
  }else backdrop.visible=false;
  stage=cue.splash>.55?'liquid':cue.phase>.62?'gas':cue.phase<.35?'diffusion':'ink';
  root.rotation.set(.02*Math.sin(seconds*2*Math.PI/HOME_MATTER_DURATION),
    .06+.11*Math.sin(seconds*2*Math.PI/HOME_MATTER_DURATION),0);
 }
 return {root,backdrop,parts:[],stage:()=>stage,beat:()=>beat,
  inspect(t:number,q:0|1,viewport:number,includeHeader=false,compact=false,withBackdrop=true){
   if(!done){if(includeHeader)showHome(t,q,compact,withBackdrop);else show(t,q,viewport);}
  },
  update(t:number,activity:number,c:MatterControls={}){
   if(done)return;
   const dt=previous===undefined?0:t-previous;
   previous=t;const paused=!!c.pause;
   // Advance active slow frames in bounded increments instead of freezing
   // when software WebGL or a small GPU cannot complete a frame in 260 ms.
   // Big discontinuities from a hidden/scrolled-away surface still do not seek.
   if(!paused&&!wasPaused&&dt>0){
    if(c.header&&dt<4)homeTime+=Math.min(dt,.18);
    else if(!c.header&&dt<.26)elapsed+=dt;
   }
   wasPaused=paused;
   const q=c.quality??1;
   if(c.header)showHome(homeTime,q,c.compact===true);
   else show(elapsed,q,c.viewport??540,Math.min(1,c.engagement??activity));
  },
  dispose(){if(done)return;done=true;if(legacy)for(const piece of Object.values(legacy))piece.dispose();legacy=null;header?.dispose();veil?.dispose();splash?.dispose();rear?.dispose();header=null;veil=null;splash=null;rear=null;root.clear();backdrop.clear();}
 };
}
