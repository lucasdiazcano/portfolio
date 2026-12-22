'use client';

import { useEffect, useId, useState } from 'react';
import { graphicsChanged, setStaticPreferred, staticPreferred } from './graphicsPreference';
import styles from './Observable.module.css';

export default function GraphicsControl({ locale, compact = false }: { locale: 'es' | 'en'; compact?: boolean }) {
  const noteId = useId();
  const label = locale === 'es' ? 'Vista estática' : 'Static view';
  const [state,setState] = useState<boolean | null>(null);
  const [reduce,setReduce] = useState(false);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const prefs = (e?: Event) => {
      setState(e instanceof CustomEvent && typeof e.detail === 'boolean' ? e.detail : staticPreferred());
      setReduce(media.matches);
    };
    prefs();
    media.addEventListener('change',prefs);
    addEventListener(graphicsChanged,prefs);
    addEventListener('storage',prefs);
    return () => {
      media.removeEventListener('change',prefs);
      removeEventListener(graphicsChanged,prefs);
      removeEventListener('storage',prefs);
    };
  },[]);
  if (state === null) return null;
  return <button className={compact ? `${styles.graphicsToggle} ${styles.graphicsCompact}` : styles.graphicsToggle} type="button" aria-pressed={state || reduce} disabled={reduce}
    onClick={() => setStaticPreferred(!state)} aria-label={label} title={label} aria-describedby={reduce ? noteId : undefined}>
    <span aria-hidden="true">◈</span> {compact ? <span aria-hidden="true">{state || reduce ? '2D' : '3D'}</span> : label}
    {reduce && <span id={noteId} className={styles.visuallyHidden}>
      {locale === 'es' ? 'Activa por tu preferencia de movimiento reducido.' : 'Enabled by your reduced motion preference.'}
    </span>}
  </button>;
}
