import assert from 'node:assert/strict';
import {HERO_LOOP_SECONDS,HERO_HANDOFF_START,HERO_HANDOFF_SWAP,homeMatterAt} from '../../../src/features/observable/matter/homeMatter';
import {cloudPigments} from '../../../src/features/observable/matter/optics/materials/chromophore';
import {geometryForGrains,DESKTOP_GRAINS,COMPACT_GRAINS} from '../../../src/features/observable/matter/matterGrains';
import {createMatter} from '../../../src/features/observable/matter/createMatter';
import {createMatterGenome,genomeDistance} from '../../../src/features/observable/matter/matterGenome';

assert.equal(HERO_LOOP_SECONDS,22);
const grains=geometryForGrains(), duplicate=geometryForGrains();
assert.equal(grains.centers.length,16);
assert.equal(grains.geometry.instanceCount,DESKTOP_GRAINS);
assert.equal(grains.geometry.index?.count,6);
assert.equal(grains.geometry.getAttribute('position').count,4);
for(const key of ['aHome','aSeed']){
 const data=grains.geometry.getAttribute(key);
 assert.equal(data.count,DESKTOP_GRAINS);
 assert.deepEqual(data.array,duplicate.geometry.getAttribute(key).array);
 assert.ok(Array.from(data.array).every(Number.isFinite));
}
for(const count of [COMPACT_GRAINS,DESKTOP_GRAINS]){
 const seeds=grains.geometry.getAttribute('aSeed');
 const sizes=[0,0,0,0];
 for(let i=0;i<count;i++){
  const v=seeds.getY(i);
  sizes[v<.70?0:v<.92?1:v<.99?2:3]++;
 }
 [0.70,0.22,0.07,0.01].forEach((expected,i)=>assert.ok(Math.abs(sizes[i]/count-expected)<.02));
}
grains.geometry.dispose();duplicate.geometry.dispose();
for(const seed of [0,101,202]){
 const genome=createMatterGenome(seed);
 for(let cycle=0;cycle<125;cycle++){
  const {axes,regime}=genome(cycle*HERO_LOOP_SECONDS).current;
  const gas=cloudPigments(axes,regime[0]);
  assert.deepEqual(gas,cloudPigments(axes,regime[0]));
  assert.ok(Object.values(gas).flat().every(value=>Number.isFinite(value)&&value>=0&&value<=1.55));
  assert.ok(Math.hypot(...gas.body.map((c,i)=>c-gas.stream[i]))>.13);
  if(regime[0]===0){
   assert.ok(gas.body[2]>gas.body[1]&&gas.body[1]>gas.body[0],'Cumulus has cyan-blue shadows');
   assert.ok(gas.stream[0]>gas.stream[1]&&gas.stream[2]>gas.stream[1],'Cumulus retains rose pigment');
  }
 }
}
const phases=[
 [1,'cloud',[1,0,0,0]],[3.2,'condensing',[.5,.5,0,0]],[6,'liquid',[0,1,0,0]],
 [9,'crystallizing',[0,.5,.5,0]],[12.2,'crystal',[0,0,1,0]],[15.3,'sublimating',[.5,0,.5,0]],
 [17.1,'cloud',[1,0,0,0]],[19,'granular',[0,0,0,1]],[21.8,'cloud',[1,0,0,0]],
] as const;
for(const [t,state,weights] of phases){
 const a=homeMatterAt(t),b=homeMatterAt(t+HERO_LOOP_SECONDS);
 assert.equal(a.state,state);
 Object.values(a.states).forEach((v,i)=>assert.ok(Math.abs(v-weights[i])<1e-10));
 Object.values(b.states).forEach((v,i)=>assert.ok(Math.abs(v-weights[i])<1e-10));
}
for(let i=0;i<=HERO_LOOP_SECONDS*100;i++){
 const t=i/100;
 const a=homeMatterAt(t),b=homeMatterAt(t+HERO_LOOP_SECONDS);
 const w=Object.values(a.states);
 assert.ok(w.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
 assert.ok(Math.abs(w.reduce((m,n)=>m+n,0)-1)<1e-12);
 assert.ok(w.filter(v=>v>1e-10).length<=2);
 assert.ok(Object.values(b.states).every((v,j)=>Math.abs(v-w[j])<1e-10));
 assert.equal(a.phase,1-a.states.cloud);
 assert.equal(a.states.granular,a.state==='granular'?1:0);
 if(a.state==='granular')assert.deepEqual(w,[0,0,0,1]);
 if(a.state==='sublimating')assert.equal(a.states.liquid,0,'No liquid during sublimation');
}
assert.deepEqual(homeMatterAt(0).states,homeMatterAt(HERO_LOOP_SECONDS).states);
// Form and drift do not share the periodic cue clock.
for(const seed of [0,101,202,0xffffffff]){
 const genome=createMatterGenome(seed);
 const order=Array.from({length:125},(_,i)=>genome(i*HERO_LOOP_SECONDS).current);
 assert.equal(order[0].regime[0],0,'Every visit starts with the cumulus silhouette');
 assert.equal(new Set(order.slice(0,101).map(x=>JSON.stringify(x.axes))).size,101);
 assert.equal(new Set(order.map(x=>x.regime.join(','))).size,125);
 const minDistance=Math.min(...order.slice(1).map((current,i)=>genomeDistance(current,order[i])));
 assert.ok(minDistance>=.42);
 for(let cycle=0;cycle<125;cycle++){
  const g=order[cycle],next=genome((cycle+1)*HERO_LOOP_SECONDS).current;
  g.regime.forEach((regime,i)=>assert.notEqual(regime,next.regime[i]));
  assert.notEqual(g.preset,next.preset);
  for(const t of [1,3.2,6,9,12.2,15.3,16.799,19,21.399]){
   const f=genome(HERO_LOOP_SECONDS*cycle+t);
   assert.deepEqual(f.active,g);
   assert.ok(f.drift.every(x=>Number.isFinite(x)&&x>=0&&x<2*Math.PI));
  }
  const start=genome(HERO_LOOP_SECONDS*cycle+HERO_HANDOFF_START),swap=genome(HERO_LOOP_SECONDS*cycle+HERO_HANDOFF_SWAP);
  assert.ok(start.cloudBlend<1e-12);
  assert.ok(Math.abs(swap.cloudBlend-.5)<1e-10);
  assert.deepEqual(swap.active,next);
  const preSeam=genome(HERO_LOOP_SECONDS*(cycle+1)-1e-6),postSeam=genome(HERO_LOOP_SECONDS*(cycle+1));
  assert.ok(1-preSeam.cloudBlend<1e-12);
  assert.deepEqual(preSeam.next,postSeam.current);
  assert.ok(postSeam.drift.every((x,i)=>Math.abs(Math.sin(x)-Math.sin(preSeam.drift[i]))<1e-6));
 }
 assert.deepEqual(genome(0).current,createMatterGenome(seed)(0).current);
}
assert.notDeepEqual(createMatterGenome(101)(0).current.axes,createMatterGenome(202)(0).current.axes);
assert.notDeepEqual(createMatterGenome(0)(0).drift,createMatterGenome(0)(HERO_LOOP_SECONDS).drift);
assert.ok(createMatterGenome(0)(72*60*60).drift.every(x=>x>=0&&x<2*Math.PI));
const m=createMatter();
for(const [t,state] of phases){
 m.inspect(t,1,500,true);
 assert.equal(m.root.children.length,1);
 assert.equal(m.root.children[0].children.length,1);
 assert.equal(m.backdrop.children.length,0);
 assert.equal(m.stage(),state==='granular'?'cloud':state); // no atlas: clean analytic cloud fallback
}
m.inspect(12.2,0,400,true,true);assert.equal(m.stage(),'crystal');
assert.equal(m.beat(),4);
m.inspect(2,1,500,false);
assert.equal(m.root.children[0].visible,false);
assert.ok(m.root.children.length>1,'Legacy remains separate');
m.dispose();assert.equal(m.root.children.length,0);

const clock=createMatter();
clock.update(0,0,{header:true});clock.update(1,0,{header:true});
clock.update(2.9,0,{header:true,pause:true});clock.update(6.1,0,{header:true,pause:true});
assert.equal(clock.stage(),'cloud');
clock.update(7,0,{header:true});clock.update(8,0,{header:true});
assert.equal(clock.stage(),'condensing');
clock.dispose();
console.log('22 seconds, seven cues with independent granular state, pairwise weights, direct sublimation, unique Weyl genomes, cloud-only handoff, one proxy, independent legacy/clock/disposal');
