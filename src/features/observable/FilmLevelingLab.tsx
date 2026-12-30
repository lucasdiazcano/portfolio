'use client';
import {useCallback,useEffect,useId,useRef,useState} from 'react';
import Image from 'next/image';
import type {CaseLocale} from './caseRegistry';
import {FILM_LEVEL,LEVEL_MODES,LEVEL_MIN,LEVEL_MAX,FLUX_SPEED_BOUND,levelPoint,levelMetrics,makeLevelLut,buildLevelBasis,paintLevel,displayRGB} from './filmLeveling';
import s from './FilmLevelingLab.module.css';
const N=FILM_LEVEL.resolution,initial=levelMetrics(0);
const times=[0,.02,.06,.2,.85,3.5,10,16];
let basis:Float32Array[]|null=null,lut:Float32Array|null=null;
const rgb=(h:number)=>'rgb('+displayRGB(h).map(Math.round).join(',')+')';
const colourRamp='linear-gradient(90deg,'+Array.from({length:25},(_,i)=>rgb(LEVEL_MIN+(LEVEL_MAX-LEVEL_MIN)*i/24)).join(',')+')';
export function FilmLevelingLab({locale}:{locale:CaseLocale}){
 const es=locale==='es',id=useId(),media=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null),buffer=useRef<ImageData|null>(null);
 const [visible,setVisible]=useState(false),[ready,setReady]=useState(false),[error,setError]=useState(false);
 const [t,setT]=useState(0),[playing,setPlaying]=useState(false),[speed,setSpeed]=useState(1);
 const [mode,setMode]=useState<'colour'|'height'>('colour'),[flux,setFlux]=useState(false),[probe,setProbe]=useState({x:.36,y:.32});
 const tRef=useRef(0);const changeTime=useCallback((v:number)=>{tRef.current=v;setT(v);},[]);
 const pause=()=>setPlaying(false);
 const seek=(v:number)=>{pause();changeTime(v);};
 useEffect(()=>{
  const el=media.current;if(!el)return;
  const stop=()=>{if(document.hidden)setPlaying(false);};
  document.addEventListener('visibilitychange',stop);
  const io=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{for(const e of entries){if(e.isIntersecting)setVisible(true);else setPlaying(false);}},{threshold:0});
  if(io)io.observe(el);else{const f=requestAnimationFrame(()=>setVisible(true));return()=>{cancelAnimationFrame(f);document.removeEventListener('visibilitychange',stop);};}
  return()=>{io.disconnect();document.removeEventListener('visibilitychange',stop);};
 },[]);
 useEffect(()=>{
  if(!playing)return;
  let request=0,previous: number|null=null;
  const tick=(now:number)=>{
   if(previous!==null){
    // Use elapsed monotonic wall time, not a nominal frame count; 30Hz maximum update.
    const next=Math.min(FILM_LEVEL.duration,tRef.current+(now-previous)/1000*speed);
    if(now-previous<1000/30&&next<FILM_LEVEL.duration){request=requestAnimationFrame(tick);return;}
    changeTime(next);
    if(next>=FILM_LEVEL.duration){setPlaying(false);return;}
   }
   previous=now;request=requestAnimationFrame(tick);
  };
  request=requestAnimationFrame(tick);return()=>cancelAnimationFrame(request);
 },[playing,speed,changeTime]);
 useEffect(()=>{
  if(!visible||!canvas.current)return;
  const request=requestAnimationFrame(()=>{
   const c=canvas.current,ctx=c?.getContext('2d');if(!c||!ctx){setError(true);setReady(false);setPlaying(false);return;}
   const start=performance.now();
   basis??=buildLevelBasis(N);lut??=makeLevelLut();buffer.current??=ctx.createImageData(N,N);
   paintLevel(buffer.current.data,basis,lut,t,mode);ctx.putImageData(buffer.current,0,0);
   c.dataset.levelTime=t.toFixed(6);c.dataset.renderMs=(performance.now()-start).toFixed(2);setReady(true);setError(false);
  });
  return()=>cancelAnimationFrame(request);
 },[visible,t,mode]);
 const sample=levelPoint(probe.x,probe.y,t),before=levelPoint(probe.x,probe.y,0),m=levelMetrics(t),remaining=100*m.energyJm2/initial.energyJm2;
 const num=(n:number,d=2)=>n.toLocaleString(locale,{minimumFractionDigits:d,maximumFractionDigits:d});
 const points=(at:number)=>Array.from({length:161},(_,i)=>{const x=i/160,h=levelPoint(x,probe.y,at).thicknessNm;return (i?'L':'M')+(38+x*310).toFixed(2)+' '+(12+(LEVEL_MAX-h)/(LEVEL_MAX-LEVEL_MIN)*100).toFixed(2);}).join(' ');
 const profile=points(t),orig=points(0),probeX=38+probe.x*310;
 const arrows=flux?Array.from({length:81},(_,i)=>{
  const x=((i%9)+.5)/9,y=(Math.floor(i/9)+.5)/9,v=levelPoint(x,y,t),dx=v.duUmS/FLUX_SPEED_BOUND*24,dy=v.dvUmS/FLUX_SPEED_BOUND*24;
  return {x:x*N,y:y*N,dx,dy};
 }).filter(v=>Math.hypot(v.dx,v.dy)>=1):[];
 return <section id="film-leveling-lab" tabIndex={-1} className={s.root} aria-labelledby="film-leveling-title" data-film-level-time={t.toFixed(6)} data-film-level-playing={playing} data-film-level-mode={mode} data-film-level-ready={ready}>
  <header className={s.head}><p className={s.kicker}>MATTER / {es?'INTERFERENCIA Y FLUJO':'INTERFERENCE & FLOW'}</p><h2 id="film-leveling-title">{es?'Cómo desaparece el relieve invisible.':'How invisible relief disappears.'}</h2><p>{es?'Una película líquida de 500 nm sobre un sustrato transparente redistribuye su relieve por tensión superficial. Las estructuras finas se nivelan antes que las grandes; la interferencia permite observar diferencias de apenas unos nanómetros.':'A 500 nm liquid film on a transparent substrate redistributes its relief by surface tension. Fine structures level out before broad ones; interference reveals differences of only a few nanometres.'}</p></header>
  <div className={s.stage}>
   <div className={s.visual}>
    <div className={s.visor}><span>{mode==='colour'?(es?'REFLEXIÓN DE LUZ BLANCA':'WHITE-LIGHT REFLECTION'):(es?'ESPESOR REAL · ESCALA FIJA':'ACTUAL THICKNESS · FIXED SCALE')}</span><span>280 × 280 µm</span></div>
    <div className={s.media} ref={media}>
     {!ready&&<Image unoptimized src="/observable/film-leveling/level-0.png" alt={es?'Interferencia espectral inicial calculada de una película líquida sobre vidrio.':'Computed initial spectral interference of a liquid film on glass.'} width={N} height={N} loading="lazy"/>}
     <canvas ref={canvas} width={N} height={N} role="img" aria-label={es?'Visualización calculada del espesor y la interferencia óptica del líquido.':'Computed visualization of liquid thickness and optical interference.'} style={{visibility:ready?'visible':'hidden'}} onPointerDown={e=>{const r=e.currentTarget.getBoundingClientRect();setProbe({x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))});}}/>
     {ready&&<svg className={s.overlay} viewBox="0 0 480 480" aria-hidden="true"><defs><marker id={id+'arrow'} markerWidth="3.5" markerHeight="3.5" refX="3" refY="1.75" orient="auto" markerUnits="strokeWidth"><path d="M0 0L3.5 1.75L0 3.5Z" fill="#fff"/></marker></defs>
      {arrows.map((a,i)=><path key={i} d={'M'+a.x+' '+a.y+'l'+a.dx+' '+a.dy} stroke="#fff" strokeWidth="1.25" fill="none" markerEnd={'url(#'+id+'arrow)'} className={s.arrow}/>)}
      <circle cx={probe.x*N} cy={probe.y*N} r="9" stroke="#fff" strokeWidth="1.7" fill="none" className={s.probe}/><circle cx={probe.x*N} cy={probe.y*N} r="2" fill="#fff"/>
     </svg>}
    </div>
    {mode==='height'?<div className={s.scale}><span>{LEVEL_MIN} nm</span><i className={s.grey}/><span>{LEVEL_MAX} nm</span></div>:<div className={s.scale}><span>{LEVEL_MIN} nm</span><i style={{background:colourRamp}}/><span>{LEVEL_MAX} nm</span></div>}
    <div className={s.transport} data-level-js>
     <button type="button" disabled={!visible||error} aria-pressed={playing} onClick={()=>{if(playing)pause();else{if(t>=FILM_LEVEL.duration)changeTime(0);setPlaying(true);}}}>{playing?(es?'Pausar':'Pause'):(es?'Reproducir':'Play')}</button>
     <label htmlFor={id+'time'}>{es?'Tiempo físico':'Physical time'} <output>{num(t,3)} s</output></label>
     <input id={id+'time'} type="range" min={0} max={FILM_LEVEL.duration} step={.001} value={t} aria-valuetext={num(t,3)+' s'} onChange={e=>seek(Number(e.currentTarget.value))}/>
    </div>
    <div className={s.speeds} data-level-js role="group" aria-label={es?'Velocidad de observación':'Observation speed'}>{[.25,1,4].map(v=><button key={v} type="button" aria-pressed={speed===v} onClick={()=>setSpeed(v)}>{num(v,v===.25?2:0)}×</button>)}</div>
    <div className={s.presets} data-level-js role="group" aria-label={es?'Tiempos físicos':'Physical times'}>{times.map(v=><button type="button" key={v} aria-pressed={Math.abs(t-v)<.0001} onClick={()=>seek(v)}>{v===0?(es?'Inicio':'Start'):num(v,v===.02||v===.06||v===.85?2:v===.2||v===3.5?1:0)+' s'}</button>)}</div>
    {error&&<p role="status" className={s.note}>{es?'No se pudo iniciar el lienzo. Se conserva la vista calculada inicial; las cifras siguen siendo analíticas.':'Canvas could not start. The computed initial view remains; numeric results remain analytic.'}</p>}
   </div>
   <aside className={s.info}>
    <div className={s.modes} data-level-js role="group" aria-label={es?'Visualización':'View'}><button type="button" aria-pressed={mode==='colour'} onClick={()=>setMode('colour')}>{es?'Interferencia':'Interference'}</button><button type="button" aria-pressed={mode==='height'} onClick={()=>setMode('height')}>{es?'Espesor':'Thickness'}</button><button type="button" aria-pressed={flux} onClick={()=>setFlux(v=>!v)}>{es?'Flujo':'Flow'}</button></div>
    {flux&&<p className={s.note}>{es?'Flechas del promedio de velocidad en profundidad calculado. Escala fija: ':'Computed depth-averaged velocity arrows. Fixed scale: '}{num(FLUX_SPEED_BOUND,2)} µm/s → 24px {es?'en la imagen nativa; se omiten flechas subpíxel.':'at native image size; subpixel arrows omitted.'}</p>}
    <dl className={s.metrics} aria-live={playing?'off':'polite'}>
     <div><dt>{es?'Espesor medio conservado':'Conserved mean thickness'}</dt><dd>{num(m.meanNm,0)} nm</dd></div>
     <div><dt>{es?'RMS del relieve':'Relief RMS'}</dt><dd>{num(m.rmsNm)} nm</dd></div>
     <div><dt>{es?'Energía capilar del relieve':'Relief capillary energy'}</dt><dd>{num(remaining,3)}%</dd></div>
     <div><dt>{es?'Sonda local':'Local probe'} <small>{num(probe.x*280,0)}, {num(probe.y*280,0)} µm</small></dt><dd><i style={{background:rgb(sample.thicknessNm)}}/>{num(sample.thicknessNm)} nm</dd></div>
    </dl>
    <div className={s.probes} data-level-js role="group" aria-label={es?'Puntos de sonda':'Probe points'}>{[[.36,.32,es?'Inicial':'Initial'],[.5,.5,es?'Centro':'Centre'],[.76,.72,es?'Inferior':'Lower']].map(([x,y,label])=><button key={String(label)} type="button" onClick={()=>setProbe({x:Number(x),y:Number(y)})}>{label}</button>)}</div>
    <div className={s.profile}><p className={s.kicker}>{es?'CORTE HORIZONTAL · NM':'HORIZONTAL PROFILE · NM'}</p><svg viewBox="0 0 370 132" role="img" aria-label={es?'Perfil inicial gris y actual cian, a la altura elegida.':'Initial grey and current cyan thickness profiles at the selected height.'}>
     {[LEVEL_MIN,FILM_LEVEL.meanNm,LEVEL_MAX].map(h=>{const y=12+(LEVEL_MAX-h)/(LEVEL_MAX-LEVEL_MIN)*100;return <g key={h}><path d={'M38 '+y+'H348'} stroke="#3d596b" strokeDasharray="4 4"/><text x="33" y={y+3} textAnchor="end">{h}</text></g>;})}
     <path d={orig} stroke="#89a3b3" strokeDasharray="3 3" fill="none"/><path d={profile} stroke="#a3ecff" strokeWidth="2" fill="none"/><path d={'M'+probeX+' 12V112'} stroke="#e8c48b" strokeDasharray="3 3"/><circle cx={probeX} cy={12+(LEVEL_MAX-sample.thicknessNm)/(LEVEL_MAX-LEVEL_MIN)*100} r="3" fill="#e8c48b"/>
     <text x="38" y="128">0</text><text x="348" y="128" textAnchor="end">280 µm</text></svg><p>{es?'Inicial (gris), actual (cian).':'Initial (grey), current (cyan).'} {num(before.thicknessNm)} → {num(sample.thicknessNm)} nm.</p></div>
    <div className={s.decay}><p className={s.kicker}>{es?'AMPLITUD POR ESCALA':'AMPLITUDE BY SCALE'}</p>{[...LEVEL_MODES].map((v,i)=>({v,i})).sort((a,b)=>b.v.wavelengthM-a.v.wavelengthM).map(({v,i})=><div key={i}><span>{num(v.wavelengthM*1e6,0)} µm</span><div><i style={{width:(100*m.amplitudesNm[i]/v.amplitudeNm)+'%'}}/></div><small>{m.amplitudesNm[i]>0&&m.amplitudesNm[i]<.005?' < '+num(.01,2):num(m.amplitudesNm[i],2)} nm</small></div>)}
    <p className={s.note}>{es?'Cada modo decae e⁻ᴰᵏ⁴ᵗ. El ancho de barra es su amplitud relativa inicial.':'Each mode decays as e⁻ᴰᵏ⁴ᵗ. Bar width is relative to its initial amplitude.'}</p></div>
   </aside>
  </div>
  <p className={s.note}>{es?'Modelo de lubricación lineal, película periódica soportada, sin evaporación ni ruptura. μ=0,025 Pa·s; γ=0,020 N/m; perturbación ≤12% del espesor medio. Reflexión de Airy a incidencia normal aire/líquido/vidrio (1 / 1,4 / 1,8), 81 muestras de un espectro de energía igual. Observador CIE 1931 aproximado, blanco normalizado. Ganancia fija 8; rojo fuera de gama recortado solo al mostrar sRGB. Material ilustrativo, no fotografía ni medición.':'Linear lubrication model, supported periodic film, no evaporation or rupture. μ=0.025 Pa·s; γ=0.020 N/m; perturbation ≤12% of mean thickness. Normal-incidence air/liquid/glass (1 / 1.4 / 1.8) Airy reflection, 81 equal-energy spectral samples. Approximate CIE 1931 observer, white-normalized. Fixed gain 8; out-of-gamut red clipped only for sRGB display. Illustrative material, not a photograph or measurement.'}</p>
  <noscript><style>{'#film-leveling-lab [data-level-js]{display:none!important}'}</style><p className={s.note}>{es?'Referencia inicial calculada. JavaScript habilita el movimiento y la sonda.':'Computed initial reference. JavaScript enables motion and the probe.'}</p></noscript>
 </section>;
}
