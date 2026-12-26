import test from 'node:test';
import assert from 'node:assert/strict';
import {syntheticQueueTimeline,syntheticQueueContrast,replayFifo} from '../src/app/[locale]/components/demos/wielFifo.ts';
import {unitTraceAt,queueLifecycle,MAX_VISUAL_UNITS} from '../src/app/[locale]/components/demos/wielUnitTrace.ts';
const ids=a=>a.map(u=>u.unitId);
const ex=syntheticQueueTimeline();
test('stable ordinals follow actual extended FIFO executions, cancellation convention and exact conservation',()=>{
 const expected=[
  [[],[]], [[],[]], [['A:01','A:02','A:03','A:04','A:05','A:06'],[]],
  [[],['B:04','B:05','B:06','B:07']], [[],[]],
  [['A:07','A:08','B:01','B:02','B:03','Y:01','Y:02'],[]],
  [[],['Y:10']], [['Y:03','Y:04','Y:05','Y:06'],[]],
  [['Y:07','Y:08','Y:09','C:01','C:02','C:03','C:04','C:05','C:06','D:01'],[]],
  [['D:02','D:03','D:04'],[]]
 ];
 for(let s=0;s<ex.length;s++){
  const u=unitTraceAt(ex,s);
  assert.deepEqual(ids(u.filledThisStep),expected[s][0]);
  assert.deepEqual(ids(u.cancelledThisStep),expected[s][1]);
  assert.equal(new Set(ids(u.units)).size,u.units.length);
  assert.equal(u.resting.length,ex[s].totalResting);
  assert.equal(u.units.filter(z=>z.state==='filled').length,ex[s].totalFilled);
  assert.equal(u.units.filter(z=>z.state==='cancelled').length,ex[s].totalCancelled);
  assert.equal(u.units.length,ex[s].totalSubmitted);
  assert.ok(u.units.every(z=>z.arrivalStep<=s&&(z.fateStep===null||z.fateStep<=s)));
 }
 const final=unitTraceAt(ex,9);
 assert.equal(final.units.filter(u=>u.orderId==='Y'&&u.state==='filled').length,9);
 assert.equal(final.units.filter(u=>u.orderId==='Y'&&u.state==='cancelled').length,1);
 assert.equal(final.resting.length,0);
});
test('same aggregate contrast produces distinct target fates, same initial identity convention',()=>{
 const {aheadCancelled:a,behindCancelled:b}=syntheticQueueContrast();
 assert.deepEqual(ids(unitTraceAt(a,0).units),ids(unitTraceAt(b,0).units));
 assert.deepEqual(a.map(s=>s.totalResting),b.map(s=>s.totalResting));
 const xa=unitTraceAt(a,3),xb=unitTraceAt(b,3);
 assert.deepEqual(ids(xa.filledThisStep),['Y:01','Y:02','Y:03','B:01']);
 assert.deepEqual(ids(xb.filledThisStep),['A:01','A:02','A:03','A:04']);
 assert.equal(xa.units.filter(u=>u.orderId==='Y'&&u.state==='filled').length,3);
 assert.equal(xb.units.filter(u=>u.orderId==='Y'&&u.state==='filled').length,0);
});
test('selected lifecycle prefix has no future rows or fates; no access at all when hidden',()=>{
 const prefix=new Proxy(ex,{get(target,prop,receiver){
  if(/^\d+$/.test(String(prop))&&Number(prop)>3)throw Error('Future snapshot inspected');
  return Reflect.get(target,prop,receiver);
 }});
 const q=queueLifecycle(prefix,3);
 assert.equal(q.columns.length,4);
 assert.equal(q.units.length,31);
 assert.ok(q.units.every(u=>u.orderId!=='D'&&u.states.length===4&&(u.fateStep===null||u.fateStep<=3)));
 assert.equal(q.units.find(u=>u.unitId==='Y:01').state,'resting');
 const forbidden=new Proxy([],{get(){throw Error('Hidden mode accessed snapshot');}});
 assert.equal(queueLifecycle(forbidden,99,false),null);
 assert.equal(unitTraceAt(forbidden,99,false),null);
});
test('birth and position shifts, terminal status persists without invented future fate',()=>{
 const q=queueLifecycle(ex,6),d=q.units.find(u=>u.unitId==='D:01'),y=q.units.find(u=>u.unitId==='Y:10');
 assert.deepEqual(d.states.map(s=>s.state),['notBorn','notBorn','notBorn','notBorn','resting','resting','resting']);
 assert.equal(d.states[4].transition,true);
 assert.equal(d.states[4].queuePosition,21);
 assert.equal(d.states[5].queuePositionChanged,true);
 assert.equal(y.states[6].state,'cancelled');assert.equal(y.states[6].terminal,true);
 assert.equal(y.states[6].queuePosition,null);assert.equal(y.fateStep,6);
 assert.equal(y.states[5].terminal,false);
});
test('inconsistent aggregate snapshots fail closed, original arrays untouched, bounded visual allocation',()=>{
 const before=JSON.stringify(ex);
 queueLifecycle(ex,9);
 assert.equal(JSON.stringify(ex),before);
 const bad=structuredClone(ex);bad[2].executions[0].quantity=5;
 assert.throws(()=>unitTraceAt(bad,2),/Inconsistent/);
 const bad2=structuredClone(ex);bad2[3].orders[1].remaining++;
 assert.throws(()=>queueLifecycle(bad2,3),/Inconsistent/);
 const huge=replayFifo([{id:'Y',quantity:MAX_VISUAL_UNITS+1}],[],'Y');
 assert.throws(()=>unitTraceAt(huge,0),/Inconsistent/);
 assert.throws(()=>unitTraceAt(ex,10),/Invalid/);
});
