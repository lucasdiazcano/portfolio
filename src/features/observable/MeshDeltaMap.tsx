'use client';
import { useEffect, useRef, useState } from 'react';
import { countMeshDelta, measureMeshDelta, paintMeshDelta, type MeshDelta, type MeshDeltaThreshold } from './meshDelta';
import s from './MeshBudgetLab.module.css';

async function decodeFrame(src: string): Promise<ImageData> {
  const img = new window.Image();
  img.src = src;
  await img.decode();
  if (img.naturalWidth !== 560 || img.naturalHeight !== 470) throw new Error('Unexpected witness dimensions');
  const canvas = document.createElement('canvas');
  canvas.width=560; canvas.height=470;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if (!ctx) throw new Error('Image comparison unavailable');
  ctx.drawImage(img,0,0);
  return ctx.getImageData(0,0,560,470);
}
export function MeshDeltaMap({master,candidate,threshold,es}:{master:string;candidate:string;threshold:MeshDeltaThreshold;es:boolean}) {
  const [delta,setDelta]=useState<MeshDelta|null>(null);
  const [failed,setFailed]=useState(false);
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    let active=true;
    Promise.all([decodeFrame(master),decodeFrame(candidate)]).then(([a,b])=>{
      if(active)setDelta(measureMeshDelta(a.data,b.data));
    }).catch(()=>{if(active)setFailed(true);});
    return ()=>{active=false;};
  },[master,candidate]);
  useEffect(()=>{
    if(!delta||!canvas.current)return;
    const ctx=canvas.current.getContext('2d');
    if(!ctx)return;
    const im=ctx.createImageData(560,470);
    im.data.set(paintMeshDelta(delta,threshold));
    ctx.putImageData(im,0,0);
  },[delta,threshold]);
  const count=delta?countMeshDelta(delta,threshold):0;
  return <>
    <canvas ref={canvas} className={s.deltaCanvas} width={560} height={470} aria-hidden data-mesh-delta={failed?'error':delta?'ready':'loading'} />
    <div className={s.deltaStats} role="status" aria-live="polite" data-delta-count={delta?count:undefined} data-delta-total={delta?.total}>
      {failed?(es?'Mapa no disponible. Volvé a la comparación directa.':'Map unavailable. Return to the direct comparison.'):
      !delta?(es?'Comparando los renders…':'Comparing the renders…'):
      <><strong>{(100*count/delta.total).toLocaleString(es?'es':'en',{minimumFractionDigits:1,maximumFractionDigits:1})}%</strong>
      <span>{es?'del encuadre difiere':'of frame differs'} ≥ {threshold}/255<br/>{count.toLocaleString(es?'es':'en')} / {delta.total.toLocaleString(es?'es':'en')} px</span></>}
    </div>
  </>;
}
