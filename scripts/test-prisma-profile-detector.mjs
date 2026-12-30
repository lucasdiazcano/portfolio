import assert from 'node:assert/strict';
import {test} from 'node:test';
import {registerHooks} from 'node:module';
registerHooks({resolve(spec,context,next){if(spec==='./prismOptics')return next(spec+'.ts',context);return next(spec,context)}});
const {PRISMA_MIN_INCIDENCE,PRISMA_DETECTOR_AXIS,prismaDetectorReading}=await import('../src/features/observable/prismaDetectorReading.ts');
const {tracePrism,SPECTRAL_BANDS}=await import('../src/features/observable/prismOptics.ts');
const near=(a,b,t=1e-10)=>assert(Math.abs(a-b)<t,a+' versus '+b);
test('exact detector spread and 550nm symmetric minimum deviation',()=>{
 near(PRISMA_MIN_INCIDENCE,46.88265883366696,1e-9);
 const fixtures=[[42,.73154703850856,34.1047761924415],[48,.674049776219765,33.78155526378186],[64,.631048312405436,37.15542438018344],[PRISMA_MIN_INCIDENCE,.6819402378365,33.7653176673]];
 for(const [inc,spread,deviation] of fixtures){const r=prismaDetectorReading(inc);near(r.spread,spread);near(r.deviation,deviation);assert.deepEqual(r.samples.map(s=>s.nm),[...SPECTRAL_BANDS]);}
 for(let i=420;i<=640;i++){const r=prismaDetectorReading(i/10);assert(r.deviation>=33.7653176673);assert(r.samples.every((s,j)=>s.positionMm>=PRISMA_DETECTOR_AXIS.min&&s.positionMm<=PRISMA_DETECTOR_AXIS.max&&(j===0||s.positionMm>r.samples[j-1].positionMm)));}
 for(const i of [NaN,Infinity,41.99,64.01])assert.throws(()=>prismaDetectorReading(i));
});
test('fixed green-relative physical-plane coordinates independently checked from vector rays',()=>{
 for(const i of [42,43.31,46.8826588337,48,57.8,64]){const r=prismaDetectorReading(i),g=tracePrism(550,i),c=g.exit.map((v,k)=>v+g.outDir[k]*3.5);for(const sample of r.samples){const a=tracePrism(sample.nm,i);const dx=c[0]-a.exit[0],dy=c[1]-a.exit[1],t=(dx*g.outDir[0]+dy*g.outDir[1])/(a.outDir[0]*g.outDir[0]+a.outDir[1]*g.outDir[1]);
 const X=a.exit[0]+t*a.outDir[0]-c[0],Y=a.exit[1]+t*a.outDir[1]-c[1];near(10*(-X*g.outDir[1]+Y*g.outDir[0]),sample.positionMm);near(X*g.outDir[0]+Y*g.outDir[1],0);assert(t>0);}}
});
