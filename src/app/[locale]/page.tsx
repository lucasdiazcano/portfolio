import Image from 'next/image';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { PortfolioNav } from './components/PortfolioNav';
import { DocumentaryFeature } from './components/DocumentaryFeature';
import { WielFeature } from './components/WielFeature';
import styles from './components/Editorial.module.css';

type Work = { title: string; client: string; description: string; technologies: string[] };

const copy = {
  en: {
    location: 'Buenos Aires, Argentina', role: 'Senior Frontend Engineer',
    lead: 'I build interfaces people can trust, from digital banking to tools that turn a spoken instruction into an action.',
    selected: 'Selected work', profile: 'About', labs: 'Experiments',
    heading: 'From banking to data visualization.', label: '03 / Professional work',
    all: 'Explore all projects', portrait: 'Buenos Aires / AR',
  },
  es: {
    location: 'Buenos Aires, Argentina', role: 'Senior Frontend Engineer',
    lead: 'Construyo interfaces en las que se puede confiar, desde banca digital hasta herramientas que convierten una instrucción hablada en una acción.',
    selected: 'Ver proyectos', profile: 'Sobre mí', labs: 'Experimentos',
    heading: 'De la banca a la visualización de datos.', label: '03 / Experiencia profesional',
    all: 'Ver todos los proyectos', portrait: 'Buenos Aires / AR',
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
        <main>
          <section className={styles.hero} aria-labelledby="home-title">
            <div>
              <p className={styles.mono}>{c.role} / {c.location}</p>
              <h1 id="home-title">Lucas<br />Díaz Cano<span aria-hidden="true">.</span></h1>
              <p className={styles.lead}>{c.lead}</p>
              <div className={styles.actions}>
                <a href="#documentary-engine" className={`${styles.button} ${styles.primary}`}>{c.selected} ↓</a>
                <Link href="/profile" className={styles.button}>{c.profile} →</Link>
              </div>
            </div>
            <figure>
              <div className={styles.portrait}><Image src="/profile.png" alt={t('hero.altImage')} fill sizes="(max-width: 650px) 240px, 35vw" preload /></div>
              <figcaption className={`${styles.caption} ${styles.mono}`}><span>{c.portrait}</span><span>Frontend / UX</span></figcaption>
            </figure>
          </section>
          <DocumentaryFeature locale={locale} />
          <WielFeature locale={locale} />
          <section className={styles.section} id="projects" aria-labelledby="experience-title">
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
          <span className={styles.brand}>Lucas Díaz Cano</span>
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
