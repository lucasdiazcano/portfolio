import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {existsSync} from 'node:fs';
registerHooks({resolve(specifier,context,next){if(specifier.startsWith('./')&&context.parentURL?.includes('/src/features/observable/')&&existsSync(new URL(specifier+'.ts',context.parentURL)))return next(specifier+'.ts',context);return next(specifier,context);}});
const {AUDITION,auditionReading,fadeEnvelope,auditionSampleCount,fillAuditionChannels}=await import('../src/features/observable/dopplerAudition.ts');
const speeds=[0,30,60,100],c=343,f=400;
assert.equal(AUDITION.duration,2);assert.equal(AUDITION.fade,.02);assert.equal(fadeEnvelope(0,96000,48000),0);assert.equal(fadeEnvelope(960,96000,48000),1);assert.equal(fadeEnvelope(95999,96000,48000),0);
// Independent monotone root bisection of t=τ+distance(τ)/c (not the quadratic).
function exactProbe(x,t,v){
 let lo=t-3,hi=t;for(let i=0;i<65;i++){const tau=(lo+hi)/2;if(tau+Math.hypot(x-v*tau,2)/c<t)lo=tau;else hi=tau;}
 const tau=(lo+hi)/2,R=Math.hypot(x-v*tau,2),B=1-v*(x-v*tau)/(c*R);
 return {tau,R,B,frequency:f/B};
}
let rootError=0,maxFreq=0,maxITD=0,maxRetardedDiff=0,maxSample=0,peaks=[];
for(const speed of speeds){
 for(let i=0;i<=400;i++){
  const t=-1+i/200,r=auditionReading(t,speed),L=exactProbe(-.09,t,speed),R=exactProbe(.09,t,speed),C=exactProbe(0,t,speed);
  rootError=Math.max(rootError,Math.abs(L.tau-r.left.tau),Math.abs(R.tau-r.right.tau));
  maxFreq=Math.max(maxFreq,Math.abs(L.frequency-r.left.frequency),Math.abs(R.frequency-r.right.frequency));
  const same=(Math.hypot(.09-speed*C.tau,2)-Math.hypot(-.09-speed*C.tau,2))/c;
  maxITD=Math.max(maxITD,Math.abs(same-r.sameEmissionITD));maxRetardedDiff=Math.max(maxRetardedDiff,Math.abs(R.tau-L.tau-r.retardedEmissionDifference));
  assert(Math.abs(r.sameEmissionITD)<=.18/c+1e-15);
 }
 for(const rate of [8000,44100,48000,96000,192000]){
  const count=auditionSampleCount(rate);assert.equal(count,rate*2);
  for(const mode of ['phase','amplitude']){
   const l=new Float32Array(count),r=new Float32Array(count),peak=fillAuditionChannels(rate,speed,mode,l,r),gain=mode==='phase'?.12:.2;
   assert.equal(l[0],0);assert.equal(l[count-1],0);assert.equal(r[0],0);assert.equal(r[count-1],0);assert(peak<.15);
   if(speed===0)assert.deepEqual(l,r);
   for(let j=0;j<200;j++){const i=Math.round((count-1)*j/199),t=-1+i/rate,edge=Math.min(i,count-1-i)/(rate*.02),env=Math.sin(Math.PI/2*Math.min(edge,1))**2;
    for(const [x,a] of [[-.09,l],[.09,r]]){const p=exactProbe(x,t,speed),expected=Math.fround(gain*env*Math.sin(2*Math.PI*f*p.tau)*(mode==='amplitude'?1/(p.R*p.B):1));maxSample=Math.max(maxSample,Math.abs(expected-a[i]));}
   }
   if(rate===48000)peaks.push({speed,mode,peak});
  }
 }
}
assert(rootError<1e-13&&maxFreq<1e-9&&maxITD<1e-13&&maxRetardedDiff<1e-13&&maxSample<1e-7,JSON.stringify({rootError,maxFreq,maxITD,maxRetardedDiff,maxSample}));
assert.throws(()=>auditionSampleCount(0));assert.throws(()=>auditionSampleCount(192001));assert.throws(()=>auditionReading(0,343));assert.throws(()=>fillAuditionChannels(48000,100,'phase',new Float32Array(1),new Float32Array(1)));
console.log(JSON.stringify({rootError,maxFreq,maxITD,maxRetardedDiff,maxSample,peaks},null,2));
