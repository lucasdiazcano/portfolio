'use client';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import Image from 'next/image';
import { heatCamera,heatVolumeProjection,heatSource,endTime,sigma0,type HeatMode } from './heatWitness';
import type { CaseLocale } from './caseRegistry';
import s from './HeatWitness.module.css';
import { renderHeatVolume } from './heatVolumeRender';

const modes:HeatMode[]=['isotropic','anisotropic','diagonal'];
const labels={isotropic:['Isotrópica','Isotropic'],anisotropic:['Tensor completo','Full tensor'],diagonal:['Diagonal solamente','Diagonal only']} as const;
type HeatFrame={mode:HeatMode;t:number;es:boolean;yaw:number;pitch:number;showFlux:boolean;playing:boolean};
const titleFor=(mode:HeatMode,es:boolean)=>labels[mode][es?0:1];
function HeatCanvas({mode,t,es,yaw,pitch,showFlux,playing}:HeatFrame){
 const canvas=useRef<HTMLCanvasElement>(null),[width,setWidth]=useState(448),[near,setNear]=useState(false);
 const description=es?`Proyección térmica: ${titleFor(mode,es)}`:`Heat projection: ${titleFor(mode,es)}`;
 useEffect(()=>{
  const element=canvas.current;if(!element)return;
  const resize=()=>{const next=Math.max(160,Math.min(900,Math.round(element.getBoundingClientRect().width-2)));setWidth(w=>Math.abs(w-next)>4?next:w);};
  resize();
  const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(resize);observer?.observe(element);
  if(typeof IntersectionObserver==='undefined'){const fallback=requestAnimationFrame(()=>setNear(true));return()=>{cancelAnimationFrame(fallback);observer?.disconnect();};}
  const visibility=new IntersectionObserver(([entry])=>setNear(entry.isIntersecting),{rootMargin:'120px'});
  visibility.observe(element);
  return()=>{observer?.disconnect();visibility.disconnect();};
 },[]);
 useEffect(()=>{
  const element=canvas.current;if(!element||!near)return;
  const context=element.getContext('2d');if(!context)return;
  const paint=(pixels:number)=>{
   const height=Math.round(pixels*324/448);
   if(element.width!==pixels||element.height!==height){element.width=pixels;element.height=height;}
   renderHeatVolume(context,mode,t,yaw,pitch,showFlux,pixels/width);
   element.dataset.ready='true';
   element.dataset.pixels=String(pixels);
   element.removeAttribute('aria-hidden');
   element.previousElementSibling?.setAttribute('aria-hidden','true');
  };
  const preview=Math.min(448,width);paint(preview);
  if(playing)return;
  const detail=Math.min(896,Math.round(width*Math.min(2,Math.max(1,window.devicePixelRatio))));
  if(detail<=preview)return;
  const timer=window.setTimeout(()=>paint(detail),180);
  return()=>window.clearTimeout(timer);
 },[mode,t,yaw,pitch,showFlux,width,near,playing]);
 return <div className={s.heatFrame}>
   <Image src={`/images/heat/${mode}.webp`} alt={`${description} · 0.90 s`} width={896} height={648} unoptimized className={s.heatPoster}/>
   <canvas ref={canvas} width={448} height={324} role="img" aria-label={description} aria-hidden="true"/>
 </div>;
}
function HeatReadings({mode,t,es,yaw,pitch}:{mode:HeatMode;t:number;es:boolean;yaw:number;pitch:number}){
 const q=heatVolumeProjection(mode,t,heatCamera(yaw,pitch)),peak0=1/(2*Math.PI*sigma0*sigma0);
 return <dl><div><dt>{es?'Relación de ejes proyectada':'Projected axis ratio'}</dt><dd>{q.ratio.toFixed(2)}:1</dd></div><div><dt>{es?'Pico / inicial':'Peak / initial'}</dt><dd>{(100*q.peak/peak0).toFixed(1)}%</dd></div></dl>;
}
function HeatProjected(frame:HeatFrame){
 const {mode,es}=frame;
 return <article className={s.sample}>
   <div className={s.sampleHead}><h3>{titleFor(mode,es)}</h3><span>Σ / 3D</span></div>
   <HeatCanvas {...frame}/><HeatReadings {...frame}/>
 </article>;
}
function HeatWipe({left,...frame}:Omit<HeatFrame,'mode'>&{left:HeatMode}){
 const [split,setSplit]=useState(50);
 const {es}=frame;
 const moveDivider=(event:PointerEvent<HTMLDivElement>)=>{
  const rect=event.currentTarget.getBoundingClientRect();
  if(rect.width>0)setSplit(Math.round(Math.max(0,Math.min(100,(event.clientX-rect.left)/rect.width*100))));
 };
 return <article className={`${s.sample} ${s.wipe}`}>
   <div className={s.wipeTitles}><span>{titleFor(left,es)}</span><span>{titleFor('anisotropic',es)}</span></div>
   <div className={s.wipeStage}
     onPointerDown={event=>{if(!event.isPrimary||event.button!==0)return;event.currentTarget.setPointerCapture(event.pointerId);moveDivider(event);}}
     onPointerMove={event=>{if(event.currentTarget.hasPointerCapture(event.pointerId))moveDivider(event);}}>
     <HeatCanvas {...frame} mode="anisotropic"/>
     <div className={s.wipeLeft} style={{clipPath:`inset(0 ${100-split}% 0 0)`}}><HeatCanvas {...frame} mode={left}/></div>
     <div className={s.wipeLine} style={{left:`${split}%`}} aria-hidden="true"><span>↔</span></div>
   </div>
   <label className={s.wipeRange}>{es?'Desplazá el divisor para comparar':'Slide to compare'} <output>{split}%</output>
     <input aria-label={es?'Divisor de comparación':'Comparison divider'} type="range" min={0} max={100} value={split} onChange={e=>setSplit(Number(e.target.value))}/>
   </label>
   <div className={s.wipeReadings}>{[left,'anisotropic' as const].map(mode=><div key={mode}><h3>{titleFor(mode,es)}</h3><HeatReadings {...frame} mode={mode}/></div>)}</div>
 </article>;
}
export function HeatWitness({locale}:{locale:CaseLocale}){
  const es=locale==='es',[time,setTime]=useState(.9),[compare,setCompare]=useState(false),[playing,setPlaying]=useState(false),[yaw,setYaw]=useState(-.85),[pitch,setPitch]=useState(.40),[showFlux,setShowFlux]=useState(true),[wipe,setWipe]=useState(false);
  useEffect(()=>{
    if(!playing)return;
    let frame=0,previous=performance.now(),current=time,lastPaint=0;
    const stop=()=>{if(document.hidden)setPlaying(false);};
    const tick=(now:number)=>{
      current=Math.min(endTime,current+Math.max(0,Math.min(100,now-previous))*.0003);previous=now;
      if(now-lastPaint>80||current>=endTime){setTime(current);lastPaint=now;}if(current<endTime)frame=requestAnimationFrame(tick);else setPlaying(false);
    };
    frame=requestAnimationFrame(tick);document.addEventListener('visibilitychange',stop);
    return ()=>{cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',stop);};
    // Start from the current scrub position; time updates belong to the animation clock.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[playing]);
  return <section className={s.section} aria-labelledby="heat-witness-title" id="heat-witness" tabIndex={-1} data-case-stop>
    <p className={s.kicker}>ME / 01 · {es?'PRUEBA REPRODUCIBLE':'REPRODUCIBLE WITNESS'}</p>
    <h2 id="heat-witness-title">{es?'Cuando el calor tiene dirección.':'When heat has a direction.'}</h2>
    <p className={s.lead}>{es?'Dos pulsos idénticos, la misma difusión promedio. En un sólido anisotrópico, el calor viaja más rápido en unas direcciones que en otras. Arrastrá el tiempo para comparar.':'Two identical pulses, the same mean diffusivity. In an anisotropic solid, heat spreads faster along some directions than others. Scrub time to compare.'}</p>
    <noscript><style>{'#heat-witness [data-heat-interactive]{display:none!important}'}</style><p className={s.staticNote}>{es?'Vista estática del instante inicial (0,90 s); activá JavaScript para animar o superponer las proyecciones.':'Static view of the initial instant (0.90 s); enable JavaScript to animate or compare the projections.'}</p></noscript>
    <div className={s.control} data-heat-interactive>
      <label htmlFor="heat-time">{es?'Tiempo':'Time'} <output htmlFor="heat-time">{time.toFixed(2)} s</output></label>
      <input id="heat-time" type="range" min={0} max={endTime} step={.01} value={time} onChange={e=>{setPlaying(false);setTime(Number(e.target.value));}}/>
      <div className={s.buttons}><button type="button" aria-pressed={playing} onClick={()=>{if(time>=endTime)setTime(0);setPlaying(v=>!v);}}>{playing?(es?'Pausar':'Pause'):(es?'Animar':'Play')}</button><button type="button" onClick={()=>{setPlaying(false);setTime(0);}}>{es?'Reiniciar':'Reset'}</button><button type="button" onClick={()=>{setPlaying(false);setTime(endTime);}}>{es?'Resultado final':'Final result'}</button><button type="button" aria-pressed={compare} onClick={()=>setCompare(v=>!v)}>{es?'Comparar aproximación diagonal':'Compare diagonal approximation'}</button></div>
    </div>
    <div className={s.orbitControls} data-heat-interactive>
       <label>{es?'Girar volumen':'Orbit volume'} <input aria-label={es?'Girar volumen':'Orbit volume'} type="range" min={-3.14} max={3.14} step={.025} value={yaw} onChange={e=>setYaw(Number(e.target.value))}/></label>
       <label>{es?'Elevar cámara':'Camera elevation'} <input aria-label={es?'Elevar cámara':'Camera elevation'} type="range" min={-.95} max={.95} step={.025} value={pitch} onChange={e=>setPitch(Number(e.target.value))}/></label>
       <button type="button" aria-pressed={showFlux} onClick={()=>setShowFlux(v=>!v)}>{es?'Flujo térmico':'Heat flux'}</button>
       <button type="button" onClick={()=>{setYaw(0);setPitch(0);}}>{es?'Plano XY':'XY view'}</button>
    </div>
    <div className={s.viewSwitch} data-heat-interactive aria-label={es?'Vista de comparación':'Comparison view'}><button type="button" aria-pressed={!wipe} onClick={()=>setWipe(false)}>{es?'Paneles':'Side by side'}</button><button type="button" aria-pressed={wipe} onClick={()=>setWipe(true)}>{es?'Divisor A/B':'A/B wipe'}</button></div>
    {wipe?<HeatWipe left={compare?'diagonal':'isotropic'} t={time} es={es} yaw={yaw} pitch={pitch} showFlux={showFlux} playing={playing}/>:<div className={s.samples}>{modes.slice(0,compare?3:2).map(mode=><HeatProjected key={mode} mode={mode} t={time} es={es} yaw={yaw} pitch={pitch} showFlux={showFlux} playing={playing}/>)}</div>}
    <p className={s.legend}><span><i/>{es?'50% del calor proyectado':'50% of projected heat'}</span><span><i/>{es?'90% del calor proyectado':'90% of projected heat'}</span>{showFlux?(es?'Líneas de flujo instantáneo J = −D∇T. El color indica magnitud en escala común; las flechas indican dirección, no partículas.':'Instantaneous flux lines J = −D∇T. Color expresses magnitude on a common scale; arrows indicate direction, not particles.'):(es?'Intensidad logarítmica ilustrativa y misma escala; la malla fina sigue una isosuperficie 3D.':'Illustrative log intensity, same scale; fine mesh traces a 3D isodensity surface.')}</p>
    {compare&&<p className={s.finding}>{es?'Ignorar los términos cruzados pierde la orientación: el experimento 3D publicado midió 54,5% de error relativo de covarianza y 40,3° de error angular al final.':'Ignoring the cross terms loses orientation: the published 3D experiment measured 54.5% relative covariance error and 40.3° angular error at the end.'}</p>}
    <details className={s.method}><summary>{es?'Modelo, unidades y límites':'Model, units and limitations'}</summary><p>{es?'Solución gaussiana en el espacio infinito: Σ(t) = σ₀²I + 2tD, σ₀ = 0,25 mm. Proyectamos el campo 3D por integración analítica a lo largo del eje de visión (Z en la vista XY), con masa total normalizada a 1. D tiene difusividades principales 0,28 / 0,065 / 0,018 mm²/s y se rota 34° sobre Z y −23° sobre Y.':'Infinite-space Gaussian solution: Σ(t) = σ₀²I + 2tD, σ₀ = 0.25 mm. We analytically integrate the 3D field along the viewing axis (Z in XY view), with normalized total mass 1. D has principal diffusivities 0.28 / 0.065 / 0.018 mm²/s and is rotated 34° around Z and −23° around Y.'}</p><p>{es?'El modelo no corresponde a un cristal medido ni a una cámara térmica. La prueba numérica original usa un dominio periódico; esta vista usa la referencia analítica sin fronteras.':'This is neither a measured crystal nor a thermal camera. The original numerical test uses a periodic domain; this view uses the boundary-free analytic reference.'}</p><a href={heatSource} target="_blank" rel="noopener noreferrer">{es?'Código y resultados públicos reproducibles':'Public reproducible code and results'} ↗</a></details>
  </section>;
}
