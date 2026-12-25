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

import {depthSegments,prefixFill} from '../src/app/[locale]/components/demos/wielDepth.ts';
test('prefix query matches independent linear sweep for all manufactured snapshots, gaps and limits',()=>{
 let checked=0;
 for(const symbol of Object.keys(prices))for(let tick=0;tick<=lastTick;tick++){
  const b=syntheticBook(symbol,tick,candles(symbol)[tick].close);
  for(const side of ['BUY','SELL']){
   const levels=side==='BUY'?b.asks:b.bids;
   for(const limit of [null,b.midCents,...levels.flatMap(l=>[l.priceCents-1,l.priceCents,l.priceCents+1])]){
    const seg=depthSegments(b,side,limit);
    let units=0,cents=0;
    for(const l of levels){units+=l.size;cents+=l.size*l.priceCents;}
    assert.equal(seg.at(-1).end,units);assert.equal(seg.at(-1).notionalAfter,cents);
    for(const q of [1,24,100,1000,...seg.map(l=>l.end)]){
     const {filled,remaining,notionalCents,averageCents}=sweepBook(b,side,q,limit);
     const expected={filled,remaining,notionalCents,averageCents};
     assert.deepEqual(prefixFill(seg,q),expected);
     checked++;
    }
   }
  }
 }
 assert.equal(checked,202400);
});
test('manufactured gaps, limit and insufficient depth have exact cents',()=>{
 const b={midCents:100,bids:[{priceCents:99,size:3},{priceCents:95,size:2},{priceCents:90,size:5}],asks:[{priceCents:101,size:2},{priceCents:105,size:4},{priceCents:110,size:1}]};
 assert.deepEqual(prefixFill(depthSegments(b,'BUY',104),9),{filled:2,notionalCents:202,remaining:7,averageCents:101});
 assert.deepEqual(prefixFill(depthSegments(b,'SELL',95),9),{filled:5,notionalCents:487,remaining:4,averageCents:97.4});
 assert.deepEqual(prefixFill(depthSegments(b,'BUY',null),9),{filled:7,notionalCents:732,remaining:2,averageCents:732/7});
 assert.deepEqual(prefixFill(depthSegments(b,'BUY',100),9),{filled:0,notionalCents:0,remaining:9,averageCents:null});
 assert.throws(()=>depthSegments(b,'BUY',0));
 assert.throws(()=>depthSegments({...b,asks:[{priceCents:105,size:1},{priceCents:101,size:1}]},'BUY',null));
 assert.throws(()=>depthSegments({...b,asks:[{priceCents:Number.MAX_SAFE_INTEGER,size:3}]},'BUY',null));
});
