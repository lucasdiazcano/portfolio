'use client';
import {useEffect,useRef,useState} from 'react';
import Image from 'next/image';
import type {CaseLocale} from './caseRegistry';
import {LORENZ,DEFAULT_R,LORENZ_COLORS,lorenzTimeline,lorenzRaster,modeAt,wallNu,volumeNu,originGrowthRate,type RayleighRatio} from './lorenzConvection';
import s from './LorenzConvectionLab.module.css';
import {observeLorenzVisibility} from './lorenzVisibility';

const last=LORENZ.frames-1;
function Field({ratio,frame,visible,es}:{ratio:RayleighRatio;frame:number;visible:boolean;es:boolean}){
 const canvas=useRef<HTMLCanvasElement>(null),image=useRef<ImageData|null>(null),[ready,setReady]=useState(false),[failed,setFailed]=useState(false);
 useEffect(()=>{
  if(!visible||!canvas.current)return;const ctx=canvas.current.getContext('2d');if(!ctx){setFailed(true);return}
  const start=performance.now();image.current??=ctx.createImageData(LORENZ.width,LORENZ.height);
  lorenzRaster(lorenzTimeline(ratio,true),frame,image.current.data);ctx.putImageData(image.current,0,0);
  canvas.current.dataset.paintMs=(performance.now()-start).toFixed(2);setReady(true);
 },[ratio,frame,visible]);
 const below=ratio<1,modal=modeAt(lorenzTimeline(ratio),frame),fmt=(x:number,n=3)=>x.toLocaleString(es?'es':'en',{minimumFractionDigits:n,maximumFractionDigits:n});
 const alt=es?`Campo térmico y trazas pasivas calculadas, r = ${fmt(ratio,1)}, tiempo adimensional ${fmt(frame*LORENZ.frameDt,2)}.`:`Computed temperature field and passive tracer paths, r = ${fmt(ratio,1)}, dimensionless time ${fmt(frame*LORENZ.frameDt,2)}.`;
 const initialAlt=below?(es?'Control inicial del laboratorio: conducción casi lineal al tiempo adimensional 20.':'Initial lab control: nearly linear conduction at dimensionless time 20.'):(es?'Campo inicial del laboratorio: dos rollos convectivos calculados para r=3 al tiempo adimensional 20.':'Initial lab field: two computed convection rolls at r=3, dimensionless time 20.');
 return <figure className={s.field} data-lorenz-ratio={ratio}>
  <figcaption><strong>{below?(es?'Por debajo del umbral':'Below onset'):(es?'Por encima del umbral':'Above onset')}</strong><span>r = {fmt(ratio,1)} · Ra ≈ {Math.round(ratio*LORENZ.criticalRa)}</span></figcaption>
  <div className={s.plateCold}>{es?'PLACA FRÍA · T* = 0':'COLD PLATE · T* = 0'}</div>
  <div className={s.picture}>
   <Image src={`/observable/lorenz-convection/${below?'below':'above'}.png`} width={LORENZ.width} height={LORENZ.height} unoptimized alt={initialAlt} aria-hidden={ready}/>
   <canvas ref={canvas} width={LORENZ.width} height={LORENZ.height} role="img" aria-label={alt} aria-hidden={!ready} data-lorenz-view={below?'below':'above'} data-lorenz-ready={ready}/>
  </div>
  <div className={s.plateHot}>{es?'PLACA CALIENTE · T* = 1':'HOT PLATE · T* = 1'}</div>
  <div className={s.readouts}>
   <div><small>{es?'Amplitud de circulación |X|':'Circulation amplitude |X|'}</small><strong data-lorenz-x={modal[0]}>{Math.abs(modal[0])<.001?Math.abs(modal[0]).toExponential(2).replace(".",es?",":"."):fmt(Math.abs(modal[0]))}</strong></div>
   <div><small>{es?'Flujo modal en placas / conducción':'Modal plate flux / conduction'}</small><strong data-lorenz-nu={wallNu(ratio,modal)}>{fmt(wallNu(ratio,modal))}×</strong></div>
  </div>
  {failed&&<p role="status" className={s.notice}>{es?'Se conserva la imagen calculada inicial; el contexto 2D no está disponible. Las lecturas del modelo sí responden.':'The initial computed image remains visible; the 2D context is unavailable. Model readings still respond.'}</p>}
 </figure>;
}
function History({ratio,frame,es}:{ratio:RayleighRatio;frame:number;es:boolean}){
 const below=lorenzTimeline(.5),above=lorenzTimeline(ratio),W=600,H=132;
 const x=(i:number)=>38+i/last*540,y=(v:number)=>H-22-v/3*86;
 const path=(t:ReturnType<typeof lorenzTimeline>)=>Array.from({length:LORENZ.frames},(_,i)=>`${x(i).toFixed(2)},${y(Math.abs(t.states[3*i])).toFixed(2)}`).join(' ');
 return <figure className={s.history}><figcaption>{es?'Cómo crece o desaparece el modo de circulación':'Growth or decay of the circulation mode'}</figcaption>
  <svg viewBox="0 0 600 152" role="img" aria-label={es?'Historia calculada de amplitud absoluta X, por debajo y por encima del umbral.':'Computed absolute X amplitude histories below and above onset.'}>
   {[0,1,2,3].map(v=><g key={v}><path d={`M38 ${y(v)}H578`} stroke="#31485c" strokeDasharray="4 5"/><text x="29" y={y(v)+4} textAnchor="end">{v}</text></g>)}
   <path d={`M38 24V110H578`} stroke="#7590a5" fill="none"/>
   <polyline points={path(below)} fill="none" stroke="#87dbff" strokeWidth="2"/>
   <polyline points={path(above)} fill="none" stroke="#e8c48b" strokeWidth="2.4"/>
   <path d={`M${x(frame)} 20V110`} stroke="#ecf4fb" strokeDasharray="3 4" opacity=".8"/>
   <circle cx={x(frame)} cy={y(Math.abs(below.states[3*frame]))} r="3.1" fill="#87dbff"/>
   <circle cx={x(frame)} cy={y(Math.abs(above.states[3*frame]))} r="3.1" fill="#e8c48b"/>
   <text x="38" y="132">0</text><text x="578" y="132" textAnchor="end">20</text><text x={W/2} y="148" textAnchor="middle">τ</text>
  </svg>
  <div className={s.legend}><span><i style={{background:'#87dbff'}}/>r = 0.5</span><span><i style={{background:'#e8c48b'}}/>r = {ratio}</span></div>
 </figure>;
}
export function LorenzConvectionLab({locale}:{locale:CaseLocale}){
 const es=locale==='es',[ratio,setRatio]=useState<RayleighRatio>(DEFAULT_R),[frame,setFrame]=useState(last),[visible,setVisible]=useState(false),[playing,setPlaying]=useState(false);
 const region=useRef<HTMLElement>(null),clock=useRef(last);
 const changeFrame=(f:number)=>{clock.current=f;setFrame(f)};
 useEffect(()=>{
  const node=region.current;if(!node)return;
  return observeLorenzVisibility(node,()=>setVisible(true),()=>setPlaying(false));
 },[]);
 useEffect(()=>{
  if(!playing)return;
  const startFrame=clock.current;let start:number|undefined,request=0;
  const tick=(now:number)=>{
   start??=now;const f=Math.min(last,startFrame+Math.floor((now-start)/(LORENZ.frameDt*1000)));
   if(f!==clock.current){clock.current=f;setFrame(f)}
   if(f===last)setPlaying(false);else request=requestAnimationFrame(tick)
  };
  request=requestAnimationFrame(tick);return()=>cancelAnimationFrame(request)
 },[playing]);
 const fmt=(v:number,n=2)=>v.toLocaleString(locale,{minimumFractionDigits:n,maximumFractionDigits:n});
 const modal=modeAt(lorenzTimeline(ratio),frame);
 return <section ref={region} className={s.panel} id="lorenz-convection-lab" tabIndex={-1} data-case-stop aria-labelledby="lorenz-convection-title" data-lorenz-frame={frame} data-lorenz-playing={playing}>
  <header><p className={s.kicker}>MATTER / {es?'DINÁMICA TÉRMICA':'THERMAL DYNAMICS'}</p><h3 id="lorenz-convection-title">{es?'Cuando el calor comienza a circular':'When heat begins to circulate'}</h3>
   <p>{es?'Dos capas con el mismo perfil conductivo de referencia y las mismas amplitudes modales iniciales. Por debajo del umbral la conducción vuelve a dominar; por encima aparece circulación organizada.':'Two layers with the same reference conductive profile and initial modal amplitudes. Below threshold conduction dominates again; above it, organized circulation emerges.'}</p></header>
  <div className={s.controls} data-lorenz-controls>
   <div><span>{es?'Rayleigh relativo por encima del umbral':'Supercritical relative Rayleigh number'}</span><div role="group" aria-label={es?'Rayleigh relativo':'Relative Rayleigh number'}>
    {([1.5,3] as const).map(r=><button type="button" key={r} aria-pressed={ratio===r} onClick={()=>{setPlaying(false);setRatio(r)}}>{r.toLocaleString(locale)}</button>)}
   </div></div>
   <div><label htmlFor="lorenz-time">{es?'Tiempo adimensional':'Dimensionless time'} <strong>τ = {fmt(frame*LORENZ.frameDt)}</strong></label>
    <input id="lorenz-time" type="range" min="0" max={last} step="1" value={frame} aria-valuetext={`τ = ${fmt(frame*LORENZ.frameDt)}`} onChange={e=>{setPlaying(false);changeFrame(Number(e.target.value))}}/>
   </div>
   <div className={s.transport}>
    <button type="button" onClick={()=>{setPlaying(false);changeFrame(0)}}>{es?'Reiniciar':'Reset'}</button>
    <button type="button" onClick={()=>{if(playing){setPlaying(false);return}if(clock.current===last)changeFrame(0);setPlaying(true)}}>{playing?(es?'Pausar':'Pause'):(es?'Reproducir':'Play')}</button>
   </div>
  </div>
  <div className={s.fields}><Field ratio={.5} frame={frame} visible={visible} es={es}/><Field ratio={ratio} frame={frame} visible={visible} es={es}/></div>
  <div className={s.colorLegend}><div><span>{es?'Frío':'Cold'} 0</span><span>{es?'Temperatura normalizada T*':'Normalized temperature T*'}</span><span>1 {es?'Caliente':'Hot'}</span></div><i style={{background:`linear-gradient(90deg,${LORENZ_COLORS.map((c,i)=>`rgb(${c.join(',')}) ${100*i/(LORENZ_COLORS.length-1)}%`).join(',')})`}}/></div>
  <p className={s.note}>{es?'Falso color de temperatura a escala fija. Las líneas blancas son trayectorias de trazadores pasivos en el campo calculado durante la última unidad τ, no adornos ni trayectorias de calor. Reproducción: una unidad τ por segundo de pantalla.':'Fixed-scale temperature false color. White lines are passive tracer paths in the computed velocity field over the preceding unit of τ, not decorative particles or heat trajectories. Playback: one unit of τ per screen second.'}</p>
  <History ratio={ratio} frame={frame} es={es}/>
  <div className={s.metrics}>
   <div><small>{es?'Rayleigh crítico · deslizamiento libre':'Stress-free critical Rayleigh number'}</small><strong>{fmt(LORENZ.criticalRa,2)}</strong></div>
   <div><small>{es?'Autovalor lineal dominante · debajo / encima':'Dominant linear eigenvalue · below / above'}</small><strong>{fmt(originGrowthRate(.5),3)} / {fmt(originGrowthRate(ratio),3)}</strong></div>
   <div><small>{es?'Flujo modal medio en el volumen':'Modal volume-mean flux ratio'}</small><strong data-lorenz-volume={volumeNu(ratio,modal)}>{fmt(volumeNu(ratio,modal),3)}×</strong></div>
  </div>
  <p className={s.note}>{es?'Modelo de Lorenz de tres modos, derivado de Rayleigh–Bénard bajo la aproximación de Boussinesq: Pr = 10, placas isotérmicas de deslizamiento libre, dominio horizontal periódico. r = Ra/Ra crítico; se usa el mismo tiempo adimensional τ en ambas capas. Los cocientes de flujo son los del modelo truncado; pueden diferir durante el transitorio y coinciden en el equilibrio convectivo. No es una simulación CFD completa, un tanque medido ni turbulencia real.':'Lorenz three-mode model derived from Rayleigh–Bénard under the Boussinesq approximation: Pr = 10, stress-free isothermal plates, horizontally periodic domain. r = Ra/critical Ra; both layers use the same dimensionless clock τ. Flux ratios belong to the truncated model; they may differ during the transient and agree at convective equilibrium. Not full CFD, a measured tank, or real turbulence.'} <a href="https://wind.mit.edu/~emanuel/Lorenz/EdLorenz/Deterministic_63.pdf">Lorenz (1963), Eq. 17–34</a>.</p>
  <noscript><style>{'[data-lorenz-controls],[data-lorenz-view]{display:none!important}'}</style><p className={s.note}>{es?'Vista calculada estática, r = 0,5 y r = 3 en τ = 20.':'Computed static view, r = 0.5 and r = 3 at τ = 20.'}</p></noscript>
 </section>
}
