'use client';
import {useEffect,useRef,useState} from 'react';
import type {CaseLocale} from './caseRegistry';
import rawData from './poissonData.json';
import s from './PoissonSpotLab.module.css';

type SpotCase={
  distanceMm:number;
  image:string;
  macroImage:string;
  macroExtentMm:number;
  extentMm:number; // full width/height of square screen field
  centerIntensity:number;
  halfMaxWidthUm:number|null; // diameter between first half-maximum crossings, not radius
  radial:{radiusUm:number;intensity:number}[];
};
type SpotData={
  wavelengthNm:number;
  diskRadiusMm:number;
  cases:SpotCase[];
};
const data=rawData as SpotData;
const defaultIndex=0;
const xMax=150; // same central radial window for all distances, micrometres
const yMax=Math.max(1.25, ...data.cases.flatMap(c=>c.radial.filter(p=>p.radiusUm<=xMax).map(p=>p.intensity)))*1.03;
const x=(r:number)=>46+405*r/xMax;
const y=(i:number)=>154-125*i/yMax;
const asset=(name:string)=>name.startsWith('/')?name:'/observable/poisson-spot/'+name;
function SpotImage({reading,locale,macro=false}:{reading:SpotCase;locale:CaseLocale;macro?:boolean}){
  const [failed,setFailed]=useState(false),es=locale==='es';
  const ref=useRef<HTMLImageElement>(null);
  useEffect(()=>{
    const id=requestAnimationFrame(()=>{const img=ref.current;if(img?.complete&&!img.naturalWidth)setFailed(true);});
    return()=>cancelAnimationFrame(id);
  },[]);
  if(failed)return <div className={s.fallback} role="status">{es?'Imagen no disponible. La curva y los valores calculados siguen visibles.':'Image unavailable. The calculated curve and readings remain visible.'}</div>;
  return (
    /* eslint-disable-next-line @next/next/no-img-element -- generated local numerical intensity image */
    <img ref={ref} src={asset(macro?reading.macroImage:reading.image)} width={601} height={601} loading="lazy" decoding="async"
      onError={()=>setFailed(true)}
      alt={es?`${macro?'Ampliación central: ':'Campo completo: '}patrón de difracción calculado, pantalla a ${reading.distanceMm} milímetros: punto luminoso central dentro de la sombra circular y franjas concéntricas.`:`${macro?'Central magnification: ':'Full field: '}computed diffraction pattern, screen ${reading.distanceMm} millimeters away: bright center within the circular shadow, surrounded by concentric fringes.`}/>
  );
}
function Field({reading,locale,macro=false,geometric=false}:{reading:SpotCase;locale:CaseLocale;macro?:boolean;geometric?:boolean}){
  const es=locale==='es',extent=macro?reading.macroExtentMm:reading.extentMm,scale=macro ? .05 : .25;
  const fmt=(v:number)=>v.toLocaleString(locale,{minimumFractionDigits:2,maximumFractionDigits:2});
  return <figure className={s.figure}>
   <div className={s.imageWrap}>{geometric?<div className={s.geometricField} role="img" aria-label={es?'Predicción de óptica geométrica: sombra negra de 1 mm, iluminada alrededor.':'Geometric optics prediction: black 1 mm shadow with light around it.'}><span style={{width:`${2*data.diskRadiusMm/extent*100}%`}}/></div>:<SpotImage key={reading.distanceMm} reading={reading} locale={locale} macro={macro}/>}
    <div className={s.scaleOverlay} role="img" aria-label={es?`Escala: ${fmt(scale)} milímetros.`:`Scale: ${fmt(scale)} millimeters.`}>
      <span className={s.scaleLine} style={{width:`${scale/extent*100}%`}}/><span>{macro?'50 µm':fmt(scale)+' mm'}</span>
    </div>
   </div>
   <figcaption><strong>{macro?(es?'Ampliación central':'Central magnification'):(geometric?(es?'Predicción geométrica':'Geometric prediction'):(es?'Campo completo':'Full field'))}</strong><span>{fmt(extent)} × {fmt(extent)} mm</span></figcaption>
  </figure>
}
function Setup({locale,distanceMm}:{locale:CaseLocale;distanceMm:number}){
 const es=locale==='es';
 return <figure className={s.setup}><svg viewBox="0 0 480 100" role="img" aria-label={es?`Esquema lateral, no a escala. Onda plana atraviesa el espacio alrededor del disco opaco de un milímetro y llega a la pantalla situada ${distanceMm} milímetros detrás.`:`Side schematic, not to scale. Plane wave passes around the one-millimeter opaque disk toward the screen ${distanceMm} millimeters behind it.`}>
  {[45,67,89].map(v=><path key={v} d={`M${v} 27V73`} stroke="#87dbff" strokeWidth="1.5"/>)}
  <path d="M104 50H150l-8-5m8 5l-8 5" stroke="#87dbff" fill="none" strokeWidth="1.6"/>
  <path d="M194 24V76" stroke="#e8c48b" strokeWidth="5" strokeLinecap="round"/>
  <path d="M199 86H396m-197-5v10m197-10v10" stroke="#b4c6d6" strokeWidth="1" fill="none"/>
  <path d="M401 22V78" stroke="#dce8f4" strokeWidth="2"/>
  <circle cx="401" cy="50" r="3.3" fill="#e8c48b"/>
  <text x="68" y="17" textAnchor="middle">{es?'Onda plana':'Plane wave'}</text>
  <text x="194" y="17" textAnchor="middle">{es?'Disco · 1 mm':'Disk · 1 mm'}</text>
  <text x="401" y="17" textAnchor="middle">{es?'Pantalla':'Screen'}</text>
  <text x="298" y="98" textAnchor="middle">{distanceMm} mm</text>
 </svg><figcaption>{es?'Esquema lateral, no a escala. El disco de 1 mm bloquearía el centro de la sombra según la óptica geométrica.':'Side schematic, not to scale. The 1 mm disk would block the shadow center according to geometric optics.'}</figcaption></figure>
}
export function PoissonSpotLab({locale}:{locale:CaseLocale}){
 const es=locale==='es',[index,setIndex]=useState(defaultIndex),[geometric,setGeometric]=useState(false),c=data.cases[index];
 const fmt=(v:number,digits=1)=>v.toLocaleString(locale,{maximumFractionDigits:digits,minimumFractionDigits:digits});
 const fresnel=data.diskRadiusMm**2/(data.wavelengthNm*1e-6*c.distanceMm);
 const cut=c.radial.filter(p=>p.radiusUm<=xMax);
 const points=cut.map(p=>`${x(p.radiusUm).toFixed(2)},${y(p.intensity).toFixed(2)}`).join(' ');
 const hm=c.halfMaxWidthUm===null?null:c.halfMaxWidthUm/2;
 const yticks=Array.from({length:Math.floor(yMax/.5)+1},(_,i)=>i*.5);
 return <section id="poisson-spot-lab" tabIndex={-1} data-case-stop data-poisson-distance={c.distanceMm} className={s.lab} aria-labelledby="poisson-spot-title">
  <header className={s.head}><p className={s.kicker}>ME / {es?'ÓPTICA ONDULATORIA':'WAVE OPTICS'}</p>
   <h2 id="poisson-spot-title">{es?'¿Por qué aparece luz en el centro de una sombra?':'Why does light appear at the center of a shadow?'}</h2>
   <p>{es?'Un disco opaco bloquea una onda de luz. La luz que rodea su borde recorre la misma distancia hasta el punto central de la pantalla. Allí sus ondas se refuerzan y forman un punto brillante: el punto de Poisson-Arago. Cambiá la distancia de la pantalla.':'An opaque disk blocks a light wave. Light passing around its edge travels the same distance to the center of the screen. There the waves reinforce each other, producing a bright Poisson-Arago spot. Change the screen distance.'}</p>
  </header>
  <div role="group" aria-label={es?'Distancia entre disco y pantalla':'Distance between disk and screen'} data-poisson-switch className={s.switch}>
   {data.cases.map((reading,i)=><button key={reading.distanceMm} type="button" aria-pressed={index===i} onClick={()=>setIndex(i)}>
     {fmt(reading.distanceMm,0)} mm<small>{es?'Detrás del disco':'Behind the disk'}</small>
   </button>)}
  </div>
  <div className={s.grid}>
   <div className={s.fieldGroup}>
    <label className={s.compareToggle} data-poisson-overlay><input type="checkbox" checked={geometric} onChange={e=>setGeometric(e.target.checked)}/>{es?'Comparar con la sombra de la óptica geométrica':'Compare with the geometric-optics shadow'}</label>
    <div className={s.imageGrid}><Field reading={c} locale={locale} geometric={geometric}/><Field reading={c} locale={locale} macro/></div>
    <p className={s.fieldNote}>{geometric?(es?'Izquierda: predicción de rayos (I/I₀=0 dentro del disco proyectado). Derecha: difracción calculada, ampliada. ':'Left: geometric ray prediction (I/I₀=0 inside the projected disk). Right: computed diffraction, magnified. '):null}{es?'Intensidad calculada en escala de grises fija: blanco a I/I₀ = 2. No se normaliza cada imagen por separado y no son fotografías.':'Computed intensity with fixed grayscale: white at I/I₀ = 2. No per-image normalization; not photographs.'}</p>
   </div>
   <div className={s.readout} aria-live="polite" aria-atomic="true">
    <div><small>{es?'Intensidad en el centro / luz incidente':'Center intensity / incident light'}</small><strong data-poisson-center={c.centerIntensity}>{fmt(c.centerIntensity,3)}</strong><p>{es?'La intensidad central es igual a la incidente en el modelo ideal.':'In the ideal model, center intensity equals the incident intensity.'}</p></div>
    <div><small>{es?'Ancho del punto central a media intensidad':'Central spot width at half intensity'}</small><strong data-poisson-width={c.halfMaxWidthUm??undefined}>{c.halfMaxWidthUm===null?'—':fmt(c.halfMaxWidthUm)} {c.halfMaxWidthUm!==null?'µm':''}</strong><p>{es?'Diámetro entre los primeros cruces de intensidad 0,5; no es el tamaño de toda la sombra.':'Diameter between the first intensity-0.5 crossings; not the size of the entire shadow.'}</p></div>
    <div><small>{es?'Número de Fresnel · a²/(λz)':'Fresnel number · a²/(λz)'}</small><b>{fmt(fresnel,3)}</b><p>{es?'Relaciona tamaño del disco, longitud de onda y distancia de propagación.':'Relates disk size, wavelength and propagation distance.'}</p></div>
   </div>
  </div>
  <Setup locale={locale} distanceMm={c.distanceMm}/>
  <figure className={s.chart}>
   <figcaption><strong>{es?'Perfil radial calculado · zona central':'Computed radial profile · central region'}</strong><span>{es?'La intensidad incidente vale 1.':'Incident intensity is 1.'}</span></figcaption>
   <svg role="img" aria-label={es?`Intensidad desde el centro hasta ${xMax} micrómetros. El ancho central a media intensidad es ${c.halfMaxWidthUm===null?'no determinado':fmt(c.halfMaxWidthUm)+' micrómetros'}.`:`Intensity from the center to ${xMax} micrometers. Central width at half intensity is ${c.halfMaxWidthUm===null?'unresolved':fmt(c.halfMaxWidthUm)+' micrometers'}.`} viewBox="0 0 480 191">
    {yticks.map(v=><g key={v}><path d={`M46 ${y(v)}H451`} stroke="#40556c" strokeWidth=".6"/><text x="39" y={y(v)+4} textAnchor="end">{fmt(v,1)}</text></g>)}
    {[0,50,100,150].map(v=><g key={v}><path d={`M${x(v)} 27V154`} stroke="#40556c" strokeWidth=".6"/><text x={x(v)} y="171" textAnchor="middle">{v}</text></g>)}
    <text x="46" y="17">I / I₀</text><text x="451" y="187" textAnchor="end">r (µm)</text>
    <path d={`M46 ${y(.5)}H451`} stroke="#e8c48b" strokeDasharray="4 4"/>
    <polyline points={points} stroke="#87dbff" strokeWidth="2.5" strokeLinejoin="round" fill="none"/>
    {hm!==null&&hm<=xMax&&<g><path d={`M${x(hm)} ${y(.5)}V154`} stroke="#e8c48b" strokeDasharray="3 3"/><circle cx={x(hm)} cy={y(.5)} r="4" fill="#e8c48b"/></g>}
   </svg>
   <div className={s.legend}><span><i/>{es?'Intensidad radial':'Radial intensity'}</span><span><i/>{es?'Media intensidad (0,5)':'Half intensity (0.5)'}</span></div>
  </figure>
  <p className={s.note}>{es?`Modelo escalar de Fresnel: onda plana monocromática de ${data.wavelengthNm} nm, disco perfectamente opaco de radio ${fmt(data.diskRadiusMm,1)} mm, pantalla perpendicular al eje. La intensidad se normaliza por la onda incidente. Sin fuentes extendidas, aberraciones, dispersión ni calibración de cámara.`:`Scalar Fresnel model: monochromatic plane wave at ${data.wavelengthNm} nm, perfectly opaque disk of radius ${fmt(data.diskRadiusMm,1)} mm, screen perpendicular to the axis. Intensity normalized by the incident plane wave. No extended source, aberrations, scattering or camera calibration.`}</p>
  <p className={s.note}>{es?'Comparación con un experimento óptico publicado:':'Compare with a published optics experiment:'} <a href="https://doi.org/10.1088/1367-2630/aa5e7f">New Journal of Physics (2017)</a>.</p>
  <noscript><style>{'#poisson-spot-lab [data-poisson-switch],#poisson-spot-lab [data-poisson-overlay]{display:none!important}'}</style>
   <p className={s.note}>{es?'Vista inicial. Abrí los otros patrones para compararlos sin JavaScript:':'Initial view. Open the other patterns to compare without JavaScript:'} {data.cases.filter((_,i)=>i!==defaultIndex).map(c=><span key={c.distanceMm}><a href={asset(c.image)}>{fmt(c.distanceMm,0)} mm</a> · </span>)}</p>
  </noscript>
 </section>;
}


