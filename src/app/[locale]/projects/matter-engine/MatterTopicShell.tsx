import type { ReactNode } from 'react';
import {PortfolioNav,PortfolioFooter} from '../../components/PortfolioNav';
import {CaseLanguage} from '../CaseLanguage';
import caseStyles from '../Casebook.module.css';
import s from './MatterTopic.module.css';
import {getMatterTopic,matterTopicPath,matterTopicStops,matterTopics,MATTER_EXPLORE,MATTER_ROOT,type MatterTopicId} from '@/features/observable/matterTopics';
import type {CaseLocale} from '@/features/observable/caseRegistry';

export function MatterExploreCallout({locale}:{locale:CaseLocale}){
 const es=locale==='es';
 return <aside className={s.callout} aria-label={es?'Exploración por temas':'Browse by topic'}>
  <a href={`/${locale}${MATTER_EXPLORE}`}>{es?'Explorar el laboratorio por temas':'Explore the laboratory by topic'} <span aria-hidden="true">↗</span></a>
  <p>{es?'Elegí un grupo de experimentos sin cargar el caso completo.':'Choose a collection of experiments without loading the whole case.'}</p>
 </aside>
}
export function MatterTopicTabs({locale,active}:{locale:CaseLocale;active?:MatterTopicId}){
 return <nav className={s.topicTabs} aria-label={locale==='es'?'Temas de Matter Engine':'Matter Engine topics'}>
  {matterTopics.map(t=><a key={t.id} href={active?`/${locale}${matterTopicPath(t.id)}`:'#topic-'+t.id} aria-current={active===t.id?'page':undefined}>{t.title[locale]}</a>)}
 </nav>
}
export function MatterTopicFrame({locale,route,anchors,children}:{locale:CaseLocale;route:string;anchors:readonly string[];children:ReactNode}){
 return <div className={caseStyles.caseShell}><div className={caseStyles.wrap}>
  <PortfolioNav locale={locale} current={route} languageSwitch={<CaseLanguage route={route} locale={locale} anchors={['portfolio-main',...anchors]}/>}/>
  <main id="portfolio-main" tabIndex={-1}>{children}</main><PortfolioFooter locale={locale}/>
 </div></div>
}
export function TopicSectionNav({locale,id,anchor}:{locale:CaseLocale;id:MatterTopicId;anchor:string}){
 const es=locale==='es',stops=matterTopicStops(id),index=stops.findIndex(t=>t.anchor===anchor),next=stops[index+1];
 if(index<0)throw new Error('Unknown topic stop '+anchor);
 return <nav className={s.sectionReturn} aria-label={(es?'Desde ':'From ')+stops[index].label[locale]}>
  <a href="#topic-jump">{es?'Índice del tema':'Topic index'} ↑</a>
  {next&&<a href={'#'+next.anchor}>{es?'Siguiente: ':'Next: '}{next.label[locale]} →</a>}
  <a href={`/${locale}${MATTER_ROOT}#${anchor}`}>{es?'En el caso completo':'In the full case'} ↗</a>
 </nav>
}
export default function MatterTopicShell({locale,id,children}:{locale:CaseLocale;id:MatterTopicId;children:ReactNode}){
 const es=locale==='es',topic=getMatterTopic(id),stops=matterTopicStops(id),path=matterTopicPath(id),number=matterTopics.findIndex(t=>t.id===id)+1;
 return <MatterTopicFrame locale={locale} route={path} anchors={['topic-jump',...stops.map(t=>t.anchor)]}>
  <header className={s.intro}>
   <nav className={s.breadcrumb} aria-label={es?'Ubicación':'Breadcrumb'}><a href={`/${locale}/projects`}>{es?'Proyectos':'Projects'}</a><span aria-hidden="true">/</span><a href={`/${locale}${MATTER_EXPLORE}`}>Matter Engine</a><span aria-hidden="true">/</span><span aria-current="page">{topic.title[locale]}</span></nav>
   <p className={s.kicker}>Matter Engine / {es?'Tema':'Topic'} {String(number).padStart(2,'0')} · {topic.anchors.length} {es?'experimentos':'experiments'}</p>
   <h1>{topic.title[locale]}.</h1>
   <p>{topic.description[locale]}</p>
   <div className={s.actions}><a className={s.primary} href={`/${locale}${MATTER_EXPLORE}`}>{es?'Todos los temas':'All topics'} ↗</a><a className={s.secondary} href={`/${locale}${MATTER_ROOT}#${stops[0].anchor}`}>{es?'Ver en el caso completo':'View in the full case'} ↗</a></div>
  </header>
  <nav id="topic-jump" tabIndex={-1} className={s.jump} aria-label={es?'Experimentos en este tema':'Experiments in this topic'}>{stops.map(t=><a key={t.anchor} href={'#'+t.anchor}>{t.label[locale]} ↓</a>)}</nav>
  <div className={s.topicContent} data-matter-topic={id}>{children}</div>
  <section className={s.topicEnd}><h2>{es?'Seguí explorando.':'Keep exploring.'}</h2><p>{es?'Estas son las mismas experiencias del caso completo, organizadas por fenómeno.':'These are the same experiences from the full case, arranged by phenomenon.'}</p>
   <MatterTopicTabs locale={locale} active={id}/><div className={s.actions}><a className={s.primary} href={`/${locale}${MATTER_EXPLORE}`}>{es?'Volver al mapa visual':'Back to the visual map'} ↗</a><a className={s.secondary} href={`/${locale}${MATTER_ROOT}`}>{es?'Caso completo':'Full case'} ↗</a></div>
  </section>
 </MatterTopicFrame>
}
