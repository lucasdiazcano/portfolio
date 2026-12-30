'use client';

import {useEffect,useState} from 'react';
import Image from 'next/image';
import metrics from '../../../public/observable/feature-edges/metrics.json';
import exact from '../../../public/observable/feature-edges/exact-metrics.json';
import type {CaseLocale} from './caseRegistry';
import s from './FeatureEdgeLab.module.css';

const modes=['15','30','60','90','boundary','clay'] as const;
type Mode=typeof modes[number];
const methods=['sampled','visible','hidden'] as const;
type Method=typeof methods[number];
const src=(mode:string,method:Method='sampled')=>'/observable/feature-edges/'+(method==='sampled'||mode==='clay'||mode==='all'?mode:'exact-'+mode+'-'+method)+'.webp';
export function FeatureEdgeLab({locale}:{locale:CaseLocale}){
  const es=locale==='es', [mode,setMode]=useState<Mode>('30'),[requested,setRequested]=useState<Mode>('30');
  const [method,setMethod]=useState<Method>('sampled'),[requestedMethod,setRequestedMethod]=useState<Method>('sampled');
  const [failed,setFailed]=useState(false);
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    if(requested===mode&&requestedMethod===method)return;
    let alive=true;const image=new window.Image();
    const good=()=>{if(alive){setMode(requested);setMethod(requestedMethod);setFailed(false)}};
    const bad=()=>{if(alive)setFailed(true)};
    if(typeof image.decode==='function'){image.src=src(requested,requestedMethod);void image.decode().then(good,bad)}else{image.onload=good;image.onerror=bad;image.src=src(requested,requestedMethod)}
    return ()=>{alive=false;image.onload=null;image.onerror=null};
  },[requested,mode,retry,requestedMethod,method]);
  const count=mode==='boundary'?metrics.counts.boundary:mode==='clay'?0:metrics.features[mode];
  const visible=mode==='clay'?0:metrics.visibleSampledEdges[mode];
  const exactMode=mode==='clay'?null:exact.modes[mode];
  const pending=requested!==mode||requestedMethod!==method;
  const selected=mode==='boundary'?(es?'Bordes abiertos':'Open boundaries'):mode==='clay'?(es?'Sin líneas':'No lines'):(es?'Ángulo ≥ ':'Angle ≥ ')+mode+'°';
  const fmt=(n:number)=>n.toLocaleString(locale);
  return <section id="feature-edge-lab" tabIndex={-1} data-case-stop className={s.section} aria-labelledby="feature-edge-title" data-feature-mode={mode} data-feature-count={count} data-feature-visibility={method}>
    <header className={s.header}>
      <p>SAE / {es?'INSPECCIÓN DIFERENCIAL':'DIFFERENTIAL INSPECTION'}</p>
      <h2 id="feature-edge-title">{es?'La forma más allá de la triangulación.':'Shape beyond triangulation.'}</h2>
      <p>{es?'Las aristas internas que solo triangulan una superficie plana pueden ocultar su estructura. Compará la malla original con sus cambios de dirección geométrica, usando el ángulo real entre las normales de dos caras adyacentes.':'Internal edges that simply triangulate a flat surface can obscure its structure. Compare the original mesh with its geometric directional changes, using the actual angle between adjacent face normals.'}</p>
    </header>
    <div className={s.deck}>
      <div className={s.pair} aria-busy={pending&&!failed}>
        <figure><figcaption><span>01</span> {es?'Todas las aristas':'All edges'} <small>{fmt(metrics.edges)} · {fmt(metrics.visibleSampledEdges.all)} {es?'vis. muest.':'sampled vis.'}</small></figcaption><Image unoptimized src={src('all')} width={720} height={540} loading="lazy" alt={es?'Cámara original en arcilla opaca, con todas sus aristas visibles superpuestas':'Original camera in opaque clay with all visible mesh edges overlaid'}/></figure>
        <figure><figcaption><span>02</span> {selected} <small>{fmt(count)}{method!=='sampled'&&mode!=='clay'?' · '+(es?'analítico':'analytic'):''}</small></figcaption>
          <Image unoptimized src={src(mode,method)} width={720} height={540} loading="lazy" alt={mode==='clay'?(es?'Misma cámara de arcilla sin líneas.':'Same clay camera without lines.'):es?'Misma cámara y encuadre; '+selected+(method==='hidden'?', tramos visibles cian y ocultos ámbar discontinuo.':', tramos visibles, sin modificar la geometría.'):'Same camera and framing; '+selected.toLowerCase()+(method==='hidden'?', solid cyan visible intervals and dashed amber hidden intervals.':', visible intervals, with geometry unchanged.')}/>
        </figure>
      </div>
      <div className={s.controls}>
        <div><p className={s.label}>{es?'ÁNGULO DIEDRO ENTRE CARAS':'DIHEDRAL ANGLE BETWEEN FACES'}</p>
          <div className={s.buttons} data-feature-js role="group" aria-label={es?'Filtro de aristas':'Edge filter'}>{modes.map(m=><button key={m} type="button" data-feature-choice={m} aria-pressed={m===requested} onClick={()=>{setRequested(m);setFailed(false)}}>{m==='boundary'?(es?'Abiertas':'Open'):m==='clay'?(es?'Arcilla':'Clay'):'≥ '+m+'°'}</button>)}</div>
          <p className={s.label}>{es?'VISIBILIDAD DE LAS ARISTAS':'EDGE VISIBILITY'}</p>
          <div className={s.buttons} data-feature-js role="group" aria-label={es?'Método de visibilidad':'Visibility method'}>{methods.map(m=><button type="button" key={m} data-feature-visibility-choice={m} disabled={requested==='clay'} aria-pressed={m===requestedMethod} onClick={()=>{setRequestedMethod(m);setFailed(false)}}>{m==='sampled'?(es?'Muestreada':'Sampled'):m==='visible'?(es?'Analítica':'Analytic'):(es?'Ver ocultas':'Reveal hidden')}</button>)}</div>
          <p className={s.note}>{method==='sampled'?(es?'Cian: aristas del filtro (trazos más gruesos para legibilidad). Ámbar: bordes con una sola cara. La prueba de profundidad muestreada omite líneas ocultas.':'Cyan: filtered edges (thicker strokes for readability). Amber: edges with a single face. Sampled depth testing suppresses hidden lines.'):(es?'Cian continuo: tramos visibles. Ámbar discontinuo: tramos detrás de la geometría opaca, solo en Ver ocultas. El cálculo recorta cada arista contra triángulos proyectados, no contra píxeles.':'Solid cyan: visible intervals. Dashed amber: intervals behind opaque geometry, only in Reveal hidden. The calculation clips each edge against projected triangles, not pixels.')}</p>
          {method!=='sampled'&&mode!=='clay'&&<div className={s.exactLegend}><span><i/>{es?'Visible':'Visible'}</span>{method==='hidden'&&<span><i/>{es?'Oculta':'Hidden'}</span>}</div>}

        </div>
        <div className={s.readout} aria-live="polite"><strong>{fmt(count)}</strong><span>{es?'aristas en toda la malla':'edges in the full mesh'}</span><div className={s.bar} aria-hidden="true"><i style={{width:100*count/metrics.edges+'%'}}/></div><small>{(100*count/metrics.edges).toLocaleString(locale,{minimumFractionDigits:1,maximumFractionDigits:1})}% {es?'del total':'of total'} {method==='sampled'&&<>· {fmt(visible)} {es?'con muestras visibles':'with visible samples'}</>}</small></div>
      </div>
      {pending&&!failed&&<p role="status" className={s.feedback}>{es?'Cargando la vista calculada…':'Loading the computed view…'}</p>}
      {failed&&<p role="alert" className={s.feedback}>{es?'No se pudo cargar la vista; se conserva la anterior.':'Could not load that view; the previous view remains.'} <button type="button" onClick={()=>{setFailed(false);setRetry(n=>n+1)}}>{es?'Reintentar':'Retry'}</button></p>}
      {method!=='sampled'&&exactMode&&<div className={s.exactStats} aria-live="polite" data-exact-visible-length={exactMode.visibleLengthM} data-exact-total-length={exactMode.totalLengthM} data-exact-visible-count={exactMode.visible}>
        <div><span>{es?'Longitud visible · 3D':'Visible length · 3D'}</span><strong>{(100*exactMode.visibleLengthM/exactMode.totalLengthM).toLocaleString(locale,{maximumFractionDigits:2})}%</strong><div className={s.lengthBar}><i style={{width:100*exactMode.visibleLengthM/exactMode.totalLengthM+'%'}}/></div><small>{(exactMode.visibleLengthM*1000).toLocaleString(locale,{maximumFractionDigits:1})} / {(exactMode.totalLengthM*1000).toLocaleString(locale,{maximumFractionDigits:1})} mm</small></div>
        <div><span>{es?'Aristas con algún tramo visible':'Edges with any visible interval'}</span><strong>{fmt(exactMode.visible)}</strong><small>{fmt(exactMode.partial)} {es?'parciales':'partial'} · {fmt(exactMode.hidden)} {es?'totalmente ocultas':'fully hidden'}</small></div>
        <p>{es?'Longitudes 3D de aristas originales, no longitud proyectada ni cobertura en pantalla. Cuenta como visible cualquier tramo por encima de la tolerancia numérica. Una arista totalmente tapada no aporta longitud visible. La arcilla trata todo el modelo como opaco, incluido el vidrio.':'Original 3D edge lengths, not projected length or screen coverage. Any interval above numerical tolerance counts as visible. A fully occluded edge adds no visible length. The clay treats every surface as opaque, including glass.'}</p>
      </div>}
      <dl className={s.stats}>
        <div><dt>{es?'Triángulos originales':'Original triangles'}</dt><dd>{fmt(metrics.triangles)}</dd></div>
        <div><dt>{es?'Aristas de dos caras':'Two-face edges'}</dt><dd>{fmt(metrics.counts.paired)}</dd></div>
        <div><dt>{es?'Bordes abiertos':'Open boundaries'}</dt><dd>{fmt(metrics.counts.boundary)}</dd></div>
        <div><dt>{es?'Aristas no-manifold':'Non-manifold edges'}</dt><dd>{fmt(metrics.counts.nonmanifold)}</dd></div>
      </dl>
    </div>
    <p className={s.foot}>{es?'Activo público GLB original, 29 mallas separadas; posiciones coincidentes cuantizadas a 1 µm dentro de cada malla. Arcilla opaca y cámara ortográfica, superposición con prueba de profundidad muestreada. El umbral incluye una tolerancia de 0,000001°. El modo analítico recorta intervalos con tolerancia de profundidad de 1 µm. Los trazos se rasterizan para lectura, sin alterar la geometría. La detección es geométrica: no mide curvatura continua ni un defecto de fabricación.':'Original public GLB, 29 separate meshes; coincident positions quantized to 1 µm within each mesh. Opaque clay and orthographic camera, overlay with sampled depth testing. The threshold includes a tolerance of 0.000001°. Analytic mode clips intervals using a 1 µm depth tolerance. Strokes are rasterized for display, without altering geometry. This geometric detection does not measure continuous curvature or manufacturing defects.'} <a href="/observable/feature-edges/metrics.json">{es?'Datos verificables':'Verifiable data'} ↗</a> · <a href="/observable/feature-edges/exact-metrics.json">{es?'Visibilidad analítica':'Analytic visibility'} ↗</a>.</p>
    <noscript><style>{'#feature-edge-lab [data-feature-js]{display:none!important}'}</style><p>{es?'Las dos comparaciones iniciales se conservan; el selector requiere JavaScript.':'Both initial comparisons remain available; the selector requires JavaScript.'}</p></noscript>
  </section>
}
