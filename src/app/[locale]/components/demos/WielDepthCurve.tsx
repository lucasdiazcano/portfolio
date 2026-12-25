'use client';
import {useEffect,useId,useMemo,useRef,useState} from 'react';
import type {Book} from './wielDepth';
import {depthSegments,prefixFill} from './wielDepth';
import type {Intent} from './wielReplay';
import s from './WielDepth.module.css';

const cash=(c:number)=>'$'+(c/100).toFixed(2);
export function WielDepthCurve({book,side,quantity,limit,es}:{book:Book;side:Intent['side'];quantity:number;limit:number|null;es:boolean}){
 const id=useId().replaceAll(':','');
 const plot=useRef<HTMLDivElement>(null);const [compact,setCompact]=useState(false);
 useEffect(()=>{const node=plot.current;if(!node)return;const ro=new ResizeObserver(entries=>setCompact(entries[0].contentRect.width<440));ro.observe(node);return()=>ro.disconnect();},[]);
 const chartWidth=compact?320:578, left=compact?40:46, right=chartWidth-(compact?15:30);
 const levels=useMemo(()=>depthSegments(book,side,limit),[book,side,limit]);
 const result=prefixFill(levels,quantity);
 const best=levels[0]?.priceCents??book.midCents;
 const last=levels.at(-1);
 const cap=Math.max(last?.end??1,quantity,1);
 const span=Math.max(1,Math.abs((last?.priceCents??best)-best));
 const x=(v:number)=>left+v/cap*(right-left);
 const y=(p:number)=>154-Math.abs(p-best)/span*112;
 const active=side==='BUY'?'#efb092':'#92d8ed';
 const eligible=levels.filter(l=>l.eligible).at(-1)?.end??0;
 const fillX=x(result.filled),wantX=x(quantity);
 const avg=result.averageCents;
 return <div className={s.curve} data-depth-curve>
  <div className={s.curveHead}><div><small>{es?'VISTA ACUMULADA · MISMO LIBRO FICTICIO':'CUMULATIVE VIEW · SAME FICTIONAL BOOK'}</small><h5>{es?'Cuántas unidades hay antes de otro precio':'How much quantity before the next price'}</h5></div><span>{es?'7 NIVELES':'7 LEVELS'}</span></div>
  <div className={s.curveGrid}>
   <div className={s.curvePlot} ref={plot}>
    <div className={s.curveMeasure}>{es?'¢ de diferencia respecto al mejor precio':'¢ Distance from best quote'}</div>
    <svg viewBox={`0 0 ${chartWidth} 195`} data-compact={compact} role="img" aria-label={es?`Escalera de precios ficticios: ${result.filled} de ${quantity} unidades cubiertas.`:`Fictional price staircase: ${result.filled} of ${quantity} units covered.`}>
     <defs><linearGradient id={id+'-area'} x2="0" y2="1"><stop stopColor={active} stopOpacity=".28"/><stop offset="1" stopColor={active} stopOpacity=".035"/></linearGradient></defs>
     <rect x={left} y="29" width={right-left} height="125" rx="3" fill="#091522" stroke="#375165"/>
     {Array.from({length:compact?3:5},(_,i)=>i/(compact?2:4)).map(t=><g key={t}><line x1={x(cap*t)} y1="29" x2={x(cap*t)} y2="154" stroke="#58768e" opacity=".25" strokeDasharray="2 4"/><text className={s.curveAxis} x={x(cap*t)} y="170" textAnchor="middle">{Math.round(cap*t)}</text></g>)}
     {[0,.5,1].map(t=><g key={t}><line x1={left} y1={154-112*t} x2={right} y2={154-112*t} stroke="#58768e" opacity=".25" strokeDasharray="2 4"/><text className={s.curveAxis} x={left-6} y={158-112*t} textAnchor="end">{Math.round(span*t)}</text></g>)}
     {levels.map((l,i)=><g key={l.start}>
      <rect x={x(l.start)} y={y(l.priceCents)} width={x(l.end)-x(l.start)} height={154-y(l.priceCents)} fill={`url(#${id}-area)`} opacity={l.eligible?1:.25}/>
      {i>0&&<line x1={x(l.start)} y1={y(levels[i-1].priceCents)} x2={x(l.start)} y2={y(l.priceCents)} stroke={active} opacity={l.eligible?.8:.35} strokeDasharray={l.eligible?undefined:'4 3'}/>}
      <line x1={x(l.start)} y1={y(l.priceCents)} x2={x(l.end)} y2={y(l.priceCents)} stroke={active} strokeWidth="2.2" opacity={l.eligible?1:.45} strokeDasharray={l.eligible?undefined:'4 3'}/>
      {i>0&&result.filled>l.start&&<line x1={x(l.start)} y1={y(levels[i-1].priceCents)} x2={x(l.start)} y2={y(l.priceCents)} stroke="#ffe2a0" strokeWidth="2"/>}
      {result.filled>l.start&&<line x1={x(l.start)} y1={y(l.priceCents)} x2={x(Math.min(l.end,result.filled))} y2={y(l.priceCents)} stroke="#ffe2a0" strokeWidth="4" strokeLinecap="round"/>}
      <title>{`${l.start}–${l.end} · ${cash(l.priceCents)} · ${l.eligible?(es?'elegible':'eligible'):(es?'fuera del límite':'beyond limit')}`}</title>
     </g>)}
     {limit!==null&&<line x1={x(eligible)} y1="29" x2={x(eligible)} y2="154" stroke="#e9ab88" strokeDasharray="2 3" strokeWidth="1.5"/>}
     {avg!==null&&<line x1={left} x2={fillX} y1={y(avg)} y2={y(avg)} stroke="#83e1d5" strokeDasharray="5 3" strokeWidth="1.6"/>}
     <line x1={wantX} y1="25" x2={wantX} y2="154" stroke="#ffe2a0" strokeDasharray="4 3" strokeWidth="1.5"/>
     <circle cx={wantX} cy="24" r="4" fill="#ffe2a0"/>
     <text className={s.curveAxis} x={Math.min(right-8,Math.max(left+7,wantX))} y="17" textAnchor="middle">{quantity}</text>
     
     <text className={s.curveAxis} x={(left+right)/2} y="187" textAnchor="middle">{es?'Unidades acumuladas':'Cumulative units'}</text>
    </svg>
    <div className={s.curveLegend}><span><i style={{background:active}}/>{es?'Precio por nivel':'Level price'}</span><span><i style={{background:'#ffe2a0'}}/>{es?'Unidades cubiertas':'Covered units'}</span><span><i style={{background:'#83e1d5'}}/>{es?'Precio medio':'Average price'}</span></div>
   </div>
   <dl className={s.curveReadout}>
    <div><dt>{es?'Disponibles dentro del límite':'Available inside limit'}</dt><dd>{eligible}<small> / {last?.end??0}</small></dd></div>
    <div><dt>{es?'Importe hipotético':'Hypothetical notional'}</dt><dd>{cash(result.notionalCents)}</dd></div>
    <div><dt>{es?'Distancia media al mejor precio':'Average distance from best'}</dt><dd>{avg===null?'—':`${Math.abs(avg-best).toFixed(2)}¢`}</dd></div>
   </dl>
  </div>
  <p>{es?'La línea dorada recorre el volumen cubierto; las unidades restantes siguen sin cubrir. La media es ponderada por unidades. Es una hipótesis de un libro estático, no una ejecución ni una predicción.':'Gold traces the covered quantity; the rest remains unfilled. The average is quantity-weighted. This is a frozen-book hypothetical, not an execution or a prediction.'}</p>
 </div>;
}
