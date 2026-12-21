import assert from 'node:assert/strict';
import {MATTER_DURATION,matterAt,seededMatter} from '../../../src/features/observable/matter/cycle';
const film=matterAt(.5),tear=matterAt(3.2),drops=matterAt(4.7),cloud=matterAt(8.9),arc=matterAt(11.9);
assert.deepEqual(film,{t:.5,film:1,tear:0,drops:0,granulize:0,cloud:0,charge:0});
assert.ok(tear.tear>.45&&tear.tear<.85&&tear.film>.98);
assert.deepEqual([drops.film,drops.tear,drops.drops,drops.cloud],[0,1,1,0]);
assert.ok(cloud.cloud>.98&&cloud.granulize>.98&&cloud.charge===0);
assert.ok(arc.cloud>.98&&arc.charge>.98&&arc.film===0);
const hold=(t:number)=>{const v=matterAt(t);return [v.film,v.tear,v.drops,v.granulize,v.cloud,v.charge]};
for(let i=0;i<=1580;i++){
 const t=i/100,a=hold(t),b=hold(t+MATTER_DURATION);
 assert.ok(a.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
 assert.ok(a.every((x,k)=>Math.abs(x-b[k])<1e-10));
 assert.ok(Math.max(a[0]*(1-a[1]),a[2],a[4],a[5])>.12,'No blank phase');
}
const r=seededMatter(96),q=seededMatter(96);
for(let i=0;i<512;i++)assert.equal(r(),q());
console.log('Four stage witnesses, 1,581 continuous/periodic cues, seeded particles reproducible');

import {INK_DT,createInkTransport} from '../../../src/features/observable/matter/inkTransport';
import {inkCue,MATTER_WITH_INK_DURATION} from '../../../src/features/observable/matter/inkCue';
assert.ok(Math.abs(INK_DT-1/24)<1e-12);
function testInk(n:number){
 const s=createInkTransport(n),start=s.mass(),a=new Uint8Array(n**3*4),b=new Uint8Array(a.length);
 s.pack(a);
 for(let j=0;j<60;j++)s.step(false);
 assert.equal(s.tick,60);
 for(const [i,m] of s.mass().entries()) assert.ok(Math.abs(m/start[i]-1)<1e-6);
 s.reset();
 for(let j=0;j<60;j++)s.step();
 for(const [i,m] of s.mass().entries()) assert.ok(m-start[i]>.025);
 assert.ok(s.maxDivergence<.00001,'Float32 closed curl faces should be divergence-free');
 const v=new Float32Array(3);
 s.velocityAt(.26,.31,.02,v);assert.ok([...v].every(Number.isFinite));assert.ok(Math.hypot(...v)>.01);
 s.velocityAt(1,.31,.02,v);assert.equal(Math.abs(v[0]),0);
 s.velocityAt(2,.31,.02,v);assert.deepEqual([...v],[0,0,0]);
 s.pack(b);
 assert.notDeepEqual(a,b);
 const count=[0,0];
 for(let j=0;j<b.length;j+=4){if(b[j]>30)count[0]++;if(b[j+1]>30)count[1]++;assert.equal(b[j+2],0);assert.equal(b[j+3],255);}
 assert.ok(count.every(c=>c>32));
 s.reset();assert.equal(s.tick,0);
 const afterReset=new Uint8Array(b.length);
 for(let j=0;j<60;j++)s.step();
 s.pack(afterReset);
 assert.deepEqual(afterReset,b);
 assert.throws(()=>s.pack(new Uint8Array(7)),RangeError);
}
testInk(20);testInk(28);
assert.throws(()=>createInkTransport(96),RangeError);
let prev=-1;
for(let i=0;i<2060;i++){
 const t=i/100,v=inkCue(t),next=inkCue(t+MATTER_WITH_INK_DURATION),old=matterAt(v.oldTime);
 assert.ok(v.oldTime>=prev-1e-12);
 prev=v.oldTime;
 for(const key of ["inkTime","oldTime","paint","gas","grains"] as const)assert.ok(Math.abs(v[key]-next[key])<1e-10);
 assert.ok(Math.max(old.film*(1-old.tear),old.drops*v.grains,v.paint,old.cloud*v.gas,old.charge)>.10,'Intentional overlap with no blank beat');
}
console.log('Two grid tiers: closed flux, separate dyes, reset/seek deterministic; 2060 nonblank periodic ink cues');

import {INK_LOOKS,INK_LOOK_SECONDS,HOME_MATTER_DURATION,homeMatterAt} from '../../../src/features/observable/matter/homeMatter';
assert.equal(new Set(INK_LOOKS.map(x=>x.roseHigh+' '+x.cyanHigh)).size,10);
for(let i=0;i<10;i++){
 const cue=homeMatterAt(INK_LOOK_SECONDS*i+1);
 assert.equal(cue.intent,i);assert.equal(cue.veil,0);assert.equal(cue.ink,1);
 if(i<9)assert.ok(homeMatterAt(INK_LOOK_SECONDS*(i+1)-.10).blend>.95);
}
for(let i=0;i<5000;i++){
 const a=homeMatterAt(i/100+.003),b=homeMatterAt(i/100+.003+HOME_MATTER_DURATION);
 assert.ok(Math.abs(a.ink+b.veil-1)<1e-9);
 assert.equal(a.intent,b.intent);
}
assert.equal(homeMatterAt(29).veil,1);
assert.ok(Math.abs(homeMatterAt(34.99999).inkTime-homeMatterAt(0).inkTime)<1e-4);
const open=createInkTransport(16,true),start=open.mass();
for(let i=0;i<840;i++)open.step();
assert.ok(open.mass().every((density,i)=>density>start[i] && density<.8));
console.log('Ten continuous ink looks, no empty home phase, bounded long-running pigment and liquid handoff');

import {INK_OPTICAL_RANGE,makeInkLight} from '../../../src/features/observable/matter/inkLight';
const nOpt=12,rgb=new Uint8Array(nOpt**3*4),bake=makeInkLight(nOpt);
const d=(x:number,y:number,z:number)=>4*(x+nOpt*(y+nOpt*z));
bake(rgb);assert.ok(rgb.every(x=>x===0));
for(let i=0;i<rgb.length;i+=4)rgb[i]=96;
bake(rgb);
assert.ok(rgb[d(4,9,4)+2]>rgb[d(4,11,4)+2]);
assert.ok(rgb[d(4,9,4)+2]/255*INK_OPTICAL_RANGE>0);
assert.ok(rgb.every((x,i)=>i%4!==3||x===0));
assert.ok(rgb.every((x,i)=>i%4!==0||x===96));
const saved=rgb.slice();
bake(rgb);assert.deepEqual(rgb,saved);
for(let i=0;i<rgb.length;i+=4){rgb[i]=0;rgb[i+1]=64;}
bake(rgb);
assert.ok(rgb[d(4,9,4)+3]>rgb[d(4,11,4)+3]);
assert.ok(rgb.every((x,i)=>i%4!==2||x===0));
assert.throws(()=>bake(new Uint8Array(9)),RangeError);
console.log('Ink optical-depth packing: clear-field, independent dyes, monotone depth and deterministic replay');
const sparse=new Uint8Array(nOpt**3*4),support=new Float32Array(6);
sparse[d(8,4,6)]=64;
bake(sparse,support);
for(const [i,k] of [8,4,6].entries()){
 const center=2*(k+.5)/nOpt-1, radius=2/nOpt;
 assert.ok(support[i]<center-radius && support[i+3]>center+radius);
}
console.log('Occupied bounds contain trilinear filter support around isolated dye');

import {createVeilMotion,VEIL_POOL_Y} from '../../../src/features/observable/matter/veilMotion';
import {createVeilSurface} from '../../../src/features/observable/matter/veilSurface';
const jets=[{x:-.41,z:-.15,height:1.05,phase:.3,twist:.6},{x:.37,z:.24,height:.67,phase:2.1,twist:-.4}];
const rows=28,flow=createVeilMotion(jets,rows);
const baseline=flow.sample(1.1).slice(),second=flow.sample(4.9).slice();
assert.equal(baseline.length,jets.length*rows*4);
for(const values of [baseline,second]){
 assert.ok(values.every(Number.isFinite));
 for(let j=0;j<jets.length;j++){
   const i=j*rows*4;
   assert.ok(Math.abs(values[i+1]-VEIL_POOL_Y)<1e-5,'Base remains pinned at pool');
 }
}
assert.deepEqual(flow.sample(1.1),baseline,'Absolute time replays the same trajectories');
const tip=(j:number)=>(j*rows+(rows-1))*4;
const spacing=(xs:Float32Array)=>Math.hypot(xs[tip(0)]-xs[tip(1)],xs[tip(0)+1]-xs[tip(1)+1],xs[tip(0)+2]-xs[tip(1)+2]);
assert.ok(Math.abs(spacing(baseline)-spacing(second))>.012,'Tip motion is not a rigid turn');
for(const q of [0,1] as const){
 const mesh=createVeilSurface(q);mesh.update(.91);
 const coords=mesh.geometry.getAttribute('position'), initial=Float32Array.from(coords.array);
 mesh.update(5.31);
 assert.ok(coords.array.some((x,i)=>Math.abs(x-initial[i])>.075));
 assert.ok(coords.count<9000);
 for(const attr of ['uv','aKind','aWeight','aSeed'])
   assert.equal(mesh.geometry.getAttribute(attr).count,coords.count);
 mesh.dispose();
}
console.log('Violet liquid: anchored deterministic streaks, non-rigid cap spacing, fixed indices and moving surface in both tiers');
