'use client';
import {useEffect,useRef,useState} from 'react';
import type {CaseLocale} from './caseRegistry';
import pointData from './poissonData.json';
import finiteData from './poissonCoherenceData.json';
import s from './PoissonCoherenceLab.module.css';

type Radial={radiusUm:number;intensity:number};
type FiniteCase={distanceMm:number;angularMrad:number;blurUm:number;centerIntensity:number;macroImage:string;radial:Radial[]};
const options=[0,.2,.6,1] as const;
const data=finiteData as {cases:FiniteCase[]};
const asset=(file:string)=>'/observable/poisson-spot/'+file;
const chartMax=150;
const px=(v:number)=>44+396*v/chartMax;
const py=(v:number)=>151-116*v/1.2;
function Field({src,head,sub,alt,failure}:{src:string;head:string;sub:string;alt:string;failure:string}){
 const [failed,setFailed]=useState(false);
 const ref=useRef<HTMLImageElement>(null);
 useEffect(()=>{const id=requestAnimationFrame(()=>{const im=ref.current;if(im?.complete&&!im.naturalWidth)setFailed(true)});return()=>cancelAnimationFrame(id);},[]);
 return <figure className={s.field}>
  <div className={s.imageWrap}>{failed?<div role="status" className={s.fallback}>{failure}</div>:
   /* eslint-disable-next-line @next/next/no-img-element -- actual calculated local intensity field */
   <img ref={ref} src={src} width={601} height={601} loading="lazy" decoding="async" alt={alt} onError={()=>setFailed(true)}/>}
   <span className={s.scale} aria-hidden="true"><i/>50 µm</span>
  </div>
  <figcaption><strong>{head}</strong><span>{sub}</span></figcaption>
 </figure>;
}
export function PoissonCoherenceLab({locale}:{locale:CaseLocale}){
 const es=locale==='es';
 const [distance,setDistance]=useState(120),[angle,setAngle]=useState<number>(.6);
 const point=pointData.cases.find(c=>c.distanceMm===distance)!;
 const finite=data.cases.find(c=>c.distanceMm===distance&&c.angularMrad===angle);
 const center=angle===0?1:finite!.centerIntensity;
 const radius=distance*angle;
 const profile=angle===0?point.radial:finite!.radial;
 const format=(n:number,d=2)=>n.toLocaleString(locale,{minimumFractionDigits:d,maximumFractionDigits:d});
 const path=(vals:Radial[])=>vals.filter(v=>v.radiusUm<=chartMax).map((v,i)=>`${i?'L':'M'}${px(v.radiusUm).toFixed(2)} ${py(Math.min(v.intensity,1.2)).toFixed(2)}`).join(' ');
 const failure=es?'Imagen no disponible. La curva y los valores siguen visibles.':'Image unavailable. The curve and readings remain visible.';
 const alt=es?'Intensidad de difracción calculada, misma exposición y escala.':'Computed diffraction intensity, identical exposure and scale.';
 return <section className={s.lab} id="coherence-lab" data-case-stop tabIndex={-1} aria-labelledby="coherence-title" data-coherence-distance={distance} data-coherence-angle={angle}>
  <header><p className={s.kicker}>ME / {es?'COHERENCIA ESPACIAL':'SPATIAL COHERENCE'}</p>
   <h2 id="coherence-title">{es?'¿Cuánta coherencia necesita un punto de luz?':'How coherent must a spot of light be?'}</h2>
   <p>{es?'La mancha luminosa aparece incluso detrás de un disco opaco, pero una fuente extensa envía luz desde distintas direcciones. Cada dirección desplaza su patrón; si son mutuamente incoherentes, las intensidades se suman y el punto pierde contraste.':'A bright spot appears behind an opaque disk, but an extended source sends light from many directions. Each direction shifts its pattern; if the directions are mutually incoherent, their intensities add and the spot loses contrast.'}</p>
  </header>
  <div className={s.controls} data-coherence-controls>
   <label>{es?'Distancia de pantalla':'Screen distance'}<select aria-label={es?'Distancia de pantalla':'Screen distance'} value={distance} onChange={e=>setDistance(Number(e.target.value))}>{pointData.cases.map(c=><option key={c.distanceMm} value={c.distanceMm}>{c.distanceMm} mm</option>)}</select></label>
   <label>{es?'Radio angular de la fuente':'Source angular radius'}<select aria-label={es?'Radio angular de la fuente':'Source angular radius'} value={angle} onChange={e=>setAngle(Number(e.target.value))}>{options.map(a=><option value={a} key={a}>{a===0?(es?'0 · puntual':'0 · point'):format(a,1)+' mrad'}</option>)}</select></label>
  </div>
  <div className={s.compare}>
   <Field key={`p-${distance}`} src={asset(point.macroImage)} head={es?'Fuente puntual ideal':'Ideal point source'} sub="I/I₀ ≈ 1" alt={alt} failure={failure}/>
   <Field key={`f-${distance}-${angle}`} src={asset(angle===0?point.macroImage:finite!.macroImage)} head={es?'Fuente seleccionada':'Selected source'} sub={`I/I₀ = ${format(center,3)}`} alt={alt} failure={failure}/>
  </div>
  <div className={s.metrics} aria-live="polite" aria-atomic="true">
   <div><small>{es?'Intensidad en el centro':'Center intensity'}</small><strong data-coherence-center={center}>{format(center*100,1)}%</strong><span>{es?'respecto a la luz incidente':'of incident light'}</span></div>
   <div><small>{es?'Radio del desplazamiento':'Shift radius'}</small><strong data-coherence-blur={radius}>{format(radius,0)} µm</strong><span>{es?'distancia × radio angular':'distance × angular radius'}</span></div>
   <div><small>{es?'Atenuación central':'Center attenuation'}</small><strong>{format((1-center)*100,1)}%</strong><span>{es?'frente a la fuente puntual':'relative to point source'}</span></div>
  </div>
  <figure className={s.chart}>
   <figcaption>{es?'Perfil radial, sin renormalizar':'Radial profile, without renormalization'}</figcaption>
   <svg viewBox="0 0 480 187" role="img" aria-label={es?`Curva de intensidad desde el centro hasta 150 micrómetros; valor central ${format(center,3)}.`:`Intensity curve from the center to 150 micrometers; center value ${format(center,3)}.`}>
    {[0,.3,.6,.9,1.2].map(v=><g key={v}><path d={`M44 ${py(v)}H440`} stroke="#40556c" strokeWidth=".6"/><text x="38" y={py(v)+4} textAnchor="end">{format(v,1)}</text></g>)}
    {[0,50,100,150].map(v=><g key={v}><path d={`M${px(v)} 35V151`} stroke="#40556c" strokeWidth=".6"/><text x={px(v)} y="168" textAnchor="middle">{v}</text></g>)}
    <text x="44" y="20">I / I₀</text><text x="440" y="182" textAnchor="end">r (µm)</text>
    <path d={path(point.radial)} fill="none" stroke="#87dbff" strokeWidth="1.7" strokeDasharray="5 4"/>
    <path d={path(profile)} fill="none" stroke="#e8c48b" strokeWidth="2.3"/>
    <circle cx={px(0)} cy={py(center)} r="3.5" fill="#e8c48b"/>
   </svg>
   <div className={s.legend}><span><i/>{es?'Puntual':'Point'}</span><span><i/>{es?'Seleccionada':'Selected'}</span></div>
  </figure>
  <p className={s.note}>{es?'Modelo de Fresnel escalar a 532 nm, disco de radio 0,5 mm y fuente angular circular uniforme. Promedio de intensidades de ondas planas inclinadas independientes, normalizado por la irradiancia incidente. Ambas imágenes: 0,3 × 0,3 mm, exposición fija, blanco a I/I₀ = 2. No son fotografías ni una calibración instrumental.':'Scalar Fresnel model at 532 nm, disk radius 0.5 mm, uniform circular angular source. Intensity average of independent tilted plane waves, normalized to incident irradiance. Both fields: 0.3 × 0.3 mm, fixed exposure, white at I/I₀ = 2. Not photographs or instrument calibration.'}</p>
  <p className={s.note}>{es?'Para fuentes mucho más amplias, la luz también puede alcanzar el centro desde fuera de la sombra: la atenuación no es universalmente monótona.':'For much broader sources, light may also reach the center from outside the shadow: attenuation is not universally monotonic.'} <a href="https://doi.org/10.1088/1367-2630/aa5e7f">{es?'Experimento publicado':'Published experiment'}</a>.</p>
  <noscript><style>{'#coherence-lab [data-coherence-controls]{display:none!important}'}</style><p className={s.note}>{es?'Comparación inicial fija, a 120 mm y 0,6 mrad.':'Fixed initial comparison at 120 mm and 0.6 mrad.'}</p></noscript>
 </section>;
}
