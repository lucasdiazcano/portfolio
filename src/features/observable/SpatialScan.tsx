'use client';

import { useState, type ReactNode } from 'react';
import { Exhibit } from './Exhibit';
import { LensBench } from './LensBench';
import { MeshBudgetLab } from './MeshBudgetLab';
import { MaterialLightLab } from './MaterialLightLab';
import validation from './generated/spatialValidation.json';
import type { CaseLocale } from './caseRegistry';
import s from './Observable.module.css';
import e from './SpatialScan.module.css';

const assemblyLabels: Record<string,{en:string;es:string}>={Body:{en:'Chassis and grip',es:'Chasis y empuñadura'},TopPlate:{en:'Titanium upper shell',es:'Cubierta de titanio'},LensBarrel:{en:'Focus barrel',es:'Barril de enfoque'},LensGlass:{en:'Optical assembly',es:'Conjunto óptico'},ShutterButton:{en:'Shutter release',es:'Disparador'},Dial:{en:'Exposure dial',es:'Dial de exposición'},Viewfinder:{en:'Viewfinder',es:'Visor'}};
const modes = [
  { name:'material', es:'Materiales', en:'Materials', detailEs:'Nueve acabados PBR: titanio, aluminio anodizado, goma y recubrimientos ópticos.', detailEn:'Nine PBR finishes: titanium, anodised aluminium, rubber and optical coatings.' },
  { name:'topology', es:'Topología', en:'Topology', detailEs:'Aristas triangulares reales del GLB, no una malla decorativa.', detailEn:'Actual triangular edges from the GLB, not a decorative grid.' },
  { name:'components', es:'Componentes', en:'Components', detailEs:'Las siete piezas se separan temporalmente para inspección; el archivo original no cambia.', detailEn:'Seven parts separate temporarily for inspection; the source asset is unchanged.' },
  { name:'bounds', es:'Validación', en:'Validation', detailEs:'Caja métrica según los vértices del activo: 140 × 95 × 80,8 mm.', detailEn:'Metric bounding box from the asset vertices: 140 × 95 × 80.8 mm.' },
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
        <h2 id="spatial-scanner-title" tabIndex={-1} data-case-stop>{es?'Inspeccioná una malla real.':'Inspect a real mesh.'}</h2>
        <p>{es?'Espécimen paramétrico original elaborado en Blender para probar el flujo de activos de Spatial Asset Engine. No es fotogrametría; el acabado óptico es ilustrativo.':'Original Blender parametric specimen for testing the Spatial Asset Engine asset pipeline. Not photogrammetry; optical finishes are illustrative.'}</p>
        <p className={e.note}>{es?'Validador interno: aprobado. Khronos Validator no ejecutado; entrega GLB sin compresión.':'Internal validator: passed. Khronos Validator not run; uncompressed GLB delivery.'}</p>
        <div className={e.links}><a href="/observable/spatial.glb" download>{es?'Descargar GLB':'Download GLB'} ↓</a><a href="/observable/spatial/validation.json">{es?'Datos de validación':'Validation record'} ↗</a></div>
      </div>
      <dl className={e.metrics} aria-live="polite">
        <div><dt>{es?'Modo':'Mode'}</dt><dd>{mode[locale]}</dd></div>
        <div><dt>{es?'Triángulos':'Triangles'}</dt><dd>{validation.triangles.toLocaleString(locale)}</dd></div>
        <div><dt>{es?'Piezas':'Parts'}</dt><dd>{validation.components.length}</dd></div>
        <div><dt>{es?'Vértices':'Vertices'}</dt><dd>{validation.vertices.toLocaleString(locale)}</dd></div>
        <div><dt>{es?'Tamaño':'Size'}</dt><dd>{(validation.sizeBytes/1024**2).toFixed(2)} MiB</dd></div>
        <div><dt>{es?'Índices inválidos':'Invalid indices'}</dt><dd>{validation.invalidIndices}</dd></div>
      </dl>
    </div>
    <div className={e.assemblyLedger}>
      <div className={e.ledgerIntro}><p className={s.sectionTag}>SAE / 02 · {es?'DESPIECE REAL':'REAL ASSEMBLY'}</p>
        <h3>{es?'Siete conjuntos. Una geometría.':'Seven assemblies. One geometry.'}</h3>
        <p>{es?'Conteos extraídos del archivo GLB. Cada bloque se puede inspeccionar en la vista Componentes.':'Counts extracted from the GLB itself. Inspect each assembly in Components mode.'}</p></div>
      <ol className={e.assemblyList}>{validation.components.map((name,i)=>{
        const count=validation.componentTriangles[name as keyof typeof validation.componentTriangles];
        return <li key={name}><span className={e.index}>0{i+1}</span><span>{assemblyLabels[name][locale]}</span><span className={e.meter} aria-hidden="true"><i style={{width:(100*count/validation.triangles)+'%'}}/></span><span className={e.triangles}>{count.toLocaleString(locale)}</span></li>;
      })}</ol>
    </div>
    <LensBench locale={locale}/>
    <MeshBudgetLab locale={locale}/>
    <MaterialLightLab locale={locale}/>
  </section>;
}
