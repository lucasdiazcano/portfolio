/** Metric retarget of the local licensed human. Existing terrain anchors remain
 * authoritative; the source skeleton, not the old toy dimensions, supplies bone lengths. */
import * as THREE from 'three';
import { BODY_OFFSET, SOLE_OFFSET, solveLeg, type Foot } from './gait';
import type { Motion } from './locomotion';

const clean=(s:string)=>s.replace(/[^a-zA-Z0-9]/g,'').toLowerCase();
const AXIS_X=new THREE.Vector3(1,0,0),AXIS_Y=new THREE.Vector3(0,1,0),DOWN=new THREE.Vector3(0,-1,0);
type RestBone={bone:THREE.Bone;position:THREE.Vector3;quaternion:THREE.Quaternion};
type Limb={upper:RestBone;lower:RestBone;end:RestBone;upperDir:THREE.Vector3;lowerDir:THREE.Vector3;upperLength:number;lowerLength:number};
type Leg=Limb&{soleOffset:number};
const chain=(upper:RestBone,lower:RestBone,end:RestBone):Limb=>{
 const u=lower.position.clone().sub(upper.position),l=end.position.clone().sub(lower.position);
 return {upper,lower,end,upperLength:u.length(),lowerLength:l.length(),upperDir:u.normalize(),lowerDir:l.normalize()};
};
/** Skinning is GPU-side. Only cached vectors/quaternions and the 22 source
 * bones are posed in the frame loop; no CPU mesh regeneration. */
export class HumanAvatarRig {
 readonly model:THREE.Object3D;
 readonly meshes:THREE.SkinnedMesh[];
 readonly legs:readonly Leg[];
 readonly arms:readonly Limb[];
 readonly modelOffset:number;
 readonly reach={visualDrop:0,horizontalClamp:[0,0],heightClamp:[0,0]};
 readonly spine1:RestBone;
 readonly spine2:RestBone;
 readonly head:RestBone;
 readonly badgeGeometry:THREE.BufferGeometry;
 readonly badgeSkeleton:THREE.Skeleton;
 readonly badgeBindMatrix:THREE.Matrix4;
 private readonly rootQ=new THREE.Quaternion();
 private readonly parentQ=new THREE.Quaternion();
 private readonly delta=new THREE.Quaternion();
 private readonly targetQ=new THREE.Quaternion();
 private readonly upperQ=new THREE.Quaternion();
 private readonly lowerQ=new THREE.Quaternion();
 private readonly torsoQ=new THREE.Quaternion();
 private readonly u=new THREE.Vector3();
 private readonly l=new THREE.Vector3();
 private readonly euler=new THREE.Euler();
 private lastTime:number|undefined;
 constructor(model:THREE.Object3D){
  this.model=model;model.updateMatrixWorld(true);
  const bones=new Map<string,RestBone>();
  this.meshes=[];
  const inv=model.matrixWorld.clone().invert();
  model.traverse(o=>{
   if(o instanceof THREE.Bone){
    const m=inv.clone().multiply(o.matrixWorld);
    const position=new THREE.Vector3(),quaternion=new THREE.Quaternion(),scale=new THREE.Vector3();
    m.decompose(position,quaternion,scale);
    bones.set(clean(o.name),{bone:o,position,quaternion});
   }
   if(o instanceof THREE.SkinnedMesh)this.meshes.push(o);
  });
  const bone=(name:string)=>{
   const b=bones.get(clean('Bip01 '+name));
   if(!b)throw new Error('Missing calibrated source bone '+name);
   return b;
  };
  if(bones.size!==22||this.meshes.length<2||this.meshes.length>3)throw new Error('Unexpected source human skeleton or surface count');
  const legs=['R','L'].map(side=>{
   const limb=chain(bone(side+' Thigh'),bone(side+' Calf'),bone(side+' Foot'));
   const soleY=this.findSoleY(limb.end.bone,bone(side+' Toe0').bone,side==='L'?1:-1);
   const soleOffset=limb.end.position.y-soleY;
   if(!(limb.upperLength>.3&&limb.upperLength<.55&&limb.lowerLength>.3&&limb.lowerLength<.55&&soleOffset>.06&&soleOffset<.15))throw new Error('Invalid source human leg calibration');
   return {...limb,soleOffset};
  });
  this.legs=legs;
  this.arms=['R','L'].map(side=>chain(bone(side+' UpperArm'),bone(side+' Forearm'),bone(side+' Hand')));
  this.spine1=bone('Spine1');this.spine2=bone('Spine2');this.head=bone('Head');
  // Eight millimetres of neutral knee reserve, rather than locking the legs
  // at full extension when the old anchors are slightly wider than this human.
  const soleMean=legs.reduce((s,l)=>s+l.end.position.y-l.soleOffset,0)/2;
  this.modelOffset=-BODY_OFFSET-soleMean-.008;
  const body=this.meshes.find(m=>{m.geometry.computeBoundingBox();const box=m.geometry.boundingBox;return box&&box.min.y<.05&&box.max.y>1.3&&m.material instanceof THREE.MeshStandardMaterial&&!m.material.transparent;});
  if(!body)throw new Error('Missing opaque wardrobe mesh');
  this.badgeGeometry=makeSkinBadge(body);
  this.badgeSkeleton=body.skeleton;this.badgeBindMatrix=body.bindMatrix.clone();
  for(const mesh of this.meshes){
   const transparent=Array.isArray(mesh.material)?mesh.material.some(m=>m.transparent):mesh.material.transparent;
   mesh.castShadow=!transparent;mesh.receiveShadow=true;
   // A-pose bounds cannot conservatively contain a live running skeleton.
   // One local character only: avoid per-frame CPU deformed-bound evaluation.
   mesh.frustumCulled=false;
  }
  model.position.y=this.modelOffset;
 }
 private findSoleY(foot:THREE.Bone,toe:THREE.Bone,side:number){
  let min=Infinity;
  for(const mesh of this.meshes){
   const g=mesh.geometry,p=g.getAttribute('position'),j=g.getAttribute('skinIndex'),w=g.getAttribute('skinWeight');
   const a=mesh.skeleton.bones.indexOf(foot),b=mesh.skeleton.bones.indexOf(toe);
   if(a<0||b<0)continue;
   for(let i=0;i<p.count;i++){
    if(p.getX(i)*side<=0)continue;
    const js=[j.getX(i),j.getY(i),j.getZ(i),j.getW(i)],ws=[w.getX(i),w.getY(i),w.getZ(i),w.getW(i)];
    const total=ws.reduce((sum,v,k)=>sum+((js[k]===a||js[k]===b)?v:0),0);
    if(total>.99)min=Math.min(min,p.getY(i));
   }
  }
  if(!Number.isFinite(min))throw new Error('No fully foot-weighted sole vertices');
  return min;
 }
 /** Assign a desired model-space orientation to a source bone. Parent matrices
  * are updated by Three's getters (including the avatar's world heading). */
 private orient(b:RestBone,q:THREE.Quaternion){
  this.model.getWorldQuaternion(this.rootQ);
  b.bone.parent!.getWorldQuaternion(this.parentQ).invert();
  b.bone.quaternion.copy(this.parentQ.multiply(this.rootQ).multiply(q));
 }
 private align(b:RestBone,from:THREE.Vector3,to:THREE.Vector3,out:THREE.Quaternion){
  return out.setFromUnitVectors(from,to).multiply(b.quaternion);
 }
 pose(state:Motion,anchors:readonly Foot[],base:number,weight:number,run:number,stride:number,time:number){
  // Spine (parent of thighs in Rocketbox) remains unchanged. Distribute
  // upper-body lean and twist into spine1/spine2 and partially counter with head.
  this.euler.set(.07*weight+.10*run,-stride*.12*weight,(anchors[0].y-anchors[1].y)*.15*weight);
  this.euler.x+=Math.sin(time*2)*.008*(1-weight);
  this.torsoQ.setFromEuler(this.euler);
  this.targetQ.identity().slerp(this.torsoQ,.5).multiply(this.spine1.quaternion);
  this.orient(this.spine1,this.targetQ);
  this.targetQ.copy(this.torsoQ).multiply(this.spine2.quaternion);this.orient(this.spine2,this.targetQ);
  this.targetQ.identity().slerp(this.torsoQ,.35).multiply(this.head.quaternion);this.orient(this.head,this.targetQ);
  const c=Math.cos(state.heading),s=Math.sin(state.heading);
  // Preserve actual reachable anchors. For unreachable requests from the
  // existing fast-step controller, lower the visual pelvis within a bounded
  // 10 cm crouch envelope, then project only the impossible horizontal reach.
  // Unlike a radial clamp this keeps the requested shoe/sole height on terrain.
  let offset=this.modelOffset,stanceLimit=this.modelOffset;
  for(let i=0;i<2;i++){
   const leg=this.legs[i],a=anchors[i],dx=a.x-state.x,dz=a.z-state.z;
   const x=c*dx-s*dz-leg.upper.position.x,z=s*dx+c*dz-leg.upper.position.z,h=Math.hypot(x,z);
   const limit=leg.upperLength+leg.lowerLength-.0001;
   const vertical=Math.sqrt(Math.max(0,limit*limit-h*h));
   const feasible=a.y-base+leg.soleOffset-SOLE_OFFSET-leg.upper.position.y+vertical;
   offset=Math.min(offset,feasible);
   if(a.progress===1)stanceLimit=Math.min(stanceLimit,feasible);
  }
  const lower=this.modelOffset-.10;
  offset=Math.max(lower,offset);
  // Smooth visual rise/fall across swing transitions. A planted anchor has
  // precedence over filtering, while an unreachable swing may be projected.
  const dt=this.lastTime===undefined?0:Math.min(.05,Math.max(0,time-this.lastTime));
  this.lastTime=time;
  offset=Math.min(Math.max(lower,stanceLimit),THREE.MathUtils.damp(this.model.position.y,offset,20,dt));
  this.model.position.y=offset;this.reach.visualDrop=this.modelOffset-offset;
  for(let i=0;i<2;i++){
   const leg=this.legs[i],anchor=anchors[i],dx=anchor.x-state.x,dz=anchor.z-state.z;
   let x=c*dx-s*dz-leg.upper.position.x,z=s*dx+c*dz-leg.upper.position.z;
   const requestedY=anchor.y-base-offset+leg.soleOffset-SOLE_OFFSET-leg.upper.position.y;
   const limit=leg.upperLength+leg.lowerLength-.00011;
   const y=THREE.MathUtils.clamp(requestedY,-limit,limit),h=Math.hypot(x,z),available=Math.sqrt(Math.max(0,limit*limit-y*y));
   this.reach.horizontalClamp[i]=Math.max(0,h-available);this.reach.heightClamp[i]=Math.abs(requestedY-y);
   if(h>available&&h>1e-9){x*=available/h;z*=available/h;}
   const solution=solveLeg(x,y,z,leg.upperLength,leg.lowerLength);
   this.u.fromArray(solution.knee).normalize();
   this.l.set(solution.ankle[0]-solution.knee[0],solution.ankle[1]-solution.knee[1],solution.ankle[2]-solution.knee[2]).normalize();
   this.orient(leg.upper,this.align(leg.upper,leg.upperDir,this.u,this.upperQ));
   this.orient(leg.lower,this.align(leg.lower,leg.lowerDir,this.l,this.lowerQ));
   this.targetQ.setFromAxisAngle(AXIS_Y,anchor.yaw-state.heading).multiply(leg.end.quaternion);
   this.orient(leg.end,this.targetQ);
   // Natural A-pose-to-relaxed-arms conversion, counter-swing with the opposite
   // leg and flex toward the front. Source shoulders, elbows, hands stay intact.
   const arm=this.arms[i],side=i===0?-1:1,swing=Math.atan2(z,-y)*weight;
   this.u.copy(DOWN).applyAxisAngle(AXIS_X,swing*.75);
   this.u.x=side*.10;this.u.normalize().applyQuaternion(this.torsoQ);
   this.orient(arm.upper,this.align(arm.upper,arm.upperDir,this.u,this.upperQ));
   this.l.copy(this.u).applyAxisAngle(AXIS_X,-.18-run*.85-Math.max(0,-swing)*.20*weight);
   this.l.x=side*.07;this.l.normalize();
   this.orient(arm.lower,this.align(arm.lower,arm.lowerDir,this.l,this.lowerQ));
   this.delta.setFromUnitVectors(arm.lowerDir,this.l);
   this.targetQ.copy(this.delta).multiply(arm.end.quaternion);this.orient(arm.end,this.targetQ);
  }
 }
 /** Make the existing local portrait badge follow the actual shirt skin. */
 makeBadge(texture:THREE.Texture){
  const material=new THREE.MeshBasicMaterial({map:texture,toneMapped:false,side:THREE.FrontSide});
  const mesh=new THREE.SkinnedMesh(this.badgeGeometry,material);
  mesh.bind(this.badgeSkeleton,this.badgeBindMatrix);
  mesh.frustumCulled=false;
  return mesh;
 }
}

/** Project the small ID onto the neutral shirt with the actual triangle's
 * interpolated four largest skin influences. No personal image is sampled;
 * only generic model geometry; the unchanged local image is applied at runtime. */
export function makeSkinBadge(body:THREE.SkinnedMesh){
 const g=body.geometry,p=g.getAttribute('position'),j=g.getAttribute('skinIndex'),w=g.getAttribute('skinWeight'),index=g.index!;
 const cols=4,rows=6,width=.065,height=width*557/384,cx=.107,cy=1.34;
 const positions:number[]=[],uv:number[]=[],joints:number[]=[],weights:number[]=[],indices:number[]=[];
 const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),q=new THREE.Vector3(),ray=new THREE.Ray(new THREE.Vector3(),new THREE.Vector3(0,0,-1)),bary=new THREE.Vector3();
 for(let iy=0;iy<=rows;iy++)for(let ix=0;ix<=cols;ix++){
  const x=cx+(ix/cols-.5)*width,y=cy+(iy/rows-.5)*height;
  ray.origin.set(x,y,2);
  let best=-Infinity,chosen:[number,number,number]|null=null;const coeff=new THREE.Vector3();
  for(let k=0;k<index.count;k+=3){
   const ia=index.getX(k),ib=index.getX(k+1),ic=index.getX(k+2);
   a.fromBufferAttribute(p,ia);b.fromBufferAttribute(p,ib);c.fromBufferAttribute(p,ic);
   if(Math.min(a.y,b.y,c.y)>y||Math.max(a.y,b.y,c.y)<y)continue;
   if(ray.intersectTriangle(a,b,c,false,q)&&q.z>best){
    best=q.z;chosen=[ia,ib,ic];THREE.Triangle.getBarycoord(q,a,b,c,bary);coeff.copy(bary);
   }
  }
  if(!chosen||best<.035||best>.20)throw new Error('Shirt badge projection outside torso');
  positions.push(x,y,best+.004);uv.push(ix/cols,iy/rows);
  const map=new Map<number,number>();
  for(let k=0;k<3;k++){
   const v=chosen[k],js=[j.getX(v),j.getY(v),j.getZ(v),j.getW(v)],ws=[w.getX(v),w.getY(v),w.getZ(v),w.getW(v)];
   for(let n=0;n<4;n++)map.set(js[n],(map.get(js[n])??0)+ws[n]*coeff.getComponent(k));
  }
  const sorted=[...map].sort((a,b)=>b[1]-a[1]).slice(0,4),total=sorted.reduce((s,p)=>s+p[1],0);
  while(sorted.length<4)sorted.push([0,0]);
  joints.push(...sorted.map(p=>p[0]));weights.push(...sorted.map(p=>p[1]/total));
 }
 for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
  const a=row*(cols+1)+col,b=a+1,c=a+cols+2,d=a+cols+1;indices.push(a,b,c,a,c,d);
 }
 const out=new THREE.BufferGeometry();
 out.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));out.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 out.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(joints,4));out.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));out.setIndex(indices);out.computeVertexNormals();
 return out;
}

/** Every GLTFLoader request owns its model; no global geometry cache or external
 * image endpoint to leak across route departure or quality switches. */
export function disposeHumanModel(model:THREE.Object3D){
 const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>(),textures=new Set<THREE.Texture>(),skeletons=new Set<THREE.Skeleton>();
 model.traverse(o=>{
  if(o instanceof THREE.Mesh){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}
  if(o instanceof THREE.SkinnedMesh)skeletons.add(o.skeleton);
 });
 for(const m of materials)for(const value of Object.values(m))if(value instanceof THREE.Texture)textures.add(value);
 for(const g of geometries)g.dispose();
 for(const m of materials)m.dispose();
 const images=new Set<unknown>();
 for(const t of textures){images.add(t.source.data);t.dispose();}
 for(const img of images)if(img&&typeof (img as ImageBitmap).close==='function')(img as ImageBitmap).close();
 for(const s of skeletons)s.dispose();
}
