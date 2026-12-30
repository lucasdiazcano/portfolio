'use client';
import {useEffect,useRef,useState} from 'react';
import type {CaseLocale} from './caseRegistry';
import {DEPTH_RATIOS,ORBIT_WAVELENGTHS,finiteWave,orbitalAxes,waveParticle,surfaceElevation,type FiniteWave} from './finiteDepthWave';
import s from './FiniteDepthWaveLab.module.css';
const TWO_PI=2*Math.PI;
const WALL_PERIOD=5;
const rows=[.12,.46,.76,1];
const xs=Array.from({length:7},(_,i)=>(i+1)*.25);
function WaveSection({w,phase,es,magnification}:{w:FiniteWave;phase:number;es:boolean;magnification:number}){
 const xx=(x:number)=>60+300*x/w.lambda,yy=(z:number)=>76-300*z/w.lambda;
 const line=Array.from({length:145},(_,i)=>{const x=w.lambda*2*i/144;return `${xx(x)},${yy(magnification*surfaceElevation(w,x,phase))}`}).join(' ');
 const bed=yy(-w.h);
 const surface=`M${line.replaceAll(' ',' L')} L660,${bed} L60,${bed} Z`;
 return <svg className={s.water} viewBox={`0 0 720 ${bed+58}`} role="img" aria-label={es?'Corte a escala del agua, superficie ondulada, fondo impermeable y partículas en órbitas lineales.':'Scaled water section, wavy surface, impermeable bottom and particles on linear orbits.'}>
 <defs><linearGradient id="orbit-water-fill" x2="0" y2="1"><stop stopColor="#167e9a" stopOpacity=".8"/><stop offset="1" stopColor="#082c50"/></linearGradient><pattern id="orbit-bed-hatch" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M0 10L10 0" stroke="#554e42" strokeWidth=".8"/></pattern><clipPath id="orbit-domain"><rect x="60" y="48" width="600" height={bed-48+4}/></clipPath></defs>
 <rect x="60" y="36" width="600" height={bed-36+24} fill="#06121e"/>
 <path d={surface} fill="url(#orbit-water-fill)"/>
 <path d="M60 76H660" stroke="#9ab0c0" strokeDasharray="5 4" opacity=".6"/>
 <g clipPath="url(#orbit-domain)">
 {[.25,.5,.75,1,1.25,1.5,1.75].map(q=><path key={q} d={`M${xx(q*w.lambda)} 62 V${bed}`} stroke="#274d65" opacity=".55"/>)}
 {rows.flatMap((fraction,j)=>xs.map((x,i)=>{const x0=x*w.lambda,z= -w.h*fraction,p=waveParticle(w,x0,z,phase),a=orbitalAxes(w,z),cx=xx(x0),cy=yy(z),px=xx(x0+p.dx*magnification),py=yy(z+p.dz*magnification);
 const dx=magnification*p.u/w.omega*300/w.lambda,dy=-magnification*p.v/w.omega*300/w.lambda;
 return <g key={`${i}-${j}`}><ellipse cx={cx} cy={cy} rx={300*magnification*a.horizontal/w.lambda} ry={300*magnification*a.vertical/w.lambda} stroke="#a1d6eb" fill="none" opacity=".8" strokeWidth=".8"/>{j===3&&<path d={`M${cx-300*magnification*a.horizontal/w.lambda} ${cy}H${cx+300*magnification*a.horizontal/w.lambda}`} stroke="#a1d6eb"/>}<line x1={px} y1={py} x2={px+dx} y2={py+dy} stroke="#e8c48b" strokeWidth="1.4"/><circle cx={px} cy={py} r="2.8" fill="#edfaff" stroke="#0a304c" strokeWidth=".7"/></g>}))}
 </g>
 <polyline points={line} stroke="#b7f4ff" strokeWidth="2.4" fill="none"/>
 <rect x="60" y={bed+1} width="600" height={24} fill="#272a2d"/><rect x="60" y={bed+1} width="600" height={24} fill="url(#orbit-bed-hatch)"/>
 <path d={`M60 ${bed}H660`} stroke="#e8c48b" strokeWidth="2"/>
 <path d={`M42 76V${bed}M37 76H47M37 ${bed}H47`} stroke="#9cb8ca"/>
 <text x="38" y={(76+bed)/2} textAnchor="end" fontSize="13">h</text>
 <text x="60" y="26" fill="#b7f4ff" fontSize="14">{es?'Superficie · z = 0 en reposo':'Surface · z = 0 at rest'}</text>
 <text x="655" y={bed+17} textAnchor="end" fill="#e8c48b" fontSize="13">{es?'Fondo · w = 0':'Bed · w = 0'}</text>
 <path d={`M60 ${bed+39}H360M60 ${bed+34}V${bed+44}M360 ${bed+34}V${bed+44}`} stroke="#b7cbd9"/><text x="210" y={bed+53} textAnchor="middle" fontSize="13">λ = {(w.lambda*1000).toLocaleString(es?'es':'en')} mm</text>
 <text x="660" y={bed+53} textAnchor="end" fontSize="12">{es?'Escala x/z igual':'Equal x/z scale'}</text>
 </svg>
}
function OrbitDetail({w,phase,es,locale}:{w:FiniteWave;phase:number;es:boolean;locale:CaseLocale}){
 const fmt=(n:number)=>n.toLocaleString(locale,{maximumFractionDigits:2,minimumFractionDigits:2});
 const unit=(meters:number)=>meters>0&&meters<1e-5?`${fmt(meters*1e6)} µm`:`${fmt(meters*1000)} mm`;
 const detail=[0,.5,1];
 return <svg className={s.detail} viewBox="0 0 350 320" role="img" aria-label={es?'Órbitas ampliadas de superficie, media profundidad y fondo en igual escala.':'Magnified surface, mid-depth and bed orbits at equal scale.'}>
 {detail.map((r,i)=>{const z=-r*w.h,a=orbitalAxes(w,z),p=waveParticle(w,0,z,phase),cx=100,cy=55+i*95,scale=40/w.a,h=a.horizontal*scale,v=a.vertical*scale;
 return <g key={r}><path d={`M15 ${cy}H185M${cx} ${cy-42}V${cy+42}`} stroke="#28475f" strokeDasharray="3 4"/>
 {v>1e-9?<ellipse cx={cx} cy={cy} rx={h} ry={v} stroke="#87dbff" strokeWidth="1.5" fill="#144666" fillOpacity=".25"/>:<path d={`M${cx-h} ${cy}H${cx+h}`} stroke="#87dbff" strokeWidth="1.5"/>}
 <circle cx={cx+p.dx*scale} cy={cy-p.dz*scale} r="4.4" fill="#e8c48b"/>
 <text x="196" y={cy-12} fontSize="15" fill="#f0f7ff">{(es?['Superficie','Mitad','Fondo']:['Surface','Mid-depth','Bed'])[i]}</text>
 <text x="196" y={cy+8} fontSize="13">H = {unit(a.horizontal)}</text><text x="196" y={cy+24} fontSize="13">V = {unit(a.vertical)}</text></g>})}
 <path d="M16 307H56M16 303V311M56 303V311" stroke="#b7cbd9"/><text x="65" y="311" fontSize="12">a = {unit(w.a)}</text>
 </svg>
}
function OrbitDepthProfile({w,es}:{w:FiniteWave;es:boolean}){
 const xx=(r:number)=>62+570*r/1.6,yy=(f:number)=>24+108*f;
 const points=(axis:'horizontal'|'vertical')=>Array.from({length:81},(_,i)=>{const f=i/80,a=orbitalAxes(w,-w.h*f);return `${xx(a[axis]/w.a)},${yy(f)}`}).join(' ');
 return <div className={s.profile}><p>{es?'Semiejes por profundidad · relativos a la amplitud de superficie a':'Semiaxes versus depth · relative to surface amplitude a'}</p><svg viewBox="0 0 720 159" role="img" aria-label={es?'Perfil de semiejes horizontal y vertical desde la superficie al fondo.':'Horizontal and vertical semiaxis profiles from surface to bed.'}>
 {[0,.5,1,1.5].map(v=><g key={v}><path d={`M${xx(v)} 24V132`} stroke="#2b4760"/><text x={xx(v)} y="149" textAnchor="middle" fontSize="13">{v}</text></g>)}
 {[0,.5,1].map(f=><g key={f}><path d={`M62 ${yy(f)}H632`} stroke="#2b4760"/><text x="51" y={yy(f)+4} textAnchor="end" fontSize="13">{f===0?'0':f===1?'h':'h/2'}</text></g>)}
 <polyline points={points('horizontal')} stroke="#e8c48b" strokeWidth="2.4" fill="none"/><polyline points={points('vertical')} stroke="#87dbff" strokeWidth="2.4" strokeDasharray="6 4" fill="none"/><text x="632" y="149" textAnchor="end" fontSize="13">/ a</text>
 </svg><div className={s.profileLegend}><span>{es?'Horizontal (continua)':'Horizontal (solid)'}</span><span>{es?'Vertical (discontinua)':'Vertical (dashed)'}</span></div></div>
}
export function FiniteDepthWaveLab({locale,onPlay}:{locale:CaseLocale;onPlay?:()=>void}){
 const es=locale==='es',[waveIndex,setWaveIndex]=useState(2),[depthIndex,setDepthIndex]=useState(1),[phase,setPhase]=useState(0),[playing,setPlaying]=useState(false),[magnify,setMagnify]=useState(false);
 const phaseRef=useRef(0),section=useRef<HTMLElement>(null);
 const w=finiteWave(ORBIT_WAVELENGTHS[waveIndex],DEPTH_RATIOS[depthIndex]),fmt=(v:number,n=2)=>v.toLocaleString(locale,{minimumFractionDigits:n,maximumFractionDigits:n});
 useEffect(()=>{if(!playing)return;let id=0,last=0,draw=0;const loop=(clock:number)=>{if(last){phaseRef.current=(phaseRef.current+(clock-last)*TWO_PI/(WALL_PERIOD*1000))%TWO_PI;if(clock-draw>=32){setPhase(phaseRef.current);draw=clock}}last=clock;id=requestAnimationFrame(loop)};id=requestAnimationFrame(loop);return()=>cancelAnimationFrame(id)},[playing]);
 useEffect(()=>{const el=section.current;if(!el)return;const stop=()=>{if(document.hidden)setPlaying(false)};const io=new IntersectionObserver(entries=>{if(!entries[0]?.isIntersecting)setPlaying(false)});io.observe(el);document.addEventListener('visibilitychange',stop);return()=>{io.disconnect();document.removeEventListener('visibilitychange',stop)}},[]);
 const scrub=(fraction:number)=>{setPlaying(false);phaseRef.current=fraction*TWO_PI;setPhase(phaseRef.current)};
 return <section ref={section} className={s.panel} id="finite-depth-wave-lab" tabIndex={-1} data-case-stop data-depth-ratio={w.depthRatio} data-wavelength-mm={w.lambda*1000} data-wave-phase={phase} data-playing={playing} data-motion-magnification={magnify?5:1} aria-labelledby="finite-depth-wave-title">
 <header><p className={s.kicker}>ME / {es?'CINEMÁTICA · PROFUNDIDAD FINITA':'KINEMATICS · FINITE DEPTH'}</p><h3 id="finite-depth-wave-title">{es?'¿Cómo se mueve el agua debajo de una ola?':'How does water move beneath a wave?'}</h3><p>{es?'La cresta viaja, pero las partículas de agua oscilan alrededor de posiciones de equilibrio. Al acercarse al fondo impermeable, sus órbitas se vuelven elipses y finalmente segmentos horizontales.':'The crest travels, but water particles oscillate around equilibrium locations. Near the impermeable bed, their orbits flatten into ellipses and finally horizontal segments.'}</p></header>
 <div className={s.controls} data-orbit-controls><div><span>{es?'Longitud de onda λ':'Wavelength λ'}</span><div role="group" aria-label={es?'Longitud de onda orbital':'Orbital wavelength'}>{ORBIT_WAVELENGTHS.map((l,i)=><button key={l} aria-pressed={waveIndex===i} type="button" onClick={()=>setWaveIndex(i)}>{l.toLocaleString(locale)} mm</button>)}</div></div><div><span>{es?'Profundidad h':'Depth h'} = {fmt(w.h*1000)} mm</span><div role="group" aria-label={es?'Profundidad relativa':'Relative depth'}>{DEPTH_RATIOS.map((d,i)=><button key={d} aria-pressed={depthIndex===i} type="button" onClick={()=>setDepthIndex(i)}>{['⅛','¼','½','1'][i]} λ</button>)}</div></div>
 <div className={s.transport}><button type="button" onClick={()=>{if(!playing)onPlay?.();setPlaying(x=>!x)}}>{playing?(es?'Pausar':'Pause'):(es?'Reproducir':'Play')}</button><label htmlFor="orbital-phase">{es?'Fase del ciclo':'Cycle phase'} <strong>{fmt(phase/TWO_PI*360,0)}°</strong></label><input id="orbital-phase" type="range" min="0" max="1" step=".005" value={phase/TWO_PI} onChange={e=>scrub(Number(e.target.value))} aria-valuetext={`${fmt(phase/TWO_PI*360,0)}°`}/></div><button type="button" className={s.magnify} aria-pressed={magnify} onClick={()=>setMagnify(v=>!v)}>{magnify?(es?'Movimiento ampliado ×5':'Motion magnified ×5'):(es?'Ampliar movimiento ×5':'Magnify motion ×5')}</button></div>
 <div className={s.grid}><figure><figcaption>{es?'Sección 2D · misma escala horizontal y vertical':'2D section · same horizontal and vertical scale'} {magnify?(es?'· desplazamientos ×5 (solo visual)':'· displacements ×5 (visual only)'):''}</figcaption><WaveSection w={w} phase={phase} es={es} magnification={magnify?5:1}/><p>{es?'Puntos blancos: posición instantánea. Trazos dorados: dirección y magnitud relativa de la velocidad (escalada por 1/ω). Contornos azules: órbitas.':'White dots: instantaneous position. Gold strokes: velocity direction and relative magnitude (scaled by 1/ω). Blue outlines: orbits.'}</p><OrbitDepthProfile w={w} es={es}/></figure>
 <figure><figcaption>{es?'Órbitas ampliadas · escala común':'Magnified orbits · common scale'}</figcaption><OrbitDetail w={w} phase={phase} es={es} locale={locale}/><p>{es?'H y V: semiejes horizontal y vertical. La escala del recuadro es distinta de la sección principal; vale lo mismo para los tres niveles.':'H and V: horizontal and vertical semiaxes. The inset uses a different scale from the main section, shared by all three levels.'}</p></figure></div>
 <div className={s.metrics}><div><small>{es?'Fase · cresta':'Phase · crest'}</small><strong data-orbit-phase-speed={w.phase}>{fmt(w.phase*100)} cm/s</strong></div><div><small>{es?'Grupo · paquete estrecho':'Group · narrowband packet'}</small><strong data-orbit-group-speed={w.group}>{fmt(w.group*100)} cm/s</strong></div><div><small>{es?'Período físico':'Physical period'}</small><strong>{fmt(1000/w.frequency,1)} ms</strong></div><div><small>{es?'Velocidad vertical del fondo':'Vertical velocity at bed'}</small><strong>{fmt(0)} cm/s</strong></div></div>
 <p className={s.note}>{es?'Modelo lineal, inviscido e incompresible de agua a 20 °C, a·k ≤ 0,05 y a/h ≤ 0,025. La representación ralentiza cada período a cinco segundos. En este orden de aproximación no hay deriva de Stokes ni transporte neto de partículas; la velocidad de grupo describe una envolvente estrecha, no estas órbitas. El fondo permite deslizamiento horizontal (sin viscosidad). No es una filmación de agua real.':'Linear, inviscid, incompressible water model at 20 °C, a·k ≤ 0.05 and a/h ≤ 0.025. Each physical period is slowed to five seconds. At this order there is no Stokes drift or net particle transport; group speed describes a narrowband envelope, not these orbits. The bed permits horizontal slip (inviscid model). Not a recording of real water.'} <a href="https://doi.org/10.1088/1367-2630/ab376a">New Journal of Physics (2019)</a> · <a href="https://thales.mit.edu/bush/wp-content/uploads/2024/03/Lec-8-Waves.pdf">MIT Waves</a>.</p>
 <noscript><style>{'[data-orbit-controls]{display:none!important}'}</style><p className={s.note}>{es?'Vista estática inicial de la onda.':'Initial static wave view.'}</p></noscript>
 </section>
}
