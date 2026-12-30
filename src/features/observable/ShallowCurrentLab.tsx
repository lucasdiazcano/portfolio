'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {CHANNEL,FROUDES,shallowMass,shallowSample,shallowState,shallowSurface,shallowTracer,type ShallowState} from './shallowCurrent';
import type {CaseLocale} from './caseRegistry';
import s from './ShallowCurrentLab.module.css';
const {halfLength:L,width:W,depth:H,duration:D}=CHANNEL, Y=W/2;
const SLOW=4;
const points=(p:number[][])=>p.map(a=>a.map(v=>v.toFixed(3)).join(',')).join(' ');
const range=(n:number,f:(i:number)=>number)=>Array.from({length:n},(_,i)=>f(i));
const labels=range(20,i=>.075+.15*i);
function Channel({state,time,scale,es,narrow}:{state:ShallowState;time:number;scale:number;es:boolean;narrow:boolean}){
 const id=useId().replace(/:/g,''),collision=state.kind==='collision',surface=shallowSurface(state,time);
 const AZ=narrow?Math.PI/4:Math.PI/12, EL=narrow?Math.PI*40/180:Math.PI/6, PIX=narrow?108:174, vw=narrow?420:800, vh=narrow?330:280, cy=narrow?180:162;
 const project=(x:number,y:number,z:number)=>[vw/2+PIX*(x*Math.cos(AZ)-y*Math.sin(AZ)),cy-PIX*(x*Math.sin(AZ)*Math.sin(EL)+y*Math.cos(AZ)*Math.sin(EL)+z*scale*Math.cos(EL))];
 const P=(x:number,y:number,z:number)=>project(x,y,z).map(v=>v.toFixed(3)).join(' ');
 const poly=(v:number[][])=>points(v.map(([x,y,z])=>project(x,y,z)));
 const faceColor=(h:number,slope:number,vertical:boolean)=>{
  // Fixed stylized shading: Schlick reflectance from *rendered* surface normal and
  // simple depth-dependent tint. An illustrative flume cutaway, not optical ray tracing.
  const nx=vertical?Math.sign(slope):-slope*scale/Math.hypot(slope*scale,1),nz=vertical?0:1/Math.hypot(slope*scale,1);
  const dot=Math.abs(nx*Math.sin(AZ)*Math.cos(EL)+nz*Math.sin(EL)),F=.0204+.9796*(1-Math.min(1,dot))**5,depth=1-Math.exp(-3*h);
  const rgb=[32+76*F+16*depth,110+78*F-20*depth,147+82*F-10*depth];
  return {rgb,F};
 };
 const topFaces=surface.slice(0,-1).map((a,i)=>({a,b:surface[i+1],i})).reverse();
 const front=poly([[-L,-Y,0],...surface.map(a=>[a.x,-Y,a.h]),[L,-Y,0]]);
 const tracer=labels.flatMap((a,i)=>[-1,1].flatMap(sign=>[-.18,0,.18].map((y,j)=>({x:shallowTracer(state,a*sign,time),origin:sign,y,id:`${i}-${sign}-${j}`}))));
 return <figure className={s.figure} data-current-kind={state.kind}>
  <figcaption><strong>{collision?(es?'Corrientes enfrentadas':'Opposing currents'):(es?'Corrientes que se separan':'Separating currents')}</strong><span>{state.fr===0?(es?'Agua en reposo':'Water at rest'):collision?(es?'Dos frentes de choque':'Two hydraulic bores'):(es?'Dos abanicos de expansión':'Two rarefaction fans')}</span></figcaption>
  <svg data-channel-stage viewBox={`0 0 ${vw} ${vh}`} role="img" aria-label={collision?(es?'Canal abierto tridimensional: dos corrientes chocan, formando una región de mayor profundidad.':'Three-dimensional open channel: opposing currents produce a deeper central region.'):(es?'Canal abierto tridimensional: las corrientes divergen y forman una región menos profunda.':'Three-dimensional open channel: currents diverge and create a shallower central region.')}>
   <defs>
    <linearGradient id={id+'bg'} x2="0" y2="1"><stop stopColor="#080f19"/><stop offset="1" stopColor="#152937"/></linearGradient>
    <linearGradient id={id+'bed'} x2="0" y2="1"><stop stopColor="#536b74"/><stop offset="1" stopColor="#203e51"/></linearGradient>
    <linearGradient id={id+'front'} x2="0" y2="1"><stop stopColor="#69c0dc" stopOpacity=".78"/><stop offset=".45" stopColor="#2484ac" stopOpacity=".82"/><stop offset="1" stopColor="#11475f" stopOpacity=".97"/></linearGradient>
    <linearGradient id={id+'glass'} x2="0" y2="1"><stop stopColor="#b8e9ff" stopOpacity=".12"/><stop offset="1" stopColor="#719eac" stopOpacity=".045"/></linearGradient>
    <radialGradient id={id+'gold'} cx=".32" cy=".24"><stop stopColor="#fff3c8"/><stop offset=".46" stopColor="#efbd66"/><stop offset="1" stopColor="#9c5f2d"/></radialGradient>
    <radialGradient id={id+'cyan'} cx=".32" cy=".24"><stop stopColor="#e6fcff"/><stop offset=".46" stopColor="#91dded"/><stop offset="1" stopColor="#2e6c8c"/></radialGradient>
   </defs>
   <rect width={vw} height={vh} fill={`url(#${id}bg)`}/>
   <ellipse cx={vw/2} cy={narrow?196:180} rx={narrow?174:365} ry={narrow?42:63} transform={`rotate(${narrow?-32:-7} ${vw/2} ${narrow?196:180})`} fill="#080d13" opacity=".55"/>
   <polygon points={poly([[-L,-Y,-.016],[L,-Y,-.016],[L,Y,-.016],[-L,Y,-.016]])} fill="#2a4353" stroke="#52707c"/>
   <polygon points={poly([[-L,-Y,0],[L,-Y,0],[L,Y,0],[-L,Y,0]])} fill={`url(#${id}bed)`} stroke="#76919c"/>
   {range(17,i=>-L+i*.25).map(x=><path key={x} d={`M${P(x,-Y,0)}L${P(x,Y,0)}`} stroke="#8296a0" strokeOpacity=".3"/>)}
   <polygon points={poly([[-L,Y,0],[L,Y,0],[L,Y,.28],[-L,Y,.28]])} fill={`url(#${id}glass)`} stroke="#7eabba" strokeOpacity=".55"/>
   <path d={`M${P(-L,Y,.28)}L${P(L,Y,.28)}`} stroke="#ade0ee" strokeOpacity=".55" strokeWidth="2"/>
   <polygon points={front} fill={`url(#${id}front)`} stroke="#52abc7" strokeWidth=".6"/>
   {topFaces.map(({a,b,i})=>{const dx=b.x-a.x,slope=dx===0?Math.sign(b.h-a.h):(b.h-a.h)/dx,mid=(a.h+b.h)/2;
    const {rgb,F}=faceColor(mid,slope,dx===0),c=(gain:number)=>'rgb('+rgb.map(v=>Math.round(Math.min(255,v*gain))).join(',')+')';
    // A fixed broad studio reflection across the section, weighted by Fresnel;
    // no invented ripples. All strip positions derive from the exact geometry.
    const near=project((a.x+b.x)/2,-Y,mid),far=project((a.x+b.x)/2,Y,mid),gid=id+'sur'+i;
    return <g key={i}><defs><linearGradient id={gid} gradientUnits="userSpaceOnUse" x1={near[0]} y1={near[1]} x2={far[0]} y2={far[1]}><stop stopColor={c(.88)}/><stop offset=".30" stopColor={c(1.10+.35*F)}/><stop offset=".52" stopColor={c(1.03+.18*F)}/><stop offset="1" stopColor={c(.91)}/></linearGradient></defs><polygon data-water-segment={i} data-x0={a.x} data-x1={b.x} data-h0={a.h} data-h1={b.h} points={poly([[a.x,-Y,a.h],[b.x,-Y,b.h],[b.x,Y,b.h],[a.x,Y,a.h]])} fill={`url(#${gid})`} stroke={`url(#${gid})`} strokeWidth=".32"/></g>;
   })}
   <path d={surface.map((a,i)=>(i?'L':'M')+P(a.x,-Y,a.h)).join(' ')} stroke="#bcecf8" strokeWidth="1.6" fill="none"/>
   <path d={surface.map((a,i)=>(i?'L':'M')+P(a.x,Y,a.h)).join(' ')} stroke="#a4cbd9" strokeWidth=".85" fill="none"/>
   {tracer.filter(tr=>Math.abs(tr.x)<L).sort((a,b)=>b.y-a.y).map(tr=>{const h=shallowSample(state,tr.x,time).h,p=project(tr.x,tr.y,h);return <g key={tr.id} data-x-material={tr.x} data-z-height={h}><ellipse cx={p[0]} cy={p[1]+1.3} rx="3.7" ry="2" fill="#163b4c" opacity=".65"/><circle cx={p[0]} cy={p[1]-1.1} r="2.8" fill={`url(#${id+(tr.origin<0?'gold':'cyan')})`}/></g>})}
   {/* Open transparent viewing wall; no sealed endcaps. */}
   <polygon points={poly([[-L,-Y,0],[L,-Y,0],[L,-Y,.28],[-L,-Y,.28]])} fill={`url(#${id}glass)`} stroke="#9ac9d8" strokeOpacity=".46"/>
   <path d={`M${P(-L,-Y,.28)}L${P(L,-Y,.28)}`} stroke="#a1cedb" strokeOpacity=".53" strokeWidth="1.3"/>
   {[-2,-1,0,1,2].map(x=>{const p=project(x,-Y,-.037);return <g key={x}><path d={`M${P(x,-Y,0)}L${P(x,-Y,-.027)}`} stroke="#b5d2dc"/><text x={p[0]} y={p[1]+12} textAnchor="middle">{x}</text></g>})}
   <text x={vw-17} y={vh-70} textAnchor="end">x (m)</text>
   <g transform="translate(22 42)"><path d={`M0 0H${PIX/2}M0 -5V5M${PIX/2} -5V5`} stroke="#adc5d1" strokeWidth="1.4"/><text x="0" y="18">0.5 m</text></g>
   <g transform={`translate(${vw-37} ${vh-36})`}><path d={`M0 0V${-PIX*.1*scale*Math.cos(EL)}M-5 0H5M-5 ${-PIX*.1*scale*Math.cos(EL)}H5`} stroke="#e8c48b"/><text x="-10" y={-PIX*.05*scale*Math.cos(EL)+4} textAnchor="end" fill="#e8c48b">0.1 m</text></g>
   <text x="18" y="22" className={s.stageLabel}>{scale===1?(es?'Escala real':'True scale'):(es?'Altura ampliada ×'+scale:'Height enlarged ×'+scale)}</text>
  </svg>
  <div className={s.caption}><span>{es?'Profundidad central':'Central depth'}</span><strong data-current-depth={time===0?H:state.middleDepth}>{((time===0?H:state.middleDepth)*100).toLocaleString(es?'es':'en',{maximumFractionDigits:2})} cm</strong><span>{es?'Frente exterior':'Outer front'} {state.fr===0?'—':state.frontSpeed.toLocaleString(es?'es':'en',{maximumFractionDigits:3})+' m/s'}</span></div>
 </figure>;
}
function SectionProfile({collision,separation,time,es,narrow}:{collision:ShallowState;separation:ShallowState;time:number;es:boolean;narrow:boolean}){
 const w=narrow?400:750,right=w-42,left=43;
 const X=(x:number)=>left+(x+2)*(right-left)/4,Ys=(h:number)=>160-h*480;
 const line=(v:ShallowState)=>shallowSurface(v,time).map((p,i)=>(i?'L':'M')+X(p.x)+' '+Ys(p.h)).join(' ');
 return <figure className={s.profile}><figcaption>{es?'Corte longitudinal · misma escala física':'Longitudinal section · same physical scale'}</figcaption><svg viewBox={`0 0 ${w} 197`} role="img" aria-label={es?'Perfiles longitudinales exactos de profundidad para ambas soluciones.':'Exact longitudinal depth profiles for both solutions.'}>
 {[0,.1,.2,.3].map(h=><g key={h}><path d={`M${left} ${Ys(h)}H${right}`} stroke="#345064"/><text x={left-8} y={Ys(h)+4} textAnchor="end">{Math.round(h*100)}</text></g>)}
 {[-2,-1,0,1,2].map(x=><g key={x}><path d={`M${X(x)} 16V160`} stroke="#253e52"/><text x={X(x)} y="181" textAnchor="middle">{x}</text></g>)}
 <text x={left+6} y="12">cm</text><text x={w-6} y="181" textAnchor="end">m</text>
 <path d={line(collision)} fill="none" stroke="#e8c48b" strokeWidth="3"/><path d={line(separation)} fill="none" stroke="#8edcef" strokeDasharray="5 3" strokeWidth="2.7"/>
 </svg><div className={s.legend}><span>{es?'Ámbar: colisión':'Amber: collision'}</span><span>{es?'Cian: separación':'Cyan: separation'}</span></div></figure>;
}
export function ShallowCurrentLab({locale}:{locale:CaseLocale}){
 const es=locale==='es',region=useRef<HTMLElement>(null),media=useRef<HTMLDivElement>(null),clock=useRef(.8),[fr,setFr]=useState<number>(.75),[time,setTime]=useState(.8),[playing,setPlaying]=useState(false),[scale,setScale]=useState(2),[narrow,setNarrow]=useState(false);
 const fmt=(v:number,n=3)=>v.toLocaleString(locale,{minimumFractionDigits:n,maximumFractionDigits:n});
 useEffect(()=>{const mq=window.matchMedia('(max-width:500px)');const sync=()=>setNarrow(mq.matches);sync();mq.addEventListener('change',sync);return()=>mq.removeEventListener('change',sync)},[]);
 const collision=shallowState('collision',fr),separation=shallowState('separation',fr);
 useEffect(()=>{const el=media.current;if(!el)return;const stop=()=>{if(document.hidden)setPlaying(false)};document.addEventListener('visibilitychange',stop);
  const io=typeof IntersectionObserver!=='undefined'?new IntersectionObserver(entries=>{if(!entries.some(e=>e.isIntersecting))setPlaying(false)}):null;io?.observe(el);return()=>{io?.disconnect();document.removeEventListener('visibilitychange',stop)}
 },[]);
 useEffect(()=>{if(!playing)return;let raf=0,last=0,draw=0;const loop=(now:number)=>{if(last){clock.current=Math.min(D,clock.current+(now-last)/(1000*SLOW));if(now-draw>=32||clock.current===D){setTime(clock.current);draw=now}if(clock.current===D){setPlaying(false);return}}last=now;raf=requestAnimationFrame(loop)};raf=requestAnimationFrame(loop);return()=>cancelAnimationFrame(raf)},[playing]);
 const seek=(t:number)=>{clock.current=t;setTime(t);setPlaying(false)},start=()=>{if(playing){setPlaying(false);return}if(clock.current>=D){clock.current=0;setTime(0)}setPlaying(true)};
 return <section ref={region} id="shallow-current-lab" tabIndex={-1} data-case-stop className={s.root} data-current-time={time} data-current-fr={fr} data-current-playing={playing} data-current-scale={scale} aria-labelledby="shallow-current-title">
 <header className={s.head}><p className={s.kicker}>MATTER / {es?'FLUJO DE AGUAS SOMERAS':'SHALLOW-WATER FLOW'}</p><h2 id="shallow-current-title">{es?'Cuando dos corrientes se encuentran.':'When two currents meet.'}</h2><p>{es?'La colisión hace subir el agua y envía dos frentes hacia afuera. Al invertir las velocidades, baja la superficie y aparecen abanicos de expansión. Misma profundidad inicial, gravedad, tiempo y velocidad absoluta.':'Collision raises the water and sends two fronts outward. Reverse the velocities and the surface falls, creating two rarefaction fans. Same initial depth, gravity, time and speed magnitude.'}</p></header>
 <div className={s.deck}>
 <div className={s.pair} ref={media}><Channel state={collision} time={time} scale={scale} es={es} narrow={narrow}/><Channel state={separation} time={time} scale={scale} es={es} narrow={narrow}/></div>
 <p className={s.note}>{es?'Vista oblicua de un canal abierto de 4 × 0,55 m. Superficie derivada de h(x,t), geometría de altura '+(scale===1?'a escala real.':'ampliada ×'+scale+'.')+' Los marcadores muestran trayectorias exactas del flujo medio en profundidad (ámbar: origen izquierdo; cian: derecho), no partículas superficiales reales.':'Oblique view of a 4 × 0.55 m open channel. Surface from h(x,t), height '+(scale===1?'at true scale.':'enlarged ×'+scale+'.')+' Markers follow exact depth-averaged material trajectories (amber: left origin; cyan: right), not literal surface particles.'}</p>
 <div className={s.controls} data-current-js>
 <div><p className={s.kicker}>{es?'NÚMERO DE FROUDE INICIAL':'INITIAL FROUDE NUMBER'}</p><div role="group" aria-label={es?'Número de Froude inicial':'Initial Froude number'} className={s.buttons}>{FROUDES.map(v=><button key={v} type="button" aria-pressed={fr===v} onClick={()=>{setPlaying(false);setFr(v)}}>{v===0?(es?'0 · Reposo':'0 · Rest'):fmt(v,2)}</button>)}</div></div>
 <div><p className={s.kicker}>{es?'ESCALA DE ALTURA':'HEIGHT SCALE'}</p><div role="group" aria-label={es?'Escala de altura':'Height scale'} className={s.buttons}>{[1,2].map(v=><button key={v} type="button" aria-pressed={scale===v} onClick={()=>setScale(v)}>{v===1?(es?'Real ×1':'True ×1'):'×2'}</button>)}</div></div>
 <div className={s.transport}><div className={s.buttons}><button type="button" onClick={start}>{playing?(es?'Pausar':'Pause'):time===D?(es?'Repetir':'Replay'):(es?'Reproducir':'Play')}</button><button type="button" onClick={()=>seek(0)}>{es?'Inicio':'Start'}</button></div><label htmlFor="shallow-current-time">{es?'Tiempo físico · 4× más lento':'Physical time · 4× slower'} <output>{fmt(time,3)} s</output></label><input id="shallow-current-time" type="range" min="0" max={D} step=".001" value={time} aria-valuetext={fmt(time,3)+' s'} onChange={e=>seek(Number(e.currentTarget.value))}/></div>
 </div>
 <SectionProfile collision={collision} separation={separation} time={time} es={es} narrow={narrow}/>
 <div className={s.metrics}><div><small>{es?'Velocidad inicial |u|':'Initial speed |u|'}</small><strong>{fmt(collision.speed)} m/s</strong><span>Fr = |u|/√(gh₀)</span></div><div><small>{es?'Volumen por ancho · colisión':'Volume per width · collision'}</small><strong data-current-mass="collision">{fmt(shallowMass(collision,time),4)} m²</strong><span>{es?'Entrada neta por los extremos':'Net inflow at the ends'}</span></div><div><small>{es?'Volumen por ancho · separación':'Volume per width · separation'}</small><strong data-current-mass="separation">{fmt(shallowMass(separation,time),4)} m²</strong><span>{es?'Salida neta por los extremos':'Net outflow at the ends'}</span></div><div><small>{es?'Pérdida mecánica en choques':'Mechanical loss at bores'}</small><strong>{fmt(collision.loss*1000*time,2)} J/m</strong><span>{es?'ρ ilustrativa 1000 kg/m³ · por ancho':'Illustrative ρ 1000 kg/m³ · per width'}</span></div></div>
 </div>
 <p className={s.note}>{es?'Solución entrópica exacta de Riemann de Saint-Venant en 1D: hₜ+(hu)ₓ=0, (hu)ₜ+(hu²+gh²/2)ₓ=0. Fondo horizontal, h₀=0,10 m, g=9,81 m/s², tiempo hasta 1 s; los frentes no alcanzan los límites de la ventana. Choques discontinuos y abanicos de expansión; el canal intercambia agua con el exterior. Flujo hidroestático promediado en profundidad: no resuelve espuma, salpicaduras ni turbulencia tridimensional. La apariencia del agua es una ilustración sombreada, no un cálculo óptico completo.':'Exact entropy Riemann solution of the 1D Saint-Venant equations: hₜ+(hu)ₓ=0, (hu)ₜ+(hu²+gh²/2)ₓ=0. Horizontal bed, h₀=0.10 m, g=9.81 m/s², time up to 1 s; fronts stay inside the displayed domain. Discontinuous bores and rarefaction fans; the channel exchanges water across its outer ends. Hydrostatic depth-average model: no resolved foam, splashes or 3D turbulence. Water appearance is a shaded illustration, not a complete optical simulation.'} <a href="https://www.clawpack.org/riemann_book/html/Shallow_water.html">Clawpack · Shallow water</a>.</p>
 <noscript><style>{'#shallow-current-lab [data-current-js]{display:none!important}'}</style><p className={s.note}>{es?'Vista estática calculada: Fr=0,75 y t=0,8 s.':'Computed static view: Fr=0.75 and t=0.8 s.'}</p></noscript>
 </section>;
}
