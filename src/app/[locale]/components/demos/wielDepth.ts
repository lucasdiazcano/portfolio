// Synthetic ladder around a manufactured candle. All monetary arithmetic is in cents.
// This is an independent teaching fixture, never an execution model of the quote replay.
import type {Intent, SymbolId} from './wielReplay';
export type Level={priceCents:number;size:number};
export type Book={midCents:number;bids:Level[];asks:Level[]};
export type Sweep={filled:number;remaining:number;notionalCents:number;averageCents:number|null;consumed:number[]};
export function syntheticBook(symbol:SymbolId,tick:number,close:number):Book {
 if(!Number.isSafeInteger(tick)||tick<0||!Number.isFinite(close)||close<=0)throw new RangeError('Invalid synthetic quote');
 const midCents=Math.round(close*100);
 if(!Number.isSafeInteger(midCents)||midCents<8||midCents>1_000_000_000)throw new RangeError('Synthetic quote outside ladder range');
 const seed=[...symbol].reduce((a,c)=>a*31+c.charCodeAt(0),17)>>>0;
 let state=(seed^Math.imul(tick+1,0x9e3779b1))>>>0;
 const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 const spread=Math.max(1,Math.round(midCents*.0004));
 const step=Math.max(1,Math.round(midCents*.0012));
 const side=(direction:number)=>Array.from({length:7},(_,i)=>({
   priceCents:midCents+direction*(spread+step*i),
   size:Math.round(7+random()*20+i*3+(i===3?16:0))
 }));
 return {midCents,bids:side(-1),asks:side(1)};
}
export function sweepBook(book:Book,side:Intent['side'],quantity:number,limitCents:number|null):Sweep {
 if(!Number.isSafeInteger(quantity)||quantity<1||quantity>1000|| (limitCents!==null&&(!Number.isSafeInteger(limitCents)||limitCents<1)))throw new RangeError('Invalid illustrative demand');
 const levels=side==='BUY'?book.asks:book.bids;
 let remaining=quantity,notionalCents=0;
 const consumed=levels.map(l=>{
  const eligible=limitCents===null||(side==='BUY'?l.priceCents<=limitCents:l.priceCents>=limitCents);
  const take=eligible?Math.min(remaining,l.size):0;
  remaining-=take;notionalCents+=take*l.priceCents;return take;
 });
 const filled=quantity-remaining;
 return {filled,remaining,notionalCents,averageCents:filled?notionalCents/filled:null,consumed};
}
