'use client';

import {useId,useMemo,useRef,useState,useSyncExternalStore} from 'react';
import {Link} from '@/i18n/routing';
import {featuredCases,type CaseId,type CaseLocale} from './caseRegistry';
import {searchExperiments,type ExperimentKind} from './experimentSearch';
import {getExperimentPreview,experimentPreviewPath,type ExperimentPreview} from './experimentVisuals';
import s from './ExperimentFinder.module.css';

const subscribe=()=>()=>{};
const clientSnapshot=()=>true;
const serverSnapshot=()=>false;

function PreviewImage({preview,locale}:{preview:ExperimentPreview;locale:CaseLocale}){
 const [failed,setFailed]=useState(false);
 if(failed)return <span className={s.noPreview} role="img" aria-label={preview.alt[locale]}>{locale==='es'?'Vista previa no disponible':'Preview unavailable'}</span>;
 return <span className={s.previewImage}>
   {/* eslint-disable-next-line @next/next/no-img-element -- tiny precomputed local WebP, no dynamic image pipeline */}
   <img src={experimentPreviewPath(preview.file)} width={320} height={180} alt={preview.alt[locale]} loading="lazy" decoding="async" onError={()=>setFailed(true)} />
 </span>;
}

export function ExperimentFinder({locale}:{locale:CaseLocale}){
 const es=locale==='es',id=useId();
 const hydrated=useSyncExternalStore(subscribe,clientSnapshot,serverSnapshot);
 const [q,setQ]=useState('');
 const queryRef=useRef<HTMLInputElement>(null);
 const [project,setProject]=useState<CaseId|'all'>('all');
 const [kind,setKind]=useState<ExperimentKind|'all'>('all');
 const [view,setView]=useState<'visual'|'list'>('visual');
 const [showAll,setShowAll]=useState(false);
 const matches=useMemo(()=>searchExperiments(q,locale,kind).filter(m=>project==='all'||m.projectId===project),[q,locale,project,kind]);
 const filtered=q.trim().length>0||project!=='all'||kind!=='all';
 const active=showAll||filtered;
 function clear(){setQ('');setProject('all');setKind('all');setShowAll(false);queryRef.current?.focus()}
 return <section className={s.finder} hidden={!hydrated} aria-labelledby={id+'-title'}>
  <div className={s.header}><div><p className={s.kicker}>{es?'BÚSQUEDA DIRECTA':'DIRECT DISCOVERY'}</p><h3 id={id+'-title'}>{es?'Encontrá un experimento.':'Find an experiment.'}</h3></div><p>{es?'Por fenómeno, técnica o proyecto.':'By phenomenon, technique or project.'}</p></div>
  <form role="search" aria-label={es?'Buscar en el archivo de experimentos':'Search the experiment archive'} className={s.controls} onSubmit={e=>e.preventDefault()}>
   <label className={s.search}>{es?'Buscar experimentos':'Search experiments'}<input ref={queryRef} id={id+'-query'} type="search" maxLength={120} value={q} onChange={e=>setQ(e.target.value)} placeholder={es?'Ej. cáusticas, cola, enfoque…':'E.g. caustics, queue, focus…'} autoComplete="off" spellCheck={false} aria-controls={id+'-results'} /></label>
   <label><span id={id+'-project-label'}>{es?'Proyecto':'Project'}</span><select aria-labelledby={id+'-project-label'} value={project} onChange={e=>setProject(e.target.value as CaseId|'all')} aria-controls={id+'-results'}><option value="all">{es?'Todos':'All projects'}</option>{featuredCases.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
   <label><span id={id+'-kind-label'}>{es?'Tipo':'Type'}</span><select aria-labelledby={id+'-kind-label'} value={kind} onChange={e=>setKind(e.target.value as ExperimentKind|'all')} aria-controls={id+'-results'}><option value="all">{es?'Todos':'All types'}</option><option value="interactive">{es?'Interactivos':'Interactive'}</option><option value="watch">{es?'Videos':'Watch'}</option></select></label>
   <button type="button" className={s.clear} onClick={clear} disabled={!active}>{es?'Limpiar':'Clear'}</button>
  </form>
  <p className={s.status} role="status" aria-live="polite" aria-atomic="true">{active?(es?`${matches.length} resultado${matches.length===1?'':'s'}`:`${matches.length} result${matches.length===1?'':'s'}`):(es?`${matches.length} experiencias disponibles. Buscá o elegí un proyecto para ver resultados visuales.`:`${matches.length} experiences available. Search or choose a project to see visual results.`)}</p>
  {!filtered&&<button className={s.browseAll} type="button" aria-expanded={showAll} aria-controls={id+'-results'} onClick={()=>{if(!showAll)setView('visual');setShowAll(!showAll)}}>{showAll?(es?'Cerrar catálogo':'Close previews'):(es?'Explorar las '+matches.length+' vistas':'Browse all '+matches.length+' previews')}{showAll?' ×':' ↗'}</button>}
  <div id={id+'-results'} className={s.results} hidden={!active} data-experiment-view={view}>
   {active&&matches.length>0?<>
    <div className={s.viewSwitch} role="group" aria-label={es?'Vista de resultados':'Results view'}>
     <button type="button" aria-pressed={view==='visual'} onClick={()=>setView('visual')} aria-controls={id+'-result-list'}>{es?'Visual':'Visual'}</button>
     <button type="button" aria-pressed={view==='list'} onClick={()=>setView('list')} aria-controls={id+'-result-list'}>{es?'Lista':'List'}</button>
    </div>
    <ul id={id+'-result-list'} className={view==='visual'?s.visualList:undefined}>{matches.map(m=>{
      const preview=view==='visual'?getExperimentPreview(m.projectId,m.anchor):null;
      return <li key={m.projectId+'#'+m.anchor}><Link href={m.href} prefetch={false} className={view==='visual'?s.visualResult:s.result}>
       {view==='visual'&&<span className={s.preview} data-preview-scope={preview?.scope??'unavailable'}>
        {preview?<><PreviewImage key={preview.file} preview={preview} locale={locale} /><span className={s.previewCaption}>{preview.scope==='project'&&(es?'CONTEXTO · ':'CONTEXT · ')}{preview.caption[locale]}</span></>:<span className={s.noPreview}>{es?'Sin vista previa específica':'No specific preview available'}</span>}
       </span>}
       <span className={s.resultInfo}><span className={s.badge}>{m.kind==='watch'?(es?'VER':'WATCH'):(es?'PROBAR':'TRY')}</span><span className={s.name}><strong>{m.label}</strong><small>{m.projectTitle}</small></span><span aria-hidden="true" className={s.arrow}>↗</span></span>
      </Link></li>
    })}</ul>
   </>:active?<p className={s.empty}>{es?'No hay coincidencias. Probá otra palabra o limpiá los filtros.':'No matches. Try another word or clear the filters.'}</p>:null}
  </div>
 </section>;
}
