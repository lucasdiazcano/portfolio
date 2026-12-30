'use client';

import { useEffect, useId, useState, useSyncExternalStore } from 'react';
import { graphicsChanged, setStaticPreferred, staticPreferred } from './graphicsPreference';
import styles from './Observable.module.css';
import {readGraphicsAvailability,serverGraphicsAvailability,subscribeGraphicsAvailability} from './graphicsAvailability';

export default function GraphicsControl({ locale, compact = false }: { locale: 'es' | 'en'; compact?: boolean }) {
  const noteId = useId();
  const label = locale === 'es' ? 'Vista estática' : 'Static view';
  const [state,setState] = useState<boolean | null>(null);
  const [reduce,setReduce] = useState(false);
  const availability = useSyncExternalStore(subscribeGraphicsAvailability,readGraphicsAvailability,serverGraphicsAvailability);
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
  const unavailable = availability === 'unavailable';
  const recovering = availability === 'recovering';
  const staticView = state || reduce || unavailable || recovering;
  const reason = reduce
    ? (locale === 'es' ? 'Activa por tu preferencia de movimiento reducido.' : 'Enabled by your reduced motion preference.')
    : unavailable
      ? (locale === 'es' ? '3D no disponible. Vista estática activa; tu preferencia se conserva. Recargá para volver a intentar.' : '3D unavailable. Static view active; your preference is preserved. Reload to retry.')
      : recovering
        ? (locale === 'es' ? 'Vista estática mientras se recupera el contexto gráfico.' : 'Static view while the graphics context recovers.')
        : undefined;
  return <button className={compact ? `${styles.graphicsToggle} ${styles.graphicsCompact}` : styles.graphicsToggle} type="button" aria-pressed={staticView} disabled={reduce} aria-disabled={unavailable || recovering || undefined}
    onClick={() => { if (!reduce && !unavailable && !recovering) setStaticPreferred(!state); }} aria-label={label} title={reason ?? label} aria-describedby={reason ? noteId : undefined} data-graphics-availability={availability}>
    {!unavailable && <span aria-hidden="true">◈</span>} {compact ? <span aria-hidden="true">{unavailable ? (locale === 'es' ? 'Solo 2D' : '2D only') : recovering ? '2D…' : staticView ? '2D' : '3D'}</span> : unavailable ? (locale === 'es' ? 'Vista estática · 3D no disponible' : 'Static view · 3D unavailable') : label}
    {reason && <span id={noteId} className={styles.visuallyHidden}>{reason}</span>}
  </button>;
}
