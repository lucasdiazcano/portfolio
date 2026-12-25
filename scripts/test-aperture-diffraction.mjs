import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync,existsSync } from 'node:fs';
import {benchMetrics,focusProfile,lensBench} from '../src/features/observable/lensBench.ts';
const data=JSON.parse(readFileSync(new URL('../src/features/observable/apertureDiffractionData.json',import.meta.url),'utf8'));
test('25 independent ideal Airy controls align exactly with existing aperture range',()=>{
 assert.equal(data.cases.length,25);
 assert.equal(data.radialSamples,241);assert.equal(data.radialStepUm,.05);
 const {radius:R,thickness:t,index:n}=lensBench;
 const phi=(n-1)*(2/R-(n-1)*t/(n*R*R));const efl=1/phi,bfl=efl*(1-t*(n-1)/(n*R));
 assert(Math.abs(data.eflMm-efl)<1e-9);assert(Math.abs(data.bflMm-bfl)<1e-9);
 let previous=Infinity,prevRms=0;
 for (let j=0;j<25;j++){
  const c=data.cases[j],a=3+j*.5;assert.equal(c.apertureRadiusMm,a);
  assert(Math.abs(c.firstZeroUm-.6098349456332522*data.wavelengthNm*.001*efl/a)<1e-8);
  assert(Math.abs(c.fwhmDiameterUm-.5144969859326176*data.wavelengthNm*.001*efl/a)<1e-7);
  assert(Math.abs(c.encircledAtFirstZero-.8377848691733143)<1e-12);
  assert(Math.abs(c.relativeThroughput-(a/15)**2)<1e-12);
  assert(Math.abs(c.relativeCenterIntensity-(a/15)**4)<1e-12);
  assert.equal(c.intensity.length,241);assert.equal(c.encircled.length,241);
  assert.equal(c.intensity[0],1);assert.equal(c.encircled[0],0);
  assert(c.intensity.every(x=>x>=0&&x<=1));assert(c.encircled.every((x,i)=>x>=0&&x<=1&&(!i||x>=c.encircled[i-1])));
  assert(c.firstZeroUm<previous);previous=c.firstZeroUm;
  const r=focusProfile(benchMetrics(a,48).rays).minRms*1000;assert(r>prevRms);prevRms=r;
  assert(existsSync(new URL('../public/observable/aperture-diffraction/'+c.image,import.meta.url)));
 }
});
