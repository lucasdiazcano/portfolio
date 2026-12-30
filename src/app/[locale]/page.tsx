import { portfolioShareMetadata } from '@/features/observable/shareMetadata';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { PortfolioNav, PortfolioFooter } from './components/PortfolioNav';
import { Reveal } from './components/ObservatoryMotion';
import { wielLinks } from './components/WielFeature';
import { Exhibit } from '@/features/observable/Exhibit';
import { CondensationSpecimen } from '@/features/observable/CondensationSpecimen';
import { featuredCases, getFeaturedCase, matterLaboratoryUrl } from '@/features/observable/caseRegistry';
import { MatterShowcase } from '@/features/observable/MatterShowcase';
import { WielHomeShowcase } from '@/features/observable/WielHomeShowcase';
import { getCareerEntry } from '@/features/observable/careerRegistry';
import { EngineAtlas } from '@/features/observable/EngineAtlas';
import {MATTER_EXPLORE} from '@/features/observable/matterTopicRoutes';
import { HomeExperimentShelf } from '@/features/observable/HomeExperimentShelf';
import { LiveLabBench } from './components/demos/LiveLabBench';
import s from '@/features/observable/Observable.module.css';

type Work = { brandId: string; title: string; client: string; description: string; technologies: string[] };


const copy = {
  es: {
    role: 'Ingeniería frontend senior, percepción humana y sistemas ejecutables.',
    explore: 'Recorrer motores',
    me: 'Perfil e historia',
    work: 'Sistemas que se pueden inspeccionar.',
    career: 'Sistemas en producción.',
    watchFilm: 'Ver documental',
    liveDemo: 'Demo en vivo',
    open: 'Explorar el caso',
    clientLink: 'Ver en archivo',
    lab: 'Mundos independientes',
    labSubs: [
      'Entorno urbano 3D navegable en el navegador.',
      'Interfaz terminal retro-interactiva.',
      'Ensayos técnicos, registros y apuntes de campo.',
    ],
    end: 'Abrir el archivo completo',
    archive: 'Notas',
    portrait: 'Instrumento abstracto de percepción · No es un retrato',
  },
  en: {
    role: 'Senior frontend engineering, human perception and executable systems.',
    explore: 'Explore the engines',
    me: 'Profile & history',
    work: 'Systems you can inspect.',
    career: 'Systems in production.',
    watchFilm: 'Watch film',
    liveDemo: 'Live demo',
    open: 'Explore the case',
    clientLink: 'Open in archive',
    lab: 'Independent worlds',
    labSubs: [
      'Navigable 3D urban sandbox in the browser.',
      'Interactive retro terminal interface.',
      'Technical essays, logs and field notes.',
    ],
    end: 'Open the complete archive',
    archive: 'Notes',
    portrait: 'Abstract perception instrument · Not a portrait',
  },
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return portfolioShareMetadata('home', (await params).locale);
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale === 'es' ? 'es' : 'en';
  setRequestLocale(locale);
  const t = await getTranslations({ locale });
  const work = t.raw('projects.list') as Work[];
  const c = copy[locale];
  const documentary = getFeaturedCase('documentary-engine');
  const wiel = getFeaturedCase('wiel');
  const matter = getFeaturedCase('matter-engine');
  const spatial = getFeaturedCase('spatial-asset-engine');
  const labItems = [
    { id: 'city', href: '/city', label: 'CITY', sub: c.labSubs[0] },
    { id: 'pipboy', href: '/pipboy', label: 'PIP-BOY', sub: c.labSubs[1] },
    { id: 'archive', href: '/blog', label: c.archive, sub: c.labSubs[2] },
  ] as const;

  return (
    <div className={s.territory}>
      <div className={s.frame}><PortfolioNav locale={locale} current="/" /></div>
      <main id="portfolio-main" tabIndex={-1}>
        <header className={s.hero}>
          <Exhibit id="identity" hero priority />
          <div className={s.frame}>
            <div className={s.heroCopy}>
              <p className={s.codex}>THE OBSERVABLE / BUENOS AIRES</p>
              <h1>Lucas<br />Díaz Cano<span>.</span></h1>
              <p className={s.role}>{c.role}</p>
              <div className={s.routeList}>
                <a href="#projects" className={s.link}>{c.explore} ↓</a>
                <Link href="/profile" data-art-flight="identity" className={s.link}>{c.me} ↗</Link>
                <a className={s.link} href="#condensation-specimen">{locale==='es'?'Vidrio vivo':'Living glass'} ↓</a>
              </div>
            </div>
          </div>
          <p className={s.coordinate}>{c.portrait}</p>
        </header>
        <div className={s.frame}><CondensationSpecimen locale={locale}/></div>

        <section id="projects" aria-labelledby="observable-work" className={`${s.frame} ${s.gallery}`}>
          <Reveal>
            <p className={s.sectionTag}>I / {locale === 'es' ? 'MOTORES Y EXHIBICIÓN' : 'ENGINES & EXHIBITION'}</p>
            <h2 id="observable-work">{c.work}</h2>
            <nav className={s.indexJump} aria-label={locale === 'es' ? 'Saltar a motor' : 'Jump to engine'}>
              {featuredCases.map(item => <a key={item.id} href={`#${item.id}`}><b>{item.number}</b>{item.title}</a>)}
            </nav>
          </Reveal>

          <HomeExperimentShelf locale={locale} />
          <EngineAtlas locale={locale} />

          <article className={s.feature} id="documentary-engine">
            <Exhibit id="documentary" />
            <Reveal className={s.bodyCopy}>
              <p className={s.sectionTag}><b>{documentary.number}</b>{documentary.title}</p>
              <h3>{documentary.thesis[locale]}</h3>
              <p className={s.body}>{documentary.summary[locale]}</p>
              <dl className={s.specStrip}>
                {documentary.facts.map(([label,value]) => <div key={value}><dt>{label[locale]}</dt><dd>{value}</dd></div>)}
              </dl>
              <div className={s.featureActions}>
                <Link className={s.link} href="/projects/documentary-engine" data-art-flight="documentary">{c.open} ↗</Link>
                <Link className={`${s.link} ${s.linkSecondary}`} href="/projects/documentary-engine#product-demo">{c.watchFilm} ↓</Link>
              </div>
            </Reveal>
          </article>

          <article className={s.feature} id="wiel">
            <Exhibit id="wiel" />
            <Reveal className={s.bodyCopy} delay={60}>
              <p className={s.sectionTag}><b>{wiel.number}</b>{wiel.title}</p>
              <h3>{wiel.thesis[locale]}</h3>
              <p className={s.body}>{wiel.summary[locale]}</p>
              <dl className={s.specStrip}>
                {wiel.facts.map(([label,value]) => <div key={value}><dt>{label[locale]}</dt><dd>{value}</dd></div>)}
              </dl>
              <div className={s.featureActions}>
                <Link className={s.link} href="/projects/wiel" data-art-flight="wiel">{c.open} ↗</Link>
                <a className={`${s.link} ${s.linkSecondary}`} href={wielLinks.demo} target="_blank" rel="noopener noreferrer">{c.liveDemo} ↗</a>
              </div>
            </Reveal>
            <WielHomeShowcase locale={locale} />
          </article>

          <article className={s.feature} id="matter-engine">
            <MatterShowcase locale={locale} />
            <Reveal className={s.bodyCopy} delay={90}>
              <p className={s.sectionTag}><b>{matter.number}</b>{matter.title}</p>
              <h3>{matter.thesis[locale]}</h3>
              <p className={s.body}>{matter.summary[locale]}</p>
              <dl className={s.specStrip}>
                {matter.facts.map(([label,value]) => <div key={value}><dt>{label[locale]}</dt><dd>{value}</dd></div>)}
              </dl>
              <div className={s.featureActions}>
                <Link className={s.link} href={MATTER_EXPLORE} prefetch={false}>{locale==='es'?'Explorar por temas':'Explore by topic'} ↗</Link>
                <Link className={`${s.link} ${s.linkSecondary}`} href={matter.route} prefetch={false}>{c.open} ↗</Link>
                <a className={`${s.link} ${s.linkSecondary}`} href={matterLaboratoryUrl} target="_blank" rel="noopener noreferrer">{locale==='es'?'Laboratorio en vivo':'Live laboratory'} ↗</a>
              </div>
            </Reveal>
          </article>

          <article className={s.feature} id="spatial-asset-engine">
            <Exhibit id="spatial" poster="/observable/spatial/material.webp" />
            <Reveal className={s.bodyCopy} delay={90}>
              <p className={s.sectionTag}><b>{spatial.number}</b>{spatial.title}</p>
              <h3>{spatial.thesis[locale]}</h3>
              <p className={s.body}>{spatial.summary[locale]}</p>
              <dl className={s.specStrip}>{spatial.facts.map(([label,value]) => <div key={value}><dt>{label[locale]}</dt><dd>{value}</dd></div>)}</dl>
              <div className={s.featureActions}><Link href={spatial.route} data-art-flight="spatial" className={s.link}>{c.open} ↗</Link></div>
            </Reveal>
          </article>

          <div className={`${s.featureActions} ${s.archiveLead}`}><Link className={s.link} href="/projects">{c.end} ↗</Link><Link className={`${s.link} ${s.linkSecondary}`} href="/projects#experiment-index">{locale==='es'?'Explorar experimentos':'Explore experiments'} ↗</Link></div>
        </section>

        <div className={s.frame}>
          <LiveLabBench locale={locale} />
        </div>

        <section className={`${s.frame} ${s.gallery}`} aria-labelledby="observable-career">
          <Reveal>
            <p className={s.sectionTag}>II / Globant</p>
            <h2 id="observable-career">{c.career}</h2>
          </Reveal>
          <div className={s.minor}>
            {work.slice(0, 3).map((w, i) => {
              const entry = getCareerEntry(w.brandId);
              if (!entry) return null;
              return <article key={entry.id}>
                <Exhibit id={entry.id} />
                <Reveal delay={i * 70}>
                  <p className={s.sectionTag}>{entry.client} / {entry.period[locale]}</p>
                  <h3>{entry.theme[locale]}</h3>
                  <p className={s.body}>{entry.contribution[locale]}</p>
                  <Link className={`${s.link} ${s.minorLink}`} href={`/projects#client-${entry.id}`}>{c.clientLink} ↗</Link>
                </Reveal>
              </article>;
            })}
          </div>
        </section>

        <section className={`${s.frame} ${s.gallery}`} aria-labelledby="observable-labs">
          <Reveal>
            <p className={s.sectionTag}>III / Lab</p>
            <h2 id="observable-labs">{c.lab}</h2>
          </Reveal>
          <div className={s.minor}>
            {labItems.map((item, i) => (
              <article key={item.id}>
                <Exhibit id={item.id} />
                <Reveal delay={i * 70}>
                  <Link className={s.link} href={item.href}>{item.label} ↗</Link>
                  <p className={s.labSub}>{item.sub}</p>
                </Reveal>
              </article>
            ))}
          </div>
        </section>
      </main>
      <div className={s.frame}><PortfolioFooter locale={locale} /></div>
    </div>
  );
}
