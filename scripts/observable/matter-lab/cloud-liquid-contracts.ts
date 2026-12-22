import assert from 'node:assert/strict';
import {HERO_LOOP_SECONDS,homeMatterAt} from '../../../src/features/observable/matter/homeMatter';
import {createMatter} from '../../../src/features/observable/matter/createMatter';

assert.equal(HERO_LOOP_SECONDS,18);
const phases=[
 [1,'cloud',[1,0,0]],[3.2,'condensing',[.5,.5,0]],[6,'liquid',[0,1,0]],
 [9,'crystallizing',[0,.5,.5]],[12.2,'crystal',[0,0,1]],[15.3,'sublimating',[.5,0,.5]],
 [17.8,'cloud',[1,0,0]],
] as const;
for(const [t,state,weights] of phases){
 const a=homeMatterAt(t),b=homeMatterAt(t+18);
 assert.equal(a.state,state);
 Object.values(a.states).forEach((v,i)=>assert.ok(Math.abs(v-weights[i])<1e-10));
 Object.values(b.states).forEach((v,i)=>assert.ok(Math.abs(v-weights[i])<1e-10));
}
for(let i=0;i<=1800;i++){
 const t=i/100;
 const a=homeMatterAt(t),b=homeMatterAt(t+18);
 const w=Object.values(a.states);
 assert.ok(w.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
 assert.ok(Math.abs(w.reduce((m,n)=>m+n,0)-1)<1e-12);
 assert.ok(w.filter(v=>v>1e-10).length<=2);
 assert.ok(Object.values(b.states).every((v,j)=>Math.abs(v-w[j])<1e-10));
 assert.equal(a.phase,1-a.states.cloud);
 if(a.state==='sublimating')assert.equal(a.states.liquid,0,'No liquid during sublimation');
}
assert.deepEqual(homeMatterAt(0).states,homeMatterAt(18).states);
const m=createMatter();
for(const [t,state] of phases){
 m.inspect(t,1,500,true);
 assert.equal(m.root.children.length,1);
 assert.equal(m.root.children[0].children.length,1);
 assert.equal(m.backdrop.children.length,0);
 assert.equal(m.stage(),state);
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
console.log('18 seconds, six phases, pairwise weights, direct sublimation, one proxy, independent legacy/clock/disposal');
