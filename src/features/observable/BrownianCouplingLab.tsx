'use client';
import Image from 'next/image';
import {useEffect,useMemo,useRef,useState} from 'react';
import type {CaseLocale} from './caseRegistry';
import {COUPLING_D,COUPLING_DISTANCES,COUPLING_SEED,COUPLING_STEPS,COUPLING_DT,COUPLING_VARIANCE,couplingPath,couplingEnsemble,lagCorrelation,minLag,pairMobility,modeRates,releaseResponse,type CouplingDistance,type PairFrame} from './brownianCoupling';
import {atlasAlpha,COUPLING_IMAGE,opticalFallback,pixelPos,renderCoupledBeads} from './brownianCouplingImage';
import type {Point} from './brownianTrap';
import s from './BrownianCouplingLab.module.css';

const {width:W,height:H,ppu:P}=COUPLING_IMAGE;
const SLOW=40,colors=['#e8c48b','#87dbff'] as const;
function microscope(canvas:HTMLCanvasElement|null,sprite:Uint8ClampedArray,pair:readonly [Point,Point],d:CouplingDistance,trail:readonly PairFrame[],control:boolean){
 const g=canvas?.getContext('2d');if(!g)return;
 const im=g.createImageData(W,H);renderCoupledBeads(sprite,pair,d,im);g.putImageData(im,0,0);
 for(const [i,side] of [-1,1].entries()){
  const p=pixelPos([0,0],side as -1|1,d);
  g.strokeStyle='#63829b';g.lineWidth=1;g.setLineDash([3,4]);g.beginPath();g.arc(...p,2*Math.sqrt(COUPLING_VARIANCE)*P,0,Math.PI*2);g.stroke();g.setLineDash([]);
  if(trail.length>1){g.strokeStyle=colors[i];g.lineWidth=1.4;g.beginPath();for(const [k,v] of trail.entries()){const a=pixelPos((control?v.control:v.coupled)[i],side as -1|1,d);if(k===0)g.moveTo(...a);else g.lineTo(...a)}g.stroke();}
  const q=pixelPos(pair[i],side as -1|1,d);g.strokeStyle=colors[i];g.lineWidth=1.5;g.beginPath();g.moveTo(q[0]-5,q[1]);g.lineTo(q[0]+5,q[1]);g.moveTo(q[0],q[1]-5);g.lineTo(q[0],q[1]+5);g.stroke();
  g.fillStyle=colors[i];g.font='600 12px system-ui';g.textAlign='center';g.fillText(String(i+1),p[0],34);
 }
 g.textAlign='left';g.fillStyle='#eaf7ff';g.fillRect(14,H-17,P,2);g.font='11px system-ui';g.fillText('1 µm',14,H-23);
}
function Graph({d,release,ensemble,frame,es}:{d:CouplingDistance;release:boolean;ensemble:ReturnType<typeof couplingEnsemble>;frame:number;es:boolean}){
 const c=pairMobility(d).parallel,X=(i:number)=>44+420*i/COUPLING_STEPS,min=release?-.22:-.23,max=release?.06:.075,Y=(v:number)=>110-88*(v-min)/(max-min);
 const path=(fn:(i:number)=>number)=>Array.from({length:COUPLING_STEPS+1},(_,i)=>X(i)+','+Y(fn(i))).join(' ');
 const ticks=release?[-.2,-.1,0,.05]:[-.2,-.1,0,.05];
 return <figure className={s.graph}><figcaption><strong>{release?(es?'Respuesta media al soltar la esfera 1':'Mean response after releasing bead 1'):(es?'Correlación longitudinal cruzada C₁₂(τ)':'Longitudinal cross-correlation C₁₂(τ)')}</strong><span>{release?(es?'Desplazamiento (µm), sin ruido térmico':'Displacement (µm), without thermal noise'):(es?'Covarianza / varianza térmica · sin unidades':'Covariance / thermal variance · dimensionless')}</span></figcaption>
  <svg viewBox="0 0 480 144" role="img" aria-label={release?(es?'Respuesta de ambas esferas en el tiempo':'Response of both beads over time'):(es?'Correlación cruzada negativa y control casi cero':'Negative cross-correlation and near-zero control')}>
   <defs><clipPath id="brownian-coupling-graph-clip"><rect x="44" y="22" width="420" height="88"/></clipPath></defs>
   {ticks.map(t=><g key={t}><line x1="44" x2="464" y1={Y(t)} y2={Y(t)} stroke={t===0?'#688297':'#31485d'}/><text x="39" y={Y(t)+4} textAnchor="end">{t.toFixed(2)}</text></g>)}
   {[0,30,60,90,120].map(i=><g key={i}><line x1={X(i)} x2={X(i)} y1="22" y2="110" stroke="#24394d"/><text x={X(i)} y="128" textAnchor="middle">{i}</text></g>)}
   <text x="464" y="142" textAnchor="end">ms</text>
   <g clipPath="url(#brownian-coupling-graph-clip)">
   {release?<><polyline fill="none" stroke={colors[0]} strokeWidth="2" points={path(i=>releaseResponse(d,i*COUPLING_DT).coupled[0][0])}/><polyline fill="none" stroke={colors[1]} strokeWidth="2" points={path(i=>releaseResponse(d,i*COUPLING_DT).coupled[1][0])}/><polyline fill="none" stroke="#a1b0bf" strokeDasharray="5 4" points={path(i=>releaseResponse(d,i*COUPLING_DT).control[0][0])}/></>:<>
   <polyline fill="none" stroke="#87dbff" strokeWidth="2" points={path(i=>lagCorrelation(c,i*COUPLING_DT))}/>
   <polyline fill="none" stroke="#e8c48b" strokeWidth="1.4" strokeDasharray="3 2" points={path(i=>ensemble.observed[i])}/>
   <polyline fill="none" stroke="#a0b2c3" strokeWidth="1" strokeDasharray="3 3" points={path(i=>ensemble.control[i])}/></>}
   <line x1={X(frame)} x2={X(frame)} y1="22" y2="110" stroke="#f6f5ec" strokeWidth="1"/>
   </g>
  </svg>
  <p>{release?(es?'Dorado: esfera 1 · cian: esfera 2 · gris discontinuo: control 1 (control 2 = 0).':'Gold: bead 1 · cyan: bead 2 · dashed grey: control 1 (control 2 = 0).'):(es?'Cian: predicción exacta · dorado: promedio de trayectorias acopladas · gris: control independiente.':'Cyan: exact prediction · gold: mean of coupled trajectories · grey: independent control.')}</p>
 </figure>
}
export function BrownianCouplingLab({locale}:{locale:CaseLocale}){
 const es=locale==='es',section=useRef<HTMLElement>(null),a=useRef<HTMLCanvasElement>(null),b=useRef<HTMLCanvasElement>(null),sprite=useRef<Uint8ClampedArray|null>(null);
 const [distance,setDistance]=useState<CouplingDistance>(1.75),[release,setRelease]=useState(false),[seed,setSeed]=useState(COUPLING_SEED),[frame,setFrame]=useState(0),[playing,setPlaying]=useState(false),[optics,setOptics]=useState<'loading'|'ready'|'fallback'>('loading');
 const path=useMemo(()=>couplingPath(distance,seed),[distance,seed]),ensemble=useMemo(()=>couplingEnsemble(distance),[distance]),current=release?releaseResponse(distance,frame*COUPLING_DT):path[frame];
 const mob=pairMobility(distance),rates=modeRates(mob.parallel),lag=minLag(mob.parallel);
 useEffect(()=>{let alive=true;const im=new window.Image();let started=false;const start=()=>{if(started)return;started=true;im.onload=()=>{if(!alive)return;try{sprite.current=atlasAlpha(im);setOptics('ready')}catch{setOptics('fallback')}};im.onerror=()=>{if(alive)setOptics('fallback')};im.src='/observable/brownian-trap/focus-atlas.png'};const obs=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(e=>{if(e.some(q=>q.isIntersecting)){start();obs?.disconnect()}},{rootMargin:'450px'});if(section.current&&obs)obs.observe(section.current);else start();return()=>{alive=false;obs?.disconnect();im.onload=null;im.onerror=null}},[]);
 useEffect(()=>{if(!sprite.current)sprite.current=opticalFallback();const v=release?releaseResponse(distance,frame*COUPLING_DT):path[frame],trail=release?Array.from({length:Math.min(20,frame+1)},(_,i)=>releaseResponse(distance,(Math.max(0,frame-19)+i)*COUPLING_DT)):path.slice(Math.max(0,frame-19),frame+1);microscope(a.current,sprite.current,v.coupled,distance,trail,false);microscope(b.current,sprite.current,v.control,distance,trail,true)},[distance,frame,path,release,optics]);
 useEffect(()=>{if(!playing)return;let raf=0;const t0=performance.now(),initial=frame;const loop=(now:number)=>{const next=Math.min(COUPLING_STEPS,initial+Math.floor((now-t0)/SLOW));setFrame(next);if(next>=COUPLING_STEPS)setPlaying(false);else raf=requestAnimationFrame(loop)};raf=requestAnimationFrame(loop);const pause=()=>setPlaying(false),hide=()=>{if(document.hidden)pause()},motion=matchMedia('(prefers-reduced-motion: reduce)');document.addEventListener('visibilitychange',hide);motion.addEventListener('change',pause);const obs=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(es=>{if(es.some(e=>!e.isIntersecting))pause()});if(section.current&&obs)obs.observe(section.current);return()=>{cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',hide);motion.removeEventListener('change',pause);obs?.disconnect()};
 // Initial frame is the explicit playback start, not a per-frame dependency.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[playing]);
 function restart(){setPlaying(false);setFrame(0)}
 const fmt=(x:number,k=3)=>x.toLocaleString(locale,{minimumFractionDigits:k,maximumFractionDigits:k});
 return <section ref={section} id="brownian-coupling-lab" tabIndex={-1} data-case-stop className={s.lab} aria-labelledby="brownian-coupling-title" data-coupling-distance={distance} data-coupling-mode={release?'release':'random'} data-coupling-frame={frame} data-coupling-optics={optics} data-coupling-playing={playing}>
 <header><p className={s.kicker}>ME / {es?'HIDRODINÁMICA ESTOCÁSTICA':'STOCHASTIC HYDRODYNAMICS'}</p><h2 id="brownian-coupling-title">{es?'Dos partículas, un mismo fluido.':'Two particles, one fluid.'}</h2><p>{es?'Dos esferas térmicas en trampas armónicas interactúan a través del agua. La movilidad modifica los tiempos de relajación: el movimiento posterior de la otra esfera puede anticorrelacionarse, aunque las posiciones instantáneas en equilibrio no estén correlacionadas.':'Two thermal beads in harmonic traps interact through water. Mobility changes relaxation times: the other bead’s later motion can anticorrelate, although instantaneous equilibrium positions are uncorrelated.'}</p></header>
 <div data-coupling-controls className={s.interactive}>
 <div className={s.controls}><label>{es?'Separación entre centros de trampa':'Trap center separation'}<select value={distance} onChange={e=>{restart();setDistance(Number(e.target.value) as CouplingDistance)}}>{COUPLING_DISTANCES.map(d=><option key={d} value={d}>{fmt(d,2)} µm</option>)}</select></label>
 <div className={s.mode} role="group" aria-label={es?'Tipo de experimento':'Experiment type'}><button type="button" aria-pressed={!release} onClick={()=>{restart();setRelease(false)}}>{es?'Movimiento aleatorio':'Random motion'}</button><button type="button" aria-pressed={release} onClick={()=>{restart();setRelease(true)}}>{es?'Soltar esfera 1':'Release bead 1'}</button></div></div>
 <p className={s.context}>{release?(es?'Respuesta media sin ruido: esfera 1 parte de −0,2 µm; esfera 2 parte del equilibrio.':'Mean response without noise: bead 1 starts at −0.2 µm; bead 2 starts at equilibrium.'):(es?'Mismas condiciones iniciales estacionarias y mismas innovaciones gaussianas por modo en ambas vistas.':'Same stationary initial conditions and same Gaussian mode innovations in both views.')}</p>
 <div className={s.panes}><figure><figcaption>{es?'Acoplamiento por agua':'Coupled through water'}</figcaption><canvas ref={a} width={W} height={H} role="img" aria-label={es?'Dos esferas acopladas, imagen óptica sintética':'Two coupled beads, synthetic optical image'}/><p>Δx₁ {fmt(current.coupled[0][0]*1000,0)} · Δx₂ {fmt(current.coupled[1][0]*1000,0)} nm</p></figure><figure><figcaption>{es?'Control sin acoplamiento':'Uncoupled control'}</figcaption><canvas ref={b} width={W} height={H} role="img" aria-label={es?'Dos esferas independientes, imagen óptica sintética':'Two independent beads, synthetic optical image'}/><p>Δx₁ {fmt(current.control[0][0]*1000,0)} · Δx₂ {fmt(current.control[1][0]*1000,0)} nm</p></figure></div>
 <div className={s.transport}><label htmlFor="brownian-coupling-time">{es?'Tiempo físico':'Physical time'} <output>{frame} ms</output></label><input id="brownian-coupling-time" type="range" min="0" max={COUPLING_STEPS} value={frame} onChange={e=>{setPlaying(false);setFrame(Number(e.target.value))}}/><div className={s.mode}><button type="button" onClick={()=>{if(playing)setPlaying(false);else{if(frame>=COUPLING_STEPS)setFrame(0);setPlaying(true)}}}>{playing?(es?'Pausar':'Pause'):(es?'Reproducir':'Play')}</button><button type="button" onClick={restart}>{es?'Reiniciar':'Reset'}</button>{!release&&<button type="button" onClick={()=>{restart();setSeed(v=>v+1)}}>{es?'Otra semilla':'New seed'}</button>}</div><small>{es?'Reproducción 40× más lenta · escala espacial real':'Playback 40× slower · true spatial scale'}</small>{!release&&<small>{es?'Semilla de la trayectoria:':'Trajectory seed:'} {seed} · {es?'el conjunto de 4096 es fijo (fluctuaciones de muestra).':'the 4096-path ensemble is fixed (sampling fluctuations).'}</small>}</div>
 <Graph d={distance} release={release} ensemble={ensemble} frame={frame} es={es}/>
 <dl className={s.readout}><div><dt>c∥ / c⊥</dt><dd data-coupling-parallel={mob.parallel}>{fmt(mob.parallel)} / {fmt(mob.perpendicular)}</dd></div><div><dt>{es?'Relajación normal ±':'Normal mode rates ±'}</dt><dd>{fmt(rates.plus,1)} / {fmt(rates.minus,1)} s⁻¹</dd></div><div><dt>{es?'Mínimo C₁₂':'Minimum C₁₂'}</dt><dd data-coupling-min={lag.correlation}>{fmt(lag.correlation)} @ {fmt(lag.seconds*1000,1)} ms</dd></div><div><dt>D · σ</dt><dd>{fmt(COUPLING_D)} µm²/s · {fmt(Math.sqrt(COUPLING_VARIANCE))} µm</dd></div></dl>
 <p className={s.note}>{es?'Centros fijos para la movilidad Rotne–Prager–Yamakawa; esferas de radio 0,5 µm, agua a 25 °C, rigidez 0,5 pN/µm. Modos normales OU exactos en pasos de 1 ms. El conjunto de 4096 trayectorias estima la covarianza sin ajustar su escala. Sin memoria hidrodinámica, paredes, lubricación, colisiones ni flujo no lineal.':'Rotne–Prager–Yamakawa mobility frozen at trap centers; radius 0.5 µm, water at 25°C, stiffness 0.5 pN/µm. Exact normal-mode OU steps of 1 ms. The 4096-trajectory ensemble estimates covariance without fitting its scale. No hydrodynamic memory, walls, lubrication, collisions or nonlinear flow.'}</p>
 <p className={s.note}>{es?'Microscopía sintética, suma de intensidades de dos manchas con ganancia fija; cruces y trazos indican posiciones.':'Synthetic microscopy, two spot intensities added at fixed gain; crosses and tracks mark positions.'} {optics==='ready'?(es?'PSF calculada existente, plano focal.':'Existing computed PSF, in focus.'):(es?'Aproximación gaussiana mientras no se dispone del atlas.':'Gaussian approximation until the atlas is available.')} <a href="https://doi.org/10.1103/PhysRevLett.82.2211">Meiners &amp; Quake (1999)</a> · <a href="https://doi.org/10.1017/jfm.2013.402">RPY (2013)</a>.</p>
 </div>
 <noscript><style>{'#brownian-coupling-lab [data-coupling-controls]{display:none!important}'}</style><p>{es?'Activá JavaScript para calcular las trayectorias. Predicción: a 1,75 µm el mínimo de C₁₂ es −0,153, a 17,8 ms.':'Enable JavaScript to calculate the trajectories. Prediction: at 1.75 µm, minimum C₁₂ = −0.153 at 17.8 ms.'}</p><Image unoptimized className={s.staticPreview} src="/observable/experiment-index/visual/brownian-coupling-lab.webp" width="320" height="180" alt={es?'Captura del modelo de dos esferas acopladas y control':'Captured coupled-bead model and control'}/></noscript>
 </section>
}
