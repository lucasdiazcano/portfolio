import { CaseLanguage } from '../CaseLanguage';
import type { Metadata } from 'next';
import { portfolioShareMetadata } from '@/features/observable/shareMetadata';
import { setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import Explore from '@/features/observable/Explore';
import { productionEvidence } from '@/features/observable/productionEvidence';
import { Exhibit } from '@/features/observable/Exhibit';
import spatial from '@/features/observable/Observable.module.css';
import { PortfolioFooter, PortfolioNav } from '../../components/PortfolioNav';
import { Reveal } from '../../components/ObservatoryMotion';
import { CaseDemo } from '../CaseDemo';
import { BrowserMiniLab } from '../../components/demos/BrowserMiniLab';
import { FilmScaleLab } from '../../components/demos/FilmScaleLab';
import { PerceptionContextLab } from '../../components/demos/PerceptionContextLab';
import { RollingRotorLab } from '@/features/observable/RollingRotorLab';
import { DocumentaryContinuityLab } from '../../components/demos/DocumentaryContinuityLab';
import { DocumentaryEngineDemo } from '../../components/demos/DocumentaryEngineDemo';
import styles from '../Casebook.module.css';
import CaseJourney, { CaseSectionNav, getCaseJourneyAnchors } from '../CaseJourney';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return portfolioShareMetadata('documentary', locale);
}

const copy = {
  es: {
    back: 'Todos los proyectos',
    status: '01 / Experimento en vivo · En desarrollo',
    thesis: 'Del material original al corte final.',
    promise: 'Un motor de producción local para documentales y videos de ciencia. En la demo, el motor ensambla y verifica un documental de diez minutos sobre la percepción y el trabajo continuo del sistema nervioso.',
    meta: [
      ['Runtime', 'LOCAL / CLI'],
      ['Film', '50 SCENES · 10 MIN'],
      ['Audio', 'EN NARRATION + CC'],
    ],
    work: 'El banco de montaje',
    procedure: [
      ['Material de origen', 'Cincuenta escenas combinan experimentos visuales, fotografías con licencia, microscopía, renders Blender y materiales procedurales. La narración inglesa y los subtítulos se preparan por separado.'],
      ['Montaje reproducible', 'El motor lee un manifiesto de edición y compone el corte en local. Documentary Studio permite editar un proyecto y ejecutar una vista previa.'],
      ['Revisión y entrega', 'El flujo comprueba la exportación. Las decisiones editoriales y la aprobación siguen siendo humanas.'],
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
    promise: 'A local-first production engine for documentaries and science explainers. In the demo, the engine assembles and checks a ten-minute film about perception and the continuous work of the nervous system.',
    meta: [
      ['Runtime', 'LOCAL / CLI'],
      ['Film', '50 SCENES · 10 MIN'],
      ['Audio', 'EN NARRATION + CC'],
    ],
    work: 'Inside the edit',
    procedure: [
      ['Source material', 'Fifty scenes combine visual experiments, licensed photographs, microscopy, Blender renders and procedural materials. English narration and captions are prepared separately.'],
      ['Reproducible edit', 'The engine reads an edit manifest and assembles the cut locally. Documentary Studio lets you edit a project and run a preview.'],
      ['Review and delivery', 'The workflow verifies the export. Editorial decisions and approval remain human.'],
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
        <PortfolioNav locale={locale} current="/projects/documentary-engine" languageSwitch={<CaseLanguage route="/projects/documentary-engine" locale={locale} anchors={getCaseJourneyAnchors('documentary')} />} />
        <main id="portfolio-main" tabIndex={-1}>
          <CaseJourney variant="documentary" locale={locale} />
          <header className={`${spatial.detailHero} ${spatial.filmHero}`}>
            <div className={spatial.detailCopy}>
              <Link className={styles.back} href="/projects">← {t.back}</Link>
              <p className={spatial.sectionTag}>{t.status}</p>
              <h1>Documentary<br />Engine<span>.</span></h1>
              <h2>{t.thesis}</h2>
              <p className={spatial.body}>{t.promise}</p>
              <dl className={styles.metaStrip}>
                {t.meta.map(([label, value]) => (
                  <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                ))}
              </dl>
              <a className={spatial.link} href="#browser-mini-lab">{locale === 'es' ? 'Crear un minidocumental visual' : 'Create a visual mini documentary'} ↓</a>
              <a className={spatial.link} href="#product-demo">{locale === 'es' ? 'Ver el documental' : 'Watch the finished film'} ↓</a>
            </div>
            <Exhibit id="documentary" view="case" priority />
          </header>
          <BrowserMiniLab locale={locale} />
          <CaseSectionNav variant="documentary" locale={locale} anchor="browser-mini-lab" />
          <section id="film-process" tabIndex={-1} data-case-stop aria-label={locale === 'es' ? 'Flujo de producción' : 'Production workflow'}>
          <Explore
            id="documentary"
            locale={locale}
            evidence={productionEvidence[locale]}
            caption={locale === 'es' ? 'MODELO EXPLICATIVO / PIPELINE LOCAL' : 'EXPLANATORY MODEL / LOCAL PIPELINE'}
            steps={locale === 'es' ? [
              ['Material de origen', 'Cincuenta escenas originales y una locución inglesa preparada como fuente.'],
              ['Manifiesto', 'El montaje usa instrucciones versionables que fijan qué material entra y en qué orden.'],
              ['Montaje', 'El motor sincroniza imágenes y sonido y ensambla la película en local.'],
              ['Control y exportación', 'El flujo verifica la salida; el criterio editorial sigue siendo humano. Mirá el documental de diez minutos abajo.'],
            ] : [
              ['Source material', 'Fifty original scenes and an English voice track are prepared as inputs.'],
              ['Manifest', 'Versionable edit instructions determine what goes into the film and in what order.'],
              ['Assembly', 'The engine syncs picture and sound and assembles the film locally.'],
              ['Verification and export', 'The workflow validates the output; editorial approval is human. Watch the ten-minute film below.'],
            ]}
          />
          </section>
          <CaseSectionNav variant="documentary" locale={locale} anchor="film-process" />
          <div className={styles.screening}><CaseDemo locale={locale} project="documentary-engine" /></div>
          <CaseSectionNav variant="documentary" locale={locale} anchor="product-demo" />
          <PerceptionContextLab locale={locale} />
          <CaseSectionNav variant="documentary" locale={locale} anchor="perception-context" />
          <FilmScaleLab locale={locale} />
          <CaseSectionNav variant="documentary" locale={locale} anchor="film-scale-lab" />
          <div id="film-editing" tabIndex={-1} data-case-stop style={{ marginTop: '1.75rem' }}><DocumentaryEngineDemo locale={locale} onCasePage beforeFraming={<CaseSectionNav variant="documentary" locale={locale} anchor="film-editing" />} afterFraming={<CaseSectionNav variant="documentary" locale={locale} anchor="framing-lab" />} /></div>
          <DocumentaryContinuityLab locale={locale} />
          <CaseSectionNav variant="documentary" locale={locale} anchor="continuity-lab" />
          <RollingRotorLab locale={locale} />
          <CaseSectionNav variant="documentary" locale={locale} anchor="rolling-rotor-lab" />
          <section className={styles.cutBench} aria-labelledby="edit-bench">
            <Reveal className={styles.benchHeading}>
              <p className={styles.mono}>01 → 03 / Pipeline</p>
              <h2 id="edit-bench">{t.work}</h2>
            </Reveal>
            <ol>
              {t.procedure.map(([title, body], i) => (
                <li key={title}>
                  <span aria-hidden="true">0{i + 1}</span>
                  <Reveal delay={i * 60}><h3>{title}</h3><p>{body}</p></Reveal>
                </li>
              ))}
            </ol>
          </section>
          <aside id="film-scope" tabIndex={-1} data-case-stop aria-labelledby="film-scope-title" className={styles.caveat}>
            <Reveal>
              <h2 id="film-scope-title">{t.role}</h2>
              <p>{t.agent}</p>
              <p>{t.limits}</p>
            </Reveal>
          </aside>
          <CaseSectionNav variant="documentary" locale={locale} anchor="film-scope" />
          <Link className={styles.next} href="/projects/wiel">{t.next} <span aria-hidden="true">↗</span></Link>
        </main>
        <PortfolioFooter locale={locale} />
      </div>
    </div>
  );
}
