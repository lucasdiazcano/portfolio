import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PortfolioNav } from '../components/PortfolioNav';
import { DocumentaryFeature } from '../components/DocumentaryFeature';
import { WielFeature } from '../components/WielFeature';
import styles from '../components/Editorial.module.css';

type Project = {
  title: string;
  client: string;
  context?: string;
  description: string;
  technologies: string[];
};

export default async function Projects({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: requestedLocale } = await params;
  const locale = requestedLocale === 'es' ? 'es' : 'en';
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'projects' });
  const projects = t.raw('list') as Project[];

  return (
    <div className={styles.shell}>
      <div className={styles.wrap}>
        <PortfolioNav locale={locale} current="/projects" />
        <main className={styles.subpage}>
          <header className={styles.pageIntro}>
            <p className={styles.mono}>Portfolio / Lucas Díaz Cano</p>
            <h1>{t('title')}</h1>
            <p className={styles.lead}>{t('description')}</p>
          </header>
          <DocumentaryFeature locale={locale} />
          <WielFeature locale={locale} />
          <section className={styles.section} aria-labelledby="client-work">
            <p className={styles.mono}>03 / Globant</p>
            <h2 id="client-work">{locale === 'en' ? 'Client work' : 'Proyectos para clientes'}</h2>
            <div className={styles.detailList}>
              {projects.map(project => (
                <article className={styles.card} key={project.title}>
                  <p className={styles.mono}>{project.client}{project.context ? ` / ${project.context}` : ''}</p>
                  <h3>{project.title}</h3>
                  <p>{project.description}</p>
                  <ul className={styles.tags}>{project.technologies.map(tech => <li key={tech}>{tech}</li>)}</ul>
                </article>
              ))}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
