'use client';

import {useId,useState,type PointerEvent} from 'react';
import {forkAudit,minFork,maxFork,series,type Decision} from './wielCausal';
import s from './WielCausalLab.module.css';

const LO=84,HI=124;
const y=(v:number)=>34+(HI-v)/(HI-LO)*196;
const fmt=(n:number)=>n>0?'+'+n:String(n);
function Chart({t,reveal,es,onFork,compact=false}:{t:number;reveal:boolean;es:boolean;onFork:(t:number)=>void;compact?:boolean}){
 const a=forkAudit(t),rawId=useId(),id=rawId.replace(/:/g,'');
 const vw=compact?400:740,left=compact?28:36,right=compact?366:696,span=right-left;
 const x=(i:number)=>left+i*span/(series.length-1);
 const line=(v:readonly number[],start:number,end:number)=>v.slice(start,end+1).map((p,i)=>`${i===0?'M':'L'}${x(start+i).toFixed(3)} ${y(p).toFixed(3)}`).join(' ');
 const gx=x(t),gy=y(a.a[t]);
 // Direct drag sets the actual information cutoff, not a decorative playhead.
 function move(e:PointerEvent<SVGSVGElement>){
   const r=e.currentTarget.getBoundingClientRect(),xx=(e.clientX-r.left)*vw/r.width;
   onFork(Math.max(minFork,Math.min(maxFork,Math.round((xx-left)/span*(series.length-1)))));
 }
 return <svg className={`${s.chart} ${compact?s.compactChart:s.fullChart}`} viewBox={`0 0 ${vw} 280`} role="img"
   aria-label={es?`Dos futuros artificiales comparten exactamente el pasado hasta el instante ${t}. ${reveal?'Futuros visibles para auditoría.':'Futuros ocultos.'}`:`Two artificial futures share exactly the same past through step ${t}. ${reveal?'Futures visible for audit.':'Futures hidden.'}`}
   onPointerDown={e=>{if(e.button===0){e.currentTarget.setPointerCapture(e.pointerId);move(e);}}}
   onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))move(e)}}
   onPointerUp={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)}}>
  <defs><linearGradient id={id+'back'} x2="0" y2="1"><stop stopColor="#102c3a"/><stop offset="1" stopColor="#09121d"/></linearGradient>
   <linearGradient id={id+'past'} x2="0" y2="1"><stop stopColor="#75dae5" stopOpacity=".22"/><stop offset="1" stopColor="#75dae5" stopOpacity="0"/></linearGradient>
   <pattern id={id+'hatch'} width="9" height="9" patternUnits="userSpaceOnUse"><path d="M0 9 9 0" stroke="#afbecb" strokeOpacity=".09"/></pattern>
   <clipPath id={id+'clip'}><rect x={left} y="34" width={span} height="196"/></clipPath></defs>
  <rect x={left} y="34" width={span} height="196" rx="3" fill={`url(#${id}back)`}/>
  <rect x={gx} y="34" width={right-gx} height="196" fill={`url(#${id}hatch)`}/>
  {[90,100,110,120].map(v=><g key={v}><path d={`M${left} ${y(v)}H${right}`} stroke="#5d869c" strokeOpacity=".25" strokeDasharray="4 5"/><text x={right+7} y={y(v)+4} fill="#adc6d6" fontSize={compact?10:12}>{v}</text></g>)}
  {(compact?[0,10,20,30,40]:[0,8,16,24,32,40]).map(i=><g key={i}><path d={`M${x(i)} 34V230`} stroke="#4e7789" opacity=".18"/><text x={x(i)} y="252" textAnchor="middle" fill="#9bb9cb" fontSize="12">{i}</text></g>)}
  <g clipPath={`url(#${id}clip)`}>
   <path d={line(a.a,0,t)+`L${gx} 230 L${left} 230Z`} fill={`url(#${id}past)`}/>
   <path d={line(a.a,0,t)} fill="none" stroke="#a5e5ed" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
   {reveal&&<>
    <path d={line(a.a,t,series.length-1)} stroke="#8ee0ff" strokeWidth="2.4" fill="none" strokeDasharray="5 4" strokeLinejoin="round"/>
    <path d={line(a.b,t,series.length-1)} stroke="#e6bc7b" strokeWidth="2.4" fill="none" strokeDasharray="5 4" strokeLinejoin="round"/>
    <path d={`M${gx} ${gy}L${x(t+1)} ${y(a.a[t+1])}`} stroke="#91d8ff" strokeWidth="4" fill="none"/>
    <path d={`M${gx} ${gy}L${x(t+1)} ${y(a.b[t+1])}`} stroke="#ffd093" strokeWidth="4" fill="none"/>
    <circle cx={x(t+1)} cy={y(a.a[t+1])} r="5" fill="#08111a" stroke="#8ee0ff" strokeWidth="2"/>
    <circle cx={x(t+1)} cy={y(a.b[t+1])} r="5" fill="#08111a" stroke="#e6bc7b" strokeWidth="2"/>
    </>}
  </g>
  <path d={`M${gx-1} 26L${gx+11} 19 V222 L${gx-1} 230Z`} fill="#abdded" fillOpacity=".09" stroke="#a8d9e9" strokeOpacity=".34"/>
  <path d={`M${gx} 26V230`} stroke="#def4ff" strokeWidth="1.6"/>
  <circle cx={gx} cy={gy} r="7" fill="#0b1b28" stroke="#e4f6ff" strokeWidth="2.2"/>
  <rect x={Math.min(gx-34,right-76)} y="3" width="74" height="22" rx="4" fill="#d5ebf6"/><text x={Math.min(gx+3,right-39)} y="18" textAnchor="middle" fill="#122437" fontWeight="700" fontSize="12">{es?'CORTE':'CUT'} {t}</text>
  <text x={left} y="270" fill="#aac1cf" fontSize="12">{es?'ÍNDICE SINTÉTICO':'SYNTHETIC INDEX'}</text>
  <text x={right} y="270" textAnchor="end" fill="#aac1cf" fontSize="12">{es?'PASO TEMPORAL':'TIME STEP'}</text>
 </svg>
}
function decisionLabel(v:Decision,es:boolean){return v.position?(es?'1 unidad':'1 unit'):(es?'0 unidades':'0 units')}
export function WielCausalLab({locale}:{locale:'en'|'es'}){
 const es=locale==='es',[t,setT]=useState(17),[reveal,setReveal]=useState(true),m=forkAudit(t);
 const action=(n:number)=>es?(n?'1 unidad virtual':'0 unidades'):(n?'1 virtual unit':'0 units');
 return <section id="causal-audit" tabIndex={-1} data-case-stop className={s.shell} aria-labelledby="causal-title" data-causal-step={t} data-future-revealed={reveal}>
  <header className={s.head}><div><p className={s.tag}>WIEL / {es?'AUDITORÍA TEMPORAL':'TIME AUDIT'}</p><h2 id="causal-title">{es?'Un pasado. Dos futuros.':'One past. Two futures.'}</h2><p>{es?'Si cambiamos lo que ocurre después de una decisión, esa decisión debería seguir igual. Arrastrá el corte y comprobá cómo se delata una regla que mira el futuro.':'If we change what happens after a decision, that decision should stay the same. Drag the cutoff and see what exposes a rule that reads the future.'}</p></div><span className={s.badge}>{es?'EXPERIMENTO SINTÉTICO':'SYNTHETIC EXPERIMENT'}</span></header>
  <div className={s.scene}>
   <div className={s.chartbox}>
    <div className={s.clock}><span><small>{es?'PASADO COMPARTIDO':'SHARED PAST'}</small><strong>{t+1} {es?'datos':'values'}</strong></span><span><small>{es?'FUERA DEL CORTE':'BEYOND CUTOFF'}</small><strong>{reveal?(es?'2 futuros revelados':'2 revealed futures'):(es?'Oculto':'Hidden')}</strong></span></div>
    <Chart t={t} reveal={reveal} es={es} onFork={setT}/><Chart t={t} reveal={reveal} es={es} onFork={setT} compact/>
    <div className={s.legend}><span className={s.history}>{es?'Pasado idéntico':'Identical past'}</span><span className={s.worldA}>{es?'Futuro A':'Future A'}</span><span className={s.worldB}>{es?'Futuro B':'Future B'}</span></div>
    <label className={s.slider}><span>{es?'Instante de decisión':'Decision epoch'}</span><input aria-label={es?'Instante de decisión':'Decision epoch'} type="range" min={minFork} max={maxFork} value={t} onChange={e=>setT(+e.target.value)}/><output>{t}</output></label>
   </div>
   <aside className={s.console}>
    <p className={s.tag}>{es?'INFORMACIÓN DISPONIBLE':'AVAILABLE INFORMATION'}</p>
    <div className={s.clockRead}><span>t−1<strong>{m.a[t-1]}</strong></span><span>t<strong>{m.a[t]}</strong></span><span className={s.futureRead}>t+1<strong>?</strong></span></div>
    <div className={s.invariant} data-invariant={m.invariant}><small>{es?'REGLA VÁLIDA · USA t Y t−1':'VALID RULE · READS t AND t−1'}</small><strong>{action(m.A.causal.position)}</strong><p>{es?'Elige 1 si subió en el paso anterior; 0 si no. Misma decisión en ambos futuros.':'Chooses 1 if the previous step rose; 0 otherwise. Same decision in both futures.'}</p><span>✓ {es?'INVARIANTE':'INVARIANT'}</span></div>
    <div className={s.violation} data-leak={m.leakFlips}><small>{es?'REGLA INVÁLIDA · INTENTA LEER t+1':'INVALID RULE · TRIES TO READ t+1'}</small><strong>{es?'Acceso futuro bloqueado':'Future access blocked'}</strong><p>{es?'El oráculo de control decide con el cambio siguiente. Esa lectura se rechazaría antes de actuar.':'The control oracle decides from the next change. That read would be rejected before acting.'}</p><span>! {es?'FUGA TEMPORAL':'TIME LEAK'}</span></div>
    <div className={s.actions}><button type="button" aria-pressed={reveal} onClick={()=>setReveal(!reveal)}>{reveal?(es?'Ocultar futuros':'Hide futures'):(es?'Revelar futuros':'Reveal futures')}</button><button type="button" onClick={()=>{setT(17);setReveal(true)}}>{es?'Reiniciar':'Reset'}</button></div>
   </aside>
  </div>
  <div className={s.results} aria-live="polite">
   {[{label:'A',v:m.A},{label:'B',v:m.B}].map(({label,v})=><article key={label} className={s.result} data-world={label}><header><p>{es?'FUTURO':'FUTURE'} {label}</p><strong>{reveal?fmt(v.delta):'—'}</strong><small>{es?'Cambio siguiente del índice':'Next index change'}</small></header>
    <dl><div><dt>{es?'Decisión válida':'Valid decision'}</dt><dd>{decisionLabel(v.causal,es)}</dd></div><div><dt>{es?'Resultado virtual':'Virtual score'}</dt><dd>{reveal?fmt(v.causalScore):'—'}</dd></div><div className={s.bad}><dt>{es?'Oráculo inválido':'Invalid oracle'}</dt><dd>{reveal?decisionLabel(v.leaked,es):'—'}</dd></div><div className={s.bad}><dt>{es?'Resultado inválido':'Invalid score'}</dt><dd>{reveal?fmt(v.leakedScore):'—'}</dd></div></dl>
   </article>)}
  </div>
  <p className={s.note}>{es?'Índice inventado y puntuación matemática de una unidad fija × cambio siguiente. Sin ticker, capital, cotización, cuenta, comisiones ni órdenes reales. La regla es un ejemplo pedagógico, no una estrategia de inversión; una decisión causal puede perder. El oráculo se calcula exclusivamente para exponer el error.':'Manufactured index and a mathematical score of one fixed unit × next change. No ticker, capital, quotes, account, fees or actual orders. This rule is an educational example, not an investment strategy; a causal decision may lose. The oracle is evaluated solely to expose the error.'}</p>
 </section>
}
