import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CITY_PLANTERS,SOIL_LEVEL,makeTroughGeometry} from './planterTroughGeometry';
test('deterministic single batch preserves exact planter footprints and correct winding',()=>{
 const m=makeTroughGeometry();assert.deepEqual(m,makeTroughGeometry());assert.equal(m.indices.length/3,232);
 assert.deepEqual(CITY_PLANTERS,[[-7,7],[7,-2]]);
 for(let i=0;i<m.positions.length;i+=3){const x=m.positions[i],y=m.positions[i+1],z=m.positions[i+2];assert(CITY_PLANTERS.some(([cx,cz])=>Math.abs(x-cx)<=.900001&&Math.abs(z-cz)<=2.000001));assert(y>=0&&y<=.800001);}
 for(let i=0;i<m.indices.length;i+=3){const [a,b,c]=m.indices.slice(i,i+3),p=new THREE.Vector3().fromArray(m.positions,a*3),q=new THREE.Vector3().fromArray(m.positions,b*3).sub(p),r=new THREE.Vector3().fromArray(m.positions,c*3).sub(p),n=new THREE.Vector3().fromArray(m.normals,a*3);assert(q.cross(r).dot(n)>0);assert(Math.abs(n.length()-1)<1e-6);}
});
test('actual rays find inset soil and rim, original solid outer dimensions',()=>{
 const m=makeTroughGeometry(),g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.BufferAttribute(m.positions,3));g.setIndex(new THREE.BufferAttribute(m.indices,1));
 const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),mesh=new THREE.Mesh(g,material),ray=new THREE.Raycaster();
 for(const [x,z] of CITY_PLANTERS){
  for(const dx of [-.6,-.3,.3,.6])for(const dz of [-1.7,-.7,.7,1.7]){
   ray.set(new THREE.Vector3(x+dx,3,z+dz),new THREE.Vector3(0,-1,0));const y=ray.intersectObject(mesh)[0].point.y;assert(Math.abs(y-SOIL_LEVEL)<=.018001);
  }
  ray.set(new THREE.Vector3(x+.83,3,z+.3),new THREE.Vector3(0,-1,0));assert(Math.abs(ray.intersectObject(mesh)[0].point.y-.8)<1e-6);
  ray.set(new THREE.Vector3(x+2,.4,z),new THREE.Vector3(-1,0,0));assert(Math.abs(ray.intersectObject(mesh)[0].point.x-(x+.9))<1e-6);
 }
 g.dispose();material.dispose();
});
