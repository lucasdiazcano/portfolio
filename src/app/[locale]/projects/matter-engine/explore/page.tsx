import type {Metadata} from 'next';
import {setRequestLocale} from 'next-intl/server';
import {MatterTopicFrame,MatterTopicTabs} from '../MatterTopicShell';
import s from '../MatterTopic.module.css';
import {localizedExperimentHref} from '@/features/observable/experimentDestination';
import {matterTopicMetadata} from '@/features/observable/matterTopicMetadata';
import {matterTopics,matterEntry,matterTopicPath,matterTopicCount,MATTER_EXPLORE,MATTER_ROOT} from '@/features/observable/matterTopics';
type Props={params:Promise<{locale:string}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{return matterTopicMetadata((await params).locale==='es'?'es':'en');}
export default async function Page({params}:Props){
 const locale=(await params).locale==='es'?'es':'en',es=locale==='es';setRequestLocale(locale);
 return <MatterTopicFrame locale={locale} route={MATTER_EXPLORE} anchors={matterTopics.map(t=>'topic-'+t.id)}>
  <header className={s.intro}>
   <nav className={s.breadcrumb} aria-label={es?'Ubicación':'Breadcrumb'}><a href={`/${locale}/projects`}>{es?'Proyectos':'Projects'}</a><span aria-hidden="true">/</span><a href={`/${locale}${MATTER_ROOT}`}>Matter Engine</a><span aria-hidden="true">/</span><span aria-current="page">{es?'Explorar':'Explore'}</span></nav>
   <p className={s.kicker}>Matter Engine / {matterTopicCount} {es?'experimentos':'experiments'} · {matterTopics.length} {es?'temas':'topics'}</p>
   <h1>{es?'Explorá la materia.':'Explore matter.'}</h1>
   <p>{es?'Elegí un tema y abrí solo sus experimentos. Las vistas son imágenes calculadas de los modelos del portfolio, no fotografías.':'Choose a topic and open only its experiments. The previews are computed images from portfolio models, not photographs.'}</p>
   <div className={s.actions}><a href={`/${locale}${MATTER_ROOT}`} className={s.secondary}>{es?'Ver el caso completo':'View the full case'} ↗</a></div>
  </header>
  <MatterTopicTabs locale={locale}/>
  {matterTopics.map((topic,i)=><section className={s.group} key={topic.id} id={'topic-'+topic.id} tabIndex={-1} aria-labelledby={'topic-title-'+topic.id}>
    <header className={s.groupHead}><div><p className={s.kicker}>{String(i+1).padStart(2,'0')} / {topic.anchors.length} {es?'experimentos':'experiments'}</p><h2 id={'topic-title-'+topic.id}>{topic.title[locale]}</h2><p>{topic.description[locale]}</p></div>
     <a className={s.primary} href={`/${locale}${matterTopicPath(topic.id)}`} aria-label={(es?'Abrir tema: ':'Open topic: ')+topic.title[locale]}>{es?'Abrir tema':'Open topic'} <span aria-hidden="true">↗</span></a></header>
    <ul className={s.grid}>{topic.anchors.map(anchor=>{const entry=matterEntry(anchor);return <li key={anchor}><a data-matter-experiment={anchor} className={s.card} href={localizedExperimentHref('matter-engine',anchor,locale)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- existing immutable local WebP exhibit previews */}
      <img src={entry.preview.path} width={320} height={180} loading="lazy" decoding="async" alt={entry.preview.alt[locale]}/>
      <div className={s.cardBody}><strong>{entry.label[locale]}</strong><small>{entry.preview.caption[locale]}</small><span>{es?'Abrir experimento':'Open experiment'} ↗</span></div>
    </a></li>})}</ul>
  </section>)}
  <section className={s.topicEnd}><h2>{es?'La investigación completa.':'The complete research case.'}</h2><p>{es?'El caso original conserva sus modelos, metodología, evidencia y enlaces directos. No se eliminaron ni movieron los experimentos.':'The original case retains its models, methodology, evidence and direct links. No experiments were removed or moved.'}</p><div className={s.actions}><a className={s.primary} href={`/${locale}${MATTER_ROOT}`}>{es?'Abrir Matter Engine completo':'Open the complete Matter Engine case'} ↗</a><a href={`/${locale}/projects#experiment-index`} className={s.secondary}>{es?'Todos los proyectos y experimentos':'All projects and experiments'} ↗</a></div></section>
 </MatterTopicFrame>
}
