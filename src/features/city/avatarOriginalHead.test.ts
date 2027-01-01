import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as THREE from 'three';
import {makeOriginalAvatarHead} from './avatarOriginalHead';
test('original static head is deterministic, finite, indexed and bounded to the existing neck',()=>{
 const a=makeOriginalAvatarHead(),b=makeOriginalAvatarHead();
 assert.equal(a.index!.count/3,644);assert(a.attributes.position.count<650);
 for(const key of ['position','normal','color'])assert.deepEqual(a.attributes[key].array,b.attributes[key].array);
 assert.deepEqual(a.index!.array,b.index!.array);const min=a.boundingBox!.min,max=a.boundingBox!.max;
 assert(min.x>=-.181&&max.x<=.181&&min.y>=1.549&&max.y<=1.967&&min.z>=-.165001&&max.z<=.196);
 assert(max.y-min.y>.40&&max.y-min.y<.43);
 for(let i=0;i<a.index!.count;i+=3){
  const [v,w,x]=[0,1,2].map(k=>a.index!.getX(i+k));
  const A=new THREE.Vector3().fromBufferAttribute(a.attributes.position,v),B=new THREE.Vector3().fromBufferAttribute(a.attributes.position,w).sub(A),C=new THREE.Vector3().fromBufferAttribute(a.attributes.position,x).sub(A),face=B.cross(C);assert(face.length()>1e-10);face.normalize();
  const normal=new THREE.Vector3().fromBufferAttribute(a.attributes.normal,v);assert(Math.abs(normal.length()-1)<1e-5);assert(face.dot(normal)>0);
 }
 for(const v of a.attributes.color.array)assert(Number.isFinite(v)&&v>=0&&v<=1);
 a.dispose();b.dispose();
});
test('actual front, side and rear rays hit distinct opaque anatomical surfaces, no rear photo slab',()=>{
 const g=makeOriginalAvatarHead(),material=new THREE.MeshBasicMaterial(),mesh=new THREE.Mesh(g,material),r=new THREE.Raycaster();
 function hit(x:number,y:number,z:number,dx:number,dz:number){r.set(new THREE.Vector3(x,y,z),new THREE.Vector3(dx,0,dz));const h=r.intersectObject(mesh)[0];assert(h?.face);return {point:h.point,red:g.attributes.color.getX(h.face.a)};}
 for(const x of [-.078,.078]){const h=hit(x,1.786,1,0,-1);assert(h.red<.03&&h.point.z>.13);}
 const nose=hit(0,1.725,1,0,-1);assert(nose.point.z>.175&&nose.red>.35);
 const rear=hit(0,1.82,-1,0,1);assert(rear.point.z<-.14&&rear.red<.10);
 // Every sampled upper-scalp ray hits dark hair, not an intersecting
 // skin slit due to missing intermediate cranial rings.
 for(let j=0;j<32;j++)for(const y of [1.84,1.86,1.88,1.90,1.92,1.94,1.95]){
  const angle=j*Math.PI/16,x=Math.sin(angle),z=Math.cos(angle);
  const scalp=hit(x,y,z,-x,-z);assert(scalp.red<.10,`exposed skin scalp at ${angle}, ${y}`);
 }
 const ear=hit(1,1.725,0,-1,0);assert(ear.point.x>.17&&ear.red>.30);
 const mouth=hit(0,1.64,1,0,-1);assert(mouth.point.z>.153&&mouth.red<.30);
 material.dispose();g.dispose();
});
test('genuine local identity portrait remains byte-exact, native aspect in standalone badge',()=>{
 const portrait=readFileSync('public/city/textures/face-mask.webp');
 assert.equal(createHash('sha256').update(portrait).digest('hex'),'e7205306f717036cbfe73aec93ccfde0d756d96385f7cc72497990ad974b2b89');
 const source=readFileSync('src/features/city/Avatar.tsx','utf8');assert(source.includes('new THREE.TextureLoader().loadAsync(FACE_TEXTURE)'));assert(source.includes('new OptionalAvatarResource<THREE.Texture>()'));assert(source.includes('.105*557/384'));assert(source.includes('<PortraitBadge />'));assert(!source.includes('<FaceMask'));
 const a=source.indexOf('  useFrame((_, elapsed)'),b=source.indexOf('  return <group ref={root}>',a);
 const licensedBranch=`    if(humanRef.current){
      humanRef.current.pose(state,anchors.current,baseHeight,weight,run,stride,clock.current);
      return;
    }
`;
 const frame=source.slice(a,b);
 assert.equal(frame.split(licensedBranch).length,2,'one measured human branch only');
 assert.equal(createHash('sha256').update(frame.replace(licensedBranch,'')).digest('hex'),'0c64830957f1247bf81a375c257d1f7122fd3902d1106df92bee8d4371055b1e','existing legacy per-frame gait/rig fallback is byte-exact after excluding the explicit human branch');

});

test('each closed sunglasses housing/arm/bridge has exact opposing welded edges and outward volume',()=>{
 const g=makeOriginalAvatarHead(),p=g.attributes.position,c=g.attributes.color,ink=new THREE.Color('#151a1b'),triangles:THREE.Vector3[][]=[];
 const key=(v:THREE.Vector3)=>v.toArray().map(x=>Object.is(x,-0)?0:x).join(',');
 for(let i=0;i<g.index!.count;i+=3){
  const ids=[0,1,2].map(j=>g.index!.getX(i+j));if(Math.abs(c.getX(ids[0])-ink.r)>1e-7||Math.abs(c.getY(ids[0])-ink.g)>1e-7||Math.abs(c.getZ(ids[0])-ink.b)>1e-7)continue;
  triangles.push(ids.map(j=>new THREE.Vector3().fromBufferAttribute(p,j)));
 }
 const edges=new Map<string,{tri:number;sign:number}[]>();
 for(const [i,t] of triangles.entries())for(let j=0;j<3;j++){
  const a=key(t[j]),b=key(t[(j+1)%3]),k=a<b?a+'|'+b:b+'|'+a;
  const e=edges.get(k)??[];e.push({tri:i,sign:a<b?1:-1});edges.set(k,e);
 }
 const adjacency=triangles.map(()=>[] as number[]);
 for(const e of edges.values()){assert.equal(e.length,2,'closed exact-position welded edge');assert.equal(e[0].sign+e[1].sign,0,'opposite orientation');adjacency[e[0].tri].push(e[1].tri);adjacency[e[1].tri].push(e[0].tri);}
 const seen=new Set<number>();let components=0,frames=0;
 for(let i=0;i<triangles.length;i++){if(seen.has(i))continue;components++;const stack=[i],part:number[]=[];while(stack.length){const j=stack.pop()!;if(seen.has(j))continue;seen.add(j);part.push(j);stack.push(...adjacency[j]);}
  let volume=0;const center=new THREE.Vector3();for(const j of part)for(const p of triangles[j])center.add(p);center.divideScalar(part.length*3);
  for(const j of part){const [a,b,c]=triangles[j],normal=b.clone().sub(a).cross(c.clone().sub(a));volume+=a.clone().sub(center).dot(normal)/6;assert(normal.dot(a.clone().add(b).add(c).divideScalar(3).sub(center))>0,'outward housing face');}
  assert(volume>0);if(part.length===28)frames++;
 }
 assert.equal(components,5);assert.equal(frames,2);g.dispose();
});
