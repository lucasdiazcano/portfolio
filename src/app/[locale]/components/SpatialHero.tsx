'use client';

import { useState } from 'react';
import { Link } from '@/i18n/routing';
import { SpatialProjectStage } from './SpatialProjectStage';
import styles from './SpatialHero.module.css';

const projects = [
  { id: 'documentary-engine', href: '/projects/documentary-engine', name: 'Documentary Engine', code: 'DE–01' },
  { id: 'wiel', href: '/projects/wiel', name: 'Wiel', code: 'WI–02' },
  { id: 'city', href: '/city', name: 'CITY', code: 'CT–03' },
] as const;

const copy = {
  es: {
    index: 'Elegir objeto de la muestra', role: 'Ingeniería frontend / Buenos Aires',
    text: 'Diseño interfaces para sistemas complejos. Acá pruebo cómo se pueden contar historias, explorar datos y construir mundos con código.',
    open: 'Abrir proyecto', scroll: 'Bajar a los casos', visual: 'Muestra interactiva', tags: ['Motor audiovisual', 'Simulación financiera', 'Entorno 3D'],
    descriptions: ['Producción documental local y un experimento de desarrollo con agentes de IA.', 'Una terminal de inversión por voz para ensayar decisiones con dinero virtual.', 'Un experimento de navegación y dirección visual dentro de una ciudad 3D.'],
  },
  en: {
    index: 'Choose an exhibit object', role: 'Frontend engineering / Buenos Aires',
    text: 'I design interfaces for complex systems. This is where I explore how code can tell stories, make sense of data, and build worlds.',
    open: 'Open project', scroll: 'Browse the work', visual: 'Interactive exhibit', tags: ['Audiovisual engine', 'Trading simulator', '3D environment'],
    descriptions: ['Local documentary production and a live experiment in building with AI agents.', 'A voice-first investing terminal for rehearsing decisions with virtual money.', 'An experiment in navigation and visual direction inside a 3D city.'],
  },
};

export function SpatialHero({ locale }: { locale: 'es' | 'en' }) {
  const [active, setActive] = useState(0);
  const t = copy[locale];
  const project = projects[active];

  return (
    <section className={styles.hero} aria-labelledby="home-title">
      <div className={styles.statement}>
        <p className={styles.survey} aria-hidden="true">LC / {locale === 'es' ? 'OBRA SELECCIONADA' : 'SELECTED WORK'} <span>01—05</span></p>
        <p className={styles.kicker}><span aria-hidden="true" />{t.role}</p>
        <h1 id="home-title">Lucas<br />Díaz Cano<span aria-hidden="true">.</span></h1>
        <p className={styles.intro}>{t.text}</p>
        <a className={styles.scroll} href="#projects">{t.scroll} <span aria-hidden="true">↓</span></a>
      </div>
      <div className={styles.exhibit}>
        <div className={styles.view}>
          <SpatialProjectStage locale={locale} activeProject={project.id} />
          <div className={styles.framing} aria-hidden="true">
            <span>{t.visual} / {project.code}</span>
            <span>0{active + 1} / 03</span>
          </div>
        </div>
        <div className={styles.readout}>
          <div className={styles.signal} aria-live="polite" aria-atomic="true">
            <p className={styles.kicker}>{t.tags[active]}</p>
            <h2>{project.name}</h2>
            <p className={styles.description}>{t.descriptions[active]}</p>
          </div>
          <Link className={styles.open} href={project.href} aria-label={`${t.open}: ${project.name}`}>
            <span>{t.open}</span>
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
        <div className={styles.index} data-station-project-picker role="group" aria-label={t.index}>
          {projects.map((entry, i) => (
            <button key={entry.id} type="button" aria-pressed={active === i} onClick={() => setActive(i)}>
              <span aria-hidden="true">0{i + 1}</span>{entry.name}
            </button>
          ))}
        </div>
      </div>
      <noscript><style>{'[data-station-project-picker]{display:none}'}</style></noscript>
    </section>
  );
}
