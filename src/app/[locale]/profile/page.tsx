'use client';

import Image from 'next/image';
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
        <main id="portfolio-main" className={s.content}>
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
            <figure className={s.photo}>
              <div className={s.photoFrame}><Image src="/profile.png" alt={t('hero.altImage')} fill sizes="(max-width: 700px) 90vw, 440px" priority /></div>
              <figcaption><span>{es ? 'Retrato / 01' : 'Portrait / 01'}</span><span>Buenos Aires, Argentina</span></figcaption>
            </figure>
          </header>
          <section className={s.split} aria-labelledby="bio-heading">
            <header><p className={s.kicker}>02 / {es ? 'Perspectiva' : 'Perspective'}</p><h2 id="bio-heading">{es ? 'Qué hago' : 'What I do'}</h2></header>
            <div>
              <p className={s.body}>{t('profile.about.description')}</p>
              <p className={s.body}>{es ? 'Me interesa cómo se cruzan la ingeniería y la percepción. En mis proyectos personales pruebo formas de explicar sistemas complejos con interfaces, simulaciones y video.' : 'I’m interested in where engineering meets perception. In personal projects, I use interfaces, simulations and video to explore ways to explain complex systems.'}</p>
            </div>
          </section>
          <section className={s.split} aria-labelledby="career-heading">
            <header><p className={s.kicker}>03 / {es ? 'Trayectoria' : 'Background'}</p><h2 id="career-heading">{es ? 'Trabajo y formación' : 'Work and education'}</h2></header>
            <ol className={s.timeline}>
              <li><p className={s.kicker}>{t('profile.employment.period')}</p><h3>{t('profile.employment.position')} · {t('profile.employment.company')}</h3><p>{es ? 'Desarrollo de productos digitales en equipos que trabajan para BBVA, Johnson & Johnson y Banco Hipotecario.' : 'Digital product development on teams working with BBVA, Johnson & Johnson and Banco Hipotecario.'}</p></li>
              <li><p className={s.kicker}>{t('education.period')}</p><h3>{t('education.title')} · {t('education.institution')}</h3><p>{t('education.focus')}</p></li>
            </ol>
          </section>
          <section className={s.split} aria-labelledby="toolkit-heading">
            <header><p className={s.kicker}>04 / {es ? 'Herramientas' : 'Toolkit'}</p><h2 id="toolkit-heading">{t('profile.skills.title')}</h2></header>
            <div className={s.skillGrid}>
              <div><h3>{t('profile.skills.core')}</h3><ul>{['React', 'TypeScript', 'JavaScript', 'Node.js', 'CSS/Sass', 'Redux'].map((skill) => <li key={skill}>{skill}</li>)}</ul></div>
              <div><h3>{t('profile.skills.soft')}</h3><ul>{(es ? ['Agile/Scrum', 'Escritura técnica', 'I+D'] : ['Agile/Scrum', 'Technical writing', 'R&D']).map((skill) => <li key={skill}>{skill}</li>)}</ul></div>
            </div>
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
