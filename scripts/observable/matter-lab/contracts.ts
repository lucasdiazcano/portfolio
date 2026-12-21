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
assert.equal(homeMatterAt(29).diffusion,1);
assert.equal(homeMatterAt(29).splash,0);
assert.equal(homeMatterAt(36).splash,1);
assert.equal(homeMatterAt(36).diffusion,0);
for(let i=0;i<4200;i++){
 const v=homeMatterAt(i/100);
 assert.ok(Math.abs(v.ink+v.diffusion+v.splash-1)<1e-12);
}
assert.ok(Math.abs(homeMatterAt(HOME_MATTER_DURATION-.00001).inkTime-homeMatterAt(0).inkTime)<1e-4);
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

import {createClosedLiquid} from '../../../src/features/observable/matter/closedLiquid';
const liquid=createClosedLiquid();
assert.equal(liquid.root.visible,false);
assert.equal(liquid.root.children.length,1,'One bounded proxy, no translucent sheet layers');
assert.equal(liquid.root.children[0].name,'Refractive surface, meniscus and droplets');
liquid.update(1.1,1,1);
assert.equal(liquid.root.visible,true);
liquid.update(1.5,0,0);
assert.equal(liquid.root.visible,false);
liquid.dispose();
liquid.update(2,1,1);
assert.equal(liquid.root.visible,false);
assert.equal(liquid.root.children.length,0);
console.log('Closed liquid stage: one proxy, independent cue opacity and clean disposal');

import {LIQUID_CAPILLARY_PERIOD,LIQUID_CAPILLARY_DOMAIN,LIQUID_CAPILLARY_SCALE,writeLiquidCapillary} from '../../../src/features/observable/matter/capillary';
for(const size of [48,64]){
 const bytes=new Uint8Array(size*size),seek=new Uint8Array(bytes.length);
 const step=2*LIQUID_CAPILLARY_DOMAIN/size;
 assert.throws(()=>writeLiquidCapillary(bytes,size,NaN),RangeError);
 assert.throws(()=>writeLiquidCapillary(bytes,size+1,0),RangeError);
 for(const t of [0,.95,2.93,4.55]) {
  writeLiquidCapillary(bytes,size,t);
  assert.ok(bytes.every(x=>x===128),'quiet phases must leave a neutral plane');
 }
 let signedPeak=0,peakNegative=0,peakPositive=0;
 for(let n=0;n<180;n++){
  const t=LIQUID_CAPILLARY_PERIOD*n/180;
  writeLiquidCapillary(bytes,size,t);
  writeLiquidCapillary(seek,size,t+2*LIQUID_CAPILLARY_PERIOD);
  assert.deepEqual(seek,bytes,'absolute replay including modulo seam');
  let signedSum=0;
  for(let i=0;i<bytes.length;i++){
   const value=bytes[i]-128;signedSum+=value;
   signedPeak=Math.max(signedPeak,Math.abs(value)*LIQUID_CAPILLARY_SCALE);
   peakNegative=Math.min(peakNegative,value);
   peakPositive=Math.max(peakPositive,value);
   if(value!==0){
    const x=(i%size+.5)*step-LIQUID_CAPILLARY_DOMAIN;
    const z=(Math.floor(i/size)+.5)*step-LIQUID_CAPILLARY_DOMAIN;
    assert.ok(Math.hypot(x,z)+Math.SQRT2*step<LIQUID_CAPILLARY_DOMAIN);
   }
  }
  assert.equal(signedSum,0,'zero displacement sum even after quantization');
 }
 assert.ok(signedPeak>.02&&signedPeak<.15);
 assert.ok(peakNegative<-12&&peakPositive>12,'both crests and troughs');
}
console.log('Capillary textures: 360 phases, two quality tiers, exact integer area balance and bounded bilinear support');
