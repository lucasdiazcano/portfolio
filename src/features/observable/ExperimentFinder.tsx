'use client';

import {useId,useMemo,useState,useSyncExternalStore} from 'react';
import {Link} from '@/i18n/routing';
import {featuredCases,type CaseId,type CaseLocale} from './caseRegistry';
import {searchExperiments,type ExperimentKind} from './experimentSearch';
import s from './ExperimentFinder.module.css';

const subscribe=()=>()=>{};
const clientSnapshot=()=>true;
const serverSnapshot=()=>false;

export function ExperimentFinder({locale}:{locale:CaseLocale}){
 const es=locale==='es',id=useId();
 const hydrated=useSyncExternalStore(subscribe,clientSnapshot,serverSnapshot);
 const [q,setQ]=useState('');
 const [project,setProject]=useState<CaseId|'all'>('all');
 const [kind,setKind]=useState<ExperimentKind|'all'>('all');
 const matches=useMemo(()=>searchExperiments(q,locale,kind).filter(m=>project==='all'||m.projectId===project),[q,locale,project,kind]);
 const active=q.trim().length>0||project!=='all'||kind!=='all';
 function clear(){setQ('');setProject('all');setKind('all')}
 return <section className={s.finder} hidden={!hydrated} aria-labelledby={id+'-title'}>
  <div className={s.header}><div><p className={s.kicker}>{es?'BÚSQUEDA DIRECTA':'DIRECT DISCOVERY'}</p><h3 id={id+'-title'}>{es?'Encontrá un experimento.':'Find an experiment.'}</h3></div><p>{es?'Por fenómeno, técnica o proyecto.':'By phenomenon, technique or project.'}</p></div>
  <form role="search" aria-label={es?'Buscar en el archivo de experimentos':'Search the experiment archive'} className={s.controls} onSubmit={e=>e.preventDefault()}>
   <label className={s.search}>{es?'Buscar experimentos':'Search experiments'}<input id={id+'-query'} type="search" maxLength={120} value={q} onChange={e=>setQ(e.target.value)} placeholder={es?'Ej. cáusticas, cola, enfoque…':'E.g. caustics, queue, focus…'} autoComplete="off" spellCheck={false} aria-controls={id+'-results'} /></label>
   <label><span id={id+'-project-label'}>{es?'Proyecto':'Project'}</span><select aria-labelledby={id+'-project-label'} value={project} onChange={e=>setProject(e.target.value as CaseId|'all')} aria-controls={id+'-results'}><option value="all">{es?'Todos':'All projects'}</option>{featuredCases.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
   <label><span id={id+'-kind-label'}>{es?'Tipo':'Type'}</span><select aria-labelledby={id+'-kind-label'} value={kind} onChange={e=>setKind(e.target.value as ExperimentKind|'all')} aria-controls={id+'-results'}><option value="all">{es?'Todos':'All types'}</option><option value="interactive">{es?'Interactivos':'Interactive'}</option><option value="watch">{es?'Videos':'Watch'}</option></select></label>
   <button type="button" className={s.clear} onClick={clear} disabled={!active}>{es?'Limpiar':'Clear'}</button>
  </form>
  <p className={s.status} role="status" aria-live="polite" aria-atomic="true">{active?(es?`${matches.length} resultado${matches.length===1?'':'s'}`:`${matches.length} result${matches.length===1?'':'s'}`):(es?`${matches.length} experiencias disponibles. También podés explorar por proyecto abajo.`:`${matches.length} experiences available. You can also browse by project below.`)}</p>
  <div id={id+'-results'} className={s.results} hidden={!active}>
   {active&&matches.length>0?<ul>{matches.map(m=><li key={m.projectId+'#'+m.anchor}><Link href={m.href} prefetch={false} className={s.result}><span className={s.badge}>{m.kind==='watch'?(es?'VER':'WATCH'):(es?'PROBAR':'TRY')}</span><span className={s.name}><strong>{m.label}</strong><small>{m.projectTitle}</small></span><span aria-hidden="true" className={s.arrow}>↗</span></Link></li>)}</ul>:active?<p className={s.empty}>{es?'No hay coincidencias. Probá otra palabra o limpiá los filtros.':'No matches. Try another word or clear the filters.'}</p>:null}
  </div>
 </section>;
}
