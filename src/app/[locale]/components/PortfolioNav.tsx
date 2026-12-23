import { Link } from '@/i18n/routing';
import GraphicsControl from '@/features/observable/GraphicsControl';
import { ScrollProgressHairline } from './ObservatoryMotion';
import styles from './StationChrome.module.css';

type Locale = 'en' | 'es';

const sections = [
  { href: '/projects', id: '01', es: 'Proyectos', en: 'Work' },
  { href: '/profile', id: '02', es: 'Perfil', en: 'Profile' },
  { href: '/blog', id: '03', es: 'Notas', en: 'Notes' },
] as const;

function Mark() {
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" className={styles.symbol}>
      <path d="M9 3h22l6 6v22l-6 6H9l-6-6V9l6-6Z" fill="#102236" stroke="#486682" />
      <path d="M9 16V9h7m8 22h7v-7M14 13v14h11" stroke="#9fe0ff" strokeWidth="1.5" />
      <path d="M20 13h5l3 3v6l-3 2h-5V13Z" fill="#edf6ff" fillOpacity=".76" />
    </svg>
  );
}

export function PortfolioNav({ locale, current }: { locale: Locale; current: string }) {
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
        <Link className={styles.language} href={current} locale={alternate} hrefLang={alternate} lang={alternate}>
          <span aria-hidden="true">{alternate.toUpperCase()}</span>{en ? 'Español' : 'English'}
        </Link>
      </div>
      <nav className={styles.nav} aria-label={en ? 'Main navigation' : 'Navegación principal'}>
        {sections.map(({ href, id, ...label }) => (
          <Link key={href} href={href} aria-current={current === href ? 'page' : undefined}
            data-section={current === href || current.startsWith(href + '/') || undefined}>
            <small aria-hidden="true">{id}</small>{label[locale]}
          </Link>
        ))}
        <div className={styles.side}>
          <Link prefetch={false} href="/city">CITY<span aria-hidden="true">↗</span></Link>
          <Link prefetch={false} href="/pipboy">PIP-BOY<span aria-hidden="true">↗</span></Link>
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
