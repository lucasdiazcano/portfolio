import {test} from 'node:test';import assert from 'node:assert/strict';import {silicaIndex,snellRay,tracePrism} from '../src/features/observable/prismOptics.ts';
test('Malitson index and independently derived symmetric minimum deviation',()=>{
 const n=silicaIndex(632.8);assert.ok(Math.abs(n-1.457018)<1e-6);
 const i=Math.asin(n/2),r=tracePrism(632.8,i*180/Math.PI);assert.ok(r.exited);assert.ok(Math.abs((r.angle-Math.atan2(r.incident[1],r.incident[0]))+2*i-Math.PI/3)<1e-11);
 const red=tracePrism(680,48),violet=tracePrism(420,48);assert.ok(violet.angle<red.angle);
});
test('Snell tangential invariance, unit directions and conservation over sweep',()=>{
 for(let a=34;a<=64;a+=1)for(const nm of [400,450,550,650,700]){
 const r=tracePrism(nm,a);assert.ok(r.energy>=0&&r.energy<=1);
 for(const e of r.events){
  assert.ok(Math.abs(Math.hypot(...e.outDirection)-1)<1e-12);
  const cross=(u,v)=>u[0]*v[1]-u[1]*v[0];
  if(!e.tir)assert.ok(Math.abs(e.n1*cross(e.inDirection,e.normal)-e.n2*cross(e.outDirection,e.normal))<1e-11);
  else assert.equal(e.reflection,1);
 }
 }
 const tir=snellRay([Math.sqrt(.75),.5],[0,-1],1.46,1);assert.equal(tir.tir,true);
});
import {detectorSpectrum} from '../src/features/observable/prismOptics.ts';
test('detector is intersected at true distance; spread grows with path length',()=>{
 const waves=[420,500,550,600,690],near=detectorSpectrum(48,waves,3.5),far=detectorSpectrum(48,waves,7);
 assert.equal(near.samples[2].positionMm,0);
 assert.ok(near.samples.every((s,i)=>i===0||s.positionMm>near.samples[i-1].positionMm));
 const spread=s=>s.samples.at(-1).positionMm-s.samples[0].positionMm;
 assert.ok(spread(far)>spread(near));
 assert.ok(spread(near)<2);assert.ok(spread(near)>.5);
});

test('all interactive angles hit the detector within its displayed calibrated scale',()=>{
 const waves=[420,450,480,510,540,570,600,630,660,690];
 for(let a=42;a<=64;a+=.5){
   const samples=detectorSpectrum(a,waves).samples;
   assert.ok(samples.every(s=>s.positionMm!==null&&Math.abs(s.positionMm)<=.65&&s.energy>=0&&s.energy<=1));
 }
 const wavelengths=detectorSpectrum(48,waves).samples;
 assert.ok(Math.abs(wavelengths.at(-1).positionMm-wavelengths[0].positionMm-.674049776219764)<1e-8);
});
