// A deliberately small, deterministic paper-market model. No broker, quotes or API.
export const prices = {AAPL:224.5,NVDA:138.2,TSLA:312,MSFT:422.8,GGAL:58.4,YPF:34.1,SPY:598,META:585,AMZN:205.5,GOOGL:186.3} as const;
export type SymbolId=keyof typeof prices;
export type Intent={side:'BUY'|'SELL';symbol:SymbolId;quantity:number;limit:number|null};
export type Candle={open:number;high:number;low:number;close:number;volume:number};
export type Replay={intent:Intent;placed:number;tick:number;status:'waiting'|'filled'|'cancelled'|'expired';fill:number|null};
export const startTick=23, lastTick=39, quantityCap=50,notionalCap=25000;
const money=(x:number)=>Math.round(x*100)/100;
export function parseIntent(raw:string):Intent|null{
 const s=raw.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
 const m=s.match(/^(BUY|SELL|COMPRAR|VENDER)\s+(\d+)\s+([A-Z]{2,6})(?:\s+(?:(?:AT|A)\s+)?(MARKET|MERCADO)|\s+(?:LIMIT|LIMITE|@)\s+\$?(\d+(?:[.,]\d{1,2})?))?$/);
 if(!m || !Object.prototype.hasOwnProperty.call(prices,m[3]))return null;
 const quantity=Number(m[2]), limit=m[5]?Number(m[5].replace(',','.')):null;
 if(!Number.isSafeInteger(quantity)||quantity<=0||(limit!==null&&(!Number.isFinite(limit)||limit<=0)))return null;
 return {side:m[1]==='BUY'||m[1]==='COMPRAR'?'BUY':'SELL',symbol:m[3] as SymbolId,quantity,limit};
}
export function candles(symbol:SymbolId):Candle[]{
 const ref=prices[symbol],seed=[...symbol].reduce((s,c)=>s+c.charCodeAt(0),0);
 const series:Candle[]=[];
 for(let i=0;i<=lastTick;i++){
  const x=i-startTick;
  const f=i<=startTick?.022*Math.sin(i*.49+seed)+.010*Math.cos(i*1.27)-.00085*(startTick-i): -.004*x+.00028*x*x+.011*Math.sin(x*.78);
  const base=.022*Math.sin(startTick*.49+seed)+.010*Math.cos(startTick*1.27);
  const close=i===startTick?ref:money(ref*(1+f-(i<=startTick?base:0)));
  const open=series[i-1]?.close??money(close*.991);
  const spread=ref*(.003+.002*(1+Math.sin(i*2.35+seed)));
  series.push({open,close,high:money(Math.max(open,close)+spread),low:money(Math.min(open,close)-spread),volume:Math.round(10+64*Math.abs(Math.sin(i*1.31+seed))+Math.abs(close-open)/ref*2300)});
 }
 return series;
}
export function rules(intent:Intent|null){
 if(!intent)return {syntax:false,quantity:false,notional:false};
 return {syntax:true,quantity:intent.quantity<=quantityCap,notional:intent.quantity*(intent.limit??prices[intent.symbol])<=notionalCap};
}
export function confirm(intent:Intent):Replay|null{
 if(!Object.values(rules(intent)).every(Boolean))return null;
 const ref=prices[intent.symbol];
 const filled=intent.limit===null||(intent.side==='BUY'?ref<=intent.limit:ref>=intent.limit);
 return {intent,placed:startTick,tick:startTick,status:filled?'filled':'waiting',fill:filled?ref:null};
}
export function advance(replay:Replay):Replay{
 if(replay.status!=='waiting')return replay;
 const tick=Math.min(lastTick,replay.tick+1), price=candles(replay.intent.symbol)[tick].close;
 // Close-only quote replay: no intrabar queue, spread, liquidity, slippage or real fills.
 const hit=replay.intent.limit!==null&&(replay.intent.side==='BUY'?price<=replay.intent.limit:price>=replay.intent.limit);
 return {...replay,tick,status:hit?'filled':tick===lastTick?'expired':'waiting',fill:hit?price:null};
}
export const cancel=(r:Replay):Replay=>r.status==='waiting'?{...r,status:'cancelled'}:r;
