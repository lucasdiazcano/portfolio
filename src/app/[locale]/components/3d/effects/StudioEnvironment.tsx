'use client';

import { Environment } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useLayoutEffect, useState, type ReactNode } from 'react';

/** Drei's one-shot portal target is rendered into GPU-only cube faces. Restore
 * that target after genuine context restoration, not on every frame. Children
 * are provided by the existing parent, preserving its normal effect dependencies. */
export default function StudioEnvironment({ intensity, children }: {intensity:number;children:ReactNode}) {
  const gl=useThree(s=>s.gl),scene=useThree(s=>s.scene),invalidate=useThree(s=>s.invalidate);
  const canvas=gl.domElement;
  const [enabled]=useState(()=>typeof window==='undefined'||new URLSearchParams(window.location.search).get('studioEnvironment')!=='original');
  const [generation,setGeneration]=useState(0);
  useLayoutEffect(()=>{
    if(!enabled)return;
    // Three registers its context listener during renderer creation. The
    // restored event can now allocate new GPU resources; no work while lost.
    const restored=()=>{if(!gl.getContext().isContextLost())setGeneration(n=>n+1);};
    canvas.addEventListener('webglcontextrestored',restored);
    return()=>canvas.removeEventListener('webglcontextrestored',restored);
  },[canvas,gl,enabled]);
  useLayoutEffect(()=>{
    canvas.setAttribute('data-studio-environment-generation',String(generation));
    if(scene.environment)canvas.setAttribute('data-studio-environment-texture',scene.environment.uuid);
    // Child layout effects recapture the existing target first; wake
    // demand-mode's actual root after this local commit.
    if(generation>0)invalidate();
    return()=>{canvas.removeAttribute('data-studio-environment-generation');canvas.removeAttribute('data-studio-environment-texture');};
  },[canvas,scene,generation,invalidate]);
  // EnvironmentPortal's installed one-shot layout effect depends on children
  // identity. A real generation prop on a stable non-keyed child requests
  // another capture while preserving every Three child and the cube texture.
  // React Compiler can correctly memoize ordinary unchanged children, but
  // must include this semantic prop when constructing the child element.
  return <Environment frames={1} resolution={128} background={false} environmentIntensity={intensity}>
    <StudioCaptureChildren generation={generation}>{children}</StudioCaptureChildren>
  </Environment>;
}

function StudioCaptureChildren({generation,children}:{generation:number;children:ReactNode}){
  if(!Number.isSafeInteger(generation)||generation<0)throw Error('Invalid studio capture generation');
  return <>{children}</>;
}
