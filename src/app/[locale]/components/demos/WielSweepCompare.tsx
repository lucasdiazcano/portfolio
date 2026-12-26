'use client';
import {useState} from 'react';
import {ASKS, LIMITS, compareSweeps,type Branch} from './wielSweepCompare';
import s from './WielSweepCompare.module.css';
const money=(c:number,es:boolean,digits=2)=>(c/100).toLocaleString(es?'es-AR':'en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits});
function BranchView({branch,es,quantity,step,limit}:{branch:Branch;es:boolean;quantity:number;step:number;limit:number|null}){
 const done=step===ASKS.length;const type=limit===null?'market':'limit';
 return <article className={s.branch} data-sweep-branch={type} data-sweep-filled={branch.filled} data-sweep-remaining={branch.remaining} data-sweep-notional={branch.notionalCents}>
  <header className={s.branchHead}><div><p>{limit===null?(es?'A / MERCADO':'A / MARKET'):(es?'B / LÍMITE IOC':'B / IOC LIMIT')}</p><h3>{limit===null?(es?'Sin tope de precio':'No price cap'):(es?'Tope ':'Cap ')+money(limit,es)}</h3></div><b>{branch.filled}/{quantity}</b></header>
  <div className={s.priceLegend}><span>{es?'PRECIO':'PRICE'}</span><span>{es?'LIBRO ORIGINAL':'INITIAL BOOK'}</span><span>{es?'USADAS':'USED'}</span></div>
  <div className={s.ladder}>
   {branch.levels.map((l,i)=><div key={l.priceCents} className={s.row} data-sweep-price={l.priceCents} data-sweep-used={l.filled} data-sweep-resting={l.remaining} data-eligible={l.eligible} data-visited={i<step}>
    <span className={s.price}>{money(l.priceCents,es)}</span>
    <div className={s.track} aria-hidden="true"><div className={s.total} style={{width:`${l.initial/8*100}%`}}><div className={s.used} style={{width:`${l.filled/l.initial*100}%`}}/><div className={s.rest} style={{width:`${l.remaining/l.initial*100}%`}}/></div></div>
    <span className={s.count}>{l.filled}/{l.initial}</span>
    <small className={s.status}>{!l.eligible?(es?'Fuera del límite':'Beyond cap'):i>=step?(es?'Aún no visitado':'Not visited yet'):l.filled>0?(es?'Consumidas':'Consumed'):(es?'Sin consumo':'No consumption')}</small>
   </div>)}
  </div>
  <dl className={s.metrics}>
   <div><dt>{es?'Importe hipotético':'Hypothetical notional'}</dt><dd>{money(branch.notionalCents,es)}</dd></div>
   <div><dt>{es?'Precio medio ponderado':'Weighted fill price'}</dt><dd data-sweep-average={branch.averageCents??undefined}>{branch.averageCents===null?'—':money(branch.averageCents,es,4)}</dd></div>
   <div><dt>{done?(limit===null?(es?'Sin asignar':'Unallocated'):(es?'Canceladas (IOC)':'Cancelled (IOC)')):(es?'Por evaluar':'Pending inspection')}</dt><dd>{branch.remaining}</dd></div>
   <div><dt>{es?'Cantidad que sigue en libro':'Quantity left in book'}</dt><dd>{branch.levels.reduce((n,l)=>n+l.remaining,0)}</dd></div>
  </dl>
  <p className={s.ledger}>{quantity} = {branch.filled} + {branch.remaining} <span>{es?'solicitadas = consumidas + no consumidas':'requested = filled + unfilled'}</span></p>
 </article>;
}
export function WielSweepCompare({locale}:{locale:'es'|'en'}){
 const es=locale==='es';const [quantity,setQuantity]=useState(18),[limit,setLimit]=useState(10005),[step,setStep]=useState(ASKS.length);
 const {market,capped}=compareSweeps(quantity,limit,step);
 const done=step===ASKS.length;
 const updateQuantity=(n:number)=>{setQuantity(n);setStep(ASKS.length)};
 const updateLimit=(n:number)=>{setLimit(n);setStep(ASKS.length)};
 return <section id="depth-counterfactual" tabIndex={-1} data-case-stop className={s.lab} aria-labelledby="depth-counterfactual-title" data-sweep-step={step} data-sweep-quantity={quantity} data-sweep-limit={limit}>
  <header><p className={s.kicker}>WIEL / {es?'CONTRAFACTUAL DIDÁCTICO':'EDUCATIONAL COUNTERFACTUAL'}</p><h2 id="depth-counterfactual-title">{es?'Dos órdenes, el mismo libro.':'Two orders, the same book.'}</h2>
   <p>{es?'Compará dos compras hipotéticas e independientes. La de mercado recorre las ofertas de menor a mayor precio. La limitada IOC solo consume ofertas a su precio máximo o menor; el resto se cancela. La segunda comparación vuelve al mismo libro inicial, no modifica el resultado de la primera.':'Compare two independent hypothetical buys. The market order sweeps asks from lowest to highest price. The immediate-or-cancel (IOC) limit only consumes asks at or below its cap; its remainder is cancelled. The second comparison starts from the same original book, not the outcome of the first.'}</p></header>
  <div className={s.controls} data-sweep-controls>
   <label>{es?'Cantidad hipotética':'Hypothetical quantity'}<output>{quantity}</output><input type="range" min="1" max="30" step="1" value={quantity} aria-label={es?'Cantidad hipotética':'Hypothetical quantity'} onChange={e=>updateQuantity(Number(e.target.value))}/></label>
   <label>{es?'Precio límite IOC':'IOC price cap'}<select aria-label={es?'Precio límite IOC':'IOC price cap'} value={limit} onChange={e=>updateLimit(Number(e.target.value))}>{LIMITS.map(x=><option key={x} value={x}>{money(x,es)}</option>)}</select></label>
  </div>
  <div className={s.timeline} data-sweep-controls>
   <div className={s.timelineText}><small>{es?'INSPECCIÓN POR NIVEL':'LEVEL INSPECTION'}</small><strong>{step===0?(es?'Libro inicial':'Initial book'):done?(es?'Comparación completa':'Comparison complete'):(es?'Hasta precio ':'Through price ')+money(ASKS[step-1].priceCents,es)}</strong></div>
   <div className={s.steps}><button type="button" onClick={()=>setStep(0)}>{es?'Reiniciar':'Reset'}</button><button type="button" disabled={step===0} onClick={()=>setStep(x=>x-1)}>{es?'Anterior':'Previous'}</button><button type="button" disabled={done} onClick={()=>setStep(x=>x+1)}>{es?'Siguiente nivel':'Next level'}</button><button type="button" disabled={done} onClick={()=>setStep(ASKS.length)}>{es?'Resultado':'Result'}</button></div>
  </div>
  <div className={s.legend}><span><i className={s.legendFill}/>{es?'Consumidas':'Consumed'}</span><span><i className={s.legendRest}/>{es?'Restantes en libro':'Remaining in book'}</span><span><i className={s.legendCap}/>{es?'Fuera del límite':'Beyond cap'}</span></div>
  <div className={s.branches}><BranchView branch={market} limit={null} es={es} quantity={quantity} step={step}/><BranchView branch={capped} limit={limit} es={es} quantity={quantity} step={step}/></div>
  <div className={s.result} aria-live="polite" aria-atomic="true"><div><small>{es?'DIFERENCIA DE COBERTURA':'FILL DIFFERENCE'}</small><strong data-sweep-difference={market.filled-capped.filled}>{market.filled-capped.filled} {es?'unidades':'units'}</strong></div><p>{done?(es?'El límite aporta una restricción de precio, pero puede dejar cantidad sin ejecutar. En este libro fijo, el mercado puede quedar sin profundidad.':'The limit imposes a price constraint but may leave units unfilled. In this frozen book, the market order can run out of available depth.'):(es?'Recorré los precios para ver cómo cambia la cobertura.':'Step through the prices to see how the fill changes.')}</p></div>
  <p className={s.note}>{es?'Unidades y precios inventados, sin moneda ni activo identificable. El precio medio se calcula como importe total dividido por cantidad consumida; no es el VWAP de un mercado. No hay tarifas, otros participantes, tiempos de red ni reglas de protección del mercado. El sobrante de mercado se deja sin asignar dentro de este libro finito. No se conecta a cuentas ni envía órdenes.':'Fictional units and prices, no currency or identifiable asset. Weighted fill price is total notional divided by filled quantity, not market-wide VWAP. No fees, other participants, network latency or market protection rules. Any market remainder is unallocated within this finite book. No accounts or order transmission.'} <a href="https://www.coinbase.com/international-exchange/legal/trading-rules">{es?'Ejemplo de reglas oficiales':'Example official rules'}</a>.</p>
  <noscript><style>{'#depth-counterfactual [data-sweep-controls]{display:none!important}'}</style><p className={s.note}>{es?'Comparación fija: se solicitan 18 unidades y límite de 100,05.':'Fixed comparison: 18 requested units and limit 100.05.'}</p></noscript>
 </section>;
}
