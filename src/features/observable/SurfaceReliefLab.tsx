'use client';

import {useEffect,useState,type CSSProperties} from 'react';
import Image from 'next/image';
import type {CaseLocale} from './caseRegistry';
import evidence from './generated/surfaceRelief.json';
import s from './SurfaceReliefLab.module.css';

type Copy=Record<CaseLocale,string>;
type Pair={id:string;label:Copy;note:Copy;bump:string;displaced:string;hybrid?:string};
type Evidence={width:number;height:number;assetTitle:string;assetUrl:string;author:string;heightAmplitudeMm:number;observedReliefMm:number;sampleWidthM:number;bumpTriangles:number;displacedTriangles:number;views:Pair[]};
const data=evidence as Evidence;
const asset=(name:string)=>'/observable/surface-relief/'+name;
function preload(src:string){return new Promise<void>((resolve,reject)=>{const img=new window.Image();img.src=src;if(typeof img.decode==='function'){void img.decode().then(resolve,reject)}else{img.onload=()=>resolve();img.onerror=()=>reject();if(img.complete&&img.naturalWidth)resolve()}})}
export function SurfaceReliefLab({locale}:{locale:CaseLocale}){
 const es=locale==='es',hybridAvailable=data.views.every(v=>Boolean(v.hybrid));
 type Method='displaced'|'hybrid';
 const [wanted,setWanted]=useState(0),[method,setMethod]=useState<Method>('displaced'),[active,setActive]=useState<{view:number;method:Method}>({view:0,method:'displaced'}),[split,setSplit]=useState(50),[crop,setCrop]=useState(false),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 const pair=data.views[active.view],activeImage=active.method==='hybrid'?pair.hybrid!:pair.displaced,pending=(wanted!==active.view||method!==active.method)&&!error;
 useEffect(()=>{if(wanted===active.view&&method===active.method)return;let live=true;const target=data.views[wanted],right=method==='hybrid'?target.hybrid!:target.displaced;void Promise.all([preload(asset(target.bump)),preload(asset(right))]).then(()=>{if(live){setActive({view:wanted,method});setError(false)}},()=>{if(live)setError(true)});return()=>{live=false}},[wanted,method,active,retry]);
 const n=(v:number,d=0)=>v.toLocaleString(locale,{maximumFractionDigits:d});
 function choose(i:number){setError(false);setWanted(i)}
 return <section id="surface-relief" tabIndex={-1} data-case-stop className={s.section} aria-labelledby="surface-relief-title">
  <header className={s.heading}><p className={s.tag}>SAE / 08 • {es?'SUPERFICIES':'SURFACES'}</p><h2 id="surface-relief-title">{es?'La luz no cambia la geometría.':'Light does not change geometry.'}</h2><p>{es?'Un mapa de relieve puede engañar a la luz sin mover la superficie. Cambiá el ángulo y compará los dos renders del mismo adoquín: la malla desplazada sí tiene altura, bordes y oclusión propios.':'A bump map can perturb lighting without moving the surface. Change the view and compare two renders of the same cobblestone: the displaced mesh has actual height, edges and occlusion.'}</p></header>
  <div className={s.views} role="group" aria-label={es?'Vista comparativa':'Comparison view'}>{data.views.map((v,i)=><button type="button" key={v.id} aria-pressed={wanted===i} onClick={()=>choose(i)}>{v.label[locale]}</button>)}</div>
  {hybridAvailable&&<div className={s.views} role="group" aria-label={es?'Técnica geométrica':'Geometric technique'}><button type="button" aria-pressed={method==='displaced'} onClick={()=>{setError(false);setMethod('displaced')}}>{es?'Solo geometría':'Geometry only'}</button><button type="button" aria-pressed={method==='hybrid'} onClick={()=>{setError(false);setMethod('hybrid')}}>{es?'Geometría + detalle residual':'Geometry + residual detail'}</button></div>}
  <div className={s.stage} data-relief-view={pair.id} data-relief-method={active.method} aria-busy={pending}>
   <div className={s.photo} data-crop={crop?'macro':'full'} style={{aspectRatio:data.width+'/'+data.height,'--wipe':split+'%'} as CSSProperties}>
    <Image src={asset(activeImage)} unoptimized width={data.width} height={data.height} alt={active.method==='hybrid'?(es?'Adoquines con geometría desplazada y detalle residual de sombreado.':'Displaced cobblestone geometry with residual shading detail.'):(es?'Adoquines con malla desplazada a partir del mapa de altura.':'Cobblestones with geometry displaced by the height map.')} className={s.picture} sizes="(max-width: 760px) 95vw, 82vw" />
    <div className={s.overlay}><Image src={asset(pair.bump)} unoptimized width={data.width} height={data.height} alt={es?'Adoquines con geometría plana y sombreado perturbado por la misma altura.':'Cobblestones on a flat mesh with shading perturbed by the same height.'} className={s.picture} sizes="(max-width: 760px) 95vw, 82vw" /></div>
    <i className={s.divider} aria-hidden="true"/>
    <span className={s.left}>{es?'BUMP / SOMBREADO':'BUMP / SHADING'}</span><span className={s.right}>{active.method==='hybrid'?(es?'GEOMETRÍA + RESIDUO':'GEOMETRY + RESIDUAL'):(es?'DESPLAZAMIENTO REAL':'GEOMETRIC DISPLACEMENT')}</span>
   </div>
   <div className={s.control}><label htmlFor="surface-relief-wipe">{es?'Comparar superficie':'Compare surface'} <output htmlFor="surface-relief-wipe">{split}%</output></label><input id="surface-relief-wipe" type="range" min={0} max={100} step={1} value={split} onChange={e=>setSplit(Number(e.currentTarget.value))} aria-valuetext={es?split+'% sombreado, '+(100-split)+'% geometría':split+'% shading, '+(100-split)+'% geometry'}/><button type="button" aria-pressed={crop} onClick={()=>setCrop(v=>!v)}>{crop?(es?'Vista completa':'Full view'):(es?'Ampliar relieve':'Inspect relief')}</button></div>
   <p role="status" className={s.status}>{pending?(es?'Cargando los dos renders…':'Loading both renders…'):pair.note[locale]}</p>
   {error&&<p role="alert" className={s.error}>{es?'No se pudo cargar la vista. Se conserva la comparación anterior.':'Unable to load this view. The last comparison is preserved.'} <button type="button" onClick={()=>{setError(false);setRetry(v=>v+1)}}>{es?'Reintentar':'Retry'}</button></p>}
  </div>
  <dl className={s.metrics}>
   <div><dt>{es?'Triángulos superficiales / plano':'Surface triangles / plane'}</dt><dd>{n(data.bumpTriangles)}</dd><small>{es?'Sin altura geométrica':'No geometric height'}</small></div>
   <div><dt>{es?'Triángulos superficiales / relieve':'Surface triangles / relief'}</dt><dd>{n(data.displacedTriangles)}</dd><small>{es?'Misma malla en híbrido':'Same mesh in hybrid'}</small></div>
   <div><dt>{es?'Altura pico a pico':'Peak-to-peak height'}</dt><dd>{n(data.observedReliefMm,2)} mm</dd><small>{es?'Medida en la malla calculada':'Measured on calculated mesh'}</small></div>
   <div><dt>{es?'Ancho del espécimen':'Specimen width'}</dt><dd>{n(data.sampleWidthM,2)} m</dd><small>{es?'Escala de escena':'Scene scale'}</small></div>
  </dl>
  <p className={s.note}>{es?`Mismo mapa de altura, color, rugosidad, encuadre y luz en cada pareja. Amplitud ilustrativa de ${n(data.heightAmplitudeMm,1)} mm; no es una medición física del adoquín. Renders de Cycles en CPU, no benchmark de GPU. No se añadió ningún canvas 3D.`:`Same height map, colour, roughness, framing and lighting in each pair. Illustrative ${n(data.heightAmplitudeMm,1)} mm amplitude, not a measured physical cobblestone. CPU Cycles renders, not a GPU benchmark. No new 3D canvas.`} {hybridAvailable&&(es?' La variante híbrida recupera únicamente la altura fina que la malla no representa.':' The hybrid variant restores only fine height detail missing from the mesh.')} <a href={data.assetUrl} target="_blank" rel="noreferrer">{data.assetTitle} · {data.author} / Poly Haven · CC0 ↗</a></p>
 </section>
}
