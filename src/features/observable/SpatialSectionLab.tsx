'use client';

import {useEffect,useRef,useState} from 'react';
import Image from 'next/image';
import data from '../../../public/observable/spatial-sections/meta.json';
import type {CaseLocale} from './caseRegistry';
import s from './SpatialSectionLab.module.css';
import {buildSectionProfile,type SectionProfile} from './sectionProfile';
import {SectionLengthProfile} from './SectionLengthProfile';

type Axis='x'|'y'|'z';
const palette=['#8bdcf0','#e9c58c','#d4e0eb','#a1a5ff','#ffad8e','#8bd9ba','#f0a9d4'];
const names={en:['Chassis','Top plate','Focus barrel','Optical assembly','Shutter','Dial','Viewfinder'],es:['Chasis','Cubierta superior','Barril de enfoque','Conjunto óptico','Disparador','Dial','Visor']};
const axes:Axis[]=['x','y','z'];
const coords=['X','Y','Z'];
const fmt=(n:number)=>n.toFixed(2);
const base='/observable/spatial-sections/';

export function SpatialSectionLab({locale}:{locale:CaseLocale}){
 const es=locale==='es';
 const [axis,setAxis]=useState<Axis>('x'),[index,setIndex]=useState(12),[selected,setSelected]=useState<number|null>(null),[enabled,setEnabled]=useState(false);
 const [loaded,setLoaded]=useState<Partial<Record<Axis,SectionProfile>>>({}),[failure,setFailure]=useState(false),[attempt,setAttempt]=useState(0);
 const cache=useRef<Partial<Record<Axis,SectionProfile>>>({});
 const spec=data.axes[axis],profile=loaded[axis],slices=profile?.rows,sample=slices?.[index]??spec.defaultSlice;
 const ready=!!slices,busy=enabled&&!ready&&!failure;
 useEffect(()=>{
   if(!enabled)return;
   if(cache.current[axis])return;
   const abort=new AbortController();
   fetch(base+axis+'.json',{signal:abort.signal}).then(response=>{if(!response.ok)throw new Error('slice data');return response.json() as Promise<unknown>}).then(rows=>{
     const nextProfile=buildSectionProfile(rows,data.axes[axis].count,data.components.length);
     const a=axes.indexOf(axis);if(nextProfile.positionsMm[0]<=data.boundsMm[0][a]||nextProfile.positionsMm.at(-1)!>=data.boundsMm[1][a]||nextProfile.rows.some(r=>r.crossingTriangles>data.triangles))throw new Error('slice bounds');
     if(abort.signal.aborted)return;cache.current[axis]=nextProfile;setLoaded(old=>({...old,[axis]:nextProfile}));
   }).catch(error=>{if(error.name!=='AbortError'&&!abort.signal.aborted)setFailure(true)});
   return()=>abort.abort();
 },[axis,enabled,attempt]);
 const reset=()=>{setIndex(spec.defaultIndex);setSelected(null)};
 const choose=(next:Axis)=>{setAxis(next);setIndex(data.axes[next].defaultIndex);setSelected(null);setFailure(false)};
 const [u,v]=spec.projectedAxes;
 const lo=data.boundsMm[0],hi=data.boundsMm[1],cx=(lo[u]+hi[u])/2,cy=-(lo[v]+hi[v])/2;
 const box=[cx-87,cy-66,174,132];
 const a=axes.indexOf(axis),f=(sample.positionMm-lo[a])/(hi[a]-lo[a]),px=(spec.locatorMin[0]+f*(spec.locatorMax[0]-spec.locatorMin[0]))*100,py=(spec.locatorMin[1]+f*(spec.locatorMax[1]-spec.locatorMin[1]))*100;
 const present=sample.counts.filter(n=>n>0).length;
 const totalLength=sample.lengthsMm.reduce((sum,n)=>sum+n,0);
 const offsetLength=selected===null?totalLength:sample.lengthsMm[selected];
 return <section id="spatial-sections" tabIndex={-1} data-case-stop className={s.shell} aria-labelledby="section-title" data-section-axis={axis} data-section-index={index} data-section-ready={ready}>
   <header className={s.head}><div><p className={s.tag}>SAE / {es?'GEOMETRÍA COMPUTACIONAL':'COMPUTATIONAL GEOMETRY'}</p><h2 id="section-title">{es?'El interior de la malla.':'Inside the mesh.'}</h2><p>{es?'Mové un plano a través de la cámara. Cada línea nace de la intersección real de un triángulo con ese plano; el archivo GLB permanece intacto.':'Move a plane through the camera. Every line comes from an actual triangle-plane intersection; the GLB remains unchanged.'}</p></div><span className={s.badge}>75 {es?'SECCIONES MÉTRICAS':'METRIC SECTIONS'}</span></header>
   <fieldset className={s.axes}><legend>{es?'Eje normal al plano':'Plane normal axis'}</legend>{axes.map(key=><button type="button" key={key} aria-pressed={axis===key} onClick={()=>choose(key)}><b>{key.toUpperCase()}</b><span>{key==='x'?(es?'Longitudinal':'Longitudinal'):key==='y'?(es?'Horizontal':'Horizontal'):(es?'Transversal':'Cross-section')}</span></button>)}</fieldset>
   <div className={s.deck}>
     <div className={s.stage}>
       <div className={s.stageHead}><span>{es?'CORTE VECTORIAL · ESCALA REAL':'VECTOR SECTION · METRIC SCALE'}</span><strong>{axis.toUpperCase()} = {fmt(sample.positionMm)} mm</strong></div>
       <svg viewBox={box.join(' ')} className={s.plot} role="img" aria-label={es?`Sección ${axis.toUpperCase()} de ${fmt(sample.positionMm)} mm con ${present} conjuntos visibles`:`${axis.toUpperCase()} section at ${fmt(sample.positionMm)} mm, ${present} assemblies visible`}>
         <defs><pattern id="sectionMeshGrid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0 H0 V10" fill="none" stroke="#789fb9" strokeOpacity=".18" strokeWidth=".20"/></pattern><radialGradient id="sectionMeshBackdrop"><stop stopColor="#192e40"/><stop offset="1" stopColor="#09131e"/></radialGradient></defs>
         <rect x={box[0]} y={box[1]} width={box[2]} height={box[3]} fill="url(#sectionMeshBackdrop)"/>
         <rect x={box[0]} y={box[1]} width={box[2]} height={box[3]} fill="url(#sectionMeshGrid)"/>
         <rect x={lo[u]} y={-hi[v]} width={hi[u]-lo[u]} height={hi[v]-lo[v]} className={s.bounds}/>
         <path d={`M${box[0]+5} 0H${box[0]+box[2]-5}M0 ${box[1]+5}V${box[1]+box[3]-5}`} className={s.origin}/>
         {sample.paths.map((path,i)=>path&&<g key={data.components[i]} opacity={selected===null||selected===i?1:.10}><path d={path} stroke={palette[i]} strokeWidth="2.4" strokeOpacity=".16" vectorEffect="non-scaling-stroke" fill="none"/><path data-section-path={data.components[i]} d={path} stroke={palette[i]} strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" fill="none"/></g>)}
         <g className={s.scale}><path d={`M${box[0]+6} ${box[1]+box[3]-8}H${box[0]+26}m-20 -1.5v3m20 -3v3`} fill="none" stroke="#d4e5ee" strokeWidth=".42"/><text x={box[0]+6} y={box[1]+box[3]-10.5}>20 mm</text><text x={box[0]+box[2]-7} y={box[1]+box[3]-7} textAnchor="end">{coords[u]} ↔ · {coords[v]} ↑</text></g>
       </svg>
       <div className={s.rangeLabel}><label htmlFor="section-position">{es?'Posición del plano':'Plane position'}</label><output>{index+1} / 25</output></div>
       <input id="section-position" type="range" min={0} max={24} step={1} value={index} aria-valuetext={`${fmt(sample.positionMm)} mm · ${fmt(offsetLength)} mm`} onChange={event=>setIndex(Number(event.target.value))} disabled={!ready} />
       <div className={s.rangeEnds}><span>{fmt(slices?.[0]?.positionMm??(lo[a]+.02*(hi[a]-lo[a])))} mm</span><span>{fmt(slices?.[24]?.positionMm??(lo[a]+.98*(hi[a]-lo[a])))} mm</span></div>
       <div className={s.load}><button type="button" onClick={()=>{if(failure){setFailure(false);setAttempt(n=>n+1)}else setEnabled(true)}} disabled={ready||busy}>{ready?(es?'Escaneo disponible':'Scan available'):busy?(es?'Cargando secciones…':'Loading sections…'):failure?(es?'Reintentar carga':'Retry load'):(es?'Activar escaneo':'Activate scan')}</button><button type="button" onClick={reset}>{es?'Centrar plano':'Centre plane'}</button></div>
       <SectionLengthProfile profile={profile} index={index} selected={selected} locale={locale} names={names[locale]} palette={palette} onSelect={setIndex} onSelectComponent={setSelected} defaultTotal={offsetLength}/>
     </div>
     <aside className={s.readout}>
       <div className={s.locator}><Image src={base+spec.view+'.webp'} width={720} height={480} alt={es?'Vista ortográfica renderizada de la cámara original':'Orthographic render of the original camera'} unoptimized loading="lazy"/><div className={s.plane} data-direction={axis==='y'?'horizontal':'vertical'} style={axis==='y'?{top:`${py}%`}:{left:`${px}%`}}><span>{axis.toUpperCase()}</span></div><span className={s.locatorLabel}>{es?'LOCALIZADOR · RENDER CYCLES':'LOCATOR · CYCLES RENDER'}</span></div>
       <dl className={s.metrics}><div><dt>{es?'Conjuntos cortados':'Intersected assemblies'}</dt><dd>{present} / 7</dd></div><div><dt>{es?'Triángulos cruzados':'Crossed triangles'}</dt><dd>{sample.crossingTriangles.toLocaleString(locale)}</dd></div></dl>
       <p className={s.legendTitle}>{es?'Aislar contornos':'Isolate contours'}</p>
       <button className={s.all} type="button" aria-pressed={selected===null} onClick={()=>setSelected(null)}>{es?'Todos los conjuntos':'All assemblies'}</button>
       <div className={s.parts}>{data.components.map((k,i)=><button key={k} type="button" aria-pressed={selected===i} disabled={profile?!profile.componentMm[i].some(v=>v>0):!sample.counts[i]} onClick={()=>setSelected(selected===i?null:i)}><i style={{background:palette[i]}}/><span>{names[locale][i]}</span><b>{sample.counts[i].toLocaleString(locale)}</b></button>)}</div>
       <p className={s.note} aria-live="polite">{failure?(es?'No se pudieron cargar los cortes. La sección central sigue visible.':'Could not load sections. Central section remains visible.'):(es?'Cantidad de segmentos visibles tras unir aristas duplicadas. El perfil usa la longitud original, antes del redondeo y deduplicación.':'Visible segment count after merging duplicate edges. The profile uses the original length, before rounding and deduplication.')}</p>
     </aside>
   </div>
   <p className={s.foot}>{es?'Secciones de una superficie triangular, no tomografía ni volumen sólido. 25 posiciones interiores por eje; coordenadas redondeadas a 0,01 mm. Sin otra escena WebGL.':'Triangular surface sections, not tomography or a solid volume. 25 interior positions per axis; coordinates rounded to 0.01 mm. No additional WebGL scene.'} <a href="/observable/spatial.glb" download>{es?'GLB original':'Original GLB'} ↗</a></p>
 </section>
}
