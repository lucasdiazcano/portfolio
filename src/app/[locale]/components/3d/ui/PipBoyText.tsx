'use client';

import { Text as DreiText } from '@react-three/drei';
import {useCallback,useLayoutEffect,useRef,type ComponentProps} from 'react';
import {useCrtInvalidation} from '../render/crtInvalidationContext';

type SyncSource={addEventListener:(type:string,listener:()=>void)=>void;removeEventListener:(type:string,listener:()=>void)=>void};

/** A local redistributable font covers the route's EN/ES text and terminal symbols.
 * Explicitly supplying it avoids Troika's network-only default font resolver.
 */
export default function PipBoyText(props: ComponentProps<typeof DreiText>) {
  const revisions=useCrtInvalidation(),source=useRef<SyncSource|null>(null);
  const {ref:callerRef,onSync:callerSync,...textProps}=props;
  const sync=useCallback(()=>{revisions?.mark()},[revisions]);
  const attach=useCallback((mesh:SyncSource|null)=>{
    // Troika dispatches synccomplete even when its onBeforeRender initiated
    // the worker independently of Drei's layout-effect sync callback.
    source.current?.removeEventListener('synccomplete',sync);
    source.current=mesh;
    mesh?.addEventListener('synccomplete',sync);
    const callerCleanup=typeof callerRef==='function'?callerRef(mesh):undefined;
    if(callerRef&&typeof callerRef!=='function')callerRef.current=mesh;
    // React 19 callback refs may return cleanup rather than receive null.
    // Both our own listener and the existing caller ref retain lifecycle.
    if(mesh)return()=>{
      mesh.removeEventListener('synccomplete',sync);
      if(source.current===mesh)source.current=null;
      if(typeof callerCleanup==='function')callerCleanup();
      else if(typeof callerRef==='function')callerRef(null);
      else if(callerRef)callerRef.current=null;
    };
  },[callerRef,sync]);
  // Commit includes layout, color, material and visibility even when Troika
  // has no glyph work. Cleanup also repairs removed text in cached pixels.
  useLayoutEffect(()=>{revisions?.mark();return()=>{revisions?.mark()};});
  if(!revisions)return <DreiText {...props} font="/fonts/pipboy-dejavu-sans-mono.ttf" />;
  return <DreiText {...textProps} ref={attach} onSync={mesh=>{sync();callerSync?.(mesh)}} font="/fonts/pipboy-dejavu-sans-mono.ttf" />;
}
