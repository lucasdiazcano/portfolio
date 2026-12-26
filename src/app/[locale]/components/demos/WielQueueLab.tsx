'use client';
import {useId,useState,type CSSProperties} from 'react';
import {syntheticQueueContrast,syntheticQueueTimeline,type QueueSnapshot,type QueueEvent} from './wielFifo';
import {queueLifecycle,type QueueLifecycle} from './wielUnitTrace';
import s from './WielQueueLab.module.css';
import {WielEventFlow} from './WielEventFlow';

const contrast=syntheticQueueContrast(),extended=syntheticQueueTimeline();
const label=(e:QueueEvent|null,es:boolean,reveal=true)=>{
 if(!e)return es?'Cola inicial':'Initial queue';
 if(e.kind==='observation')return e.touch?(es?'Se observa un contacto de precio':'Observed price touch'):(es?'Observación sin contacto de precio':'Observation without price touch');
 if(e.kind==='cancel')return (es?'Cancelar ':'Cancel ')+e.quantity+(reveal?' · '+e.id:'');
 if(e.kind==='add')return (es?'Entra ':'Arriving ')+e.quantity+(reveal?' · '+e.id:'');
 return (es?'Cruce entrante: ':'Incoming opposite quantity: ')+e.quantity;
};
const heading=(e:QueueEvent|null,es:boolean)=>{
 if(!e)return es?'INI':'INIT';
 if(e.kind==='observation')return es?'OBS':'OBS';
 if(e.kind==='add')return '+'+e.quantity+' '+e.id;
 if(e.kind==='cancel')return '−'+e.quantity+' '+e.id;
 return '↔'+e.quantity;
};
function Lifecycle({trace,es,title}:{trace:QueueLifecycle;es:boolean;title:string}){
 const {units,columns,latest}=trace;
 const region=(es?'Historial por unidad, ':'Unit lifecycle, ')+title;
 return <div className={s.lifecycle} data-lifecycle-step={trace.latest.step}>
  <div className={s.lifecycleIntro}><div><p className={s.kicker}>{es?'TRAZA CAUSAL · HASTA ESTE EVENTO':'CAUSAL TRACE · THROUGH THIS EVENT'}</p><h3>{es?'Cada unidad tiene una trayectoria.':'Each unit has a path.'}</h3></div><span>{units.length} {es?'enviadas':'submitted'}</span></div>
  <div className={s.lifecycleLegend}><span><i data-life-state="resting"/>{es?'En cola · posición':'Resting · position'}</span><span><i data-life-state="filled"/>{es?'F · ejecutada':'F · filled'}</span><span><i data-life-state="cancelled"/>{es?'× · cancelada':'× · cancelled'}</span><span><i data-highlight="true"/>{es?'Orden objetivo':'Target order'}</span></div>
  <div className={s.lifecycleViewport} data-lifecycle-scroll role="region" tabIndex={0} aria-label={region}>
   <table className={s.lifecycleTable} style={{'--events':columns.length} as CSSProperties}>
    <caption className={s.srOnly}>{region}. {es?'Filas: unidades ficticias; columnas: eventos observados. Las cifras indican posición en la cola, desde uno.':'Rows: fictional units; columns: observed events. Numbers show queue position, starting at one.'}</caption>
    <thead><tr><th scope="col">{es?'UNIDAD':'UNIT'}</th>{columns.map(c=><th key={c.step} scope="col" data-current={c.step===latest.step} title={label(c.event,es)}><span>{String(c.step).padStart(2,'0')}</span><b>{heading(c.event,es)}</b></th>)}</tr></thead>
    <tbody>{units.map((u,i)=><tr key={u.unitId} data-lifecycle-unit={u.unitId} data-target={u.orderId==='Y'} data-order-start={i===0||units[i-1].orderId!==u.orderId}>
     <th scope="row">{u.unitId}</th>
     {u.states.map(c=>{
      const gate=c.transition&&(c.state==='filled'||c.state==='cancelled');
      const resting=c.state==='resting',pos=c.queuePosition===null?'—':String(c.queuePosition+1);
      const state=resting?'resting':gate?c.state:c.state==='notBorn'?'notBorn':'terminal';
      const desc=resting?(es?'En cola, posición ':'Resting, position ')+pos:
       c.state==='notBorn'?(es?'Aún no enviada':'Not yet submitted'):
       gate?(c.state==='filled'?(es?'Ejecutada en este evento':'Filled at this event'):(es?'Cancelada en este evento':'Cancelled at this event')):
       c.state==='filled'?(es?'Ya ejecutada':'Already filled'):(es?'Ya cancelada':'Already cancelled');
      return <td key={c.step} data-step={c.step} data-life-state={state} data-current={c.step===latest.step} data-position={resting?pos:undefined} title={desc}>
       <span className={s.lifeCell} aria-hidden="true">{resting?pos:gate?(c.state==='filled'?'F':'×'):''}</span><span className={s.srOnly}>{desc}</span>
      </td>;
     })}
    </tr>)}</tbody>
   </table>
  </div>
  <div className={s.lifecycleOutcome}><span>{latest.resting.length} {es?'pendientes':'resting'}</span><span>{latest.filledThisStep.length} {es?'ejecutadas ahora':'filled now'}</span><span>{latest.cancelledThisStep.length} {es?'canceladas ahora':'cancelled now'}</span></div>
  <p className={s.lifeNote}>{columns.length>5?(es?'Deslizá la tabla para ver más eventos y unidades. ':'Scroll the table to see more events and units. '):''}{es?'Numeración ilustrativa dentro de cada orden: las ejecuciones consumen las unidades restantes más antiguas y las cancelaciones las más nuevas. Las unidades son fungibles; el registro agregado no identifica unidades individuales.':'Illustrative numbering within each order: fills consume the oldest remaining units and cancellations the newest. Units are fungible; aggregate records do not identify individual units.'}</p>
 </div>;
}

function QueueScene({snapshot:a,title,es,reveal,capacity,lifecycle,flow}:{snapshot:QueueSnapshot;title:string;es:boolean;reveal:boolean;capacity:number;lifecycle:QueueLifecycle|null;flow:boolean}){
 const total=a.totalResting;
 const units=a.orders.flatMap(o=>Array.from({length:o.remaining},(_,i)=>({id:o.id,key:o.id+'-'+i})));
 const filled=a.executions.map(e=>e.id+' '+e.quantity).join(' · ');
 const executionUnits=a.executions.flatMap(e=>Array.from({length:e.quantity},(_,i)=>({id:e.id,key:e.id+'-'+i})));
 return <article className={s.branch} aria-label={title} data-queue-branch={title}>
   <div className={s.branchHead}><strong>{title}</strong><span>{label(a.event,es,reveal)}</span></div>
   <div className={s.laneHead}><span>{es?'PRIMERO EN LA COLA':'FRONT OF QUEUE'} <b>→</b></span><span>{total} {es?'unidades':'units'}</span></div>
   <div className={s.lane} role="img" aria-label={reveal?(es?'Cola restante: ':'Remaining queue: ')+units.map(u=>u.id).join(' '):(es?'Cantidad agregada: ':'Aggregate quantity: ')+total} style={{gridTemplateColumns:'repeat('+capacity+',minmax(0,1fr))'}}>
    {Array.from({length:capacity},(_,i)=>{const u=units[i];return <span key={i} className={s.unit} data-state={u?(reveal&&u.id==='Y'?'target':'resting'):'empty'} data-order={reveal&&u?u.id:undefined}>{u?(reveal?u.id:'·'):''}</span>})}
   </div>
   <div className={s.execution}><span>{es?'Ejecutado en este evento':'Executed in this event'}</span><strong>{reveal?(filled||'—'):(a.executions.reduce((n,e)=>n+e.quantity,0)||'—')}</strong></div>
   <div className={s.executedTokens} role="img" aria-label={reveal?(es?'Unidades ejecutadas: ':'Executed units: ')+(filled||'—'):(es?'Cantidad ejecutada: ':'Executed quantity: ')+executionUnits.length}>{executionUnits.length?executionUnits.map(u=><span key={u.key} className={s.executedUnit} data-executed-order={reveal?u.id:undefined} data-highlight={reveal&&u.id==='Y'}>{reveal?u.id:'·'}</span>):<small>{es?'Este evento no ejecuta unidades.':'No units filled by this event.'}</small>}</div>
   <div className={s.target}>
    <span className={s.kicker}>{reveal?(es?'ORDEN Y · OBJETIVO':'ORDER Y · TARGET'):(es?'ORDEN OBJETIVO':'TARGET ORDER')}</span>
    {reveal?<div className={s.targetNumbers}><div><strong data-target-filled={a.targetFilled}>{a.targetFilled}/{a.targetOriginal}</strong><small>{es?'ejecutadas':'filled'}</small></div><div><b>{a.targetResting}</b><small>{es?'pendientes':'resting'}</small></div><div><b>{a.ahead===null?'—':a.ahead}</b><small>{es?'por delante':'ahead'}</small></div></div>:<p>{es?'No se puede deducir del volumen agregado.':'Cannot be deduced from aggregate depth.'}</p>}
   </div>
   <dl className={s.ledger}><div><dt>{es?'En la cola':'Resting'}</dt><dd>{a.totalResting}</dd></div><div><dt>{es?'Ejecutado':'Filled'}</dt><dd>{a.totalFilled}</dd></div><div><dt>{es?'Cancelado':'Cancelled'}</dt><dd>{a.totalCancelled}</dd></div></dl>
   <p className={s.equation}>{a.totalSubmitted} = {a.totalResting} + {a.totalFilled} + {a.totalCancelled}</p>
   {reveal&&lifecycle?(flow?<WielEventFlow trace={lifecycle} reveal={reveal} es={es}/>:<Lifecycle trace={lifecycle} es={es} title={title}/>):<div className={s.lifecycleHidden} role="status"><p className={s.kicker}>{es?'TRAZAS NO OBSERVABLES':'UNOBSERVABLE PATHS'}</p><p>{es?'El registro agregado no contiene identidades ni destinos por unidad. Revelá identidades para ver la reconstrucción ficticia hasta el evento seleccionado.':'Aggregate records contain no identities or individual-unit outcomes. Reveal identities to inspect the fictional reconstruction through the selected event.'}</p></div>}
 </article>;
}
export function WielQueueLab({locale}:{locale:'es'|'en'}){
 const es=locale==='es',id=useId();
 const [long,setLong]=useState(false),[step,setStep]=useState(3),[reveal,setReveal]=useState(true),[flow,setFlow]=useState(false);
 const list=long?extended:contrast.aheadCancelled,other=contrast.behindCancelled,active=list[step],B=other[Math.min(step,3)];
 const max=list.length-1;
 const choose=(mode:boolean)=>{setLong(mode);setStep(mode?0:3)};
 const traceA=queueLifecycle(list,step,reveal),traceB=long?null:queueLifecycle(other,Math.min(step,3),reveal);
 const move=(n:number)=>setStep(Math.max(0,Math.min(max,n)));
 return <section id="queue-lab" data-case-stop tabIndex={-1} className={s.section} aria-labelledby="queue-title" data-queue-step={step} data-queue-mode={long?'extended':'contrast'} data-queue-reveal={reveal}>
   <header className={s.header}><p className={s.kicker}>WIEL / {es?'MECÁNICA DE EVENTOS':'EVENT MECHANICS'}</p><h2 id="queue-title">{es?'Misma profundidad. Distinta ejecución.':'Same depth. Different execution.'}</h2><p>{es?'Dos colas ficticias con prioridad FIFO muestran exactamente el mismo volumen y las mismas operaciones agregadas. Cambiá el evento o revelá las identidades para ver por qué una misma orden puede recibir otro resultado.':'Two fictional FIFO queues show exactly the same aggregate depth and trades. Change the event or reveal the identities to see why the same order can receive a different outcome.'}</p></header>
   <div className={s.panel}>
    <div className={s.toolbar}>
     <div role="group" aria-label={es?'Escenario':'Scenario'} className={s.modes}><button type="button" aria-pressed={!long} onClick={()=>choose(false)}>{es?'Dos colas':'Two queues'}</button><button type="button" aria-pressed={long} onClick={()=>choose(true)}>{es?'Secuencia parcial':'Partial-fill sequence'}</button></div>
     <button type="button" aria-pressed={flow} disabled={!reveal} onClick={()=>setFlow(v=>!v)}>{flow?(es?'Ver tabla histórica':'View history table'):(es?'Ver flujo por evento':'View event flow')}</button>
     <button type="button" aria-pressed={reveal} onClick={()=>setReveal(v=>!v)}>{reveal?(es?'Ocultar identidades':'Hide identities'):(es?'Revelar identidades':'Reveal identities')}</button>
    </div>
    <p className={s.tapeLabel}>{es?'REGISTRO AGREGADO · VOLUMEN PENDIENTE':'AGGREGATE TAPE · RESTING QUANTITY'}</p><div className={s.tape} aria-label={es?'Eventos sintéticos':'Synthetic event tape'}>
     {list.map((a,i)=><button type="button" key={i} aria-pressed={step===i} onClick={()=>move(i)}><span>{String(i).padStart(2,'0')}</span><strong>{i<=step?a.totalResting:'—'}</strong><small>{i<=step?(es?'en cola':'resting'):(es?'no observado':'unobserved')}</small></button>)}
    </div>
    <div className={s.eventBar}>
     <div><p className={s.kicker}>{es?'EVENTO LÓGICO':'LOGICAL EVENT'} {step+1} / {list.length}</p><strong>{!long&&step===2?(es?'Se cancelan cuatro unidades en ambas colas':'Four units are cancelled in both queues'):label(active.event,es,reveal)}</strong></div>
     <span>{es?'Entrantes acumuladas':'Cumulative incoming'}: <b>{active.totalOpposing}</b> · {es?'Ejecutadas':'Matched'}: <b>{active.totalFilled}</b> · {es?'No asignadas':'Unallocated'}: <b data-queue-unallocated={active.totalUnallocated}>{active.totalUnallocated}</b></span>
    </div>
    <div className={s.branches} data-single={long}>
      <QueueScene snapshot={active} title={long?(es?'Cola detallada':'Detailed queue'):(reveal&&step>=2?(es?'Se cancela por delante':'Cancellation ahead'):(es?'Cola 1':'Queue 1'))} es={es} reveal={reveal} capacity={long?Math.max(active.totalSubmitted,1):11} lifecycle={traceA} flow={flow}/>
      {!long&&<QueueScene snapshot={B} title={reveal&&step>=2?(es?'Se cancela por detrás':'Cancellation behind'):(es?'Cola 2':'Queue 2')} es={es} reveal={reveal} capacity={11} lifecycle={traceB} flow={flow}/>}
    </div>
    <div className={s.result} aria-live="polite"><div><p className={s.kicker}>{es?'LO OBSERVABLE':'OBSERVABLE DATA'}</p><strong>{active.totalResting} {es?'pendientes':'resting'} · {active.totalOpposing} {es?'entrantes':'incoming'}</strong></div>
    <div><p className={s.kicker}>{es?'SUPOSICIÓN INSUFICIENTE':'INVALID ASSUMPTION'}</p><strong>{es?'Solo contacto de precio':'Price touch alone'}{reveal?': '+active.naiveFilled+'/'+active.targetOriginal:''}</strong><small>{es?'No constituye una ejecución; no revela el destino de una orden.':'Does not constitute a fill; it does not reveal an order’s outcome.'}</small></div></div>
    <div className={s.controls}><button type="button" disabled={step===0} onClick={()=>move(step-1)}>{es?'← Anterior':'← Previous'}</button><input type="range" id={id+'step'} min={0} max={max} value={step} aria-label={es?'Evento lógico':'Logical event'} aria-valuetext={String(step+1)+' / '+list.length} onChange={e=>move(Number(e.target.value))}/><button type="button" disabled={step===max} onClick={()=>move(step+1)}>{es?'Siguiente →':'Next →'}</button><button type="button" onClick={()=>move(0)}>{es?'Reiniciar':'Reset'}</button></div>
    <p className={s.scope}>{es?'Demostración educativa de una única cola FIFO a un nivel ficticio. Un contacto de precio es una observación externa, no una ejecución. Sin ticker, dinero, cuentas, conexión a bróker ni recomendación. No modela otras reglas de bolsas, demoras ni prioridad entre niveles. Ocultar identidades es un recurso didáctico; los datos ficticios están en el navegador.':'Educational demonstration of one FIFO queue at a fictional level. A price touch is an external observation, not an execution. No ticker, money, accounts, broker connection or recommendation. Other venue rules, latency and priority across levels are not modeled. Hiding identities is a teaching aid; the fictional data are in the browser.'} <a href="https://www.coinbase.com/international-exchange/legal/trading-rules" target="_blank" rel="noreferrer">{es?'Ejemplo de una regla oficial':'Example of an official rule'} ↗</a></p>
   </div>
   <noscript><p className={s.scope}>{es?'Comparación estática del último evento; habilitá JavaScript para recorrer la cola.':'Static comparison at the final event; enable JavaScript to step through the queue.'}</p></noscript>
 </section>
}
