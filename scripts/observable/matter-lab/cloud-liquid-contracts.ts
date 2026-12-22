import assert from 'node:assert/strict';
import {HERO_LOOP_SECONDS,homeMatterAt} from '../../../src/features/observable/matter/homeMatter';
import {createMatter} from '../../../src/features/observable/matter/createMatter';
assert.equal(HERO_LOOP_SECONDS,10);
for(const [t,state,phase] of [[1,'cloud',0],[2.75,'condensing',.5],[5,'liquid',1],[7.45,'evaporating',.5],[9,'cloud',0]] as const){
 const a=homeMatterAt(t),b=homeMatterAt(t+HERO_LOOP_SECONDS);
 assert.equal(a.state,state);
 assert.ok(Math.abs(a.phase-phase)<1e-12);
 assert.ok(Math.abs(a.phase-b.phase)<1e-12);
}
for(let i=1;i<=200;i++){
 const a=homeMatterAt((i-1)/20).phase,b=homeMatterAt(i/20).phase;
 if(i>=30&&i<=80)assert.ok(b>=a);
 else if(i>=122&&i<=176)assert.ok(b<=a);
}
const m=createMatter();
m.inspect(1,1,500,true);
assert.equal(m.root.children.length,1);
assert.equal(m.root.children[0].children.length,1);
assert.equal(m.backdrop.children.length,0);
m.inspect(5,0,400,true,true);
assert.equal(m.root.children.length,1);assert.equal(m.stage(),'liquid');
m.inspect(2,1,500,false);assert.equal(m.root.children[0].visible,false);
assert.ok(m.root.children.length>1);
m.dispose();
assert.equal(m.root.children.length,0);
const clock=createMatter();
clock.update(0,0,{header:true});clock.update(.5,0,{header:true});
clock.update(2,0,{header:true,pause:true});clock.update(3.5,0,{header:true,pause:true});
assert.equal(clock.stage(),'cloud');
clock.update(4,0,{header:true});clock.update(5.6,0,{header:true});
assert.equal(clock.stage(),'condensing');
clock.dispose();
console.log('10-second quintic phase, both qualities, one object, pause clock, intact legacy route and disposal');
