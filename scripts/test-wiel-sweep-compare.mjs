import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {existsSync} from 'node:fs';
registerHooks({resolve(specifier,context,next){
 if(specifier.startsWith('./')&&context.parentURL?.includes('/components/demos/')&&existsSync(new URL(specifier+'.ts',context.parentURL)))return next(specifier+'.ts',context);
 return next(specifier,context);
}});
const {ASKS,LIMITS,inspectSweep,compareSweeps}=await import('../src/app/[locale]/components/demos/wielSweepCompare.ts');
let count=0;
function check(asks,q,cap,step){
 const before=JSON.stringify(asks),r=inspectSweep(asks,q,cap,step);
 const units=asks.slice(0,step).flatMap(l=>Array(l.size).fill(l.priceCents)).filter(p=>cap===null||p<=cap).slice(0,q);
 const cost=units.reduce((n,p)=>n+BigInt(p),0n);
 assert.equal(JSON.stringify(asks),before);assert.equal(r.filled,units.length);assert.equal(r.remaining,q-units.length);assert.equal(BigInt(r.notionalCents),cost);
 assert.equal(r.averageCents,units.length?Number(cost)/units.length:null);assert.deepEqual(r.exactAverage,units.length?{numeratorCents:Number(cost),denominatorUnits:units.length}:null);
 r.levels.forEach((l,i)=>{assert.equal(l.filled,units.filter(p=>p===l.priceCents).length);assert.equal(l.initial,l.remaining+l.filled);assert(l.remaining>=0);if(i>=step||!l.eligible)assert.equal(l.filled,0);});
 assert.equal(r.levels.reduce((n,l)=>n+l.remaining,0)+r.filled,asks.reduce((n,l)=>n+l.size,0));count++;
}
for(let q=1;q<=30;q++)for(const cap of [null,...LIMITS])for(let step=0;step<=4;step++)check(ASKS,q,cap,step);
for(let a=1;a<=4;a++)for(let b=1;b<=4;b++)for(let c=1;c<=4;c++)for(let d=1;d<=4;d++){
 const levels=ASKS.map((l,i)=>({...l,size:[a,b,c,d][i]}));
 for(let q=1;q<=30;q++)for(const cap of [null,9999,...LIMITS,10021])check(levels,q,cap,4)
}
const r=compareSweeps(18,10005);assert.equal(r.market.filled,18);assert.equal(r.capped.filled,14);assert.equal(r.market.notionalCents,180080);assert.equal(r.capped.notionalCents,140040);
for(const q of [0,-1,1.5,Infinity,NaN,31])assert.throws(()=>compareSweeps(q,10005),RangeError);
for(const p of [0,10003,NaN,Infinity])assert.throws(()=>compareSweeps(15,p),RangeError);
for(const step of [-1,1.5,5,NaN])assert.throws(()=>compareSweeps(15,10005,step),RangeError);
for(const asks of [[{priceCents:1,size:0}],[{priceCents:1,size:1},{priceCents:1,size:2}],[{priceCents:2,size:1},{priceCents:1,size:2}],[{priceCents:Number.MAX_SAFE_INTEGER,size:2}]])assert.throws(()=>inspectSweep(asks,1,null,asks.length),RangeError);
check([],1,null,0);check([],1,10005,0);
console.log('PASS',count,'independent synthetic counterfactual and prefix states');
