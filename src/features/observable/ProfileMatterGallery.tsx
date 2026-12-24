'use client';
import { useState } from 'react';
import { Link } from '@/i18n/routing';
import { Exhibit } from './Exhibit';
import { LAB_SEED, labPhaseTime, type LabPhase } from './matterLabControls';
import s from './ProfileMatterGallery.module.css';

const studies = [
  {id:'refraction',es:'Fluido y refracción',en:'Fluid and refraction',poster:'/observable/prisma-lab-refraction.webp',desc:{es:'Un filamento de agua en movimiento curva el patrón luminoso situado detrás. Su área transversal se ajusta para conservar el volumen del modelo.',en:'A moving water filament bends the illuminated pattern behind it. Its cross-sectional area is adjusted to conserve the model volume.'}},
  {id:'liquid',es:'Líquido cristalino',en:'Crystalline liquid',poster:'/observable/prisma-lab-liquid.webp',desc:{es:'Un campo procedural cambia de forma y desvía luz según la geometría de su superficie.',en:'A procedural field changes shape and bends light according to its surface geometry.'}},
  {id:'crystal',es:'Cristal facetado',en:'Faceted crystal',poster:'/observable/prisma-lab-crystal.webp',desc:{es:'Los planos cristalinos y la dispersión modifican la luz reflejada y transmitida.',en:'Crystal planes and dispersion change reflected and transmitted light.'}},
  {id:'dispersion',es:'Espectro óptico',en:'Optical spectrum',poster:'/observable/prisma-lab-dispersion.webp',desc:{es:'Un prisma de sílice separa la luz según su longitud de onda con la ecuación de Sellmeier.',en:'A silica prism separates light by wavelength using the Sellmeier equation.'}},
] as const;
type Study = typeof studies[number];

export function ProfileMatterGallery({locale}:{locale:'es'|'en'}){
  const es=locale==='es';
  const [index,setIndex]=useState(0),[playing,setPlaying]=useState(true),[seed,setSeed]=useState(LAB_SEED);
  const [light,setLight]=useState(0);
  const study:Study=studies[index]!;
  const phase:LabPhase=study.id;
  return <section className={s.gallery} id="profile-matter-lab" aria-labelledby="profile-matter-title"
    data-matter-lab data-lab-phase={phase} data-lab-seed={seed} data-lab-time={labPhaseTime(phase)}
    data-lab-playing={playing} data-lab-light-x={light} data-lab-light-y={-.15} data-lab-incidence={48}>
    <header className={s.header}>
      <p className={s.tag}>PRISMA / {es?'ATLAS DE MATERIA':'MATTER ATLAS'}</p>
      <h2 id="profile-matter-title">{es?'La física como lenguaje visual.':'Physics as a visual language.'}</h2>
      <p>{es?'Los mismos módulos de óptica y materia procedural que utilizo en el observatorio, reunidos para explorar sus propiedades.':'The same procedural matter and optics modules that power this observatory, brought together to explore their properties.'}</p>
    </header>
    <div className={s.deck}>
      <figure className={s.chamber}>
        <Exhibit id="matter-lab" poster={study.poster}/>
        <figcaption>{es?'Escena 3D interactiva · representación del modelo, no medición física.':'Interactive 3D scene · model representation, not a physical measurement.'}</figcaption>
      </figure>
      <div className={s.controls}>
        <div role="group" aria-label={es?'Elegir material':'Choose material'} className={s.tabs}>
          {studies.map((item,i)=><button key={item.id} type="button" aria-pressed={index===i} onClick={()=>setIndex(i)}><span>0{i+1}</span>{item[locale]}<i aria-hidden>↗</i></button>)}
        </div>
        <p className={s.description} aria-live="polite">{study.desc[locale]}</p>
        {phase!=='dispersion'&&<><div className={s.actions}>
          <button type="button" aria-pressed={!playing} onClick={()=>setPlaying(v=>!v)}>{playing?(es?'Pausar':'Pause'):(es?'Animar':'Animate')}</button>
          <button type="button" onClick={()=>setSeed(v=>(Math.imul(v,1664525)+1013904223)>>>0)}>{es?'Nueva forma':'New form'}</button>
        </div>
        <label className={s.light}>{es?'Dirección de luz':'Light direction'} <output>{light.toFixed(2)}</output><input type="range" min="-1" max="1" step=".05" value={light} onChange={e=>setLight(+e.target.value)} /></label></>}
        <Link href="/projects/matter-engine" className={s.link}>{es?'Explorá Matter Engine y sus experimentos':'Explore Matter Engine and its experiments'} ↗</Link>
      </div>
    </div>
  </section>;
}
