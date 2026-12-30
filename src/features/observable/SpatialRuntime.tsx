'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { usePathname } from 'next/navigation';
import { graphicsChanged, staticPreferred } from './graphicsPreference';
import styles from './Observable.module.css';
import {acquireFieldContext,releaseFieldContext} from './fieldContext';
import {readGraphicsAvailability,serverGraphicsAvailability,subscribeGraphicsAvailability,reportGraphicsAvailability} from './graphicsAvailability';

const homePath = /^\/(?:es|en)\/?$/;
const progressEvent = 'observable:boot-progress';
const frameEvent = 'observable:first-frame';

function HomeBoot({ target, english }: { target: RefObject<HTMLCanvasElement | null>; english: boolean }) {
  const [phase, setPhase] = useState<'visible' | 'fade' | 'gone'>(() => readGraphicsAvailability() === 'recovering' ? 'gone' : 'visible');
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState('atlas');
  useEffect(() => {
    const canvas = target.current;
    if (!canvas) return;
    const started = performance.now();
    let settle = 0;
    let finish = 0;
    let dismissing = false;
    const watchdog = window.setTimeout(() => {
      // A late WebGL compile must not re-mount a loader the visitor has
      // already seen dismiss while the static hero stayed available.
      dismissing = true;
      setPhase('gone');
    }, 2500);
    const onProgress = (event: Event) => {
      const detail = (event as CustomEvent<{ value: number; stage: string }>).detail;
      if (!detail) return;
      setProgress(Math.max(0, Math.min(1, detail.value)));
      setStage(detail.stage === 'compiling' ? 'compile' : 'atlas');
    };
    const onFrame = () => {
      if (dismissing) return;
      dismissing = true;
      setProgress(1);
      settle = window.setTimeout(() => {
        setPhase(previous => previous === 'gone' ? 'gone' : 'fade');
        finish = window.setTimeout(() => setPhase('gone'), 350);
      }, Math.max(0, 650 - (performance.now() - started)));
    };
    const onLost = () => {
      dismissing = true;
      window.clearTimeout(settle);
      window.clearTimeout(finish);
      window.clearTimeout(watchdog);
      setPhase('gone');
    };
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener(progressEvent, onProgress);
    canvas.addEventListener(frameEvent, onFrame);
    // In an already-warmed renderer the first frame can predate this effect.
    if (readGraphicsAvailability() === 'recovering') onLost();
    else if (canvas.dataset.observableFirstFrame === location.pathname) onFrame();
    return () => {
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener(progressEvent, onProgress);
      canvas.removeEventListener(frameEvent, onFrame);
      window.clearTimeout(watchdog);
      window.clearTimeout(settle);
      window.clearTimeout(finish);
    };
  }, [target]);

  if (phase === 'gone') return null;
  const message = stage === 'compile'
    ? (english ? 'Preparing the first frame…' : 'Preparando el primer fotograma…')
    : (english ? 'Precomputing volumetric curl fields…' : 'Precomputando campos de turbulencia 3D…');
  return <div className={styles.bootOverlay} data-observable-preloader data-boot-phase={phase}
    data-boot-progress={Math.round(progress * 100)}>
    <div className={styles.bootCenter}>
      {/* The local portrait is served unchanged; CSS animates the loader. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/observable/kukino-loading.gif" width={96} height={96} alt="" />
      <p className={styles.codex} role="status">{message}</p>
      <div className={styles.bootTrack} aria-hidden="true"><span style={{ transform: `scaleX(${progress})` }} /></div>
    </div>
  </div>;
}

export default function SpatialRuntime() {
  const path = usePathname();
  const enabled = /^\/(?:es|en)(?:\/(?:projects(?:\/(?:wiel|documentary-engine|spatial-asset-engine))?|profile|blog(?:\/[^/]+)?))?\/?$/.test(path);
  const target = useRef<HTMLCanvasElement>(null);
  const [motion, setMotion] = useState(false);
  const availability = useSyncExternalStore(subscribeGraphicsAvailability,readGraphicsAvailability,serverGraphicsAvailability);
  const unavailable = availability === 'unavailable';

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
    if (!enabled || !motion || unavailable || !canvas) return;
    // Preflight on the *actual* renderer canvas, before importing any renderer
    // code or showing the boot overlay. Preserve the user's persisted choice.
    const context = acquireFieldContext(canvas, innerWidth);
    if (!context) {
      reportGraphicsAvailability('unavailable');
      return;
    }
    reportGraphicsAvailability('starting');
    let stopped = false;
    let loading = false;
    let lostBeforeMount = false;
    let dispose: (() => void) | undefined;
    const fail = () => {
      if (stopped) return;
      canvas.hidden = true;
      delete document.documentElement.dataset.spatialMotion;
      reportGraphicsAvailability('unavailable');
    };
    const boot = () => {
      if (stopped || loading || dispose) return;
      if (context.isContextLost()) {
        lostBeforeMount = true;
        reportGraphicsAvailability('recovering');
        return;
      }
      loading = true;
      void import('./renderField').then(({ mountField }) => {
        if (stopped) return;
        if (context.isContextLost()) {
          lostBeforeMount = true;
          reportGraphicsAvailability('recovering');
          return;
        }
        const mounted = mountField(canvas, context, {
          onBootProgress: (value, stage) =>
            canvas.dispatchEvent(new CustomEvent(progressEvent, { detail: { value, stage } })),
          onFirstFrame: () => canvas.dispatchEvent(new Event(frameEvent)),
        });
        if (!mounted) { fail(); return; }
        dispose = mounted;
        if (!context.isContextLost()) {
          document.documentElement.dataset.spatialMotion = 'on';
          reportGraphicsAvailability('available');
        } else {
          reportGraphicsAvailability('recovering');
        }
      }).catch(fail).finally(() => { loading = false; });
    };
    const lost = (e: Event) => {
      if (stopped) return;
      e.preventDefault(); // The existing renderer can restore a transient loss.
      if (!dispose) lostBeforeMount = true;
      delete document.documentElement.dataset.spatialMotion;
      reportGraphicsAvailability('recovering');
    };
    const restored = () => {
      if (stopped) return;
      if (dispose) {
        document.documentElement.dataset.spatialMotion = 'on';
        reportGraphicsAvailability('available');
      } else if (lostBeforeMount) {
        lostBeforeMount = false;
        reportGraphicsAvailability('starting');
        boot();
      }
    };
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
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
      if (readGraphicsAvailability() !== 'available' || !fine.matches || e.pointerType !== 'mouse' || !(e.target instanceof Element)) return;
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
    if (homePath.test(location.pathname)) {
      boot();
    } else if (hero && !hero.complete) {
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
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      if (dispose) dispose();
      else releaseFieldContext(context);
      if (readGraphicsAvailability() !== 'unavailable') reportGraphicsAvailability('idle');
    };
  }, [enabled, motion, unavailable]);

  if (!enabled || !motion || unavailable) return null;
  return <>
    <canvas ref={target} data-observable-canvas aria-hidden="true"
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 2 }} />
    {homePath.test(path) && availability !== 'idle' && <HomeBoot key={path} target={target} english={path.startsWith('/en')} />}
  </>;
}
