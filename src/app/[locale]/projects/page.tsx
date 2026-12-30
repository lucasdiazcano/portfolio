import { CaseLanguage } from './CaseLanguage';
import type { Metadata } from 'next';
import { portfolioShareMetadata } from '@/features/observable/shareMetadata';
import { getCareerEntry } from '@/features/observable/careerRegistry';
import { CareerCaseFacts } from '@/features/observable/CareerCaseFacts';
import { ExperimentIndex } from '@/features/observable/ExperimentIndex';
import { Exhibit } from '@/features/observable/Exhibit';
import { featuredCases, getFeaturedCase, matterLaboratoryUrl } from '@/features/observable/caseRegistry';
import display from '@/features/observable/Observable.module.css';
import { PortfolioFooter, PortfolioNav } from '../components/PortfolioNav';
import { Reveal } from '../components/ObservatoryMotion';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { LiveLabBench } from '../components/demos/LiveLabBench';
import {MATTER_EXPLORE} from '@/features/observable/matterTopicRoutes';
import { MatterEngineDemo } from '../components/demos/MatterEngineDemo';
import styles from './Casebook.module.css';

type Project = { brandId: string; title: string; client: string; context?: string; description: string; technologies: string[] };

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return portfolioShareMetadata('projects', (await params).locale);
}

export default async function Projects({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale === 'es' ? 'es' : 'en';
  const es = locale === 'es';
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'projects' });
  const projects = t.raw('list') as Project[];

  const cases = featuredCases.filter(item => item.id === 'documentary-engine' || item.id === 'wiel');
  const matter = getFeaturedCase('matter-engine');
  const spatial = getFeaturedCase('spatial-asset-engine');

  const pipeline = es ? [
    ['Campo curl volumétrico', 'Simulación continua en WebGL/GLSL sin geometría pre-horneada que responde al scroll y a la orientación.'],
    ['Óptica líquida y refracción', 'Descomposición cromática sutil y reflejos físicos calibrados para mantener legibilidad tipográfica.'],
    ['Presupuesto adaptativo de cuadros', 'Degradación progresiva según capacidad del dispositivo, visibilidad de pestaña y prefers-reduced-motion.'],
  ] : [
    ['Volumetric curl field', 'Continuous WebGL/GLSL simulation with no baked loops, responding smoothly to scroll and camera state.'],
    ['Liquid optics & refraction', 'Subtle chromatic separation and calibrated specular response tuned to preserve typographic contrast.'],
    ['Adaptive frame budget', 'Progressive scaling governed by device tier, tab visibility and prefers-reduced-motion preferences.'],
  ];

  return (
    <div className={styles.caseShell}>
      <div className={styles.wrap}>
        <PortfolioNav locale={locale} current="/projects" languageSwitch={<CaseLanguage route="/projects" locale={locale} anchors={['portfolio-main', 'experiment-index', 'interactive-bench', 'matter-engine', 'spatial-asset-engine', 'client-work', 'archive-labs', ...projects.map((project,index)=>`client-${getCareerEntry(project.brandId)?.id ?? index}`)]} />} />
        <main id="portfolio-main" tabIndex={-1}>
          <header className={`${styles.indexIntro} ${display.intro}`}>
            <p className={styles.mono}>{es ? 'Archivo técnico / Lucas Díaz Cano' : 'Case archive / Lucas Díaz Cano'}</p>
            <h1>{es ? <>Proyectos.<br /><span>Por dentro.</span></> : <>Projects.<br /><span>From the inside.</span></>}</h1>
            <div>
              <p className={styles.introAside}>
                {es
                  ? 'Tres motores propios en desarrollo, Wiel como producto independiente, sistemas productivos en banca y salud, y experimentos.'
                  : 'Three in-house engines in development, Wiel as a separate product, production banking and healthcare systems, and independent experiments.'}
              </p>
              <span className={styles.mono}>{es ? 'Selección de trabajo / 01–06' : 'Selected work / 01–06'}</span>
            </div>
          </header>

          <ExperimentIndex locale={locale} />

          <section className={styles.deck} aria-label={es ? 'Productos destacados' : 'Featured products'}>
            {cases.map((project, i) => (
              <article key={project.id} className={styles.deckItem}>
                <Exhibit id={project.id === 'wiel' ? 'wiel' : 'documentary'} />
                <Link
                  data-art-flight={project.id === 'wiel' ? 'wiel' : 'documentary'}
                  href={project.route}
                  className={styles.deckLink}
                >
                  <Reveal className={styles.deckCopy} delay={i * 70}>
                    <span className={styles.deckNumber} aria-hidden="true">{project.number}</span>
                    <p className={styles.mono}>{project.status[locale]}</p>
                    <h2>{project.title}</h2>
                    <p>{project.summary[locale]}</p>
                    <span className={styles.routeText}>{es ? 'Abrir el caso' : 'Open the case'} <span aria-hidden="true">↗</span></span>
                  </Reveal>
                </Link>
              </article>
            ))}
          </section>

          <LiveLabBench
            locale={locale}
            sectionId="interactive-bench"
            tabsOnly={['documentary', 'wiel']}
            heading={es ? 'Bancos interactivos.' : 'Interactive benches.'}
            subheading={
              es
                ? 'Editá fragmentos reales de Documentary Engine o ensayá una orden en el mercado simulado de Wiel sin salir del archivo.'
                : 'Edit actual Documentary Engine footage or rehearse an order on Wiel’s synthetic market inside the archive.'
            }
          />

          <section id="matter-engine" className={`${styles.engineBand} ${styles.matterBand}`} aria-labelledby="matter-engine-title">
            <Reveal>
              <div className={styles.engineHeader}>
                <p className={styles.mono}>{es ? '03 / Laboratorio computacional' : '03 / Computational laboratory'}</p>
              </div>
              <h2 id="matter-engine-title">{matter.title}</h2>
              <p>{matter.summary[locale]}</p>
              <a href={`/${locale}${MATTER_EXPLORE}`} className={styles.routeText}>{es?'Explorar por temas':'Explore by topic'} ↗</a><br/>
              <Link href={matter.route} prefetch={false} className={styles.routeText}>{es?'Abrir el caso':'Open the case'} ↗</Link><br/><a href={matterLaboratoryUrl} className={styles.routeText} target="_blank" rel="noopener noreferrer">{es?'Laboratorio en vivo':'Live laboratory'} ↗</a>
            </Reveal>

            <Reveal delay={80}>
              <p className={styles.mono}>{es ? 'Prisma / Runtime de este sitio' : 'Prisma / This site’s runtime'}</p>
              <ol className={styles.pipelineList}>
                {pipeline.map(([title, body], idx) => (
                  <li key={title}>
                    <span aria-hidden="true">0{idx + 1}</span>
                    <div>
                      <h3>{title}</h3>
                      <p>{body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </Reveal>

            <dl className={styles.engineTelemetry}>
              <div><dt>Runtime</dt><dd>WEBGL / GLSL</dd></div>
              <div><dt>{es ? 'Campo base' : 'Field core'}</dt><dd>3D CURL + OPTICS</dd></div>
              <div><dt>{es ? 'Control' : 'Budgeting'}</dt><dd>ADAPTIVE FRAME CAP</dd></div>
              <div><dt>{es ? 'Accesibilidad' : 'Accessibility'}</dt><dd>REDUCED-MOTION SAFE</dd></div>
            </dl>

            <div className={styles.matterLabFull}>
              <MatterEngineDemo locale={locale} />
            </div>
          </section>

          <article id="spatial-asset-engine" className={`${styles.engineBand} ${styles.spatialBand}`} aria-labelledby="spatial-asset-engine-title">
            <Reveal>
              <p className={styles.mono}>{spatial.number} / {spatial.status[locale]}</p>
              <h2 id="spatial-asset-engine-title">{spatial.title}</h2>
              <p>{spatial.summary[locale]}</p>
              <Link href={spatial.route} data-art-flight="spatial" className={styles.routeText}>{es?'Abrir el caso':'Open the case'} ↗</Link>
            </Reveal>
            <Exhibit id="spatial" view="archive" poster="/observable/spatial/material.webp" />
            <dl className={styles.engineTelemetry}>{spatial.facts.map(([label,value])=><div key={value}><dt>{label[locale]}</dt><dd>{value}</dd></div>)}</dl>
          </article>

          <section className={styles.clients} aria-labelledby="client-work">
            <header>
              <Reveal>
                <p className={styles.mono}>05 / Globant</p>
                <h2 id="client-work">{es ? 'Trabajo para clientes' : 'Client work'}</h2>
                <p>{t('description')}</p>
              </Reveal>
            </header>
            <div>
              {projects.map((project, index) => {
                const entry = getCareerEntry(project.brandId);
                return <article id={`client-${entry?.id ?? index}`} className={styles.clientRow} key={project.brandId}>
                  {entry && <Exhibit id={entry.id} />}
                  <Reveal delay={index * 60}>
                    <p className={styles.mono}>{project.client}{entry ? ` / ${entry.period[locale]} · Globant` : project.context ? ` / ${project.context}` : ''}</p>
                    <h3>{project.title}</h3>
                    {entry ? <CareerCaseFacts entry={entry} locale={locale}/> : <p>{project.description}</p>}
                    <ul className={styles.tags}>{project.technologies.map(tech => <li key={tech}>{tech}</li>)}</ul>
                  </Reveal>
                </article>;
              })}
            </div>
          </section>

          <section className={display.gallery} aria-labelledby="archive-labs">
            <Reveal>
              <p className={display.sectionTag}>06 / LAB</p>
              <h2 id="archive-labs">{es ? 'Experimentos independientes' : 'Independent experiments'}</h2>
            </Reveal>
            <div className={styles.labGrid}>
              <article>
                <Exhibit id="city" />
                <Reveal>
                  <Link href="/city" className={display.link}>CITY ↗</Link>
                  <p className={display.labSub}>{es ? 'Entorno urbano 3D navegable en el navegador.' : 'Navigable 3D urban sandbox in the browser.'}</p>
                </Reveal>
              </article>
              <article>
                <Exhibit id="pipboy" />
                <Reveal delay={70}>
                  <Link href="/pipboy" className={display.link}>PIP-BOY ↗</Link>
                  <p className={display.labSub}>{es ? 'Interfaz terminal retro-interactiva.' : 'Interactive retro terminal interface.'}</p>
                </Reveal>
              </article>
            </div>
          </section>
        </main>
        <PortfolioFooter locale={locale} />
      </div>
    </div>
  );
}
