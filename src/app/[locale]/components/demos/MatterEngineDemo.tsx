'use client';

import { useId, useState } from 'react';
import { Exhibit } from '@/features/observable/Exhibit';
import { LAB_SEED, labPhaseTime, type LabPhase } from '@/features/observable/matterLabControls';
import styles from './EngineDemos.module.css';
import lab from './MatterLab.module.css';

const phases=[
 {id:'refraction',en:'Refraction',es:'Refracción',description:{en:'A moving capillary neck bends real light from the optical target behind it. Volume-corrected parametric surface, not CFD.',es:'Un cuello capilar en movimiento desvía la luz del patrón óptico posterior. Superficie paramétrica de volumen conservado, no CFD.'}},
 {id:'cloud',en:'Vapor',es:'Vapor',description:{en:'Light penetrates the density field and scatters inside the billows.',es:'La luz entra en el campo de densidad y se dispersa entre los pliegues.'}},
 {id:'liquid',en:'Liquid',es:'Líquido',description:{en:'A curved surface refracts light along an internal path; the surrounding reflections reveal its shape.',es:'La superficie curva desvía la luz en el interior; los reflejos revelan su forma.'}},
 {id:'crystal',en:'Crystal',es:'Cristal',description:{en:'Facet normals and dispersion alter the reflected and transmitted light.',es:'Las facetas y la dispersión cambian la luz reflejada y transmitida.'}},
 {id:'cycle',en:'Cycle',es:'Ciclo',description:{en:'Inspect a continuous, spatially coupled phase transition. A procedural illustration, not a thermodynamic solver.',es:'Inspeccioná una transición espacial continua. Ilustración procedural, no un solver termodinámico.'}},
] as const;
const posters={cloud:'/observable/prisma-lab-cloud.webp',liquid:'/observable/prisma-lab-liquid.webp',crystal:'/observable/prisma-lab-crystal.webp',cycle:'/observable/prisma-lab-cloud.webp',refraction:'/observable/prisma-lab-refraction.webp'} as const;

export function MatterEngineDemo({locale}:{locale:'es'|'en'}){
 const es=locale==='es',id=useId();
 const [phase,setPhase]=useState<LabPhase>('cloud'),[seed,setSeed]=useState(LAB_SEED),[time,setTime]=useState(1);
 const [playing,setPlaying]=useState(false),[lightX,setLightX]=useState(.22),[lightY,setLightY]=useState(-.25);
 const specimen=phases.find(p=>p.id===phase)!;
 const select=(next:LabPhase)=>{setPhase(next);setTime(labPhaseTime(next));setPlaying(false);};
 const reseed=()=>setSeed(s=>(Math.imul(s,1664525)+1013904223)>>>0);
 return <div className={styles.shell} role="region" aria-label={es?'Laboratorio óptico tridimensional de Prisma':'Prisma three-dimensional optical laboratory'}
  data-matter-lab data-lab-phase={phase} data-lab-seed={seed} data-lab-time={time} data-lab-playing={playing} data-lab-light-x={lightX} data-lab-light-y={lightY}>
  <div className={styles.topBar}>
   <div className={styles.titleBlock}>
    <p className={styles.eyebrow}>03 / {es?'PRISMA · ÓPTICA REAL DEL PORTFOLIO':'PRISMA · LIVE PORTFOLIO OPTICS'}</p>
    <h3>{es?'Materia bajo la luz.':'Matter under light.'}</h3>
    <p className={lab.lead}>{es?'Inspeccioná el campo 3D del observatorio o un banco óptico independiente. Girá el espécimen y mové la luz.':'Inspect the live 3D field that drives the observatory or a separate optical bench. Rotate the specimen and move the light source.'}</p>
   </div>
   <button type="button" className={`${styles.actionBtn} ${styles.actionPrimary}`} onClick={reseed}>{es?'Nuevo espécimen':'New specimen'}</button>
  </div>
  <div className={lab.grid}>
   <div className={lab.chamber}>
    <div className={lab.chamberTop}><span>01 / <b>{specimen[locale]}</b></span><span>{'0x'+seed.toString(16).padStart(8,'0').toUpperCase()}</span></div>
    <Exhibit id="matter-lab" poster={posters[phase]} />
    <p className={lab.fallbackNote}>{es?'Vista de referencia. Activá los gráficos 3D para manipular el campo.':'Reference view. Enable 3D graphics to manipulate the field.'}</p>
    <p className={lab.liveNote}>{phase==='refraction'?(es?'REFRACCIÓN 3D · ÍNDICE 1,333 · BANCO ÓPTICO':'3D REFRACTION · INDEX 1.333 · OPTICAL BENCH'):(es?'CAMPO ANALÍTICO 3D · LUZ Y FORMA EN TIEMPO REAL':'ANALYTIC 3D FIELD · REAL-TIME LIGHT AND SHAPE')}</p>
   </div>
   <div className={lab.control}>
    <fieldset>
     <legend>{es?'Estado de la materia':'Matter phase'}</legend>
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
    <fieldset>
     <legend>{es?'Tiempo de inspección':'Inspection time'}</legend>
     <label htmlFor={id+'t'}>{es?'Instante de referencia':'Reference instant'} <output>{time.toFixed(1)} s</output></label>
     <input id={id+'t'} type="range" min="0" max="21.9" step=".1" value={time} onChange={e=>{setPlaying(false);setTime(Number(e.target.value));}}/>
     <button type="button" className={lab.play} aria-pressed={playing} onClick={()=>setPlaying(v=>!v)}>{playing?(es?'Pausar evolución':'Pause evolution'):(es?'Animar evolución':'Animate evolution')}</button>
    </fieldset>
    <p className={lab.note}>{es?'Prisma es el runtime gráfico de este portfolio, distinto del laboratorio científico Matter Engine. El campo no simula cambios de temperatura ni predice una sustancia concreta.':'Prisma is the portfolio graphics runtime, distinct from the Matter Engine research laboratory. This field does not simulate temperature changes or predict a specific substance.'} <a href={`/${locale}/projects/matter-engine#heat-witness`}>{es?'Experimento científico de difusión ↗':'Scientific diffusion experiment ↗'}</a></p>
   </div>
  </div>
 </div>;
}
