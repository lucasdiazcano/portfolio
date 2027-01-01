'use client';
import {useCallback,useLayoutEffect,useState,type ReactNode,type RefObject} from 'react';
import {createPortal,useFrame,useThree,type ComputeFunction} from '@react-three/fiber';
import {useFBO} from '@react-three/drei';
import {Scene,type Mesh,type WebGLRenderTarget} from 'three';
import {renderCrtPass} from './crtRenderPass';
import {CrtInvalidation} from './crtInvalidation';
import {CrtInvalidationContext} from './crtInvalidationContext';
import {usePipBoyStore} from '../store';

interface CrtRenderTextureProps{
  width:number;height:number;anisotropy:number;attach:string;
  screenRef:RefObject<Mesh|null>;children:ReactNode;cached:boolean;
}
/** Stable offscreen reference with optional content revision reuse.
 * Explicit real screen mesh avoids dependency on private R3F texture-parent internals.
 * Stable portal and same FBO settings as current Drei RenderTexture. */
export default function CrtRenderTexture({width,height,anisotropy,attach,screenRef,children,cached}:CrtRenderTextureProps){
 const dpr=useThree(s=>s.viewport.dpr),canvas=useThree(s=>s.gl.domElement),invalidate=useThree(s=>s.invalidate);
 const target=useFBO(width*dpr,height*dpr,{samples:8,stencilBuffer:false,depthBuffer:true,generateMipmaps:false});
 const [scene]=useState(()=>new Scene());
 const [revisions]=useState(()=>new CrtInvalidation(invalidate));
 // useFBO owns allocation/resize. A new size or restored context invalidates
 // cached pixels; the actual portal commit below may mark additional work.
 useLayoutEffect(()=>{revisions.mark()},[revisions,target,width,height,dpr]);
 useLayoutEffect(()=>{
   canvas.addEventListener('webglcontextrestored',revisions.mark);
   const unsubscribe=usePipBoyStore.subscribe((next,previous)=>{
     if(next.projects!==previous.projects||next.skills!==previous.skills||
        next.currentTab!==previous.currentTab||next.selectedItemIndex!==previous.selectedItemIndex||
        next.isViewingDetail!==previous.isViewingDetail) revisions.mark();
   });
   return()=>{unsubscribe();canvas.removeEventListener('webglcontextrestored',revisions.mark)};
 },[canvas,revisions]);
 const compute=useCallback<ComputeFunction>((event,state,previous)=>{
   const screen=screenRef.current;if(!screen||!previous)return;
   if(!previous.raycaster.camera)previous.events.compute?.(event,previous,previous.previousRoot?.getState());
   if(!previous.raycaster.camera)return;
   const hit=previous.raycaster.intersectObject(screen,false)[0];
   if(!hit?.uv)return;
   state.pointer.set(hit.uv.x*2-1,hit.uv.y*2-1);
   state.raycaster.setFromCamera(state.pointer,state.camera);
 },[screenRef]);
 useLayoutEffect(()=>{canvas.setAttribute('data-crt-pass',cached?'cached':'continuous');revisions.mark();return()=>{canvas.removeAttribute('data-crt-pass')}},[canvas,cached,revisions]);
 return <>
   {createPortal(<ContinuousPass target={target} revisions={revisions} cached={cached}><CrtInvalidationContext.Provider value={revisions}>{children}<group onPointerOver={()=>null}/></CrtInvalidationContext.Provider></ContinuousPass>,scene,{events:{compute,priority:0}})}
   <primitive object={target.texture} attach={attach} anisotropy={anisotropy}/>
 </>;
}
function ContinuousPass({target,children,revisions,cached}:{target:WebGLRenderTarget;children:ReactNode;revisions:CrtInvalidation;cached:boolean}){
 // Portal state's camera and scene, not the main physical scene.
 useFrame(({gl,scene,camera})=>{
   const revision=revisions.snapshot(!cached);
   if(revision!==null&&renderCrtPass(gl,scene,camera,target))revisions.didPaint(revision);
 },0);
 return <>{children}</>;
}
