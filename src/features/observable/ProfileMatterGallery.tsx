'use client';
import { useEffect,useRef,useState } from 'react';
import { Link } from '@/i18n/routing';
import {refractionGuide,REFRACTION_DEFAULT_IOR} from './profileRefraction';
import {PrismaDetector} from './PrismaDetector';
import {PRISMA_MIN_INCIDENCE} from './prismaDetectorReading';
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
  const [light,setLight]=useState(0),[incidence,setIncidence]=useState(48);
  const [comparison,setComparison]=useState(false),[ior,setIor]=useState(REFRACTION_DEFAULT_IOR);
  const [live,setLive]=useState<{ready:boolean;phase?:string;angle?:string;ior?:string;grid?:string;time?:string}>({ready:false});
  const chamber=useRef<HTMLElement>(null);
  const study:Study=studies[index]!;
  const phase:LabPhase=study.id;
  const comparing=phase==='refraction'&&comparison;
  const guide=comparing?refractionGuide(ior):undefined;
  useEffect(()=>{
    const host=chamber.current;if(!host||(phase!=='dispersion'&&!comparing))return;
    const update=()=>{const d=host.querySelector<HTMLElement>('[data-observable="matter-lab"]')?.dataset;
      const next={ready:d?.observableReady==='true',phase:d?.labState,angle:d?.labState==='dispersion'&&d?.labSpecies==='fused-silica-spectrometer'?d.labIncidenceRendered:undefined,ior:d?.labState==='refraction'?d.labRefractionIor:undefined,grid:d?.labState==='refraction'?d.labRefractionGrid:undefined,time:d?.labState==='refraction'?d.labRefractionTime:undefined};
      setLive(old=>old.ready===next.ready&&old.phase===next.phase&&old.angle===next.angle&&old.ior===next.ior&&old.grid===next.grid&&old.time===next.time?old:next);
    };
    const observer=new MutationObserver(update);observer.observe(host,{subtree:true,childList:true,attributes:true,attributeFilter:['data-observable-ready','data-lab-state','data-lab-genome','data-lab-species','data-lab-incidence-rendered','data-lab-refraction-ior','data-lab-refraction-grid','data-lab-refraction-time']});update();return()=>observer.disconnect();
  },[phase,comparing]);
  const synchronized=live.ready&&live.phase==='dispersion'&&live.angle!==undefined&&Number(live.angle)===incidence;
  const refractionSynced=live.ready&&live.phase==='refraction'&&live.grid==='true'&&live.ior!==undefined&&Number(live.ior)===ior&&live.time!==undefined;
  const f=(n:number)=>n.toLocaleString(locale,{minimumFractionDigits:2,maximumFractionDigits:2});
  return <section className={s.gallery} id="profile-matter-lab" aria-labelledby="profile-matter-title"
    data-matter-lab data-lab-phase={phase} data-lab-seed={seed} data-lab-time={labPhaseTime(phase)}
    data-lab-playing={playing} data-lab-light-x={light} data-lab-light-y={-.15} data-lab-incidence={phase==='dispersion'?incidence:48} data-lab-refraction-compare={comparing} data-lab-ior={comparing?ior:REFRACTION_DEFAULT_IOR}>
    <header className={s.header}>
      <p className={s.tag}>PRISMA / {es?'ATLAS DE MATERIA':'MATTER ATLAS'}</p>
      <h2 id="profile-matter-title">{es?'La física como lenguaje visual.':'Physics as a visual language.'}</h2>
      <p>{es?'Los mismos módulos de óptica y materia procedural que utilizo en el observatorio, reunidos para explorar sus propiedades.':'The same procedural matter and optics modules that power this observatory, brought together to explore their properties.'}</p>
    </header>
    <div className={s.deck} data-dispersion={phase==='dispersion'} data-refraction={comparing}>
      <figure className={s.chamber} ref={chamber}>
        <Exhibit id="matter-lab" poster={study.poster}/>
        {phase==='refraction'&&<div className={s.refractionControls}>
          <button className={s.refractionToggle} type="button" aria-pressed={comparison} onClick={()=>{setLive({ready:false});setComparison(v=>!v)}}>{comparison?(es?'Salir de la comparación':'Exit comparison'):(es?'Comparar índices de refracción':'Compare refractive indices')}</button>
          {comparing&&<><label className={s.incidence} htmlFor="profile-refraction-ior">{es?'Índice de refracción':'Refractive index'} <output htmlFor="profile-refraction-ior">{ior.toLocaleString(locale,{minimumFractionDigits:3,maximumFractionDigits:3})}</output></label>
          <input id="profile-refraction-ior" type="range" min="1" max="1.6" step=".001" value={ior} onChange={e=>setIor(Number(e.currentTarget.value))}/>
          <div className={s.iorPresets} role="group" aria-label={es?'Medios ilustrativos':'Illustrative media'}>{([{n:1,es:'Sin contraste',en:'Index matched'},{n:1.333,es:'Agua',en:'Water'},{n:1.5,es:'Ejemplo 1,5',en:'Example 1.5'}] as const).map(v=><button type="button" key={v.n} aria-pressed={ior===v.n} onClick={()=>setIor(v.n)}>{v[locale]}<span>{v.n.toLocaleString(locale,{minimumFractionDigits:3,maximumFractionDigits:3})}</span></button>)}</div>
          <p className={s.liveNote} data-refraction-sync={refractionSynced?'ready':live.ready?'pending':'static'} aria-live="polite">{refractionSynced?(es?'Cuadrícula y pose fija · geometría congelada':'Grid and fixed pose · geometry frozen'):live.ready?(es?'Esperando el cuadro 3D…':'Waiting for the 3D frame…'):(es?'Imagen original estática; la guía funciona sin WebGL.':'Original static picture; the guide works without WebGL.')}</p></>}
        </div>}
        {phase==='dispersion'&&<div className={s.prismControls}>
          <label className={s.incidence} htmlFor="profile-prisma-incidence">{es?'Ángulo de incidencia':'Incidence angle'} <output htmlFor="profile-prisma-incidence">{f(incidence)}°</output></label>
          <input id="profile-prisma-incidence" type="range" min="42" max="64" step=".01" value={incidence} aria-valuetext={f(incidence)+'°'} onChange={e=>setIncidence(Number(e.currentTarget.value))}/>
          <div className={s.actions}><button type="button" onClick={()=>setIncidence(PRISMA_MIN_INCIDENCE)}>{es?'Mínima desviación (550 nm)':'Minimum deviation (550 nm)'}</button><button type="button" onClick={()=>setIncidence(48)}>{es?'Restablecer 48°':'Reset 48°'}</button></div>
          <p className={s.liveNote} data-prisma-sync={synchronized?'ready':live.ready?'pending':'static'} aria-live="polite">{synchronized?(es?'Detector y escena 3D sincronizados.':'Detector and 3D scene in sync.'):live.ready?(es?'Detector calculado; esperando el siguiente cuadro 3D.':'Detector computed; waiting for the next 3D frame.'):(es?'Detector calculado sin WebGL. La imagen del prisma permanece en 48°.':'Detector computed without WebGL. The prism image stays at 48°.')}</p>
        </div>}
        <figcaption>{phase==='dispersion'?(synchronized?(es?'3D activo · '+f(incidence)+'° · modelo, no medición':'Live 3D · '+f(incidence)+'° · model, not measurement'):live.ready?(es?'Actualizando el ángulo 3D…':'Updating the 3D angle…'):(es?'Imagen estática a 48° · detector analítico independiente':'Static image at 48° · independent analytic detector')):comparing?(refractionSynced?(es?'IOR '+ior.toLocaleString(locale)+' · refracción aproximada en pantalla':'IOR '+ior.toLocaleString(locale)+' · approximate screen-space refraction'):(es?'La cuadrícula y el cambio óptico requieren 3D activo.':'The grid and optical change require live 3D.')):(es?'Escena 3D interactiva · representación del modelo, no medición física.':'Interactive 3D scene · model representation, not a physical measurement.')}</figcaption>
      </figure>
      {phase==='dispersion'&&<div className={s.detectorPane}><PrismaDetector incidence={incidence} locale={locale}/></div>}
      {comparing&&guide&&<section className={s.detectorPane} aria-labelledby="profile-refraction-guide-title">
        <p className={s.tag}>{es?'GUÍA ÓPTICA / INTERFAZ PLANA':'OPTICAL GUIDE / PLANE INTERFACE'}</p><h3 id="profile-refraction-guide-title">{es?'Ángulo refractado':'Refracted angle'}</h3>
        <p className={s.liveNote}>{es?'Modelo independiente: rayo a 45° desde aire, interfaz plana y luz no polarizada. No mide la distorsión del filamento.':'Independent model: ray at 45° from air, flat interface and unpolarized light. Not a measurement of filament distortion.'}</p>
        <svg viewBox="0 0 260 118" className={s.refractionGuide} role="img" aria-label={es?'Rayo oblicuo que se refracta en una interfaz plana':'Oblique ray refracting at a flat interface'}>
          <rect width="260" height="59" fill="#14283a"/><rect y="59" width="260" height="59" fill="#0c3547"/><line x1="0" x2="260" y1="59" y2="59" stroke="#82b9d0"/><line x1="130" x2="130" y1="6" y2="112" stroke="#82a2b6" strokeDasharray="4 4"/>
          <path d="M 80 9 L 130 59" stroke="#e8c48b" strokeWidth="2.6" fill="none"/><path d={`M 130 59 L ${130+50*Math.tan(guide.transmittedDegrees*Math.PI/180)} 109`} stroke="#87dbff" strokeWidth="2.6" fill="none"/><circle cx="130" cy="59" r="3" fill="#e8c48b"/>
          <text x="14" y="18" fill="#e8f5ff" fontSize="10">n = 1</text><text x="14" y="78" fill="#e8f5ff" fontSize="10">n = {ior.toFixed(3)}</text><text x="90" y="37" fill="#e8c48b" fontSize="10">45°</text><text x="190" y="95" fill="#87dbff" fontSize="10">{f(guide.transmittedDegrees)}°</text>
        </svg>
        <dl className={s.detectorMetrics}><div><dt>{es?'Ángulo transmitido':'Transmitted angle'}</dt><dd data-refraction-angle={guide.transmittedDegrees}>{f(guide.transmittedDegrees)}°</dd></div><div><dt>{es?'Reflectancia de Fresnel':'Fresnel reflectance'}</dt><dd data-refraction-reflectance={guide.reflectance}>{f(100*guide.reflectance)}%</dd></div></dl>
        <p className={s.liveNote}>{es?'La escena usa refracción aproximada en pantalla con espesor de material. Igualar índices no garantiza invisibilidad; conserva iluminación y rugosidad.':'The scene uses approximate screen-space material-thickness refraction. Matching indices does not guarantee invisibility; lighting and roughness remain.'}</p>
      </section>}
      <div className={s.controls}>
        <div role="group" aria-label={es?'Elegir material':'Choose material'} className={s.tabs}>
          {studies.map((item,i)=><button key={item.id} type="button" aria-pressed={index===i} onClick={()=>{if(index!==i){setLive({ready:false});setComparison(false);setIndex(i);}}}><span>0{i+1}</span>{item[locale]}<i aria-hidden>↗</i></button>)}
        </div>
        <p className={s.description} aria-live="polite">{study.desc[locale]}</p>
        {phase!=='dispersion'&&!comparing&&<><div className={s.actions}>
          <button type="button" aria-pressed={!playing} onClick={()=>setPlaying(v=>!v)}>{playing?(es?'Pausar':'Pause'):(es?'Animar':'Animate')}</button>
          <button type="button" onClick={()=>setSeed(v=>(Math.imul(v,1664525)+1013904223)>>>0)}>{es?'Nueva forma':'New form'}</button>
        </div>
        <label className={s.light}>{es?'Dirección de luz':'Light direction'} <output>{light.toFixed(2)}</output><input type="range" min="-1" max="1" step=".05" value={light} onChange={e=>setLight(+e.target.value)} /></label></>}
        <Link href="/projects/matter-engine" className={s.link}>{es?'Explorá Matter Engine y sus experimentos':'Explore Matter Engine and its experiments'} ↗</Link>
      </div>
    </div>
  </section>;
}
