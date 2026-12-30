import {SPECTRAL_COLORS} from './prismOptics';
import {PRISMA_DETECTOR_AXIS,prismaDetectorReading} from './prismaDetectorReading';
import s from './ProfileMatterGallery.module.css';

const {min:AXIS_MIN,max:AXIS_MAX}=PRISMA_DETECTOR_AXIS;
export function PrismaDetector({incidence,locale}:{incidence:number;locale:'es'|'en'}){
 const es=locale==='es',f=(n:number,d=3)=>n.toLocaleString(locale,{minimumFractionDigits:d,maximumFractionDigits:d});
 const {samples,spread,deviation}=prismaDetectorReading(incidence);
 const x=(mm:number)=>16+288*(mm-AXIS_MIN)/(AXIS_MAX-AXIS_MIN);
 return <section className={s.detector} aria-labelledby="profile-prisma-detector-title">
  <header><p className={s.tag}>{es?'PLANO DETECTOR / 35 mm':'DETECTOR PLANE / 35 mm'}</p><h3 id="profile-prisma-detector-title">{es?'Separación espectral':'Spectral separation'}</h3></header>
  <p>{es?'Diez intersecciones calculadas de rayos, ampliadas sobre una escala fija de 1 mm. El plano sigue al rayo verde de 550 nm.':'Ten computed ray intersections magnified over a fixed 1 mm scale. The plane follows the 550 nm green ray.'}</p>
  <svg className={s.detectorSvg} viewBox="0 0 320 100" role="img" aria-label={es?'Posiciones de los diez rayos del espectro en milímetros':'Positions of the ten spectral rays in millimetres'}>
   <rect x={16} y={20} width={288} height={47} rx={4} fill="#061019" stroke="#385368"/>
   {[-.6,-.4,-.2,0,.2,.4].map(v=><g key={v}><line x1={x(v)} x2={x(v)} y1={20} y2={72} stroke={v===0?'#a2c9b6':'#35485a'} strokeDasharray={v===0?'3 3':undefined}/><text x={x(v)} y={85} textAnchor={v===AXIS_MIN?'start':v===AXIS_MAX?'end':'middle'} fill="#c5d7e5" fontSize={10}>{f(v,1)}</text></g>)}
   {samples.map((v,i)=>v.positionMm===null?null:<g key={v.nm}><line data-wavelength={v.nm} data-position-mm={v.positionMm} x1={x(v.positionMm)} x2={x(v.positionMm)} y1={25} y2={62} stroke={SPECTRAL_COLORS[i]} strokeWidth={3}/>{(i===0||i===samples.length-1)&&<text x={x(v.positionMm)} y={14} textAnchor="middle" fontSize={10} fill={SPECTRAL_COLORS[i]}>{v.nm} nm</text>}</g>)}
   <text x={x(0)} y={96} textAnchor="middle" fontSize={9} fill="#a2c9b6">550 nm = 0</text><text x={304} y={96} textAnchor="end" fontSize={9} fill="#c5d7e5">mm</text>
  </svg>
  <dl className={s.detectorMetrics}><div><dt>{es?'Desviación a 550 nm':'Deviation at 550 nm'}</dt><dd data-prisma-deviation={deviation}>{f(deviation,2)}°</dd></div><div><dt>{es?'Separación 420–690 nm':'420–690 nm separation'}</dt><dd data-prisma-spread={spread}>{f(spread)} mm</dd></div></dl>
  <details className={s.detectorDetails}><summary>{es?'Posiciones de las 10 bandas':'Positions of all ten bands'}</summary><dl>{samples.map((v,i)=><div key={v.nm}><dt><span aria-hidden="true" style={{backgroundColor:SPECTRAL_COLORS[i]}}/>{v.nm} nm</dt><dd>{v.positionMm===null?'—':f(v.positionMm)+' mm'}</dd></div>)}</dl></details>
  <small>{es?'Modelo geométrico Sellmeier de sílice fundida, colores ilustrativos. Las marcas no son perfiles de difracción ni de intensidad medida.':'Geometric Sellmeier model of fused silica, illustrative colours. Marks are not diffraction profiles or measured intensity.'} <a href="https://doi.org/10.1364/JOSA.55.001205">Malitson (1965) ↗</a>.</small>
 </section>
}
