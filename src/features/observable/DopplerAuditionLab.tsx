'use client';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import type {CaseLocale} from './caseRegistry';
import {DOPPLER_SPEEDS,retardedSound,type DopplerMode} from './dopplerAcoustic';
import {AUDITION,auditionReading,makeAuditionBuffer} from './dopplerAudition';
import s from './DopplerAuditionLab.module.css';
type Status='idle'|'loading'|'playing'|'ended'|'error';
type Session={context:AudioContext;source:AudioBufferSourceNode;start:number;token:number};
const xMap=(x:number)=>18+(x+150)/300*364;
const fMap=(v:number)=>24+(610-v)/320*110;
const tMap=(t:number)=>38+(t+1)/2*370;
const AUDIO_FREQUENCIES=[300,400,500,600];
function AuditionTrack({time,speed,es}:{time:number;speed:number;es:boolean}){
 const r=auditionReading(time,speed),source=xMap(r.center.currentX),emission=xMap(r.center.emissionX),receiver=xMap(0);
 return <figure className={s.track}><figcaption>{es?'Trayectoria de la fuente · eje horizontal':'Source trajectory · horizontal axis'}</figcaption><svg viewBox="0 0 400 142" role="img" aria-label={es?'Posición actual de fuente y posición de emisión retardada; escala vertical esquemática.':'Current source position and retarded emission position; schematic vertical scale.'}>
  <path d="M18 48H382" stroke="#6b879c" strokeWidth="1.5"/>
  {[-150,-100,-50,0,50,100,150].map(x=><g key={x}><path d={'M'+xMap(x)+' 44V52'} stroke="#6b879c"/><text x={xMap(x)} y="67" textAnchor="middle">{x}</text></g>)}
  <text x="382" y="79" textAnchor="end">m</text>
  <path d={'M'+emission+' 48L'+receiver+' 105'} stroke="#b7e7f6" strokeDasharray="4 4" strokeWidth="1.5"/>
  <path d={'M'+receiver+' 48V105'} stroke="#60788a" strokeDasharray="2 4"/>
  <circle cx={emission} cy="48" r="5.5" fill="#0b1926" stroke="#b7e7f6" strokeWidth="1.7"/>
  <circle cx={source} cy="48" r="7" fill="#e8c48b" stroke="#102131" strokeWidth="1.5"/>
  {speed>0&&<path d={'M'+(source+9)+' 48h14m-4 -4 4 4 -4 4'} stroke="#e8c48b" strokeWidth="1.5" fill="none"/>}
  <circle cx={receiver} cy="105" r="7" fill="#0c1925" stroke="#fff" strokeWidth="1.5"/><path d={'M'+(receiver-3)+' 105h6M'+receiver+' 102v6'} stroke="#fff"/>
  <text x={receiver+10} y="105">{es?'Observador':'Receiver'}</text>
  <text x={receiver+10} y="118">{es?'2 m · eje y ampliado':'2 m · enlarged y axis'}</text>
 </svg><div className={s.legend}><span><i/>{es?'Fuente ahora':'Source now'}</span><span><i/>{es?'Emisión al centro':'Emission to centre'}</span><span><i/>{es?'Centro de sondas':'Probe centre'}</span></div></figure>
}
function FrequencyTrace({time,speed,es}:{time:number;speed:number;es:boolean}){
 const r=auditionReading(time,speed);
 const paths=useMemo(()=>[-AUDITION.earOffset,AUDITION.earOffset].map(x=>Array.from({length:241},(_,i)=>{const t=-1+2*i/240;return (i?'L':'M')+tMap(t).toFixed(2)+' '+fMap(retardedSound(x,AUDITION.observerY,t,speed).frequency).toFixed(2);}).join(' ')),[speed]);
 return <figure className={s.trace}><figcaption>{es?'Frecuencia física de ambas sondas':'Physical frequency at both probes'}</figcaption><svg viewBox="0 0 440 159" role="img" aria-label={es?'Frecuencias recibidas izquierda y derecha durante los dos segundos.':'Left and right received frequencies during the two-second audition.'}>
 {AUDIO_FREQUENCIES.map(f=><g key={f}><path d={'M38 '+fMap(f)+'H408'} stroke="#304c61" strokeDasharray={f===400?'4 4':undefined}/><text x="33" y={fMap(f)+4} textAnchor="end">{f}</text></g>)}
 {[-1,-.5,0,.5,1].map(t=><g key={t}><path d={'M'+tMap(t)+' 24V134'} stroke="#213b50"/><text x={tMap(t)} y="149" textAnchor="middle">{t}</text></g>)}
 <text x="38" y="14">Hz</text><text x="430" y="149">s</text>
 <path d={paths[0]} stroke="#8fd9ff" strokeWidth="1.7" fill="none"/>
 <path d={paths[1]} stroke="#e8c48b" strokeWidth="1.7" strokeDasharray="4 2" fill="none"/>
 <path d={'M'+tMap(time)+' 24V134'} stroke="#d8e7f1" strokeDasharray="3 3"/>
 <circle cx={tMap(time)} cy={fMap(r.left.frequency)} r="3.1" fill="#8fd9ff"/><circle cx={tMap(time)} cy={fMap(r.right.frequency)} r="2.1" fill="#e8c48b"/>
 </svg><div className={s.legend}><span><i className={s.left}/>{es?'Izquierda':'Left'}</span><span><i className={s.right}/>{es?'Derecha':'Right'}</span></div></figure>
}
export function DopplerAuditionLab({locale}:{locale:CaseLocale}){
 const es=locale==='es',root=useRef<HTMLElement>(null),session=useRef<Session|null>(null),pendingContext=useRef<AudioContext|null>(null),epoch=useRef(0),raf=useRef(0);
 const [speed,setSpeed]=useState<number>(100),[mode,setMode]=useState<DopplerMode>('phase'),[status,setStatus]=useState<Status>('idle'),[time,setTime]=useState(-1),[rate,setRate]=useState<number|null>(null),[peak,setPeak]=useState<number|null>(null);
 const reading=auditionReading(time,speed),num=(v:number,n=2)=>v.toLocaleString(locale,{minimumFractionDigits:n,maximumFractionDigits:n});
 const signed=(v:number)=>Math.abs(v)<.00000005?'0':(v>0?'+':'−')+num(Math.abs(v)*1e6,1);
 const cleanup=useCallback(()=>{
  epoch.current+=1;cancelAnimationFrame(raf.current);raf.current=0;
  const q=session.current;session.current=null;
  if(q){try{q.source.onended=null;q.source.stop();q.source.disconnect();}catch{}void q.context.close().catch(()=>{});}
  const pending=pendingContext.current;pendingContext.current=null;if(pending&&pending!==q?.context)void pending.close().catch(()=>{});
 },[]);
 const stop=useCallback(()=>{cleanup();setStatus('idle');},[cleanup]);
 useEffect(()=>{
  const el=root.current;if(!el)return;
  const visible=()=>{if(document.hidden)stop();};
  document.addEventListener('visibilitychange',visible);
  const io=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{if(entries.some(e=>!e.isIntersecting))stop();});
  io?.observe(el);
  return()=>{io?.disconnect();document.removeEventListener('visibilitychange',visible);cleanup();};
 },[stop,cleanup]);
 const start=async()=>{
  cleanup();const token=epoch.current;setStatus('loading');setTime(-1);setRate(null);setPeak(null);
  try{
   const ctor=window.AudioContext||(window as typeof window&{webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
   if(!ctor)throw new Error('AudioContext unavailable');
   const context=new ctor();pendingContext.current=context;
   await context.resume();
   if(token!==epoch.current){if(context.state!=='closed')void context.close().catch(()=>{});return;}
   if(context.state!=='running')throw new Error('AudioContext not running');
   const {buffer,peak:measured}=makeAuditionBuffer(context,speed,mode);
   if(token!==epoch.current){void context.close().catch(()=>{});return;}
   const source=context.createBufferSource();source.buffer=buffer;source.connect(context.destination);
   const startAt=context.currentTime+.035;session.current={context,source,start:startAt,token};pendingContext.current=null;
   source.onended=()=>{if(session.current?.token!==token)return;setTime(1);cleanup();setStatus('ended');};
   source.start(startAt);setRate(context.sampleRate);setPeak(measured);setStatus('playing');
   let previous=-Infinity;const tick=(now:number)=>{const q=session.current;if(!q||q.token!==token)return;if(now-previous>=1000/30){const elapsed=Math.max(0,Math.min(AUDITION.duration,q.context.currentTime-q.start));setTime(AUDITION.start+elapsed);previous=now;}raf.current=requestAnimationFrame(tick);};
   raf.current=requestAnimationFrame(tick);
  }catch{if(token===epoch.current){cleanup();setStatus('error');}}
 };
 const chooseSpeed=(v:number)=>{stop();setTime(-1);setRate(null);setPeak(null);setSpeed(v);};
 const chooseMode=(v:DopplerMode)=>{stop();setTime(-1);setRate(null);setPeak(null);setMode(v);};
 return <section ref={root} id="doppler-audition-lab" tabIndex={-1} className={s.root} aria-labelledby="doppler-audition-title" data-audition-status={status} data-audition-time={time.toFixed(6)} data-audition-speed={speed} data-audition-mode={mode}>
  <header className={s.head}><p className={s.kicker}>MATTER / {es?'ESCUCHA EXPERIMENTAL':'ACOUSTIC AUDITION'}</p><h2 id="doppler-audition-title">{es?'Escuchá el movimiento, en tiempo real.':'Listen to motion, in real time.'}</h2><p>{es?'El campo anterior se mueve a cámara lenta y permanece silencioso. Acá podés escuchar dos segundos físicos de la misma onda de 400 Hz, calculados a partir del tiempo de emisión retardado. No hay música ni grabación.':'The field above runs in slow motion and stays silent. Here you can listen to two physical seconds of the same 400 Hz wave, calculated from retarded emission time. No music or recording.'}</p></header>
  <div className={s.deck}>
   <div className={s.controls} data-audition-js>
    <div><p className={s.kicker}>{es?'VELOCIDAD DE LA FUENTE':'SOURCE SPEED'}</p><div className={s.buttons} role="group" aria-label={es?'Velocidad de escucha':'Audition speed'}>{DOPPLER_SPEEDS.map(v=><button type="button" key={v} aria-pressed={speed===v} onClick={()=>chooseSpeed(v)}>{v===0?(es?'Inmóvil':'Stationary'):v+' m/s'}</button>)}</div></div>
    <div><p className={s.kicker}>{es?'MODELO DE AMPLITUD':'AMPLITUDE MODEL'}</p><div className={s.buttons} role="group" aria-label={es?'Amplitud de escucha':'Audition amplitude'}><button type="button" aria-pressed={mode==='phase'} onClick={()=>chooseMode('phase')}>{es?'Solo fase':'Phase only'}</button><button type="button" aria-pressed={mode==='amplitude'} onClick={()=>chooseMode('amplitude')}>{es?'Con distancia':'With distance'}</button></div></div>
    <div className={s.playRow}><button type="button" disabled={status==='playing'||status==='loading'} onClick={()=>void start()}>{status==='ended'?(es?'Volver a escuchar':'Listen again'):(es?'Escuchar 2 s':'Listen for 2 s')}</button><button type="button" disabled={status!=='playing'&&status!=='loading'} onClick={stop}>{es?'Detener':'Stop'}</button><span role="status">{status==='loading'?(es?'Preparando onda…':'Preparing wave…'):status==='playing'?(es?'Audio generado activo':'Generated audio active'):status==='ended'?(es?'Secuencia finalizada':'Sequence finished'):status==='error'?(es?'No se pudo iniciar el audio. Podés reintentar.':'Audio could not start. You can retry.'):(es?'Detenido · sin sonido':'Stopped · silent')}</span></div>
   </div>
   <div className={s.clock}><span>{es?'TIEMPO DE RECEPCIÓN':'RECEIVE TIME'}</span><strong>{num(time,3)} s</strong><div className={s.progress} aria-hidden="true"><i style={{width:(time+1)*50+'%'}}/></div><div className={s.ends}><span>−1 s</span><span>0 s</span><span>+1 s</span></div></div>
   <div className={s.scenes}><AuditionTrack time={time} speed={speed} es={es}/><FrequencyTrace time={time} speed={speed} es={es}/></div>
   <div className={s.readouts} aria-live={status==='playing'?'off':'polite'}>
    <div><span>{es?'Sonda izquierda':'Left probe'}</span><strong data-audition-left-hz={reading.left.frequency}>{num(reading.left.frequency,2)} Hz</strong><small>x = −9 cm</small></div>
    <div><span>{es?'Sonda derecha':'Right probe'}</span><strong data-audition-right-hz={reading.right.frequency}>{num(reading.right.frequency,2)} Hz</strong><small>x = +9 cm</small></div>
    <div><span>{es?'Misma emisión · Δ llegada (D−I)':'Same emission · arrival Δ (R−L)'}</span><strong data-audition-itd={reading.sameEmissionITD}>{signed(reading.sameEmissionITD)} µs</strong><small>{es?'Emisión que llega ahora al centro':'Emission reaching centre now'}</small></div>
    <div><span>{es?'Misma recepción · Δ emisión (D−I)':'Same receive time · emission Δ (R−L)'}</span><strong data-audition-retarded-diff={reading.retardedEmissionDifference}>{signed(reading.retardedEmissionDifference)} µs</strong><small>{es?'Dos tiempos retardados distintos':'Two distinct retarded times'}</small></div>
   </div>
   {rate!==null&&peak!==null&&<p className={s.note} data-audition-sample-rate={rate} data-audition-peak={peak}>{es?'Última síntesis · frecuencia de muestreo real':'Last synthesis · actual sample rate'}: {num(rate,0)} Hz · {es?'2 canales, pico digital':'2 channels, digital peak'} {num(peak,4)} ({num(20*Math.log10(peak),1)} dBFS).</p>}
  </div>
  <p className={s.note}>{es?'Las sondas están separadas 18 cm, a 2 m de la trayectoria. Son dos puntos de presión escalar, no oídos reales ni HRTF. Con auriculares se distinguen los canales; mantené el volumen cómodo. Ganancia fija reducida, fundidos de 20 ms en amplitud sin² al inicio y al final. Solo fase retiene el cambio de tono; Con distancia incluye 1/(R·B). Sin absorción, reverberación ni calibración de presión. El reloj de procesamiento sigue AudioContext; no mide la latencia del dispositivo.':'The probes are 18 cm apart, 2 m from the trajectory. They are two scalar pressure points, not real ears or an HRTF. Headphones separate the channels; keep playback comfortable. Reduced fixed gain, 20 ms sin² endpoint fades. Phase only retains pitch change; With distance includes 1/(R·B). No absorption, reverberation or calibrated pressure. The processing clock follows AudioContext; device latency is not measured.'}</p>
  <noscript><style>{'#doppler-audition-lab [data-audition-js]{display:none!important}'}</style><p className={s.note}>{es?'Vista matemática estática; JavaScript y Web Audio habilitan la escucha.':'Static mathematical view; JavaScript and Web Audio enable audition.'}</p></noscript>
 </section>;
}
