'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import Image from 'next/image';
import type {CaseLocale} from './caseRegistry';
import {ROTATING_CRITICAL,ROTATING_WATER,rotatingState,waterHeight,type RotatingState} from './rotatingWater';
import {renderRotatingWater,WATER_IMAGE} from './rotatingWaterImage';
import s from './RotatingWaterLab.module.css';
function Vessel({q,reference,es}:{q:RotatingState;reference:boolean;es:boolean}){
 const c=useRef<HTMLCanvasElement>(null),[shown,setShown]=useState<number|null>(null);
 const busy=shown!==q.rpm,label=(reference?(es?'Referencia · ':'Reference · '):(es?'Rotación · ':'Rotation · '))+(shown??q.rpm)+' rpm';
 useEffect(()=>{const ctx=c.current?.getContext('2d');if(!ctx)return;const im=ctx.createImageData(WATER_IMAGE.width,WATER_IMAGE.height);let raf=0,y=0;
  // Small row batches yield to the browser between frames. A new target cancels the unfinished buffer.
  const draw=()=>{const end=Math.min(WATER_IMAGE.height,y+12);renderRotatingWater(q,im.data,WATER_IMAGE.width,WATER_IMAGE.height,y,end);y=end;if(y<WATER_IMAGE.height)raf=requestAnimationFrame(draw);else{ctx.putImageData(im,0,0);setShown(q.rpm)}};
  raf=requestAnimationFrame(draw);return()=>cancelAnimationFrame(raf);
 },[q]);
 return <figure aria-busy={busy}><figcaption>{label}{busy&&<small>{es?'Calculando':'Calculating'} {q.rpm} rpm…</small>}</figcaption><canvas ref={c} {...WATER_IMAGE} role="img" aria-label={label} data-rendered-rpm={shown??'pending'}/></figure>
}
function Section({q,es}:{q:RotatingState;es:boolean}){
 const radius=ROTATING_WATER.radius,xy=(r:number,z:number)=>[220+352*r/(2*radius),236-z*352/(2*radius)];
 const edge=[...Array(121)].map((_,i)=>{const r=radius*(2*i/120-1);return xy(r,waterHeight(q,Math.abs(r))).join(',')});
 const wet=q.dryRadius>0;
 const side=(sign:number)=>{const pts=Array.from({length:81},(_,i)=>{const r=sign*(q.dryRadius+(radius-q.dryRadius)*i/80);return xy(r,waterHeight(q,Math.abs(r))).join(',')});return [xy(sign*q.dryRadius,0).join(','),...pts,xy(sign*radius,0).join(',')].join(' ')};
 const [xDry]=xy(q.dryRadius,0),[xLeft]=xy(-q.dryRadius,0);
 return <figure className={s.section}><figcaption><strong>{es?'Corte diametral · misma escala x/z':'Diametral section · equal x/z scale'}</strong></figcaption><svg viewBox="0 0 440 278" role="img" aria-label={es?'Profundidad en función del radio y núcleo seco':'Depth by radius and dry central core'}>
 {[0,15,30,45,55].map(mm=><g key={mm}><line x1="44" x2="396" y1={xy(0,mm/1000)[1]} y2={xy(0,mm/1000)[1]} stroke="#334b61" strokeDasharray="3 5"/><text x="38" y={xy(0,mm/1000)[1]+4} textAnchor="end">{mm}</text></g>)}
 <text x="13" y="20">mm</text><path d={`M44 ${xy(0,.055)[1]}V236H396V${xy(0,.055)[1]}`} fill="none" stroke="#9db3c7" strokeWidth="4"/>
 {wet?<><polygon points={side(-1)} fill="#24738f" fillOpacity=".72"/><polygon points={side(1)} fill="#24738f" fillOpacity=".72"/></>:<polygon points={['44,236',...edge,'396,236'].join(' ')} fill="#24738f" fillOpacity=".72"/>}
 <polyline points={edge.join(' ')} stroke="#a0e6fc" strokeWidth="2" fill="none"/>
 {q.dryRadius>0&&<><line x1={xLeft} x2={xDry} y1="236" y2="236" stroke="#e8c48b" strokeWidth="4"/><text x="220" y="259" textAnchor="middle" fill="#e8c48b">{es?'núcleo seco':'dry core'} · {(q.dryRadius*2000).toLocaleString(es?'es':'en',{minimumFractionDigits:1,maximumFractionDigits:1})} mm</text></>}
 <text x="44" y="252" textAnchor="middle">−50</text><text x="396" y="252" textAnchor="middle">50</text><text x="405" y="270">mm</text>
 </svg></figure>
}
export function RotatingWaterLab({locale}:{locale:CaseLocale}){
 const es=locale==='es',section=useRef<HTMLElement>(null),[visible,setVisible]=useState(false),[rpm,setRpm]=useState(220),q=useMemo(()=>rotatingState(rpm),[rpm]),still=useMemo(()=>rotatingState(0),[]),fmt=(v:number,k=1)=>v.toLocaleString(locale,{minimumFractionDigits:k,maximumFractionDigits:k});
 useEffect(()=>{if(typeof IntersectionObserver==='undefined'){const frame=requestAnimationFrame(()=>setVisible(true));return()=>cancelAnimationFrame(frame)}const ob=new IntersectionObserver(e=>{if(e.some(x=>x.isIntersecting)){setVisible(true);ob.disconnect()}},{rootMargin:'350px'});if(section.current)ob.observe(section.current);return()=>ob.disconnect()},[]);
 return <section ref={section} id="rotating-water-lab" data-case-stop tabIndex={-1} aria-labelledby="rotating-water-title" className={s.lab} data-rotating-rpm={rpm} data-rotating-dry={q.dryRadius}>
 <header><p className={s.kicker}>ME / {es?'HIDROSTÁTICA EN ROTACIÓN':'ROTATING HYDROSTATICS'}</p><h2 id="rotating-water-title">{es?'Cuando el agua deja el centro.':'When water leaves the center.'}</h2><p>{es?'Al girar durante suficiente tiempo, el líquido comparte la rotación del recipiente. La presión y la gravedad determinan una superficie parabólica; si la velocidad supera el umbral, el fondo queda seco en el centro.':'After spinning long enough, the liquid shares the vessel’s rotation. Pressure and gravity determine a parabolic free surface; above a threshold, the center of the bottom becomes dry.'}</p></header>
 <div data-rotating-controls>
 <label className={s.slider} htmlFor="rotation-rpm"><span>{es?'Velocidad de rotación':'Rotation rate'}</span><output>{fmt(rpm,0)} rpm</output></label><input id="rotation-rpm" type="range" min="0" max="220" step="1" value={rpm} onChange={e=>setRpm(Number(e.target.value))}/>
 <div className={s.buttons}>{[0,100,147,180,220].map(r=><button type="button" key={r} aria-pressed={rpm===r} onClick={()=>setRpm(r)}>{r} rpm</button>)}</div>
 <div className={s.panes}>{visible?<><Vessel q={still} reference es={es}/><Vessel q={q} reference={false} es={es}/></>:<Image unoptimized src="/observable/experiment-index/visual/rotating-water-lab.webp" width="320" height="180" alt={es?'Comparación calculada de recipientes':'Computed vessel comparison'}/>}</div>
 <p className={s.note}>{es?'Vista ortográfica sintética: el mismo fondo marcado, refracción de Snell, reflexión de Fresnel de paneles de estudio y absorción ilustrativa fija; una sola reflexión. No es una fotografía.':'Synthetic orthographic view: same marked floor, Snell refraction, Fresnel reflection of studio panels and fixed illustrative absorption; single reflection. Not a photograph.'}</p>
 <Section q={q} es={es}/>
 <dl className={s.metrics}><div><dt>{es?'Centro':'Center'}</dt><dd>{fmt(q.center*1000,2)} mm</dd></div><div><dt>{es?'Borde del agua':'Water rim'}</dt><dd>{fmt(q.rim*1000,2)} mm</dd></div><div><dt>{es?'Radio seco':'Dry radius'}</dt><dd>{fmt(q.dryRadius*1000,2)} mm</dd></div><div><dt>{es?'Volumen constante':'Constant volume'}</dt><dd>{fmt(q.volume*1e6,2)} mL</dd></div></dl>
 <p className={s.note}>{es?'Radio 50 mm, profundidad inicial 15 mm, pared 55 mm. Umbral de núcleo seco:':'Radius 50 mm, initial depth 15 mm, wall height 55 mm. Dry-core threshold:'} <strong>{fmt(ROTATING_CRITICAL,3)} rpm.</strong> {es?'Equilibrio rígido bajo gravedad, sin menisco, agitación transitoria, turbulencia ni vórtice de desagüe.':'Rigid-body equilibrium under gravity, without meniscus, spin-up, turbulence or drain vortex.'} <a href="https://doi.org/10.1021/acsomega.1c02823">ACS Omega (2021)</a>.</p>
 </div>
 <noscript><style>{'#rotating-water-lab [data-rotating-controls]{display:none!important}'}</style><p>{es?'Comparación de equilibrio: a 220 rpm el radio seco llega a 28,90 mm y el agua sube a 45,04 mm en la pared.':'Equilibrium comparison: at 220 rpm the dry radius reaches 28.90 mm and water rises to 45.04 mm at the wall.'}</p><Image unoptimized src="/observable/experiment-index/visual/rotating-water-lab.webp" width="320" height="180" alt={es?'Captura de las dos superficies de equilibrio':'Captured two equilibrium surfaces'}/></noscript>
 </section>
}
