'use client';

import { useState, useId } from 'react';
import { Link } from '@/i18n/routing';
import { getFeaturedCase, type CaseLocale } from './caseRegistry';
import s from './EngineAtlas.module.css';

const nodes = {
  matter: {
    id: 'matter-engine',
    symbol: '∂',
    role: { es: 'Investigación física', en: 'Physical research' },
    handoff: { es: 'Modelos, experimentos y evidencia reproducible.', en: 'Models, experiments and reproducible evidence.' },
    relation: { es: 'La integración de resultados de Matter Engine en la producción audiovisual es experimental; no se presenta como un flujo consolidado.', en: 'Consuming Matter Engine results in audiovisual production remains experimental; this is not a consolidated pipeline.' },
  },
  spatial: {
    id: 'spatial-asset-engine',
    symbol: '◇',
    role: { es: 'Preparación de geometría', en: 'Geometry preparation' },
    handoff: { es: 'Activos GLB/glTF con geometría y metadatos comprobables.', en: 'GLB/glTF assets with inspectable geometry and metadata.' },
    relation: { es: 'Spatial Asset Engine prepara activos para un consumidor como Documentary Engine mediante formatos interoperables y comprobaciones de calidad.', en: 'Spatial Asset Engine prepares assets for a consumer such as Documentary Engine through interoperable formats and quality checks.' },
  },
  documentary: {
    id: 'documentary-engine',
    symbol: '▷',
    role: { es: 'Producción audiovisual', en: 'Audiovisual production' },
    handoff: { es: 'Manifiestos, escenas, sonido y exportaciones revisadas.', en: 'Manifests, scenes, audio and reviewed exports.' },
    relation: { es: 'Documentary Engine es el consumidor audiovisual: los activos preparados pueden incorporarse a escenas reproducibles, con revisión editorial antes de entregar.', en: 'Documentary Engine is the audiovisual consumer: prepared assets can be incorporated into reproducible scenes and reviewed before delivery.' },
  },
} as const;
type NodeKey = keyof typeof nodes;
const keys: NodeKey[] = ['matter','spatial','documentary'];

export function EngineAtlas({ locale }: { locale: CaseLocale }) {
  const es = locale === 'es';
  const id = useId();
  const [selected, setSelected] = useState<NodeKey>('spatial');
  const active = nodes[selected];
  const entry = getFeaturedCase(active.id);
  return (
    <section className={s.atlas} aria-labelledby={id+'-heading'} data-atlas-active={selected}>
      <div className={s.head}>
        <div>
          <p className={s.kicker}>SYSTEMS / {es?'ATLAS DE INVESTIGACIÓN':'RESEARCH ATLAS'}</p>
          <h3 id={id+'-heading'}>{es?'Tres motores, una visión.':'Three engines, one vision.'}</h3>
        </div>
        <p>{es?'Seleccioná un motor para ver su función y cómo se conecta con los demás.':'Select an engine to see its role and how it connects to the others.'}</p>
      </div>
      <div className={s.stage}>
        <svg className={s.paths} viewBox="0 0 900 170" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <path className={s.experimental} data-active={selected==='matter'||selected==='documentary'} d="M150 105 V78 Q150 22 205 22 H695 Q750 22 750 78 V105" />
          <path className={s.mature} data-active={selected==='spatial'||selected==='documentary'} d="M450 105 H750" />
          <circle cx="450" cy="105" r="4" className={s.dot}/>
          <path className={s.arrow} d="m743 101 7 4-7 4" />
        </svg>
        <p className={s.researchEdge}>{es?'Investigación → producción · Exploratorio':'Research → production · Exploratory'}</p>
        <div className={s.nodes} role="group" aria-label={es?'Motores':'Engines'}>
          {keys.map(key => {
            const node = nodes[key], item = getFeaturedCase(node.id);
            return <button type="button" key={key} className={s.node} aria-pressed={selected===key} aria-controls={id+'-detail'} onClick={()=>setSelected(key)}>
              <span className={s.symbol} aria-hidden="true">{node.symbol}</span>
              <span className={s.nodeLabel}>{item.title}</span>
              <span className={s.nodeRole}>{node.role[locale]}</span>
            </button>
          })}
        </div>
      </div>
      <div className={s.detail} id={id+'-detail'}>
        <div aria-live="polite">
          <p className={s.kicker}>{active.role[locale]}</p>
          <p className={s.handoff}>{active.handoff[locale]}</p>
          <p className={s.relation}>{active.relation[locale]}</p>
        </div>
        <Link className={s.open} href={entry.route}>{es?'Explorar el caso':'Explore the case'} <span aria-hidden="true">↗</span></Link>
      </div>
      <ul className={s.legend}><li><span />{es?'Flujo de activos interoperables':'Interoperable asset flow'}</li><li><span />{es?'Relación experimental':'Experimental relationship'}</li></ul>
    </section>
  );
}
