import { Group, Vector3 } from 'three';
import { createMatterNebula } from './nebula';
import { createMatterDroplets } from './droplets';
import { createMatterMembrane } from './membrane';
import { createMatterPlasma } from './plasma';
import { matterAt } from './cycle';
import { createMatterInk } from './ink';
import { inkCue, MATTER_WITH_INK_DURATION } from './inkCue';
import {createHeaderVolumes} from './headerVolumes';
export type MatterControls={pause?:boolean;quality?:0|1;engagement?:number;viewport?:number;header?:boolean;compact?:boolean;fullyVisible?:boolean};

export function createMatter(){
 const root=new Group();root.name='Prisma / field of matter';
 const film=createMatterMembrane(),drops=createMatterDroplets(new Vector3(.4,.06,.025));
 const cloud=createMatterNebula(),plasma=createMatterPlasma(),ink=createMatterInk();
 root.add(film.root,drops.root,ink.root,cloud.root,plasma.root);
 let header:ReturnType<typeof createHeaderVolumes>|null=null;
 let elapsed=0,previous:number|undefined,wasPaused=false;
 let stage='membrane',done=false;
 function show(seconds:number, q:0|1,viewport:number, engagement=0){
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
 function support(seconds:number,q:0|1,enabled:boolean,compact:boolean,amount:number){
  if(!enabled){if(header)header.root.visible=false;return;}
  if(!header){header=createHeaderVolumes();root.add(header.root);}
  header.root.visible=true;
  header.root.scale.set(compact?.61:.86,compact?.81:1,compact?.82:1);
  header.root.position.set(compact?0:-.13,compact?.04:.10,compact?-.42:-.53);
  header.update(seconds,amount,compact?0:q,compact);
 }
 show(0,1,540);
 return {root,parts:[],stage:()=>stage,
  inspect(t:number,q:0|1,viewport:number,includeHeader=false,compact=false){
   if(!done){show(t,q,viewport);support(t,q,includeHeader,compact,1);}
  },
  update(t:number,activity:number,c:MatterControls={}){
   if(done)return;
   const dt=previous===undefined?0:t-previous;
   previous=t;const paused=!!c.pause;
   // Hidden tabs and a scrolled-away specimen resume where they left off.
   if(!paused&&!wasPaused&&dt>0&&dt<.26)elapsed+=dt;
   wasPaused=paused;
   const q=c.quality??1;
   show(elapsed,q,c.viewport??540,Math.min(1,c.engagement??activity));
   support(elapsed,q,c.header===true,c.compact===true,c.fullyVisible===false?.72:1);
  },
  dispose(){if(done)return;done=true;film.dispose();drops.dispose();ink.dispose();cloud.dispose();plasma.dispose();header?.dispose();header=null;root.clear();}
 };
}
