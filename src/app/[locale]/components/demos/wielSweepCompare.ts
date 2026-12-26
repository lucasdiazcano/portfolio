import {sweepBook,depthSegments,type Book} from './wielDepth';
export type AskLevel={readonly priceCents:number;readonly size:number};
export type BranchLevel={priceCents:number;initial:number;filled:number;remaining:number;eligible:boolean};
export type Branch={levels:BranchLevel[];filled:number;remaining:number;notionalCents:number;averageCents:number|null;exactAverage:{numeratorCents:number;denominatorUnits:number}|null};
export const ASKS=Object.freeze([Object.freeze({priceCents:10000,size:6}),Object.freeze({priceCents:10005,size:8}),Object.freeze({priceCents:10010,size:7}),Object.freeze({priceCents:10020,size:5})]);
export const LIMITS=[10000,10005,10010,10020] as const;
/** Independent counterfactual, never a mutable live book or order transmission.
 * Validate the complete ladder first; reuse the public depth sweep for matching.
 * step is the number of price levels inspected, not exchange/event time.
 */
export function inspectSweep(asks:readonly AskLevel[],quantity:number,limit:number|null,step:number):Branch{
 if(!Number.isSafeInteger(quantity)||quantity<1||quantity>1000||!Number.isSafeInteger(step)||step<0||step>asks.length||asks.length>10000||
 (limit!==null&&(!Number.isSafeInteger(limit)||limit<1)))throw new RangeError('Invalid hypothetical request');
 let previous=0,total=0,notional=0;
 for(const l of asks){
  if(!Number.isSafeInteger(l.priceCents)||l.priceCents<=previous||!Number.isSafeInteger(l.size)||l.size<1)throw new RangeError('Invalid fictional ask ladder');
  total+=l.size;notional+=l.priceCents*l.size;previous=l.priceCents;
  if(!Number.isSafeInteger(total)||!Number.isSafeInteger(notional))throw new RangeError('Unsafe integer total');
 }
 const book:Book={midCents:0,bids:[],asks:asks.map(l=>({...l}))};
 depthSegments(book,'BUY',limit); // defensive validation of existing exact prefix contract
 const result=sweepBook({...book,asks:book.asks.slice(0,step)},'BUY',quantity,limit);
 let filled=0,cost=0;
 const levels=asks.map((l,i)=>{
  const take=result.consumed[i]??0;filled+=take;cost+=take*l.priceCents;
  return {priceCents:l.priceCents,initial:l.size,filled:take,remaining:l.size-take,eligible:limit===null||l.priceCents<=limit};
 });
 if(filled!==result.filled||cost!==result.notionalCents||filled+result.remaining!==quantity||levels.some(l=>l.filled+l.remaining!==l.initial||l.remaining<0))throw Error('Synthetic sweep conservation failed');
 return {levels,filled,remaining:quantity-filled,notionalCents:cost,averageCents:filled?cost/filled:null,exactAverage:filled?{numeratorCents:cost,denominatorUnits:filled}:null};
}
export function compareSweeps(quantity:number,limit:number,step=ASKS.length){
 if(!LIMITS.some(v=>v===limit)||quantity>30)throw new RangeError('Outside fixed demonstration controls');
 return {market:inspectSweep(ASKS,quantity,null,step),capped:inspectSweep(ASKS,quantity,limit,step)};
}
