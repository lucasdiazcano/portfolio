'use client';
import {useId,useState} from 'react';
import {syntheticQueueContrast,syntheticQueueTimeline,type QueueSnapshot,type QueueEvent} from './wielFifo';
import s from './WielQueueLab.module.css';

const contrast=syntheticQueueContrast(),extended=syntheticQueueTimeline();
const label=(e:QueueEvent|null,es:boolean)=>{
 if(!e)return es?'Cola inicial':'Initial queue';
 if(e.kind==='observation')return es?'Se observa un contacto de precio':'Observed price touch';
 if(e.kind==='cancel')return (es?'Cancelar ':'Cancel ')+e.quantity+' · '+e.id;
 if(e.kind==='add')return (es?'Entra ':'Arriving ')+e.quantity+' · '+e.id;
 return (es?'Cruce entrante: ':'Incoming opposite quantity: ')+e.quantity;
};
function QueueScene({snapshot:a,title,es,reveal,capacity}:{snapshot:QueueSnapshot;title:string;es:boolean;reveal:boolean;capacity:number}){
 const total=a.totalResting;
 const units=a.orders.flatMap(o=>Array.from({length:o.remaining},(_,i)=>({id:o.id,key:o.id+'-'+i})));
 const filled=a.executions.map(e=>e.id+' '+e.quantity).join(' · ');
 const executionUnits=a.executions.flatMap(e=>Array.from({length:e.quantity},(_,i)=>({id:e.id,key:e.id+'-'+i})));
 return <article className={s.branch} aria-label={title} data-queue-branch={title}>
   <div className={s.branchHead}><strong>{title}</strong><span>{!reveal&&a.event?.kind==='cancel'?(es?'Cancelar ':'Cancel ')+a.event.quantity:label(a.event,es)}</span></div>
   <div className={s.laneHead}><span>{es?'PRIMERO EN LA COLA':'FRONT OF QUEUE'} <b>→</b></span><span>{total} {es?'unidades':'units'}</span></div>
   <div className={s.lane} role="img" aria-label={reveal?(es?'Cola restante: ':'Remaining queue: ')+units.map(u=>u.id).join(' '):(es?'Cantidad agregada: ':'Aggregate quantity: ')+total} style={{gridTemplateColumns:'repeat('+capacity+',minmax(0,1fr))'}}>
    {Array.from({length:capacity},(_,i)=>{const u=units[i];return <span key={i} className={s.unit} data-state={u?(reveal&&u.id==='Y'?'target':'resting'):'empty'} data-order={reveal&&u?u.id:undefined}>{u?(reveal?u.id:'·'):''}</span>})}
   </div>
   <div className={s.execution}><span>{es?'Ejecutado en este evento':'Executed in this event'}</span><strong>{reveal?(filled||'—'):(a.executions.reduce((n,e)=>n+e.quantity,0)||'—')}</strong></div>
   <div className={s.executedTokens} role="img" aria-label={reveal?(es?'Unidades ejecutadas: ':'Executed units: ')+(filled||'—'):(es?'Cantidad ejecutada: ':'Executed quantity: ')+executionUnits.length}>{executionUnits.length?executionUnits.map(u=><span key={u.key} className={s.executedUnit} data-executed-order={reveal?u.id:undefined} data-highlight={reveal&&u.id==='Y'}>{reveal?u.id:'·'}</span>):<small>{es?'Este evento no ejecuta unidades.':'No units filled by this event.'}</small>}</div>
   <div className={s.target}>
    <span className={s.kicker}>{es?'ORDEN Y · OBJETIVO':'ORDER Y · TARGET'}</span>
    {reveal?<div className={s.targetNumbers}><div><strong data-target-filled={a.targetFilled}>{a.targetFilled}/{a.targetOriginal}</strong><small>{es?'ejecutadas':'filled'}</small></div><div><b>{a.targetResting}</b><small>{es?'pendientes':'resting'}</small></div><div><b>{a.ahead===null?'—':a.ahead}</b><small>{es?'por delante':'ahead'}</small></div></div>:<p>{es?'No se puede deducir del volumen agregado.':'Cannot be deduced from aggregate depth.'}</p>}
   </div>
   <dl className={s.ledger}><div><dt>{es?'En la cola':'Resting'}</dt><dd>{a.totalResting}</dd></div><div><dt>{es?'Ejecutado':'Filled'}</dt><dd>{a.totalFilled}</dd></div><div><dt>{es?'Cancelado':'Cancelled'}</dt><dd>{a.totalCancelled}</dd></div></dl>
   <p className={s.equation}>{a.totalSubmitted} = {a.totalResting} + {a.totalFilled} + {a.totalCancelled}</p>
 </article>;
}
export function WielQueueLab({locale}:{locale:'es'|'en'}){
 const es=locale==='es',id=useId();
 const [long,setLong]=useState(false),[step,setStep]=useState(3),[reveal,setReveal]=useState(true);
 const list=long?extended:contrast.aheadCancelled,other=contrast.behindCancelled,active=list[step],B=other[Math.min(step,3)];
 const max=list.length-1;
 const choose=(mode:boolean)=>{setLong(mode);setStep(mode?0:3);setReveal(true)};
 const move=(n:number)=>setStep(Math.max(0,Math.min(max,n)));
 return <section id="queue-lab" data-case-stop tabIndex={-1} className={s.section} aria-labelledby="queue-title" data-queue-step={step} data-queue-mode={long?'extended':'contrast'}>
   <header className={s.header}><p className={s.kicker}>WIEL / {es?'MECÁNICA DE EVENTOS':'EVENT MECHANICS'}</p><h2 id="queue-title">{es?'Misma profundidad. Distinta ejecución.':'Same depth. Different execution.'}</h2><p>{es?'Dos colas ficticias con prioridad FIFO muestran exactamente el mismo volumen y las mismas operaciones agregadas. Cambiá el evento o revelá las identidades para ver por qué la orden Y no recibe el mismo resultado.':'Two fictional FIFO queues show exactly the same aggregate depth and trades. Change the event or reveal the identities to see why order Y does not receive the same outcome.'}</p></header>
   <div className={s.panel}>
    <div className={s.toolbar}>
     <div role="group" aria-label={es?'Escenario':'Scenario'} className={s.modes}><button type="button" aria-pressed={!long} onClick={()=>choose(false)}>{es?'Dos colas':'Two queues'}</button><button type="button" aria-pressed={long} onClick={()=>choose(true)}>{es?'Secuencia parcial':'Partial-fill sequence'}</button></div>
     <button type="button" aria-pressed={reveal} onClick={()=>setReveal(v=>!v)}>{reveal?(es?'Ocultar identidades':'Hide identities'):(es?'Revelar identidades':'Reveal identities')}</button>
    </div>
    <p className={s.tapeLabel}>{es?'REGISTRO AGREGADO · VOLUMEN PENDIENTE':'AGGREGATE TAPE · RESTING QUANTITY'}</p><div className={s.tape} aria-label={es?'Eventos sintéticos':'Synthetic event tape'}>
     {list.map((a,i)=><button type="button" key={i} aria-pressed={step===i} onClick={()=>move(i)}><span>{String(i).padStart(2,'0')}</span><strong>{a.totalResting}</strong><small>{es?'en cola':'resting'}</small></button>)}
    </div>
    <div className={s.eventBar}>
     <div><p className={s.kicker}>{es?'EVENTO LÓGICO':'LOGICAL EVENT'} {step+1} / {list.length}</p><strong>{!long&&step===2?(es?'Se cancelan cuatro unidades en ambas colas':'Four units are cancelled in both queues'):label(active.event,es)}</strong></div>
     <span>{es?'Cruce acumulado':'Cumulative crossing'}: <b>{active.totalOpposing}</b></span>
    </div>
    <div className={s.branches} data-single={long}>
      <QueueScene snapshot={active} title={long?(es?'Cola detallada':'Detailed queue'):(reveal?(es?'Se cancela por delante':'Cancellation ahead'):(es?'Cola A':'Queue A'))} es={es} reveal={reveal} capacity={long?35:11}/>
      {!long&&<QueueScene snapshot={B} title={reveal?(es?'Se cancela por detrás':'Cancellation behind'):(es?'Cola B':'Queue B')} es={es} reveal={reveal} capacity={11}/>}
    </div>
    <div className={s.result} aria-live="polite"><div><p className={s.kicker}>{es?'LO OBSERVABLE':'OBSERVABLE DATA'}</p><strong>{active.totalResting} {es?'pendientes':'resting'} · {active.totalOpposing} {es?'entrantes':'incoming'}</strong></div>
    <div><p className={s.kicker}>{es?'SUPOSICIÓN INSUFICIENTE':'INVALID ASSUMPTION'}</p><strong>{es?'Solo contacto de precio':'Price touch alone'}: {active.naiveFilled}/{active.targetOriginal}</strong><small>{es?'No constituye una ejecución.':'Does not constitute a fill.'}</small></div></div>
    <div className={s.controls}><button type="button" disabled={step===0} onClick={()=>move(step-1)}>{es?'← Anterior':'← Previous'}</button><input type="range" id={id+'step'} min={0} max={max} value={step} aria-label={es?'Evento lógico':'Logical event'} aria-valuetext={String(step+1)+' / '+list.length} onChange={e=>move(Number(e.target.value))}/><button type="button" disabled={step===max} onClick={()=>move(step+1)}>{es?'Siguiente →':'Next →'}</button><button type="button" onClick={()=>move(0)}>{es?'Reiniciar':'Reset'}</button></div>
    <p className={s.scope}>{es?'Demostración educativa de una única cola FIFO a un nivel ficticio. Un contacto de precio es una observación externa, no una ejecución. Sin ticker, dinero, cuentas, conexión a bróker ni recomendación. No modela otras reglas de bolsas, demoras ni prioridad entre niveles.':'Educational demonstration of one FIFO queue at a fictional level. A price touch is an external observation, not an execution. No ticker, money, accounts, broker connection or recommendation. Other venue rules, latency and priority across levels are not modeled.'} <a href="https://www.coinbase.com/international-exchange/legal/trading-rules" target="_blank" rel="noreferrer">{es?'Ejemplo de una regla oficial':'Example of an official rule'} ↗</a></p>
   </div>
   <noscript><p className={s.scope}>{es?'Comparación estática del último evento; habilitá JavaScript para recorrer la cola.':'Static comparison at the final event; enable JavaScript to step through the queue.'}</p></noscript>
 </section>
}
