'use client';
import {useEffect,useRef,useState} from 'react';
import Image from 'next/image';
import type {CaseLocale} from './caseRegistry';
import manifest from './generated/lightMix.json';
import {fetchLightMix,renderLightMix,LIGHT_MIX_WIDTH,LIGHT_MIX_HEIGHT,type LightMixStats} from './sceneLinearLightMix';
import s from './SceneLinearRelight.module.css';

export function SceneLinearRelight({locale}:{locale:CaseLocale}){
 const es=locale==='es',[state,setState]=useState<'idle'|'loading'|'ready'|'error'>('idle'),[weight,setWeight]=useState(50),[stats,setStats]=useState<(LightMixStats&{paintMs:number})|null>(null);
 const basis=useRef<Float32Array|null>(null),controller=useRef<AbortController|null>(null),canvas=useRef<HTMLCanvasElement>(null),pixels=useRef<ImageData|null>(null);
 useEffect(()=>()=>{controller.current?.abort();basis.current=null;pixels.current=null},[]);
 useEffect(()=>{
  if(state!=='ready'||!canvas.current||!basis.current)return;
  const c=canvas.current,data=basis.current,ctx=c.getContext('2d');if(!ctx){const ticket=requestAnimationFrame(()=>{basis.current=null;setState('error')});return ()=>cancelAnimationFrame(ticket);}
  const image=pixels.current??ctx.createImageData(LIGHT_MIX_WIDTH,LIGHT_MIX_HEIGHT);pixels.current=image;
  // One coalesced display update per requested slider state, no animation loop.
  const ticket=requestAnimationFrame(()=>{const start=performance.now(),next=renderLightMix(data,weight,manifest.exposure,image.data);ctx.putImageData(image,0,0);setStats({...next,paintMs:performance.now()-start})});
  return ()=>cancelAnimationFrame(ticket);
 },[state,weight]);
 const activate=async()=>{
  if(state==='loading'||state==='ready')return;
  controller.current?.abort();
  const own=new AbortController();controller.current=own;setState('loading');setWeight(50);setStats(null);
  try{const data=await fetchLightMix(manifest,own.signal,state==='error');if(own.signal.aborted)return;basis.current=data;setState('ready')}
  catch{if(!own.signal.aborted)setState('error')}
  finally{if(controller.current===own)controller.current=null}
 };
 const close=()=>{controller.current?.abort();controller.current=null;basis.current=null;pixels.current=null;setStats(null);setWeight(50);setState('idle')};
 const number=(n:number,d=2)=>n.toLocaleString(locale,{minimumFractionDigits:d,maximumFractionDigits:d});
 const active=state==='ready',painted=active&&stats!==null;
 return <section id="scene-linear-relight" tabIndex={-1} data-case-stop data-light-mix-state={state} data-light-mix-weight={weight} data-light-mix-painted={painted} data-light-mix-rendered={stats?.leftPercent??''} data-light-mix-mean={stats?.meanSceneLinear??''} data-light-mix-clipped={stats?.clippedFraction??''} data-light-mix-paint-ms={stats?.paintMs??''} className={s.section} aria-labelledby="scene-linear-relight-title">
  <header><p className={s.tag}>SAE / {es?'TRANSPORTE LINEAL DE LUZ':'LINEAR LIGHT TRANSPORT'}</p><h3 id="scene-linear-relight-title">{es?'Dos luces, una misma escena.':'Two lights, one scene.'}</h3><p>{es?'Redistribuí la potencia entre dos luces de área fijas. La cámara, los materiales y el entorno permanecen iguales. Cada base de luz se renderizó por separado en Cycles y se suma antes de convertir el color para pantalla.':'Redistribute power between two fixed area lights. The camera, materials and environment remain unchanged. Each light basis was rendered separately in Cycles and summed before converting color for display.'}</p></header>
  <div className={s.deck}>
   <div className={s.visual}>
    <div className={s.frame}>
     <Image src="/observable/light-mix/preview.webp" width={480} height={360} loading="lazy" unoptimized sizes="(max-width:760px) 90vw, 55vw" alt={es?'Vista equilibrada precalculada, dos luces de área fijas de cinco vatios cada una.':'Precomputed balanced view, two fixed five-watt area lights.'} aria-hidden={painted} className={painted?s.hidden:undefined}/>
     {active&&<canvas ref={canvas} width={LIGHT_MIX_WIDTH} height={LIGHT_MIX_HEIGHT} role="img" aria-label={es?'Render combinado en luz lineal de la cámara, '+(stats?.leftPercent??weight)+' por ciento de potencia izquierda.':'Scene-linear combined render of the camera, '+(stats?.leftPercent??weight)+' percent left power.'} className={painted?s.painted:undefined}/>}
    </div>
    <p className={s.caption}>{painted?(es?'Composición local · 480 × 360 · exposición fija':'Local composition · 480 × 360 · fixed exposure'):(es?'Vista previa equilibrada · calculada desde las bases':'Balanced preview · computed from the light bases')}</p>
   </div>
   <div className={s.panel}>
    <div className={s.power} aria-label={es?'Potencia de cada luz de área':'Power of each area light'}>
     <div><span>{es?'Izquierda · −55°':'Left · −55°'}</span><strong>{number(weight/10,1)} W</strong><i><b style={{width:weight+'%'}}/></i></div>
     <div><span>{es?'Derecha · +55°':'Right · +55°'}</span><strong>{number((100-weight)/10,1)} W</strong><i><b style={{width:100-weight+'%'}}/></i></div>
    </div>
    <p className={s.total}>{es?'Potencia total de las luces principales:':'Total key-light power:'} <b>10 W</b></p>
    {active?<div className={s.interactive} data-light-mix-js>
      <label className={s.slider}>{es?'Potencia de la luz izquierda':'Left-light power'} <output>{weight}%</output><input aria-label={es?'Potencia de la luz izquierda':'Left-light power'} aria-valuetext={weight+'%'} type="range" min="0" max="100" step="1" value={weight} onChange={e=>setWeight(+e.target.value)}/></label>
      <div className={s.presets} role="group" aria-label={es?'Mezclas de luz':'Light mixes'}>{[100,50,0].map(v=><button type="button" key={v} data-light-mix-preset={v} aria-label={v===50?(es?'Equilibrada 50/50':'Balanced 50/50'):undefined} aria-pressed={weight===v} onClick={()=>setWeight(v)}>{v===100?(es?'Izquierda':'Left'):v===50?'50/50':(es?'Derecha':'Right')}</button>)}</div>
      <button type="button" className={s.close} onClick={close}>{es?'Cerrar mezcla':'Close mixer'}</button>
    </div>:<div className={s.interactive} data-light-mix-js>
      <p>{es?'La mezcla se calcula en este dispositivo. Carga única de las bases:':'The mix is calculated on this device. One-time basis load:'} {number(manifest.bytes/1e6,2)} MB.</p>
      {state==='loading'?<><p role="status">{es?'Verificando y cargando las bases…':'Verifying and loading the bases…'}</p><button type="button" onClick={close}>{es?'Cancelar':'Cancel'}</button></>:<>{state==='error'&&<p role="alert">{es?'No se pudieron verificar las bases. Se conserva la vista previa.':'The light bases could not be verified. The preview remains available.'}</p>}<button type="button" className={s.activate} data-light-mix-activate onClick={activate}>{state==='error'?(es?'Reintentar':'Retry'):(es?'Activar mezcla lineal':'Activate linear mixer')}</button></>}
    </div>}
    {stats&&<dl className={s.stats} aria-live="polite"><div><dt>{es?'Media Y lineal de escena':'Mean scene-linear Y'}</dt><dd>{number(stats.meanSceneLinear,4)}</dd></div><div><dt>{es?'Píxeles recortados a sRGB':'Pixels clipped to sRGB'}</dt><dd>{number(stats.clippedFraction*100,2)}%</dd></div></dl>}
    <p className={s.note}>{es?'La media Y es una unidad numérica renderizada, no lux. Los píxeles recortados son aquellos con algún canal superior a 1 después del mapeo.':'Mean Y is a numeric render quantity, not lux. Clipped pixels have at least one channel above 1 after tone mapping.'}</p>
   </div>
  </div>
  <p className={s.formula}>L = A + w L<sub>−55°</sub> + (1 − w) L<sub>+55°</sub></p>
  <p className={s.note}>{es?'A contiene el entorno, la luz de relleno y la de contorno. Las dos luces principales están fijas; no se simula una única luz girando. Bases de radiancia en float16, mezcla en valores lineales, exposición constante ×':'A contains the environment, fill and rim lights. The two key lights are fixed; this is not a single rotating light. Float16 radiance bases, scene-linear mixing, constant exposure ×'}{number(manifest.exposure,2)}{es?', compresión de rango por luminancia tipo Reinhard y transferencia sRGB. No usa AgX ni mezcla imágenes ya comprimidas. Imágenes con ruido de muestreo finito.':', luminance Reinhard-style range compression and sRGB transfer. Not AgX or mixing display-compressed images. Images contain finite sampling noise.'} <a href="/observable/light-mix/metrics.json">{es?'Datos y verificación':'Data and verification'} ↗</a>. <a href="https://doi.org/10.1145/344779.344855">Debevec et al. (2000) ↗</a>.</p>
  <p className={s.note}>{es?'Verificación independiente: dos renders directos al 25% y 75% de potencia izquierda. RMSE de códigos sRGB: '+number(manifest.reference['0.25'].displayRmseCodes)+' y '+number(manifest.reference['0.75'].displayRmseCodes)+' / 255; el ruido de Monte Carlo no permite afirmar igualdad píxel a píxel.':'Independent verification: two direct renders at 25% and 75% left power. sRGB-code RMSE: '+number(manifest.reference['0.25'].displayRmseCodes)+' and '+number(manifest.reference['0.75'].displayRmseCodes)+' / 255; Monte Carlo noise prevents a pixel-identical claim.'} <a href="/observable/light-mix/validation.webp">{es?'Ver comparación con Cycles':'View Cycles comparison'} ↗</a>.</p>
  <noscript><style>{'#scene-linear-relight [data-light-mix-js]{display:none!important}'}</style><p className={s.note}>{es?'Vista equilibrada fija disponible sin JavaScript.':'Fixed balanced preview available without JavaScript.'}</p></noscript>
 </section>;
}
