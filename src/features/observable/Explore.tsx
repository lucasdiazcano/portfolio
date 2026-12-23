'use client';
import { useState } from 'react';
import Image from 'next/image';
import { Exhibit } from './Exhibit';
import { type ArtifactId } from './artifacts';
import { documentaryEvidenceEvent, type ProductionEvidence } from './productionEvidence';
import s from './Observable.module.css';
import e from './ProductionEvidence.module.css';

export default function Explore({ id, steps, caption, evidence, locale = 'en' }: { id: ArtifactId; steps: readonly (readonly [string,string])[]; caption: string; evidence?: readonly ProductionEvidence[]; locale?: 'en' | 'es' }) {
  const [stage, setStage] = useState(0);
  const item = evidence?.[stage];
  const es = locale==='es';
  return <div className={s.panel} data-observable-panel data-stage={stage}>
    <Exhibit id={id} />
    <div className={s.deck}>
      <p className={s.codex}>{caption}</p>
      <ol className={s.controls}>{steps.map(([title,body],i)=><li key={title}>
        <button type="button" aria-pressed={stage===i} onClick={()=>setStage(i)}><span>{String(i+1).padStart(2,'0')}</span>{title}</button>
        <p>{body}</p>
      </li>)}</ol>
    </div>
    {item && <aside className={e.inspection} aria-label={es?'Evidencia pública del corte':'Public evidence from the cut'} data-production-evidence={stage}>
      <div className={e.visual}>
        <Image src={item.image} alt={item.alt} width={640} height={360} unoptimized />
        <span className={e.time}>{item.stamp} / {es?'CORTE PUBLICADO':'PUBLISHED CUT'}</span>
      </div>
      <div className={e.detail} aria-live="polite">
        <p className={e.kicker}>{es?'Banco de evidencia':'Evidence bench'} · {String(stage+1).padStart(2,'0')} / 04</p>
        <h3>{item.heading}</h3>
        <p>{item.description}</p>
        <dl>{item.facts.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <div className={e.links}>
          <a href="#product-demo" onClick={()=>document.dispatchEvent(new CustomEvent(documentaryEvidenceEvent,{detail:item.time}))}>{es?'Ir al corte':'Inspect the cut'} {item.stamp} ↓</a>
          <a href="/demos/documentary-engine-sources.md">{item.sourceLabel} ↗</a>
        </div>
      </div>
    </aside>}
  </div>;
}
