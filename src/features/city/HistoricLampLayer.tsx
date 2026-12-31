'use client';
import {useEffect,useLayoutEffect,useMemo,useRef} from 'react';
import * as THREE from 'three';
import {buildHistoricLamp,type LampMesh} from './historicLampGeometry';
import {STREET_LAMPS} from './world';
function geometry(data:LampMesh){
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.BufferAttribute(data.positions,3));
 g.setAttribute('normal',new THREE.BufferAttribute(data.normals,3));
 g.setIndex(new THREE.BufferAttribute(data.indices,1));g.computeBoundingSphere();return g;
}
/** Two instanced batches, no per-frame transforms, no light sources, no alpha-test glass. */
export default function HistoricLampLayer(){
 const metal=useRef<THREE.InstancedMesh>(null),glass=useRef<THREE.InstancedMesh>(null);
 const assets=useMemo(()=>{
  const mesh=buildHistoricLamp();
  return {metal:geometry(mesh.metal),glass:geometry(mesh.glass),
   enamel:new THREE.MeshStandardMaterial({color:'#26332e',roughness:.55,metalness:0}),
   opal:new THREE.MeshStandardMaterial({color:'#e1dac4',roughness:.48,metalness:0})};
 },[]);
 useLayoutEffect(()=>{
  const m=new THREE.Matrix4();
  STREET_LAMPS.forEach(([x,z],i)=>{m.makeTranslation(x,0,z);metal.current?.setMatrixAt(i,m);glass.current?.setMatrixAt(i,m);});
  for(const ref of [metal,glass])if(ref.current){ref.current.instanceMatrix.needsUpdate=true;ref.current.computeBoundingSphere();}
 },[]);
 useEffect(()=>()=>{for(const item of Object.values(assets))item.dispose();},[assets]);
 return <>
  <instancedMesh ref={metal} args={[assets.metal,assets.enamel,STREET_LAMPS.length]} castShadow receiveShadow/>
  <instancedMesh ref={glass} args={[assets.glass,assets.opal,STREET_LAMPS.length]} castShadow receiveShadow/>
 </>;
}
