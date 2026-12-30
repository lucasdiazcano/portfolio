'use client';
import {useEffect,useState} from 'react';
import Image from 'next/image';
import type {CaseLocale} from './caseRegistry';
import {AIR_IOR,WATER_IOR,WINDOW_DEPTHS,FLOOR_DEPTH,CRITICAL_DEG,DISK_RADIUS,snellRay,surfaceFootprint} from './snellWindow';
import s from './SnellWindowLab.module.css';
const ROOT='/observable/snell-window/';
const file=(depth:number)=>`water-${String(depth).replace('.','-')}.png`;
function Disk({locale,medium,depth,angle,guide}:{locale:CaseLocale;medium:'air'|'water';depth:number;angle:number|null;guide:boolean}){
 const es=locale==='es',water=medium==='water',marker=angle===null?null:50+50*angle/90;
 return <div className={s.disk}>
  <Image width={480} height={480} sizes="(max-width:760px) 90vw, 46vw" loading="lazy" unoptimized src={ROOT+(water?file(depth):'air.png')}
   alt={water?(es?'Vista sintética que mira hacia arriba bajo agua: ventana circular de cielo refractado, rodeada de reflexión del piso.':'Synthetic up-looking underwater view: circular refracted sky window surrounded by reflected floor.'):(es?'Vista sintética del mismo cielo en aire con proyección circular de 180 grados.':'Synthetic view of the same sky in air using a 180-degree circular projection.')}/>
  {guide&&<svg viewBox="0 0 100 100" className={s.overlay} aria-hidden="true">
   {water&&<circle cx="50" cy="50" r={50*DISK_RADIUS} fill="none" stroke="#f5dfbb" strokeWidth=".55" strokeDasharray="1.4 1.1"/>}
   <path d="M50 50h48" stroke="#0a1628" strokeWidth=".85" opacity=".72"/>
   <path d="M50 50h48" stroke="#f5dfbb" strokeWidth=".28" strokeDasharray="1.2 1.2"/>
   {marker!==null&&<circle data-snell-ray-marker cx={marker} cy="50" r="1.65" fill="#071420" stroke="#fff1d2" strokeWidth=".5"/>}
   <circle cx="50" cy="50" r=".75" fill="#f5dfbb"/>
  </svg>}
 </div>;
}
export function SnellWindowLab({locale}:{locale:CaseLocale}){
 const es=locale==='es';
 const [depth,setDepth]=useState<number>(1),[shownDepth,setShownDepth]=useState<number>(1),[failed,setFailed]=useState(false),[retry,setRetry]=useState(0);
 const [angle,setAngle]=useState(60),[guide,setGuide]=useState(true);
 const ray=snellRay(angle*Math.PI/180,WATER_IOR,AIR_IOR);
 const num=(v:number,n=2)=>v.toLocaleString(locale,{minimumFractionDigits:n,maximumFractionDigits:n});
 const pending=depth!==shownDepth&&!failed;
 useEffect(()=>{
  if(depth===shownDepth)return;
  let alive=true;const im=new window.Image();
  const good=()=>{if(alive){setShownDepth(depth);setFailed(false)}};
  const bad=()=>{if(alive)setFailed(true)};
  if(typeof im.decode==='function'){im.src=ROOT+file(depth);void im.decode().then(good,bad)}else{im.onload=good;im.onerror=bad;im.src=ROOT+file(depth)}
  return()=>{alive=false;im.onload=null;im.onerror=null};
 },[depth,shownDepth,retry]);
 const pickDepth=(d:number)=>{setFailed(false);setDepth(d)};
 // Equal angle scale in both views; physical projected interface footprint
 // changes with depth, unlike the fixed angular boundary.
 const radius=surfaceFootprint(shownDepth);
 return <section id="snell-window-lab" className={s.lab} tabIndex={-1} data-case-stop data-snell-window data-snell-depth={shownDepth} data-snell-angle={angle} data-snell-tir={ray.tir}
  data-snell-reflect={ray.reflected} data-snell-transmit={ray.transmitted} data-snell-radius={radius} aria-labelledby="snell-window-title">
  <header><p className={s.kicker}>ME / {es?'ÓPTICA · VENTANA DE SNELL':'OPTICS · SNELL WINDOW'}</p>
  <h3 id="snell-window-title">{es?'¿Por qué el cielo parece una ventana circular bajo el agua?':'Why does the sky appear as a circular window underwater?'}</h3>
  <p>{es?'Al mirar hacia arriba, la refracción comprime todo el hemisferio exterior en un cono. Fuera de ese cono, la superficie refleja el propio mundo submarino. Ambas vistas usan el mismo cielo y una proyección angular de 180°; no se recorta ni se reescala una fotografía.':'Looking upward, refraction compresses the entire exterior hemisphere into a cone. Outside that cone, the surface reflects the underwater world. Both views use the same sky and a 180° angular projection; neither crops nor rescales a photograph.'}</p></header>
  <div className={s.views} aria-busy={pending}>
   <figure><figcaption><strong>{es?'01 · En el aire':'01 · In air'}</strong><small>n = {num(AIR_IOR,3)} · {ray.thetaOut===null?(es?'sin rayo transmitido':'no transmitted ray'):`θair = ${num(ray.thetaOut*180/Math.PI,1)}°`}</small></figcaption><Disk locale={locale} medium="air" depth={shownDepth} angle={ray.thetaOut===null?null:ray.thetaOut*180/Math.PI} guide={guide}/></figure>
   <figure><figcaption><strong>{es?'02 · Bajo el agua':'02 · Underwater'}</strong><small>n = {num(WATER_IOR,3)} · {num(shownDepth,2)} m · θwater = {angle}°</small></figcaption><Disk locale={locale} medium="water" depth={shownDepth} angle={angle} guide={guide}/></figure>
  </div>
  <div className={s.controls} data-snell-js>
   <fieldset><legend>{es?'Profundidad de la cámara':'Camera depth'}</legend><div className={s.depths}>{WINDOW_DEPTHS.map(d=><button type="button" key={d} data-snell-depth-choice={d} aria-pressed={depth===d} onClick={()=>pickDepth(d)}>{num(d,2)} m</button>)}</div></fieldset>
   <label className={s.angle}>{es?'Ángulo del rayo respecto de la vertical':'Ray angle from vertical'}<output>{num(angle,0)}°</output><input aria-label={es?'Ángulo del rayo':'Ray angle'} type="range" aria-valuetext={`${angle}°`} min={0} max={89} step={1} value={angle} onChange={e=>setAngle(+e.target.value)}/></label>
   <button className={s.guide} type="button" aria-pressed={guide} onClick={()=>setGuide(g=>!g)}>{guide?(es?'Ocultar guías angulares':'Hide angle guides'):(es?'Mostrar guías angulares':'Show angle guides')}</button>
  </div>
  {pending&&<p role="status" className={s.note}>{es?'Cargando profundidad calculada…':'Loading computed depth…'}</p>}
  {failed&&<p role="alert" className={s.note}>{es?'No se pudo cargar esa profundidad. Se mantiene la última vista.':'Could not load that depth. The last view remains.'} <button onClick={()=>{setFailed(false);setRetry(r=>r+1)}} type="button">{es?'Reintentar':'Retry'}</button></p>}
  <div className={s.metrics} aria-live="polite" aria-atomic="true">
   <div><small>{es?'Ángulo crítico (invariante)':'Critical angle (invariant)'}</small><strong data-snell-critical={CRITICAL_DEG}>{num(CRITICAL_DEG,3)}°</strong><span>{es?'Desde la vertical · semiancho':'From vertical · half-angle'}</span></div>
   <div><small>{es?'Radio en la superficie':'Radius at the surface'}</small><strong>{num(radius,3)} m</strong><span>r = d tan θ<sub>c</sub> · {es?'crece con la profundidad':'grows with camera depth'}</span></div>
   <div><small>{es?'Rayo seleccionado':'Selected ray'}</small><strong>{ray.tir?(es?'Reflexión interna total':'Total internal reflection'):(es?'Transmite hacia el aire':'Transmits into air')}</strong><span>{ray.thetaOut===null?(es?'No existe rayo transmitido.':'No transmitted ray exists.'):`θair = ${num(ray.thetaOut*180/Math.PI,2)}°`}</span></div>
  </div>
  <div className={s.power} role="img" aria-label={es?`Potencia reflejada ${num(ray.reflected*100,1)}%, transmitida ${num(ray.transmitted*100,1)}%`:`Reflected power ${num(ray.reflected*100,1)}%, transmitted ${num(ray.transmitted*100,1)}%`}>
   <div><span>{es?'Reflejada':'Reflected'} <b>{num(ray.reflected*100,1)}%</b></span><span>{es?'Transmitida':'Transmitted'} <b>{num(ray.transmitted*100,1)}%</b></span></div><i><span style={{width:ray.reflected*100+'%'}}/><span style={{width:ray.transmitted*100+'%'}}/></i>
  </div>
  <p className={s.note}>{es?`Interfaz plana, luz no polarizada y sin pérdidas en la interfaz. Se trazan rayos hacia un cielo procedural y un piso sintético fijo a ${FLOOR_DEPTH} m bajo la superficie. El color utiliza radiancia reducida L/n², atenuación ilustrativa en agua y una curva de exposición fija; no es una fotografía, ni un sensor calibrado. Las cifras de Fresnel describen potencia de interfaz, no el brillo RGB.`:`Flat interface, unpolarized light and no losses at the interface. Rays trace to a procedural sky and synthetic floor fixed ${FLOOR_DEPTH} m below the surface. Color uses reduced radiance L/n², illustrative water attenuation and a fixed display curve; not a photograph or calibrated sensor. Fresnel readings describe interface power, not RGB brightness.`}</p>
  <p className={s.note}>{es?'Lecturas científicas:':'Scientific references:'} <a href="https://doi.org/10.1111/cgf.15009">Monzon et al. (2024)</a> · <a href="https://doi.org/10.3390/jmse7030070">Molkov &amp; Dolin (2019)</a>.</p>
  <noscript><style>{'#snell-window-lab [data-snell-js]{display:none!important}'}</style><p className={s.note}>{es?'Comparación calculada fija a 1 m y un rayo de 60°.':'Fixed computed comparison at 1 m and a 60° ray.'}</p></noscript>
 </section>;
}
