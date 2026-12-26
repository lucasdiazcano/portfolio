'use client';
import {useEffect,useRef,useState} from 'react';
import Image from 'next/image';
import type {CaseLocale} from './caseRegistry';
import {createExperiment,DEFAULT_PARAMETERS,FIELD_UM,RADIUS_UM,STEP_SECONDS,trapCoefficients,type Point,type Snapshot,type TrapParameters} from './brownianTrap';
import s from './BrownianTrapLab.module.css';
import {BrownianExposureLab} from './BrownianExposureLab';

const W=360,H=300,PPU=W/FIELD_UM;
const colours=['#78d8bc','#f0bb86'] as const;
type Trails={free:Point[];trap:Point[]};
const coordinate=(p:Point):Point=>[W/2+p[0]*PPU,H/2-p[1]*PPU];

/** Synthetic projected bead with scalar Gaussian optical blur approximation.
 * In-focus Airy FWHM ≈ .514 λ/NA (.53µm/.65), Gaussian σ=FWHM/2.355.
 * Fixed pixel gain and background; no independent per-panel contrast changes.
 */
function makeBead():HTMLCanvasElement {
 const c=document.createElement('canvas');const size=160;
 c.width=size;c.height=size;
 const ctx=c.getContext('2d')!;
 // Render projected sphere chord profile, then Gaussian blur (not a measured PSF).
 const src=document.createElement('canvas');src.width=size;src.height=size;
 const b=src.getContext('2d')!,im=b.createImageData(size,size),radius=RADIUS_UM*PPU;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const q=((x+.5-size/2)**2+(y+.5-size/2)**2)/(radius*radius),i=4*(y*size+x);
  if(q<=1){const v=Math.sqrt(1-q);im.data[i]=im.data[i+1]=im.data[i+2]=248;im.data[i+3]=Math.round(250*v)}
 }
 b.putImageData(im,0,0);
 ctx.filter='blur('+(.514*.53/.65/2.355*PPU).toFixed(4)+'px)';ctx.drawImage(src,0,0);ctx.filter='none';
 return c;
}
function draw(canvas:HTMLCanvasElement|null,bead:HTMLCanvasElement,points:Point[],pos:Point,j:number,trapped:boolean,sigma:number){
 const ctx=canvas?.getContext('2d');if(!ctx)return;
 ctx.fillStyle='#080e16';ctx.fillRect(0,0,W,H);
 // Fixed, deliberately faint optical field annotation. No fake particles or camera motion.
 ctx.strokeStyle='#283746';ctx.lineWidth=1;ctx.strokeRect(.5,.5,W-1,H-1);
 if(trapped){
  ctx.save();ctx.strokeStyle='#88a9c7';ctx.globalAlpha=.38;ctx.setLineDash([3,4]);
  ctx.beginPath();ctx.arc(W/2,H/2,2*sigma*PPU,0,2*Math.PI);ctx.stroke();ctx.restore();
 }
 if(points.length>1){
  ctx.beginPath();points.forEach((p,k)=>{const [x,y]=coordinate(p);if(k===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)});
  ctx.strokeStyle=colours[j];ctx.globalAlpha=.86;ctx.lineWidth=1.35;ctx.stroke();ctx.globalAlpha=1;
 }
 const [x,y]=coordinate(pos);ctx.drawImage(bead,x-bead.width/2,y-bead.height/2);
 ctx.fillStyle='#e6edf3';ctx.fillRect(14,H-17,PPU,2);
 ctx.font='11px system-ui';ctx.textAlign='left';ctx.fillText('1 μm',14,H-23);
}
function append(trails:Trails,state:Snapshot){
 trails.free.push(state.free);trails.trap.push(state.trap);
 if(trails.free.length>180)trails.free.shift();
 if(trails.trap.length>180)trails.trap.shift();
}

export function BrownianTrapLab({locale}:{locale:CaseLocale}){
 const es=locale==='es';
 const [parameters,setParameters]=useState<TrapParameters>(DEFAULT_PARAMETERS);
 const [playing,setPlaying]=useState(false);
 const [snapshot,setSnapshot]=useState<Snapshot>(()=>createExperiment(DEFAULT_PARAMETERS).snapshot());
 const freeCanvas=useRef<HTMLCanvasElement>(null),trapCanvas=useRef<HTMLCanvasElement>(null);
 const model=useRef<ReturnType<typeof createExperiment>|null>(null),trails=useRef<Trails>({free:[],trap:[]});
 const beadRef=useRef<HTMLCanvasElement|null>(null);
 const section=useRef<HTMLElement|null>(null),epoch=useRef(0);
 const coeff=trapCoefficients(parameters);
 const paint=(v:Snapshot,c=coeff)=>{
  if(!beadRef.current)beadRef.current=makeBead();
  draw(freeCanvas.current,beadRef.current,trails.current.free,v.free,0,false,Math.sqrt(c.variance));
  draw(trapCanvas.current,beadRef.current,trails.current.trap,v.trap,1,true,Math.sqrt(c.variance));
 };
 function initialize(next:TrapParameters){
  epoch.current++;model.current=createExperiment(next);
  const v=model.current.snapshot();
  trails.current={free:[v.free],trap:[v.trap]};
  paint(v,model.current.coefficients);return v;
 }
 function edit(next:TrapParameters){setPlaying(false);setParameters(next);setSnapshot(initialize(next))}
 useEffect(()=>{
  initialize(DEFAULT_PARAMETERS);
  // Initial snapshot is already seeded in state; this initializes the canvas/ref only.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 useEffect(()=>{
  if(!playing)return;
  let raf=0,previous=0,accum=0,lastPaint=0,lastStatus=0;
  const runEpoch=epoch.current;
  const pause=()=>{if(epoch.current!==runEpoch)return;if(model.current){const v=model.current.snapshot();paint(v);setSnapshot(v)}setPlaying(false)};
  const onHide=()=>{if(document.hidden)pause()};
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const onReduced=(e:MediaQueryListEvent)=>{if(e.matches)pause()};
  const animate=(now:number)=>{
   if(epoch.current!==runEpoch)return;
   if(document.hidden){pause();return}
   if(!previous)previous=now;
   // Bounded catch-up; hidden time is never advanced.
   accum+=Math.min(.05,Math.max(0,(now-previous)/1000));previous=now;
   if(model.current){
    let next:Snapshot|undefined;
    while(accum>=STEP_SECONDS){next=model.current.step();accum-=STEP_SECONDS;append(trails.current,next)}
    if(next&&now-lastPaint>=1000/60){paint(next);lastPaint=now}
    if(next&&now-lastStatus>=250){setSnapshot(next);lastStatus=now}
   }
   raf=requestAnimationFrame(animate);
  };
  raf=requestAnimationFrame(animate);
  document.addEventListener('visibilitychange',onHide);motion.addEventListener('change',onReduced);
  const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{if(entries.some(e=>!e.isIntersecting))pause()});
  if(section.current)observer?.observe(section.current);
  return ()=>{cancelAnimationFrame(raf);observer?.disconnect();document.removeEventListener('visibilitychange',onHide);motion.removeEventListener('change',onReduced)};
  // Callback intentionally captures fixed coefficients for this parameter epoch.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[playing,parameters]);
 function step(){setPlaying(false);if(!model.current)return;const v=model.current.step(4);append(trails.current,v);paint(v);setSnapshot(v)}
 function toggle(){
  if(playing){setPlaying(false);if(model.current){const v=model.current.snapshot();paint(v);setSnapshot(v)}}
  else setPlaying(true);
 }
 const fmt=(x:number,d=3)=>x.toLocaleString(locale,{minimumFractionDigits:d,maximumFractionDigits:d});
 const plotEnd=Math.max(5,Math.ceil(snapshot.seconds/5)*5);
 const plotMax=Math.max(.6,Math.sqrt(4*coeff.D*plotEnd)*1.14);
 const X=(t:number)=>44+408*t/plotEnd,Y=(r:number)=>115-90*r/plotMax;
 const curve=Array.from({length:81},(_,i)=>{const t=plotEnd*i/80;return X(t)+','+Y(Math.sqrt(4*coeff.D*t))}).join(' ');
 const titleFree=es?'Difusión libre':'Free diffusion',titleTrap=es?'Trampa armónica':'Harmonic trap';
 const off=(p:Point)=>Math.abs(p[0])>FIELD_UM/2||Math.abs(p[1])>FIELD_UM*H/W/2;
 return <section ref={section} id="brownian-trap-lab" tabIndex={-1} data-case-stop data-brownian-trap data-brownian-time={snapshot.seconds.toFixed(6)} data-brownian-playing={playing} className={s.lab} aria-labelledby="brownian-trap-title">
  <header className={s.head}><p className={s.kicker}>ME / {es?'MOVIMIENTO TÉRMICO':'THERMAL MOTION'}</p>
   <h2 id="brownian-trap-title">{es?'Cómo una trampa óptica confina el movimiento browniano.':'How an optical trap confines Brownian motion.'}</h2>
   <p>{es?'Una esfera fluorescente de radio 0,5 µm difunde libremente en agua. Otra está en un potencial armónico ideal que la empuja hacia el centro. Ambas conservan el movimiento aleatorio.':'A fluorescent bead of radius 0.5 µm diffuses freely in water. Another sits in an ideal harmonic well that pulls it toward the center. Both keep moving randomly.'}</p>
  </header>
  <div className={s.controls} data-brownian-live>
   <label>{es?'Rigidez de la trampa':'Trap stiffness'} <output>{fmt(parameters.stiffnessPnPerUm,2)} pN/µm</output><input type="range" min=".05" max="1" step=".01" value={parameters.stiffnessPnPerUm} onChange={e=>edit({...parameters,stiffnessPnPerUm:+e.target.value})}/></label>
   <label>{es?'Temperatura del agua':'Water temperature'} <output>{parameters.temperatureC} °C</output><input type="range" min="15" max="35" step="1" value={parameters.temperatureC} onChange={e=>edit({...parameters,temperatureC:+e.target.value})}/></label>
   <div className={s.buttons}>
    <button type="button" data-active={playing} onClick={toggle}>{playing?(es?'Pausar':'Pause'):(es?'Reproducir':'Play')}</button>
    <button type="button" onClick={step} disabled={playing}>{es?'Un cuadro':'One frame'}</button>
    <button type="button" onClick={()=>edit(parameters)}>{es?'Reiniciar':'Reset'}</button>
   </div>
  </div>
  <div className={s.grid} data-brownian-live>
   {[{title:titleFree,ref:freeCanvas,p:snapshot.free,tag:'FREE',expected:snapshot.expectedFree,observed:snapshot.freeRms},{title:titleTrap,ref:trapCanvas,p:snapshot.trap,tag:'OU',expected:snapshot.expectedTrap,observed:snapshot.trapRms}].map((panel,i)=><article key={panel.tag} className={s.panel}>
    <header><strong style={{color:colours[i]}}>{panel.title}</strong><span>{panel.tag} · {es?'6 µm de ancho':'6 µm wide'}</span></header>
    <canvas ref={panel.ref} width={W} height={H} role="img" aria-label={i===0?(es?'Vista sintética de una esfera libre y su trayectoria.':'Synthetic view of a free bead and its trajectory.'):(es?'Vista sintética de una esfera atrapada, su trayectoria y círculo de dos sigmas.':'Synthetic view of a trapped bead, its trajectory and two-sigma circle.')}/>
    <p className={s.position}>{es?'Posición':'Position'}: ({fmt(panel.p[0],2)}, {fmt(panel.p[1],2)}) µm {off(panel.p)&&<b>{es?'Fuera del visor':'Outside the field'}</b>}</p>
    <dl><div><dt>{es?'RMS radial simulado':'Simulated radial RMS'}</dt><dd data-brownian-rms={panel.tag}>{fmt(panel.observed)} µm</dd></div><div><dt>{es?'RMS radial esperado':'Expected radial RMS'}</dt><dd>{fmt(panel.expected)} µm</dd></div></dl>
   </article>)}
  </div>
  <div className={s.readout} data-brownian-live>
   <div><small>{es?'Tiempo simulado':'Simulation time'}</small><strong>{fmt(snapshot.seconds,2)} s</strong></div>
   <div><small>{es?'Difusión de ambas':'Diffusion in both'}</small><strong>D {fmt(coeff.D)} µm²/s</strong></div>
   <div><small>{es?'Sigma por eje · trampa':'Per-axis trap sigma'}</small><strong>{fmt(Math.sqrt(coeff.variance))} µm</strong></div>
   <div><small>{es?'Relajación · trampa':'Trap relaxation'}</small><strong>{fmt(coeff.tau*1000,0)} ms</strong></div>
  </div>
  <figure className={s.plot} data-brownian-live>
   <figcaption>{es?'RMS radial esperado desde el centro · no es MSD por retardo':'Expected radial RMS about the center · not lag MSD'}</figcaption>
   <svg viewBox="0 0 480 145" role="img" aria-label={es?'Difusión libre: RMS radial crece con la raíz del tiempo. Trampa: RMS de equilibrio constante. Los puntos indican el RMS simulado actual.':'Free diffusion: radial RMS grows with the square root of time. Trap: constant equilibrium RMS. Points mark the current simulated RMS.'}>
    {[0,.5,1].map(f=><g key={f}><path d={'M44 '+Y(f*plotMax)+'H452'} stroke="#40556c" strokeWidth=".7"/><text x="38" y={Y(f*plotMax)+3} textAnchor="end">{fmt(f*plotMax,1)}</text></g>)}
    {[0,.5,1].map(f=><g key={f}><path d={'M'+X(f*plotEnd)+' 25V115'} stroke="#40556c" strokeWidth=".7"/><text x={X(f*plotEnd)} y="129" textAnchor="middle">{fmt(f*plotEnd,1)}</text></g>)}
    <text x="44" y="14">µm</text><text x="452" y="142" textAnchor="end">s</text>
    <polyline points={curve} stroke={colours[0]} strokeWidth="2.25" fill="none"/>
    <path d={'M44 '+Y(snapshot.expectedTrap)+'H452'} stroke={colours[1]} strokeWidth="2.25" fill="none" strokeDasharray="5 3"/>
    <path d={'M'+X(snapshot.seconds)+' 25V115'} stroke="#d6e4f0" strokeWidth=".8" strokeDasharray="2 3"/>
    <circle cx={X(snapshot.seconds)} cy={Y(snapshot.freeRms)} r="3" fill={colours[0]} stroke="#09121e"/>
    <circle cx={X(snapshot.seconds)} cy={Y(snapshot.trapRms)} r="3" fill={colours[1]} stroke="#09121e"/>
   </svg><p>{es?'Curvas analíticas · puntos del conjunto simulado actual.':'Analytic curves · markers from the current simulated ensembles.'}</p>
  </figure>
  <p className={s.note}>{es?'La ruta dibujada es una sola trayectoria, no un promedio. Los RMS simulados usan 128 trayectorias independientes por panel. La trampa empieza en equilibrio; la libre en el origen. No hay pared en el borde del visor. El círculo punteado marca 2σ por eje (contiene ≈86,5% de la distribución isotrópica de equilibrio). Cambiar un parámetro inicia una corrida nueva.':'The plotted track is one trajectory, not an average. Simulated RMS values use 128 independent trajectories per panel. The trap starts in equilibrium; free diffusion starts at the origin. The viewport edge is not a wall. The dotted circle marks twice the per-axis sigma (≈86.5% of the isotropic equilibrium distribution). Changing a parameter starts a new run.'}</p>
  <details className={s.details}><summary>{es?'Modelo, hipótesis y límites':'Model, assumptions and limits'}</summary>
   <p>{es?'Stokes–Einstein D=kBT/(6πηa); viscosidad aproximada interpolada de agua a 15–35°C. El proceso de Ornstein–Uhlenbeck usa transición gaussiana exacta a 120 pasos/s. σ²=kBT/κ.':'Stokes–Einstein D=kBT/(6πηa); approximate interpolated water viscosity at 15–35°C. The Ornstein–Uhlenbeck process uses exact Gaussian transitions at 120 steps/s. σ²=kBT/κ.'}</p>
   <p>{es?'Imagen sintética de fluorescencia en foco con esfera proyectada y PSF gaussiana aproximada (530 nm, NA 0,65); trayectoria superpuesta. No es una cámara medida, no calcula la fuerza del haz ni calentamiento, paredes, hidrodinámica acoplada o inercia.':'Synthetic in-focus fluorescence with projected sphere and approximate Gaussian PSF (530 nm, NA 0.65); track overlay. Not a measured microscope, beam-force calculation, or a model of heating, walls, coupled hydrodynamics or inertia.'}</p>
   <p>{es?'Referencias':'References'}: <a href="https://doi.org/10.1063/1.1645654">Berg-Sørensen &amp; Flyvbjerg (2004)</a> · <a href="https://iapws.org/technical-guidance/release/viscosity">IAPWS</a>.</p>
  </details>
  <BrownianExposureLab locale={locale} parameters={parameters}/>
  <noscript><style>{'#brownian-trap-lab [data-brownian-live]{display:none!important}'}</style><figure className={s.fallback}><Image unoptimized src="/observable/brownian-trap/preview.webp" width={960} height={540} alt={es?'Vista previa estática del experimento de difusión y trampa.':'Static preview of the free diffusion and trap experiment.'} loading="lazy"/></figure><p className={s.note}>{es?'Activá JavaScript para animar trayectorias. En la trampa por defecto σ≈0,227 µm y el RMS radial de equilibrio ≈0,321 µm.':'Enable JavaScript to animate trajectories. The default trap has σ≈0.227 µm and equilibrium radial RMS ≈0.321 µm.'}</p></noscript>
 </section>;
}
