import { portfolioShareMetadata } from '@/features/observable/shareMetadata';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { PortfolioNav, PortfolioFooter } from './components/PortfolioNav';
import { Exhibit } from '@/features/observable/Exhibit';
import s from '@/features/observable/Observable.module.css';

type Work = { title: string; client: string; description: string; technologies: string[] };
const objects = ['bbva','johnson','hipotecario'] as const;
const copy = {
 es: { role:'Ingeniería frontend, percepción humana y sistemas complejos.', explore:'Recorrer proyectos', me:'Conocer mi perfil', work:'Sistemas que se pueden explorar.', career:'Sistemas que la gente usa.', science:'De una pregunta a una película.', scienceBody:'Documentary Engine ensambla y verifica cortos de ciencia en local. Mirá un documental de diez minutos sobre percepción, con experimentos visuales, renders y locución en inglés.', wiel:'Una idea antes de una orden.', wielBody:'Una terminal que interpreta texto o voz y permite ensayar decisiones con reglas verificables y dinero virtual.', open:'Explorar el caso', lab:'Mundos independientes', end:'Ver el archivo completo', archive:'Leer el cuaderno', portrait:'Pieza abstracta de percepción · No es un retrato' },
 en: { role:'Frontend engineering, human perception and complex systems.', explore:'Explore the work', me:'Meet Lucas', work:'Systems you can explore.', career:'Systems people rely on.', science:'From a question to a film.', scienceBody:'Documentary Engine assembles and validates science films locally. Watch a ten-minute film about perception, with visual experiments, renders and English narration.', wiel:'An idea before an order.', wielBody:'A terminal that interprets voice or text and rehearses decisions with verifiable rules and virtual money.', open:'Explore the case', lab:'Independent worlds', end:'See the complete archive', archive:'Read the field notes', portrait:'Abstract perception instrument · Not a portrait' },
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
 return portfolioShareMetadata('home', (await params).locale);
}

export default async function Home({ params }: { params: Promise<{locale:string}> }) {
 const locale = (await params).locale === 'es' ? 'es' : 'en';
 setRequestLocale(locale);
 const t = await getTranslations({ locale });
 const work=t.raw('projects.list') as Work[];
 const c=copy[locale];
 return <div className={s.territory}>
  <div className={s.frame}><PortfolioNav locale={locale} current="/" /></div>
  <main id="portfolio-main" tabIndex={-1}>
    <header className={s.hero}>
      <Exhibit id="identity" hero priority />
      <div className={s.frame}><div className={s.heroCopy}>
        <p className={s.codex}>THE OBSERVABLE / BUENOS AIRES</p>
        <h1>Lucas<br />Díaz Cano<span>.</span></h1>
        <p className={s.role}>{c.role}</p>
        <div className={s.routeList}><a href="#projects" className={s.link}>{c.explore} ↓</a><Link href="/profile" data-art-flight="identity" className={s.link}>{c.me} ↗</Link></div>
      </div></div>
      <p className={s.coordinate}>{c.portrait}</p>
    </header>
    <section id="projects" aria-labelledby="observable-work" className={`${s.frame} ${s.gallery}`}>
      <p className={s.sectionTag}>I / {locale==='es'?'EXHIBICIÓN':'EXHIBITION'}</p><h2 id="observable-work">{c.work}</h2>
      <article className={s.feature} id="documentary-engine">
        <Exhibit id="documentary" />
        <div className={s.bodyCopy}><p className={s.sectionTag}><b>01</b>Documentary Engine</p><h3>{c.science}</h3><p className={s.body}>{c.scienceBody}</p><Link className={s.link} href="/projects/documentary-engine" data-art-flight="documentary">{c.open} ↗</Link></div>
      </article>
      <article className={s.feature} id="wiel">
        <Exhibit id="wiel" />
        <div className={s.bodyCopy}><p className={s.sectionTag}><b>02</b>Wiel / Dragonfly</p><h3>{c.wiel}</h3><p className={s.body}>{c.wielBody}</p><Link className={s.link} href="/projects/wiel" data-art-flight="wiel">{c.open} ↗</Link></div>
      </article>
      <Link className={s.link} href="/projects">{c.end} ↗</Link>
    </section>
    <section className={`${s.frame} ${s.gallery}`} aria-labelledby="observable-career">
      <p className={s.sectionTag}>II / Globant</p><h2 id="observable-career">{c.career}</h2>
      <div className={s.minor}>{work.slice(0,3).map((w,i)=><article key={w.client}>
        <Exhibit id={objects[i]} /><p className={s.sectionTag}>{w.client}</p><h3>{w.title}</h3><p className={s.body}>{w.description}</p>
      </article>)}</div>
    </section>
    <section className={`${s.frame} ${s.gallery}`} aria-labelledby="observable-labs">
      <p className={s.sectionTag}>III / Lab</p><h2 id="observable-labs">{c.lab}</h2>
      <div className={s.minor}>{(['city','pipboy','archive'] as const).map((id,i)=><article key={id}>
        <Exhibit id={id}/><Link className={s.link} href={i===0?'/city':i===1?'/pipboy':'/blog'}>{i===0?'CITY':i===1?'PIP-BOY':c.archive} ↗</Link>
      </article>)}</div>
    </section>
  </main>
  <div className={s.frame}><PortfolioFooter locale={locale}/></div>
 </div>;
}
