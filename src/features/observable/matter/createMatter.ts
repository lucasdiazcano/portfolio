import { Group, Vector3 } from 'three';
import { createMatterNebula } from './nebula';
import { createMatterDroplets } from './droplets';
import { createMatterMembrane } from './membrane';
import { createMatterPlasma } from './plasma';
import { matterAt } from './cycle';
import { createMatterInk } from './ink';
import { inkCue, MATTER_WITH_INK_DURATION } from './inkCue';
import {HERO_LOOP_SECONDS,homeMatterAt} from './homeMatter';
import {createCloudLiquidHero} from './cloudLiquidHero';
export type MatterControls={pause?:boolean;quality?:0|1;engagement?:number;viewport?:number;header?:boolean;compact?:boolean;lightX?:number;lightY?:number};

export function createMatter(){
 const root=new Group();root.name='Prisma / field of matter';
 // Keep the compatibility handle empty and invisible; there is no second home object.
 const backdrop=new Group();backdrop.visible=false;
 const newLegacy=()=>({
  film:createMatterMembrane(),drops:createMatterDroplets(new Vector3(.4,.06,.025)),
  cloud:createMatterNebula(),plasma:createMatterPlasma(),ink:createMatterInk()
 });
 let legacy:ReturnType<typeof newLegacy>|null=null;
 let hero:ReturnType<typeof createCloudLiquidHero>|null=null;
 let homeTime=0, beat=0;
 let elapsed=0,previous:number|undefined,wasPaused=false;
 let stage='membrane',done=false;
 function show(seconds:number, q:0|1,viewport:number, engagement=0){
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
 function showHome(seconds:number,q:0|1,compact:boolean,lightX=0,lightY=0){
  if(legacy)for(const piece of Object.values(legacy))piece.root.visible=false;
  if(!hero){hero=createCloudLiquidHero();root.add(hero.root);}
  const cue=homeMatterAt(seconds);
  hero.root.scale.set(compact?.62:.985,compact?.70:1.15,compact?.66:1.01);
  // The shader parameter spans one native periodic field cycle, whatever
  // duration the directorial cue uses for real wall time.
  hero.update(cue.heroTime*56/HERO_LOOP_SECONDS,cue.states,compact?0:q,lightX,lightY);
  stage=cue.state;
  beat={cloud:0,condensing:1,liquid:2,crystallizing:3,crystal:4,sublimating:5}[cue.state];
  const a=cue.heroTime*2*Math.PI/HERO_LOOP_SECONDS;
  root.rotation.set(.035*Math.sin(a),.08+.15*Math.sin(a),-.025);
 }
 return {root,backdrop,parts:[],stage:()=>stage,beat:()=>beat,
  inspect(t:number,q:0|1,viewport:number,includeHeader=false,compact=false,lightX=0,lightY=0){
   if(!done){if(includeHeader)showHome(t,q,compact,lightX,lightY);else show(t,q,viewport);}
  },
  update(t:number,activity:number,c:MatterControls={}){
   if(done)return;
   const dt=previous===undefined?0:t-previous;
   previous=t;const paused=!!c.pause;
   // The analytic home can follow real elapsed time without simulation
   // catch-up. A suspended tab or paused interval is not part of the cycle.
   if(!paused&&!wasPaused&&dt>0){
    if(c.header&&dt<4)homeTime+=dt;
    else if(!c.header&&dt<.26)elapsed+=dt;
   }
   wasPaused=paused;
   const q=c.quality??1;
   if(c.header)showHome(homeTime,q,c.compact===true,c.lightX,c.lightY);
   else show(elapsed,q,c.viewport??540,Math.min(1,c.engagement??activity));
  },
  dispose(){if(done)return;done=true;if(legacy)for(const piece of Object.values(legacy))piece.dispose();legacy=null;hero?.dispose();hero=null;root.clear();backdrop.clear();}
 };
}
