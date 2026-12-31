import { Camera, Object3D, Raycaster, Vector2, Vector3, type Intersection, type Material, type Mesh } from 'three';
import type { PipBoyStore } from '../store/usePipBoyStore';

export type KnobId='inspect'|'item'|'tab';
export const KNOB_LAYOUT=[{id:'inspect',y:-.78},{id:'item',y:0},{id:'tab',y:.78}] as const;
export const KNOB_X=-2.3,KNOB_Z=.25,KNOB_FRONT=.173;
export const KNOB_SLOP_PX=12,KNOB_GESTURE_PX=8;
export type KnobRect={left:number;top:number;width:number;height:number};
export type KnobProjection={id:KnobId;x:number;y:number;visible:boolean};
export type PhysicalKnobTarget={id:KnobId;anchor:readonly [number,number,number];frontAnchor:readonly [number,number,number];frontNormal:readonly [number,number,number];carrierHalf:readonly [number,number,number]};

export function knobDetent(id:KnobId,tab:number,selected:number,detail:boolean){
  return id==='tab'?tab*Math.PI/2:id==='item'?selected*Math.PI/4:detail?Math.PI/2:0;
}
export function approachKnobAngle(current:number,target:number,dt:number,reduced:boolean){
  if(reduced)return target;
  const d=Math.atan2(Math.sin(target-current),Math.cos(target-current));
  if(Math.abs(d)<1e-4)return target;
  return current+d*(1-Math.exp(-18*Math.max(0,Math.min(dt,.12))));
}
/** The three controls share the actual Zustand actions, including debounce. */
export function activateKnob(state:PipBoyStore,id:KnobId,reverse:boolean){
  if(id==='tab'){if(reverse)state.prevTab();else state.nextTab();}
  else if(id==='item'){if(reverse)state.prevItem();else state.nextItem();}
  else state.toggleDetail();
}
export function gestureDistance(origin:{x:number;y:number},points:readonly {x:number;y:number}[]){
  return points.reduce((max,p)=>Math.max(max,Math.hypot(p.x-origin.x,p.y-origin.y)),0);
}
function visibleHierarchy(object:Object3D,root:Object3D){
  let node:Object3D|null=object;
  while(node){if(!node.visible)return false;if(node===root)break;node=node.parent;}
  const material=(object as Mesh).material as Material|Material[]|undefined;
  return !material||(Array.isArray(material)?material.some(m=>m.visible):material.visible);
}
function identify(object:Object3D,root:Object3D):KnobId|null{
  let node:Object3D|null=object;
  while(node&&node!==root){const id=node.userData.pipboyKnob;if(id==='inspect'||id==='item'||id==='tab')return id;node=node.parent;}
  return null;
}
function firstHit(ray:Raycaster,root:Object3D):Intersection|undefined{
  return ray.intersectObject(root,true).find(hit=>visibleHierarchy(hit.object,root));
}
function pointRay(ray:Raycaster,camera:Camera,rect:KnobRect,x:number,y:number){
  ray.setFromCamera(new Vector2((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2),camera);
}
function inside(rect:KnobRect,x:number,y:number,margin=0){
  return x>=rect.left+margin&&x<=rect.left+rect.width-margin&&y>=rect.top+margin&&y<=rect.top+rect.height-margin;
}
/** A projected enlargement is allowed only for an independently verified visible
 * knob, with a 24px circle fully inside the stage and disjoint from other targets. */
export function enlargedKnob(projections:KnobProjection[],rect:KnobRect,x:number,y:number):KnobId|null{
  const visible=projections.filter(p=>p.visible);
  for(const p of visible){
    if(!inside(rect,p.x,p.y,KNOB_SLOP_PX)||Math.hypot(x-p.x,y-p.y)>KNOB_SLOP_PX)continue;
    if(visible.some(other=>other!==p&&Math.hypot(other.x-p.x,other.y-p.y)<2*KNOB_SLOP_PX))continue;
    return p.id;
  }
  return null;
}
/** Resolve a real visible physical knob. Expansion, when permitted, uses the
 * central ray's actual occlusion check and never reaches through the CRT/body. */
export function pickKnob(root:Object3D,camera:Camera,rect:KnobRect,x:number,y:number,targets?:readonly PhysicalKnobTarget[]):KnobId|null{
  if(rect.width<=0||rect.height<=0||!inside(rect,x,y))return null;
  root.updateWorldMatrix(true,true);camera.updateWorldMatrix(true,false);
  const ray=new Raycaster(),groups=new Map<KnobId,Object3D>();
  root.traverse(o=>{const id=o.userData.pipboyKnob;if(id==='inspect'||id==='item'||id==='tab')groups.set(id,o);});
  // Actual front sees +Z of the rotated physical dial, not a back-face shortcut.
  const worldAnchor=(id:KnobId,g:Object3D)=>{const spec=targets?.find(k=>k.id===id);return spec?root.localToWorld(new Vector3(...spec.frontAnchor)):g.localToWorld(new Vector3(0,0,KNOB_FRONT));};
  const front=(id:KnobId,g:Object3D)=>{const spec=targets?.find(k=>k.id===id),center=worldAnchor(id,g),normal=spec?new Vector3(...spec.frontNormal).transformDirection(root.matrixWorld):new Vector3(0,0,1).transformDirection(g.matrixWorld),toward=camera.getWorldPosition(new Vector3()).sub(center).normalize();return normal.dot(toward)>.08;};
  pointRay(ray,camera,rect,x,y);const hit=firstHit(ray,root);
  const id=hit?identify(hit.object,root):null;
  if(id){const group=groups.get(id);return group&&front(id,group)?id:null;}
  const projections:KnobProjection[]=[];
  for(const [id,g] of groups){
    const ndc=worldAnchor(id,g).project(camera);
    const cx=rect.left+(ndc.x+1)*rect.width/2,cy=rect.top+(1-ndc.y)*rect.height/2;
    if(!front(id,g)||ndc.z<-1||ndc.z>1||!inside(rect,cx,cy))continue;
    pointRay(ray,camera,rect,cx,cy);const central=firstHit(ray,root);
    projections.push({id,x:cx,y:cy,visible:!!central&&identify(central.object,root)===id});
  }
  const expanded=enlargedKnob(projections,rect,x,y);if(!expanded)return null;
  if(!hit)return expanded; // neighbouring empty space is an enlarged touch target
  // Permit the immediate front carrier only; never any other surface, screen,
  // rear, hidden control, or the right-hand ventilation geometry.
  const local=root.worldToLocal(hit.point.clone()),spec=targets?.find(k=>k.id===expanded);
  if(spec){if(hit.object.userData.pipboyCarrier!==true)return null;const [ax,ay,az]=spec.anchor,[hx,hy,hz]=spec.carrierHalf;return Math.abs(local.x-ax)<=hx&&Math.abs(local.y-ay)<=hy&&local.z>=az-hz&&local.z<=az+.025?expanded:null;}
  const layout=KNOB_LAYOUT.find(k=>k.id===expanded)!;
  return Math.abs(local.x-KNOB_X)<=.151&&Math.abs(local.y-layout.y)<=.28&&local.z>=.12&&local.z<=.251?expanded:null;
}
