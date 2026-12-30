'use client';
import type { ReactNode } from 'react';

import {useId,useRef,useState,useEffect} from 'react';
import { Link } from '@/i18n/routing';
import s from './DocumentaryLab.module.css';
import waves from './PerceptionWaveforms.json';
import { DocumentaryAudioScope } from './DocumentaryAudioScope';
import { DocumentaryFramingLab } from './DocumentaryFramingLab';
import {SOURCE,SHOTS,initialEdit,validEdit,duration,moveClip,manifest,sha256} from './documentaryEdit';

const clock=(t:number)=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':');
const poster=(n:number)=>'/demos/editor/shot-'+n+'.webp';
export function DocumentaryEngineDemo({locale,onCasePage=false,beforeFraming,afterFraming}:{locale:'es'|'en';onCasePage?:boolean;beforeFraming?:ReactNode;afterFraming?:ReactNode}){
 const es=locale==='es',l=es?1:0,id=useId(),video=useRef<HTMLVideoElement>(null);
 const [clips,setClips]=useState(initialEdit),[selected,setSelected]=useState('mist');
 const [play,setPlay]=useState<'idle'|'clip'|'sequence'>('idle'),[time,setTime]=useState(0);
 const [verification,setVerification]=useState<'idle'|'checking'|'verified'|'failed'>('idle'),[digest,setDigest]=useState(''),[issue,setIssue]=useState('');
 const abort=useRef<AbortController|null>(null),pending=useRef<number|null>(null);
 const index=clips.findIndex(c=>c.id===selected),clip=clips[index],shot=SHOTS.find(c=>c.id===selected)!;
 const offset=duration(clips.slice(0,index)),total=duration(clips);
 const editHead=offset+(play==='idle'?0:Math.min(clip.end-clip.start,Math.max(0,time-clip.start)));
 useEffect(()=>()=>abort.current?.abort(),[]);
 const stop=()=>{video.current?.pause();pending.current=null;setPlay('idle');};
 const choose=(key:string)=>{stop();setSelected(key);setTime(0);setIssue('');};
 const launch=(mode:'clip'|'sequence',target=clip,at=target.start)=>{
   const start=Math.max(target.start,Math.min(target.end-.01,at));
   setSelected(target.id);setTime(start);setIssue('');pending.current=start;setPlay(mode);
   const v=video.current;if(v){v.currentTime=start;pending.current=null;void v.play().catch(()=>{stop();setIssue(es?'No se pudo iniciar el video.':'Could not start video.');});}
 };
 const onReady=()=>{const v=video.current;if(v&&pending.current!==null){v.currentTime=pending.current;pending.current=null;void v.play().catch(()=>{stop();setIssue(es?'No se pudo iniciar el video.':'Could not start video.');});}};
 const onTime=()=>{const v=video.current;if(!v||pending.current!==null)return;setTime(v.currentTime);
   if(v.currentTime>=clip.end){if(play==='sequence'&&index<clips.length-1){launch('sequence',clips[index+1]);}else stop();}
 };
 const trim=(start:number,end:number)=>{stop();setClips(cur=>cur.map(c=>c.id===selected?{...c,start,end}:c));setDigest('');};
 const reorder=(step:number)=>{stop();setClips(cur=>moveClip(cur,selected,step));setDigest('');};
 const verify=async()=>{
   abort.current?.abort();const controller=new AbortController();abort.current=controller;setVerification('checking');setIssue('');
   try{const response=await fetch(SOURCE.file,{signal:controller.signal});if(!response.ok)throw Error('HTTP '+response.status);
    const bytes=await response.arrayBuffer();const actual=await sha256(bytes);
    if(controller.signal.aborted)return;
    setVerification(bytes.byteLength===SOURCE.bytes&&actual===SOURCE.sha256?'verified':'failed');
   }catch{if(!controller.signal.aborted)setVerification('failed');}
 };
 const exportEdit=async()=>{try{const data=JSON.stringify(manifest(clips),null,2);const hash=await sha256(new TextEncoder().encode(data));setDigest(hash);
 const url=URL.createObjectURL(new Blob([data],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='perception-EDL.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }catch{setIssue(es?'No se pudo exportar el montaje.':'Could not export the edit.');}};
 return <section className={s.deck} aria-label={es?'Sala de montaje interactiva':'Interactive editing suite'} data-documentary-lab>
 <header className={s.heading}><div><p className={s.kicker}>01 / DOCUMENTARY ENGINE · {es?'SALA DE MONTAJE':'EDITING SUITE'}</p><h3>{es?'Mirá. Cortá. Reconstruí.':'Look. Cut. Reconstruct.'}</h3><p>{es?'Ocho extractos del documental publicado. Editá un montaje real a partir de sus imágenes y sonido originales.':'Eight excerpts from the published documentary. Build an edit with its original picture and sound.'}</p></div><div className={s.monitorTag}><b>PERCEPTION</b><span>10:00 / 720P / 24 FPS</span></div></header>
 <div className={s.workspace}>
 <div className={s.monitor}><div className={s.status}><span><i/> {play==='idle'?(es?'FOTOGRAMA DE REFERENCIA':'SOURCE FRAME'):(es?'REPRODUCCIÓN':'PLAYBACK')}</span><strong>{clock(play==='idle'?shot.at:time)} / 10:00</strong></div>
 <div className={s.screen}>{play==='idle'?<img src={poster(shot.at)} alt={shot.title[l]} width={960} height={540}/>:<video ref={video} src={SOURCE.file} playsInline preload="metadata" onLoadedMetadata={onReady} onTimeUpdate={onTime} onError={()=>{stop();setIssue(es?'Error de reproducción.':'Playback error.');}}><track kind="captions" src={'/demos/documentary-engine-'+locale+'.vtt'} srcLang={locale} label={es?'Español':'English'} default /></video>}</div>
 <div className={s.monitorBottom}><b>{shot.title[l]}</b><button type="button" onClick={()=>play==='idle'?launch('clip'):stop()}>{play==='idle'?(es?'▶ Reproducir corte':'▶ Play cut'):(es?'■ Detener':'■ Stop')}</button></div></div>
 <aside className={s.inspector}><p className={s.kicker}>{es?'INSPECTOR DE CORTE':'CUT INSPECTOR'} / {String(index+1).padStart(2,'0')}</p><h4>{shot.title[l]}</h4>
 <label htmlFor={id+'in'}>IN <output>{clock(clip.start)}</output></label><input id={id+'in'} type="range" min={shot.lo} max={clip.end-2} value={clip.start} onChange={e=>trim(Number(e.target.value),clip.end)}/>
 <label htmlFor={id+'out'}>OUT <output>{clock(clip.end)}</output></label><input id={id+'out'} type="range" min={clip.start+2} max={shot.hi} value={clip.end} onChange={e=>trim(clip.start,Number(e.target.value))}/>
 <dl><div><dt>{es?'Duración':'Duration'}</dt><dd>{clip.end-clip.start}s</dd></div><div><dt>{es?'Posición de montaje':'Edit position'}</dt><dd>{clock(offset)}</dd></div><div><dt>{es?'Fotogramas':'Frames'}</dt><dd>{(clip.end-clip.start)*24}</dd></div></dl>
 <div className={s.actions}><button type="button" disabled={index===0} onClick={()=>reorder(-1)}>← {es?'Antes':'Earlier'}</button><button type="button" disabled={index===clips.length-1} onClick={()=>reorder(1)}>{es?'Después':'Later'} →</button></div></aside></div>
 <div className={s.timelineHeading}><p className={s.kicker}>{es?'LÍNEA DE TIEMPO / CORTE DE VISITANTE':'TIMELINE / VISITOR EDIT'}</p><strong>{clock(total)} · {total*24} {es?'CUADROS':'FRAMES'}</strong></div>
 <div className={s.ruler} aria-hidden="true">{Array.from({length:5},(_,i)=><span key={i}>{clock(total*i/4)}</span>)}</div>
 <div className={s.editProgress} role="progressbar" aria-label={es?'Posición de montaje':'Edit position'} aria-valuemin={0} aria-valuemax={total} aria-valuenow={editHead}><span style={{width:(100*editHead/total)+'%'}}/></div>
 <div className={s.timeline} style={{gridTemplateColumns:clips.map(c=>'minmax(100px,'+(c.end-c.start)+'fr)').join(' ')}}>{clips.map((c,i)=>{const v=SHOTS.find(x=>x.id===c.id)!;return <button key={c.id} type="button" aria-pressed={selected===c.id} onClick={()=>choose(c.id)}><img src={poster(v.at)} alt="" width={960} height={540}/><span>{String(i+1).padStart(2,'0')} / {c.end-c.start}s</span><b>{v.title[l]}</b><svg className={s.wave} viewBox="0 0 120 20" preserveAspectRatio="none" aria-hidden="true">{waves[v.id].slice((c.start-v.lo)*8,(c.end-v.lo)*8).map((a,j,arr)=><line key={j} x1={120*j/arr.length} x2={120*j/arr.length} y1={10-a*9} y2={10+a*9} stroke="currentColor" strokeWidth={Math.max(.5,90/arr.length)}/>)}</svg></button>;})}</div>
 <p className={s.waveLegend}>{es?'Envolvente de audio real · RMS de 125 ms · ganancia visual 4×':'Actual audio envelope · 125 ms RMS · 4× visual gain'}</p>
 <div className={s.actions}><button type="button" onClick={()=>launch('sequence',clips[0])} disabled={play!=='idle'}>{es?'▶ Reproducir montaje':'▶ Play edit'}</button><button type="button" onClick={()=>{stop();setClips(initialEdit());setSelected('mist');setDigest('');}}>{es?'Restablecer':'Reset edit'}</button></div>
 <DocumentaryAudioScope locale={locale} clip={clip} playhead={play==='idle'?null:time} onPlayFrom={at=>launch('clip',clip,at)} onStop={stop}/>
 {onCasePage&&beforeFraming}
 <DocumentaryFramingLab locale={locale}/>
 {onCasePage&&afterFraming}
 <div className={s.verify}><div><p className={s.kicker}>02 / {es?'VERIFICACIÓN':'VERIFICATION'}</p><b>{validEdit(clips)?(es?'Cortes válidos · sin huecos de montaje':'Valid cuts · contiguous edit'):(es?'Cortes inválidos':'Invalid cuts')}</b><p>{es?'Comprobá SHA-256 de la película pública (22 MB, descarga a pedido).':'Check SHA-256 of the public source film (22 MB, on-demand download).'}</p><button type="button" disabled={verification==='checking'} onClick={()=>void verify()}>{verification==='checking'?(es?'Comprobando…':'Checking…'):verification==='verified'?(es?'✓ Fuente verificada':'✓ Verified source'):verification==='failed'?(es?'Error · Reintentar':'Failed · Retry'):(es?'Verificar archivo':'Verify source file')}</button></div><div><p className={s.kicker}>03 / EXPORT</p><b>{es?'Lista de decisión de edición':'Edit decision list'}</b><p>{es?'Descargá el JSON con los puntos de corte exactos en fotogramas. La vista previa usa el reloj del navegador. No se genera un MP4 ni se ejecuta el motor privado.':'Download the JSON with frame-exact cut points. Preview uses the browser playback clock. No MP4 render or private engine execution.'}</p><button type="button" disabled={!validEdit(clips)} onClick={()=>void exportEdit()}>{es?'Descargar EDL ↓':'Download EDL ↓'}</button>{digest&&<code className={s.digest}>SHA-256 {digest}</code>}</div></div>
 {issue&&<p role="alert">{issue}</p>}
 <footer className={s.footer}>{onCasePage?<a href="#product-demo">{es?'Ver película completa ↑':'Watch full film ↑'}</a>:<Link href="/projects/documentary-engine#product-demo">{es?'Ver película completa ↗':'Watch full film ↗'}</Link>}<span>{es?'Prueba editorial local · material de la película final':'Local editorial experiment · footage from the final film'}</span></footer></section>;
}
