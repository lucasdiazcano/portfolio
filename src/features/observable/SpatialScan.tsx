'use client';

import { useState, type ReactNode } from 'react';
import { Exhibit } from './Exhibit';
import type { CaseLocale } from './caseRegistry';
import s from './Observable.module.css';
import e from './SpatialScan.module.css';

const modes = [
  { name:'material', es:'Materiales', en:'Materials', detailEs:'La misma malla con sus siete materiales originales.', detailEn:'The same mesh with all seven original materials.' },
  { name:'topology', es:'Topología', en:'Topology', detailEs:'Aristas triangulares reales del GLB, no una malla decorativa.', detailEn:'Actual triangular edges from the GLB, not a decorative grid.' },
  { name:'components', es:'Componentes', en:'Components', detailEs:'Las siete piezas se separan temporalmente para inspección; el archivo original no cambia.', detailEn:'Seven parts separate temporarily for inspection; the source asset is unchanged.' },
  { name:'bounds', es:'Validación', en:'Validation', detailEs:'Caja métrica según los vértices del activo: 140 × 118 × 103 mm.', detailEn:'Metric bounding box from the asset vertices: 140 × 118 × 103 mm.' },
] as const;

export function SpatialScan({locale,intro}:{locale:CaseLocale;intro:ReactNode}) {
  const es=locale==='es',[stage,setStage]=useState(0),mode=modes[stage];
  return <section className={e.section} aria-labelledby="spatial-scanner-title" id="spatial-scanner" data-observable-panel data-stage={stage}>
    <header className={`${s.detailHero} ${e.hero}`}>
      {intro}
      <div className={e.visual}>
        <Exhibit id="spatial" view="case" poster={'/observable/spatial/'+mode.name+'.webp'} />
        <div className={e.modeControls}>
          <p className={s.codex}>{es?'VISTAS DEL MISMO ACTIVO':'VIEWS OF THE SAME ASSET'}</p>
          <ol className={e.modes}>{modes.map((m,i)=><li key={m.name}><button type="button" aria-pressed={stage===i} onClick={()=>setStage(i)}><span>0{i+1}</span>{m[locale]}</button></li>)}</ol>
          <p className={e.modeDescription} aria-live="polite">{es?mode.detailEs:mode.detailEn}</p>
        </div>
      </div>
    </header>
    <div className={e.inspection}>
      <div className={e.heading}>
        <p className={s.sectionTag}>SAE / {es?'BANCO DE INSPECCIÓN':'INSPECTION BENCH'}</p>
        <h2 id="spatial-scanner-title">{es?'Inspeccioná una malla real.':'Inspect a real mesh.'}</h2>
        <p>{es?'Cámara paramétrica generada y validada localmente por Spatial Asset Engine. Es un activo sintético, no una reconstrucción fotográfica.':'Parametric camera generated and validated locally by Spatial Asset Engine. A synthetic asset, not a photographic reconstruction.'}</p>
        <p className={e.note}>{es?'Validador interno: aprobado. Khronos Validator no ejecutado; entrega GLB sin compresión.':'Internal validator: passed. Khronos Validator not run; uncompressed GLB delivery.'}</p>
        <div className={e.links}><a href="/observable/spatial.glb" download>{es?'Descargar GLB':'Download GLB'} ↓</a><a href="/observable/spatial/validation.json">{es?'Datos de validación':'Validation record'} ↗</a></div>
      </div>
      <dl className={e.metrics} aria-live="polite">
        <div><dt>{es?'Modo':'Mode'}</dt><dd>{mode[locale]}</dd></div>
        <div><dt>{es?'Triángulos':'Triangles'}</dt><dd>548</dd></div>
        <div><dt>{es?'Piezas':'Parts'}</dt><dd>7</dd></div>
        <div><dt>{es?'Vértices':'Vertices'}</dt><dd>600</dd></div>
        <div><dt>{es?'Tamaño':'Size'}</dt><dd>29,076 B</dd></div>
        <div><dt>{es?'Índices inválidos':'Invalid indices'}</dt><dd>0</dd></div>
      </dl>
    </div>
  </section>;
}
