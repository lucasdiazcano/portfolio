'use client';

import {useState, type PointerEvent} from 'react';
import Image from 'next/image';
import type {CaseLocale} from '@/features/observable/caseRegistry';
import data from './continuityEvidence.json';
import s from './DocumentaryContinuityLab.module.css';
import {DocumentaryTemporalTrace} from './DocumentaryTemporalTrace';
import {DocumentaryColorScope} from './DocumentaryColorScope';

const copy = {
  en: {heading:'A cut is visible in its pixels.',kicker:'DOCUMENTARY / TEMPORAL INSPECTION',description:'Inspect consecutive decoded frames from the public film. Drag the boundary to compare both; view the difference to isolate visual change instead of guessing from a thumbnail.', choices:['Scene change','Motion within a shot','Held image'],before:'Earlier frame',after:'Next frame',wipe:'Compare frames',heat:'Difference map',scope:'Color monitor',trace:'Temporal trace',slider:'Move the comparison boundary',delta:'Mean image brightness-code change',changed:'Pixels changing by >16 codes',time:'One original frame apart · 24 fps',caveat:'Stills show the native 1280 × 720 source. Measurement on decoded 640 × 360 RGB frames (Rec. 709 luma weights), not optical luminance. No optical-flow compensation. A cut, motion, subtitle change or compression can all alter pixels; a quiet value is not automatically a defect. The map is fixed at 0–64 code values, not normalized per scene.',anchor:'CONTINUITY / PUBLIC FILM'},
  es: {heading:'Un corte deja huellas en los píxeles.',kicker:'DOCUMENTARY / INSPECCIÓN TEMPORAL',description:'Inspeccioná fotogramas consecutivos decodificados de la película pública. Deslizá la frontera para compararlos y observá el mapa para aislar los cambios.',choices:['Cambio de escena','Movimiento dentro del plano','Imagen sostenida'],before:'Fotograma anterior',after:'Fotograma siguiente',wipe:'Comparar fotogramas',heat:'Mapa de diferencias',scope:'Monitor de color',trace:'Huella temporal',slider:'Mover la frontera de comparación',delta:'Cambio medio del código de brillo',changed:'Píxeles que cambian >16 códigos',time:'Un fotograma original de distancia · 24 fps',caveat:'Las imágenes muestran la fuente nativa de 1280 × 720. Medición en fotogramas RGB decodificados a 640 × 360 (pesos de luma Rec. 709), no luminancia óptica. Sin compensación por flujo óptico. El corte, el movimiento, los subtítulos y la compresión pueden cambiar los píxeles; un valor bajo no es automáticamente un defecto. El mapa usa una escala fija de 0–64 códigos.',anchor:'CONTINUIDAD / PELÍCULA PÚBLICA'}
} as const;

export function DocumentaryContinuityLab({locale}:{locale:CaseLocale}) {
 const t=copy[locale];
 const [sample,setSample]=useState(0);
 const [mode,setMode]=useState<'wipe'|'heat'|'scope'|'trace'>('wipe');
 const [split,setSplit]=useState(50);
 const item=data.pairs[sample];
 const drag=(event:PointerEvent<HTMLDivElement>)=>{
  if(mode!=='wipe')return;
  if(event.type==='pointerdown'){event.currentTarget.setPointerCapture(event.pointerId);}
  else if(!event.currentTarget.hasPointerCapture(event.pointerId))return;
  const rect=event.currentTarget.getBoundingClientRect();
  setSplit(Math.round(Math.max(0,Math.min(100,(event.clientX-rect.left)/rect.width*100))));
 };
 const src=(kind:string)=>'/observable/continuity/'+item.id+'-'+kind+'.webp';
 return <section id="continuity-lab" tabIndex={-1} data-case-stop className={s.shell} aria-labelledby="continuity-title">
   <header className={s.head}><div><p>{t.kicker}</p><h2 id="continuity-title">{t.heading}</h2><p>{t.description}</p></div><small>{t.time}</small></header>
   <div className={s.pairs} role="group" aria-label={t.anchor}>
    {data.pairs.map((p,i)=><button type="button" key={p.id} aria-pressed={sample===i} onClick={()=>{setSample(i);setSplit(50);}}>{t.choices[i]}<span>{p.seconds.toFixed(3)} s</span></button>)}
   </div>
   <div className={s.tabs} role="group" aria-label={t.anchor}>
    <button type="button" aria-pressed={mode==='wipe'} onClick={()=>setMode('wipe')}>{t.wipe}</button>
    <button type="button" aria-pressed={mode==='heat'} onClick={()=>setMode('heat')}>{t.heat}</button>
    <button data-continuity-trace-tab type="button" aria-pressed={mode==='trace'} onClick={()=>setMode('trace')}>{t.trace}</button>
    <button type="button" aria-pressed={mode==='scope'} onClick={()=>setMode('scope')}>{t.scope}</button>
   </div>
   {mode==='trace'?<DocumentaryTemporalTrace locale={locale} itemId={item.id}/>:mode==='scope'?<DocumentaryColorScope locale={locale} itemId={item.id}/>:<div className={s.stage}><div className={s.viewport}><div className={s.picture} data-continuity-mode={mode} onPointerDown={drag} onPointerMove={drag}>
    {mode==='wipe'?<>
     <Image src={src('before')} alt={t.before} width={1280} height={720} unoptimized />
     <Image className={s.overlay} src={src('after')} alt={t.after} width={1280} height={720} unoptimized style={{clipPath:'inset(0 0 0 '+split+'%)'}}/>
     <span className={s.divider} style={{left:split+'%'}} aria-hidden="true"/>
     <span className={s.before}>{t.before}</span><span className={s.after}>{t.after}</span>
    </>:<Image src={src('difference')} alt={t.heat} width={640} height={360} unoptimized />}
   </div>
   {mode==='wipe'?<label className={s.control}>{t.slider}<input type="range" aria-label={t.slider} min={0} max={100} value={split} onChange={e=>setSplit(Number(e.target.value))}/></label>:<div className={s.legend}><span>0</span><i/><span>64+</span></div>}
   </div><div className={s.readout}><dl className={s.metrics} aria-live="polite">
    <div><dt>{t.delta}</dt><dd>{item.mean.toFixed(2)} / 255</dd></div>
    <div><dt>{t.changed}</dt><dd>{item.changed.toFixed(2)}%</dd></div>
    <div><dt>{t.time}</dt><dd>#{item.frame} → #{item.frame+1}</dd></div>
   </dl>
   <p className={s.note}>{t.caveat}</p></div></div>}
 <noscript><style>{'#continuity-lab [data-continuity-trace-tab]{display:none!important}'}</style></noscript>
 </section>;
}
