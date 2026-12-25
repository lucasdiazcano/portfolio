'use client';

import Image from 'next/image';
import { useEffect,useMemo,useState,type MouseEvent } from 'react';
import { inspectCrop,inspectDelta,inspectPercent,INSPECT_WIDTH,INSPECT_HEIGHT,INSPECT_SIZES,type InspectPoint,type InspectSize } from './meshInspect';
import s from './MeshBudgetLab.module.css';

type Frames={master:string;candidate:string;a:Uint8ClampedArray;b:Uint8ClampedArray};
async function decode(src:string){
  const img=new window.Image();img.src=src;await img.decode();
  if(img.naturalWidth!==INSPECT_WIDTH||img.naturalHeight!==INSPECT_HEIGHT)throw new Error('Unexpected witness dimensions');
  const canvas=document.createElement('canvas');canvas.width=INSPECT_WIDTH;canvas.height=INSPECT_HEIGHT;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw new Error('Image inspection unavailable');
  ctx.drawImage(img,0,0);return ctx.getImageData(0,0,INSPECT_WIDTH,INSPECT_HEIGHT).data;
}
export function MeshInspect({master,candidate,es,point,onPoint,size,onSize}:{master:string;candidate:string;es:boolean;point:InspectPoint;onPoint:(p:InspectPoint)=>void;size:InspectSize;onSize:(s:InspectSize)=>void}){
  const rect=inspectCrop(point,size),style=inspectPercent(rect);
  const [frames,setFrames]=useState<Frames|null>(null);
  const [error,setError]=useState<string|null>(null);
  const key=master+'|'+candidate;
  useEffect(()=>{
    let active=true;
    Promise.all([decode(master),decode(candidate)]).then(([a,b])=>{
      if(active)setFrames({master,candidate,a,b});
    }).catch(()=>{if(active)setError(key);});
    return ()=>{active=false;};
  },[master,candidate,key]);
  const stats=useMemo(()=>{
    if(frames?.master!==master||frames.candidate!==candidate)return null;
    try{return inspectDelta(frames.a,frames.b,inspectCrop(point,size));}catch{return null;}
  },[frames,master,candidate,point,size]);
  function select(e:MouseEvent<HTMLDivElement>){
    if(e.button!==0)return;
    // One tap selects the region. No pointer capture, vertical touch scroll stays available.
    const el=e.currentTarget;const b=el.getBoundingClientRect();if(el.clientWidth<=0||el.clientHeight<=0)return;
    onPoint({x:Math.max(0,Math.min(INSPECT_WIDTH,Math.round((e.clientX-b.left-el.clientLeft)*INSPECT_WIDTH/el.clientWidth))),y:Math.max(0,Math.min(INSPECT_HEIGHT,Math.round((e.clientY-b.top-el.clientTop)*INSPECT_HEIGHT/el.clientHeight)))});
  }
  return <div className={s.inspectPanel} data-mesh-inspector data-crop-x={rect.x} data-crop-y={rect.y} data-crop-size={size}>
    <div className={s.inspectTop}>
      <div className={s.inspectMap} onClick={select} aria-hidden>
        <Image src={master} alt="" width={INSPECT_WIDTH} height={INSPECT_HEIGHT} sizes="200px" unoptimized/>
        <div className={s.inspectBox} style={{left:(100*rect.x/INSPECT_WIDTH)+'%',top:(100*rect.y/INSPECT_HEIGHT)+'%',width:(100*size/INSPECT_WIDTH)+'%',height:(100*size/INSPECT_HEIGHT)+'%'}}/>
      </div>
      <div className={s.inspectInputs}>
        <label><span>{es?'Posición horizontal':'Horizontal position'}</span><input type="range" min={0} max={INSPECT_WIDTH} step={1} value={point.x} onChange={e=>onPoint({...point,x:Number(e.target.value)})}/></label>
        <label><span>{es?'Posición vertical':'Vertical position'}</span><input type="range" min={0} max={INSPECT_HEIGHT} step={1} value={point.y} onChange={e=>onPoint({...point,y:Number(e.target.value)})}/></label>
        <div role="group" aria-label={es?'Tamaño del recorte':'Crop size'} className={s.inspectSizes}>
          {INSPECT_SIZES.map(v=><button type="button" key={v} aria-pressed={size===v} onClick={()=>onSize(v)}>{v} × {v} px</button>)}
          <button type="button" onClick={()=>onPoint({x:280,y:235})}>{es?'Centrar':'Center'}</button>
        </div>
      </div>
    </div>
    <div className={s.inspectPair}>
      {[[master,es?'Malla maestra':'Master mesh'],[candidate,es?'Malla derivada':'Derivative mesh']].map(([src,caption])=><figure key={caption}><figcaption>{caption}</figcaption><div className={s.inspectCrop}>
        <Image src={src} alt={caption+(es?', detalle del render':', render detail')} width={INSPECT_WIDTH} height={INSPECT_HEIGHT} unoptimized style={{width:style.width+'%',height:style.height+'%',left:style.left+'%',top:style.top+'%'}}/>
      </div></figure>)}
    </div>
    <div className={s.inspectReadout} data-local-delta={stats?.count} data-local-total={stats?.total}>
      <span>ROI · {rect.x}, {rect.y} · {size} × {size} px</span>
      <span>{stats?<>{(100*stats.count/stats.total).toLocaleString(es?'es':'en',{maximumFractionDigits:1,minimumFractionDigits:1})}% {es?'de píxeles difieren ≥24':'of pixels differ ≥24'}</>:error===key?(es?'Medición no disponible':'Measurement unavailable'):(es?'Calculando…':'Measuring…')}</span>
    </div>
    <p className={s.note}>{es?'Recorte de los píxeles originales (560 × 470), sin generar más detalle. La comparación RGB local incluye iluminación, ruido y compresión; no es distancia geométrica.':'Crop of the original pixels (560 × 470), without generating extra detail. Local RGB differences include lighting, noise, and compression; they are not geometry distances.'}</p>
  </div>;
}
