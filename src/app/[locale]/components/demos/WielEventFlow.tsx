import type {QueueLifecycle,UnitPath} from './wielUnitTrace';
import s from './WielQueueLab.module.css';

type Kind='resting'|'filled'|'cancelled'|'arriving';
type Item={id:string;kind:Kind;position:number|null;target:boolean};
type Row=Item&{y:number};
type Group={label:string;items:Item[];kind:Kind};
const colors:Record<Kind,string>={resting:'#91b6ce',filled:'#86e5ce',cancelled:'#f1bd95',arriving:'#d0bcff'};
function layout(groups:Group[],start:number){
 let y=start;const rows:Row[]=[];const labels:{label:string;y:number;kind:Kind;count:number}[]=[];
 for(const g of groups){labels.push({label:g.label,y,kind:g.kind,count:g.items.length});y+=17;
  for(const item of g.items){rows.push({...item,y:y+8});y+=22}y+=8;
 }return {rows,labels,bottom:y};
}
export function WielEventFlow({trace,reveal,es}:{trace:QueueLifecycle|null;reveal:boolean;es:boolean}){
 if(!reveal||!trace)return null;
 const {latest,units}=trace,step=latest.step;
 const byId=new Map(units.map(u=>[u.unitId,u]));
 const item=(u:UnitPath,kind:Kind,pos:number|null):Item=>({id:u.unitId,kind,position:pos,target:u.orderId==='Y'});
 const previous=step===0?[]:units.filter(u=>u.states[step-1]?.state==='resting').sort((a,b)=>a.states[step-1].queuePosition!-b.states[step-1].queuePosition!).map(u=>item(u,'resting',u.states[step-1].queuePosition!+1));
 const incoming=latest.addedThisStep.map(u=>item(byId.get(u.unitId)!,'arriving',null));
 const resting=latest.resting.map((u,i)=>item(byId.get(u.unitId)!,'resting',i+1));
 const filled=latest.filledThisStep.map(u=>item(byId.get(u.unitId)!,'filled',null));
 const cancelled=latest.cancelledThisStep.map(u=>item(byId.get(u.unitId)!,'cancelled',null));
 const from=layout([{label:es?'Antes':'Before',items:previous,kind:'resting'},...(incoming.length?[{label:step===0?(es?'Iniciales':'Initial'):(es?'Llegadas':'Arrivals'),items:incoming,kind:'arriving' as const}]:[])],43);
 const to=layout([{label:es?'En cola':'Resting',items:resting,kind:'resting'},...(filled.length?[{label:es?'Ejecutadas':'Filled',items:filled,kind:'filled' as const}]:[]),...(cancelled.length?[{label:es?'Canceladas':'Cancelled',items:cancelled,kind:'cancelled' as const}]:[])],43);
 const dest=new Map(to.rows.map(r=>[r.id,r]));
 const wires=from.rows.map(a=>({a,b:dest.get(a.id)})).filter((q):q is {a:Row;b:Row}=>!!q.b);
 const H=Math.max(128,from.bottom,to.bottom)+4;
 const pos=(n:number|null)=>n===null?(es?'Sin posición':'No queue position'):(es?'Posición ':'Position ')+n;
 const outcome=(b:Row)=>b.kind==='filled'?(es?'Ejecutada':'Filled'):b.kind==='cancelled'?(es?'Cancelada':'Cancelled'):pos(b.position);
 const sentence=(a:Row,b:Row)=>a.id+' · '+(a.kind==='arriving'?(es?'Llegó':'Arrived'):pos(a.position))+' → '+outcome(b);
 const row=(r:Row,side:number)=>{
  const x=side?202:12;const terminal=r.kind==='filled'||r.kind==='cancelled';
  const caption=terminal?(r.kind==='filled'?'F':'×'):r.kind==='arriving'?'+':String(r.position);
  return <g key={r.id} data-flow-unit={r.id} data-flow-kind={r.kind} data-flow-side={side?'to':'from'} data-position={r.position??undefined}>
   <rect x={x} y={r.y-9} width={106} height={19} rx={3} fill="#12283a" stroke={r.target?'#e8c48b':colors[r.kind]} strokeWidth={r.target?1.6:.8}/>
   <text x={x+7} y={r.y+3} fill={colors[r.kind]} fontSize={12} fontWeight="700">{caption}</text>
   <text x={x+27} y={r.y+3} fill="#edf6fb" fontSize={12} fontFamily="ui-monospace, monospace">{r.id}</text>
  </g>;
 };
 return <div className={s.flow} data-event-flow={step}>
  <div className={s.flowIntro}><p className={s.kicker}>{es?'FLUJO DEL EVENTO':'EVENT FLOW'}</p><p>{es?'Seguí el destino de las unidades de este evento a través de sus trayectorias.':'Follow where this event’s units go, one path at a time.'}</p></div>
  <p className={s.flowEquation} aria-label={es?'Pendientes antes más llegadas igual a pendientes ahora más ejecutadas y canceladas':'Resting before plus arrivals equals resting now plus filled and cancelled'}>{previous.length} + {incoming.length} = {resting.length} + {filled.length} + {cancelled.length}</p>
  <div className={s.flowViewport} role="region" tabIndex={0} aria-label={es?'Diagrama de flujo del evento, desplazable':'Scrollable event flow diagram'}>
   <svg viewBox={`0 0 320 ${H}`} width="320" height={H} className={s.flowSvg} role="img" aria-label={es?'Trayectorias causales del evento seleccionado':'Causal paths of the selected event'} key={step}>
    <rect width="320" height={H} fill="#0c2031"/>
    <text x="12" y="21" fill="#e6f1f8" fontSize="12" fontWeight="700">{step===0?(es?'INICIO':'INITIAL'):(es?'ANTES':'BEFORE')}</text>
    <text x="202" y="21" fill="#e6f1f8" fontSize="12" fontWeight="700">{es?'AHORA':'AFTER'}</text>
    {wires.map(({a,b})=><path key={a.id} data-flow-path={a.id} data-flow-from={a.kind} data-flow-to={b.kind} data-flow-from-position={a.position??undefined} data-flow-to-position={b.position??undefined} d={`M118 ${a.y} C146 ${a.y},174 ${b.y},202 ${b.y}`} fill="none" stroke={a.target?'#e8c48b':colors[b.kind==='resting'&&a.kind==='arriving'?'arriving':b.kind]} strokeWidth={a.target?2.3:1.65} strokeOpacity={b.kind==='resting'?.65:.95} strokeDasharray={b.kind==='cancelled'?'4 3':undefined}><title>{sentence(a,b)}</title></path>)}
    {from.labels.map(g=><text key={g.label} x="12" y={g.y} fill={colors[g.kind]} fontSize="12" fontWeight="600">{g.label} · {g.count}</text>)}
    {to.labels.map(g=><text key={g.label} x="202" y={g.y} fill={colors[g.kind]} fontSize="12" fontWeight="600">{g.label} · {g.count}</text>)}
    {from.rows.map(r=>row(r,0))}{to.rows.map(r=>row(r,1))}
   </svg>
  </div>
  <p className={s.lifeNote}>{es?'En pantallas estrechas podés desplazar el gráfico. F: ejecutada; ×: cancelada; +: llegada. Dorado: orden objetivo. El ordinal dentro de cada orden es una convención ilustrativa, no una identidad observada.':'Scroll the diagram on narrow screens. F: filled; ×: cancelled; +: arrival. Gold: target order. Ordinals within an order are illustrative conventions, not observed identities.'}</p>
  <details><summary className={s.flowSummary}>{es?'Leer trayectorias en texto':'Read paths as text'}</summary><ul className={s.flowText}>{wires.map(({a,b})=><li key={a.id}>{sentence(a,b)}</li>)}</ul></details>
 </div>;
}
