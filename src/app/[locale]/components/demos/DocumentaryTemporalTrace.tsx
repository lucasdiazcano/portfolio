'use client';
import {useEffect,useState} from 'react';
import Image from 'next/image';
import type {CaseLocale} from '@/features/observable/caseRegistry';
import {documentaryEvidenceEvent} from '@/features/observable/productionEvidence';
import evidence from './continuityTraceEvidence.json';
import s from './DocumentaryTemporalTrace.module.css';

const x=(i:number)=>12+576*i/(evidence.count-1);
const time=(frame:number)=>frame/evidence.fps;
export function DocumentaryTemporalTrace({locale,itemId}:{locale:CaseLocale;itemId:string}){
 const es=locale==='es',clip=evidence.clips.find(c=>c.id===itemId);
 if(!clip)return null;
 return <Trace key={clip.id} locale={locale} es={es} clip={clip}/>;
}
function Trace({locale,es,clip}:{locale:CaseLocale;es:boolean;clip:typeof evidence.clips[number]}){
 const [index,setIndex]=useState(evidence.pairOffset+1),[playing,setPlaying]=useState(false),[scale,setScale]=useState(64),[loaded,setLoaded]=useState(false),[failed,setFailed]=useState(false),[retry,setRetry]=useState(0);
 const [playStart,setPlayStart]=useState(0);
 useEffect(()=>{
  if(!playing)return;
  let ticket=0,start:number|null=null;
  const frame=(now:number)=>{
   if(start===null)start=now;
   const i=Math.min(evidence.count-1,playStart+Math.floor((now-start)*evidence.fps/1000));
   setIndex(i);
   if(i>=evidence.count-1){setPlaying(false);return;}
   ticket=requestAnimationFrame(frame);
  };
  ticket=requestAnimationFrame(frame);return ()=>cancelAnimationFrame(ticket);
 },[playing,playStart]);
 const choose=(i:number)=>{setPlaying(false);setIndex(Math.max(0,Math.min(evidence.count-1,i)));};
 const play=()=>{if(playing){setPlaying(false);return;}const begin=index===evidence.count-1?0:index;setIndex(begin);setPlayStart(begin);setPlaying(true)};
 const frame=clip.startFrame+index,previous=index?frame-1:null,delta=index?clip.mean[index-1]:null,changed=index?clip.changed[index-1]:null;
 const y=(v:number)=>120-108*Math.min(v/scale,1);
 const chart=clip.mean.map((v,i)=>x(i+1)+','+y(v)).join(' ');
 const fmt=(v:number|null,digits=3)=>v===null?'—':v.toLocaleString(locale,{minimumFractionDigits:digits,maximumFractionDigits:digits});
 const seek=()=>{setPlaying(false);document.dispatchEvent(new CustomEvent(documentaryEvidenceEvent,{detail:time(frame)}));document.getElementById('product-demo')?.scrollIntoView({block:'center',behavior:'instant'})};
 return <div className={s.trace} data-temporal-trace={clip.id} data-temporal-frame={frame} data-temporal-index={index} data-temporal-mean={delta??''} data-temporal-playing={playing} data-temporal-loaded={loaded}>
  <div className={s.top}>
   <div>
    <span className={s.clock}>#{frame} · {fmt(time(frame))} s</span>
    <div className={s.view} aria-label={es?'Fotograma '+frame+' a '+fmt(time(frame))+' segundos':'Frame '+frame+' at '+fmt(time(frame))+' seconds'}>
     <Image key={retry} src={clip.atlas} width={evidence.previewWidth*evidence.columns} height={evidence.previewHeight*evidence.rows} unoptimized loading="lazy" alt={es?'Fotograma '+frame+' de la película pública':'Frame '+frame+' from the public film'} style={{left:-100*(index%evidence.columns)+'%',top:-100*Math.floor(index/evidence.columns)+'%'}} onLoad={()=>{setLoaded(true);setFailed(false)}} onError={()=>{setLoaded(false);setFailed(true);setPlaying(false)}}/>
     {!loaded&&<div className={s.wait} role={failed?'alert':'status'}>{failed?<>{es?'No se pudo cargar la secuencia.':'Could not load the sequence.'} <button type="button" onClick={()=>{setFailed(false);setRetry(n=>n+1)}}>{es?'Reintentar':'Retry'}</button></>:es?'Cargando fotogramas…':'Loading frames…'}</div>}
    </div>
    <label className={s.scrub}>{es?'Fotograma de la secuencia':'Frame in sequence'} <output>{index+1}/{evidence.count}</output><input aria-label={es?'Fotograma de la secuencia':'Frame in sequence'} aria-valuetext={fmt(time(frame))+' s'} type="range" min={0} max={evidence.count-1} step={1} value={index} disabled={!loaded} onChange={e=>choose(+e.target.value)}/></label>
    <div className={s.transport}><button disabled={!loaded} type="button" onClick={()=>choose(index-1)} aria-label={es?'Fotograma anterior':'Previous frame'}>←</button><button disabled={!loaded} type="button" onClick={play}>{playing?(es?'Pausar':'Pause'):(es?'Reproducir':'Play')}</button><button disabled={!loaded} type="button" onClick={()=>choose(index+1)} aria-label={es?'Fotograma siguiente':'Next frame'}>→</button><button type="button" onClick={seek} data-temporal-seek>{es?'Ubicar en la película':'Seek in film'} ↗</button></div>
   </div>
   <div className={s.panel}>
    <p className={s.kicker}>{es?'CAMBIO RESPECTO AL FOTOGRAMA ANTERIOR':'CHANGE FROM PREVIOUS FRAME'}</p>
    <dl className={s.metrics} aria-live={playing?'off':'polite'}>
     <div><dt>{es?'Media de cambio de luma':'Mean luma-code change'}</dt><dd>{fmt(delta,delta!==null&&delta<.01?6:3)} <small>/ 255</small></dd></div>
     <div><dt>{es?'Píxeles con cambio >16':'Pixels changing >16'}</dt><dd>{fmt(changed,3)}<small>{changed===null?'':'%'}</small></dd></div>
     <div><dt>{es?'Intervalo de comparación':'Compared frame interval'}</dt><dd>{previous===null?(es?'Inicio':'Start'):previous+' → '+frame}</dd></div>
    </dl>
    <p>{es?'Una secuencia de 25 fotogramas consecutivos, con 24 intervalos que abarcan exactamente 1 s. El primer fotograma no tiene comparación dentro de esta secuencia.':'A sequence of 25 consecutive frames, with 24 intervals spanning exactly 1 s. The first frame has no comparison inside this sequence.'}</p>
   </div>
  </div>
  <div className={s.graphPanel}>
   <div className={s.graphHead}><h3>{es?'Huella temporal de la imagen':'Temporal image signature'}</h3><div className={s.scales} role="group" aria-label={es?'Escala del gráfico':'Chart scale'}>{[64,4].map(n=><button key={n} type="button" data-temporal-scale={n} aria-pressed={scale===n} onClick={()=>setScale(n)}>{n===64?(es?'0–64 · común':'0–64 · common'):(es?'0–4 · detalle':'0–4 · detail')}</button>)}</div></div>
   <div className={s.graph} role="img" aria-label={es?'Gráfico del cambio medio de luma de cada uno de los 24 intervalos; se destaca el fotograma seleccionado.':'Graph of mean luma change over all 24 intervals; selected frame highlighted.'}>
    <div className={s.axis}><span>{scale}</span><span>{scale/2}</span><span>0</span></div>
    <svg viewBox="0 0 600 132" preserveAspectRatio="none" aria-hidden="true">
     {[0,.5,1].map(v=><line key={v} x1="12" x2="588" y1={y(v*scale)} y2={y(v*scale)} stroke="#41586b" strokeDasharray="4 5"/>)}
     <line x1={x(evidence.pairOffset+1)} x2={x(evidence.pairOffset+1)} y1="12" y2="120" stroke="#e5c38c" strokeDasharray="5 4"/>
     <polyline points={chart} fill="none" stroke="#92e0ee" strokeWidth="2.5" vectorEffect="non-scaling-stroke"/>
     {clip.mean.map((v,i)=>v>scale?<path key={i} d={`M${x(i+1)-4} 13 l4 -8 l4 8 Z`} fill="#e8c48b"/>:null)}
     <line x1={x(index)} x2={x(index)} y1="12" y2="120" stroke="#f1f7fe" strokeWidth="2" vectorEffect="non-scaling-stroke"/>
     {delta!==null&&<circle cx={x(index)} cy={y(delta)} r="4" fill="#fff" stroke="#153746" strokeWidth="1"/>}
    </svg>
   </div>
   <div className={s.times}><span>{fmt(time(clip.startFrame),2)} s</span><span>{fmt(time(clip.endFrame),2)} s</span></div>
   <p className={s.graphNote}>{es?'Línea dorada discontinua: intervalo original de comparación. Triángulo: valor fuera de la escala visible (no se modifica la medición).':'Dashed gold line: original comparison interval. Triangle: value outside the displayed scale (measurement is unchanged).'} <small>{es?'Máximo:':'Peak:'} {fmt(Math.max(...clip.mean),6)}</small></p>
  </div>
  <p className={s.note}>{es?'Se decodifican fotogramas reales de la película pública de 1280 × 720 a 24 fps. Se verifica el tiempo de presentación de cada uno. Vista previa reducida a 480 × 270; las métricas se calculan antes de comprimir el atlas, sobre RGB decodificado de 640 × 360 con pesos de luma Rec. 709. No es luminancia óptica ni compensación de movimiento. Incluso una imagen sostenida puede tener pequeñas diferencias por compresión. El gráfico no es un detector automático de cortes.':'Actual frames from the 1280 × 720 public film at 24 fps, with each presentation timestamp checked. Preview reduced to 480 × 270; measurements computed before atlas compression on decoded 640 × 360 RGB using Rec. 709 luma weights. Not optical luminance or motion compensation. Even a held image can vary slightly because of compression. The graph is not an automatic cut detector.'} <a href="https://doi.org/10.1117/12.238675">Boreczky &amp; Rowe (1996) ↗</a></p>
 </div>;
}
