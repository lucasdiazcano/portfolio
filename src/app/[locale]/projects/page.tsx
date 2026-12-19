import Image from 'next/image';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { PortfolioNav } from '../components/PortfolioNav';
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
    summary: es ? 'Del primer plano a un mini documental terminado. Montaje reproducible, revisión y una demo con resultado real.' : 'From the first shot to a completed mini-documentary. Reproducible edit, review and a demo with a real output.',
    alt: es ? 'Corte animado del mar en la demo de Documentary Engine' : 'Animated ocean cross-section from the Documentary Engine demo',
  },{
    id: 'wiel',
    title: 'Wiel',
    type: es ? 'Simulación financiera · HackaIOL 2026' : 'Financial simulation · HackaIOL 2026',
    summary: es ? 'Una terminal que permite plantear órdenes por voz o texto, revisarlas y probarlas con dinero virtual.' : 'A terminal for proposing orders by voice or text, reviewing them and testing them with virtual money.',
    alt: es ? 'Fotograma del recorrido de la terminal Wiel' : 'Frame from the Wiel terminal walkthrough',
  }] as const;

  return (
    <div className={styles.caseShell}>
      <div className={styles.wrap}>
        <PortfolioNav locale={locale} current="/projects" />
        <main id="portfolio-main">
          <header className={styles.indexIntro}>
            <p className={styles.mono}>{es ? 'Archivo de proyectos / Lucas Díaz Cano' : 'Case archive / Lucas Díaz Cano'}</p>
            <h1>{es ? <>Proyectos.<br /><span>Por dentro.</span></> : <>Projects.<br /><span>From the inside.</span></>}</h1>
            <div>
              <p className={styles.introAside}>{es ? 'Dos productos que podés ver en acción y una selección de trabajo para clientes.' : 'Two products you can see in action, and a selection of client work.'}</p>
              <span className={styles.mono}>{es ? 'Selección de trabajo / 01–03' : 'Selected work / 01–03'}</span>
            </div>
          </header>
          <section className={styles.deck} aria-label={es ? 'Productos destacados' : 'Featured products'}>
            {cases.map((project,i) => (
              <article key={project.id} className={styles.deckItem}>
                <Link href={project.id === 'wiel' ? '/projects/wiel' : '/projects/documentary-engine'} className={styles.deckLink}>
                  <div className={styles.deckPoster}>
                    <Image src={`/demos/${project.id}.jpg`} alt={project.alt} fill sizes="(max-width: 700px) 94vw, 52vw" unoptimized />
                    <span className={styles.posterStamp}>{es ? 'Artefacto del producto' : 'Product artifact'}</span>
                  </div>
                  <div className={styles.deckCopy}>
                    <span className={styles.deckNumber} aria-hidden="true">0{i+1}</span>
                    <p className={styles.mono}>{project.type}</p>
                    <h2>{project.title}</h2>
                    <p>{project.summary}</p>
                    <span className={styles.routeText}>{es ? 'Abrir el caso' : 'Open the case'} <span aria-hidden="true">↗</span></span>
                  </div>
                </Link>
              </article>
            ))}
          </section>
          <section className={styles.clients} aria-labelledby="client-work">
            <header>
              <p className={styles.mono}>03 / Globant</p>
              <h2 id="client-work">{es ? 'Trabajo para clientes' : 'Client work'}</h2>
              <p>{t('description')}</p>
            </header>
            <div>
              {projects.map(project => (
                <article className={styles.clientRow} key={project.title}>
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
