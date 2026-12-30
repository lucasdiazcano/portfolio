'use client';

import {localizedExperimentHref} from '@/features/observable/experimentDestination';
import { useId, useState } from 'react';
import { Exhibit } from '@/features/observable/Exhibit';
import { detectorSpectrum, SPECTRAL_BANDS, SPECTRAL_COLORS, silicaIndex } from '@/features/observable/prismOptics';
import { LAB_SEED, labPhaseTime, type LabPhase } from '@/features/observable/matterLabControls';
import styles from './EngineDemos.module.css';
import lab from './MatterLab.module.css';

const phases=[
 {id:'dispersion',en:'Dispersion',es:'Dispersión',description:{en:'A 60° fused-silica prism separates a collimated beam according to wavelength. The detector below magnifies the actual separation in millimetres.',es:'Un prisma de sílice fundida de 60° separa la luz según su longitud de onda. El detector de abajo amplía la separación real en milímetros.'}},
 {id:'refraction',en:'Refraction',es:'Refracción',description:{en:'A moving capillary neck bends real light from the optical target behind it. Volume-corrected parametric surface, not CFD.',es:'Un cuello capilar en movimiento desvía la luz del patrón óptico posterior. Superficie paramétrica de volumen conservado, no CFD.'}},
 {id:'cloud',en:'Vapor',es:'Vapor',description:{en:'Light penetrates the density field and scatters inside the billows.',es:'La luz entra en el campo de densidad y se dispersa entre los pliegues.'}},
 {id:'liquid',en:'Liquid',es:'Líquido',description:{en:'A curved surface refracts light along an internal path; the surrounding reflections reveal its shape.',es:'La superficie curva desvía la luz en el interior; los reflejos revelan su forma.'}},
 {id:'crystal',en:'Crystal',es:'Cristal',description:{en:'Facet normals and dispersion alter the reflected and transmitted light.',es:'Las facetas y la dispersión cambian la luz reflejada y transmitida.'}},
 {id:'cycle',en:'Cycle',es:'Ciclo',description:{en:'Inspect a continuous, spatially coupled phase transition. A procedural illustration, not a thermodynamic solver.',es:'Inspeccioná una transición espacial continua. Ilustración procedural, no un solver termodinámico.'}},
] as const;
const indexPlot=Array.from({length:55},(_,i)=>{const nm=420+270*i/54;return {nm,x:58+340*i/54,y:10+(1.470-silicaIndex(nm))/.015*90};});
const indexPath=indexPlot.map((p,i)=>`${i===0?'M':'L'}${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
const posters={cloud:'/observable/prisma-lab-cloud.webp',liquid:'/observable/prisma-lab-liquid.webp',crystal:'/observable/prisma-lab-crystal.webp',cycle:'/observable/prisma-lab-cloud.webp',refraction:'/observable/prisma-lab-refraction.webp',dispersion:'/observable/prisma-lab-dispersion.webp'} as const;

export function MatterEngineDemo({locale}:{locale:'es'|'en'}){
 const es=locale==='es',id=useId();
 const [phase,setPhase]=useState<LabPhase>('cloud'),[seed,setSeed]=useState(LAB_SEED),[time,setTime]=useState(1);
 const [playing,setPlaying]=useState(false),[lightX,setLightX]=useState(.22),[lightY,setLightY]=useState(-.25);
 const [incidence,setIncidence]=useState(48);
 const dispersion=phase==='dispersion';
 const spectrum=dispersion?detectorSpectrum(incidence,SPECTRAL_BANDS):null;
 const measured=spectrum?.samples.flatMap(s=>s.positionMm===null?[]:[s.positionMm])??[];
 const spread=measured.length>1?Math.max(...measured)-Math.min(...measured):0;
 const specimen=phases.find(p=>p.id===phase)!;
 const select=(next:LabPhase)=>{setPhase(next);setTime(labPhaseTime(next));setPlaying(false);};
 const reseed=()=>setSeed(s=>(Math.imul(s,1664525)+1013904223)>>>0);
 return <div className={styles.shell} role="region" aria-label={es?'Laboratorio óptico tridimensional de Prisma':'Prisma three-dimensional optical laboratory'}
  data-matter-lab data-lab-phase={phase} data-lab-seed={seed} data-lab-time={time} data-lab-playing={playing} data-lab-incidence={incidence} data-lab-light-x={lightX} data-lab-light-y={lightY}>
  <div className={styles.topBar}>
   <div className={styles.titleBlock}>
    <p className={styles.eyebrow}>03 / {es?'PRISMA · ÓPTICA REAL DEL PORTFOLIO':'PRISMA · LIVE PORTFOLIO OPTICS'}</p>
    <h3>{es?'Materia bajo la luz.':'Matter under light.'}</h3>
    <p className={lab.lead}>{es?'Inspeccioná el campo 3D del observatorio o un banco óptico independiente. Girá el espécimen y mové la luz.':'Inspect the live 3D field that drives the observatory or a separate optical bench. Rotate the specimen and move the light source.'}</p>
   </div>
   {!dispersion&&<button type="button" className={`${styles.actionBtn} ${styles.actionPrimary}`} onClick={reseed}>{es?'Nuevo espécimen':'New specimen'}</button>}
  </div>
  <div className={lab.grid}>
   <div className={lab.chamber} data-dispersion={dispersion?'true':undefined}>
    <div className={lab.chamberTop}><span>01 / <b>{specimen[locale]}</b></span><span>{dispersion?'SiO₂ / 60°':'0x'+seed.toString(16).padStart(8,'0').toUpperCase()}</span></div>
    <Exhibit id="matter-lab" poster={posters[phase]} />
    <p className={lab.fallbackNote}>{dispersion?(es?'Vista fija a 48°. El detector calculado sigue el ángulo seleccionado.':'Static 48° reference. The calculated detector follows the selected angle.'):(es?'Vista de referencia. Activá los gráficos 3D para manipular el campo.':'Reference view. Enable 3D graphics to manipulate the field.')}</p>
    <p className={lab.liveNote}>{dispersion?(es?'TRAZADO GEOMÉTRICO · SÍLICE FUNDIDA':'GEOMETRIC RAY TRACE · FUSED SILICA'):phase==='refraction'?(es?'REFRACCIÓN 3D · ÍNDICE 1,333 · BANCO ÓPTICO':'3D REFRACTION · INDEX 1.333 · OPTICAL BENCH'):(es?'CAMPO ANALÍTICO 3D · LUZ Y FORMA EN TIEMPO REAL':'ANALYTIC 3D FIELD · REAL-TIME LIGHT AND SHAPE')}</p>
    {spectrum&&<figure className={lab.detector} aria-label={es?'Detector espectral ampliado, separación real en milímetros':'Magnified spectral detector, real separation in millimetres'}>
     <figcaption><span>{es?'DETECTOR AMPLIADO':'MAGNIFIED DETECTOR'}</span><b>{spread.toFixed(3)} mm</b></figcaption>
     <div className={lab.detectorSensor} role="img" aria-label={es?'Líneas de 420 a 690 nm, escala de −0,65 a +0,65 mm':'Lines 420 to 690 nm, scale −0.65 to +0.65 mm'}>
      {spectrum.samples.map((sample,i)=>sample.positionMm!==null&&<span key={sample.nm} title={`${sample.nm} nm · ${sample.positionMm.toFixed(3)} mm`} style={{left:`${(sample.positionMm+.65)/1.3*100}%`,background:SPECTRAL_COLORS[i],color:SPECTRAL_COLORS[i],opacity:sample.energy}}/>)}
     </div>
     <div className={lab.detectorAxis}><span>−0.65 mm</span><span>0</span><span>+0.65 mm</span></div>
     <div className={lab.spectralEnds}><span style={{color:SPECTRAL_COLORS[0]}}>420 nm · {spectrum.samples[0].positionMm?.toFixed(3)} mm</span><span style={{color:SPECTRAL_COLORS.at(-1)}}>690 nm · {spectrum.samples.at(-1)?.positionMm?.toFixed(3)} mm</span></div>
     <p>{es?'Distancia: 3,5 cm.':'Distance: 3.5 cm.'} {es?'Plano normal al rayo de 550 nm.':'Plane normal to the 550 nm ray.'}</p>
     <div className={lab.incidence}>
     <label htmlFor={id+'a'}>{es?'Ángulo de incidencia':'Incidence angle'} <output>{incidence.toFixed(1)}°</output></label>
     <input id={id+'a'} type="range" min="42" max="64" step=".5" value={incidence} onChange={e=>setIncidence(Number(e.target.value))}/>
     </div>
    </figure>}
    {dispersion&&<figure className={lab.indexGraph}>
     <figcaption>{es?'ÍNDICE ÓPTICO FRENTE A LONGITUD DE ONDA':'REFRACTIVE INDEX VS WAVELENGTH'}</figcaption>
     <svg viewBox="0 0 420 126" role="img" aria-label={es?'El índice de refracción de la sílice fundida cae de 1,468 a 1,456 entre 420 y 690 nanómetros':'Fused silica refractive index decreases from 1.468 to 1.456 between 420 and 690 nanometres'}>
      {[0,1,2,3].map(i=><g key={i}><path d={`M58,${10+i*30}H398`} stroke="#385062" strokeDasharray="3 5" opacity=".6"/><text x="50" y={14+i*30} textAnchor="end">{(1.470-i*.005).toFixed(3)}</text></g>)}
      <path d={indexPath} fill="none" stroke="#a7e3f6" strokeWidth="2.4" />
      <path d={`${indexPath}L398,100L58,100Z`} fill="#67b8da" opacity=".07"/>
      {[420,550,690].map(nm=>{const x=58+(nm-420)/270*340,y=10+(1.470-silicaIndex(nm))/.015*90;return <g key={nm}><circle cx={x} cy={y} r="3.2" fill={nm===420?SPECTRAL_COLORS[0]:nm===690?SPECTRAL_COLORS.at(-1):SPECTRAL_COLORS[4]}/><text x={x} y="119" textAnchor="middle">{nm}{nm===690?' nm':''}</text></g>;})}
     </svg>
     <p>{es?'La luz violeta tiene un índice mayor: se desvía más que la roja.':'Violet light has a larger refractive index and deviates more than red light.'}</p>
    </figure>}
   </div>
   <div className={lab.control}>
    <fieldset>
     <legend>{es?'Modo de inspección':'Inspection mode'}</legend>
     <div className={lab.phaseGrid}>
      {phases.map(p=><button key={p.id} type="button" aria-pressed={phase===p.id} onClick={()=>select(p.id)}><span>{p[locale]}</span><span aria-hidden>↗</span></button>)}
     </div>
     <p className={lab.explain} aria-live="polite">{specimen.description[locale]}</p>
    </fieldset>
    <fieldset>
     <legend>{es?'Control de iluminación':'Lighting control'}</legend>
     <label htmlFor={id+'x'}>{es?'Azimut de luz':'Light azimuth'} <output>{lightX.toFixed(2)}</output></label>
     <input id={id+'x'} type="range" min="-1" max="1" step=".05" value={lightX} onChange={e=>setLightX(Number(e.target.value))}/>
     <label htmlFor={id+'y'}>{es?'Elevación de luz':'Light elevation'} <output>{lightY.toFixed(2)}</output></label>
     <input id={id+'y'} type="range" min="-1" max="1" step=".05" value={lightY} onChange={e=>setLightY(Number(e.target.value))}/>
    </fieldset>
    {dispersion?<fieldset>
     <legend>{es?'Geometría óptica':'Optical geometry'}</legend>
     <div className={lab.opticalReadings}><span>{es?'Índice a 420 nm':'Index at 420 nm'} <b>{silicaIndex(420).toFixed(5)}</b></span><span>{es?'Índice a 690 nm':'Index at 690 nm'} <b>{silicaIndex(690).toFixed(5)}</b></span></div>
     <p className={lab.explain}>{es?'Ley de Snell y ecuación de Sellmeier (Malitson, 1965). Óptica geométrica ideal; las guías de rayos y los colores en pantalla representan visibilidad y longitud de onda.':'Snell’s law and Sellmeier equation (Malitson, 1965). Ideal geometric optics; drawn ray guides and display colors approximate visibility and wavelength.'}</p>
    </fieldset>:<fieldset>
     <legend>{es?'Tiempo de inspección':'Inspection time'}</legend>
     <label htmlFor={id+'t'}>{es?'Instante de referencia':'Reference instant'} <output>{time.toFixed(1)} s</output></label>
     <input id={id+'t'} type="range" min="0" max="21.9" step=".1" value={time} onChange={e=>{setPlaying(false);setTime(Number(e.target.value));}}/>
     <button type="button" className={lab.play} aria-pressed={playing} onClick={()=>setPlaying(v=>!v)}>{playing?(es?'Pausar evolución':'Pause evolution'):(es?'Animar evolución':'Animate evolution')}</button>
    </fieldset>}
    <p className={lab.note}>{dispersion?(es?'Banco óptico de Prisma. El detector se calcula en tiempo real; guías de rayos con grosor ilustrativo.':'Prisma optical bench. The detector is calculated in real time; ray guide thickness is illustrative.'):(es?'Prisma es el runtime gráfico de este portfolio, distinto del laboratorio científico Matter Engine. El campo no simula cambios de temperatura ni predice una sustancia concreta.':'Prisma is the portfolio graphics runtime, distinct from the Matter Engine research laboratory. This field does not simulate temperature changes or predict a specific substance.')} <a href={localizedExperimentHref('matter-engine','heat-witness',locale)}>{es?'Experimento científico de difusión ↗':'Scientific diffusion experiment ↗'}</a></p>
   </div>
  </div>
 </div>;
}
