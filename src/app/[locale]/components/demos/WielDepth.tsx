'use client';
import {useId,useMemo,useState} from 'react';
import { ArrowDownLeft, ArrowUpRight, Layers3 } from 'lucide-react';
import {candles,type Intent,type SymbolId} from './wielReplay';
import {syntheticBook,sweepBook,type Book,type Sweep} from './wielDepth';
import s from './WielDepth.module.css';
import {WielDepthCurve} from './WielDepthCurve';

const dollars=(c:number)=>'$'+(c/100).toFixed(2);
const xyz=(x:number,y:number,z:number)=>[x,y,z] as const;
type Point=ReturnType<typeof xyz>;

function DepthSculpture({book,result,side,es,angle}:{book:Book;result:Sweep;side:Intent['side'];es:boolean;angle:number}){
 const id=useId().replaceAll(':','');
 const theta=angle*Math.PI/180;
 // Orthographic projection: X is level, Y actual quantity, Z is cosmetic slab thickness.
 const project=([x,y,z]:Point)=>[348+x*Math.cos(theta)*41+z*Math.sin(theta)*45,252-y*2.32+x*Math.sin(theta)*12-z*Math.cos(theta)*24];
 const pt=(p:Point)=>project(p).map(v=>v.toFixed(2)).join(',');
 const poly=(points:Point[])=>points.map(pt).join(' ');
 const cube=(x:number,z:number,h:number,w:number,d:number,y0=0)=>{
  const a=xyz(x-w/2,y0,z),b=xyz(x+w/2,y0,z),c=xyz(x+w/2,h,z),e=xyz(x-w/2,h,z);
  return {front:poly([a,b,c,e]),right:poly([b,xyz(x+w/2,y0,z+d),xyz(x+w/2,h,z+d),c]),left:poly([a,xyz(x-w/2,y0,z+d),xyz(x-w/2,h,z+d),e]),top:poly([e,c,xyz(x+w/2,h,z+d),xyz(x-w/2,h,z+d)])};
 };
 const rows=[...book.bids.map((l,i)=>({...l,x:-i-1,kind:'bid' as const,index:i})),...book.asks.map((l,i)=>({...l,x:i+1,kind:'ask' as const,index:i}))].sort((a,b)=>angle>=0?a.x-b.x:b.x-a.x);
 const active=side==='BUY'?'ask':'bid';
 const renderCube=(x:number,h:number,kind:string,y0=0,d=.66)=>{
   const faces=cube(x,.12,h,.73,d,y0);
   const color=kind==='fill'?'#ffe2a0':kind==='bid'?'#8adce9':'#e4a589';
   return <g><polygon points={angle>=0?faces.left:faces.right} fill={`url(#${id}-${kind}-side)`} stroke={color} strokeOpacity=".3" strokeWidth=".6"/><polygon points={faces.front} fill={`url(#${id}-${kind}-front)`} stroke={color} strokeOpacity=".62" strokeWidth=".7"/><polygon points={faces.top} fill={`url(#${id}-${kind}-top)`} stroke={color} strokeWidth=".8"/></g>;
 };
 return <svg className={s.sculpture} role="img" aria-label={es?`Libro de ejemplo: siete precios de compra y siete de venta; ${result.filled} unidades consumidas de ${result.filled+result.remaining} solicitadas`:`Illustrative depth: seven bids and seven asks; ${result.filled} of ${result.filled+result.remaining} requested units consumed`} viewBox="0 0 696 350" preserveAspectRatio="none">
  <defs>
   <linearGradient id={id+'-floor'} x2=".8" y2="1"><stop stopColor="#142c42"/><stop offset=".58" stopColor="#0a1927"/><stop offset="1" stopColor="#060f1a"/></linearGradient>
   <linearGradient id={id+'-bg'} x2=".9" y2="1"><stop stopColor="#18354b"/><stop offset=".62" stopColor="#091a29"/><stop offset="1" stopColor="#070d17"/></linearGradient>
   {[['bid','#286a85','#86dcea','#0e344c','#b5f3fa'],['ask','#835245','#e9ab88','#492e35','#ffd0a3'],['fill','#8c6b36','#ffe1a0','#594228','#fff6d0']].map(([key,a,b,c,d])=><g key={key}>
    <linearGradient id={id+'-'+key+'-front'} x1="0" y1="1" x2=".8" y2="0"><stop stopColor={a}/><stop offset="1" stopColor={b}/></linearGradient>
    <linearGradient id={id+'-'+key+'-side'} x2="1" y2="1"><stop stopColor={a}/><stop offset="1" stopColor={c}/></linearGradient>
    <linearGradient id={id+'-'+key+'-top'} x2="1" y2="1"><stop stopColor={d}/><stop offset="1" stopColor={b}/></linearGradient>
   </g>)}
  </defs>
  <rect width="696" height="350" fill={`url(#${id}-bg)`}/>
  <polygon points={poly([xyz(-7.65,0,-.35),xyz(7.65,0,-.35),xyz(7.65,0,2),xyz(-7.65,0,2)])} fill={`url(#${id}-floor)`} stroke="#66839b" strokeOpacity=".55"/>
  {[0,15,30,45,60].map(y=><g key={y}><line x1={project(xyz(-7.6,y,1.65))[0]} y1={project(xyz(-7.6,y,1.65))[1]} x2={project(xyz(7.6,y,1.65))[0]} y2={project(xyz(7.6,y,1.65))[1]} stroke="#789eb9" strokeOpacity=".24" strokeDasharray="3 5"/><text className={s.axis} x="24" y={project(xyz(-7.6,y,1.65))[1]+4} textAnchor="end">{y}</text></g>)}
  {[-7,-6,-5,-4,-3,-2,-1,0,1,2,3,4,5,6,7].map(x=><line key={x} x1={project(xyz(x,0,-.35))[0]} y1={project(xyz(x,0,-.35))[1]} x2={project(xyz(x,0,2))[0]} y2={project(xyz(x,0,2))[1]} stroke="#7ea3bd" strokeOpacity=".16"/>)}
  <polygon points={poly([xyz(-.53,.1,-.3),xyz(.53,.1,-.3),xyz(.53,.1,1.8),xyz(-.53,.1,1.8)])} fill="#e9c48b" opacity=".13" stroke="#e9c48b" strokeDasharray="3 4"/>
  {rows.map(l=>{const take=l.kind===active?result.consumed[l.index]:0;return <g key={l.kind+l.index}><title>{`${dollars(l.priceCents)} · ${l.size} ${es?'unidades':'units'} · ${take} ${es?'consumidas':'consumed'}`}</title>
    <polygon points={poly([xyz(l.x-.41,.01,-.18),xyz(l.x+.41,.01,-.18),xyz(l.x+.41,.01,1.3),xyz(l.x-.41,.01,1.3)])} fill={l.kind==='bid'?'#528f9e':'#966d57'} opacity=".24"/>
    {l.size>take&&renderCube(l.x,l.size-take,l.kind)}
    {take>0&&renderCube(l.x,l.size,'fill',l.size-take)}
    <text className={s.barValue} x={project(xyz(l.x,l.size,.44))[0]} y={project(xyz(l.x,l.size,.44))[1]-10} textAnchor="middle" fill={take?'#ffe1a0':'#c6dbe5'}>{l.size}</text>
  </g>})}
  <line x1={project(xyz(0,0,1.7))[0]} y1={project(xyz(0,0,1.7))[1]} x2={project(xyz(0,66,1.7))[0]} y2={project(xyz(0,66,1.7))[1]} stroke="#efce93" strokeOpacity=".78" strokeDasharray="3 5"/>
  <g className={s.desktopLabels}><text className={s.axisKey} x="25" y="26">{es?'TAMAÑO POR NIVEL · UNIDADES':'SIZE PER LEVEL · UNITS'}</text>
  <text className={s.axisKey} x="671" y="26" textAnchor="end">{es?'PRECIOS FABRICADOS':'MANUFACTURED PRICES'}</text>
  <text className={s.sideKey} x="96" y="321" fill="#99e5ef">{es?'COMPRADORES':'BIDS'}</text>
  <text className={s.axis} x="96" y="338">{dollars(book.bids[6].priceCents)} → {dollars(book.bids[0].priceCents)}</text>
  <text className={s.sideKey} x="600" y="321" textAnchor="end" fill="#ffd0ab">{es?'VENDEDORES':'ASKS'}</text>
  <text className={s.axis} x="600" y="338" textAnchor="end">{dollars(book.asks[0].priceCents)} → {dollars(book.asks[6].priceCents)}</text>
  <text className={s.axisKey} x="348" y="321" textAnchor="middle">{es?'DIFERENCIAL':'SPREAD'}</text>
  <text className={s.axis} x="348" y="338" textAnchor="middle">{dollars(book.asks[0].priceCents-book.bids[0].priceCents)}</text></g>
 </svg>;
}

export function WielDepth({intent,tick,es}:{intent:Intent|null;tick:number;es:boolean}){
 const symbol:SymbolId=intent?.symbol??'AAPL';
 const sample=useMemo(()=>candles(symbol)[tick],[symbol,tick]);
 const book=useMemo(()=>syntheticBook(symbol,tick,sample.close),[symbol,tick,sample.close]);
 const [size,setSize]=useState(Math.min(100,intent?.quantity??24));
 const [side,setSide]=useState<Intent['side']>(intent?.side??'BUY');
 const [respect,setRespect]=useState(false);
 const [angle,setAngle]=useState(16);
 const [curve,setCurve]=useState(false);
 const limit=intent?.limit!==null&&intent?.limit!==undefined&&side===intent.side&&respect?Math.round(intent.limit*100):null;
 const result=sweepBook(book,side,size,limit);
 const levels=side==='BUY'?book.asks:book.bids;
 return <section className={s.lab} data-wiel-depth aria-label={es?'Laboratorio de profundidad de mercado':'Market depth laboratory'}>
  <header className={s.head}><div className={s.kicker}><Layers3 size={16}/><span>02B / {es?'ESTUDIO DE LIQUIDEZ':'LIQUIDITY STUDY'}</span></div><span className={s.badge}>{es?'LIBRO FICTICIO':'FICTIONAL BOOK'}</span><h4>{es?'Qué hay detrás del precio':'What lies behind a price'}</h4><p>{es?'Las columnas representan las unidades disponibles a cada precio. Una orden hipotética consume primero las ofertas más convenientes; las unidades doradas muestran cuánto tomaría de cada nivel.':'Each column is available quantity at a price. A hypothetical order consumes the best quotes first; gold shows exactly how many units it would take from each level.'}</p></header>
  <div className={s.deck}>
   <div className={s.visual}>
    <div className={s.visualHeader}><div><small>{symbol} / {es?'CIERRE DE MUESTRA':'SAMPLE CLOSE'} #{tick+1}</small><strong>{dollars(book.midCents)}</strong></div><div className={s.legend}><span><i data-kind="bid"/>{es?'Compra':'Bid'}</span><span><i data-kind="ask"/>{es?'Venta':'Ask'}</span><span><i data-kind="fill"/>{es?'Consumo':'Consumed'}</span></div></div>
    <div className={s.mobileUnits}>{es?'UNIDADES POR NIVEL':'UNITS PER LEVEL'}</div>
    <DepthSculpture book={book} result={result} side={side} es={es} angle={angle}/>
    <div className={s.mobileReadout}><div><small>{es?'COMPRA':'BIDS'}</small><b>{dollars(book.bids[6].priceCents)}–{dollars(book.bids[0].priceCents)}</b></div><div><small>{es?'DIFERENCIAL':'SPREAD'}</small><b>{dollars(book.asks[0].priceCents-book.bids[0].priceCents)}</b></div><div><small>{es?'VENTA':'ASKS'}</small><b>{dollars(book.asks[0].priceCents)}–{dollars(book.asks[6].priceCents)}</b></div></div>
    <label className={s.range}>{es?'Perspectiva':'Perspective'} <output>{angle}°</output><input aria-label={es?'Perspectiva':'Perspective'} type="range" min="-22" max="22" value={angle} onChange={e=>setAngle(Number(e.target.value))}/></label>
   </div>
   <div className={s.scenario}>
    <small>{es?'HIPÓTESIS INDEPENDIENTE':'INDEPENDENT WHAT-IF'}</small>
    <div className={s.sides}><button type="button" aria-pressed={side==='BUY'} onClick={()=>setSide('BUY')}><ArrowUpRight size={16}/>{es?'Comprar':'Buy'}</button><button type="button" aria-pressed={side==='SELL'} onClick={()=>setSide('SELL')}><ArrowDownLeft size={16}/>{es?'Vender':'Sell'}</button></div>
    <label className={s.range}>{es?'Unidades hipotéticas':'Hypothetical units'} <output>{size}</output><input aria-label={es?'Unidades hipotéticas':'Hypothetical units'} type="range" min="1" max="100" value={size} onChange={e=>setSize(Number(e.target.value))}/></label>
    {intent?.limit!==null&&intent?.limit!==undefined&&intent.side===side&&<label className={s.check}><input type="checkbox" checked={respect} onChange={e=>setRespect(e.target.checked)}/>{es?'Respetar límite evaluado':'Respect evaluated limit'} {dollars(Math.round(intent.limit*100))}</label>}
    <dl className={s.stats}><div><dt>{es?'Consumidas':'Consumed'}</dt><dd>{result.filled}<span>/{size}</span></dd></div><div><dt>{es?'Precio medio':'Average price'}</dt><dd>{result.averageCents===null?'—':dollars(result.averageCents)}</dd></div><div><dt>{es?'Sin cubrir':'Unfilled'}</dt><dd>{result.remaining}</dd></div></dl>
    <div className={s.levels} aria-label={es?'Detalle del consumo hipotético':'Hypothetical consumption detail'}>
     <div className={s.tableHeader}><span>{es?'PRECIO':'PRICE'}</span><span>{es?'UNIDADES':'UNITS'}</span><span>{es?'USADAS':'USED'}</span></div>
     {levels.map((l,i)=><div className={s.level} key={l.priceCents}><span>{dollars(l.priceCents)}</span><span>{l.size}</span><b data-used={result.consumed[i]>0}>{result.consumed[i]}</b><i style={{width:`${result.consumed[i]/l.size*100}%`}}/></div>)}
    </div>
   </div>
  </div>
  <button type="button" className={s.curveToggle} aria-expanded={curve} onClick={()=>setCurve(v=>!v)}>{curve?(es?"Ocultar curva acumulada":"Hide cumulative curve"):(es?"Ver curva acumulada":"Show cumulative curve")}</button>
  {curve&&<WielDepthCurve book={book} side={side} quantity={size} limit={limit} es={es}/>}
  <p className={s.disclaimer}>{es?'Ejemplo determinista independiente del motor de coincidencia por cierre de arriba. No ejecuta órdenes, no consulta cotizaciones, no modela prioridad temporal ni recomienda operaciones.':'Deterministic illustration separate from the close-price matching engine above. No orders, live quotes, time-priority matching or trading recommendations.'}</p>
 </section>;
}
