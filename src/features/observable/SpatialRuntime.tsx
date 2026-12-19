'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

export default function SpatialRuntime() {
  const path = usePathname();
  const enabled = /^\/(?:es|en)(?:\/(?:projects(?:\/(?:wiel|documentary-engine))?|profile|blog(?:\/[^/]+)?))?\/?$/.test(path);
  const target = useRef<HTMLCanvasElement>(null);
  const [motion, setMotion] = useState(true);

  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setMotion(!query.matches);
    update(); query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const canvas = target.current;
    if (!enabled || !motion || !canvas) return;
    let stopped = false;
    let dispose: (() => void) | undefined;
    const boot = () => {
      void import('./renderField').then(({ mountField }) => {
        if (!stopped) dispose = mountField(canvas);
      }).catch(() => { /* SSR artwork remains in place */ });
    };
    const id = window.setTimeout(boot, 120);
    return () => { stopped = true; window.clearTimeout(id); dispose?.(); };
  }, [enabled, motion]);

  if (!enabled || !motion) return null;
  return <canvas ref={target} data-observable-canvas aria-hidden="true"
    style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 2 }} />;
}
