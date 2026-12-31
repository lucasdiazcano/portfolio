// Actual original CC0 low-poly scan archetypes. Source identities/geometry/texture hashes:
// public/pipboy/mojave-materials/scans-manifest.json.
import * as THREE from 'three';
import {SCANS} from './mojaveScansData';
import {roadCenter,sampleTerrainSurface} from './mojaveGeometry';
function decode(s:string){return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
function geometry(k:keyof typeof SCANS){
 const q=SCANS[k],g=new THREE.BufferGeometry(),p=new Float32Array(decode(q.position).buffer),n=new Float32Array(decode(q.normal).buffer),uv=new Float32Array(decode(q.uv).buffer),mask=new Float32Array(decode(q.mask).buffer),index=new Uint16Array(decode(q.index).buffer);
 g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(n,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setAttribute('aMaterial',new THREE.BufferAttribute(mask,1));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(p.length).fill(1),3));g.setIndex(new THREE.BufferAttribute(index,1));g.computeBoundingBox();g.computeBoundingSphere();return g;
}
const SHRUBS=[[-4.65,-6.9,.78,.4],[4.85,-7.7,.83,2.0],[-5.9,-12.4,.69,4.1],[5.8,-14.1,.66,1.1],[-6.4,-19.8,.79,5.],[7.2,-23.6,.84,2.9]] as const;
const ROCKS=[[-4.1,-8.7,.73,.3],[4.3,-9.1,1.04,2.1],[-6.7,-12.1,.62,3.8],[6.6,-15.7,.81,5.1],[-4.4,-17.7,.49,1.2],[8.2,-22.2,1.12,4.6],[-9.4,-27.3,.92,2.9]] as const;
function matrices(spec:readonly (readonly [number,number,number,number])[],rock:boolean){
 return spec.map(([dx,z,s,yaw])=>{
  const x=roadCenter(z)+dx;
  // The normalized scan base is at y0. Embed in the lowest sampled ground corner
  // within its small footprint, so no arbitrary hovering on the fan slope.
  let base=sampleTerrainSurface(x,z);
  for(const ax of [-.30,.30])for(const az of [-.30,.30])base=Math.min(base,sampleTerrainSurface(x+ax*s,z+az*s));
  const y=base-(rock?.025:.012);
  return new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw),new THREE.Vector3(s,s,s));
 });
}
export function makeMojaveScans(){return {shrub:{geometry:geometry('shrub'),matrices:matrices(SHRUBS,false)},rock:{geometry:geometry('rock'),matrices:matrices(ROCKS,true)}};}
export type MojaveScans=ReturnType<typeof makeMojaveScans>;
export function scanCasterGeometries(scans:MojaveScans){
 return {shrub:scans.shrub.matrices.map(m=>{const g=scans.shrub.geometry.clone().applyMatrix4(m);g.userData.shadowAlpha=true;return g;}),rock:scans.rock.matrices.map(m=>scans.rock.geometry.clone().applyMatrix4(m))};
}
