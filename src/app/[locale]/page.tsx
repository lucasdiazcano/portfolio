import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { SpatialHero } from './components/SpatialHero';
import { PortfolioNav } from './components/PortfolioNav';
import { HomeCaseArt } from './components/HomeCaseArt';
import styles from './components/Editorial.module.css';
import home from './components/HomeStation.module.css';

type Work = { title: string; client: string; description: string; technologies: string[]; context?: string };

const copy = {
  en: {
    work: 'Selected work', doc: 'Experimental · In development', docTitle: 'Make the invisible visible.',
    docText: 'Documentary Engine is a local production engine for science films. Different AI agents propose, build and test improvements in successive rounds; only changes that pass validation are integrated.',
    docLink: 'Explore Documentary Engine', docFrame: 'Frame from The echo that maps the seafloor',
    wiel: 'HackaIOL 2026 · Team Dragonfly', wielTitle: 'Speak. Rehearse. Decide.',
    wielText: 'Wiel is a voice-first trading terminal. Explore markets, test rule-based strategies, and rehearse orders with virtual money.',
    wielLink: 'Explore Wiel', wielLive: 'Open the simulator', career: 'Engineering / Globant', heading: 'Systems people rely on.',
    more: 'See the full project index', close: 'Want to see how I work?', me: 'About Lucas', blog: 'Read the blog', labs: 'Explore CITY',
    role: ['Digital banking', 'Health data visualization', 'Core banking'],
  },
  es: {
    work: 'Selección de proyectos', doc: 'Experimental · En desarrollo', docTitle: 'Hacer visible lo invisible.',
    docText: 'Documentary Engine es un motor local para producir documentales de ciencia. Distintos agentes de IA proponen, implementan y prueban mejoras en rondas sucesivas. Solo se integran los cambios que pasan la validación.',
    docLink: 'Explorar Documentary Engine', docFrame: 'Fotograma de El eco que dibuja el fondo del mar',
    wiel: 'HackaIOL 2026 · Equipo Dragonfly', wielTitle: 'Hablar. Ensayar. Decidir.',
    wielText: 'Wiel es una terminal de trading por voz. Permite explorar mercados, probar estrategias con reglas y ensayar órdenes con dinero virtual.',
    wielLink: 'Explorar Wiel', wielLive: 'Abrir el simulador', career: 'Ingeniería / Globant', heading: 'Sistemas que la gente usa de verdad.',
    more: 'Ver el índice completo', close: '¿Querés ver cómo trabajo?', me: 'Sobre Lucas', blog: 'Leer el blog', labs: 'Explorar CITY',
    role: ['Banca digital', 'Visualización de datos de salud', 'Sistemas bancarios centrales'],
  },
};

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: requestedLocale } = await params;
  const locale = requestedLocale === 'es' ? 'es' : 'en';
  setRequestLocale(locale);
  const t = await getTranslations({ locale });
  const c = copy[locale];
  const projects = t.raw('projects.list') as Work[];

  return (
    <div className={`${styles.shell} ${home.station}`}>
      <div className={styles.wrap}><PortfolioNav locale={locale} current="/" /></div>
      <main id="portfolio-main" tabIndex={-1}>
        <div className={styles.wrap}><SpatialHero locale={locale} /></div>
        <section id="projects" aria-labelledby="selected-title" className={home.works}>
          <div className={styles.wrap}>
            <p className={home.marker}><span>01—02</span>{c.work}</p>
            <h2 className={home.srOnly} id="selected-title">{c.work}</h2>
            <article id="documentary-engine" className={home.documentary} aria-labelledby="doc-home-title">
              <div className={home.docPicture} role="img" aria-label={c.docFrame}>
                <span aria-hidden="true">DE · 01 / FRAME LOG</span>
              </div>
              <div className={home.docBody}>
                <p className={home.kicker}>{c.doc}</p>
                <p className={home.caseName}>Documentary Engine</p>
                <h3 id="doc-home-title">{c.docTitle}</h3>
                <p>{c.docText}</p>
                <Link className={home.link} href="/projects/documentary-engine">{c.docLink}<span aria-hidden="true">↗</span></Link>
              </div>
            </article>
            <article id="wiel" className={home.wiel} aria-labelledby="wiel-home-title">
              <div className={home.wielBody}>
                <p className={home.kicker}>{c.wiel}</p>
                <p className={home.caseName}>Wiel</p>
                <h3 id="wiel-home-title">{c.wielTitle}</h3>
                <p>{c.wielText}</p>
                <div className={home.caseActions}>
                  <Link className={home.link} href="/projects/wiel">{c.wielLink}<span aria-hidden="true">→</span></Link>
                  <a className={home.link} href="https://agustindiazcano.github.io/dragonfly-iol/">{c.wielLive}<span aria-hidden="true">↗</span></a>
                </div>
              </div>
              <div className={home.wielArt} aria-hidden="true"><HomeCaseArt kind="wiel" /><span>WI · 02 / INPUT SIGNAL</span></div>
            </article>
          </div>
        </section>
        <section aria-labelledby="engineering-title" className={home.engineering}>
          <div className={styles.wrap}>
            <p className={home.marker}><span>03—05</span>{c.career}</p>
            <h2 id="engineering-title">{c.heading}</h2>
            <div className={home.projects}>
              {projects.slice(0, 3).map((project, i) => (
                <article className={home.project} key={project.title}>
                  <div className={home.projectArt} aria-hidden="true">
                    <HomeCaseArt kind={(['bank', 'analysis', 'core'] as const)[i]} /><span>0{i + 3} / {project.client}</span>
                  </div>
                  <div className={home.projectBody}>
                    <p className={home.kicker}>{c.role[i]}</p>
                    <h3>{project.title}</h3>
                    <p>{project.description}</p>
                    <ul className={home.tags}>{project.technologies.slice(0, 3).map(tag => <li key={tag}>{tag}</li>)}</ul>
                  </div>
                </article>
              ))}
            </div>
            <Link className={home.link} href="/projects">{c.more}<span aria-hidden="true">→</span></Link>
          </div>
        </section>
      </main>
      <footer className={home.footer}>
        <div className={styles.wrap}>
          <div className={home.footerPanel}>
            <div><p className={home.kicker}>Lucas Díaz Cano / Buenos Aires</p><h2>{c.close}</h2></div>
            <nav aria-label={locale === 'es' ? 'Más enlaces' : 'More links'} className={home.footerLinks}>
              <Link href="/profile">{c.me}<span aria-hidden="true">↗</span></Link>
              <Link href="/blog">{c.blog}<span aria-hidden="true">↗</span></Link>
              <Link href="/city">{c.labs}<span aria-hidden="true">↗</span></Link>
              <a href="https://github.com/lucasdiazcano">GitHub<span aria-hidden="true">↗</span></a>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}
