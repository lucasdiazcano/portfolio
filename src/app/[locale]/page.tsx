import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { SpatialHero } from './components/SpatialHero';
import { PortfolioNav } from './components/PortfolioNav';
import { DocumentaryFeature } from './components/DocumentaryFeature';
import { WielFeature } from './components/WielFeature';
import styles from './components/Editorial.module.css';

type Work = { title: string; client: string; description: string; technologies: string[] };

const copy = {
  en: {
    profile: 'About', labs: 'Experiments',
    heading: 'From banking to data visualization.', label: '03 / Professional work',
    all: 'Explore all projects',
  },
  es: {
    profile: 'Sobre mí', labs: 'Experimentos',
    heading: 'De la banca a la visualización de datos.', label: '03 / Experiencia profesional',
    all: 'Ver todos los proyectos',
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
    <div className={styles.shell}>
      <div className={styles.wrap}>
        <PortfolioNav locale={locale} current="/" />
        <main id="portfolio-main" tabIndex={-1}>
          <SpatialHero locale={locale} />
          <div id="projects" className={styles.stationProjects}>
            <DocumentaryFeature locale={locale} />
            <WielFeature locale={locale} />
          </div>
          <section className={styles.section} aria-labelledby="experience-title">
            <p className={styles.mono}>{c.label}</p>
            <h2 id="experience-title">{c.heading}</h2>
            <div className={styles.work}>
              {projects.slice(0, 3).map((project, i) => (
                <article className={styles.card} key={project.title}>
                  <p className={styles.mono}>0{i + 1} / {project.client}</p>
                  <h3>{project.title}</h3>
                  <p>{project.description}</p>
                  <ul className={styles.tags}>{project.technologies.slice(0, 3).map(tag => <li key={tag}>{tag}</li>)}</ul>
                </article>
              ))}
            </div>
            <div className={styles.actions}><Link href="/projects" className={styles.button}>{c.all} →</Link></div>
          </section>
        </main>
        <footer className={styles.footer}>
          <span className={styles.brand}>Lucas Díaz Cano <small> / 01</small></span>
          <nav className={styles.links} aria-label={locale === 'es' ? 'Más enlaces' : 'More links'}>
            <a href="https://github.com/lucasdiazcano">GitHub ↗</a>
            <Link href="/profile">{c.profile}</Link>
            <Link href="/city">{c.labs}</Link>
          </nav>
        </footer>
      </div>
    </div>
  );
}
