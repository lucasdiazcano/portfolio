'use client';
import {useState} from 'react';
import type {CaseLocale} from './caseRegistry';
import {COMPARE_FRAMES,COMPARE_NAMES,compareFrame} from './capillaryCompare';
import {dispersion,WAVELENGTHS} from './capillaryWave';
import s from './CapillaryCompare.module.css';

function Panel({locale,index,col,row,position,timeS}:{locale:CaseLocale;index:number;col:number;row:number;position:number;timeS:number}){
 const es=locale==='es',name=COMPARE_NAMES[index],wavelength=WAVELENGTHS[index],d=dispersion(wavelength);
 const [status,setStatus]=useState<'loading'|'ready'|'error'>('loading'),[attempt,setAttempt]=useState(0);
 const fmt=(v:number,digits=2)=>v.toLocaleString(locale,{minimumFractionDigits:digits,maximumFractionDigits:digits});
 return <figure className={s.panel} data-wave-compare-band={name}>
  <figcaption><b>{fmt(wavelength,index===1?1:0)} mm</b><span>{(es?['Capilar','Transición','Gravedad']:['Capillary','Crossover','Gravity'])[index]}</span></figcaption>
  <div className={s.crop} data-wave-compare-state={status} role={status==='ready'?'img':undefined} aria-label={status==='ready'?(es?`Superficie calculada, ${fmt(wavelength,1)} mm, tiempo físico ${fmt(timeS,3)} s`:`Computed water surface, ${fmt(wavelength,1)} mm, physical time ${fmt(timeS,3)} s`):undefined}>
   {/* A lossless atlas of already-public frames, cropped by CSS without another video decoder. */}
   {/* eslint-disable-next-line @next/next/no-img-element */}
   <img key={attempt} src={`/observable/capillary-wave/${name}-compare.webp${attempt?'?retry='+attempt:''}`} alt="" aria-hidden="true" width={1536} height={720} decoding="async" onLoad={()=>setStatus('ready')} onError={()=>setStatus('error')} style={{left:`${-100*col}%`,top:`${-100*row}%`,visibility:status==='ready'?'visible':'hidden'}}/>
   {status==='loading'&&<p role="status">{es?'Cargando fotogramas…':'Loading frames…'}</p>}
   {status==='error'&&<div className={s.error}><p role="status">{es?'Imagen no disponible.':'Image unavailable.'}</p><button type="button" onClick={()=>{setStatus('loading');setAttempt(a=>a+1)}}>{es?'Reintentar':'Retry'}</button></div>}
  </div>
  <div className={s.panelData}><small>{es?'Centro del paquete':'Packet center'}<strong data-wave-compare-position={position.toFixed(10)}>{fmt(position*100)} cm</strong></small><small>{es?'Grupo / fase':'Group / phase'}<b>{fmt(d.group*100,1)} / {fmt(d.phase*100,1)} cm/s</b></small></div>
  <div className={s.ruler} role="img" aria-label={`${es?'Centro':'Center'}: ${fmt(position*100)} cm; −24 cm … +24 cm`}><span className={s.origin}/><span className={s.center} style={{left:`${(position+.24)/.48*100}%`}}/></div>
  <div className={s.scale}><span>−24 cm</span><span>0</span><span>+24 cm</span></div>
 </figure>
}
export function CapillaryCompare({locale,onOpen}:{locale:CaseLocale;onOpen:()=>void}){
 const es=locale==='es',[open,setOpen]=useState(false),[step,setStep]=useState(7);
 const f=compareFrame(step),fmt=(v:number,digits=2)=>v.toLocaleString(locale,{minimumFractionDigits:digits,maximumFractionDigits:digits});
 return <details className={s.compare} onToggle={e=>{const next=e.currentTarget.open;setOpen(next);if(next)onOpen()}}>
  <summary><span><small>{es?'COMPARACIÓN SINCRONIZADA':'SYNCHRONIZED COMPARISON'}</small><strong>{es?'La cresta puede engañarte':'Crests can be misleading'}</strong><span>{es?'Mirá las tres ondas en el mismo instante físico.':'Compare all three waves at the same physical instant.'}</span></span><i aria-hidden="true">+</i></summary>
  <noscript><p className={s.note}>{es?'Activá JavaScript para comparar fotogramas. Los videos originales siguen disponibles arriba.':'Enable JavaScript to compare frames. The original videos remain available above.'}</p></noscript>
  {open&&<div className={s.body}>
   <div className={s.topline}><div><label htmlFor="wave-compare-step">{es?'Tiempo físico compartido':'Shared physical time'}</label><strong data-wave-compare-frame={f.frame}>{fmt(f.timeS,3)} s</strong><small>{es?'Fotograma nativo':'Native frame'} {f.frame+1}/120</small></div><div className={s.lead}><small>{es?'Separación de centros · 5 vs 60 mm':'Center separation · 5 vs 60 mm'}</small><strong data-wave-compare-lead={f.leadCm.toFixed(8)}>{fmt(f.leadCm)} cm</strong></div></div>
   <input className={s.range} id="wave-compare-step" type="range" min={0} max={COMPARE_FRAMES.length-1} step={1} value={step} onChange={e=>setStep(Number(e.currentTarget.value))} aria-valuetext={`${fmt(f.timeS,3)} s · ${es?'fotograma':'frame'} ${f.frame+1}/120`}/>
   <div className={s.rangeLabels}><span>0 s</span><span>{fmt(.5,2)} s</span></div>
   <div className={s.panels}>{COMPARE_NAMES.map((n,index)=><Panel key={n} {...{locale,index,col:f.col,row:f.row,position:f.positions[index],timeS:f.timeS}}/>)}</div>
   <p className={s.note}>{es?'Las crestas de 5 y 60 mm se propagan casi a la misma velocidad, pero el paquete corto avanza mucho más rápido. Los centros son centroides del modelo de ondas, no trayectorias de moléculas.':'The 5 and 60 mm crests travel at nearly the same speed, but the short packet travels much faster. The centers are wave-model centroids, not molecular trajectories.'}</p>
   <p className={s.note}>{es?'11 de los 120 fotogramas de cada video público, decodificados al mismo índice y reducidos a 384 × 240 sin interpolación temporal. Óptica aproximada.':'11 of the 120 frames from each public video, decoded at the same indices and scaled to 384 × 240 without temporal interpolation. Approximate optics.'}</p>
  </div>}
 </details>
}
