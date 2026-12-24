'use client';
import { useEffect, useRef, useState } from 'react';
import { heatCamera,heatVolumeProjection,heatSource,endTime,sigma0,type HeatMode } from './heatWitness';
import type { CaseLocale } from './caseRegistry';
import s from './HeatWitness.module.css';
import { renderHeatVolume } from './heatVolumeRender';

const modes:HeatMode[]=['isotropic','anisotropic','diagonal'];
const labels={isotropic:['Isotrópica','Isotropic'],anisotropic:['Tensor completo','Full tensor'],diagonal:['Diagonal solamente','Diagonal only']} as const;
function HeatProjected({mode,t,es,yaw,pitch,showFlux}:{mode:HeatMode;t:number;es:boolean;yaw:number;pitch:number;showFlux:boolean}){
 const canvas=useRef<HTMLCanvasElement>(null),[width,setWidth]=useState(448),q=heatVolumeProjection(mode,t,heatCamera(yaw,pitch)),peak0=1/(2*Math.PI*sigma0*sigma0);
 useEffect(()=>{const element=canvas.current;if(!element||typeof ResizeObserver==='undefined')return;
  const observer=new ResizeObserver(([entry])=>{const next=Math.max(224,Math.min(448,Math.round(entry.contentRect.width)));setWidth(w=>Math.abs(w-next)>8?next:w);});observer.observe(element);return()=>observer.disconnect();},[]);
 useEffect(()=>{const context=canvas.current?.getContext('2d');if(context)renderHeatVolume(context,mode,t,yaw,pitch,showFlux);},[mode,t,yaw,pitch,showFlux,width]);
 return <article className={s.sample}>
   <div className={s.sampleHead}><h3>{labels[mode][es?0:1]}</h3><span>Σ / 3D</span></div>
   <canvas ref={canvas} width={width} height={Math.round(width*324/448)} role="img" aria-label={es?'Proyección volumétrica rotatoria de la difusión térmica':'Rotatable volumetric heat diffusion projection'}/>
   <dl><div><dt>{es?'Relación de ejes proyectada':'Projected axis ratio'}</dt><dd>{q.ratio.toFixed(2)}:1</dd></div><div><dt>{es?'Pico / inicial':'Peak / initial'}</dt><dd>{(100*q.peak/peak0).toFixed(1)}%</dd></div></dl>
 </article>;
}
export function HeatWitness({locale}:{locale:CaseLocale}){
  const es=locale==='es',[time,setTime]=useState(.9),[compare,setCompare]=useState(false),[playing,setPlaying]=useState(false),[yaw,setYaw]=useState(-.85),[pitch,setPitch]=useState(.40),[showFlux,setShowFlux]=useState(true);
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
    <div className={s.control}>
      <label htmlFor="heat-time">{es?'Tiempo':'Time'} <output htmlFor="heat-time">{time.toFixed(2)} s</output></label>
      <input id="heat-time" type="range" min={0} max={endTime} step={.01} value={time} onChange={e=>{setPlaying(false);setTime(Number(e.target.value));}}/>
      <div className={s.buttons}><button type="button" aria-pressed={playing} onClick={()=>{if(time>=endTime)setTime(0);setPlaying(v=>!v);}}>{playing?(es?'Pausar':'Pause'):(es?'Animar':'Play')}</button><button type="button" onClick={()=>{setPlaying(false);setTime(0);}}>{es?'Reiniciar':'Reset'}</button><button type="button" onClick={()=>{setPlaying(false);setTime(endTime);}}>{es?'Resultado final':'Final result'}</button><button type="button" aria-pressed={compare} onClick={()=>setCompare(v=>!v)}>{es?'Comparar aproximación diagonal':'Compare diagonal approximation'}</button></div>
    </div>
    <div className={s.orbitControls}>
       <label>{es?'Girar volumen':'Orbit volume'} <input aria-label={es?'Girar volumen':'Orbit volume'} type="range" min={-3.14} max={3.14} step={.025} value={yaw} onChange={e=>setYaw(Number(e.target.value))}/></label>
       <label>{es?'Elevar cámara':'Camera elevation'} <input aria-label={es?'Elevar cámara':'Camera elevation'} type="range" min={-.95} max={.95} step={.025} value={pitch} onChange={e=>setPitch(Number(e.target.value))}/></label>
       <button type="button" aria-pressed={showFlux} onClick={()=>setShowFlux(v=>!v)}>{es?'Flujo térmico':'Heat flux'}</button>
       <button type="button" onClick={()=>{setYaw(0);setPitch(0);}}>{es?'Plano XY':'XY view'}</button>
    </div>
    <div className={s.samples}>{modes.slice(0,compare?3:2).map(mode=><HeatProjected key={mode} mode={mode} t={time} es={es} yaw={yaw} pitch={pitch} showFlux={showFlux}/>)}</div>
    <p className={s.legend}><span><i/>{es?'50% del calor proyectado':'50% of projected heat'}</span><span><i/>{es?'90% del calor proyectado':'90% of projected heat'}</span>{showFlux?(es?'Líneas de flujo instantáneo J = −D∇T. El color indica magnitud en escala común; las flechas indican dirección, no partículas.':'Instantaneous flux lines J = −D∇T. Color expresses magnitude on a common scale; arrows indicate direction, not particles.'):(es?'Intensidad logarítmica ilustrativa y misma escala; la malla fina sigue una isosuperficie 3D.':'Illustrative log intensity, same scale; fine mesh traces a 3D isodensity surface.')}</p>
    {compare&&<p className={s.finding}>{es?'Ignorar los términos cruzados pierde la orientación: el experimento 3D publicado midió 54,5% de error relativo de covarianza y 40,3° de error angular al final.':'Ignoring the cross terms loses orientation: the published 3D experiment measured 54.5% relative covariance error and 40.3° angular error at the end.'}</p>}
    <details className={s.method}><summary>{es?'Modelo, unidades y límites':'Model, units and limitations'}</summary><p>{es?'Solución gaussiana en el espacio infinito: Σ(t) = σ₀²I + 2tD, σ₀ = 0,25 mm. Proyectamos el campo 3D por integración analítica a lo largo del eje de visión (Z en la vista XY), con masa total normalizada a 1. D tiene difusividades principales 0,28 / 0,065 / 0,018 mm²/s y se rota 34° sobre Z y −23° sobre Y.':'Infinite-space Gaussian solution: Σ(t) = σ₀²I + 2tD, σ₀ = 0.25 mm. We analytically integrate the 3D field along the viewing axis (Z in XY view), with normalized total mass 1. D has principal diffusivities 0.28 / 0.065 / 0.018 mm²/s and is rotated 34° around Z and −23° around Y.'}</p><p>{es?'El modelo no corresponde a un cristal medido ni a una cámara térmica. La prueba numérica original usa un dominio periódico; esta vista usa la referencia analítica sin fronteras.':'This is neither a measured crystal nor a thermal camera. The original numerical test uses a periodic domain; this view uses the boundary-free analytic reference.'}</p><a href={heatSource} target="_blank" rel="noopener noreferrer">{es?'Código y resultados públicos reproducibles':'Public reproducible code and results'} ↗</a></details>
  </section>;
}
