'use client';

import { useState } from 'react';
import { Link } from '@/i18n/routing';
import { Exhibit } from './Exhibit';
import styles from './Observable.module.css';

const nodes = {
  es: [
    ['hipotecario','2021–2024','Banco Hipotecario','Construcción e integración de funcionalidades de banca digital en un proyecto que arrancó desde cero.'],
    ['johnson','2024','Johnson & Johnson','Desarrollo frontend y visualización de datos en un equipo internacional.'],
    ['bbva','2024–presente','BBVA','Desarrollo y entrega de funcionalidades para canales digitales web y mobile.'],
  ],
  en: [
    ['hipotecario','2021–2024','Banco Hipotecario','Building and integrating digital banking features on a greenfield project.'],
    ['johnson','2024','Johnson & Johnson','Frontend and data visualization work on an international team.'],
    ['bbva','2024–present','BBVA','Building and delivering features for digital web and mobile banking.'],
  ],
} as const;

export default function CareerTimeline({ locale }: { locale: 'es' | 'en' }) {
  const [active,setActive] = useState(2);
  const entries = nodes[locale];
  return <div className={styles.panel} data-observable-panel data-stage={active}>
    <Exhibit key={entries[active][0]} id={entries[active][0]} view="profile"/>
    <div className={styles.deck}>
      <p className={styles.codex}>Globant / {locale === 'es' ? 'Experiencias para clientes' : 'Client work'}</p>
      <ol className={styles.controls}>{entries.map(([id, period, label, text],i)=><li key={id}>
        <button aria-pressed={active===i} type="button" onClick={()=>setActive(i)}><span>{period}</span>{label}</button>
        <p>{text}</p>
        <Link className={styles.link} href={`/projects#client-${id}`}>{locale==='es'?'Ver experiencia':'View work'} ↗</Link>
      </li>)}</ol>
    </div>
  </div>;
}
