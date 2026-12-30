'use client';
import {useId,useState,type MouseEvent as ReactMouseEvent} from 'react';
import Image from 'next/image';
import type {Clip} from './documentaryEdit';
import {SHOTS} from './documentaryEdit';
import meta from './audioScopeEvidence.json';
import microscope from './audioMicroscopeEvidence.json';
import {AudioSpectrumMicroscope} from './AudioSpectrumMicroscope';
import {frequencyRow,clampIndex,ROWS} from './audioMicroscope';
import {clampSourceCursor,activeCue,relativePosition,overlapCue,sourceTimeLabel} from './audioScope';
import s from './DocumentaryAudioScope.module.css';

type Props={locale:'es'|'en';clip:Clip;playhead:number|null;onPlayFrom:(at:number)=>void;onStop:()=>void};
export function DocumentaryAudioScope(props:Props){
 const [open,setOpen]=useState(false);
 return <section className={s.root} aria-label={props.locale==='es'?'Inspector de sonido y subtítulos':'Audio and caption inspector'} data-audio-scope-open={open}>
   <div className={s.titleRow}><div><p className={s.kicker}>DOCUMENTARY / AUDIO</p><h4>{props.locale==='es'?'Escuchá lo que está en el corte.':'Hear what is in the cut.'}</h4></div>
   <button type="button" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{props.locale==='es'?(open?'Cerrar inspector sonoro':'Abrir inspector sonoro'):(open?'Close audio inspector':'Open audio inspector')}</button></div>
   {open&&<ScopeBody key={props.clip.id} {...props}/>}
 </section>;
}
function ScopeBody({locale,clip,playhead,onPlayFrom,onStop}:Props){
 const es=locale==='es',id=useId();
 const shot=SHOTS.find(x=>x.id===clip.id)!;
 const tile=meta.tiles.find(x=>x.id===clip.id)!;
 const [cursor,setCursor]=useState(clip.start);
 const [detail,setDetail]=useState(false),[row,setRow]=useState(64);
 const evidence=microscope.shots.find(s=>s.id===clip.id)!;
 const selected=clampSourceCursor(cursor,clip.start,clip.end);
 const at=playhead===null?selected:clampSourceCursor(playhead,shot.lo,shot.hi);
 const cues=meta.cues[locale].filter(c=>overlapCue(c,shot.lo,shot.hi)!==null);
 const cue=activeCue(cues,at);
 const playable=cues.filter(c=>overlapCue(c,clip.start,clip.end)!==null);
 const pos=(t:number)=>100*relativePosition(t,shot.lo,shot.hi);
 const choose=(t:number)=>{onStop();setCursor(clampSourceCursor(t,clip.start,clip.end));};
 function pointer(e:ReactMouseEvent<HTMLDivElement>){
   const r=e.currentTarget.getBoundingClientRect();if(r.width>0)choose(shot.lo+(e.clientX-r.left)/r.width*(shot.hi-shot.lo));
   if(detail&&r.height>0)setRow(frequencyRow((e.clientY-r.top)/r.height));
 }
 const ticks=[meta.minHz,200,500,1000,2000,5000,meta.maxHz].filter((v,i,a)=>v>=meta.minHz&&v<=meta.maxHz&&a.indexOf(v)===i);
 return <div className={s.body} data-audio-scope={clip.id} data-source-cursor={at.toFixed(3)}>
   <div className={s.instrument}>
    <div className={s.graph}>
     <div className={s.graphHeader}><strong>{shot.title[es?1:0]}</strong><span>{es?'MEZCLA ESTÉREO':'STEREO MIX'} · {meta.sampleRate/1000} kHz · 80–8k Hz</span></div>
     <div className={s.plot}>
      <div className={s.freq} aria-hidden="true">{ticks.map(f=><span key={f} style={{top:100*(Math.log(meta.maxHz)-Math.log(f))/(Math.log(meta.maxHz)-Math.log(meta.minHz))+'%'}}>{f>=1000?(f/1000)+'k':f}</span>)}</div>
      <div className={s.spectrogram} onClick={pointer} aria-label={es?'Espectrograma real del corte':'Actual clip spectrogram'}>
       <Image src={'/demos/audio-scope/'+tile.file} width={tile.width} height={tile.height} alt={es?'Energía espectral del audio original del corte en función del tiempo y frecuencia.':'Original cut spectral energy over source time and frequency.'} unoptimized sizes="(max-width:760px) 90vw, 65vw"/>
       <div className={s.trim} style={{left:0,width:pos(clip.start)+'%'}}/><div className={s.trim} style={{left:pos(clip.end)+'%',right:0}}/>
       <div className={s.marker} style={{left:pos(at)+'%'}} aria-hidden="true"/>
       {detail&&<div className={s.freqMarker} style={{top:100*(clampIndex(row,ROWS)+.5)/ROWS+'%'}} aria-hidden="true"/>}
      </div>
      <div className={s.cues} aria-hidden="true">{cues.map((c,i)=>{const range=overlapCue(c,shot.lo,shot.hi)!;return <span key={i} data-active={cue===c} style={{left:pos(range.start)+'%',width:(pos(range.end)-pos(range.start))+'%'}}/>;})}<i style={{left:pos(at)+'%'}}/></div>
      <div className={s.timeAxis}><span>{sourceTimeLabel(shot.lo)}</span><span>{sourceTimeLabel((shot.lo+shot.hi)/2)}</span><span>{sourceTimeLabel(shot.hi)}</span></div>
     </div>
     <div className={s.legend}><span>{meta.minDb} dBFS</span><i/><span>{meta.maxDb} dBFS</span></div>
    </div>
    <aside className={s.readout}>
     <p className={s.kicker}>{es?'RELOJ DE LA FUENTE':'SOURCE CLOCK'}</p>
     <div className={s.big}>{sourceTimeLabel(at)}</div>
     <label htmlFor={id+'audio'}>{es?'Cursor del corte':'Cut cursor'}</label>
     <input id={id+'audio'} type="range" min={clip.start} max={Math.max(clip.start,clip.end-.01)} step={.01} value={selected} aria-valuetext={sourceTimeLabel(selected)} onChange={e=>choose(Number(e.currentTarget.value))}/>
     <button type="button" disabled={playhead!==null} onClick={()=>onPlayFrom(selected)}>{es?'▶ Reproducir desde el cursor':'▶ Play from cursor'}</button>
     <label htmlFor={id+'cue'}>{es?'Ir al subtítulo':'Jump to caption'}</label>
     <select id={id+'cue'} value={cue&&playable.includes(cue)?String(cue.start):''} onChange={e=>{if(e.currentTarget.value!=='')choose(Number(e.currentTarget.value));}}>
       <option value="">{es?'Elegir un intervalo':'Choose an interval'}</option>
       {playable.map(c=><option key={c.start} value={c.start}>{sourceTimeLabel(c.start)} · {c.text}</option>)}
     </select>
     <div className={s.caption} aria-live={playhead===null?'polite':'off'} data-caption-start={cue?.start??''}>
       <b>{es?'Subtítulo publicado':'Published caption'}</b>
       {cue?<><span>{sourceTimeLabel(cue.start)} → {sourceTimeLabel(cue.end)}</span><p>{cue.text}</p></>:<p>{es?'Sin subtítulo en este instante.':'No caption at this instant.'}</p>}
     </div>
     <p className={s.note}>{es?'Amplitud espectral (dBFS) de la mezcla original, promedio de potencia estéreo; no es sonoridad. Los subtítulos son sus intervalos publicados. No separa la voz ni verifica automáticamente las palabras o su sincronización.':'Spectral amplitude (dBFS) of the original mix, averaged stereo power; not loudness. Captions are the published cue intervals. This does not isolate speech or automatically verify words or synchronization.'}</p>
    </aside>
   </div>
   <div className={s.detailAction}><button type="button" aria-expanded={detail} onClick={()=>setDetail(v=>!v)}>{es?(detail?'Cerrar microscopio espectral':'Abrir microscopio espectral'):(detail?'Close spectrum microscope':'Open spectrum microscope')}</button><span>{es?'Frecuencia y potencia real de la ventana · descarga a pedido':'Actual window frequency and power · on-demand download'} · {(evidence.bytes/1024).toFixed(0)} KiB</span></div>
   {detail&&<AudioSpectrumMicroscope locale={locale} entry={evidence} at={at} row={row} setRow={setRow}/>}
 </div>;
}
