import assert from 'node:assert/strict';
import {test} from 'node:test';
import {reflectance,integratedRGB,makeFilmLut,lookupFilm,surfaceSample,FILM_INDEX,spectrum,reflectedPeak} from '../src/features/observable/thinFilm.ts';
test('zero optical thickness and matched index are transparent',()=>{
 for(const nm of [380,550,780])for(const c of [0,.01,.3,.9,1]){
  assert.equal(reflectance(nm,0,c).mean,0);
  assert.equal(reflectance(nm,100,c,1).mean,0);
 }
 assert.equal(reflectedPeak(spectrum(0,1)),null);assert.ok(reflectedPeak(spectrum(355,.75)).mean>0);
 assert.throws(()=>reflectance(0,100,1));assert.throws(()=>reflectance(500,-1,1));assert.throws(()=>reflectance(500,100,1.1));
});
test('normal-incidence constructive quarter-wave and destructive half-wave',()=>{
 const nm=550,F=((FILM_INDEX-1)/(FILM_INDEX+1))**2,max=4*F/(1+F)**2;
 const quarter=reflectance(nm,nm/(4*FILM_INDEX),1);
 assert.ok(Math.abs(quarter.mean-max)<1e-15);
 assert.ok(Math.abs(quarter.s-quarter.p)<1e-15);
 assert.ok(reflectance(nm,nm/(2*FILM_INDEX),1).mean<1e-30);
});
test('energy balance and bounded s/p reflection',()=>{
 for(let c=.005;c<=1;c+=.025)for(let d=0;d<=1200;d+=29)for(const nm of [380,475,550,680,780]){
  const r=reflectance(nm,d,c);
  assert.ok(r.s>=0&&r.s<=1&&r.p>=0&&r.p<=1);
  assert.equal(r.mean+r.transmittance,1);
 }
 // Brewster angle: p reflection vanishes at either interface in the stack.
 const c=1/Math.sqrt(1+FILM_INDEX**2);
 assert.ok(reflectance(550,480,c).p<1e-28);
});
test('independent complex amplitude calculation agrees with Airy results',()=>{
 for(const c of [.07,.25,.5,.8,1])for(const d of [15,110,260,900])for(const nm of [400,550,700]){
  const ct=Math.sqrt(1-(1-c*c)/FILM_INDEX**2);
  const rs=(c-FILM_INDEX*ct)/(c+FILM_INDEX*ct),rp=(FILM_INDEX*c-ct)/(FILM_INDEX*c+ct);
  const phi=4*Math.PI*FILM_INDEX*d*ct/nm;
  for(const [key,r] of [['s',rs],['p',rp]]){
   // Complex quotient r(1-e^(iφ))/(1-r²e^(iφ)) evaluated in Cartesian coordinates.
   const zr=Math.cos(phi),zi=Math.sin(phi);
   const an=r*(1-zr),bn=-r*zi,ad=1-r*r*zr,bd=-r*r*zi;
   const re=(an*ad+bn*bd)/(ad*ad+bd*bd),im=(bn*ad-an*bd)/(ad*ad+bd*bd);
   assert.ok(Math.abs(reflectance(nm,d,c)[key]-(re*re+im*im))<1e-12);
  }
 }
});
test('lookup interpolation compared with direct integrated RGB (away from grazing singular limit)',()=>{
 const start=performance.now(),lut=makeFilmLut(),elapsed=performance.now()-start;
 let max=0,sum=0,count=0,s=251;
 for(let i=0;i<3000;i++){
  s=(Math.imul(s,1664525)+1013904223)>>>0;const d=s/2**32*1200;
  s=(Math.imul(s,1664525)+1013904223)>>>0;const c=.08+s/2**32*.92;
  const a=integratedRGB(d,c),b=lookupFilm(lut,d,c);
  for(let j=0;j<3;j++){const e=Math.abs(a[j]-b[j]);max=Math.max(max,e);sum+=e;count++;}
 }
 console.log({max,mean:sum/count,lutMs:elapsed,bytes:lut.byteLength});
 assert.ok(max<.025);assert.ok(sum/count<.001);
});
test('sphere geometry and thickness constraints',()=>{
 for(const [x,y] of [[0,0],[.94,0],[.4,.5],[0,-.78]]){
  const s=surfaceSample(x,y,355,245);assert.ok(s.inside);assert.ok(Math.abs(x*x+y*y+s.z*s.z-1)<1e-12);assert.ok(s.thickness>=0&&s.thickness<=1200);
 }
 assert.ok(surfaceSample(0,-.8,350,245).thickness>surfaceSample(0,.8,350,245).thickness);
 assert.equal(surfaceSample(0,0,350,0).angle,0);assert.equal(surfaceSample(0,0,350,0).thickness,350);
});

test('factorized LUT matches direct quadrature exactly in Float32 at all grid points',()=>{
 const modes=['mean','s','p'];
 for(const mode of modes){
  const lut=makeFilmLut(mode);let different=0,max=0;
  for(let j=0;j<=192;j++)for(let i=0;i<=240;i++){
   const rgb=integratedRGB(i*1200/240,Math.max(1e-5,(j/192)**2),mode),offset=(j*241+i)*3;
   for(let c=0;c<3;c++){const v=Math.fround(rgb[c]);if(!Object.is(v,lut[offset+c])){different++;max=Math.max(max,Math.abs(v-lut[offset+c]));}}
  }
  console.log({polarization:mode,different,max});assert.equal(different,0);
 }
});
test('polarized spectra combine to the unpolarized result and P vanishes at Brewster',()=>{
 const cosI=1/Math.sqrt(1+FILM_INDEX**2);
 for(const d of [75,355,480,800]){
  const s=integratedRGB(d,cosI,'s'),p=integratedRGB(d,cosI,'p'),mean=integratedRGB(d,cosI);
  assert.ok(Math.max(...p.map(Math.abs))<1e-28);
  assert.ok(Math.max(...mean.map((v,i)=>Math.abs(v-.5*(s[i]+p[i]))))<1e-15);
 }
});
