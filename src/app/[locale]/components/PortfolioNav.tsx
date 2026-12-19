import { Link } from '@/i18n/routing';
import styles from './Editorial.module.css';

type Destination = '/' | '/projects' | '/projects/wiel' | '/projects/documentary-engine' | '/profile';

export function PortfolioNav({ locale, current }: { locale: 'en' | 'es'; current: Destination }) {
  const en = locale === 'en';
  return (
    <header className={styles.nav}>
      <Link href="/" className={styles.brand} aria-current={current === '/' ? 'page' : undefined}>Lucas Díaz Cano</Link>
      <nav className={styles.links} aria-label={en ? 'Main navigation' : 'Navegación principal'}>
        <Link href="/projects" aria-current={current === '/projects' ? 'page' : undefined}>{en ? 'Work' : 'Proyectos'}</Link>
        <Link href="/profile" aria-current={current === '/profile' ? 'page' : undefined}>{en ? 'About' : 'Sobre mí'}</Link>
        <Link href="/blog">{en ? 'Writing' : 'Blog'}</Link>
        <Link href="/city">CITY</Link>
        <Link href="/pipboy">PIP-BOY</Link>
        <Link href={current} locale={en ? 'es' : 'en'} hrefLang={en ? 'es' : 'en'}>{en ? 'Español' : 'English'}</Link>
      </nav>
    </header>
  );
}
