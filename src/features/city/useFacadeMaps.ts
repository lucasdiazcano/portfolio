'use client';
import {useEffect,useRef,useState} from 'react';
import * as THREE from 'three';
import {FACADE_MAP_ROOT,configureFacadeTexture,type FacadeMaps} from './facadeSurface';
type MapKey=keyof FacadeMaps;
/** Load on first perspective visit, high detail only by explicit quality.
 * Keep ready assets across view toggles to avoid network churn. A failed map
 * leaves the original standard material or its low-quality fallback usable. */
export function useFacadeMaps(active:boolean,quality:'low'|'high'){
 const [maps,setMaps]=useState<FacadeMaps>({});
 const resource=useRef<{generation:number;slots:Partial<Record<MapKey,THREE.Texture>>}>({generation:0,slots:{}});
 useEffect(()=>{
  const owner=resource.current;owner.generation++;
  return ()=>{owner.generation++;for(const t of Object.values(owner.slots))t?.dispose();owner.slots={};};
 },[]);
 useEffect(()=>{
  if(!active)return;
  const owner=resource.current,generation=owner.generation,loader=new THREE.TextureLoader(),keys:MapKey[]=quality==='high'?['albedo','normal']:['albedo'];
  for(const kind of keys){
   if(owner.slots[kind])continue;
   const texture=loader.load(FACADE_MAP_ROOT+kind+'.webp',t=>{
    if(owner.generation!==generation){return;}
    configureFacadeTexture(t,kind);
    setMaps(old=>({...old,[kind]:t}));
   },undefined,()=>{
    if(owner.generation===generation){owner.slots[kind]?.dispose();delete owner.slots[kind];}
   });
   owner.slots[kind]=texture;
  }
 },[active,quality]);
 useEffect(()=>{const albedo=resource.current.slots.albedo;if(!maps.albedo||!albedo)return;const a=quality==='high'?4:1;if(albedo.anisotropy!==a){albedo.anisotropy=a;albedo.needsUpdate=true;}},[maps.albedo,quality]);
 return maps;
}
