import { Link } from '@/i18n/routing';
import styles from './Editorial.module.css';

export const wielLinks = {
  demo: 'https://agustindiazcano.github.io/dragonfly-iol/',
  repo: 'https://github.com/agustindiazcano/dragonfly-iol',
  handoff: 'https://github.com/agustindiazcano/dragonfly-iol/blob/main/LASTCONTEXT.md',
};

const copy = {
  en: {
    label: '02 / Hackathon build',
    meta: 'HackaIOL 2026 / Team Dragonfly',
    title: 'A trading terminal built around voice.',
    body: 'We built Wiel in one hackathon sprint. The terminal lets you explore market data, try rule-based strategies with virtual money, and use voice or text to interact with a paper-trading workflow.',
    case: 'Read the case study',
    demo: 'Open demo ↗',
    source: 'Source on GitHub ↗',
    visual: 'Interaction diagram / paper trading',
    flow: ['Speak or type an instruction', 'Review the order before confirming', 'Record the action in the simulator'],
    detail: 'We built the interface around the moment a user gives an instruction. The assistant helps capture intent; deterministic code evaluates strategy rules. The public case study focuses on the paper workflow, not live execution.',
    credits: 'Built by Dragonfly: Lucas Díaz Cano, Agustín Díaz-Cano and Gustavo Baltazar Castaño Salerno. Agustín led the Google Cloud and Terraform work.',
    evidence: 'Engineering handoff ↗',
    note: 'The diagram describes the intended flow. The public demo may depend on hackathon services. No real orders are placed from this portfolio.',
  },
  es: {
    label: '02 / Proyecto de hackatón',
    meta: 'HackaIOL 2026 / Equipo Dragonfly',
    title: 'Una terminal de trading pensada para usar por voz.',
    body: 'Construimos Wiel en una jornada de hackatón. La terminal permite explorar datos de mercado, probar estrategias con reglas y dinero virtual, e interactuar con un flujo de órdenes simuladas por voz o texto.',
    case: 'Ver el caso técnico',
    demo: 'Abrir demo ↗',
    source: 'Código en GitHub ↗',
    visual: 'Diagrama de interacción / simulación',
    flow: ['Dar una instrucción por voz o texto', 'Revisar la orden antes de confirmarla', 'Registrar la acción en el simulador'],
    detail: 'Diseñamos la interfaz alrededor del momento en que el usuario da una instrucción. El asistente le da forma a la intención; el código determinista evalúa las reglas de la estrategia. Este caso muestra el flujo simulado, no la ejecución real.',
    credits: 'Dragonfly: Lucas Díaz Cano, Agustín Díaz-Cano y Gustavo Baltazar Castaño Salerno. Agustín lideró el trabajo de Google Cloud y Terraform.',
    evidence: 'Notas técnicas del equipo ↗',
    note: 'El diagrama muestra el flujo diseñado. El demo público puede depender de servicios de la hackatón. Desde el portfolio no se envían órdenes reales.',
  },
};

export function WielFeature({ locale, full = false }: { locale: 'en' | 'es'; full?: boolean }) {
  const t = copy[locale];
  return (
    <section className={styles.project} id="wiel" aria-labelledby="wiel-title">
      <p className={styles.sectionLabel}><span className={styles.mono}>{t.label}</span></p>
      <div className={styles.feature}>
        <div>
          <p className={styles.mono}>{t.meta}</p>
          <h2 id="wiel-title">Wiel<span aria-hidden="true">.</span></h2>
          <h3>{t.title}</h3>
          <p>{full ? t.detail : t.body}</p>
          {full && <p className={styles.caseNote}>{t.credits}</p>}
          <div className={styles.actions}>
            {!full && <Link className={`${styles.button} ${styles.primary}`} href="/projects/wiel">{t.case} →</Link>}
            <a className={`${styles.button} ${full ? styles.primary : ''}`} href={wielLinks.demo}>{t.demo}</a>
            {full && <><a className={styles.button} href={wielLinks.repo}>{t.source}</a><a className={styles.button} href={wielLinks.handoff}>{t.evidence}</a></>}
          </div>
          {full && <p className={styles.caseNote}>{t.note}</p>}
        </div>
        <div className={styles.panel}>
          <p className={styles.mono}>{t.visual}</p>
          <svg viewBox="0 0 360 92" aria-hidden="true" focusable="false">
            <defs><pattern id="wiel-grid" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M18 0H0V18" fill="none" stroke="#355a80" strokeWidth="1"/></pattern></defs>
            <rect width="360" height="92" fill="url(#wiel-grid)"/>
            <path d="M2 46h44l8-8 8 17 10-31 12 46 11-57 11 61 12-45 12 27 10-12h21l7 11 11-29 11 43 13-55 12 62 14-42 11 21 12-10h19l10-9 10 17 10-33 11 46 11-33 9 12h27" fill="none" stroke="#84d8ff" strokeWidth="2.5" strokeLinejoin="round"/>
          </svg>
          <ol className={styles.flow}>{t.flow.map((step, i) => <li key={step}><span aria-hidden="true">0{i + 1}</span>{step}</li>)}</ol>
        </div>
      </div>
    </section>
  );
}
