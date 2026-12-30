'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import {SPATIAL_REFLECTION_DEFAULT,type SpatialReflectionControls} from './spatialReflection';
import {SPATIAL_STUDIO_DEFAULT} from './spatialStudio';
import { spatialComponents, type SpatialComponent } from './spatialAssembly';
import { Exhibit } from './Exhibit';
import { SpatialSectionLab } from './SpatialSectionLab';
import { FeatureEdgeLab } from './FeatureEdgeLab';
import { LensBench } from './LensBench';
import { MeshBudgetLab } from './MeshBudgetLab';
import { MaterialLightLab } from './MaterialLightLab';
import { LightFieldFocusLab } from './LightFieldFocusLab';
import { FocusRackLab } from './FocusRackLab';
import { PerspectiveLab } from './PerspectiveLab';
import { TextureFilterLab } from './TextureFilterLab';
import { SurfaceReliefLab } from './SurfaceReliefLab';
import validation from './generated/spatialValidation.json';
import type { CaseLocale } from './caseRegistry';
import s from './Observable.module.css';
import e from './SpatialScan.module.css';

const assemblyLabels: Record<SpatialComponent,{en:string;es:string}>={Body:{en:'Chassis and grip',es:'Chasis y empuñadura'},TopPlate:{en:'Titanium upper shell',es:'Cubierta de titanio'},LensBarrel:{en:'Focus barrel',es:'Barril de enfoque'},LensGlass:{en:'Optical assembly',es:'Conjunto óptico'},ShutterButton:{en:'Shutter release',es:'Disparador'},Dial:{en:'Exposure dial',es:'Dial de exposición'},Viewfinder:{en:'Viewfinder',es:'Visor'}};
const modes = [
  { name:'material', es:'Materiales', en:'Materials', detailEs:'Nueve acabados PBR: titanio, aluminio anodizado, goma y recubrimientos ópticos.', detailEn:'Nine PBR finishes: titanium, anodised aluminium, rubber and optical coatings.' },
  { name:'topology', es:'Topología', en:'Topology', detailEs:'Aristas triangulares reales del GLB, no una malla decorativa.', detailEn:'Actual triangular edges from the GLB, not a decorative grid.' },
  { name:'components', es:'Componentes', en:'Components', detailEs:'Las siete piezas se separan temporalmente para inspección; el archivo original no cambia.', detailEn:'Seven parts separate temporarily for inspection; the source asset is unchanged.' },
  { name:'bounds', es:'Validación', en:'Validation', detailEs:'Caja métrica según los vértices del activo: 140 × 95 × 80,8 mm.', detailEn:'Metric bounding box from the asset vertices: 140 × 95 × 80.8 mm.' },
] as const;

export function SpatialScan({locale,intro,navigation}:{locale:CaseLocale;intro:ReactNode;navigation?:Readonly<Record<string,ReactNode>>}) {
  const es=locale==='es',[stage,setStage]=useState(0),mode=modes[stage];
  const [separation,setSeparation]=useState(100),[isolated,setIsolated]=useState<SpatialComponent|null>(null),[ready,setReady]=useState(false);
  const [studio,setStudio]=useState(false),[studioControls,setStudioControls]=useState(SPATIAL_STUDIO_DEFAULT);
  const [reflection,setReflection]=useState(false),[reflectionControls,setReflectionControls]=useState(SPATIAL_REFLECTION_DEFAULT);
  const visual=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const host=visual.current;
    if(!host)return;
    let mounted=true,lastReady=false;
    const update=()=>{
      const live=host.querySelector('[data-observable="spatial"]')?.getAttribute('data-observable-ready')==='true';
      if(mounted&&live!==lastReady){lastReady=live;setReady(live);}
    };
    const observer=new MutationObserver(update);
    observer.observe(host,{subtree:true,childList:true,attributes:true,attributeFilter:['data-observable-ready']});
    queueMicrotask(update);
    return ()=>{mounted=false;observer.disconnect();};
  },[]);
  const chooseStage=(next:number)=>{setStage(next);if(next!==2)setIsolated(null);if(next!==0){setStudio(false);setReflection(false);}};
  const activePart=isolated?assemblyLabels[isolated][locale]:(es?'Todos los conjuntos':'All assemblies');
  const selectedCount=isolated?validation.componentTriangles[isolated]:validation.triangles;
  const partPoster=stage===2&&isolated?'/observable/spatial/parts/'+isolated+'.webp':null;
  return <section className={e.section} aria-labelledby="spatial-scanner-title" id="spatial-scanner" data-observable-panel data-stage={stage} data-assembly-separation={stage===2?separation:0} data-assembly-isolated={stage===2?(isolated??'all'):'all'} data-reflection-enabled={stage===0&&reflection&&ready&&!studio} data-reflection-bands={reflectionControls.bands} data-reflection-axis={reflectionControls.axis} data-reflection-normal={reflectionControls.normal} data-studio-enabled={stage===0&&studio&&ready&&!reflection} data-studio-azimuth={studioControls.azimuth} data-studio-elevation={studioControls.elevation} data-studio-roughness={Math.round(studioControls.roughness*100)}>
    <header className={`${s.detailHero} ${e.hero}`}>
      {intro}
      <div className={e.visual} ref={visual}>
        <Exhibit id="spatial" view="case" poster={partPoster??('/observable/spatial/'+mode.name+'.webp')} />
        <div className={e.modeControls}>
          {stage===0&&<div className={`${e.assemblyControls} ${e.studioControls}`} aria-label={es?'Estudio de iluminación 3D':'Live 3D lighting studio'}>
            <div className={e.controlHead}><span className={s.codex}>SAE / {es?'ESTUDIO DE MATERIAL':'MATERIAL STUDIO'}</span><span className={e.liveStatus} data-live={ready}>{ready?(es?'3D activo':'Live 3D'):(es?'Render estático':'Static render')}</span></div>
            <div className={e.diagnosticSwitch}><button type="button" className={e.studioButton} aria-pressed={studio&&ready} disabled={!ready} onClick={()=>{setStudio(v=>!v);setReflection(false)}}>{studio&&ready?(es?'Salir del estudio':'Exit studio'):(es?'Activar estudio 3D':'Enable 3D studio')}</button>
            <button type="button" className={e.studioButton} aria-pressed={reflection&&ready} aria-disabled={!ready} onClick={()=>{if(!ready)return;setReflection(v=>!v);setStudio(false)}}>{reflection&&ready?(es?'Salir de las líneas de reflexión':'Exit reflection lines'):(es?'Inspeccionar líneas de reflexión':'Inspect reflection lines')}</button></div>
            {!ready?<p className={e.staticNotice}>{es?'La iluminación continua requiere WebGL2.':'Continuous lighting requires WebGL2.'} <a href="#material-light">{es?'Compará los renders sin 3D.':'Compare the offline renders.'}</a> {es?'Para geometría sin WebGL2:':'For geometry without WebGL2:'} <a href="#feature-edge-lab">{es?'aristas calculadas':'computed feature edges'}</a>.</p>:reflection?<>
            <p className={e.staticNotice}>{es?'Patrón fijo respecto de la cámara: las líneas revelan cambios de las normales al girar el modelo. No representa su acabado real.':'Camera-fixed pattern: the lines reveal normal changes as you rotate the model. It is not the actual surface finish.'}</p>
            <div className={e.reflectionControls}><label>{es?'Pares de franjas':'Stripe pairs'}<select id="reflection-bands" value={reflectionControls.bands} onChange={event=>setReflectionControls(old=>({...old,bands:Number(event.target.value) as SpatialReflectionControls['bands']}))}>{[4,8,16].map(n=><option key={n} value={n}>{n}</option>)}</select></label><label>{es?'Normales':'Normals'}<select id="reflection-normal" value={reflectionControls.normal} onChange={event=>setReflectionControls(old=>({...old,normal:event.target.value as SpatialReflectionControls['normal']}))}><option value="smooth">{es?'Interpoladas GLB':'Interpolated GLB'}</option><option value="facet">{es?'Por triángulo':'Per triangle'}</option></select></label><div className={e.reflectionAxis}><label className={e.separationLabel} htmlFor="reflection-axis"><span>{es?'Eje de las franjas':'Stripe axis'}</span><output>{reflectionControls.axis}°</output></label><input className={e.separationSlider} id="reflection-axis" type="range" min="0" max="180" step="1" value={reflectionControls.axis} onChange={event=>setReflectionControls(old=>({...old,axis:Number(event.target.value)}))}/></div></div><button type="button" className={e.studioButton} onClick={()=>setReflectionControls(SPATIAL_REFLECTION_DEFAULT)}>{es?'Restablecer patrón':'Reset pattern'}</button><p className={e.staticNotice}>{es?'Compará normales interpoladas y planas. Es un diagnóstico de la malla, no una certificación CAD G2.':'Compare interpolated and planar normals. This is a mesh diagnostic, not CAD G2 certification.'}</p></>:studio?<><p className={e.staticNotice}>{es?'Luz direccional relativa a la cámara. Solo cambia la rugosidad de la cubierta. Podés girar el modelo manualmente.':'Camera-relative directional light. Only the top shell changes roughness. Rotate the model manually.'}</p>
            <div className={e.studioSliders}>{([{key:'azimuth',es:'Azimut de luz',en:'Light azimuth',min:-180,max:180,step:1,unit:'°'},{key:'elevation',es:'Elevación de luz',en:'Light elevation',min:15,max:75,step:1,unit:'°'},{key:'roughness',es:'Rugosidad del titanio',en:'Titanium roughness',min:.15,max:.85,step:.01,unit:''}] as const).map(v=><div key={v.key} className={e.studioSlider}><label className={e.separationLabel} htmlFor={'studio-'+v.key}><span>{v[locale]}</span><output htmlFor={'studio-'+v.key}>{studioControls[v.key].toFixed(v.key==='roughness'?2:0)}{v.unit}</output></label><input className={e.separationSlider} id={'studio-'+v.key} type="range" min={v.min} max={v.max} step={v.step} value={studioControls[v.key]} onChange={event=>setStudioControls(old=>({...old,[v.key]:Number(event.target.value)}))}/></div>)}</div>
            <button type="button" className={e.studioButton} onClick={()=>setStudioControls(SPATIAL_STUDIO_DEFAULT)}>{es?'Restablecer luz y rugosidad':'Reset light and roughness'}</button><p className={e.staticNotice}>{es?'PBR ilustrativo; no es medición ni render Cycles.':'Illustrative PBR; not a material measurement or Cycles render.'}</p></>:<p className={e.staticNotice}>{es?'Inspeccioná el acabado del titanio bajo una luz controlada sin cambiar la malla.':'Examine the titanium finish under controlled lighting without changing the mesh.'}</p>}
          </div>}
          <p className={s.codex}>{es?'VISTAS DEL MISMO ACTIVO':'VIEWS OF THE SAME ASSET'}</p>
          <ol className={e.modes}>{modes.map((m,i)=><li key={m.name}><button type="button" aria-pressed={stage===i} onClick={()=>chooseStage(i)}><span>0{i+1}</span>{m[locale]}</button></li>)}</ol>
          <p className={e.modeDescription} aria-live="polite">{es?mode.detailEs:mode.detailEn}</p>
          {stage===2&&<div className={e.assemblyControls} aria-label={es?'Inspector de conjuntos 3D':'3D assembly inspector'}>
            <div className={e.controlHead}><span className={s.codex}>SAE / {es?'DESPIECE INTERACTIVO':'INTERACTIVE ASSEMBLY'}</span><span className={e.liveStatus} data-live={ready}>{ready?(es?'3D activo':'Live 3D'):(es?'Atlas renderizado':'Rendered atlas')}</span></div>
            <label htmlFor="spatial-separation" className={e.separationLabel}><span>{es?'Separación de conjuntos':'Assembly separation'}</span><output htmlFor="spatial-separation">{separation}%</output></label>
            <input id="spatial-separation" className={e.separationSlider} type="range" min={0} max={100} step={1} value={separation} disabled={!ready} onChange={event=>setSeparation(Number(event.target.value))}/>
            <div className={e.rangeEnds}><span>{es?'Ensamblado':'Assembled'}</span><span>{es?'Vista explotada':'Exploded'}</span></div>
            <fieldset className={e.partPicker}>
              <legend>{es?'Aislar un conjunto':'Isolate an assembly'}</legend>
              <div className={e.partGrid}>
                <button type="button" data-assembly-part="all" aria-pressed={isolated===null} onClick={()=>setIsolated(null)}>{es?'Mostrar todos':'Show all'}</button>
                {spatialComponents.map(name=><button type="button" key={name} data-assembly-part={name} aria-pressed={isolated===name} onClick={()=>setIsolated(name)}>{assemblyLabels[name][locale]}</button>)}
              </div>
            </fieldset>
            <div className={e.partReadout} aria-live="polite"><span>{activePart}</span><strong data-assembly-triangles={selectedCount}>{selectedCount.toLocaleString(locale)} {es?'triángulos':'triangles'}</strong></div>
            {!ready&&<p className={e.staticNotice}>{es?'Elegí un conjunto para ver su render real. Solo la separación continua requiere 3D activo; las piezas tienen encuadres independientes, no escala común.':'Select an assembly to see its actual render. Continuous separation requires live 3D; each part is framed independently, not to a common scale.'}</p>}
          </div>}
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
      <ol className={e.assemblyList}>{spatialComponents.map((name,i)=>{
        const count=validation.componentTriangles[name];
        return <li key={name}><span className={e.index}>0{i+1}</span><a className={e.partReference} href={'/observable/spatial/parts/'+name+'.webp'}>{assemblyLabels[name][locale]} <span aria-hidden="true">↗</span></a><span className={e.meter} aria-hidden="true"><i style={{width:(100*count/validation.triangles)+'%'}}/></span><span className={e.triangles}>{count.toLocaleString(locale)}</span></li>;
      })}</ol>
    </div>
    {navigation?.["spatial-scanner-title"]}
    <FeatureEdgeLab locale={locale}/>
    {navigation?.["feature-edge-lab"]}
    <SpatialSectionLab locale={locale}/>
    {navigation?.["spatial-sections"]}
    <LensBench locale={locale} beforeTwoPoint={navigation?.["lens-bench"]}/>
    {navigation?.["two-point-diffraction"]}
    <MeshBudgetLab locale={locale}/>
    {navigation?.["mesh-budget"]}
    <MaterialLightLab locale={locale} beforeRelight={navigation?.["material-light"]}/>
    {navigation?.["scene-linear-relight"]}
    <FocusRackLab locale={locale}/><LightFieldFocusLab locale={locale}/>
    {navigation?.["focus-rack"]}
    <PerspectiveLab locale={locale}/>
    {navigation?.["perspective-lab"]}
    <TextureFilterLab locale={locale}/>
    {navigation?.["texture-filtering"]}
    <SurfaceReliefLab locale={locale}/>
    {navigation?.["surface-relief"]}
  </section>;
}
