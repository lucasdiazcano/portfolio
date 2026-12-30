'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import Image from 'next/image';
import type {CaseLocale} from './caseRegistry';
import data from './generated/lightfieldFocus.json';
import {fetchLightField,lightFieldRows,prepareLightField,type LightFieldManifest} from './lightfieldFocus';
import s from './LightFieldFocusLab.module.css';
const manifest:LightFieldManifest=data;
const asset='/observable/lightfield-focus/';
const PRESETS=[{mm:341.3,es:'Objetivo',en:'Lens'},{mm:352.9,es:'Empuñadura',en:'Grip'},{mm:384.2,es:'Dial',en:'Dial'}] as const;
const references=[{mm:330,id:'near'},{mm:365,id:'mid'},{mm:400,id:'far'}] as const;
export function LightFieldFocusLab({locale}:{locale:CaseLocale}){
 const es=locale==='es',canvas=useRef<HTMLCanvasElement>(null),controller=useRef<AbortController|null>(null),alive=useRef(true);
 const [hydrated,setHydrated]=useState(false);
 const [bank,setBank]=useState<Uint8Array|null>(null),[mode,setMode]=useState<'idle'|'loading'|'loaded'|'error'>('idle'),[progress,setProgress]=useState(0),[focus,setFocus]=useState(365),[rendered,setRendered]=useState<number|null>(null),[showReference,setShowReference]=useState(false);
 const prepared=useMemo(()=>prepareLightField(manifest,focus),[focus]),reference=references.find(r=>r.mm===rendered),fmt=(v:number,k=1)=>v.toLocaleString(locale,{minimumFractionDigits:k,maximumFractionDigits:k});
 useEffect(()=>{alive.current=true;queueMicrotask(()=>{if(alive.current)setHydrated(true)});return()=>{alive.current=false;controller.current?.abort();controller.current=null}},[]);
 function close(){controller.current?.abort();controller.current=null;setBank(null);setRendered(null);setMode('idle');setProgress(0);setShowReference(false)}
 async function load(){controller.current?.abort();const request=new AbortController();controller.current=request;setProgress(0);setMode('loading');setRendered(null);setShowReference(false);
  try{const b=await fetchLightField(manifest,asset,request.signal,v=>{if(alive.current&&controller.current===request)setProgress(v)});if(alive.current&&controller.current===request){setBank(b);setMode('loaded')}}
  catch{if(alive.current&&controller.current===request&&!request.signal.aborted){setMode('error');setBank(null)}}}
 useEffect(()=>{if(!bank)return;const c=canvas.current?.getContext('2d');if(!c)return;const im=c.createImageData(manifest.width,manifest.height);let y=0,t=0;const draw=()=>{const end=Math.min(manifest.height,y+12);lightFieldRows(manifest,bank,prepared,im.data,y,end);y=end;if(y<manifest.height)t=window.setTimeout(draw,0);else{c.putImageData(im,0,0);setRendered(focus)}};t=window.setTimeout(draw,0);return()=>clearTimeout(t)},[bank,prepared,focus]);
 const busy=bank&&rendered!==focus;
 return <section id="lightfield-focus" aria-labelledby="lightfield-focus-title" className={s.section} data-lightfield-state={mode} data-lightfield-target={focus} data-lightfield-rendered={rendered??'pending'}>
 <header><p className={s.kicker}>SAE / {es?'REENFOQUE COMPUTACIONAL':'COMPUTATIONAL REFOCUS'}</p><h3 id="lightfield-focus-title">{es?'El enfoque después de capturar la luz.':'Focus after capturing the light.'}</h3><p>{es?'Una apertura circular se muestrea con 32 vistas nativas desde distintas posiciones de la pupila. Al alinear las vistas para una distancia de enfoque y sumarlas en luz lineal, cambia la nitidez de la imagen sin desenfocar una imagen plana.':'A circular aperture is sampled with 32 native views from different pupil positions. Aligning the views for a focus distance and summing them in linear light changes image sharpness without blurring a flat image.'}</p></header>
 {mode!=='loaded'?<div className={s.intro}><Image src={asset+'preview.webp'} unoptimized width={manifest.width} height={manifest.height} alt={es?'Vista calculada a 365 mm con pupila muestreada':'Computed 365 mm view with sampled pupil'}/><div>
 <p>{es?'Comparación opcional de campo de luz, cámara fija 72 mm, apertura circular equivalente f/2,8.':'Optional light-field comparison, fixed 72 mm camera, equivalent circular f/2.8 aperture.'} {manifest.width} × {manifest.height} px.</p>
 <button data-lightfield-load hidden={!hydrated} type="button" onClick={mode==='loading'?close:load}>{mode==='loading'?(es?'Cancelar carga':'Cancel loading'):mode==='error'?(es?'Reintentar la carga':'Retry loading'):(es?'Cargar campo de luz':'Load light field')} {mode!=='loading'&&'('+fmt(manifest.bytes/1e6)+' MB)'}</button>
 {mode==='loading'&&<p role="status">{es?'Cargando y verificando':'Loading and verifying'} · {Math.round(progress*100)}%</p>}
 {mode==='error'&&<p role="alert">{es?'No se pudo verificar el banco de pupila. Los renders de arriba siguen disponibles.':'Could not verify the pupil bank. The renders above remain available.'}</p>}
 </div></div>:<>
 <div className={s.controls}><label htmlFor="lightfield-distance">{es?'Distancia de enfoque':'Focus distance'} <output>{fmt(focus)} mm</output></label><input id="lightfield-distance" type="range" min={manifest.minMm} max={manifest.maxMm} step=".1" value={focus} aria-valuetext={fmt(focus)+' mm'} onChange={e=>{setFocus(+e.target.value);setShowReference(false)}}/><div className={s.buttons}>{PRESETS.map(p=><button type="button" key={p.mm} aria-pressed={focus===p.mm} onClick={()=>{setFocus(p.mm);setShowReference(false)}}>{p[locale]} · {fmt(p.mm)} mm</button>)}</div></div>
 <div className={s.comparison} data-two={showReference&&!!reference}><figure aria-busy={!!busy}><figcaption>{es?'Pupila muestreada · 32 vistas':'Sampled pupil · 32 views'} {rendered===null?'':fmt(rendered)+' mm'}{busy&&<small>{es?'Calculando nueva imagen…':'Computing new image…'}</small>}</figcaption><canvas ref={canvas} width={manifest.width} height={manifest.height} role="img" aria-label={es?'Reenfoque calculado en luz lineal desde vistas de pupila':'Refocus calculated in linear light from pupil views'}/></figure>
 {showReference&&reference&&<figure><figcaption>{es?'Referencia nativa Cycles · apertura circular':'Native Cycles reference · circular aperture'} · {reference.mm} mm</figcaption><Image unoptimized src={asset+'native-'+reference.id+'.webp'} width={manifest.width} height={manifest.height} alt={es?'Render nativo de referencia con profundidad de campo':'Native reference render with depth of field'}/></figure>}</div>
 <p className={s.note}>{es?'Compará tres distancias reservadas: la referencia es un render independiente de apertura circular, no parte del campo de luz.':'Compare three held-out distances: reference is an independent circular-aperture render, not part of the light field.'}</p>
 <div className={s.buttons}>{references.map(r=><button type="button" key={r.mm} aria-pressed={showReference&&focus===r.mm} onClick={()=>{setFocus(r.mm);setShowReference(true)}}>{r.mm} mm · {es?'A/B nativo':'Native A/B'}</button>)}<button type="button" onClick={close}>{es?'Liberar campo de luz':'Release light field'}</button></div>
 </>}
 <p className={s.note}>{es?'Aproximación de apertura muestreada: la cuantización logarítmica de 8 bits (radiancia lineal decodificada), la interpolación bilineal y el número finito de vistas pueden suavizar detalles o producir pequeñas imágenes fantasma. No equivale a trazado de rayos nuevo en cada distancia ni a una cámara real calibrada. Una única transformación de visualización se aplica después de la suma a todas las imágenes.':'Sampled-aperture approximation: 8-bit logarithmic quantization (decoded linear radiance), bilinear interpolation and finite view count can soften detail or produce slight ghosting. This is not fresh path tracing at every distance or a calibrated real camera. One fixed display transform is applied after the sum to every image.'} <a href={asset+'metrics.json'}>{es?'Evidencia y parámetros':'Evidence and parameters'}</a>.</p>
 <noscript><style>{'#lightfield-focus [data-lightfield-load]{display:none!important}'}</style><p className={s.note}>{es?'Vista estática y renders nativos arriba; el reenfoque requiere JavaScript.':'Static preview and native renders above; refocus requires JavaScript.'}</p></noscript>
 </section>
}
