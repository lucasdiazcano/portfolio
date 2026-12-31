import * as THREE from 'three';
import type { FacadeMesh } from './facadeGeometry';

/** The photographed wall spans two metres. Axis-oriented right-handed UV charts
 * avoid mirrored tangent normals; no geometry positions, winding or indices change. */
export const FACADE_TILE_M=2;
export const FACADE_MAP_MEAN=.64922895826131;
export const FACADE_ROUGHNESS_MEAN=.9188259199553845;
export const FACADE_MAP_ROOT='/city/textures/plaster/';
export type FacadeMaps={albedo?:THREE.Texture;normal?:THREE.Texture};
export function metricFacadeUV(data:FacadeMesh,building:number){
 const uv=new Float32Array(data.positions.length/3*2),colors=new Float32Array(data.positions.length);
 const phaseU=((building*431+173)%997)/997,phaseV=((building*719+97)%991)/991;
 for(let i=0;i<data.positions.length;i+=3){
  const x=data.positions[i],y=data.positions[i+1],z=data.positions[i+2],nx=data.normals[i],ny=data.normals[i+1],nz=data.normals[i+2];
  const [u,v]=nx>.5?[-z,y]:nx<-.5?[z,y]:nz>.5?[x,y]:nz<-.5?[-x,y]:ny>.5?[x,-z]:[x,z];
  uv[i/3*2]=u/FACADE_TILE_M+phaseU;uv[i/3*2+1]=v/FACADE_TILE_M+phaseV;
  // A modest broad base darkening models dust/capillary exposure. Values
  // interpolate on existing walls, not an invented sharp material stripe.
  const base=1-Math.min(1,Math.max(0,y/3.35));
  colors[i]=1-.17*base;colors[i+1]=1-.20*base;colors[i+2]=1-.23*base;
 }
 return {uv,colors};
}
export function configureFacadeTexture(t:THREE.Texture,kind:keyof FacadeMaps){
 t.wrapS=t.wrapT=THREE.RepeatWrapping;
 t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;
 t.anisotropy=kind==='albedo'?1:4;t.colorSpace=kind==='albedo'?THREE.SRGBColorSpace:THREE.NoColorSpace;t.needsUpdate=true;
 return t;
}
export function facadeSurfaceTint(color:string,active:boolean){
 const t=new THREE.Color(color);if(active)t.multiplyScalar(1/FACADE_MAP_MEAN);
 return t;
}
