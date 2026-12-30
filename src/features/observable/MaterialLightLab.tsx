'use client';
import type { ReactNode } from 'react';

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import Image from 'next/image';
import type { CaseLocale } from './caseRegistry';
import record from './generated/materialLight.json';
import delta from './generated/materialDelta.json';
import s from './MaterialLightLab.module.css';
import {SceneLinearRelight} from './SceneLinearRelight';
import {MaterialPixelInspector} from './MaterialPixelInspector';

type Direction='left'|'center'|'right';
type Finish='original'|'matte';
const names={left:{en:'−55°',es:'−55°'},center:{en:'0°',es:'0°'},right:{en:'+55°',es:'+55°'}} as const;
const finishes={original:{en:'Original finish',es:'Acabado original'},matte:{en:'Matte variant',es:'Variante mate'}} as const;

export function MaterialLightLab({locale,beforeRelight}:{locale:CaseLocale;beforeRelight?:ReactNode}) {
  const es=locale==='es';
  const [direction,setDirection]=useState<Direction>('center');
  const [finish,setFinish]=useState<Finish>('original');
  const [mask,setMask]=useState(false);
  const [view,setView]=useState<'single'|'split'|'delta'>('split');
  const [split,setSplit]=useState(50);
  const [magnify,setMagnify]=useState(false);
  const ref=useRef<HTMLElement>(null);
  useEffect(()=>{
    const el=ref.current;if(!el||typeof IntersectionObserver==="undefined")return;
    const observer=new IntersectionObserver(entries=>{if(!entries.some(e=>e.isIntersecting))return;
      for(const id of Object.keys(record.samplesByState)){const img=new window.Image();img.src=`/observable/material-light/${id}.webp`;}
      observer.disconnect();
    },{rootMargin:'120px'});observer.observe(el);return()=>observer.disconnect();
  },[]);
  const key=`${finish}-${direction}` as const;
  const data=record.samplesByState[key];
  const changes=delta.directions[direction];
  function dragWipe(e:ReactPointerEvent<HTMLSpanElement>) {
    if(view!=='split'||mask)return;
    const frame=e.currentTarget.parentElement?.getBoundingClientRect();
    if(frame&&frame.width>0)setSplit(Math.round(Math.max(0,Math.min(100,100*(e.clientX-frame.left)/frame.width))));
  }
  const f=(n:number,d=1)=>n.toLocaleString(locale,{maximumFractionDigits:d,minimumFractionDigits:d});
  return (
    <section ref={ref} className={s.section} id="material-light" tabIndex={-1} data-case-stop aria-labelledby="material-light-title">
      <header className={s.header}>
        <p className={s.tag}>SAE / 05 · {es?'BANCO DE ILUMINACIÓN':'LIGHTING BENCH'}</p>
        <h2 id="material-light-title">{es?'La luz revela el material.':'Light reveals material.'}</h2>
        <p>{es?'Explorá seis renders de la cámara GLB publicada. Cambiá la posición de una luz de área o la rugosidad del titanio: la geometría, el encuadre, la distancia a la luz y el resto de los materiales permanecen fijos.':'Explore six renders of the published GLB camera. Change the area light position or the titanium roughness: geometry, framing, light distance and all other materials stay fixed.'}</p>
      </header>
      <div className={s.deck}>
        <div className={s.visual}>
          <div className={s.views} role="group" aria-label={es?'Modo de comparación':'Comparison mode'}>
            {(['single','split','delta'] as const).map(id=><button type="button" key={id} aria-pressed={view===id&&!mask} onClick={()=>{setView(id);setMask(false)}}>{id==='single'?(es?'Un acabado':'One finish'):id==='split'?(es?'Comparar':'Compare'):(es?'Mapa de cambio':'Difference map')}</button>)}
          </div>
          <div className={s.frame} data-light-direction={direction} data-light-finish={finish} data-light-mask={mask} data-light-magnify={magnify} data-light-view={view} data-light-split={split}>
            {mask||view==='single'||view==='delta'?<Image src={mask?'/observable/material-light/shell-mask.webp':view==='delta'?`/observable/material-light/delta-${direction}.webp`:`/observable/material-light/${key}.webp`} width={720} height={540} sizes="(max-width: 760px) 95vw, 60vw" unoptimized
              alt={mask?(es?'Máscara blanca de píxeles visibles del titanio de la cámara.':'White mask of visible titanium pixels on the camera.'):view==='delta'?(es?'Cambio de código de brillo del acabado mate respecto al original, solo sobre titanio. Azul: disminuye, naranja: aumenta.':'Change in brightness code from original to matte, on titanium only. Blue: decreases; orange: increases.'):es?`Cámara bajo luz a ${names[direction].es}, ${finishes[finish].es.toLowerCase()}.`:`Camera under light at ${names[direction].en}, ${finishes[finish].en.toLowerCase()}.`} />:
              <>
                <Image src={`/observable/material-light/matte-${direction}.webp`} width={720} height={540} sizes="(max-width: 760px) 95vw, 60vw" unoptimized alt={es?'Acabado mate de la cámara a la luz seleccionada.':'Matte camera finish at selected light.'}/>
                <div className={s.wipe} style={{clipPath:`inset(0 ${100-split}% 0 0)`}}>
                  <Image src={`/observable/material-light/original-${direction}.webp`} width={720} height={540} sizes="(max-width: 760px) 95vw, 60vw" unoptimized alt={es?'Acabado original de la cámara a la misma luz.':'Original camera finish at the same light.'}/>
                </div>
                <span className={s.divider} aria-hidden="true" style={{left:`${split}%`}} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);dragWipe(e)}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))dragWipe(e)}}><i/></span>
                <span className={s.leftLabel} aria-hidden="true">ORIGINAL · 0.29</span><span className={s.rightLabel} aria-hidden="true">{es?'MATE':'MATTE'} · 0.78</span>
              </>}
            <span className={s.plate} aria-hidden="true">{mask?(es?'REGIÓN MEDIDA':'MEASURED REGION'):view==='delta'?(es?'MATE − ORIGINAL':'MATTE − ORIGINAL'):magnify?(es?'DETALLE DE LA MISMA IMAGEN':'CROP OF THE SAME IMAGE'):'CYCLES · 720 × 540'}</span>
          </div>
          {!mask&&view==='split'&&<label className={s.wipeControl}><span>{es?'Desliza para comparar':'Slide to compare'}</span><input type="range" min={0} max={100} value={split} aria-label={es?'Proporción visible del acabado original':'Visible proportion of original finish'} onChange={e=>setSplit(Number(e.currentTarget.value))}/><output>{split}%</output></label>}
          {!mask&&view==='delta'&&<div className={s.deltaLegend}><div><span>−64</span><i/><span>+64</span></div><p>{es?'Cambio en códigos RGB ponderados, no luminancia física. Solo la máscara de titanio está coloreada; el resto es contexto.':'Change in weighted RGB codes, not physical luminance. Only the titanium mask is coloured; surroundings are context.'}</p><p><strong>+{f(changes.meanCodeDelta)}</strong> {es?'código medio ·':'mean code ·'} <strong>{f(100*changes.brighterFraction)}%</strong> {es?'aumentó más de 8 códigos':'increased by more than 8 codes'}</p></div>}
          <div className={s.caption}>
            <span>{es?'Luz de área · render fuera de línea':'Area light · offline render'}</span>
            <button type="button" className={s.mask} aria-pressed={magnify} onClick={()=>setMagnify(v=>!v)}>{magnify?(es?'Vista completa':'Full view'):(es?'Acercar carcasa':'Magnify top shell')}</button>
            <button type="button" className={s.mask} aria-pressed={mask} onClick={()=>setMask(v=>!v)}>{mask?(es?'Volver al render':'Back to render'):(es?'Ver máscara de medición':'Show measurement mask')}</button>
          </div>
        </div>
        <div className={s.panel}>
          <div className={s.field}>
            <h3>{es?'01 / Ángulo de la luz':'01 / Light azimuth'}</h3>
            <p>{es?'Ángulo horizontal relativo a la cámara, a igual altura y distancia.':'Relative to the camera at equal elevation and distance.'}</p>
            <div className={s.position} role="group" aria-label={es?'Azimut de la luz':'Light azimuth'}>
              {(['left','center','right'] as const).map(id=><button type="button" key={id} aria-pressed={direction===id} onClick={()=>{setDirection(id);setMask(false)}}>{names[id][locale]}</button>)}
            </div>
          </div>
          <div className={s.field}>
            <h3>{es?'02 / Rugosidad del titanio':'02 / Titanium roughness'}</h3>
            <div className={s.finish} role="group" aria-label={es?'Rugosidad del titanio':'Titanium roughness'}>
              {(['original','matte'] as const).map(id=><button type="button" key={id} aria-pressed={finish===id} onClick={()=>{setFinish(id);setMask(false);setView('single')}}><strong>{f(record.finishes[id],2)}</strong><span>{finishes[id][locale]}</span></button>)}
            </div>
            <p>{es?'Una rugosidad mayor dispersa el reflejo especular en más direcciones. La variante solo cambia este parámetro de material, no cambia el metal ni su color.':'Higher roughness spreads the specular reflection over more directions. The variant only changes this material parameter, not the metal or base colour.'}</p>
          </div>
          <div className={s.metrics} aria-live="polite" aria-atomic="true">
            <p className={s.metricTag}>{es?'PÍXELES DE TITANIO · ':'TITANIUM PIXELS · '}{finishes[finish][locale].toUpperCase()}</p>
            <div className={s.major}><strong>{f(100*data.brightFraction)}%</strong><span>{es?'sobre el umbral de brillo':'above brightness threshold'}<br/>≥192 / 255</span></div>
            <div className={s.scale} aria-hidden="true"><i style={{width:`${100*data.brightFraction}%`}}/></div>
            <dl><div><dt>{es?'Código medio':'Mean code'}</dt><dd>{f(data.meanCode)}</dd></div><div><dt>{es?'Mediana':'Median code'}</dt><dd>{f(data.medianCode)}</dd></div><div><dt>{es?'Otro acabado · ≥192':'Other finish · ≥192'}</dt><dd>{f(100*record.samplesByState[`${finish==='original'?'matte':'original'}-${direction}`].brightFraction)}%</dd></div><div><dt>{es?'Percentil 95':'95th percentile'}</dt><dd>{f(data.p95Code)}</dd></div></dl>
          </div>
          <p className={s.note}>{es?'Códigos RGB de salida ponderados Rec.709, después de la transformación AgX; no son luminancia física ni medición de lux. La máscara excluye bordes antialias mediante un umbral fijo y contiene ':'Rec.709 weighted output RGB codes, after the AgX view transform; not physical luminance or a lux measurement. The mask excludes antialiased boundaries using a fixed threshold and contains '}{f(record.maskPixels,0)} {es?'píxeles. El acercamiento solo recorta la vista; la medición sigue usando toda la máscara. Las estadísticas generales provienen de los PNG anteriores a la compresión WebP; la lupa usa los WebP publicados.':'pixels. Magnification only crops the view; measurements still use the full mask. Global statistics come from the PNGs before WebP compression; the loupe samples the published WebPs.'}</p>
          <a href="/observable/material-light/metrics.json" className={s.data}>{es?'Parámetros y mediciones':'Parameters and measurements'} ↗</a>
        </div>
      </div>
      <MaterialPixelInspector direction={direction} locale={locale}/>
      {beforeRelight}
      <SceneLinearRelight locale={locale}/>
    </section>
  );
}
