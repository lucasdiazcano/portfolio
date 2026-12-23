import test from 'node:test';
import assert from 'node:assert/strict';
import {syntheticBook,sweepBook} from '../src/app/[locale]/components/demos/wielDepth.ts';
import {candles,prices,startTick,lastTick} from '../src/app/[locale]/components/demos/wielReplay.ts';
test('deterministic quotes, no crossed book and no negative price across all symbols and ticks',()=>{
 for(const symbol of Object.keys(prices))for(let tick=0;tick<=lastTick;tick++){
  const close=candles(symbol)[tick].close,b=syntheticBook(symbol,tick,close);
  assert.deepEqual(b,syntheticBook(symbol,tick,close));
  assert.equal(b.midCents,Math.round(close*100));
  assert.equal(b.asks.length,7);assert.equal(b.bids.length,7);
  assert.ok(b.bids[0].priceCents<b.midCents&&b.asks[0].priceCents>b.midCents);
  for(let i=0;i<7;i++){
   assert.ok(b.bids[i].priceCents>0&&b.asks[i].priceCents>0);
   assert.ok(Number.isSafeInteger(b.bids[i].size)&&b.bids[i].size>0&&b.asks[i].size>0);
   if(i){assert.ok(b.bids[i].priceCents<b.bids[i-1].priceCents&&b.asks[i].priceCents>b.asks[i-1].priceCents);}
  }
 }
 assert.notDeepEqual(syntheticBook('AAPL',startTick,100),syntheticBook('AAPL',startTick+1,100));
});
test('independent sweep exactly conserves quantity and integer-cent notional, and never skips better quotes',()=>{
 const b=syntheticBook('AAPL',startTick,224.5);
 for(const side of ['BUY','SELL']){
  const levels=side==='BUY'?b.asks:b.bids;
  for(const q of [1,10,50,100,1000]){
   const f=sweepBook(b,side,q,null);
   assert.equal(f.filled+f.remaining,q);
   assert.equal(f.filled,f.consumed.reduce((a,x)=>a+x,0));
   assert.equal(f.notionalCents,f.consumed.reduce((a,x,i)=>a+x*levels[i].priceCents,0));
   assert.equal(f.averageCents,f.notionalCents/f.filled);
   f.consumed.forEach((u,i)=>{assert.ok(u<=levels[i].size);if(i&&u>0)assert.equal(f.consumed[i-1],levels[i-1].size);});
  }
  const limit=levels[1].priceCents;
  const f=sweepBook(b,side,100,limit);
  assert.ok(f.consumed.slice(2).every(x=>x===0));
  assert.ok(f.filled<100&&f.remaining>0);
  const blocked=sweepBook(b,side,20,b.midCents);
  assert.equal(blocked.filled,0);assert.equal(blocked.averageCents,null);assert.equal(blocked.remaining,20);
 }
});
test('synthetic fixture rejects malformed inputs',()=>{
 const b=syntheticBook('AAPL',startTick,224.5);
 for(const q of [0,1.5,NaN,Infinity,1001])assert.throws(()=>sweepBook(b,'BUY',q,null));
 for(const l of [0,1.5,NaN,Infinity])assert.throws(()=>sweepBook(b,'BUY',10,l));
 assert.throws(()=>syntheticBook('AAPL',-1,224.5));assert.throws(()=>syntheticBook('AAPL',startTick,Infinity));assert.throws(()=>syntheticBook('AAPL',startTick,0.05));assert.throws(()=>syntheticBook('AAPL',startTick,1e30));
});
