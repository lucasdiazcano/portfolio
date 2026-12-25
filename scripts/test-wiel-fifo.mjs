import {syntheticQueueTimeline,syntheticQueueContrast,replayFifo,syntheticQueueInitial} from '../src/app/[locale]/components/demos/wielFifo.ts';
import assert from 'node:assert/strict';
const trace=syntheticQueueTimeline();
const expect=[[15,0,10,0,0],[15,0,10,0,0],[9,0,10,0,0],[5,0,10,0,0],[5,0,10,0,0],[0,2,8,0,0],[0,2,7,1,0],[0,6,3,1,0],[null,9,0,1,0],[null,9,0,1,7]];
assert.deepEqual(trace.map(x=>[x.ahead,x.targetFilled,x.targetResting,x.targetCancelled,x.eventUnallocated]),expect);
assert.equal(trace[1].naiveFilled,10);assert.equal(trace[1].targetFilled,0);
assert.deepEqual(trace[5].executions,[{id:'A',quantity:2},{id:'B',quantity:3},{id:'Y',quantity:2}]);
assert.equal(trace[9].totalSubmitted,35);assert.equal(trace[9].totalFilled,30);assert.equal(trace[9].totalCancelled,5);assert.equal(trace[9].totalOpposing,37);
const copy=JSON.stringify(trace);trace[9].orders[0].remaining=123;assert.equal(trace[0].orders[0].remaining,8);assert.equal(JSON.stringify(syntheticQueueTimeline()),copy);
const bad=[[{kind:'cancel',id:'A',quantity:9}],[{kind:'add',id:'A',quantity:1}],[{kind:'opposing',quantity:1.5}],[{kind:'opposing',quantity:0}],[{kind:'cancel',id:'missing',quantity:1}],[{kind:'opposing',quantity:99},{kind:'cancel',id:'A',quantity:1}]];
bad.forEach(e=>assert.throws(()=>replayFifo(syntheticQueueInitial,e,'Y')));
assert.throws(()=>replayFifo(syntheticQueueInitial,[],'missing'));
let seed=12345;const rand=(n)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n};
let snapshots=0;
// Independent oracle uses one token per unit, not quantity chunks.
for(let k=0;k<256;k++){
 const initial=[{id:'A',quantity:1+rand(8)},{id:'Y',quantity:1+rand(8)},{id:'B',quantity:1+rand(8)}];
 let fifo=initial.flatMap(o=>Array(o.quantity).fill(o.id));
 const ids=initial.map(o=>o.id);const orig=new Map(initial.map(o=>[o.id,o.quantity]));
 const canc=new Map();const exec=new Map();
 const events=[];let opposing=0,unallocated=0,naive=false;
 const states=[];
 const ref=()=>({targetFilled:exec.get('Y')??0,targetResting:fifo.filter(id=>id==='Y').length,targetCancelled:canc.get('Y')??0,ahead:fifo.includes('Y')?fifo.indexOf('Y'):null,totalResting:fifo.length,totalOpposing:opposing,totalUnallocated:unallocated,naiveFilled:naive?orig.get('Y'):0});
 states.push(ref());
 for(let j=0;j<40;j++){
  const choice=rand(5);
  if(choice===0){const id='X'+j,q=1+rand(8);events.push({kind:'add',id,quantity:q});fifo.push(...Array(q).fill(id));ids.push(id);orig.set(id,q)}
  else if(choice===1&&fifo.length){const id=fifo[rand(fifo.length)],q=1+rand(fifo.filter(x=>x===id).length);events.push({kind:'cancel',id,quantity:q});for(let z=0;z<q;z++)fifo.splice(fifo.indexOf(id),1);canc.set(id,(canc.get(id)??0)+q)}
  else if(choice===2){const touch=rand(2)===1;events.push({kind:'observation',touch});naive=naive||touch}
  else {const q=1+rand(13);events.push({kind:'opposing',quantity:q});opposing+=q;for(let z=0;z<q;z++){const id=fifo.shift();if(id===undefined)unallocated++;else exec.set(id,(exec.get(id)??0)+1)}}
  states.push(ref())
 }
 const actual=replayFifo(initial,events,'Y');
 states.forEach((r,j)=>{for(const key of Object.keys(r))assert.equal(actual[j][key],r[key]);snapshots++})
}
console.log('random oracle snapshots',snapshots);

const {aheadCancelled:a,behindCancelled:b}=syntheticQueueContrast();
assert.deepEqual(a.map(s=>[s.totalSubmitted,s.totalResting,s.totalFilled,s.totalCancelled,s.totalOpposing,s.naiveFilled]),b.map(s=>[s.totalSubmitted,s.totalResting,s.totalFilled,s.totalCancelled,s.totalOpposing,s.naiveFilled]));
assert.deepEqual(a.map(s=>s.totalResting),[11,11,7,3]);
assert.deepEqual(a.map(s=>s.targetFilled),[0,0,0,3]);
assert.deepEqual(b.map(s=>s.targetFilled),[0,0,0,0]);
assert.deepEqual(a[3].executions,[{id:'Y',quantity:3},{id:'B',quantity:1}]);assert.deepEqual(b[3].executions,[{id:'A',quantity:4}]);
console.log('contrast:',JSON.stringify([a,b].map(t=>t.map(s=>({step:s.step,depth:s.totalResting,trade:s.totalOpposing,ahead:s.ahead,target:s.targetFilled,resting:s.targetResting,naive:s.naiveFilled})))));


