'use client';
import {useEffect,useId,useState} from 'react';
import {loadSpectrum,readSpectrum,rowHz,ROWS,powerDb,powerShare,type SpectrumEntry} from './audioMicroscope';
import {sourceTimeLabel} from './audioScope';
import s from './AudioSpectrumMicroscope.module.css';

type Props={locale:'en'|'es';entry:SpectrumEntry;at:number;row:number;setRow:(row:number)=>void};
const ranges=['0–80 Hz','80–300 Hz','300–1k Hz','1–3 kHz','3–8 kHz','8–24 kHz'];
const hz=(f:number)=>f>=1000?(f/1000).toFixed(2)+' kHz':f.toFixed(1)+' Hz';
const db=(v:number|null)=>v===null?'−∞':v.toFixed(2);
export function AudioSpectrumMicroscope({locale,entry,at,row,setRow}:Props){
 const es=locale==='es',id=useId(),[attempt,setAttempt]=useState(0);
 const [result,setResult]=useState<{status:'ready';data:DataView}|{status:'error'}|null>(null);
 useEffect(()=>{
   const controller=new AbortController();
   loadSpectrum(entry,controller.signal).then(data=>{if(!controller.signal.aborted)setResult({status:'ready',data});},()=>{if(!controller.signal.aborted)setResult({status:'error'});});
   return()=>controller.abort();
 },[entry,attempt]);
 const frame=result?.status==='ready'?readSpectrum(result.data,entry,at):null;
 const x=(i:number)=>8+(1-i/(ROWS-1))*344;
 const y=(d:number)=>8+(6-Math.max(-150,Math.min(6,d)))/156*128;
 const plot=frame?.db.map((v,i)=>(i===0?'M':'L')+x(i).toFixed(3)+' '+y(v).toFixed(3)).join(' ');
 return <section className={s.root} aria-label={es?'Microscopio espectral':'Spectrum microscope'} data-spectrum-state={result?.status??'loading'} data-spectrum-shot={entry.id}>
   <header className={s.header}><div><p className={s.kicker}>AUDIO / FFT · 4096</p><h5>{es?'Una ventana, dos medidas.':'One window, two measurements.'}</h5></div><span>48 kHz · Hann · 85.33 ms</span></header>
   {!result&&<p role="status">{es?'Verificando datos del corte…':'Verifying cut data…'}</p>}
   {result?.status==='error'&&<div className={s.error}><p role="status">{es?'No se pudieron verificar los datos espectrales. El inspector original sigue disponible.':'Spectrum data could not be verified. The original inspector remains available.'}</p><button type="button" onClick={()=>{setResult(null);setAttempt(n=>n+1);}}>{es?'Reintentar':'Retry'}</button></div>}
   {frame&&<div data-spectrum-frame={frame.column} data-window-center={frame.center.toFixed(3)} data-total-power={frame.total}>
   <div className={s.window}><span>{es?'Cursor':'Cursor'} <b>{sourceTimeLabel(at)}</b></span><span>{es?'Centro FFT':'FFT center'} <b>{sourceTimeLabel(frame.center)}</b></span><span>{es?'RMS estéreo':'Stereo RMS'} <b>{db(powerDb(frame.total))} dBFS</b></span></div>
   <div className={s.panels}><div className={s.panel}>
     <div className={s.panelhead}><strong>{es?'Corte espectral':'Spectral cross-section'}</strong><span>{es?'PICO / dBFS':'PEAK / dBFS'}</span></div>
     <div className={s.chart}><div className={s.ylabs}>{[0,-50,-100,-150].map(v=><span key={v} style={{top:y(v)/144*100+'%'}}>{v}</span>)}</div>
       <svg role="img" aria-label={es?'Amplitud espectral del centro FFT entre 80 Hz y 8 kHz, escala fija.':'Spectral amplitude at the FFT center from 80 Hz to 8 kHz on a fixed scale.'} viewBox="0 0 360 144" preserveAspectRatio="none">
        {[0,-50,-100,-150].map(v=><path key={v} d={'M8 '+y(v)+' H352'} stroke="#385167" strokeDasharray="2 4" vectorEffect="non-scaling-stroke"/>)}
        {[80,200,500,1000,2000,5000,8000].map(f=><path key={f} d={'M'+(8+344*Math.log(f/80)/Math.log(100))+' 8 V136'} stroke="#223b4f" vectorEffect="non-scaling-stroke"/>)}
        <path d={plot+' L8 136 L352 136 Z'} fill="#275771" opacity=".5"/>
        <path d={plot} stroke="#98e1ff" strokeWidth="1.5" fill="none" vectorEffect="non-scaling-stroke"/>
        <path d={'M'+x(row)+' 8 V136'} stroke="#e8c48b" strokeDasharray="3 3" vectorEffect="non-scaling-stroke"/>
        <circle cx={x(row)} cy={y(frame.db[row])} r="3" fill="#ffe1a5"/>
       </svg></div>
     <div className={s.xlabs}><span>80 Hz</span><span>800 Hz</span><span>8 kHz</span></div>
     <label htmlFor={id+'freq'}>{es?'Frecuencia de la sonda':'Probe frequency'}</label>
     <input id={id+'freq'} type="range" min={0} max={ROWS-1} step={1} value={ROWS-1-row} aria-valuetext={hz(rowHz(row))} onChange={e=>setRow(ROWS-1-Number(e.currentTarget.value))}/>
     <div className={s.selected} data-probe-row={row}><b>{hz(rowHz(row))}</b><span>{frame.db[row]===-150?'≤ ':''}{db(frame.db[row])} dBFS</span></div>
     <p>{es?'128 filas del espectrograma, interpoladas en potencia. No aumenta la resolución FFT (11.72 Hz por bin).':'128 spectrogram rows, interpolated in power. This does not increase FFT resolution (11.72 Hz per bin).'}</p>
   </div><div className={s.panel}>
     <div className={s.panelhead}><strong>{es?'Potencia por banda':'Power by band'}</strong><span>{es?'RMS / PARTICIPACIÓN':'RMS / SHARE'}</span></div>
     <ol className={s.bands}>{frame.powers.map((power,i)=>{const share=powerShare(power,frame.total);return <li key={i} data-band-power={power} data-band-share={share??''}><div><b>{ranges[i]}</b><span>{db(powerDb(power))} dBFS</span></div><div className={s.bar}><i style={{width:(share??0)+'%'}}/><span>{share===null?'—':share.toFixed(1)+'%'}</span></div></li>;})}</ol>
     <p>{es?'Cada banda suma potencia RMS de bins FFT; las seis bandas conservan la energía de la ventana ponderada. No es LUFS ni separación de fuentes.':'Each band sums FFT-bin RMS power; the six bands conserve weighted-window energy. This is not LUFS or source separation.'}</p>
   </div></div>
   <p className={s.foot}>{es?'Datos de la mezcla original estéreo, sin procesamiento de reproducción. Ventana Hann de 85.33 ms centrada cada 20 ms. Puede incluir audio a ambos lados de un límite de corte; antes de 0 s se usa silencio. Durante reproducción sigue el reloj de video observado.':'Original stereo mix data, without playback processing. 85.33 ms Hann window, centered every 20 ms. May include audio on either side of an edit boundary; before 0 s it is zero-padded. During playback it follows the observed video clock.'}</p>
   </div>}
 </section>;
}
