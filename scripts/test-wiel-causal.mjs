import test from 'node:test';
import assert from 'node:assert/strict';
import {series,forkAudit,causalDecision,leakedDecision,counterfactual,snapshotAt,minFork,maxFork,auditScenario} from '../src/app/[locale]/components/demos/wielCausal.ts';
test('all 33 supported epochs have a shared prefix, invariant causal decision and flipped leaked control',()=>{
 for(let t=minFork;t<=maxFork;t++){
  const a=forkAudit(t);assert.deepEqual(a.a.slice(0,t+1),a.b.slice(0,t+1));assert.equal(a.A.delta,-a.B.delta);
  assert.equal(a.invariant,true);assert.equal(a.leakFlips,true);
  assert.deepEqual(a.A.causal,a.B.causal);assert.ok(a.A.causal.accepted&&a.B.causal.accepted);
  assert.ok(!a.A.leaked.accepted&&!a.B.leaked.accepted);
  assert.ok(a.A.leaked.reads.some(r=>r.index===t+1&&!r.available));assert.ok(a.A.causal.reads.every(r=>r.index<=t&&r.available));
  assert.ok([...a.a,...a.b].every(v=>v>=84&&v<=124));
 }
});
test('causal snapshot cannot read future, even if future values are present',()=>{
 const snap=snapshotAt(series,17);assert.equal(snap.read(17),113);assert.throws(()=>snap.read(18),/future reading blocked/);assert.throws(()=>snap.read(-1),RangeError);assert.equal(snap.reads.length,1);
});
test('causal accepts actual available prefix and ignores poison future data',()=>{
 const t=17,pr=series.slice(0,t+1),p=causalDecision(pr,t),q=causalDecision([...pr,NaN,-1,Infinity],t);
 assert.deepEqual(p,q);assert.deepEqual(p,causalDecision(series,t));assert.throws(()=>leakedDecision([...pr,NaN,-1],t),RangeError)
});
test('random future suffix mutations never change the causal decision',()=>{
 let seed=41;
 for(let i=0;i<512;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const t=minFork+seed%(maxFork-minFork+1);
 const suffix=Array.from({length:series.length-t-1},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return 50+seed%100});
 assert.deepEqual(causalDecision(series,t),causalDecision([...series.slice(0,t+1),...suffix],t));}
});
test('toy score is explicit fixed-unit arithmetic, including valid loss and impossible-looking oracle',()=>{
 const r=forkAudit(17);assert.equal(r.A.causalScore,-5);assert.equal(r.B.causalScore,5);assert.equal(r.A.leakedScore,0);assert.equal(r.B.leakedScore,5);
 const t=18;const s=auditScenario(series,t);assert.equal(s.causal.position,0);assert.equal(s.causalScore,0);
});
test('reject invalid epochs and unsafe series',()=>{for(const t of [NaN,0,-1,17.1,1000])assert.throws(()=>forkAudit(t),RangeError);assert.throws(()=>counterfactual([1,2,10],1),RangeError);assert.throws(()=>snapshotAt([1,NaN],1),RangeError)});
