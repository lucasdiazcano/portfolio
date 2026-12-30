'use client';

import { useEffect, useRef } from 'react';
import { Link } from '@/i18n/routing';
import styles from './StationChrome.module.css';

export default function MobileWorldNav({ locale }: { locale: 'es' | 'en' }) {
  const details = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function outside(event: PointerEvent) {
      if (details.current?.open && event.target instanceof Node && !details.current.contains(event.target)) {
        details.current.open = false;
      }
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && details.current?.open) {
        details.current.open = false;
        details.current.querySelector('summary')?.focus();
        event.preventDefault();
      }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, []);
  return (
    <details ref={details} className={styles.mobileWorld}>
      <summary aria-label={locale === 'es' ? 'Lab: experimentos y mundos independientes' : 'Lab: experiments and independent worlds'}>Lab<span aria-hidden="true">⌄</span></summary>
      <div className={styles.worldPanel}>
        <a href={`/${locale}/projects#experiment-index`} onClick={() => { if (details.current) details.current.open = false; }}>{locale === 'es' ? 'Explorar experimentos' : 'Explore experiments'} <span aria-hidden="true">↗</span></a>
        <Link prefetch={false} href="/city" onClick={() => { if (details.current) details.current.open = false; }}>CITY <span aria-hidden="true">↗</span></Link>
        <Link prefetch={false} href="/pipboy" onClick={() => { if (details.current) details.current.open = false; }}>PIP-BOY <span aria-hidden="true">↗</span></Link>
      </div>
    </details>
  );
}
