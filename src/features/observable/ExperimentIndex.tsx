'use client';
import { useId,useState } from 'react';
import Image from 'next/image';
import { Link } from '@/i18n/routing';
import { getFeaturedCase, type CaseLocale } from './caseRegistry';
import { experimentIndex } from './experimentIndex';
import {experimentHref} from './experimentDestination';
import { ExperimentFinder } from './ExperimentFinder';
import s from './ExperimentIndex.module.css';

export function ExperimentIndex({locale}:{locale:CaseLocale}){
 const es=locale==='es',id=useId();
 const [selected,setSelected]=useState(0);
 const active=experimentIndex[selected]!;
 const entry=getFeaturedCase(active.id);
 const kind=(k:'interactive'|'watch')=>k==='watch'?(es?'Ver':'Watch'):(es?'Probar':'Try');
 return <section id="experiment-index" tabIndex={-1} className={s.index} aria-labelledby={id+'-heading'}>
   <header className={s.header}>
    <div><p className={s.eyebrow}>{es?'ARCHIVO VIVO / SISTEMAS EJECUTABLES':'LIVING ARCHIVE / EXECUTABLE SYSTEMS'}</p><h2 id={id+'-heading'}>{es?'Elegí qué explorar.':'Choose what to explore.'}</h2></div>
    <p>{es?'Cuatro proyectos, distintas maneras de experimentar. Abrí un banco concreto, sin recorrer toda la ficha técnica.':'Four projects, different ways to experiment. Open a specific lab without scrolling through the entire case.'}</p>
   </header>
   <ExperimentFinder locale={locale} />
   <div className={s.grid}>
    <div role="group" aria-label={es?'Proyectos destacados':'Featured projects'} className={s.rail}>
      {experimentIndex.map((item,i)=>{const info=getFeaturedCase(item.id);return <button type="button" aria-pressed={i===selected} aria-controls={id+'-detail'} key={item.id} onClick={()=>setSelected(i)} className={s.option}><span className={s.num}>{info.number}</span><span><strong>{info.title}</strong><small>{item.title[locale]}</small></span><span className={s.arrow} aria-hidden="true">→</span></button>})}
    </div>
    <div className={s.detail} id={id+'-detail'} data-selected={active.id}>
      <figure className={s.preview} key={active.id}>
        <Image src={active.image} width={active.width} height={active.height} unoptimized alt={active.alt[locale]} sizes="(max-width: 720px) 95vw, 55vw" />
        <figcaption>{active.caption[locale]}</figcaption>
      </figure>
      <div className={s.copy} aria-live="polite">
        <p className={s.eyebrow}>{entry.title}</p><h3>{active.title[locale]}</h3><p>{active.hint[locale]}</p>
      </div>
      <ul className={s.actions}>
        {active.entries.map(([anchor,mode,label])=><li key={anchor}><Link href={experimentHref(active.id,anchor)} prefetch={false} className={s.action}><span>{label[locale]}</span><small>{kind(mode)} ↗</small></Link></li>)}
      </ul>
      <Link href={entry.route} prefetch={false} className={s.caseLink}>{es?'Ver el caso y su arquitectura':'View the complete case and architecture'} ↗</Link>
    </div>
   </div>
   <details className={s.directory}>
    <summary>{es?'Todos los experimentos por proyecto':'All experiments by project'}</summary>
    <div>{experimentIndex.map(item=>{const info=getFeaturedCase(item.id);return <section key={item.id}><h3>{info.title}</h3><ul>{item.entries.map(([anchor,,label])=><li key={anchor}><Link href={experimentHref(item.id,anchor)} prefetch={false}>{label[locale]} ↗</Link></li>)}</ul></section>})}</div>
   </details>
 </section>;
}
