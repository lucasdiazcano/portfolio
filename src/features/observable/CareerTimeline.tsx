'use client';

import { useState } from 'react';
import { Link } from '@/i18n/routing';
import { Exhibit } from './Exhibit';
import { careerEntries } from './careerRegistry';
import { CareerCaseFacts } from './CareerCaseFacts';
import styles from './Observable.module.css';
import career from './Career.module.css';

export default function CareerTimeline({ locale }: { locale: 'es' | 'en' }) {
  const [active, setActive] = useState(careerEntries.length - 1);
  const entry = careerEntries[active];
  const es = locale === 'es';
  return <section className={styles.panel} data-observable-panel data-stage={active} aria-labelledby="career-exhibit-heading">
    <Exhibit key={entry.id} id={entry.id} view="profile"/>
    <div className={styles.deck}>
      <p id="career-exhibit-heading" className={styles.codex}>Globant / {es ? 'Trayectoria en clientes' : 'Client work through Globant'}</p>
      <ol className={career.timeline} aria-label={es ? 'Etapas profesionales' : 'Career stages'}>
        {careerEntries.map((item, i) => <li key={item.id}>
          <button aria-pressed={active === i} aria-controls="career-stage-detail" type="button" onClick={() => setActive(i)}>
            <span className={career.marker} aria-hidden="true">0{i + 1}</span>
            <span><span className={career.period}>{item.period[locale]}</span><strong>{item.client}</strong></span>
            <span className={career.arrow} aria-hidden="true">›</span>
          </button>
        </li>)}
      </ol>
      <div id="career-stage-detail" className={career.detail} data-career-active={entry.id}>
        <h3 aria-live="polite">{entry.theme[locale]}</h3>
        <div key={entry.id} className={career.content}>
          <CareerCaseFacts entry={entry} locale={locale}/>
          <Link className={styles.link} href={`/projects#client-${entry.id}`}>{es ? 'Ver caso en el archivo' : 'Open case in the archive'} <span aria-hidden="true">↗︎</span></Link>
        </div>
      </div>
    </div>
  </section>;
}
