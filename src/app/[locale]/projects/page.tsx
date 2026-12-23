import { Exhibit } from '@/features/observable/Exhibit';
import display from '@/features/observable/Observable.module.css';
import { PortfolioFooter, PortfolioNav } from '../components/PortfolioNav';
import { Reveal } from '../components/ObservatoryMotion';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import styles from './Casebook.module.css';

type Project = { title: string; client: string; context?: string; description: string; technologies: string[] };

export default async function Projects({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale === 'es' ? 'es' : 'en';
  const es = locale === 'es';
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'projects' });
  const projects = t.raw('list') as Project[];

  const cases = [{
    id: 'documentary-engine',
    title: 'Documentary Engine',
    type: es ? 'Motor audiovisual local · En desarrollo' : 'Local production engine · In development',
    summary: es
      ? 'Del manifiesto de edición al documental verificado. Montaje reproducible, control de salida y una película real de diez minutos sobre percepción.'
      : 'From edit manifest to verified film. Reproducible assembly, output checks and a real ten-minute documentary on perception.',
    alt: es ? 'Corte animado del mar en la demo de Documentary Engine' : 'Animated ocean cross-section from the Documentary Engine demo',
  }, {
    id: 'wiel',
    title: 'Wiel',
    type: es ? 'Simulación financiera · HackaIOL 2026' : 'Financial simulation · HackaIOL 2026',
    summary: es
      ? 'Terminal que interpreta voz o texto en intenciones inspeccionables y evalúa reglas deterministas con dinero virtual.'
      : 'Terminal that parses voice or text into inspectable intents and evaluates deterministic rules with virtual money.',
    alt: es ? 'Fotograma del recorrido de la terminal Wiel' : 'Frame from the Wiel terminal walkthrough',
  }] as const;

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
        <PortfolioNav locale={locale} current="/projects" />
        <main id="portfolio-main" tabIndex={-1}>
          <header className={`${styles.indexIntro} ${display.intro}`}>
            <p className={styles.mono}>{es ? 'Archivo técnico / Lucas Díaz Cano' : 'Case archive / Lucas Díaz Cano'}</p>
            <h1>{es ? <>Proyectos.<br /><span>Por dentro.</span></> : <>Projects.<br /><span>From the inside.</span></>}</h1>
            <div>
              <p className={styles.introAside}>
                {es
                  ? 'Tres motores propios inspeccionables, sistemas productivos en banca y salud, y experimentos independientes.'
                  : 'Three inspectable in-house engines, production banking and healthcare systems, and independent experiments.'}
              </p>
              <span className={styles.mono}>{es ? 'Selección de trabajo / 01–04' : 'Selected work / 01–04'}</span>
            </div>
          </header>

          <section className={styles.deck} aria-label={es ? 'Productos destacados' : 'Featured products'}>
            {cases.map((project, i) => (
              <article key={project.id} className={styles.deckItem}>
                <Exhibit id={project.id === 'wiel' ? 'wiel' : 'documentary'} />
                <Link
                  data-art-flight={project.id === 'wiel' ? 'wiel' : 'documentary'}
                  href={project.id === 'wiel' ? '/projects/wiel' : '/projects/documentary-engine'}
                  className={styles.deckLink}
                >
                  <Reveal className={styles.deckCopy} delay={i * 70}>
                    <span className={styles.deckNumber} aria-hidden="true">0{i + 1}</span>
                    <p className={styles.mono}>{project.type}</p>
                    <h2>{project.title}</h2>
                    <p>{project.summary}</p>
                    <span className={styles.routeText}>{es ? 'Abrir el caso' : 'Open the case'} <span aria-hidden="true">↗</span></span>
                  </Reveal>
                </Link>
              </article>
            ))}
          </section>

          <section id="matter-engine" className={styles.engineBand} aria-labelledby="matter-engine-title">
            <Reveal>
              <div className={styles.engineHeader}>
                <p className={styles.mono}>{es ? '03 / Runtime gráfico en vivo' : '03 / Live graphics runtime'}</p>
              </div>
              <h2 id="matter-engine-title">Matter Engine · Prisma</h2>
              <p>
                {es
                  ? 'El motor WebGL/GLSL que impulsa la atmósfera en tiempo real detrás de este observatorio. Diseñado para convivir con texto editorial nítido sin bloquear scroll, foco ni accesibilidad.'
                  : 'The WebGL/GLSL runtime powering the live atmosphere behind this observatory. Engineered to coexist with crisp editorial typography without blocking scroll, focus or accessibility.'}
              </p>
            </Reveal>

            <Reveal delay={80}>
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
          </section>

          <section className={styles.clients} aria-labelledby="client-work">
            <header>
              <Reveal>
                <p className={styles.mono}>04 / Globant</p>
                <h2 id="client-work">{es ? 'Trabajo para clientes' : 'Client work'}</h2>
                <p>{t('description')}</p>
              </Reveal>
            </header>
            <div>
              {projects.map((project, index) => (
                <article id={`client-${(['bbva', 'johnson', 'hipotecario'] as const)[index] ?? index}`} className={styles.clientRow} key={project.title}>
                  {index < 3 && <Exhibit id={index === 0 ? 'bbva' : index === 1 ? 'johnson' : 'hipotecario'} />}
                  <Reveal delay={index * 60}>
                    <p className={styles.mono}>{project.client}{project.context ? ` / ${project.context}` : ''}</p>
                    <h3>{project.title}</h3>
                    <p>{project.description}</p>
                    <ul className={styles.tags}>{project.technologies.map(tech => <li key={tech}>{tech}</li>)}</ul>
                  </Reveal>
                </article>
              ))}
            </div>
          </section>

          <section className={display.gallery} aria-labelledby="archive-labs">
            <Reveal>
              <p className={display.sectionTag}>05 / LAB</p>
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
