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

/** Prefix geometry for the fictional order-book exhibit. No price prediction.
 * Each segment has exact integer-cents notional and half-open quantity interval.
 */
export type DepthSegment = {start:number;end:number;priceCents:number;notionalBefore:number;notionalAfter:number;eligible:boolean};
export function depthSegments(book:Book, side:Intent['side'], limitCents:number|null):DepthSegment[]{
 if((side!=='BUY'&&side!=='SELL')||(limitCents!==null&&(!Number.isSafeInteger(limitCents)||limitCents<1)))throw new RangeError('Invalid fictional side or limit');
 const levels=side==='BUY'?book.asks:book.bids;
 let end=0,notional=0;let previous=side==='BUY'?-Infinity:Infinity;
 return levels.map(l=>{
  if(!Number.isSafeInteger(l.size)||l.size<=0||!Number.isSafeInteger(l.priceCents)||l.priceCents<=0||
     (side==='BUY'?l.priceCents<previous:l.priceCents>previous))throw new RangeError('Invalid fictional ladder');
  const start=end,notionalBefore=notional;
  end+=l.size;notional+=l.priceCents*l.size;previous=l.priceCents;
  if(!Number.isSafeInteger(end)||!Number.isSafeInteger(notional))throw new RangeError('Fictional ladder exceeds exact integer range');
  return {start,end,priceCents:l.priceCents,notionalBefore,notionalAfter:notional,
    eligible:limitCents===null||(side==='BUY'?l.priceCents<=limitCents:l.priceCents>=limitCents)};
 });
}
/** Query a hypothetical quantity using the precomputed eligible prefix.
 * Binary search is meaningful at large N; the seven-level exhibit uses it for clarity.
 */
export function prefixFill(segments:DepthSegment[],quantity:number):{filled:number;notionalCents:number;remaining:number;averageCents:number|null}{
 if(!Number.isSafeInteger(quantity)||quantity<1||quantity>1000)throw new RangeError('Invalid illustrative demand');
 let lo=0,hi=segments.length;
 while(lo<hi){const m=(lo+hi)>>>1;if(segments[m].eligible)lo=m+1;else hi=m;}
 const available=lo?segments[lo-1].end:0,filled=Math.min(quantity,available);
 if(!filled)return {filled:0,notionalCents:0,remaining:quantity,averageCents:null};
 lo=0;hi=segments.length-1;
 while(lo<hi){const m=(lo+hi)>>>1;if(segments[m].end<filled)lo=m+1;else hi=m;}
 const s=segments[lo],notionalCents=s.notionalBefore+(filled-s.start)*s.priceCents;
 return {filled,notionalCents,remaining:quantity-filled,averageCents:notionalCents/filled};
}
