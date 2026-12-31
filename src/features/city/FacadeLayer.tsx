'use client';
import { type FacadeMesh } from './facadeGeometry';
/** Declarative R3F ownership: each camera-specific geometry is disposed on replacement. */
function FacadeBuffers({data}:{data:FacadeMesh}){
 return <bufferGeometry>
  <bufferAttribute attach="attributes-position" args={[data.positions,3]}/>
  <bufferAttribute attach="attributes-normal" args={[data.normals,3]}/>
  {data.colors&&<bufferAttribute attach="attributes-color" args={[data.colors,3]}/>}
  <bufferAttribute attach="index" args={[data.indices,1]}/>
 </bufferGeometry>;
}
export function FacadeWall({data,color}:{data:FacadeMesh;color:string}){
 return <mesh castShadow receiveShadow><FacadeBuffers data={data}/><meshStandardMaterial color={color} roughness={.86} metalness={0}/></mesh>;
}
export function FacadeWindows({frames,panes}:{frames:FacadeMesh;panes:FacadeMesh}){
 return <>
  <mesh receiveShadow><FacadeBuffers data={frames}/><meshStandardMaterial vertexColors roughness={.64} metalness={.12}/></mesh>
  <mesh receiveShadow><FacadeBuffers data={panes}/><meshStandardMaterial vertexColors roughness={.29} metalness={0}/></mesh>
 </>;
}
