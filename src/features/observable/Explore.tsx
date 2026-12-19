'use client';
import { useState } from 'react';
import { Exhibit } from './Exhibit';
import { type ArtifactId } from './artifacts';
import s from './Observable.module.css';

export default function Explore({ id, steps, caption }: { id: ArtifactId; steps: readonly (readonly [string,string])[]; caption: string }) {
  const [stage, setStage] = useState(0);
  return <div className={s.panel} data-observable-panel data-stage={stage}>
    <Exhibit id={id} />
    <div className={s.deck}>
      <p className={s.codex}>{caption}</p>
      <ol className={s.controls}>{steps.map(([title,body],i)=><li key={title}>
        <button type="button" aria-pressed={stage===i} onClick={()=>setStage(i)}><span>{String(i+1).padStart(2,'0')}</span>{title}</button>
        <p>{body}</p>
      </li>)}</ol>
    </div>
  </div>;
}
