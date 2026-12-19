'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { graphicsChanged, staticPreferred } from './graphicsPreference';

export default function SpatialRuntime() {
  const path = usePathname();
  const enabled = /^\/(?:es|en)(?:\/(?:projects(?:\/(?:wiel|documentary-engine))?|profile|blog(?:\/[^/]+)?))?\/?$/.test(path);
  const target = useRef<HTMLCanvasElement>(null);
  const [motion, setMotion] = useState(false);

  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    let chosenStatic = staticPreferred();
    const update = (e?: Event) => {
      if (e instanceof CustomEvent && typeof e.detail === 'boolean') chosenStatic = e.detail;
      if (e instanceof StorageEvent) chosenStatic = staticPreferred();
      setMotion(!query.matches && !chosenStatic);
    };
    update(); query.addEventListener('change', update);
    addEventListener(graphicsChanged,update);
    addEventListener('storage',update);
    return () => {
      query.removeEventListener('change', update);
      removeEventListener(graphicsChanged,update);
      removeEventListener('storage',update);
    };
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
    // Let the immediately visible, server-rendered cover win the startup
    // race. The timeout keeps a broken image from disabling the renderer.
    let queued = false;
    let timer = 0;
    const queue = () => {
      if (queued || stopped) return;
      queued = true;
      window.clearTimeout(timer);
      timer = window.setTimeout(boot, 100);
    };
    const hero = document.querySelector<HTMLImageElement>('main [data-composition="hero"] img, main [data-observable-view="case"] img');
    if (hero && !hero.complete) {
      timer = window.setTimeout(queue,1800);
      void hero.decode().then(queue,queue);
    } else {
      queue();
    }
    return () => { stopped = true; window.clearTimeout(timer); dispose?.(); };
  }, [enabled, motion]);

  if (!enabled || !motion) return null;
  return <canvas ref={target} data-observable-canvas aria-hidden="true"
    style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 2 }} />;
}
