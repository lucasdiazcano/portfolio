'use client';

import {useId,useRef,useState} from 'react';
import {SHOTS} from './documentaryEdit';
import {STILL,RATIOS,frameCrop,areaKept,SUBJECTS,regionCoverage,meanCoverage,bestSubjectCrop,fullFramePlacement,type Ratio} from './documentaryFraming';
import s from './DocumentaryFramingLab.module.css';

const timecode=(t:number)=>[Math.floor(t/60),t%60,0].map(n=>String(n).padStart(2,'0')).join(':');
export function DocumentaryFramingLab({locale}:{locale:'es'|'en'}){
 const es=locale==='es',l=es?1:0,id=useId();
 const [current,setCurrent]=useState<string>('eye');
 const [ratio,setRatio]=useState<Ratio>('9:16');
 const [center,setCenter]=useState({x:STILL.width/2,y:STILL.height/2});
 const [guides,setGuides]=useState(true);
 const [guideSubjects,setGuideSubjects]=useState(true);
 const [fit,setFit]=useState(false);
 const [status,setStatus]=useState('');
 const picture=useRef<HTMLImageElement>(null);
 const shot=SHOTS.find(q=>q.id===current)!;
 const path='/demos/editor/shot-'+shot.at+'.webp';
 const crop=frameCrop(ratio,center.x,center.y);
 const subjects=SUBJECTS[shot.id], placement=fullFramePlacement(crop);
 const full={x:0,y:0,width:STILL.width,height:STILL.height};
 const visible=fit?full:crop;
 const retained=meanCoverage(visible,subjects);
 const best=bestSubjectCrop(ratio,subjects), bestRetention=meanCoverage(best,subjects);
 const bestFrame=()=>{setCenter({x:best.x+best.width/2,y:best.y+best.height/2});setFit(false);setStatus('');};
 const left=100*crop.x/STILL.width,top=100*crop.y/STILL.height,width=100*crop.width/STILL.width,height=100*crop.height/STILL.height;
 const place=(e:React.PointerEvent<HTMLDivElement>)=>{
  if(fit)return;
  const rect=e.currentTarget.getBoundingClientRect();
  setCenter({x:(e.clientX-rect.left)*STILL.width/rect.width,y:(e.clientY-rect.top)*STILL.height/rect.height});
  setStatus('');
 };
 const reset=()=>{setCenter({x:STILL.width/2,y:STILL.height/2});setStatus('');};
 const exportFrame=()=>{
  const img=picture.current;
  if(!img?.complete||img.naturalWidth!==STILL.width||img.naturalHeight!==STILL.height){setStatus(es?'Esperá a que se cargue el fotograma.':'Wait for the still to load.');return;}
  try{
   const canvas=document.createElement('canvas');canvas.width=crop.width;canvas.height=crop.height;
   const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
   if(fit){ctx.fillStyle='#080e18';ctx.fillRect(0,0,crop.width,crop.height);ctx.drawImage(img,0,0,STILL.width,STILL.height,placement.x,placement.y,placement.width,placement.height);}
   else ctx.drawImage(img,crop.x,crop.y,crop.width,crop.height,0,0,crop.width,crop.height);
   canvas.toBlob(blob=>{if(!blob){setStatus(es?'No se pudo exportar.':'Could not export.');return;}
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='perception-'+shot.id+'-'+ratio.replace(':','x')+(fit?'-fit':'')+'.png';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);setStatus(es?'Fotograma PNG exportado.':'PNG still exported.');
   },'image/png');
  }catch{setStatus(es?'No se pudo exportar.':'Could not export.');}
 };
 return <section id="framing-lab" tabIndex={-1} data-case-stop data-framing-lab data-crop={JSON.stringify(crop)} data-framing-mode={fit?'fit':'crop'} aria-labelledby={id+'title'} className={s.lab}>
  <header className={s.header}><div><p className={s.kicker}>04 / {es?'FORMATO DE ENTREGA':'DELIVERY FORMAT'}</p>
   <h4 id={id+'title'}>{es?'Una escena, otro encuadre.':'One scene, another frame.'}</h4>
   <p>{es?'Reencuadrá fotogramas reales de Perception para pantallas verticales. La máscara revela qué queda fuera; movela para decidir qué conservar.':'Reframe actual Perception stills for vertical screens. The matte shows what is excluded; move it to choose what stays.'}</p></div><span className={s.stamp}>SOURCE STILL<br/>960 × 540</span></header>
  <div className={s.toolbar}><div role="group" aria-label={es?'Relación de aspecto':'Aspect ratio'} className={s.ratios}>
   {(Object.keys(RATIOS) as Ratio[]).map(r=><button key={r} type="button" aria-pressed={r===ratio} onClick={()=>{setRatio(r);reset();}}>{r}</button>)}
   </div><button type="button" aria-pressed={guides} onClick={()=>setGuides(v=>!v)}>{es?'Guías':'Guides'} {guides?'✓':'○'}</button>
   <button type="button" onClick={()=>{reset();setFit(false);}}>{es?'Centrar':'Center'}</button>
   <button type="button" aria-pressed={guideSubjects} onClick={()=>setGuideSubjects(v=>!v)}>{es?'Motivos':'Motifs'} {guideSubjects?'✓':'○'}</button>
   <button type="button" data-optimize-framing onClick={bestFrame}>{es?'Optimizar recorte':'Optimize crop'}</button>
   <button type="button" data-fit-framing aria-pressed={fit} onClick={()=>{setFit(v=>!v);setStatus('');}}>{es?'Encuadre completo':'Fit full frame'}</button></div>
  <div className={s.bench}>
   <div className={s.source}>
    <div className={s.bar}><span>01 / {es?'ORIGINAL':'SOURCE'}</span><strong>{timecode(shot.at)} · 24 FPS</strong></div>
    <div className={s.view} onPointerDown={e=>{if(e.pointerType==='mouse'&&e.button!==0)return;e.currentTarget.setPointerCapture(e.pointerId);place(e);}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))place(e);}}>
     {/* eslint-disable-next-line @next/next/no-img-element -- exact local source pixels for export */}
     <img ref={picture} src={path} alt={shot.title[l]} width={STILL.width} height={STILL.height} draggable={false} />
     {!fit&&<div className={s.matte} style={{left:left+'%',top:top+'%',width:width+'%',height:height+'%'}} aria-hidden="true">{guides&&<span className={s.grid}/>}<i className={s.corner} /><i className={s.corner}/><i className={s.corner}/><i className={s.corner}/></div>}
     {guideSubjects&&subjects.map((r,i)=><div key={r.id} className={s.subject} data-complete={regionCoverage(visible,r)>=1-1e-9} style={{left:100*r.x/STILL.width+'%',top:100*r.y/STILL.height+'%',width:100*r.width/STILL.width+'%',height:100*r.height/STILL.height+'%'}} aria-hidden="true"><span>{i+1}</span></div>)}
    </div>
    <div className={s.controls}>
     <label htmlFor={id+'x'}>X <output>{fit?"—":crop.x+" px"}</output></label><input id={id+'x'} type="range" aria-label={es?'Posición horizontal':'Horizontal position'} min={0} max={STILL.width-crop.width} step={1} disabled={fit||crop.width===STILL.width} value={crop.x} onChange={e=>{setCenter(v=>({...v,x:Number(e.target.value)+crop.width/2}));setStatus('');}}/>
     <label htmlFor={id+'y'}>Y <output>{fit?"—":crop.y+" px"}</output></label><input id={id+'y'} type="range" aria-label={es?'Posición vertical':'Vertical position'} min={0} max={STILL.height-crop.height} step={1} disabled={fit||crop.height===STILL.height} value={crop.y} onChange={e=>{setCenter(v=>({...v,y:Number(e.target.value)+crop.height/2}));setStatus('');}}/>
    </div>
   </div>
   <div className={s.output}>
    <div className={s.bar}><span>02 / {es?'ENCUADRE':'REFRAME'}</span><strong>{ratio}</strong></div>
    <div className={s.projection}><div className={s.frame} style={{aspectRatio:crop.width+'/'+crop.height,width:Math.min(100,49*crop.width/crop.height/0.5625)+'%'}}>
     {/* eslint-disable-next-line @next/next/no-img-element -- actual crop, no generated replacement */}
     <img src={path} alt={es?'Vista del recorte seleccionado':'Selected crop preview'} width={STILL.width} height={STILL.height} draggable={false} style={fit?{width:100*placement.width/crop.width+'%',height:100*placement.height/crop.height+'%',left:100*placement.x/crop.width+'%',top:100*placement.y/crop.height+'%'}:{width:100*STILL.width/crop.width+'%',height:100*STILL.height/crop.height+'%',left:-100*crop.x/crop.width+'%',top:-100*crop.y/crop.height+'%'}}/>
     {guides&&<span className={s.grid} aria-hidden="true"/>}
    </div></div>
    <div className={s.readout}><div><span>{es?'DIMENSIONES':'DIMENSIONS'}</span><strong>{crop.width} × {crop.height}</strong></div><div><span>{es?'ÁREA FUENTE INCLUIDA':'SOURCE AREA INCLUDED'}</span><strong>{(fit?100:areaKept(crop)).toFixed(1)}%</strong></div><div className={s.area} aria-hidden="true"><i style={{width:(fit?100:areaKept(crop))+'%'}}/></div></div>
   </div>
  </div>
  <div className={s.subjectPanel} data-subject-retention={retained.toFixed(6)} data-best-retention={bestRetention.toFixed(6)}>
   <div className={s.subjectHead}><div><p className={s.kicker}>{es?'CONTROL DE COMPOSICIÓN':'COMPOSITION CHECK'}</p><h5>{es?'¿Qué información queda?':'What information stays?'}</h5></div><strong aria-live="polite">{(retained*100).toFixed(1)}<small>%</small></strong></div>
   <p className={s.subjectSummary}>{es?'Retención media de las zonas marcadas, con el mismo peso para cada motivo.':'Mean coverage of marked regions, with equal weight for each motif.'} {fit?(es?'El cuadro completo entra con bandas y a menor escala: los detalles finos pueden perder legibilidad.':'The full frame fits with padding at reduced scale: fine details may become less legible.'):(bestRetention<1-1e-9?(es?'Ningún recorte de este formato conserva todos los motivos. Probá el encuadre completo.':'No crop at this ratio retains every motif. Try fitting the full frame.'):(es?'Existe un recorte que conserva todos los motivos.':'A crop can preserve every motif.'))}</p>
   <ul>{subjects.map((r,i)=>{const value=regionCoverage(visible,r);return <li key={r.id}><span className={s.subjectNumber}>{i+1}</span><span>{r.label[l]}</span><div className={s.subjectMeter} aria-hidden="true"><i style={{width:value*100+'%'}} data-complete={value>=1-1e-9}/></div><strong>{(value*100).toFixed(0)}%</strong></li>})}</ul>
   <p className={s.subjectFoot}>{es?'Zonas editoriales anotadas a mano sobre este fotograma; no detección automática ni medida de calidad estética.':'Hand-marked editorial regions of this still; not automatic detection or an aesthetic quality score.'}</p>
  </div>
  <div className={s.reel} role="group" aria-label={es?'Fotogramas de referencia':'Reference stills'}>{SHOTS.map(q=><button key={q.id} type="button" aria-pressed={q.id===current} onClick={()=>{setCurrent(q.id);reset();setFit(false);}}>
   {/* eslint-disable-next-line @next/next/no-img-element -- same eight existing public stills */}
   <img src={'/demos/editor/shot-'+q.at+'.webp'} width={960} height={540} alt="" loading="lazy"/><span>{timecode(q.at)}</span><b>{q.title[l]}</b></button>)}</div>
  <footer className={s.footer}><p>{es?'Recorte o ajuste completo de un fotograma del máster público. No es un nuevo montaje vertical, no reconstruye información fuera del cuadro ni modifica el EDL de arriba.':'Crop or full-frame fit of a public master still, not a new vertical edit. Does not reconstruct off-screen detail or modify the edit above.'}</p><button type="button" onClick={exportFrame}>{es?'Exportar PNG ↓':'Export PNG ↓'}</button></footer>
  <p className={s.status} role="status">{status}</p>
 </section>;
}
