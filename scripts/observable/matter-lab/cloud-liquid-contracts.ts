import assert from 'node:assert/strict';
import {HOME_MATTER_DURATION,homeMatterAt} from '../../../src/features/observable/matter/homeMatter';
import {createMatter} from '../../../src/features/observable/matter/createMatter';
assert.equal(HOME_MATTER_DURATION,56);
for(const [t,state,phase] of [[6,'cloud',0],[20,'condensing',.5],[32,'liquid',1],[44,'evaporating',.5],[54,'cloud',0]] as const){
 const a=homeMatterAt(t),b=homeMatterAt(t+56);
 assert.deepEqual([a.state,a.phase],[state,phase]);
 assert.equal(a.phase,b.phase);
}
for(let i=1;i<=1120;i++){
 const a=homeMatterAt((i-1)/20).phase,b=homeMatterAt(i/20).phase;
 if(i>=280&&i<=520)assert.ok(b>=a);
 else if(i>=760&&i<=1000)assert.ok(b<=a);
}
const m=createMatter();
m.inspect(6,1,500,true);
assert.equal(m.root.children.length,1);
assert.equal(m.root.children[0].children.length,1);
assert.equal(m.backdrop.children.length,0);
m.inspect(32,0,400,true,true);
assert.equal(m.root.children.length,1);assert.equal(m.stage(),'liquid');
m.inspect(2,1,500,false);assert.equal(m.root.children[0].visible,false);
assert.ok(m.root.children.length>1);
m.dispose();
assert.equal(m.root.children.length,0);
const clock=createMatter();
clock.update(0,0,{header:true});clock.update(3.5,0,{header:true});
clock.update(7,0,{header:true});clock.update(10.5,0,{header:true});
clock.update(14.5,0,{header:true,pause:true});clock.update(16,0,{header:true,pause:true});
assert.equal(clock.stage(),'cloud');
clock.update(19,0,{header:true});clock.update(22.5,0,{header:true});
clock.update(22.75,0,{header:true});assert.equal(clock.stage(),'condensing');
clock.dispose();
console.log('56-second quintic phase, both qualities, one object, pause clock, unchanged legacy route and disposal');
