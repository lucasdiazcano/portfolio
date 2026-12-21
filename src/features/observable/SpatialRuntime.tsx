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
    document.documentElement.dataset.spatialMotion = 'on';
    let stopped = false;
    let dispose: (() => void) | undefined;
    const boot = () => {
      void import('./renderField').then(({ mountField }) => {
        if (!stopped) dispose = mountField(canvas);
      }).catch(() => { /* SSR artwork remains in place */ });
    };
    // Delegated zero-rerender 3D tilt + specular sheen for cards (pointer-fine only).
    const cardSelector = '[data-spatial-card], main [class*="feature"], main [class*="minor"] article, main [class*="labGrid"] article, main [class*="panel"], main [class*="deckItem"], main [class*="clientRow"], main [class*="caveat"], main [class*="photo"], main [class*="contact"], main [class*="featurePost"], main [class*="archiveRow"], main [class*="signalPath"] > ol > li, main [class*="skillMap"] > li';
    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    let activeCard: HTMLElement | null = null;
    let tiltRaf = 0;
    let targetRx = 0;
    let targetRy = 0;
    let glareX = 50;
    let glareY = 50;
    let cursorPctX = 50;
    let cursorPctY = 50;
    let cursorDirty = false;
    const clearCard = (el: HTMLElement | null) => {
      if (!el) return;
      el.style.removeProperty('--tilt-x');
      el.style.removeProperty('--tilt-y');
      el.style.removeProperty('--tilt-z');
      el.style.removeProperty('--glare-x');
      el.style.removeProperty('--glare-y');
      el.style.removeProperty('--glare-a');
      el.removeAttribute('data-spatial-hover');
    };
    const applyTilt = () => {
      tiltRaf = 0;
      if (cursorDirty) {
        cursorDirty = false;
        document.documentElement.style.setProperty('--cursor-x', `${cursorPctX.toFixed(1)}%`);
        document.documentElement.style.setProperty('--cursor-y', `${cursorPctY.toFixed(1)}%`);
      }
      if (!activeCard) return;
      activeCard.style.setProperty('--tilt-x', `${targetRx.toFixed(2)}deg`);
      activeCard.style.setProperty('--tilt-y', `${targetRy.toFixed(2)}deg`);
      activeCard.style.setProperty('--tilt-z', '14px');
      activeCard.style.setProperty('--glare-x', `${glareX.toFixed(1)}%`);
      activeCard.style.setProperty('--glare-y', `${glareY.toFixed(1)}%`);
      activeCard.style.setProperty('--glare-a', '1');
      activeCard.setAttribute('data-spatial-hover', 'true');
    };
    const onCardMove = (e: PointerEvent) => {
      if (!fine.matches || e.pointerType !== 'mouse' || !(e.target instanceof Element)) return;
      cursorPctX = Math.max(0, Math.min(100, (e.clientX / Math.max(1, window.innerWidth)) * 100));
      cursorPctY = Math.max(0, Math.min(100, (e.clientY / Math.max(1, window.innerHeight)) * 100));
      cursorDirty = true;
      const card = e.target.closest<HTMLElement>(cardSelector);
      if (card !== activeCard) {
        clearCard(activeCard);
        activeCard = card;
      }
      if (card) {
        const r = card.getBoundingClientRect();
        if (r.width && r.height) {
          const nx = Math.max(-0.5, Math.min(0.5, (e.clientX - r.left) / r.width - 0.5));
          const ny = Math.max(-0.5, Math.min(0.5, (e.clientY - r.top) / r.height - 0.5));
          const maxDeg = r.width > 520 ? 3.5 : 7;
          targetRy = nx * maxDeg * 2;
          targetRx = -ny * maxDeg * 2;
          glareX = (nx + 0.5) * 100;
          glareY = (ny + 0.5) * 100;
        }
      }
      if (!tiltRaf) tiltRaf = requestAnimationFrame(applyTilt);
    };
    const onCardLeave = () => {
      clearCard(activeCard);
      activeCard = null;
    };
    window.addEventListener('pointermove', onCardMove, { passive: true });
    document.addEventListener('pointerleave', onCardLeave);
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
    return () => {
      stopped = true;
      delete document.documentElement.dataset.spatialMotion;
      document.documentElement.style.removeProperty('--cursor-x');
      document.documentElement.style.removeProperty('--cursor-y');
      if (tiltRaf) cancelAnimationFrame(tiltRaf);
      clearCard(activeCard);
      window.removeEventListener('pointermove', onCardMove);
      document.removeEventListener('pointerleave', onCardLeave);
      window.clearTimeout(timer);
      dispose?.();
    };
  }, [enabled, motion]);

  if (!enabled || !motion) return null;
  return <canvas ref={target} data-observable-canvas aria-hidden="true"
    style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 2 }} />;
}
