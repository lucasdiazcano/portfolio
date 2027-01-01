import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {HumanAvatarRig} from './avatarHumanRig';
import {advanceFeet,bodyHeight,createFeet,SOLE_OFFSET,HIP_HEIGHT,solveLeg} from './gait';
import {advanceMotion,RUN_SPEED,WALK_SPEED,type Motion} from './locomotion';
import {groundHeight,SPAWN} from './world';

/** Reconstruct actual locally packed metric GLB geometry and skeleton without
 * decoding texture images or running a browser. Browser GLTFLoader is a separate gate. */
type NodeDef={name:string;mesh?:number;skin?:number;children?:number[];translation?:number[];rotation?:number[];scale?:number[]};
type Accessor={bufferView:number;byteOffset?:number;componentType:number;count:number;type:string;normalized?:boolean};
type Primitive={attributes:Record<string,number>;indices:number;material:number};
type Glb={nodes:NodeDef[];skins:{joints:number[];inverseBindMatrices:number}[];meshes:{primitives:Primitive[]}[];scenes:{nodes:number[]}[];scene:number;accessors:Accessor[];bufferViews:{byteOffset:number;byteLength:number}[];materials:{alphaMode?:string}[]};
const semantic:Record<string,string>={POSITION:'position',NORMAL:'normal',TEXCOORD_0:'uv',JOINTS_0:'skinIndex',WEIGHTS_0:'skinWeight'};
const components:Record<string,number>={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
function load(level:'mid'|'low'){
 const blob=readFileSync(`public/city/avatar/human-${level}.glb`),len=blob.readUInt32LE(12),doc=JSON.parse(blob.toString('utf8',20,20+len)) as Glb,bin=blob.subarray(28+len);
 function attr(i:number){
  const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],n=a.count*components[a.type],o=v.byteOffset+(a.byteOffset??0),copy=bin.subarray(o,o+n*(a.componentType===5126?4:a.componentType===5123?2:1));
  const data=a.componentType===5126?new Float32Array(Uint8Array.from(copy).buffer):a.componentType===5123?new Uint16Array(Uint8Array.from(copy).buffer):new Uint8Array(copy);
  return new THREE.BufferAttribute(data,components[a.type],a.normalized??false);
 }
 const joints=new Set(doc.skins[0].joints),nodes=doc.nodes.map((d,i)=>{
  const node=joints.has(i)?new THREE.Bone():new THREE.Group();node.name=d.name;
  if(d.translation)node.position.fromArray(d.translation);if(d.rotation)node.quaternion.fromArray(d.rotation);if(d.scale)node.scale.fromArray(d.scale);
  return node;
 });
 for(let i=0;i<doc.nodes.length;i++)for(const j of doc.nodes[i].children??[])nodes[i].add(nodes[j]);
 const model=new THREE.Group();for(const i of doc.scenes[doc.scene].nodes)model.add(nodes[i]);
 model.updateMatrixWorld(true);
 const skin=doc.skins[0],b=skin.joints.map(i=>nodes[i] as THREE.Bone),raw=attr(skin.inverseBindMatrices).array,inverse=b.map((_,i)=>new THREE.Matrix4().fromArray(raw,i*16));
 const skeleton=new THREE.Skeleton(b,inverse);
 doc.nodes.forEach((node,i)=>{
  if(node.mesh===undefined)return;
  for(const primitive of doc.meshes[node.mesh].primitives){
   const g=new THREE.BufferGeometry();
   for(const [key,index] of Object.entries(primitive.attributes))g.setAttribute(semantic[key],attr(index));
   g.setIndex(attr(primitive.indices));
   const material=new THREE.MeshStandardMaterial({transparent:doc.materials[primitive.material].alphaMode==='BLEND'});
   const mesh=new THREE.SkinnedMesh(g,material);nodes[i].add(mesh);mesh.bind(skeleton,new THREE.Matrix4());
  }
 });
 return model;
}
function posedBounds(rig:HumanAvatarRig){
 (rig.model.parent??rig.model).updateMatrixWorld(true);
 const min=new THREE.Vector3(Infinity,Infinity,Infinity),max=new THREE.Vector3(-Infinity,-Infinity,-Infinity),v=new THREE.Vector3();
 const feet=[Infinity,Infinity],soleVertices=[0,0];
 for(const m of rig.meshes){
  const p=m.geometry.getAttribute('position'),j=m.geometry.getAttribute('skinIndex'),w=m.geometry.getAttribute('skinWeight');
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i);m.applyBoneTransform(i,v).applyMatrix4(m.matrixWorld);min.min(v);max.max(v);
   for(let s=0;s<2;s++){
    const foot=rig.legs[s].end.bone,fi=m.skeleton.bones.indexOf(foot),ti=m.skeleton.bones.findIndex(x=>x.parent===foot&&x.name.includes('Toe0'));
    const js=[j.getX(i),j.getY(i),j.getZ(i),j.getW(i)],ws=[w.getX(i),w.getY(i),w.getZ(i),w.getW(i)];
    if(ws.reduce((sum,w,k)=>sum+((js[k]===fi||js[k]===ti)?w:0),0)>.99){
     feet[s]=Math.min(feet[s],v.y);soleVertices[s]++;
    }
   }
  }
 }
 return {min,max,feet,soleVertices};
}
for(const level of ['low','mid'] as const){
 test(`${level} actual source neutral human is grounded and arms lowered`,()=>{
  const model=load(level),root=new THREE.Group();root.add(model);
  const rig=new HumanAvatarRig(model),state:Motion={...SPAWN,vx:0,vz:0,heading:0,distance:0,speed:0},anchors=createFeet(state),base=bodyHeight(state,anchors);
  root.position.set(state.x,base,state.z);root.updateMatrixWorld(true);
  rig.pose(state,anchors,base,0,0,0,0);
  const {min,max,feet,soleVertices}=posedBounds(rig);
  const ground=groundHeight(state.x,state.z);
  console.log(level,'neutral dimensions',max.clone().sub(min).toArray(),feet,ground,rig.legs.map(l=>[l.upperLength,l.lowerLength,l.soleOffset]));
  assert(soleVertices.every(n=>n>=4));
  assert(feet.every(y=>Math.abs(y-ground)<.004));
  assert(max.y-min.y>1.75&&max.y-min.y<1.87);
  assert(max.x-min.x<.76,'relaxed body must fit horizontally within collision diameter');
  assert.equal(rig.badgeGeometry.getAttribute('position').count,35);
  assert.equal(rig.badgeGeometry.index!.count/3,48);
 });
 test(`${level} actual source animated mesh remains finite across walk/run/turn and anchored sole targets`,()=>{
  const model=load(level),root=new THREE.Group();root.add(model);const rig=new HumanAvatarRig(model);
  const state:Motion={...SPAWN,vx:0,vz:0,heading:0,distance:0,speed:0},anchors=createFeet(state);let maxAnchorError=0,baselineError=0,minY=Infinity,maxX=0,maxDrop=0,maxHorizontal=0,baselineHorizontal=0,maxPlantedClamp=0,oldPlantedClamp=0,maxDropDelta=0,lastDrop=0;
  for(let f=0;f<160;f++){
   const dt=1/60,running=f>=55&&f<115;
   advanceMotion(state,f<115?1:0,f>=75&&f<95?.4:0,0,running,true,dt);
   advanceFeet(anchors,state,dt);const base=bodyHeight(state,anchors);
   root.position.set(state.x,base,state.z);root.rotation.y=state.heading;root.updateMatrixWorld(true);
   const weight=Math.min(state.speed/WALK_SPEED,1),run=Math.max(0,Math.min(1,(state.speed-WALK_SPEED)/(RUN_SPEED-WALK_SPEED)));
   const stride=(anchors[0].x-anchors[1].x)*Math.sin(state.heading)+(anchors[0].z-anchors[1].z)*Math.cos(state.heading);
   rig.pose(state,anchors,base,weight,run,stride,f*dt);
   maxDropDelta=Math.max(maxDropDelta,Math.abs(lastDrop-rig.reach.visualDrop));lastDrop=rig.reach.visualDrop;
   if(f%4===0){
    const {min,max,feet}=posedBounds(rig);assert([min.x,min.y,min.z,max.x,max.y,max.z,...feet].every(Number.isFinite));
    minY=Math.min(minY,min.y);maxX=Math.max(maxX,max.x-min.x);maxDrop=Math.max(maxDrop,rig.reach.visualDrop);maxHorizontal=Math.max(maxHorizontal,...rig.reach.horizontalClamp);
    for(let i=0;i<2;i++){
     const a=anchors[i],cos=Math.cos(state.heading),sin=Math.sin(state.heading),dx=a.x-state.x,dz=a.z-state.z;
     const x=cos*dx-sin*dz-(i===0?-.155:.155),z=sin*dx+cos*dz;
     const old=solveLeg(x,a.y-base-HIP_HEIGHT,z);
     const oldHorizontal=Math.hypot(x-old.ankle[0],z-old.ankle[2]);baselineHorizontal=Math.max(baselineHorizontal,oldHorizontal);
     if(a.progress===1){maxPlantedClamp=Math.max(maxPlantedClamp,rig.reach.horizontalClamp[i]);oldPlantedClamp=Math.max(oldPlantedClamp,oldHorizontal);}
     baselineError=Math.max(baselineError,Math.abs(base+HIP_HEIGHT+old.ankle[1]-a.y));
     const err=Math.abs(feet[i]-(a.y-SOLE_OFFSET));
     maxAnchorError=Math.max(maxAnchorError,err);
    }
   }
  }
  // Existing long-step controller can request unreachable anchors; report the
  // actual error, do not label this invariant or claim the gait was fixed.
  console.log(level,'animated mesh witness',{minY,maxX,maxAnchorError,baselineError,maxDrop,maxHorizontal,baselineHorizontal,maxPlantedClamp,oldPlantedClamp,maxDropDelta});
  assert(minY>-.024&&maxX<.76);assert(maxAnchorError<.004&&maxAnchorError<=baselineError);assert(maxDrop<=.100001);assert(maxPlantedClamp<.002);assert(maxDropDelta<.025);
 });
}
