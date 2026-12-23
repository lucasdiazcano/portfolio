import { portfolioShareMetadata } from '@/features/observable/shareMetadata';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { PortfolioNav, PortfolioFooter } from './components/PortfolioNav';
import { Reveal } from './components/ObservatoryMotion';
import { wielLinks } from './components/WielFeature';
import { Exhibit } from '@/features/observable/Exhibit';
import s from '@/features/observable/Observable.module.css';

type Work = { title: string; client: string; description: string; technologies: string[] };
const objects = ['bbva', 'johnson', 'hipotecario'] as const;

const copy = {
  es: {
    role: 'Ingeniería frontend senior, percepción humana y sistemas ejecutables.',
    explore: 'Recorrer motores',
    me: 'Perfil e historia',
    work: 'Sistemas que se pueden inspeccionar.',
    career: 'Sistemas en producción.',
    science: 'De una pregunta a una película verificada.',
    scienceBody: 'Documentary Engine ensambla y valida documentales de ciencia en local a partir de manifiestos versionables. Incluye un corto completo de diez minutos sobre percepción con renders Blender, experimentos visuales y locución en inglés.',
    watchFilm: 'Ver documental',
    wiel: 'Una intención antes de una orden.',
    wielBody: 'Terminal de simulación financiera construida en HackaIOL 2026. Convierte voz o texto en una intención revisable y evalúa estrategias con reglas deterministas y dinero virtual.',
    liveDemo: 'Demo en vivo',
    matter: 'El motor atmosférico detrás de esta página.',
    matterBody: 'Prisma es el runtime WebGL/GLSL que impulsa el campo espacial detrás de este observatorio: ruido curl 3D, óptica refractiva y presupuesto adaptativo de cuadros por dispositivo.',
    matterArchitecture: 'Ver arquitectura',
    matterPlate: 'FIG 03 · CAMPO VOLUMÉTRICO CURL / ÓPTICA',
    open: 'Explorar el caso',
    clientLink: 'Ver en archivo',
    lab: 'Mundos independientes',
    labSubs: [
      'Entorno urbano 3D navegable en el navegador.',
      'Interfaz terminal retro-interactiva.',
      'Ensayos técnicos, registros y apuntes de campo.',
    ],
    end: 'Abrir el archivo completo (01–04)',
    archive: 'Notas',
    portrait: 'Instrumento abstracto de percepción · No es un retrato',
    modeLabel: 'Modo',
    scaleLabel: 'Escala',
    flowLabel: 'Flujo',
    eventLabel: 'Origen',
    stackLabel: 'Stack',
  },
  en: {
    role: 'Senior frontend engineering, human perception and executable systems.',
    explore: 'Explore the engines',
    me: 'Profile & history',
    work: 'Systems you can inspect.',
    career: 'Systems in production.',
    science: 'From a question to a verified film.',
    scienceBody: 'Documentary Engine assembles and validates science films locally from versionable edit manifests. Includes a ten-minute documentary on perception combining Blender renders, visual experiments and English narration.',
    watchFilm: 'Watch film',
    wiel: 'An intent before an order.',
    wielBody: 'Paper-trading terminal built during HackaIOL 2026. Turns voice or text into an inspectable intent and evaluates strategies using deterministic rules and virtual money.',
    liveDemo: 'Live demo',
    matter: 'The atmospheric engine behind this page.',
    matterBody: 'Prisma is the WebGL/GLSL runtime driving the live field behind this observatory: 3D curl noise, refractive liquid optics and adaptive frame budgeting per device.',
    matterArchitecture: 'Inspect pipeline',
    matterPlate: 'FIG 03 · VOLUMETRIC CURL FIELD / OPTICS',
    open: 'Explore the case',
    clientLink: 'Open in archive',
    lab: 'Independent worlds',
    labSubs: [
      'Navigable 3D urban sandbox in the browser.',
      'Interactive retro terminal interface.',
      'Technical essays, logs and field notes.',
    ],
    end: 'Open the complete archive (01–04)',
    archive: 'Notes',
    portrait: 'Abstract perception instrument · Not a portrait',
    modeLabel: 'Mode',
    scaleLabel: 'Scale',
    flowLabel: 'Pipeline',
    eventLabel: 'Origin',
    stackLabel: 'Stack',
  },
};

function MatterSchematicPlate({ caption }: { caption: string }) {
  return (
    <div className={s.schematicPlate} aria-hidden="true">
      <svg viewBox="0 0 480 340" fill="none" focusable="false">
        <defs>
          <pattern id="obs-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M32 0H0V32" stroke="rgba(241,247,254,0.06)" strokeWidth="1" />
          </pattern>
          <linearGradient id="obs-ray" x1="64" y1="170" x2="416" y2="170" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#87dbff" stopOpacity="0.25" />
            <stop offset="0.5" stopColor="#87dbff" stopOpacity="0.92" />
            <stop offset="1" stopColor="#e8c48b" stopOpacity="0.88" />
          </linearGradient>
        </defs>
        <rect width="480" height="340" fill="url(#obs-grid)" />
        <line x1="28" y1="170" x2="452" y2="170" stroke="rgba(241,247,254,0.16)" strokeDasharray="4 6" />
        <line x1="240" y1="28" x2="240" y2="312" stroke="rgba(241,247,254,0.14)" strokeDasharray="4 6" />
        <circle cx="240" cy="170" r="112" stroke="rgba(135,219,255,0.22)" strokeWidth="1" />
        <circle cx="240" cy="170" r="76" stroke="rgba(232,196,139,0.28)" strokeWidth="1" strokeDasharray="6 6" />
        <path
          d="M52 212 C112 108, 178 232, 240 170 C302 108, 368 232, 428 128"
          stroke="url(#obs-ray)"
          strokeWidth="1.8"
        />
        <path
          d="M52 134 C122 192, 182 112, 240 170 C298 228, 358 148, 428 206"
          stroke="rgba(135,219,255,0.42)"
          strokeWidth="1.2"
        />
        <polygon points="240,118 292,170 240,222 188,170" stroke="#e8c48b" strokeWidth="1.4" fill="rgba(135,219,255,0.05)" />
        <circle cx="240" cy="170" r="5" fill="#e8c48b" />
        <text x="42" y="48" fill="rgba(190,213,230,0.78)" fontSize="10" fontFamily="ui-monospace, monospace" letterSpacing="1.6">01 CURL FIELD</text>
        <text x="192" y="48" fill="rgba(232,196,139,0.88)" fontSize="10" fontFamily="ui-monospace, monospace" letterSpacing="1.6">02 OPTICS</text>
        <text x="350" y="48" fill="rgba(190,213,230,0.78)" fontSize="10" fontFamily="ui-monospace, monospace" letterSpacing="1.6">03 BUDGET</text>
        <circle cx="80" cy="170" r="2.5" fill="#87dbff" />
        <circle cx="400" cy="170" r="2.5" fill="#e8c48b" />
      </svg>
      <p className={s.schematicTag}>{caption}</p>
    </div>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return portfolioShareMetadata('home', (await params).locale);
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale === 'es' ? 'es' : 'en';
  setRequestLocale(locale);
  const t = await getTranslations({ locale });
  const work = t.raw('projects.list') as Work[];
  const c = copy[locale];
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
              </div>
            </div>
          </div>
          <p className={s.coordinate}>{c.portrait}</p>
        </header>

        <section id="projects" aria-labelledby="observable-work" className={`${s.frame} ${s.gallery}`}>
          <Reveal>
            <p className={s.sectionTag}>I / {locale === 'es' ? 'MOTORES Y EXHIBICIÓN' : 'ENGINES & EXHIBITION'}</p>
            <h2 id="observable-work">{c.work}</h2>
            <nav className={s.indexJump} aria-label={locale === 'es' ? 'Saltar a motor' : 'Jump to engine'}>
              <a href="#documentary-engine"><b>01</b>Documentary Engine</a>
              <a href="#wiel"><b>02</b>Wiel</a>
              <a href="#matter-engine"><b>03</b>Matter Engine</a>
            </nav>
          </Reveal>

          <article className={s.feature} id="documentary-engine">
            <Exhibit id="documentary" />
            <Reveal className={s.bodyCopy}>
              <p className={s.sectionTag}><b>01</b>Documentary Engine</p>
              <h3>{c.science}</h3>
              <p className={s.body}>{c.scienceBody}</p>
              <dl className={s.specStrip}>
                <div><dt>{c.modeLabel}</dt><dd>LOCAL-FIRST</dd></div>
                <div><dt>{c.scaleLabel}</dt><dd>50 SCENES / 10 MIN</dd></div>
                <div><dt>{c.flowLabel}</dt><dd>MANIFEST → VERIFY → EXPORT</dd></div>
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
              <p className={s.sectionTag}><b>02</b>Wiel · Dragonfly</p>
              <h3>{c.wiel}</h3>
              <p className={s.body}>{c.wielBody}</p>
              <dl className={s.specStrip}>
                <div><dt>{c.eventLabel}</dt><dd>HACKAIOL 2026</dd></div>
                <div><dt>{c.stackLabel}</dt><dd>NEXT.JS / FASTAPI / MCP</dd></div>
                <div><dt>{c.flowLabel}</dt><dd>VOICE → INTENT → RULES</dd></div>
              </dl>
              <div className={s.featureActions}>
                <Link className={s.link} href="/projects/wiel" data-art-flight="wiel">{c.open} ↗</Link>
                <a className={`${s.link} ${s.linkSecondary}`} href={wielLinks.demo} target="_blank" rel="noopener noreferrer">{c.liveDemo} ↗</a>
              </div>
            </Reveal>
          </article>

          <article className={s.feature} id="matter-engine">
            <MatterSchematicPlate caption={c.matterPlate} />
            <Reveal className={s.bodyCopy} delay={90}>
              <p className={s.sectionTag}><b>03</b>Matter Engine · Prisma</p>
              <h3>{c.matter}</h3>
              <p className={s.body}>{c.matterBody}</p>
              <dl className={s.specStrip}>
                <div><dt>Runtime</dt><dd>WEBGL / GLSL</dd></div>
                <div><dt>Core</dt><dd>3D CURL + OPTICS</dd></div>
                <div><dt>Quality</dt><dd>ADAPTIVE BUDGET</dd></div>
              </dl>
              <div className={s.featureActions}>
                <Link className={s.link} href="/projects#matter-engine">{c.matterArchitecture} ↗</Link>
              </div>
            </Reveal>
          </article>

          <Link className={`${s.link} ${s.archiveLead}`} href="/projects">{c.end} ↗</Link>
        </section>

        <section className={`${s.frame} ${s.gallery}`} aria-labelledby="observable-career">
          <Reveal>
            <p className={s.sectionTag}>II / Globant</p>
            <h2 id="observable-career">{c.career}</h2>
          </Reveal>
          <div className={s.minor}>
            {work.slice(0, 3).map((w, i) => (
              <article key={w.client}>
                <Exhibit id={objects[i]} />
                <Reveal delay={i * 70}>
                  <p className={s.sectionTag}>{w.client}</p>
                  <h3>{w.title}</h3>
                  <p className={s.body}>{w.description}</p>
                  <Link className={`${s.link} ${s.minorLink}`} href={`/projects#client-${objects[i]}`}>{c.clientLink} ↗</Link>
                </Reveal>
              </article>
            ))}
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
