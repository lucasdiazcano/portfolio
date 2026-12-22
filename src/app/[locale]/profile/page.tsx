'use client';

import Image from 'next/image';
import { Exhibit } from '@/features/observable/Exhibit';
import CareerTimeline from '@/features/observable/CareerTimeline';
import Explore from '@/features/observable/Explore';
import display from '@/features/observable/Observable.module.css';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { PortfolioNav, PortfolioFooter } from '../components/PortfolioNav';
import editorial from '../components/Editorial.module.css';
import s from '../components/FieldNotes.module.css';

export default function Profile() {
  const t = useTranslations();
  const locale = useLocale() === 'es' ? 'es' : 'en';
  const es = locale === 'es';
  return (
    <div className={`${editorial.shell} ${s.shell}`}>
      <div className={editorial.wrap}>
        <PortfolioNav locale={locale} current="/profile" />
        <main id="portfolio-main" tabIndex={-1} className={s.content}>
          <header className={s.profileHero}>
            <div>
              <p className={s.kicker}>01 / {es ? 'Sobre mí' : 'About'}</p>
              <h1 className={s.title}>Lucas<br />Díaz Cano<span>.</span></h1>
              <p className={s.lead}>{t('profile.subtitle')}</p>
              <div className={s.actions}>
                <Link className={s.primary} href="/projects">{es ? 'Ver proyectos' : 'Explore projects'} <span aria-hidden>↗</span></Link>
                <a className={s.secondary} href="mailto:lucasdiazcanoup@gmail.com">{es ? 'Escribime' : 'Email me'}</a>
              </div>
            </div>
            <figure>
              <Exhibit id="identity" view="profile" priority />
              <figcaption className={display.codex}>{es ? 'Instrumento de percepción · estudio abstracto, no retrato' : 'Perception instrument · abstract study, not a portrait'}</figcaption>
            </figure>
          </header>
          <section className={s.split} aria-labelledby="bio-heading">
            <header><p className={s.kicker}>02 / {es ? 'Perspectiva' : 'Perspective'}</p><h2 id="bio-heading">{es ? 'Qué hago' : 'What I do'}</h2></header>
            <div>
              <p className={s.body}>{t('profile.about.description')}</p>
              <p className={s.body}>{es ? 'Me interesa cómo se cruzan la ingeniería y la percepción. En mis proyectos personales pruebo formas de explicar sistemas complejos con interfaces, simulaciones y video.' : 'I’m interested in where engineering meets perception. In personal projects, I use interfaces, simulations and video to explore ways to explain complex systems.'}</p>
            </div>
          </section>
          <div className={display.profileInstrument}>
            <figure className={s.photo}>
              <div className={s.photoFrame}><Image src="/profile.png" alt={t('hero.altImage')} fill sizes="(max-width: 700px) 90vw, 400px" /></div>
              <figcaption>{es ? 'Retrato fotográfico' : 'Photographic portrait'}</figcaption>
            </figure>
            <div className={display.profileCopy}><p className={display.sectionTag}>02 / {es ? 'DE LA PERCEPCIÓN A LA INTERFAZ' : 'FROM PERCEPTION TO INTERFACE'}</p><p className={display.body}>{es ? 'Cómo orientamos la atención cambia cómo entendemos un sistema. Uso esa pregunta para diseñar interfaces y hacer visible lo que normalmente queda detrás de pantalla.' : 'How we direct attention changes how we understand a system. I use that question to design interfaces and make the processes behind the screen visible.'}</p></div>
          </div>
          <Explore id="identity" caption={es ? 'PERCEPCIÓN / INTERFACES' : 'PERCEPTION / INTERFACES'}
            steps={es ? [
              ['Percibir', 'Una interfaz decide qué destaca y qué queda en segundo plano.'],
              ['Entender', 'Agrupar señales y mostrar relaciones ayuda a explicar qué está pasando.'],
              ['Actuar', 'Un sistema usable hace visibles las consecuencias antes de la acción.'],
            ] : [
              ['Perceive', 'An interface decides what stands out and what stays in the background.'],
              ['Understand', 'Grouping signals and showing relationships helps explain what is happening.'],
              ['Act', 'A usable system makes the consequences visible before the action.'],
            ]}/>
          <section className={s.split} aria-labelledby="career-heading">
            <header><p className={s.kicker}>03 / {es ? 'Trayectoria' : 'Background'}</p><h2 id="career-heading">{es ? 'Trabajo y formación' : 'Work and education'}</h2></header>
            <ol className={s.timeline}>
              <li><p className={s.kicker}>{t('profile.employment.period')}</p><h3>{t('profile.employment.position')} · {t('profile.employment.company')}</h3><p>{es ? 'Desarrollo de productos digitales en equipos que trabajan para BBVA, Johnson & Johnson y Banco Hipotecario.' : 'Digital product development on teams working with BBVA, Johnson & Johnson and Banco Hipotecario.'}</p></li>
              <li><p className={s.kicker}>{t('education.period')}</p><h3>{t('education.title')} · {t('education.institution')}</h3><p>{t('education.focus')}</p></li>
            </ol>
          </section>
          <CareerTimeline locale={locale} />
          <section className={s.split} aria-labelledby="toolkit-heading">
            <header><p className={s.kicker}>04 / {es ? 'Herramientas' : 'Toolkit'}</p><h2 id="toolkit-heading">{t('profile.skills.title')}</h2></header>
            <ol className={display.skillMap}>
              {(es ? [
                ['Frontend e interfaces','React, TypeScript, JavaScript, CSS/Sass','/projects#client-bbva'],
                ['Arquitectura de sistemas','Microfrontends, integración de interfaces y servicios','/projects#client-hipotecario'],
                ['Visualización de datos','Recharts, composición de datos y estados','/projects#client-johnson'],
                ['Testing y calidad','Jest, Cypress, verificación de interfaces','/projects#client-johnson'],
                ['Inteligencia artificial','Orquestación y pruebas reproducibles','/projects/documentary-engine'],
                ['Investigación y experimentación','Percepción, simulación y producción audiovisual','/projects/documentary-engine'],
              ] : [
                ['Frontend and interfaces','React, TypeScript, JavaScript, CSS/Sass','/projects#client-bbva'],
                ['Systems architecture','Microfrontends and interface-to-service integration','/projects#client-hipotecario'],
                ['Data visualization','Recharts, composing data and UI states','/projects#client-johnson'],
                ['Testing and quality','Jest, Cypress, interface verification','/projects#client-johnson'],
                ['Artificial intelligence','Orchestration and reproducible testing','/projects/documentary-engine'],
                ['Research and experimentation','Perception, simulation and audiovisual production','/projects/documentary-engine'],
              ]).map(([label,detail,route])=><li key={label}><h3>{label}</h3><p>{detail}</p><Link className={display.link} href={route}>{es?'En contexto':'In context'} ↗</Link></li>)}
            </ol>
          </section>
          <section className={s.contact}>
            <div><p className={s.kicker}>05 / {t('profile.contact.title')}</p><h2>{es ? 'Hablemos.' : 'Let’s talk.'}</h2></div>
            <div><a href="mailto:lucasdiazcanoup@gmail.com">lucasdiazcanoup@gmail.com</a><a href="tel:+5493874474789">+54 9 387 447 4789</a><a href="https://ar.linkedin.com/in/lucasdiazcano/es" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a></div>
          </section>
        </main>
        <PortfolioFooter locale={locale} />
      </div>
    </div>
  );
}
