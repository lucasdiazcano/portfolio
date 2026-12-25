'use client';

import Image from 'next/image';
import { useState, type PointerEvent } from 'react';
import type { CaseLocale } from './caseRegistry';
import record from './generated/meshBudget.json';
import s from './MeshBudgetLab.module.css';
import { MeshDeltaMap } from './MeshDeltaMap';
import { MeshInspect } from './MeshInspect';
import { INSPECT_PRESETS,type InspectPoint,type InspectSize } from './meshInspect';
import { MESH_DELTA_THRESHOLDS, type MeshDeltaThreshold } from './meshDelta';

type Tier = 'balanced' | 'compact';
type View = 'overview' | 'close';
type Mode = 'material' | 'topology';

export function MeshBudgetLab({locale}:{locale:CaseLocale}) {
  const es=locale==='es';
  const [tier,setTier]=useState<Tier>('balanced');
  const [view,setView]=useState<View>('overview');
  const [mode,setMode]=useState<Mode>('material');
  const [wipe,setWipe]=useState(50);
  const [display,setDisplay]=useState<'wipe'|'delta'|'inspect'>('wipe');
  const [point,setPoint]=useState<InspectPoint>({x:280,y:235});
  const [size,setSize]=useState<InspectSize>(80);
  const [threshold,setThreshold]=useState<MeshDeltaThreshold>(24);
  const base=record.variants.find(v=>v.id==='master')!;
  const sample=record.variants.find(v=>v.id===tier)!;
  const reduction=100*(1-sample.triangles/base.triangles);
  const f=(n:number,d=0)=>n.toLocaleString(locale,{maximumFractionDigits:d,minimumFractionDigits:d});
  function moveWipe(e:PointerEvent<HTMLDivElement>){
    const rect=e.currentTarget.getBoundingClientRect();
    if(rect.width>0)setWipe(Math.round(Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width))*100));
  }
  const path=(id:string)=>`/observable/mesh-budget/${id}-${view}-${mode}.webp`;
  return (
    <section id="mesh-budget" tabIndex={-1} data-case-stop className={s.section} aria-labelledby="mesh-budget-title">
      <header className={s.header}><p className={s.tag}>SAE / 04 · {es?'PRESUPUESTO GEOMÉTRICO':'GEOMETRY BUDGET'}</p><h2 id="mesh-budget-title">{es?'¿Cuánto detalle necesita una cámara?':'How much detail does a camera need?'}</h2><p>{es?'Compara dos derivados de la misma cámara paramétrica. El modelo original queda intacto; cada imagen se renderizó desde la malla correspondiente, con luz, encuadre y escala iguales.':'Compare two derivatives of the same parametric camera. The original stays intact; each view was rendered from its own mesh with identical lighting, framing and scale.'}</p></header>
      <div className={s.deck}>
        <div className={s.inspector}>
          {display==='inspect'?<div data-mesh-tier={tier} data-mesh-view={view} data-mesh-mode={mode} data-mesh-display={display}><MeshInspect master={path('master')} candidate={path(tier)} es={es} point={point} onPoint={setPoint} size={size} onSize={setSize}/><div className={s.inspectPresets} role="group" aria-label={es?'Puntos de interés':'Inspection presets'}>{INSPECT_PRESETS.map(p=><button key={p.id} type="button" onClick={()=>{setView('close');setPoint({x:p.x,y:p.y});}}>{p.id==='lens'?(es?'Objetivo':'Lens'):p.id==='grip'?(es?'Estrías':'Grip'):(es?'Carcasa':'Housing')}</button>)}</div></div>:<div className={s.viz} data-mesh-tier={tier} data-mesh-view={view} data-mesh-mode={mode} data-mesh-display={display}
            onPointerDown={e=>{if(display==='wipe'&&e.button===0){e.currentTarget.setPointerCapture(e.pointerId);moveWipe(e);}}}
            onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))moveWipe(e);}}
            onPointerUp={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}}>
            <Image src={path('master')} alt={es?'Render de la malla maestra':'Render of the master mesh'} width={560} height={470} sizes="(max-width: 700px) 95vw, 650px" unoptimized className={display==='delta'?s.deltaBase:s.master}/>
            {display==='delta'?<>
              <MeshDeltaMap key={tier+view+mode} master={path('master')} candidate={path(tier)} threshold={threshold} es={es}/>
              <span className={s.deltaTag}>{es?'MAPA DE DIFERENCIAS':'DIFFERENCE MAP'} · Δ ≥ {threshold}</span>
            </>:<>
            <div className={s.reveal} style={{clipPath:`inset(0 ${100-wipe}% 0 0)`}}><Image src={path(tier)} alt="" aria-hidden width={560} height={470} sizes="(max-width: 700px) 95vw, 650px" unoptimized className={s.candidate}/></div>
            <span className={s.leftTag}>{es?'DERIVADO':'DERIVATIVE'} · {f(sample.triangles)}</span><span className={s.rightTag}>{es?'MAESTRO':'MASTER'} · {f(base.triangles)}</span>
            <div className={s.line} style={{left:`${wipe}%`}} aria-hidden><span>↔</span></div>
            </>}
          </div>}
          {display==='wipe'?<label className={s.wipe}><span>{es?'Arrastra para comparar':'Drag to compare'}</span><input aria-label={es?'Porcentaje visible del derivado':'Visible derivative percentage'} type="range" min="0" max="100" value={wipe} onChange={e=>setWipe(Number(e.target.value))}/><output>{wipe}%</output></label>:display==='delta'?<div className={s.deltaControls}><div className={s.deltaLegend}><span data-active={threshold===8}><i className={s.diffSmall}/>{es?'Leve':'Small'} 8–23</span><span data-active={threshold<=24}><i className={s.diffMedium}/>{es?'Media':'Medium'} 24–47</span><span><i className={s.diffLarge}/>{es?'Alta':'Large'} ≥48</span></div><div role="group" aria-label={es?'Umbral de diferencia':'Difference threshold'} className={s.deltaThresholds}>{MESH_DELTA_THRESHOLDS.map(v=><button key={v} type="button" aria-pressed={threshold===v} onClick={()=>setThreshold(v)}>≥{v}</button>)}</div><p>{es?'Máxima diferencia RGB de cada píxel (0–255). Incluye ruido de render y compresión; no es error geométrico.':'Maximum RGB difference per pixel (0–255). Includes render noise and compression; not geometry error.'}</p></div>:null}
          <div className={s.displayOptions} role="group" aria-label={es?'Tipo de comparación':'Comparison type'}><button type="button" aria-pressed={display==='wipe'} onClick={()=>setDisplay('wipe')}>{es?'Deslizar':'Split view'}</button><button type="button" aria-pressed={display==='delta'} onClick={()=>setDisplay('delta')}>{es?'Mapa de diferencias':'Difference map'}</button><button type="button" aria-pressed={display==='inspect'} onClick={()=>setDisplay('inspect')}>{es?'Lupa sincronizada':'Synced inspector'}</button></div>
          <div className={s.options}>
            <div role="group" aria-label={es?'Vista':'View'}><button type="button" aria-pressed={view==='overview'} onClick={()=>setView('overview')}>{es?'Completa':'Overview'}</button><button type="button" aria-pressed={view==='close'} onClick={()=>setView('close')}>{es?'Detalle':'Close-up'}</button></div>
            <div role="group" aria-label={es?'Acabado':'Finish'}><button type="button" aria-pressed={mode==='material'} onClick={()=>setMode('material')}>{es?'Material':'Material'}</button><button type="button" aria-pressed={mode==='topology'} onClick={()=>setMode('topology')}>{es?'Topología':'Topology'}</button></div>
          </div>
        </div>
        <div className={s.readout}>
          <div role="group" className={s.tiers} aria-label={es?'Nivel de detalle':'Level of detail'}>
          {(['balanced','compact'] as const).map(id=>{const v=record.variants.find(x=>x.id===id)!;return <button key={id} type="button" aria-pressed={tier===id} onClick={()=>setTier(id)}><span>{id==='balanced'?(es?'Equilibrado':'Balanced'):(es?'Compacto':'Compact')}</span><strong>{Math.round(100*v.targetRatio)}%</strong><small>{f(v.triangles)} {es?'triángulos':'triangles'}</small></button>})}
          </div>
          <div className={s.big} aria-live="polite"><span>{es?'REDUCCIÓN DE TRIÁNGULOS':'TRIANGLE REDUCTION'}</span><strong>−{f(reduction,1)}%</strong><div className={s.bar}><i style={{width:`${100-reduction}%`}}/></div><small>{f(sample.triangles)} / {f(base.triangles)}</small></div>
          <dl className={s.stats} aria-live="polite">
            <div><dt>{es?'Tamaño GLB local':'Local GLB size'}</dt><dd>{f(sample.sizeBytes/1024,1)} KiB</dd></div>
            <div><dt>{es?'Error superficial p95':'Surface deviation p95'}</dt><dd>{f(sample.surface.p95Mm,3)} mm</dd></div>
            <div><dt>{es?'Piezas conservadas':'Parts retained'}</dt><dd>{sample.parts}/7</dd></div>
            <div><dt>{es?'Mallas conservadas':'Meshes retained'}</dt><dd>{sample.meshCount}/29</dd></div>
          </dl>
          <p className={s.verdict} aria-live="polite">{tier==='balanced'?(es?'Conserva gran parte de la silueta y del relieve; ampliando la vista aparecen defectos locales.':'Keeps much of the silhouette and relief; local defects become visible in the close-up.'):(es?'La reducción agresiva elimina estrías y deforma bordes. Es un control de pérdida visible, no un nivel recomendado para primeros planos.':'Aggressive reduction removes ridges and distorts edges. A visible-loss control, not a recommended close-up level.')}</p>
          <p className={s.note}>{es?'El p95 es el percentil 95 de distancias muestreadas en ambos sentidos a la superficie de la malla correspondiente; no certifica un error máximo. Los cambios de normales y materiales se inspeccionan por separado.':'The p95 is the 95th percentile of bidirectional sampled distances to each matching mesh surface; it is not a certified maximum error. Normal and material changes are inspected separately.'}</p>
          <a href="/observable/mesh-budget/metrics.json" className={s.data}>{es?'Datos y alcance de la medición':'Measurement data and scope'} ↗</a>
        </div>
      </div>
    </section>
  );
}
