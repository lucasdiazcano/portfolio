import {Link} from '@/i18n/routing';
import {getFeaturedCase,type CaseId,type CaseLocale} from './caseRegistry';
import {experimentIndex} from './experimentIndex';
import {experimentHref} from './experimentDestination';
import {getExperimentPreview,experimentPreviewPath} from './experimentVisuals';
import s from './HomeExperimentShelf.module.css';

type Copy=Record<CaseLocale,string>;
type Pick={project:CaseId;anchor:string;title:Copy;description:Copy};
/** Curated entry points, deliberately not a second experiment catalogue or lab runtime. */
const picks=[
 {project:'documentary-engine',anchor:'film-scale-lab',title:{es:'Descomponer una imagen',en:'Dissect an image'},description:{es:'Separá textura y estructura en un fotograma público.',en:'Separate texture and structure in a public film frame.'}},
 {project:'wiel',anchor:'depth-counterfactual',title:{es:'Comparar dos órdenes',en:'Compare two orders'},description:{es:'Mercado vs. límite IOC: libro sintético. Sin operaciones reales.',en:'Market vs. IOC limit: synthetic book. No real trades.'}},
 {project:'matter-engine',anchor:'photoelastic-disk-lab',title:{es:'Ver la tensión con luz',en:'Reveal stress with light'},description:{es:'Cambiá carga y polarización; observá las franjas calculadas.',en:'Change load and polarization; see the computed fringes.'}},
 {project:'spatial-asset-engine',anchor:'scene-linear-relight',title:{es:'Redistribuir la luz',en:'Redistribute the light'},description:{es:'Mezclá dos bases de luz de Cycles a potencia total fija.',en:'Mix two Cycles light bases at fixed total power.'}},
] as const satisfies readonly Pick[];

function Arrow(){return <svg className={s.arrow} aria-hidden="true" focusable="false" viewBox="0 0 16 16"><path d="M3 13 13 3M5 3h8v8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square"/></svg>}
export function HomeExperimentShelf({locale}:{locale:CaseLocale}){
 const es=locale==='es',total=experimentIndex.reduce((sum,p)=>sum+p.entries.length,0);
 return <section id="home-experiment-shelf" className={s.shelf} aria-labelledby="home-experiment-shelf-title">
  <header className={s.head}>
   <div><p className={s.kicker}>{es?'PRUEBAS DE CAMPO':'FIELD TESTS'}</p>
    <h3 id="home-experiment-shelf-title">{es?'Empezá por un experimento.':'Start with an experiment.'}</h3>
    <p>{es?'Cuatro formas de pasar de observar a intervenir.':'Four ways to go from observing to experimenting.'}</p>
   </div>
   <Link href="/projects#experiment-index" prefetch={false} className={s.all}>{es?`Ver los ${total} experimentos`:`Explore all ${total} experiments`} <Arrow/></Link>
  </header>
  <ul className={s.cards}>
   {picks.map(({project,anchor,title,description})=>{
    const item=getFeaturedCase(project),preview=getExperimentPreview(project,anchor);
    // A shelf entry must point to a present exhibit with actual evidence.
    if(!experimentIndex.find(p=>p.id===project)?.entries.some(e=>e[0]===anchor&&e[1]==='interactive')||preview?.scope!=='experiment')
      throw new Error(`Invalid featured home experiment: ${project}#${anchor}`);
    return <li key={anchor} data-home-experiment={anchor}><Link href={experimentHref(project,anchor)} prefetch={false} className={s.card}>
     <span className={s.preview}>
      {/* eslint-disable-next-line @next/next/no-img-element -- existing tiny, exact local evidence WebP */ }
      <img src={experimentPreviewPath(preview.file)} width={320} height={180} alt={preview.alt[locale]} loading="lazy" decoding="async"/>
     </span>
     <span className={s.body}>
      <span className={s.project}><b>{item.number}</b> {item.title}</span>
      <strong className={s.title}>{title[locale]} <Arrow/></strong>
      <span className={s.description}>{description[locale]}</span>
      <span className={s.caption}>{preview.caption[locale]}</span>
     </span>
    </Link></li>
   })}
  </ul>
 </section>
}
