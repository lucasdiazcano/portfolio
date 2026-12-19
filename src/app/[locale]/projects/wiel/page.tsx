import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { PortfolioNav } from '../../components/PortfolioNav';
import { wielLinks } from '../../components/WielFeature';
import { CaseDemo } from '../CaseDemo';
import styles from '../Casebook.module.css';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: 'Wiel | Lucas Díaz Cano',
    description: locale === 'es' ? 'Wiel, una terminal de trading simulado diseñada para voz y texto en HackaIOL 2026.'
      : 'Wiel, a voice-first paper-trading terminal built by Team Dragonfly at HackaIOL 2026.',
  };
}

const copy = {
  es: {
    back:'Todos los proyectos', id:'02 / HackaIOL 2026 · Equipo Dragonfly',
    title:'Una orden empieza con una instrucción.',
    premise:'Construimos Wiel en una jornada de hackatón. La terminal permite explorar datos de mercado, ensayar estrategias con reglas y dinero virtual, e intervenir por voz o texto en un flujo simulado.',
    simulation:'SIMULACIÓN / SIN DINERO REAL',
    flow:'Una instrucción, tres pasos',
    steps:[['Expresá tu intención','Dá una instrucción por voz o texto.'],['Revisá antes de confirmar','El asistente captura la intención; la decisión no se confirma sola.'],['Registrá la prueba','La acción se ejecuta en el simulador, no en el mercado real.']],
    title2:'La voz guía. Las reglas calculan.',
    body:'Diseñamos alrededor del momento en que el usuario da una instrucción. El código determinista evalúa las reglas de la estrategia. Este caso muestra el flujo simulado, no la ejecución real.',
    credits:'Dragonfly: Lucas Díaz Cano, Agustín Díaz-Cano y Gustavo Baltazar Castaño Salerno. Agustín lideró el trabajo de Google Cloud y Terraform.',
    demo:'Abrir demo', source:'Código en GitHub', handoff:'Notas técnicas del equipo',
    note:'El diagrama describe el flujo diseñado. La demo pública puede depender de servicios de la hackatón. Desde el portfolio no se envían órdenes reales.',
    next:'Otro caso / Documentary Engine',
  },
  en: {
    back:'All projects', id:'02 / HackaIOL 2026 · Team Dragonfly',
    title:'An order starts with an instruction.',
    premise:'We built Wiel in one hackathon sprint. The terminal lets you explore market data, try rule-based strategies with virtual money, and interact with a paper-trading workflow by voice or text.',
    simulation:'SIMULATION / NO REAL MONEY',
    flow:'One instruction, three steps',
    steps:[['Express your intent','Speak or type an instruction.'],['Review before confirming','The assistant captures intent; the decision is not confirmed automatically.'],['Record the trial','The action runs in the simulator, not on the live market.']],
    title2:'Voice guides. Rules calculate.',
    body:'We designed around the moment a user gives an instruction. Deterministic code evaluates the strategy rules. This case shows the paper workflow, not live execution.',
    credits:'Built by Dragonfly: Lucas Díaz Cano, Agustín Díaz-Cano and Gustavo Baltazar Castaño Salerno. Agustín led the Google Cloud and Terraform work.',
    demo:'Open demo', source:'Source on GitHub', handoff:'Engineering handoff',
    note:'The diagram describes the intended flow. The public demo may depend on hackathon services. No real orders are placed from this portfolio.',
    next:'Next case / Documentary Engine',
  },
};

export default async function WielPage({ params }: Props) {
  const locale = (await params).locale === 'es' ? 'es' : 'en';
  setRequestLocale(locale);
  const t = copy[locale];
  return (
    <div className={styles.caseShell}>
      <div className={styles.wrap}>
        <PortfolioNav locale={locale} current="/projects/wiel" />
        <main id="portfolio-main">
          <header className={`${styles.caseHeader} ${styles.wielHeader}`}>
            <Link className={styles.back} href="/projects">← {t.back}</Link>
            <div className={styles.wielWords}>
              <p className={styles.mono}>{t.id}</p>
              <h1>Wiel<span>.</span></h1>
            </div>
            <div className={styles.caseThesis}><h2>{t.title}</h2><p>{t.premise}</p></div>
            <div className={styles.wielTape} aria-hidden="true"><span>{t.simulation}</span><i /><span>HACKAIOL 2026 / 02</span></div>
          </header>
          <section className={styles.signalPath} aria-labelledby="intention-flow">
            <h2 id="intention-flow">{t.flow}</h2>
            <ol>{t.steps.map(([title, body], i) => <li key={title}><span className={styles.stepSign} aria-hidden="true">{['∿','⌖','↳'][i]}</span><div><span className={styles.mono}>0{i+1}</span><h3>{title}</h3><p>{body}</p></div></li>)}</ol>
          </section>
          <CaseDemo locale={locale} project="wiel" />
          <section className={styles.caveat}>
            <h2>{t.title2}</h2><p>{t.body}</p><p>{t.credits}</p>
            <div className={styles.resources}>
              <a href={wielLinks.demo}>{t.demo} ↗</a><a href={wielLinks.repo}>{t.source} ↗</a><a href={wielLinks.handoff}>{t.handoff} ↗</a>
            </div>
            <p>{t.note}</p>
          </section>
          <Link className={styles.next} href="/projects/documentary-engine">{t.next} <span aria-hidden="true">↗</span></Link>
        </main>
      </div>
    </div>
  );
}
