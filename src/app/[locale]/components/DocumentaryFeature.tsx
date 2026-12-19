import { Link } from '@/i18n/routing';
import styles from './Editorial.module.css';

const copy = {
  en: {
    label: '01 / Live experiment · In development',
    title: 'A documentary engine built in live iterations.',
    detail: 'A local-first production engine for science explainers and documentaries. Documentary Studio lets you edit a project and run a preview. For the film below, original procedural animation and Spanish narration were prepared separately; the engine assembled them and checked the result locally.',
    agents: 'Different AI agents propose, build and test improvements in hourly and daily rounds. Only changes that pass validation are integrated. The engine itself runs locally.',
    link: 'See Documentary Engine',
    flow: ['Define the shots and prepare the source material', 'Assemble locally from a manifest', 'Validate the finished export'],
    flowLabel: 'The current workflow',
    caveat: 'This is a working prototype, not a hosted app or a one-click documentary generator.',
  },
  es: {
    label: '01 / Experimento en vivo · En desarrollo',
    title: 'Un motor documental que se construye en vivo.',
    detail: 'Un motor de producción local para documentales y videos de ciencia. Documentary Studio te permite editar un proyecto y ejecutar una prueba. Para el corto de abajo, la animación procedural original y la voz en español se prepararon por separado; el motor hizo el montaje y verificó el resultado en local.',
    agents: 'Distintos agentes de IA proponen, implementan y prueban mejoras en rondas horarias y diarias. Solo se integran los cambios que pasan la validación. El motor de producción corre en local.',
    link: 'Ver Documentary Engine',
    flow: ['Definir los planos y preparar el material', 'Montar en local desde un manifiesto', 'Verificar la exportación final'],
    flowLabel: 'El flujo actual',
    caveat: 'Es un prototipo funcional, no una app alojada ni un generador de documentales con un clic.',
  },
};

export function DocumentaryFeature({ locale, full = false }: { locale: 'en' | 'es'; full?: boolean }) {
  const t = copy[locale];
  return (
    <section className={styles.project} id="documentary-engine" aria-labelledby="documentary-title">
      <p className={styles.sectionLabel}><span className={styles.mono}>{t.label}</span></p>
      <div className={`${styles.feature} ${styles.documentaryFeature}`}>
        <div>
          {full
            ? <h1 className={styles.documentaryTitle} id="documentary-title">Documentary Engine<span aria-hidden="true">.</span></h1>
            : <h2 id="documentary-title">Documentary Engine<span aria-hidden="true">.</span></h2>}
          <h3>{t.title}</h3>
          <p>{t.agents}</p>
          {full && <p>{t.detail}</p>}
          {full ? <p className={styles.caseNote}>{t.caveat}</p> : (
            <div className={styles.actions}><Link className={`${styles.button} ${styles.primary}`} href="/projects/documentary-engine">{t.link} →</Link></div>
          )}
        </div>
        <div className={styles.panel}>
          <p className={styles.mono}>{t.flowLabel}</p>
          <ol className={styles.flow}>{t.flow.map((step, i) => <li key={step}><span aria-hidden="true">0{i + 1}</span>{step}</li>)}</ol>
        </div>
      </div>
    </section>
  );
}
