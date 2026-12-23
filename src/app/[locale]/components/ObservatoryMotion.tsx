'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import chrome from './StationChrome.module.css';

const REVEAL_FAILSAFE_MS = 1200;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const root = document.documentElement;
    if (prefersReducedMotion()) {
      setRevealed(true);
      return;
    }

    root.dataset.obsJs = 'ready';

    const rect = el.getBoundingClientRect();
    const viewportHeight = window.innerHeight || root.clientHeight;
    if (rect.top < viewportHeight - 24) {
      setRevealed(true);
      return;
    }

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      setRevealed(true);
    };

    const failsafe = window.setTimeout(finish, REVEAL_FAILSAFE_MS);

    if (typeof IntersectionObserver === 'undefined') {
      finish();
      return () => window.clearTimeout(failsafe);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top < viewportHeight) {
            finish();
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    );

    observer.observe(el);

    return () => {
      window.clearTimeout(failsafe);
      observer.disconnect();
    };
  }, []);

  const style = delay > 0 ? ({ '--obs-reveal-delay': `${delay}ms` } as CSSProperties) : undefined;

  return (
    <div
      ref={ref}
      className={className}
      data-reveal=""
      data-revealed={revealed ? 'true' : undefined}
      style={style}
    >
      {children}
    </div>
  );
}

export function ScrollProgressHairline() {
  const railRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;

    let rafId = 0;

    const update = () => {
      rafId = 0;
      const doc = document.documentElement;
      const maxScroll = Math.max(0, doc.scrollHeight - window.innerHeight);
      const progress = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
      rail.style.setProperty('--scroll-progress', progress.toFixed(4));
    };

    const schedule = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  return (
    <div ref={railRef} className={chrome.progressRail} aria-hidden="true">
      <div className={chrome.progressFill} />
    </div>
  );
}
