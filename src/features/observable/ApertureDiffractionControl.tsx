'use client';
import type { ReactNode } from 'react';
import {useEffect,useMemo,useRef,useState} from 'react';
import {benchMetrics,lensLines} from './lensBench';
import type {CaseLocale} from './caseRegistry';
import rawData from './apertureDiffractionData.json';
import s from './ApertureDiffractionControl.module.css';
import {TwoPointDiffraction} from './TwoPointDiffraction';

type AiryCase={
  apertureRadiusMm:number;
  image:string;
  firstZeroUm:number;
  extentUm:number;
  intensity:number[];
  encircled:number[];
  relativeThroughput:number;
  relativeCenterIntensity:number;
};
type AiryData={
  wavelengthNm:number;
  eflMm:number;
  radialStepUm:number;
  radialSamples:number;
  cases:AiryCase[];
};
const data=rawData as AiryData;
const macroRange=12,overviewRange=1200;
const x=(r:number)=>43+386*r/macroRange;
const y=(value:number)=>143-113*value;
const asset=(name:string)=>name.startsWith('/')?name:'/observable/aperture-diffraction/'+name;
const defaultRadius=12;
const shortcutRadii=[3,6,12,15] as const;
const getCase=(r:number)=>data.cases.find(c=>Math.abs(c.apertureRadiusMm-r)<1e-8)??data.cases.find(c=>c.apertureRadiusMm===defaultRadius)!;

function AiryImage({reading,locale}:{reading:AiryCase;locale:CaseLocale}){
 const [failed,setFailed]=useState(false),es=locale==='es';
 const imageRef=useRef<HTMLImageElement|null>(null);
 useEffect(()=>{const id=requestAnimationFrame(()=>{const img=imageRef.current;if(img?.complete&&img.naturalWidth===0)setFailed(true)});return()=>cancelAnimationFrame(id)},[]);
 if(failed)return <div className={s.fallback} role="status">{es?'Imagen calculada no disponible. El perfil y la escala numérica siguen visibles.':'Computed image unavailable. The numerical profile and scale remain visible.'}</div>;
 return (
  /* eslint-disable-next-line @next/next/no-img-element -- local precomputed scalar diffraction image */
  <img ref={imageRef} src={asset(reading.image)} width={601} height={601} loading="lazy" decoding="async" onError={()=>setFailed(true)}
   alt={es?`Patrón ideal de Airy para diámetro ${2*reading.apertureRadiusMm} milímetros; disco central brillante y anillos oscuros y claros, escala de más o menos doce micrómetros.`:`Ideal Airy pattern for a ${2*reading.apertureRadiusMm} millimeter diameter; bright central disk and dark and bright rings, plus or minus twelve micrometers.`}/>
 );
}
type Spot={y:number;z:number};
function RayMap({spots,rmsUm,range,locale,id}:{spots:Spot[];rmsUm:number;range:number;locale:CaseLocale;id:string}){
 const es=locale==='es';
 const visible=spots.filter(p=>Math.abs(p.y*1000)<=range&&Math.abs(p.z*1000)<=range);
 const pts=visible.map(p=>({x:100+100*p.z*1000/range,y:100-100*p.y*1000/range}));
 // Fixed coordinate maps; point glyphs mark ray locations, not optical spot sizes.
 const step=range/2;
 return <div className={s.rayGraphic}>
  <svg viewBox="0 0 200 200" role="img" aria-label={es?`Intersecciones geométricas en el mejor foco, campo más o menos ${range} micrómetros. ${visible.length} de ${spots.length} rayos dentro.`:`Geometric intersections at best focus, plus or minus ${range} micrometer field. ${visible.length} of ${spots.length} rays inside.`}>
   <defs><clipPath id={id}><rect width="200" height="200"/></clipPath></defs>
   <rect width="200" height="200" fill="#07121e" stroke="#52728b"/>
   {[-range,-step,0,step,range].map(v=><path key={v} d={`M${100+100*v/range} 0V200M0 ${100-100*v/range}H200`} stroke={v===0?'#485e73':'#223b50'} strokeWidth=".65"/>)}
   <g clipPath={`url(#${id})`}>
    <circle cx="100" cy="100" r={100*rmsUm/range} fill="none" stroke="#e8c48b" strokeDasharray="3 3" strokeWidth=".9"/>
    {pts.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r="1.6" fill="#87dbff" opacity=".85"/>)}
   </g>
  </svg>
  <p>{visible.length}/{spots.length} {es?'rayos dentro':'rays inside'} · ±{range} µm</p>
 </div>
}

export function ApertureDiffractionControl({locale,aperture,geometricRmsUm,bestSensorMm,beforeTwoPoint}:{locale:CaseLocale;aperture:number;geometricRmsUm:number;bestSensorMm:number;beforeTwoPoint?:ReactNode}){
 const es=locale==='es',reading=getCase(aperture);
 const best=bestSensorMm,rmsUm=geometricRmsUm;
 const spots=useMemo(()=>benchMetrics(reading.apertureRadiusMm,bestSensorMm,lensLines[1].index).spots,[reading.apertureRadiusMm,bestSensorMm]);
 const fmt=(v:number,d=2)=>v.toLocaleString(locale,{minimumFractionDigits:d,maximumFractionDigits:d});
 const points=reading.intensity.map((v,i)=>`${x(i*data.radialStepUm).toFixed(2)},${y(v).toFixed(2)}`).join(' ');
 const airyRadius=reading.firstZeroUm;
 return <><section className={s.panel} id="aperture-diffraction" data-aperture-diffraction={reading.apertureRadiusMm} data-airy-aperture={reading.apertureRadiusMm} aria-labelledby="aperture-diffraction-title">
  <header className={s.head}><p className={s.kicker}>04 · {es?'DIFRACCIÓN / ABERRACIÓN':'DIFFRACTION / ABERRATION'}</p>
   <h4 id="aperture-diffraction-title">{es?'Cerrar el diafragma tiene dos efectos opuestos.':'Closing the aperture has two opposing effects.'}</h4>
   <p>{es?'Una apertura pequeña elimina los rayos que pasan por los bordes de la lente y reduce la aberración esférica. Pero la propia naturaleza ondulatoria de la luz ensancha el punto ideal de foco. Mové el diafragma del banco para observar ambos efectos.':'A smaller aperture removes rays passing near the lens edge, reducing spherical aberration. But the wave nature of light broadens the ideal focal spot. Move the bench aperture to see both effects.'}</p>
   <p className={s.state}>{es?'Apertura del banco':'Bench aperture'}: <strong>{fmt(2*reading.apertureRadiusMm,1)} mm</strong> · {es?'Línea d monocromática':'Monochromatic d line'} {fmt(data.wavelengthNm,1)} nm</p>
  </header>
  <div className={s.grid}>
   <figure className={s.figure}>
    <figcaption><strong>{es?'01 · Difracción ideal':'01 · Ideal diffraction'}</strong><span>{es?'Foco ideal sin aberraciones':'Ideal aberration-free focus'}</span></figcaption>
    <div className={s.airy}><AiryImage key={reading.apertureRadiusMm} reading={reading} locale={locale}/><div className={s.scale} role="img" aria-label={es?'Escala física de cinco micrómetros.':'5 micrometer physical scale.'}><i/><span>5 µm</span></div></div>
    <p>{es?'Campo ±12 µm · intensidad relativa al pico, sRGB fijo.':'Field ±12 µm · peak-relative intensity, fixed sRGB display.'}</p>
   </figure>
   <figure className={s.figure}>
    <figcaption><strong>{es?'02 · Rayos de la lente':'02 · Lens rays'}</strong><span>{es?'Mismo campo físico, mejor foco geométrico':'Same physical field, geometric best focus'}</span></figcaption>
    <RayMap spots={spots} rmsUm={rmsUm} range={macroRange} locale={locale} id="aperture-ray-macro"/>
    <p>{es?'Puntos: rayos individuales. Círculo: radio RMS. No es intensidad óptica.':'Dots: individual rays. Circle: RMS radius. Not optical intensity.'}</p>
   </figure>
   <figure className={s.figure}>
    <figcaption><strong>{es?'03 · Vista geométrica amplia':'03 · Wide geometric view'}</strong><span>{es?'Escala distinta, marcada':'Different scale, explicitly marked'}</span></figcaption>
    <RayMap spots={spots} rmsUm={rmsUm} range={overviewRange} locale={locale} id="aperture-ray-overview"/>
    <p>{es?'Campo fijo ±1,2 mm para ver los rayos que salen de la ampliación.':'Fixed ±1.2 mm field to see rays outside the magnified view.'}</p>
   </figure>
  </div>
  <div className={s.metrics} aria-live="polite" aria-atomic="true">
   <div><small>{es?'Radio ideal al primer anillo oscuro':'Ideal radius to first dark ring'}</small><strong data-airy-first-zero={airyRadius} data-airy-radius={airyRadius}>{fmt(airyRadius)} µm</strong><span>r ≈ {es?'1,22':'1.22'} λf/D</span></div>
   <div><small>{es?'Radio RMS geométrico mínimo':'Minimum geometric RMS radius'}</small><strong data-airy-geometric-rms={rmsUm} data-geometric-rms={rmsUm}>{fmt(rmsUm)} µm</strong><span>{es?'48 rayos distribuidos en el área':'48 area-sampled rays'}</span></div>
   <div><small>{es?'Mejor foco geométrico · sensor':'Best geometric focus · sensor'}</small><strong data-airy-best-focus={best}>{fmt(best)} mm</strong><span>{es?'Desde el vértice posterior':'From the rear vertex'}</span></div>
  </div>
  <p className={s.note}>{es?`Las imágenes de Airy muestran la forma con el mismo pico normalizado. Esto oculta que entra menos luz: área de apertura relativa al diámetro de 30 mm, ${fmt(reading.relativeThroughput*100,1)}%; pico ideal a igual iluminación, ${fmt(reading.relativeCenterIntensity*100,2)}%.`:`Airy images show shape with the same normalized peak. This hides the reduced light admitted: aperture area relative to the 30 mm diameter, ${fmt(reading.relativeThroughput*100,1)}%; ideal peak at equal illumination, ${fmt(reading.relativeCenterIntensity*100,2)}%.`}</p>
  <figure className={s.chart}><figcaption><strong>{es?'Intensidad ideal de Airy · corte radial':'Ideal Airy intensity · radial section'}</strong><span>{es?'Primer cero marcado en dorado.':'First zero marked in gold.'}</span></figcaption>
   <svg viewBox="0 0 460 182" role="img" aria-label={es?`Perfil de intensidad relativa al pico, desde cero a doce micrómetros; primer cero a ${fmt(airyRadius)} micrómetros.`:`Peak-relative intensity profile from zero to twelve micrometers; first zero at ${fmt(airyRadius)} micrometers.`}>
    {[0,.25,.5,.75,1].map(v=><g key={v}><path d={`M43 ${y(v)}H429`} stroke="#324a5f" strokeWidth=".6"/><text x="36" y={y(v)+3} textAnchor="end">{fmt(v,2)}</text></g>)}
    {[0,3,6,9,12].map(r=><g key={r}><path d={`M${x(r)} 30V143`} stroke="#324a5f" strokeWidth=".6"/><text x={x(r)} y="159" textAnchor="middle">{r}</text></g>)}
    <text x="43" y="19">I/I₀</text><text x="429" y="176" textAnchor="end">r (µm)</text>
    <polyline points={points} stroke="#87dbff" fill="none" strokeWidth="2.3" strokeLinejoin="round"/>
    <path d={`M${x(airyRadius)} 30V143`} stroke="#e8c48b" strokeDasharray="4 4"/>
    <circle cx={x(airyRadius)} cy={y(0)} r="3.5" fill="#e8c48b"/>
   </svg>
  </figure>
  <p className={s.note}>{es?'Dos referencias, dos métricas diferentes. El radio al primer cero de Airy no es un radio RMS. No sumamos ni convolucionamos estas magnitudes. El patrón ondulatorio es de una apertura circular ideal, iluminación uniforme y aproximación escalar paraxial; los puntos del banco son refracción geométrica de una lente esférica sin difracción. Ninguna imagen representa la PSF real de esta lente.':'Two references, two different metrics. Airy’s first-zero radius is not an RMS radius. We do not add or convolve these quantities. The wave pattern is for an ideal circular aperture, uniform illumination and scalar paraxial approximation; the bench points are geometric refraction through a spherical lens without diffraction. Neither image is the real point-spread function of this lens.'}</p>
  <p className={s.note}>{es?`f efectiva = ${fmt(data.eflMm,3)} mm. El plano ideal de foco y el mínimo RMS geométrico no siguen la posición actual del sensor ni el modo de tres colores.`:`Effective f = ${fmt(data.eflMm,3)} mm. The ideal focal plane and geometric RMS minimum do not follow the current sensor position or three-line mode.`} <a href="https://openstax.org/books/university-physics-volume-3/pages/4-5-circular-apertures-and-resolution">{es?'Óptica física: apertura circular':'Physical optics: circular aperture'}</a>.</p>
  <noscript><p className={s.note}>{es?'Vista estática inicial. Otros patrones ideales:':'Initial static view. Other ideal patterns:'} {shortcutRadii.filter(r=>r!==reading.apertureRadiusMm).map(r=><span key={r}><a href={asset(getCase(r).image)}>{fmt(r*2,0)} mm</a> · </span>)}</p></noscript>
 </section>{beforeTwoPoint}<TwoPointDiffraction locale={locale} firstZero={airyRadius} relativePeak={reading.relativeCenterIntensity}/></>;
}


