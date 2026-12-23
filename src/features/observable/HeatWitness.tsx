'use client';
import { useEffect, useId, useState } from 'react';
import { heatProjection,heatLevelRadius,heatSource,endTime,sigma0,type HeatMode } from './heatWitness';
import type { CaseLocale } from './caseRegistry';
import s from './HeatWitness.module.css';

const modes:HeatMode[]=['isotropic','anisotropic','diagonal'];
const labels={isotropic:['Isotrópica','Isotropic'],anisotropic:['Tensor completo','Full tensor'],diagonal:['Diagonal solamente','Diagonal only']} as const;
function HeatProjected({mode,t,es}:{mode:HeatMode;t:number;es:boolean}){
  const id=useId(),q=heatProjection(mode,t),scale=37,r=3.7,peak0=1/(2*Math.PI*sigma0*sigma0);
  const transform=`translate(115 115) rotate(${-q.angle*180/Math.PI}) scale(${q.major*scale} ${q.minor*scale})`;
  return <article className={s.sample}>
    <h3>{labels[mode][es?0:1]}</h3>
    <svg viewBox="0 0 230 230" role="img" aria-label={es?'Proyección de calor en el plano XY':'Heat projected onto the XY plane'}>
      <defs><radialGradient id={id}>{Array.from({length:25},(_,i)=>{
        const u=i/24,relative=q.peak/peak0*Math.exp(-((u*r)**2)/2);
        return <stop key={i} offset={`${u*100}%`} stopColor={`rgb(${Math.round(110+145*Math.sqrt(relative))}, ${Math.round(186+57*Math.sqrt(relative))}, ${Math.round(242-30*Math.sqrt(relative))})`} stopOpacity={Math.pow(relative,.42)*(i===24?0:1)} />;
      })}</radialGradient></defs>
      <rect width="230" height="230" rx="6" fill="#070f1b"/>
      {[-2,-1,0,1,2].map(k=><g key={k} opacity={k===0?.5:.18} stroke="#829eb7" strokeWidth=".5"><path d={`M${115+k*scale} 5 V225 M5 ${115+k*scale} H225`}/></g>)}
      <g transform={transform}>
        <circle r={r} fill={`url(#${id})`}/>
        {[.9,.5].map((mass,i)=><circle key={mass} r={heatLevelRadius(mass)} fill="none" stroke={i?'#f3d5ac':'#8ed9ff'} strokeWidth="1.2" strokeDasharray={i?'0':'3 3'} vectorEffect="non-scaling-stroke"/>)}
      </g>
      <g stroke="#7597ae" fill="#b5cbdc" fontSize="9"><path d="M16 214h37m-37-3v6m37-6v6" strokeWidth="1"/><text x="26" y="207" stroke="none">1 mm</text><text x="210" y="110" stroke="none">x</text><text x="120" y="12" stroke="none">y</text></g>
    </svg>
    <dl><div><dt>{es?'Relación de ejes XY':'XY axis ratio'}</dt><dd>{q.ratio.toFixed(2)}:1</dd></div><div><dt>{es?'Pico / inicial':'Peak / initial'}</dt><dd>{(100*q.peak/peak0).toFixed(1)}%</dd></div></dl>
  </article>
}
export function HeatWitness({locale}:{locale:CaseLocale}){
  const es=locale==='es',[time,setTime]=useState(.9),[compare,setCompare]=useState(false),[playing,setPlaying]=useState(false);
  useEffect(()=>{
    if(!playing)return;
    let frame=0,previous=performance.now(),current=time;
    const stop=()=>{if(document.hidden)setPlaying(false);};
    const tick=(now:number)=>{
      current=Math.min(endTime,current+Math.max(0,Math.min(100,now-previous))*.0003);previous=now;
      setTime(current);if(current<endTime)frame=requestAnimationFrame(tick);else setPlaying(false);
    };
    frame=requestAnimationFrame(tick);document.addEventListener('visibilitychange',stop);
    return ()=>{cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',stop);};
    // Start from the current scrub position; time updates belong to the animation clock.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[playing]);
  return <section className={s.section} aria-labelledby="heat-witness-title" id="heat-witness">
    <p className={s.kicker}>ME / 01 · {es?'PRUEBA REPRODUCIBLE':'REPRODUCIBLE WITNESS'}</p>
    <h2 id="heat-witness-title">{es?'Cuando el calor tiene dirección.':'When heat has a direction.'}</h2>
    <p className={s.lead}>{es?'Dos pulsos idénticos, la misma difusión promedio. En un sólido anisotrópico, el calor viaja más rápido en unas direcciones que en otras. Arrastrá el tiempo para comparar.':'Two identical pulses, the same mean diffusivity. In an anisotropic solid, heat spreads faster along some directions than others. Scrub time to compare.'}</p>
    <div className={s.control}>
      <label htmlFor="heat-time">{es?'Tiempo':'Time'} <output htmlFor="heat-time">{time.toFixed(2)} s</output></label>
      <input id="heat-time" type="range" min={0} max={endTime} step={.01} value={time} onChange={e=>{setPlaying(false);setTime(Number(e.target.value));}}/>
      <div className={s.buttons}><button type="button" aria-pressed={playing} onClick={()=>{if(time>=endTime)setTime(0);setPlaying(v=>!v);}}>{playing?(es?'Pausar':'Pause'):(es?'Animar':'Play')}</button><button type="button" onClick={()=>{setPlaying(false);setTime(0);}}>{es?'Reiniciar':'Reset'}</button><button type="button" onClick={()=>{setPlaying(false);setTime(endTime);}}>{es?'Resultado final':'Final result'}</button><button type="button" aria-pressed={compare} onClick={()=>setCompare(v=>!v)}>{es?'Comparar aproximación diagonal':'Compare diagonal approximation'}</button></div>
    </div>
    <div className={s.samples}>{modes.slice(0,compare?3:2).map(mode=><HeatProjected key={mode} mode={mode} t={time} es={es}/>)}</div>
    <p className={s.legend}><span><i/>{es?'50% del calor proyectado':'50% of projected heat'}</span><span><i/>{es?'90% del calor proyectado':'90% of projected heat'}</span>{es?'Intensidad ilustrativa, misma escala para ambos.':'Illustrative intensity, same scale for all views.'}</p>
    {compare&&<p className={s.finding}>{es?'Ignorar los términos cruzados pierde la orientación: el experimento 3D publicado midió 54,5% de error relativo de covarianza y 40,3° de error angular al final.':'Ignoring the cross terms loses orientation: the published 3D experiment measured 54.5% relative covariance error and 40.3° angular error at the end.'}</p>}
    <details className={s.method}><summary>{es?'Modelo, unidades y límites':'Model, units and limitations'}</summary><p>{es?'Solución gaussiana en el espacio infinito: Σ(t) = σ₀²I + 2tD, σ₀ = 0,25 mm. Proyectamos sobre XY integrando a lo largo de Z, con masa total normalizada a 1. D tiene difusividades principales 0,28 / 0,065 / 0,018 mm²/s y se rota 34° sobre Z y −23° sobre Y.':'Infinite-space Gaussian solution: Σ(t) = σ₀²I + 2tD, σ₀ = 0.25 mm. We project onto XY by integrating along Z, with normalized total mass 1. D has principal diffusivities 0.28 / 0.065 / 0.018 mm²/s and is rotated 34° around Z and −23° around Y.'}</p><p>{es?'El modelo no corresponde a un cristal medido ni a una cámara térmica. La prueba numérica original usa un dominio periódico; esta vista usa la referencia analítica sin fronteras.':'This is neither a measured crystal nor a thermal camera. The original numerical test uses a periodic domain; this view uses the boundary-free analytic reference.'}</p><a href={heatSource} target="_blank" rel="noopener noreferrer">{es?'Código y resultados públicos reproducibles':'Public reproducible code and results'} ↗</a></details>
  </section>;
}
