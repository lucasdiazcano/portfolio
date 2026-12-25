'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import type { CaseLocale } from './caseRegistry';
import data from './generated/focusRack.json';
import { circleOfConfusionPx } from './focusRack';
import s from './FocusRackLab.module.css';

const samples=data.samples;
const imagePath=(id:string)=>'/observable/focus-rack/'+id+'.webp';
const defaultSample=0;
export function FocusRackLab({locale}:{locale:CaseLocale}){
  const es=locale==='es';
  const [requested,setRequested]=useState(defaultSample);
  const [active,setActive]=useState(defaultSample);
  const [allSharp,setAllSharp]=useState(false);
  const [displayAll,setDisplayAll]=useState(false);
  const [error,setError]=useState(false);
  const [retry,setRetry]=useState(0);
  const actual=samples[active],desired=samples[requested];
  const requestedId=allSharp?data.reference.id:desired.id;
  const actualId=displayAll?data.reference.id:actual.id;
  const pending=requestedId!==actualId&&!error;
  useEffect(()=>{
    if(requestedId===actualId)return;
    let live=true;
    const img=new window.Image();
    const ready=()=>{if(live){setActive(requested);setDisplayAll(allSharp);setError(false);}};
    const failed=()=>{if(live)setError(true);};
    if(typeof img.decode==='function'){
      img.src=imagePath(requestedId);void img.decode().then(ready,failed);
    }else{
      img.onload=ready;img.onerror=failed;img.src=imagePath(requestedId);
    }
    return()=>{live=false;img.onload=null;img.onerror=null;};
  },[requestedId,actualId,requested,allSharp,retry]);
  const choose=(index:number)=>{setError(false);setAllSharp(false);setRequested(index);};
  const value=(d:number)=>d.toLocaleString(locale,{maximumFractionDigits:1,minimumFractionDigits:1});
  const blurAt=(distanceMm:number)=>displayAll?0:circleOfConfusionPx(data.width,data.focalMm,data.sensorMm,data.fStop,distanceMm,actual.distanceMm);
  const currentLabel=displayAll?(es?'Sin profundidad de campo':'Depth of field disabled'):actual.label[locale];
  return <section className={s.section} id="focus-rack" data-case-stop tabIndex={-1} aria-labelledby="focus-rack-title">
    <header className={s.header}>
      <p className={s.tag}>SAE / 06 · {es?'FOCO CINEMATOGRÁFICO':'CINEMATIC FOCUS'}</p>
      <h2 id="focus-rack-title">{es?'Tres planos, una sola cámara.':'Three focus planes, one camera.'}</h2>
      <p>{es?'Un mismo activo 3D, una misma luz y un mismo encuadre. Mové el plano de enfoque de la cámara virtual y observá qué detalles aparecen y cuáles se desenfocan.':'The same 3D asset, lighting and framing. Move the virtual camera’s focus plane to see which details become sharp and which fall out of focus.'}</p>
    </header>
    <div className={s.stage}>
      <div className={s.visual}>
        <div className={s.frame} data-focus-image={actualId} aria-busy={pending} style={{aspectRatio:data.width+'/'+data.height}}>
          <Image src={imagePath(actualId)} width={data.width} height={data.height} alt={displayAll?(es?'Render de la cámara 3D sin profundidad de campo.':'Render of the 3D camera without depth of field.'):(es?'Render con foco en ':'Render focused on ')+actual.label[locale]} sizes="(max-width: 760px) 95vw, 68vw" unoptimized/>
          <span className={s.plate}>CYCLES · {displayAll?'DOF OFF':'f/'+data.fStop.toFixed(1)}</span>
        </div>
        <div className={s.caption} aria-live="polite"><strong>{currentLabel}</strong><span>{displayAll?(es?'Referencia de nitidez':'Sharp reference'):value(actual.distanceMm)+' mm · '+(es?'distancia de enfoque':'focus distance')}</span></div>
        {pending&&<p className={s.status} role="status">{es?'Cargando el render seleccionado…':'Loading the selected render…'}</p>}
        {error&&<p className={s.status} role="alert">{es?'No se pudo cargar el render.':'Could not load the render.'} <button type="button" onClick={()=>{setError(false);setRetry(v=>v+1)}}>{es?'Reintentar':'Retry'}</button></p>}
      </div>
      <div className={s.control}>
        <div className={s.optics}><span>{es?'CÁMARA VIRTUAL':'VIRTUAL CAMERA'}</span><dl><div><dt>{es?'Focal':'Focal length'}</dt><dd>{data.focalMm} mm</dd></div><div><dt>{es?'Apertura':'Aperture'}</dt><dd>f/{data.fStop.toFixed(1)}</dd></div></dl></div>
        <label htmlFor="focus-rack-stop" className={s.focusLabel}><span>{es?'Plano de enfoque':'Focus plane'}</span><output htmlFor="focus-rack-stop">{desired.label[locale]}</output></label>
        <input id="focus-rack-stop" className={s.slider} type="range" min={0} max={samples.length-1} step={1} value={requested} aria-valuetext={desired.label[locale]+' · '+value(desired.distanceMm)+' mm'} onChange={e=>choose(Number(e.currentTarget.value))}/>
        <div className={s.rangeEnds}><span>{es?'Cerca':'Near'}</span><span>{es?'Lejos':'Far'}</span></div>
        <div className={s.stops} role="group" aria-label={es?'Planos de enfoque renderizados':'Rendered focus planes'}>
          {samples.map((sample,i)=><button type="button" key={sample.id} aria-pressed={!allSharp&&requested===i} onClick={()=>choose(i)}><span>{sample.label[locale]}</span><strong>{value(sample.distanceMm)} mm</strong></button>)}
        </div>
        <button className={s.compare} type="button" aria-pressed={allSharp} onClick={()=>{setError(false);setAllSharp(v=>!v)}}>{allSharp?(es?'Volver al enfoque seleccionado':'Return to selected focus'):(es?'Comparar sin desenfoque':'Compare without blur')}</button>
        <div className={s.blurReadout} aria-label={es?'Diámetro de desenfoque geométrico previsto':'Predicted geometric blur diameter'}>
          <p>{es?'Desenfoque geométrico previsto':'Predicted geometric blur'}</p>
          {samples.map(sample=><div key={sample.id}><span>{sample.label[locale]}</span><strong>{value(blurAt(sample.distanceMm))} px</strong></div>)}
          <small>{es?'Diámetro calculado del círculo de desenfoque en la imagen publicada, para una apertura circular equivalente. No es una medición del render.':'Calculated blur-circle diameter at the published image size, for an equivalent circular aperture. Not a measurement of the render.'}</small>
        </div>
        <p className={s.note}>{es?'Son estados renderizados individualmente con una cámara y una lente virtuales. El desenfoque es óptico, no un filtro 2D; no se interpola entre distancias. No es una medición de la lente del activo.':'Individually rendered states from a virtual camera and lens. Blur is optical rather than a 2D filter; no interpolation between distances. This is not a measurement of the asset’s own lens.'}</p>
        <a className={s.data} href="/observable/focus-rack/metrics.json">{es?'Parámetros y evidencia':'Parameters and evidence'} ↗</a>
      </div>
    </div>
    <noscript><p className={s.note}>{es?'Vista estática; habilitá JavaScript para elegir otros planos.':'Static view; enable JavaScript to select other planes.'}</p></noscript>
  </section>;
}
