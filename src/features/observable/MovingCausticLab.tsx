'use client';
import {useEffect,useId,useRef,useState} from 'react';
import Image from 'next/image';
import type {CaseLocale} from './caseRegistry';
import {frameAtTime,seekTime,physicalTime,MOTION_FRAMES} from './movingCausticClock';
import data from './generated/movingCausticEvidence.json';
import s from './MovingCausticLab.module.css';

const base='/observable/caustic-motion/';
export function MovingCausticLab({locale}:{locale:CaseLocale}){
 const es=locale==='es',id=useId(),media=useRef<HTMLDivElement>(null),video=useRef<HTMLVideoElement>(null);
 const [loaded,setLoaded]=useState(false),[flat,setFlat]=useState(false),[playing,setPlaying]=useState(false),[error,setError]=useState(false),[frame,setFrame]=useState(0);
 const pending=useRef<{frame:number;play:boolean}|null>(null);
 const actual=data.frameMetrics[frame],stats=flat?{deposited:data.flatExpected,cv:0,p95:data.flatExpected}:actual;
 const pause=()=>{video.current?.pause();setPlaying(false);if(pending.current)pending.current.play=false;};
 const playback=(v:HTMLVideoElement)=>{void v.play().catch(()=>{setPlaying(false);setError(true);});};
 const activate=(target:number,play:boolean)=>{
  setError(false);setFlat(false);pending.current={frame:target,play};
  if(!loaded){setLoaded(true);return;}
  const v=video.current;
  if(v&&v.readyState>=1){v.currentTime=seekTime(target);pending.current=null;if(play)playback(v);else v.pause();}
 };
 const ready=()=>{
  const v=video.current,request=pending.current;
  if(!v||!request)return;
  v.currentTime=seekTime(request.frame);pending.current=null;
  if(request.play)playback(v);
 };
 const toggle=()=>{
  if(playing){pause();return;}
  const v=video.current;
  if(v&&loaded&&!flat&&!error&&v.readyState>=1&&!v.ended){playback(v);return;}
  activate(v?.ended||frame===MOTION_FRAMES-1?0:frame,true);
 };
 const seek=(target:number)=>{
  pause();activate(target,false);
 };
 const showFlat=(want:boolean)=>{pause();setFlat(want);};
 const retry=()=>{pause();setError(false);pending.current={frame,play:false};video.current?.load();};
 useEffect(()=>{
   const el=media.current;if(!el)return;
   const stop=()=>{video.current?.pause();if(pending.current)pending.current.play=false;};
   const visibility=()=>{if(document.hidden)stop();};
   document.addEventListener('visibilitychange',visibility);
   const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{if(entries.some(e=>!e.isIntersecting))stop();},{threshold:0});
   observer?.observe(el);
   return()=>{observer?.disconnect();document.removeEventListener('visibilitychange',visibility);stop();};
 },[]);
 useEffect(()=>{
   const v=video.current;if(!loaded||!v||!v.requestVideoFrameCallback)return;
   let alive=true,handle=0;
   const step:VideoFrameRequestCallback=(_now,meta)=>{if(!alive)return;setFrame(frameAtTime(meta.mediaTime));handle=v.requestVideoFrameCallback(step);};
   handle=v.requestVideoFrameCallback(step);
   return()=>{alive=false;v.cancelVideoFrameCallback(handle);};
 },[loaded]);
 const num=(value:number,n=2)=>value.toLocaleString(locale,{minimumFractionDigits:n,maximumFractionDigits:n});
 const nativeUpdate=()=>{const v=video.current;if(v&&!v.requestVideoFrameCallback&&v.readyState>=2)setFrame(frameAtTime(v.currentTime));};
 return <section id="moving-caustic-lab" tabIndex={-1} className={s.root} aria-labelledby="moving-caustic-title" data-moving-frame={frame} data-moving-surface={flat?'flat':'ripple'} data-moving-loaded={loaded}>
   <header className={s.head}><p className={s.kicker}>MATTER / {es?'CÁUSTICAS EN MOVIMIENTO':'MOVING CAUSTICS'}</p><h2 id="moving-caustic-title">{es?'La luz viaja sobre el fondo.':'Light travels across the floor.'}</h2><p>{es?'Cada región luminosa proviene de rayos refractados por ocho ondas de gravedad y capilaridad. Mirá cómo las regiones intensas se contraen y se desplazan sobre el mismo mosaico inmóvil.':'Every bright fold comes from rays refracted by eight gravity–capillary waves. Watch the intense regions contract and travel across the same stationary tiled receiver.'}</p></header>
   <div className={s.stage}>
    <figure className={s.receiver}>
      <figcaption><span>{flat?(es?'SUPERFICIE PLANA · CONTROL':'FLAT SURFACE · CONTROL'):(es?'ONDAS · 24 CM DE PROFUNDIDAD':'WAVES · 24 CM DEPTH')}</span><span>16 × 16 cm</span></figcaption>
      <div className={s.media} ref={media}>
        {(!loaded||flat||error)&&<Image unoptimized src={base+(flat?'flat.png':'poster.png')} width={data.size} height={data.size} alt={flat?(es?'Mismo mosaico de cerámica, bajo luz uniforme con agua plana.':'Same ceramic tiling, under uniform light through flat water.'):(es?'Cáusticas refractivas calculadas sobre un mosaico de cerámica.':'Computed refractive caustics on ceramic tiling.')} loading="lazy"/>}
        {loaded&&<video ref={video} src={base+data.video.file} preload="metadata" playsInline muted poster={base+'poster.png'} hidden={flat||error} aria-label={es?'Animación calculada de cáusticas en el agua':'Computed moving water caustic animation'} onLoadedMetadata={ready} onTimeUpdate={nativeUpdate} onSeeked={nativeUpdate} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)} onError={()=>{setPlaying(false);setError(true);}}/>}
      </div>
      <div className={s.transport} data-motion-js>
       <button type="button" aria-pressed={playing} onClick={toggle} disabled={flat||error}>{playing?(es?'Pausar':'Pause'):(es?'Reproducir':'Play')}</button>
       <label htmlFor={id+'frame'}>{es?'Fotograma':'Frame'} <output>{frame+1} / {MOTION_FRAMES}</output></label>
       <input id={id+'frame'} type="range" min={0} max={MOTION_FRAMES-1} step={1} value={frame} disabled={flat||error} aria-valuetext={es?'Fotograma '+(frame+1)+', '+num(physicalTime(frame),3)+' segundos físicos':'Frame '+(frame+1)+', '+num(physicalTime(frame),3)+' physical seconds'} onChange={e=>seek(Number(e.currentTarget.value))}/>
      </div>
      {error&&<div className={s.status} role="alert">{es?'No se pudo cargar el movimiento. El fotograma calculado sigue disponible.':'Motion could not be loaded. The computed still remains available.'} <button type="button" onClick={retry}>{es?'Reintentar':'Retry'}</button></div>}
    </figure>
    <aside className={s.info}>
      <p className={s.kicker}>{es?'EXPOSICIÓN FIJA':'FIXED EXPOSURE'}</p>
      <div className={s.modes} data-motion-js role="group" aria-label={es?'Superficie de control':'Control surface'}><button type="button" aria-pressed={!flat} onClick={()=>showFlat(false)}>{es?'Ondulada':'Rippled'}</button><button type="button" aria-pressed={flat} onClick={()=>showFlat(true)}>{es?'Plana':'Flat'}</button></div>
      <figure className={s.reference}><Image unoptimized src={base+'flat.png'} width={data.size} height={data.size} loading="lazy" alt={es?'Referencia de la superficie plana con idéntico mosaico e iluminación.':'Flat-water reference with identical tiling and lighting.'}/><figcaption>{es?'Control plano · mismo material':'Flat control · same material'}</figcaption></figure>
      <dl className={s.metrics} aria-live={playing?'off':'polite'}>
       <div><dt>{es?'Tiempo físico':'Physical time'}</dt><dd>{flat?'—':num(physicalTime(frame),3)+' s'}</dd></div>
       <div><dt>{es?'Energía media recibida':'Mean energy delivered'}</dt><dd>{num(stats.deposited*100,2)}%</dd></div>
       <div><dt>{es?'Irradiancia P95':'Irradiance P95'}</dt><dd>{num(stats.p95)}× E₀</dd></div>
       <div><dt>{es?'Variación espacial (CV)':'Spatial variation (CV)'}</dt><dd>{num(stats.cv*100,1)}%</dd></div>
      </dl>
      <p className={s.note}>{es?'96 fotogramas calculados, a 24 FPS: tiempo físico 10× más lento. Sin interpolar imágenes ni repetir en bucle. Variación y percentil medidos sobre la irradiancia lineal, antes del color de la cerámica.':'96 computed frames, at 24 FPS: physical time slowed 10×. No frame interpolation or loop. Variation and percentile measured from linear irradiance before ceramic colour.'}</p>
    </aside>
   </div>
   <p className={s.note}>{es?'Vista perpendicular del receptor ideal, con agua pura y un disco solar finito. Refracción de Snell, Fresnel y absorción por trayectoria, con más de dos millones de rayos por fotograma. Ondas lineales prescritas, no simulación Navier–Stokes. Material difuso original, exposición fija; no hay una fotografía, ni una superficie de visión aire–agua, ni caústicas espectrales de color.':'Perpendicular view of the ideal receiver, with pure water and a finite solar disk. Snell refraction, Fresnel and path absorption, using over two million rays per frame. Prescribed linear waves, not a Navier–Stokes simulation. Original diffuse material, fixed exposure; not a photograph, air–water viewing surface, or spectral colour caustics.'} <a href={base+'metrics.json'}>{es?'Datos y método':'Data and method'} ↗</a></p>
   <noscript><style>{'#moving-caustic-lab [data-motion-js]{display:none!important}'}</style><p className={s.note}>{es?'Fotograma y control estáticos; habilitá JavaScript para reproducir.':'Computed still and flat control; JavaScript enables playback.'}</p></noscript>
 </section>
}
