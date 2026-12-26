import {registerHooks} from 'node:module';import assert from 'node:assert/strict';import {performance} from 'node:perf_hooks';
registerHooks({resolve(s,c,n){return ['./brownianTrap'].includes(s)?n(s+'.ts',c):n(s,c)}});
const {buildBrownianFilm,brownianFilmSeed}=await import('../src/features/observable/browserBrownian.ts');const {createExperiment}=await import('../src/features/observable/brownianTrap.ts');
const v=.371,temps=[15,25,35];const picks=Array.from({length:120},(_,i)=>(i*347+199)%1440);const build=[];
let data;
for(let i=0;i<7;i++){let t=performance.now();data=buildBrownianFilm(v);build.push(performance.now()-t)}
const base=[],cache=[];for(let j=0;j<picks.length;j++){const c=j%3,i=picks[j],t=performance.now(),s=createExperiment({temperatureC:temps[c],stiffnessPnPerUm:.08},brownianFilmSeed(v),128);let a=s.snapshot();for(let k=0;k<i;k++)a=s.step();base.push(performance.now()-t);const u=performance.now(),b=data.at(c,i);cache.push(performance.now()-u);assert.deepEqual(a,b)}
const median=a=>a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)];
console.log(JSON.stringify({build_ms_median:median(build),baseline_seek_ms_median:median(base),cached_seek_ms_median:median(cache),baseline_total_ms:base.reduce((a,b)=>a+b,0),cache_total_ms:cache.reduce((a,b)=>a+b,0),bytes:data.bytes,random_seeks:picks.length,all_exact:true},null,2));
