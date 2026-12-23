'use client';

import { useState } from 'react';
import { DocumentaryEngineDemo } from './DocumentaryEngineDemo';
import { WielDemo } from './WielDemo';
import { MatterEngineDemo } from './MatterEngineDemo';
import styles from './EngineDemos.module.css';

type BenchId = 'documentary' | 'wiel' | 'matter';

export function LiveLabBench({
  locale,
  sectionId = 'live-lab',
  defaultTab = 'documentary',
  tabsOnly = ['documentary', 'wiel', 'matter'],
  heading,
  subheading,
}: {
  locale: 'es' | 'en';
  sectionId?: string;
  defaultTab?: BenchId;
  tabsOnly?: readonly BenchId[];
  heading?: string;
  subheading?: string;
}) {
  const es = locale === 'es';
  const allTabs: { id: BenchId; num: string; label: string }[] = [
    { id: 'documentary', num: '01', label: 'Documentary Engine' },
    { id: 'wiel', num: '02', label: 'Wiel' },
    { id: 'matter', num: '03', label: 'Matter Engine' },
  ];
  const tabs = allTabs.filter((t) => tabsOnly.includes(t.id));
  const [active, setActive] = useState<BenchId>(tabs.some((t) => t.id === defaultTab) ? defaultTab : tabs[0].id);

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const nextIdx = e.key === 'ArrowRight' ? (idx + 1) % tabs.length : (idx - 1 + tabs.length) % tabs.length;
    setActive(tabs[nextIdx].id);
  };

  return (
    <section id={sectionId} className={styles.benchSection} aria-labelledby={`${sectionId}-title`}>
      <div className={styles.benchHeader}>
        <div>
          <p className={styles.eyebrow}>{es ? 'LABORATORIO EN VIVO' : 'INTERACTIVE ENGINE BENCH'}</p>
          <h2 id={`${sectionId}-title`}>
            {heading ?? (es ? 'Probalos en tiempo real.' : 'Try each engine live.')}
          </h2>
        </div>
        <p className={styles.benchSub}>
          {subheading ??
            (es
              ? 'Tres bancos interactivos ejecutados 100% en tu navegador: sin APIs externas, sin órdenes reales y con estética de observatorio.'
              : 'Three live client-side benches running directly in your browser: zero external APIs, zero real orders, full telemetry.')}
        </p>
      </div>

      {tabs.length > 1 && (
        <div className={styles.benchTabs} role="tablist" aria-label={es ? 'Seleccionar motor interactivo' : 'Select interactive engine'}>
          {tabs.map((tab, idx) => (
            <button
              key={tab.id}
              id={`${sectionId}-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={active === tab.id}
              aria-controls={`${sectionId}-panel-${tab.id}`}
              className={styles.benchTab}
              onClick={() => setActive(tab.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
            >
              <b>{tab.num}</b>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      )}

      <div
        id={`${sectionId}-panel-${active}`}
        role={tabs.length > 1 ? 'tabpanel' : undefined}
        aria-labelledby={tabs.length > 1 ? `${sectionId}-tab-${active}` : undefined}
      >
        {active === 'documentary' && <DocumentaryEngineDemo locale={locale} />}
        {active === 'wiel' && <WielDemo locale={locale} />}
        {active === 'matter' && <MatterEngineDemo locale={locale} />}
      </div>
    </section>
  );
}
