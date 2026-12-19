import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { PortfolioNav } from '../../components/PortfolioNav';
import { CaseDemo } from '../CaseDemo';
import styles from '../Casebook.module.css';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: 'Documentary Engine | Lucas Díaz Cano',
    description: locale === 'es'
      ? 'Proyecto en desarrollo: un motor local para producir y revisar videos documentales.'
      : 'Work in progress: a local engine for producing and reviewing documentary video.',
  };
}

const copy = {
  es: {
    back: 'Todos los proyectos',
    status: '01 / Experimento en vivo · En desarrollo',
    thesis: 'Del material original al corte final.',
    promise: 'Un motor de producción local para documentales y videos de ciencia. En la demo, el motor ensambla y verifica un corto completo sobre cómo el sonido permite medir la profundidad.',
    work: 'El banco de montaje',
    procedure: [
      ['Material de origen','Tres planos animados originales y una voz en español, preparados por separado. Ésta es la materia prima, no la salida automática de un generador.'],
      ['Montaje reproducible','El motor lee un manifiesto de edición y compone el corte en local. Documentary Studio permite editar un proyecto y ejecutar una vista previa.'],
      ['Revisión y entrega','El flujo comprueba la exportación. Las decisiones editoriales y la aprobación siguen siendo humanas.'],
    ],
    role: 'Cómo evoluciona',
    agent: 'Distintos agentes de IA proponen, implementan y prueban mejoras en rondas horarias y diarias. Solo se integran los cambios que pasan la validación. El motor de producción corre en local.',
    limits: 'Prototipo funcional. No es una app alojada ni genera un documental completo con un clic.',
    next: 'Otro caso / Wiel',
  },
  en: {
    back: 'All projects',
    status: '01 / Live experiment · In development',
    thesis: 'From original material to final cut.',
    promise: 'A local-first production engine for documentaries and science explainers. In the demo, the engine assembles and checks a full short film about using sound to measure depth.',
    work: 'Inside the edit',
    procedure: [
      ['Source material','Three original animated shots and Spanish narration, prepared separately. These are the inputs, not automatically generated footage.'],
      ['Reproducible edit','The engine reads an edit manifest and assembles the cut locally. Documentary Studio lets you edit a project and run a preview.'],
      ['Review and delivery','The workflow verifies the export. Editorial decisions and approval remain human.'],
    ],
    role: 'How it evolves',
    agent: 'Different AI agents propose, build and test improvements in hourly and daily rounds. Only changes that pass validation are integrated. The production engine runs locally.',
    limits: 'A working prototype. Not a hosted app or a generator that makes a whole documentary in one click.',
    next: 'Next case / Wiel',
  },
};

export default async function DocumentaryPage({ params }: Props) {
  const locale = (await params).locale === 'es' ? 'es' : 'en';
  setRequestLocale(locale);
  const t = copy[locale];
  return (
    <div className={styles.caseShell}>
      <div className={styles.wrap}>
        <PortfolioNav locale={locale} current="/projects/documentary-engine" />
        <main id="portfolio-main">
          <header className={`${styles.caseHeader} ${styles.docHeader}`}>
            <Link href="/projects" className={styles.back}>← {t.back}</Link>
            <p className={styles.mono}>{t.status}</p>
            <h1>Documentary<br />Engine<span>.</span></h1>
            <div className={styles.caseThesis}><h2>{t.thesis}</h2><p>{t.promise}</p></div>
          </header>
          <div className={styles.screening}><CaseDemo locale={locale} project="documentary-engine" /></div>
          <section className={styles.cutBench} aria-labelledby="edit-bench">
            <div className={styles.benchHeading}>
              <p className={styles.mono}>01 → 03 / Pipeline</p>
              <h2 id="edit-bench">{t.work}</h2>
            </div>
            <ol>{t.procedure.map(([title,body],i) => <li key={title}><span aria-hidden="true">0{i+1}</span><div><h3>{title}</h3><p>{body}</p></div></li>)}</ol>
          </section>
          <aside className={styles.caveat}><h2>{t.role}</h2><p>{t.agent}</p><p>{t.limits}</p></aside>
          <Link className={styles.next} href="/projects/wiel">{t.next} <span aria-hidden="true">↗</span></Link>
        </main>
      </div>
    </div>
  );
}
