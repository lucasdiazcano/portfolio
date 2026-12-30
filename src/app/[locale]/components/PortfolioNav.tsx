import { Link } from '@/i18n/routing';
import Image from 'next/image';
import GraphicsControl from '@/features/observable/GraphicsControl';
import MobileWorldNav from './MobileWorldNav';
import { ScrollProgressHairline } from './ObservatoryMotion';
import type { ReactNode } from 'react';
import styles from './StationChrome.module.css';

type Locale = 'en' | 'es';

const sections = [
  { href: '/projects', id: '01', es: 'Proyectos', en: 'Work' },
  { href: '/profile', id: '02', es: 'Perfil', en: 'Profile' },
  { href: '/blog', id: '03', es: 'Notas', en: 'Notes' },
] as const;

function Mark() {
  return <Image src="/observable/mini-kukino-brand.webp" alt="" aria-hidden="true"
    width={36} height={48} className={styles.symbol} unoptimized priority />;
}

export function PortfolioNav({ locale, current, languageSwitch }: { locale: Locale; current: string; languageSwitch?: ReactNode }) {
  const en = locale === 'en';
  const alternate = en ? 'es' : 'en';
  return (
    <header className={styles.chrome}>
      <a className={styles.skip} href="#portfolio-main">{en ? 'Skip to content' : 'Ir al contenido'}</a>
      <div className={styles.identification}>
        <Link href="/" className={styles.brand} aria-current={current === '/' ? 'page' : undefined}>
          <Mark />
          <span><strong>Lucas Díaz Cano</strong><small>{en ? 'Systems Observatory' : 'Observatorio de sistemas'}</small></span>
        </Link>
        {languageSwitch ?? (
          <Link className={styles.language} href={current} locale={alternate} hrefLang={alternate} lang={alternate}>
            <span aria-hidden="true">{alternate.toUpperCase()}</span>{en ? 'Español' : 'English'}
          </Link>
        )}
      </div>
      <nav className={styles.nav} aria-label={en ? 'Main navigation' : 'Navegación principal'}>
        {sections.map(({ href, id, ...label }) => (
          <Link key={href} href={href} aria-current={current === href ? 'page' : undefined}
            data-section={current === href || current.startsWith(href + '/') || undefined}>
            <small aria-hidden="true">{id}</small>{label[locale]}
          </Link>
        ))}
        <div className={styles.side}>
          <a className={styles.desktopWorld} href={`/${locale}/projects#experiment-index`}>{en ? 'Experiments' : 'Experimentos'}<span aria-hidden="true">↗</span></a>
          <Link className={styles.desktopWorld} prefetch={false} href="/city">CITY<span aria-hidden="true">↗</span></Link>
          <Link className={styles.desktopWorld} prefetch={false} href="/pipboy">PIP-BOY<span aria-hidden="true">↗</span></Link>
          <MobileWorldNav locale={locale} />
          <GraphicsControl locale={locale} compact />
        </div>
      </nav>
      <ScrollProgressHairline />
    </header>
  );
}

export function PortfolioFooter({ locale }: { locale: Locale }) {
  const en = locale === 'en';
  return (
    <footer className={styles.footer}>
      <div>
        <p className={styles.footerLabel}><span aria-hidden="true" />{en ? 'End of folio' : 'Fin del folio'}</p>
        <p className={styles.footerName}>Lucas Díaz Cano</p>
        <p className={styles.footerCity}>Buenos Aires, Argentina</p>
      </div>
      <nav aria-label={en ? 'More links' : 'Más enlaces'}>
        <Link href="/projects">{en ? 'Work' : 'Proyectos'}</Link>
        <Link href="/profile">{en ? 'Profile & contact' : 'Perfil y contacto'}</Link>
        <a href="https://github.com/lucasdiazcano">GitHub <span aria-hidden="true">↗</span></a>
        <GraphicsControl locale={locale} />
      </nav>
    </footer>
  );
}
