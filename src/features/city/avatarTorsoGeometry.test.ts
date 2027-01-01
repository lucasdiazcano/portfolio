import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {makeAvatarTorso} from './avatarTorsoGeometry';

// Exact indexed component ranges are independently checked against their closed
// welded topology below; they also isolate mesh contact/ray witnesses.
const parts={jacket:[0,196],placket:[196,44],collar:[240,48],badge:[288,12],pack:[300,120],pocket:[420,64],closure:[484,20],pull:[504,12],label:[516,12],left:[528,76],right:[604,76],handle:[680,28]} as const;
type Part=keyof typeof parts;
const key=(p:THREE.Vector3)=>p.toArray().map(v=>Object.is(v,-0)?0:v).join(',');
function vertices(g:THREE.BufferGeometry,part:Part){
 const [first,count]=parts[part],unique=new Map<string,THREE.Vector3>();
 for(let j=first*3;j<(first+count)*3;j++){
  const v=new THREE.Vector3().fromBufferAttribute(g.attributes.position,g.index!.getX(j));unique.set(key(v),v);
 }
 return [...unique.values()];
}
function component(g:THREE.BufferGeometry,part:Part,material:THREE.Material){
 const [first,count]=parts[part],piece=g.clone();piece.setDrawRange(first*3,count*3);return new THREE.Mesh(piece,material);
}
function inside(ray:THREE.Raycaster,point:THREE.Vector3,mesh:THREE.Mesh){
 ray.set(point,new THREE.Vector3(.3,.19,1).normalize());
 const d=ray.intersectObject(mesh,false).map(v=>v.distance).filter(v=>v>1e-7).sort((a,b)=>a-b);
 return d.filter((v,i)=>i===0||v-d[i-1]>1e-7).length%2===1;
}

test('one deterministic static indexed torso stays within measured old rig dimensions and triangle budget',()=>{
 const a=makeAvatarTorso(),b=makeAvatarTorso(),old=new THREE.CapsuleGeometry(.22,.29,4,10);
 assert.equal(a.index!.count/3,708);assert.equal(old.index!.count/3+7*12,264);assert(a.index!.count/3-(old.index!.count/3+7*12)<=450);
 assert.equal(a.groups.length,0);assert(a.attributes.position.count<1100);
 for(const attr of ['position','normal','color']){assert.deepEqual(a.attributes[attr].array,b.attributes[attr].array);for(const v of a.attributes[attr].array)assert(Number.isFinite(v));}
 assert.deepEqual(a.index!.array,b.index!.array);
 const min=a.boundingBox!.min,max=a.boundingBox!.max;
 assert(min.x>=-.297&&max.x<=.297&&min.y>=.83&&max.y<=1.53&&min.z>=-.39&&max.z<.19);
 for(const c of a.attributes.color.array)assert(c>=0&&c<=1);
 for(const part of Object.keys(parts) as Part[]){
  const [first,count]=parts[part],edges=new Map<string,number[]>(),center=new THREE.Vector3();let volume=0;
  for(const p of vertices(a,part))center.add(p);center.divideScalar(vertices(a,part).length);
  for(let i=first*3;i<(first+count)*3;i+=3){
   const ids=[0,1,2].map(j=>a.index!.getX(i+j)),v=ids.map(j=>new THREE.Vector3().fromBufferAttribute(a.attributes.position,j));
   const face=v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0]));assert(face.length()>1e-10,part);
   volume+=v[0].clone().sub(center).dot(face)/6;face.normalize();
   for(const id of ids){const normal=new THREE.Vector3().fromBufferAttribute(a.attributes.normal,id);assert(Math.abs(normal.length()-1)<1e-5);assert(face.dot(normal)>0,part);}
   for(let j=0;j<3;j++){const p=key(v[j]),q=key(v[(j+1)%3]),id=p<q?p+'|'+q:q+'|'+p,e=edges.get(id)??[];e.push(p<q?1:-1);edges.set(id,e);}
  }
  for(const edge of edges.values()){assert.equal(edge.length,2,part);assert.equal(edge[0]+edge[1],0,part);}
  assert(volume>0,part);
 }
 a.dispose();b.dispose();old.dispose();
});

test('actual triangle rays verify both padded shoulder strips stay visible against the faceted garment',()=>{
 const g=makeAvatarTorso(),m=new THREE.MeshBasicMaterial(),jacket=component(g,'jacket',m),ray=new THREE.Raycaster();let crown=0,front=0;
 function gap(strip:THREE.Mesh,origin:THREE.Vector3,direction:THREE.Vector3,min:number,max:number){
  ray.set(origin,direction);const a=ray.intersectObject(jacket,false)[0],b=ray.intersectObject(strip,false)[0];assert(a&&b,'both actual meshes intersect ray');const d=a.distance-b.distance;assert(d>=min&&d<=max,`surface gap ${d}`);
 }
 for(const side of [-1,1]){
  const strip=component(g,side<0?'left':'right',m);
  // Backmost region leaves the garment to bridge to the pack; tested below as
  // an actual overlapping anchored volume rather than falsely requiring skin contact.
  for(let j=0;j<=85;j++)for(const dx of [-.018,0,.018]){
   const angle=j*Math.PI/90,dy=Math.sin(angle),dz=Math.cos(angle);
   gap(strip,new THREE.Vector3(side*.145+dx,1.39+dy,dz),new THREE.Vector3(0,-dy,-dz),.0005,.013);crown++;
  }
  for(let k=0;k<=88;k++)for(const dx of [-.017,0,.017]){
   const y=.93+k*.005,x=side*(y<1.22?.135+.020*Math.min(1,(y-.925)/(1.22-.925)):y<1.31?.155:.155-.010*(y-1.31)/.08)+dx;
   gap(strip,new THREE.Vector3(x,y,1),new THREE.Vector3(0,0,-1),0,.016);front++;
  }
  strip.geometry.dispose();
 }
 const placket=component(g,'placket',m);
 for(let k=0;k<=118;k++)for(const x of [-.010,0,.010])gap(placket,new THREE.Vector3(x,.89+k*.005,1),new THREE.Vector3(0,0,-1),.002,.0041);
 assert.equal(crown,516);assert.equal(front,534);placket.geometry.dispose();jacket.geometry.dispose();g.dispose();m.dispose();
});

test('closures, labels, straps and backing attach to actual geometry; badge remains unobscured',()=>{
 const g=makeAvatarTorso(),double=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),ray=new THREE.Raycaster();
 for(const [a,b] of [['placket','jacket'],['collar','jacket'],['badge','jacket'],['label','pack'],['pocket','pack'],['closure','pocket'],['pull','pocket'],['left','jacket'],['left','pack'],['right','jacket'],['right','pack'],['handle','pack']] as const){
  const mesh=component(g,b,double);assert(vertices(g,a).some(v=>inside(ray,v,mesh)),`${a} embeds into ${b}`);mesh.geometry.dispose();
 }
 // A long thin pull can cross the zipper mid-face even if neither box's
 // corners are enclosed. Verify the actual shared interval through both.
 const closure=component(g,'closure',double),pull=component(g,'pull',double);
 ray.set(new THREE.Vector3(.089,1.186,-1),new THREE.Vector3(0,0,1));
 const a=ray.intersectObject(closure,false),b=ray.intersectObject(pull,false);assert.equal(a.length,2);assert.equal(b.length,2);
 assert(Math.min(a[1].distance,b[1].distance)-Math.max(a[0].distance,b[0].distance)>.002);
 closure.geometry.dispose();pull.geometry.dispose();double.dispose();
 const m=new THREE.MeshBasicMaterial(),full=new THREE.Mesh(g,m);
 for(let i=0;i<5;i++)for(let j=0;j<5;j++){
  const x=.17+.105*(i/4-.5)*.96,y=1.29+.105*557/384*(j/4-.5)*.96;
  ray.set(new THREE.Vector3(x,y,1),new THREE.Vector3(0,0,-1));const hit=ray.intersectObject(full,false)[0];assert(hit);assert(Math.abs(hit.point.z-.1875)<1e-6);
 }
 // The genuine photo plane stays at z=.19 with its entire sampled backing clear.
 g.dispose();m.dispose();
});

test('pack and straps are inside the moving arm clearance envelope over conservative rig extremes',()=>{
 const g=makeAvatarTorso();let accessoryHalfWidth=0;
 for(const part of ['pack','pocket','closure','pull','label','left','right','handle'] as const)for(const p of vertices(g,part))accessoryHalfWidth=Math.max(accessoryHalfWidth,Math.abs(p.x));
 const geometries=[new THREE.CapsuleGeometry(.105,.15,3,8),new THREE.CapsuleGeometry(.085,.15,3,8),new THREE.CapsuleGeometry(.073,.04,3,8)];
 let minimum=Infinity;
 for(const side of [-1,1])for(let i=0;i<=16;i++)for(let j=0;j<=8;j++){
  // swing = atan2(..) * .75, so ±1.18 covers the entire ±pi/2
  // half-angle envelope. Elbow range conservatively includes running flex.
  const pitch=-1.18+2.36*i/16,elbow=-1.35+1.17*j/8;
  const root=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch,0,side*.08));root.setPosition(side*.34,1.39,0);
  const lower=root.clone().multiply(new THREE.Matrix4().makeTranslation(0,-.29,0)).multiply(new THREE.Matrix4().makeRotationX(elbow));
  const matrices=[root.clone().multiply(new THREE.Matrix4().makeTranslation(0,-.14,0)),lower.clone().multiply(new THREE.Matrix4().makeTranslation(0,-.12,0)),lower.clone().multiply(new THREE.Matrix4().makeTranslation(0,-.28,0))];
  for(let k=0;k<geometries.length;k++)for(let n=0;n<geometries[k].attributes.position.count;n++){
   const point=new THREE.Vector3().fromBufferAttribute(geometries[k].attributes.position,n).applyMatrix4(matrices[k]);minimum=Math.min(minimum,side*point.x);
  }
 }
 assert(minimum-accessoryHalfWidth>.012,`arm/accessory clearance ${minimum-accessoryHalfWidth}`);
 for(const mesh of geometries)mesh.dispose();g.dispose();
});
