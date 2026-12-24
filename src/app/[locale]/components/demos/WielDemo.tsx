'use client';
import { useId, useMemo, useState } from 'react';
import { ArrowRight, Check, LockKeyhole, RotateCcw, StepForward } from 'lucide-react';
import { advance,cancel,candles,confirm,lastTick,parseIntent,prices,quantityCap,notionalCap,rules,startTick,type Intent,type Replay } from './wielReplay';
import s from './WielLab.module.css';
import {WielDepth} from './WielDepth';

const examples={es:['Comprar 10 AAPL límite 220','Vender 4 NVDA a mercado','Comprar 100 TSLA','Comprar 25 MSFT límite 415'],en:['Buy 10 AAPL limit 220','Sell 4 NVDA at market','Buy 100 TSLA','Buy 25 MSFT limit 415']};
const usd=(v:number)=>'$'+v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});

function MarketChart({intent,replay,es}:{intent:Intent|null;replay:Replay|null;es:boolean}){
 const id=useId().replace(/:/g,'');
 const symbol=intent?.symbol??'AAPL',rows=useMemo(()=>candles(symbol),[symbol]);
 const tick=replay?.tick??startTick;
 const [inspect,setInspect]=useState<number|null>(null);
 const inspected=Math.min(tick,inspect??tick),sample=rows[inspected];
 const limit=intent?.limit??null;
 const data=rows.slice(0,tick+1),domain=rows.slice(0,startTick+1), ref=prices[symbol];
 // Keep scale fixed while replay advances; extreme limit is explicitly outside the frame.
 const min=Math.min(...domain.map(c=>c.low),ref*.955),max=Math.max(...domain.map(c=>c.high),ref*1.045);
 const x=(i:number)=>39+i*13.2, y=(p:number)=>24+(max-p)/(max-min)*166;
 const cap=(p:number)=>Math.min(190,Math.max(24,y(p)));
 const marker=replay?.status==='filled'?replay.fill:null;
 const end=data[data.length-1],levels=Array.from({length:5},(_,i)=>max-(max-min)*i/4);
 return <div className={s.market}>
  <div className={s.marketHeader}><div><small>{es?'MERCADO SINTÉTICO':'SYNTHETIC MARKET'}</small><strong>{symbol}<span> / USD</span></strong></div><div className={s.quote}>{usd(end.close)}<small>{es?'Cierre de muestra':'Sample close'} {tick+1}/{lastTick+1}</small></div></div>
  <svg viewBox="0 0 635 246" onPointerMove={e=>{if(e.pointerType==='mouse'){const r=e.currentTarget.getBoundingClientRect();setInspect(Math.max(0,Math.min(tick,Math.round(((e.clientX-r.left)/r.width*635-39)/13.2))));}}} onPointerLeave={()=>setInspect(null)} role="img" aria-label={es?`Velas sintéticas de ${symbol}, cierre ${usd(end.close)}, ${tick+1} muestras`:`Synthetic ${symbol} candles, close ${usd(end.close)}, ${tick+1} samples`}>
   <defs><linearGradient id={id+'bg'} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#14263b"/><stop offset="1" stopColor="#08111c"/></linearGradient><pattern id={id+'future'} width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 8 8 0" stroke="#8eb5cb" strokeOpacity=".08"/></pattern><clipPath id={id+'clip'}><rect x="25" y="20" width="535" height="172"/></clipPath></defs>
   <rect x="25" y="20" width="535" height="172" fill={`url(#${id}bg)`}/>
   <rect x={x(tick)+7} y="20" width={Math.max(0,560-x(tick)-7)} height="172" fill={`url(#${id}future)`}/>
   {levels.map((p,i)=><g key={i}><path d={`M25 ${y(p)} H560`} stroke="#7295b0" strokeOpacity=".22" strokeDasharray="3 4"/><text x="569" y={y(p)+4} fill="#b7cadb" fontSize="11">{p.toFixed(1)}</text></g>)}
   {[0,8,16,24,32,39].map(i=><g key={i}><line x1={x(i)} x2={x(i)} y1="20" y2="226" stroke="#7895ad" strokeOpacity=".13"/><text x={x(i)} y="239" textAnchor="middle" fill="#9fb3c7" fontSize="10">{i+1}</text></g>)}
   <g clipPath={`url(#${id}clip)`}>
    {data.map((c,i)=>{const up=c.close>=c.open,color=up?'#80d6ee':'#efac8b';return <g key={i} className={s.candle} data-fresh={i===tick&&tick>startTick}><path d={`M${x(i)} ${y(c.high)} V${y(c.low)}`} stroke={color} opacity=".8"/><rect x={x(i)-4} y={Math.min(y(c.open),y(c.close))} width="8" height={Math.max(1.4,Math.abs(y(c.close)-y(c.open)))} rx="1" fill={color}/></g>})}
    <path d={`M25 ${cap(ref)} H560`} stroke="#adcbe4" strokeDasharray="2 5" opacity=".6"/>
    {limit!==null&&<path d={`M25 ${cap(limit)} H560`} stroke="#e8c48b" strokeWidth="1.8" strokeDasharray="6 4"/>}
    <line x1={x(tick)} x2={x(tick)} y1="20" y2="192" stroke="#ebf6ff" opacity=".65"/>
    {inspected!==tick&&<g><line x1={x(inspected)} x2={x(inspected)} y1="20" y2="192" stroke="#87dbff" strokeDasharray="3 3"/><line x1="25" x2="560" y1={cap(sample.close)} y2={cap(sample.close)} stroke="#87dbff" strokeDasharray="3 3"/><circle cx={x(inspected)} cy={cap(sample.close)} r="4.5" fill="#0b1a24" stroke="#87dbff" strokeWidth="1.5"/></g>}
    {marker!==null&&<g><circle cx={x(tick)} cy={cap(marker)} r="8" fill="#0b1a24" stroke="#87dbff" strokeWidth="2"/><path d={`M${x(tick)-3} ${cap(marker)} l2 2 5 -6`} fill="none" stroke="#d7f6ff" strokeWidth="1.8"/></g>}
   </g>
   <text x="29" y="12" fontSize="11" fill="#8caac0">{es?'PRECIO':'PRICE'}</text>
   <text x="29" y="205" fontSize="9" fill="#8caac0">VOL</text>
   {data.map((c,i)=><rect key={i} x={x(i)-4} y={225-c.volume*.21} width="8" height={c.volume*.21} rx="1" fill={c.close>=c.open?'#5b99ac':'#9d6b58'} opacity=".65"/>)}
  </svg>
  <div className={s.inspect}>
    <label htmlFor={id+'inspect'}>{es?'Inspeccionar vela':'Inspect candle'} <output>#{String(inspected+1).padStart(2,'0')}</output></label>
    <input id={id+'inspect'} type="range" min="0" max={tick} value={inspected} onChange={e=>setInspect(Number(e.target.value)===tick?null:Number(e.target.value))} onDoubleClick={()=>setInspect(null)}/>
    <dl>{[{label:es?'Apertura':'Open',value:usd(sample.open)},{label:es?'Máximo':'High',value:usd(sample.high)},{label:es?'Mínimo':'Low',value:usd(sample.low)},{label:es?'Cierre':'Close',value:usd(sample.close)},{label:'Vol',value:String(sample.volume)}].map(m=><div key={m.label}><dt>{m.label}</dt><dd>{m.value}</dd></div>)}</dl>
  </div>
  <div className={s.chartLegend}><span><i/>{es?'Cierre inicial':'Initial close'} {usd(ref)}</span>{limit!==null&&<span className={s.limit}><i/>{es?'Límite':'Limit'} {usd(limit)}{(limit<min||limit>max)&&(es?' (fuera de escala)':' (out of scale)')}</span>}<span>{es?'Trama: futuro oculto':'Hatched: unrevealed future'}</span></div>
 </div>
}

export function WielDemo({locale}:{locale:'es'|'en'}){
 const es=locale==='es',id=useId();
 const [draft,setDraft]=useState(examples[locale][0]),[submitted,setSubmitted]=useState(examples[locale][0]);
 const [replay,setReplay]=useState<Replay|null>(null);
 const [log,setLog]=useState<string[]>([]);
 const intent=useMemo(()=>parseIntent(submitted),[submitted]),gates=rules(intent),valid=Object.values(gates).every(Boolean);
 const dirty=draft.trim()!==submitted.trim();
 const submit=(value:string)=>{setDraft(value);setSubmitted(value);setReplay(null);setLog([]);};
 const record=(next:Replay)=>{setReplay(next);setLog(prev=>[`#${String(next.tick+1).padStart(2,'0')} · ${next.status.toUpperCase()}${next.fill!==null?' · '+usd(next.fill):''}`,...prev].slice(0,6));};
 const labels={waiting:es?'Esperando precio límite':'Waiting for limit quote',filled:es?'Coincidencia simulada':'Simulated price match',cancelled:es?'Cancelada localmente':'Cancelled locally',expired:es?'Sin coincidencia al finalizar':'No match at end of replay'};
 const notional=intent?intent.quantity*(intent.limit??prices[intent.symbol]):null;
 return <section className={s.shell} aria-label={es?'Simulador local Wiel':'Wiel local paper simulator'} id="wiel-simulator" tabIndex={-1} data-case-stop data-wiel-lab>
  <header className={s.head}><div><p>02 / WIEL · DRAGONFLY</p><h3>{es?'Del lenguaje al mercado.':'From language to market.'}</h3><p>{es?'Convertí una instrucción en una orden estructurada, probá sus límites y avanzá un mercado sintético.':'Turn an instruction into a structured order, test its policy limits, then advance a synthetic market.'}</p></div><span className={s.sandbox}><LockKeyhole size={14}/>{es?'SANDBOX · SIN ÓRDENES REALES':'SANDBOX · NO REAL ORDERS'}</span></header>
  <div className={s.presets}>{examples[locale].map(p=><button key={p} aria-pressed={submitted===p} type="button" onClick={()=>submit(p)}>{p}</button>)}</div>
  <form className={s.intent} onSubmit={e=>{e.preventDefault();submit(draft);}}><label htmlFor={id}>{es?'Instrucción de orden':'Order instruction'}</label><div><input id={id} value={draft} onChange={e=>setDraft(e.target.value)} maxLength={100} autoComplete="off"/><button type="submit">{es?'Evaluar':'Evaluate'} <ArrowRight size={16}/></button></div></form>
  <div className={s.flow} aria-label={es?'Flujo causal de la orden':'Causal order flow'}>
   {[{tag:'01',title:es?'Intención':'Intent',value:intent?`${intent.side} ${intent.quantity} ${intent.symbol}`:'—',status:intent?'pass':'block'},{tag:'02',title:es?'Reglas':'Policy',value:valid?(es?'3 / 3 válidas':'3 / 3 pass'):(es?'Bloqueada':'Blocked'),status:valid?'pass':'block'},{tag:'03',title:es?'Confirmación':'Human gate',value:replay?(es?'Registrada':'Recorded'):(es?'Pendiente':'Pending'),status:replay?'pass':'idle'},{tag:'04',title:es?'Mercado':'Market replay',value:replay?labels[replay.status]:'—',status:replay?.status==='filled'?'pass':'idle'}].map(v=><div key={v.tag} className={s.flowStep} data-status={v.status}><small>{v.tag} / {v.title}</small><strong>{v.value}</strong></div>)}
  </div>
  <div className={s.workbench}><MarketChart intent={intent} replay={replay} es={es}/><aside className={s.policy} aria-live="polite">
    <p>{es?'MOTOR DE REGLAS LOCAL':'LOCAL RULE ENGINE'}</p>
    {([{ok:gates.syntax,label:es?'Sintaxis y ticker conocido':'Syntax & known ticker',detail:intent?`${intent.side} · ${intent.limit===null?'MARKET':'LIMIT'}`:(es?'Usá el formato de los ejemplos.':'Use the example command format.')},{ok:gates.quantity,label:es?'Cantidad máxima':'Maximum quantity',detail:`${intent?.quantity??'—'} / ${quantityCap}`},{ok:gates.notional,label:es?'Nocional de la orden':'Order notional',detail:`${notional===null?'—':usd(notional)} / ${usd(notionalCap)}`}]).map(g=><div className={s.rule} key={g.label} data-ok={g.ok}><span className={s.ruleIcon}>{g.ok?<Check size={14}/>:<LockKeyhole size={14}/>}</span><div><strong>{g.label}</strong><small>{g.detail}</small></div><b>{g.ok?'PASS':'BLOCK'}</b></div>)}
    <div className={s.outcome} role="status"><small>{es?'RESULTADO':'OUTCOME'}</small><strong>{replay?labels[replay.status]:dirty?(es?'Evaluá el texto editado':'Evaluate edited text'):valid?(es?'Lista para confirmar':'Ready to confirm'):(es?'Orden bloqueada':'Order blocked')}</strong>{replay?.fill!==null&&replay?.fill!==undefined&&<span>{usd(replay.fill)} × {replay.intent.quantity} = {usd(replay.fill*replay.intent.quantity)}</span>}</div>
    {!replay?<button className={s.primary} type="button" disabled={!valid||dirty} onClick={()=>{if(intent){const next=confirm(intent);if(next)record(next);}}}>{es?'Confirmar simulación':'Confirm simulation'} <ArrowRight size={16}/></button>:<div className={s.replayActions}><button className={s.primary} type="button" disabled={replay.status!=='waiting'} onClick={()=>record(advance(replay))}>{es?'Avanzar una vela':'Advance one candle'} <StepForward size={16}/></button><button disabled={replay.status!=='waiting'} type="button" onClick={()=>record(cancel(replay))}>{es?'Cancelar':'Cancel'}</button><button type="button" onClick={()=>{setReplay(null);setLog([]);}}><RotateCcw size={14}/>{es?'Reiniciar':'Reset'}</button></div>}
  </aside></div>
  <WielDepth key={submitted} intent={intent} tick={replay?.tick??startTick} es={es}/>
  {log.length>0&&<div className={s.audit} aria-live="polite"><small>{es?'EVENTOS DE ESTA SESIÓN':'THIS SESSION’S EVENTS'}</small>{log.map((e,i)=><code key={i}>{e}</code>)}</div>}
  <p className={s.note}>{es?'Este laboratorio reproduce precios fabricados y evalúa el precio de cierre de cada vela. No usa cotizaciones, API, cuenta, cartera ni dinero real. La coincidencia por cierre no usa el libro ilustrativo de liquidez ni modela colas, deslizamiento o posiciones; demuestra únicamente la regla.':'This lab replays manufactured prices and evaluates each candle’s close. No quotes, API, account, portfolio or real money are used. The close-price match does not use the illustrative liquidity book or model queue priority, slippage or positions; it only demonstrates the rule.'}</p>
 </section>;
}
