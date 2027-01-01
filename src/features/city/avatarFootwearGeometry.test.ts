import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { makeAvatarFootwear } from './avatarFootwearGeometry';
import { SOLE_OFFSET } from './gait';

const parts={sole:[0,92],upper:[92,68],band:[160,12]} as const;
type Part=keyof typeof parts;
const key=(v:THREE.Vector3)=>v.toArray().map(x=>Object.is(x,-0)?0:x).join(',');
const near=(a:number,b:number,t=1e-6)=>assert(Math.abs(a-b)<=t,`${a} differs from ${b}`);
function point(g:THREE.BufferGeometry,id:number){return new THREE.Vector3().fromBufferAttribute(g.attributes.position,id);}
function triangle(g:THREE.BufferGeometry,i:number){return [0,1,2].map(j=>point(g,g.index!.getX(i*3+j)));}
function vertices(g:THREE.BufferGeometry,part:Part){const [f,n]=parts[part],unique=new Map<string,THREE.Vector3>();for(let i=f;i<f+n;i++)for(const v of triangle(g,i))unique.set(key(v),v);return [...unique.values()];}
function component(g:THREE.BufferGeometry,part:Part,material:THREE.Material){const [first,count]=parts[part],geometry=g.clone();geometry.setDrawRange(first*3,count*3);return new THREE.Mesh(geometry,material);}
function inside(ray:THREE.Raycaster,v:THREE.Vector3,m:THREE.Mesh){ray.set(v,new THREE.Vector3(.3,.19,1).normalize());const hits=ray.intersectObject(m,false).map(h=>h.distance).filter(d=>d>1e-7).sort((a,b)=>a-b);return hits.filter((h,i)=>i===0||h-hits[i-1]>1e-7).length%2===1;}

test('two original mirrored last meshes preserve exact old ankle bounds and improve draw/triangle budget',()=>{
 const l=makeAvatarFootwear(-1),r=makeAvatarFootwear(1),l2=makeAvatarFootwear(-1),old=new THREE.CapsuleGeometry(.105,.015,3,8);
 const oldTris=old.index!.count/3+2*12;assert.equal(oldTris,136);
 for(const g of [l,r]){
  assert.equal(g.index!.count/3,172);assert(g.index!.count/3<=180);assert((g.index!.count/3-oldTris)*2<=88);
  assert.equal(g.groups.length,0);assert.equal(g.attributes.position.count,168);
  const b=g.boundingBox!;near(b.min.x,-.115);near(b.max.x,.115);near(b.min.y,-SOLE_OFFSET);near(b.min.z,-.11);near(b.max.z,.26);assert(b.max.y<=.1525&&b.max.y>.11);
  for(const attr of ['position','normal','color'])for(const value of g.attributes[attr].array)assert(Number.isFinite(value));
  for(const value of g.attributes.color.array)assert(value>=0&&value<=1);
 }
 for(const attr of ['position','normal','color'])assert.deepEqual(l.attributes[attr].array,l2.attributes[attr].array);
 assert.deepEqual(l.index!.array,l2.index!.array);
 for(let j=0;j<l.attributes.position.count;j++){
  for(const attr of ['position','normal']){
   const a=l.attributes[attr],b=r.attributes[attr];near(a.getX(j),-b.getX(j));near(a.getY(j),b.getY(j));near(a.getZ(j),b.getZ(j));
  }
  const a=l.attributes.color,b=r.attributes.color;assert.equal(a.getX(j),b.getX(j));assert.equal(a.getY(j),b.getY(j));assert.equal(a.getZ(j),b.getZ(j));
 }
 for(let i=0;i<l.index!.count;i+=3){assert.equal(l.index!.getX(i),r.index!.getX(i));assert.equal(l.index!.getX(i+1),r.index!.getX(i+2));assert.equal(l.index!.getX(i+2),r.index!.getX(i+1));}
 for(const g of [l,r,l2,old])g.dispose();
});

test('outsole, vamp upper and reinforcement are three deterministic closed outward components',()=>{
 for(const side of [-1,1] as const){const g=makeAvatarFootwear(side);
  for(const part of Object.keys(parts) as Part[]){const [f,n]=parts[part],vs=vertices(g,part),center=new THREE.Vector3(),edges=new Map<string,number[]>();for(const v of vs)center.add(v);center.divideScalar(vs.length);let volume=0;
   for(let i=f;i<f+n;i++){const v=triangle(g,i),normal=v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0]));assert(normal.length()>1e-10);volume+=v[0].clone().sub(center).dot(normal)/6;normal.normalize();
    for(let k=0;k<3;k++){const sh=new THREE.Vector3().fromBufferAttribute(g.attributes.normal,g.index!.getX(i*3+k));near(sh.length(),1,1e-5);assert(normal.dot(sh)>.5,`${part} incident normal`);const a=key(v[k]),b=key(v[(k+1)%3]),e=a<b?a+'|'+b:b+'|'+a,values=edges.get(e)??[];values.push(a<b?1:-1);edges.set(e,values);}
   }
   for(const e of edges.values()){assert.equal(e.length,2,part);assert.equal(e[0]+e[1],0,part);}assert(volume>0,part);
  }g.dispose();
 }
});

test('actual outsole preserves a contiguous ≥70% old flat stance patch, bounded toe spring and grounded yaw',()=>{
 for(const side of [-1,1] as const){const g=makeAvatarFootwear(side),contact:THREE.Vector3[][]=[];
  for(let i=0;i<parts.sole[1];i++){const t=triangle(g,i);if(t.every(v=>Math.abs(v.y+SOLE_OFFSET)<1e-7))contact.push(t);}
  assert.equal(contact.length,8);let area=0;const edges=new Map<string,number[]>();
  for(const [i,t] of contact.entries()){area+=t[1].clone().sub(t[0]).cross(t[2].clone().sub(t[0])).length()/2;for(let j=0;j<3;j++){const a=key(t[j]),b=key(t[(j+1)%3]),k=a<b?a+'|'+b:b+'|'+a,e=edges.get(k)??[];e.push(i);edges.set(k,e);}}
  const adjacency=contact.map(()=>[] as number[]);for(const e of edges.values())if(e.length===2){adjacency[e[0]].push(e[1]);adjacency[e[1]].push(e[0]);}
  const todo=[0],seen=new Set<number>();while(todo.length){const i=todo.pop()!;if(seen.has(i))continue;seen.add(i);todo.push(...adjacency[i]);}assert.equal(seen.size,contact.length,'connected stance surface');
  assert(area>=.7*.23*.37&&area<=.23*.37);near(area,.061504016,1e-7);
  const m=new THREE.MeshBasicMaterial(),mesh=component(g,'sole',m),ray=new THREE.Raycaster();
  // Contact on heel, central tread and both sides of the ball in actual mesh.
  const support=[[0,-.075],[0,0],[-.045,.09],[.045,.09],[0,.18]] as const;
  for(const yaw of [-1.2,0,1.4]){
   mesh.rotation.y=yaw;mesh.position.set(0,SOLE_OFFSET,0);mesh.updateMatrixWorld(true);
   for(const [x,z] of support){const p=new THREE.Vector3(x,0,z).applyAxisAngle(new THREE.Vector3(0,1,0),yaw);ray.set(new THREE.Vector3(p.x,-1,p.z),new THREE.Vector3(0,1,0));const hit=ray.intersectObject(mesh,false)[0];assert(hit);near(hit.point.y,0);}
   const x=side===-1?.035:-.035,z=.253,p=new THREE.Vector3(x,0,z).applyAxisAngle(new THREE.Vector3(0,1,0),yaw);ray.set(new THREE.Vector3(p.x,-1,p.z),new THREE.Vector3(0,1,0));const hit=ray.intersectObject(mesh,false)[0];assert(hit&&hit.point.y>=.004&&hit.point.y<=.008,'bounded real toe spring');
  }
  mesh.geometry.dispose();m.dispose();g.dispose();
 }
});

test('actual vamp contact and ankle enclosure keep the shoe physically connected under unchanged rig poses',()=>{
 for(const side of [-1,1] as const){const g=makeAvatarFootwear(side),m=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),ray=new THREE.Raycaster();
  const sole=component(g,'sole',m),upper=component(g,'upper',m);assert(vertices(g,'upper').filter(v=>inside(ray,v,sole)).length>=8,'embedded upper in sole');assert(vertices(g,'band').filter(v=>inside(ray,v,upper)).length>=4,'reinforcement embeds in vamp');
  // At neutral foot-local ankle pivot the original shin capsule extends
  // .03m beneath origin. A ball of radius .018m around that pivot lies inside
  // this rounded shoe upper and the original leg for any relative rotation.
  const p=[new THREE.Vector3()];for(let i=0;i<5;i++)for(let j=0;j<12;j++){
   const theta=Math.PI*i/4,phi=2*Math.PI*j/12;p.push(new THREE.Vector3(.018*Math.sin(theta)*Math.cos(phi),.018*Math.cos(theta),.018*Math.sin(theta)*Math.sin(phi)));
  }
  for(const v of p){assert(inside(ray,v,upper));for(const angle of [-1.2,0,1.2]){
   const local=v.clone().applyAxisAngle(new THREE.Vector3(1,0,0),-angle),dy=local.y-THREE.MathUtils.clamp(local.y,.18-.115,.18+.115);assert(Math.hypot(local.x,dy,local.z)<.095,'unchanged shin capsule around ankle');
  }}
  sole.geometry.dispose();upper.geometry.dispose();m.dispose();g.dispose();
 }
 const source=readFileSync('src/features/city/Avatar.tsx','utf8');assert(source.includes('feet.current[index] = value; }} position={[0, -0.37, 0]}>' ));assert(source.includes('<OriginalFootwear side={side===-1?-1:1} />'));assert(source.includes('foot.quaternion.copy(vectors.lowerQ).invert().multiply(vectors.footQ)'));
});
