'use client';
import {useState} from 'react';
import {Activity, ArrowRightLeft, Check, ChevronRight, CircleStop, Fingerprint, LockKeyhole, Radio, ShieldCheck, TerminalSquare} from 'lucide-react';
import type {Intent,Replay} from './wielReplay';
import {deriveSignal,type SignalState} from './wielSignal';
import s from './WielSignal.module.css';
const icons=[TerminalSquare,ShieldCheck,Fingerprint,Activity];
const labels={es:['Interpretación','Política','Confirmación','Mercado sintético'],en:['Interpretation','Policy','Confirmation','Synthetic market']};
const status:Record<SignalState,[string,string]>={passed:['Validada','Passed'],blocked:['Bloqueada','Blocked'],pending:['Pendiente','Pending'],waiting:['En espera','Waiting'],matched:['Coincide','Matched'],closed:['Terminada','Closed'],idle:['Sin acceso','Not reached']};
export function WielSignal({intent,replay,dirty,es}:{intent:Intent|null;replay:Replay|null;dirty:boolean;es:boolean}){
 const {stage,active,links}=deriveSignal(intent,replay,dirty,es);
 const [selected,setSelected]=useState<number|null>(null);
 const chosen=selected??active;
 const current=stage[chosen];
 return <section className={s.signal} aria-label={es?'Flujo causal de la orden':'Causal order flow'} data-signal-flow data-active={active}>
  <div className={s.top}><div><span><Radio size={14} aria-hidden="true"/>{es?'TRAYECTORIA DE LA INSTRUCCIÓN':'INSTRUCTION TRACE'}</span><p>{es?'Inspeccioná qué permite avanzar y qué detiene la orden.':'Inspect what lets the instruction proceed and what stops it.'}</p></div><small><span className={s.liveDot}/>{es?'SOLO FLUJO LOCAL':'LOCAL TRACE ONLY'}</small></div>
  <ol className={s.route} aria-label={es?'Etapas del flujo':'Trace stages'}>
   {stage.map((v,i)=>{const Icon=icons[i];return <li key={v.key} data-reached={v.reached} data-active={i===active} data-state={v.state} data-linked={i<3&&links[i]}>
     {i<3&&<span className={s.link} aria-hidden="true"><i key={String(links[i])}/><ChevronRight size={14}/></span>}
     <button type="button" aria-pressed={chosen===i} className={s.station} onClick={()=>setSelected(i)}>
      <span className={s.symbol} aria-hidden="true"><Icon size={23} strokeWidth={1.4}/><span className={s.badge}>{v.state==='passed'||v.state==='matched'?<Check size={10}/>:v.state==='blocked'?<LockKeyhole size={10}/>:v.state==='closed'?<CircleStop size={10}/>:<span/>}</span></span>
      <span className={s.stationText}><small>0{i+1} / {labels[es?'es':'en'][i]}</small><strong>{v.value}</strong><span className={s.state}>{status[v.state][es?0:1]}</span></span>
     </button>
    </li>})}
  </ol>
  <div className={s.inspector} data-inspected={current.key} data-state={current.state}>
   <div><ArrowRightLeft size={16} aria-hidden="true"/><span>{es?'TRAZA':'TRACE'} / 0{chosen+1}</span><strong>{labels[es?'es':'en'][chosen]}</strong></div>
   <p>{current.detail}</p>
   {selected!==null&&selected!==active&&<button className={s.follow} type="button" onClick={()=>setSelected(null)}>{es?'Seguir flujo':'Follow flow'} <ChevronRight size={14}/></button>}
  </div>
 </section>
}
