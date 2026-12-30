import { CaseLanguage } from '../CaseLanguage';
import type { Metadata } from 'next';
import { portfolioShareMetadata } from '@/features/observable/shareMetadata';
import { setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import Explore from '@/features/observable/Explore';
import { Exhibit } from '@/features/observable/Exhibit';
import spatial from '@/features/observable/Observable.module.css';
import { PortfolioFooter, PortfolioNav } from '../../components/PortfolioNav';
import { Reveal } from '../../components/ObservatoryMotion';
import { wielLinks } from '../../components/WielFeature';
import { CaseDemo } from '../CaseDemo';
import { WielDemo } from '../../components/demos/WielDemo';
import { WielQueueLab } from '../../components/demos/WielQueueLab';
import { WielSweepCompare } from '../../components/demos/WielSweepCompare';
import { WielCausalLab } from '../../components/demos/WielCausalLab';
import styles from '../Casebook.module.css';
import CaseJourney, { CaseSectionNav, getCaseJourneyAnchors } from '../CaseJourney';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return portfolioShareMetadata('wiel', locale);
}

const copy = {
  es: {
    back: 'Todos los proyectos',
    id: '02 / HackaIOL 2026 · Equipo Dragonfly',
    title: 'Una orden empieza con una instrucción.',
    premise: 'Construimos Wiel en una jornada de hackatón. La terminal permite explorar datos de mercado, ensayar estrategias con reglas y dinero virtual, e intervenir por voz o texto en un flujo simulado.',
    meta: [
      ['Event', 'HACKAIOL 2026'],
      ['Team', 'DRAGONFLY'],
      ['Mode', 'PAPER SIMULATION'],
    ],
    simulation: 'SIMULACIÓN / SIN DINERO REAL',
    flow: 'De una instrucción a un ensayo',
    steps: [
      ['Voz o texto', 'Ejemplo ilustrativo: quiero ensayar una compra con dinero virtual.'],
      ['Interpretación', 'El asistente convierte la instrucción en una intención que se puede revisar.'],
      ['Reglas', 'El motor aplica reglas deterministas. Las métricas no las calcula un modelo de lenguaje.'],
      ['Revisión', 'La confirmación no es automática.'],
      ['Simulación', 'El ensayo se registra en el simulador, no en el mercado real.'],
    ],
    title2: 'La voz guía. Las reglas calculan.',
    body: 'Diseñamos alrededor del momento en que el usuario da una instrucción. El código determinista evalúa las reglas de la estrategia. Este caso muestra el flujo simulado, no la ejecución real.',
    credits: 'Dragonfly: Lucas Díaz Cano, Agustín Díaz-Cano y Gustavo Baltazar Castaño Salerno. Agustín lideró el trabajo de Google Cloud y Terraform.',
    demo: 'Abrir demo',
    source: 'Código en GitHub',
    handoff: 'Notas técnicas del equipo',
    note: 'El diagrama describe el flujo diseñado. La demo pública puede depender de servicios de la hackatón. Desde el portfolio no se envían órdenes reales.',
    next: 'Otro caso / Documentary Engine',
  },
  en: {
    back: 'All projects',
    id: '02 / HackaIOL 2026 · Team Dragonfly',
    title: 'An order starts with an instruction.',
    premise: 'We built Wiel in one hackathon sprint. The terminal lets you explore market data, try rule-based strategies with virtual money, and interact with a paper-trading workflow by voice or text.',
    meta: [
      ['Event', 'HACKAIOL 2026'],
      ['Team', 'DRAGONFLY'],
      ['Mode', 'PAPER SIMULATION'],
    ],
    simulation: 'SIMULATION / NO REAL MONEY',
    flow: 'From an instruction to a trial',
    steps: [
      ['Voice or text', 'Illustrative example: I want to rehearse a purchase with virtual money.'],
      ['Interpretation', 'The assistant turns the instruction into an intent you can inspect.'],
      ['Rules', 'The engine applies deterministic rules. A language model does not compute the metrics.'],
      ['Review', 'Confirmation is never automatic.'],
      ['Simulation', 'The trial is recorded in the simulator, not on the live market.'],
    ],
    title2: 'Voice guides. Rules calculate.',
    body: 'We designed around the moment a user gives an instruction. Deterministic code evaluates the strategy rules. This case shows the paper workflow, not live execution.',
    credits: 'Built by Dragonfly: Lucas Díaz Cano, Agustín Díaz-Cano and Gustavo Baltazar Castaño Salerno. Agustín led the Google Cloud and Terraform work.',
    demo: 'Open demo',
    source: 'Source on GitHub',
    handoff: 'Engineering handoff',
    note: 'The diagram describes the intended flow. The public demo may depend on hackathon services. No real orders are placed from this portfolio.',
    next: 'Next case / Documentary Engine',
  },
} as const;

export default async function WielPage({ params }: Props) {
  const locale = (await params).locale === 'es' ? 'es' : 'en';
  setRequestLocale(locale);
  const t = copy[locale];
  return (
    <div className={styles.caseShell}>
      <div className={styles.wrap}>
        <PortfolioNav locale={locale} current="/projects/wiel" languageSwitch={<CaseLanguage route="/projects/wiel" locale={locale} anchors={getCaseJourneyAnchors('wiel')} />} />
        <main id="portfolio-main" tabIndex={-1}>
          <CaseJourney variant="wiel" locale={locale} />
          <header className={`${spatial.detailHero} ${spatial.signalHero}`}>
            <div className={spatial.detailCopy}>
              <Link className={styles.back} href="/projects">← {t.back}</Link>
              <p className={spatial.sectionTag}>{t.id}</p>
              <h1>Wiel<span>.</span></h1>
              <h2>{t.title}</h2>
              <p className={spatial.body}>{t.premise}</p>
              <dl className={styles.metaStrip}>
                {t.meta.map(([label, value]) => (
                  <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                ))}
              </dl>
              <a className={spatial.link} href="#product-demo">{locale === 'es' ? 'Ver la demo' : 'Watch the demo'} ↓</a>
            </div>
            <Exhibit id="wiel" view="case" priority />
            <p className={spatial.signalNote}>{t.simulation}</p>
          </header>
          <section className={styles.signalPath} aria-labelledby="intention-flow">
            <Reveal><h2 id="intention-flow" tabIndex={-1} data-case-stop>{t.flow}</h2></Reveal>
            <Explore id="wiel" caption={t.simulation} steps={t.steps} />
          </section>
          <CaseSectionNav variant="wiel" locale={locale} anchor="intention-flow" />
          <section className={spatial.structure} aria-labelledby="wiel-architecture">
            <Reveal>
              <p className={spatial.sectionTag}>04 / SYSTEM MAP</p>
              <h2 id="wiel-architecture" tabIndex={-1} data-case-stop>{locale === 'es' ? 'La terminal por dentro' : 'Inside the terminal'}</h2>
            </Reveal>
            <ol>
              {(locale === 'es' ? [
                ['Interfaz', 'Next.js, React y TypeScript. Mercado, gráficos y conversación por voz o texto.'],
                ['API y simulación', 'FastAPI, PostgreSQL y FastMCP. Los cálculos de estrategia se ejecutan con reglas.'],
                ['Infraestructura', 'API en Google Cloud Run; sitio de demo en GitHub Pages. IOL con cuenta autorizada se consulta solo en la terminal local.'],
              ] : [
                ['Interface', 'Next.js, React and TypeScript. Markets, charts, voice and text.'],
                ['API and simulation', 'FastAPI, PostgreSQL and FastMCP. Strategy calculations are rule-based.'],
                ['Infrastructure', 'API on Google Cloud Run; demo on GitHub Pages. Authorized IOL account data is accessed by the local terminal only.'],
              ]).map(([title, body], idx) => (
                <li key={title}>
                  <Reveal delay={idx * 60}><h3>{title}</h3><p>{body}</p></Reveal>
                </li>
              ))}
            </ol>
          </section>
          <CaseSectionNav variant="wiel" locale={locale} anchor="wiel-architecture" />
          <CaseDemo locale={locale} project="wiel" />
          <CaseSectionNav variant="wiel" locale={locale} anchor="product-demo" />
          <div style={{ marginTop: '1.75rem' }}><WielDemo locale={locale} /></div>
          <CaseSectionNav variant="wiel" locale={locale} anchor="wiel-simulator" />
          <WielSweepCompare locale={locale} />
          <CaseSectionNav variant="wiel" locale={locale} anchor="depth-counterfactual" />
          <WielQueueLab locale={locale} />
          <CaseSectionNav variant="wiel" locale={locale} anchor="queue-lab" />
          <WielCausalLab locale={locale} />
          <CaseSectionNav variant="wiel" locale={locale} anchor="causal-audit" />
          <section className={styles.caveat}>
            <Reveal>
              <h2>{t.title2}</h2>
              <p>{t.body}</p>
              <p>{t.credits}</p>
              <div className={styles.resources}>
                <a href={wielLinks.demo}>{t.demo} ↗</a>
                <a href={wielLinks.repo}>{t.source} ↗</a>
                <a href={wielLinks.handoff}>{t.handoff} ↗</a>
              </div>
              <p>{t.note}</p>
            </Reveal>
          </section>
          <Link className={styles.next} href="/projects/documentary-engine">{t.next} <span aria-hidden="true">↗</span></Link>
        </main>
        <PortfolioFooter locale={locale} />
      </div>
    </div>
  );
}
