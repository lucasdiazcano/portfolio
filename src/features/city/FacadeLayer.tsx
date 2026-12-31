'use client';
import {useMemo} from 'react';
import { type FacadeMesh } from './facadeGeometry';
import {FACADE_ROUGHNESS_MEAN,facadeSurfaceTint,metricFacadeUV,type FacadeMaps} from './facadeSurface';
/** Declarative R3F ownership: each camera-specific geometry is disposed on replacement. */
function FacadeBuffers({data,surface}:{data:FacadeMesh;surface?:ReturnType<typeof metricFacadeUV>}){
 return <bufferGeometry>
  <bufferAttribute attach="attributes-position" args={[data.positions,3]}/>
  <bufferAttribute attach="attributes-normal" args={[data.normals,3]}/>
  {(surface?.colors||data.colors)&&<bufferAttribute attach="attributes-color" args={[(surface?.colors||data.colors)!,3]}/>}
  {surface&&<bufferAttribute attach="attributes-uv" args={[surface.uv,2]}/>}
  <bufferAttribute attach="index" args={[data.indices,1]}/>
 </bufferGeometry>;
}
export function FacadeWall({data,color,building,maps,quality,perspective}:{data:FacadeMesh;color:string;building:number;maps:FacadeMaps;quality:'low'|'high';perspective:boolean}){
 const surface=useMemo(()=>perspective?metricFacadeUV(data,building):undefined,[data,building,perspective]);
 const active=Boolean(perspective&&maps.albedo),high=active&&quality==='high';
 const tint=useMemo(()=>facadeSurfaceTint(color,active),[color,active]);
 return <mesh castShadow receiveShadow><FacadeBuffers data={data} surface={surface}/><meshStandardMaterial key={`${active}:${Boolean(high&&maps.normal)}`} color={tint} vertexColors={active} map={active?maps.albedo:null} normalMap={high?maps.normal:null} normalScale={[.7,.7]} roughness={active?FACADE_ROUGHNESS_MEAN:.86} metalness={0}/></mesh>;
}
export function FacadeWindows({frames,panes}:{frames:FacadeMesh;panes:FacadeMesh}){
 return <>
  <mesh receiveShadow><FacadeBuffers data={frames}/><meshStandardMaterial vertexColors roughness={.64} metalness={.12}/></mesh>
  <mesh receiveShadow><FacadeBuffers data={panes}/><meshStandardMaterial vertexColors roughness={.29} metalness={0}/></mesh>
 </>;
}
