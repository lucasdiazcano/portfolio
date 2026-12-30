'use client';

import {useEffect,useState} from 'react';
import Image from 'next/image';
import metrics from '../../../public/observable/feature-edges/metrics.json';
import type {CaseLocale} from './caseRegistry';
import s from './FeatureEdgeLab.module.css';

const modes=['15','30','60','90','boundary','clay'] as const;
type Mode=typeof modes[number];
const src=(mode:string)=>'/observable/feature-edges/'+mode+'.webp';
export function FeatureEdgeLab({locale}:{locale:CaseLocale}){
  const es=locale==='es', [mode,setMode]=useState<Mode>('30'),[requested,setRequested]=useState<Mode>('30');
  const [failed,setFailed]=useState<Mode|null>(null);
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    if(requested===mode)return;
    let alive=true;const image=new window.Image();
    const good=()=>{if(alive){setMode(requested);setFailed(null)}};
    const bad=()=>{if(alive)setFailed(requested)};
    if(typeof image.decode==='function'){image.src=src(requested);void image.decode().then(good,bad)}else{image.onload=good;image.onerror=bad;image.src=src(requested)}
    return ()=>{alive=false;image.onload=null;image.onerror=null};
  },[requested,mode,retry]);
  const count=mode==='boundary'?metrics.counts.boundary:mode==='clay'?0:metrics.features[mode];
  const visible=mode==='clay'?0:metrics.visibleSampledEdges[mode];
  const selected=mode==='boundary'?(es?'Bordes abiertos':'Open boundaries'):mode==='clay'?(es?'Sin líneas':'No lines'):(es?'Ángulo ≥ ':'Angle ≥ ')+mode+'°';
  const fmt=(n:number)=>n.toLocaleString(locale);
  return <section id="feature-edge-lab" tabIndex={-1} data-case-stop className={s.section} aria-labelledby="feature-edge-title" data-feature-mode={mode} data-feature-count={count}>
    <header className={s.header}>
      <p>SAE / {es?'INSPECCIÓN DIFERENCIAL':'DIFFERENTIAL INSPECTION'}</p>
      <h2 id="feature-edge-title">{es?'La forma más allá de la triangulación.':'Shape beyond triangulation.'}</h2>
      <p>{es?'Las aristas internas que solo triangulan una superficie plana pueden ocultar su estructura. Compará la malla original con sus cambios de dirección geométrica, usando el ángulo real entre las normales de dos caras adyacentes.':'Internal edges that simply triangulate a flat surface can obscure its structure. Compare the original mesh with its geometric directional changes, using the actual angle between adjacent face normals.'}</p>
    </header>
    <div className={s.deck}>
      <div className={s.pair} aria-busy={requested!==mode&&!failed}>
        <figure><figcaption><span>01</span> {es?'Todas las aristas':'All edges'} <small>{fmt(metrics.edges)} · {fmt(metrics.visibleSampledEdges.all)} vis.</small></figcaption><Image unoptimized src={src('all')} width={720} height={540} loading="lazy" alt={es?'Cámara original en arcilla opaca, con todas sus aristas visibles superpuestas':'Original camera in opaque clay with all visible mesh edges overlaid'}/></figure>
        <figure><figcaption><span>02</span> {selected} <small>{fmt(count)}</small></figcaption>
          <Image unoptimized src={src(mode)} width={720} height={540} loading="lazy" alt={es?'Misma cámara y encuadre; '+selected+' visibles, sin modificar la geometría.':'Same camera and framing; visible '+selected.toLowerCase()+', with geometry unchanged.'}/>
        </figure>
      </div>
      <div className={s.controls}>
        <div><p className={s.label}>{es?'ÁNGULO DIEDRO ENTRE CARAS':'DIHEDRAL ANGLE BETWEEN FACES'}</p>
          <div className={s.buttons} data-feature-js role="group" aria-label={es?'Filtro de aristas':'Edge filter'}>{modes.map(m=><button key={m} type="button" data-feature-choice={m} aria-pressed={m===requested} onClick={()=>{setRequested(m);setFailed(null)}}>{m==='boundary'?(es?'Abiertas':'Open'):m==='clay'?(es?'Arcilla':'Clay'):'≥ '+m+'°'}</button>)}</div>
          <p className={s.note}>{es?'Cian: aristas del filtro (trazos más gruesos para legibilidad). Ámbar: bordes con una sola cara. La prueba de profundidad omite las líneas ocultas; los conteos incluyen toda la geometría, también detrás del objeto.':'Cyan: filtered edges (thicker strokes for readability). Amber: edges with a single face. Depth testing suppresses hidden lines; totals include all geometry, including parts behind the specimen.'}</p>
        </div>
        <div className={s.readout} aria-live="polite"><strong>{fmt(count)}</strong><span>{es?'aristas en toda la malla':'edges in the full mesh'}</span><div className={s.bar} aria-hidden="true"><i style={{width:100*count/metrics.edges+'%'}}/></div><small>{(100*count/metrics.edges).toLocaleString(locale,{minimumFractionDigits:1,maximumFractionDigits:1})}% {es?'del total':'of total'} · {fmt(visible)} {es?'con muestras visibles':'with visible samples'}</small></div>
      </div>
      {requested!==mode&&!failed&&<p role="status" className={s.feedback}>{es?'Cargando la vista calculada…':'Loading the computed view…'}</p>}
      {failed&&<p role="alert" className={s.feedback}>{es?'No se pudo cargar la vista; se conserva la anterior.':'Could not load that view; the previous view remains.'} <button type="button" onClick={()=>{setFailed(null);setRetry(n=>n+1)}}>{es?'Reintentar':'Retry'}</button></p>}
      <dl className={s.stats}>
        <div><dt>{es?'Triángulos originales':'Original triangles'}</dt><dd>{fmt(metrics.triangles)}</dd></div>
        <div><dt>{es?'Aristas de dos caras':'Two-face edges'}</dt><dd>{fmt(metrics.counts.paired)}</dd></div>
        <div><dt>{es?'Bordes abiertos':'Open boundaries'}</dt><dd>{fmt(metrics.counts.boundary)}</dd></div>
        <div><dt>{es?'Aristas no-manifold':'Non-manifold edges'}</dt><dd>{fmt(metrics.counts.nonmanifold)}</dd></div>
      </dl>
    </div>
    <p className={s.foot}>{es?'Activo público GLB original, 29 mallas separadas; posiciones coincidentes cuantizadas a 1 µm dentro de cada malla. Arcilla opaca y cámara ortográfica, superposición con prueba de profundidad muestreada. El umbral incluye una tolerancia de 0,000001°. La detección es geométrica: no mide curvatura continua ni un defecto de fabricación.':'Original public GLB, 29 separate meshes; coincident positions quantized to 1 µm within each mesh. Opaque clay and orthographic camera, overlay with sampled depth testing. The threshold includes a tolerance of 0.000001°. This geometric detection does not measure continuous curvature or manufacturing defects.'} <a href="/observable/feature-edges/metrics.json">{es?'Datos verificables':'Verifiable data'} ↗</a>.</p>
    <noscript><style>{'#feature-edge-lab [data-feature-js]{display:none!important}'}</style><p>{es?'Las dos comparaciones iniciales se conservan; el selector requiere JavaScript.':'Both initial comparisons remain available; the selector requires JavaScript.'}</p></noscript>
  </section>
}
