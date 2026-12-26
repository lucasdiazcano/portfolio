import assert from 'node:assert/strict';
import {test} from 'node:test';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {normalSource,trapCoefficients,DEFAULT_PARAMETERS,STEP_SECONDS} from '../src/features/observable/brownianTrap.ts';
const source=fileURLToPath(new URL('../src/features/observable/brownianExposure.ts',import.meta.url));
const compiled=await build({entryPoints:[source],bundle:true,format:'esm',platform:'node',write:false});
const {exposureWitness,discreteCentroidVarianceRatio,continuousCentroidVarianceRatio,EXPOSURE_COUNTS}=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
const close=(a,b,tol=1e-12)=>assert.ok(Math.abs(a-b)<=tol,`${a} != ${b}`);
test('exact covariance sum agrees with independent dense matrix',()=>{
 for(const m of EXPOSURE_COUNTS)for(const a of [0,.01,.5,.98,1]){
  let v=0;for(let i=0;i<m;i++)for(let j=0;j<m;j++)v+=a**Math.abs(i-j);close(discreteCentroidVarianceRatio(m,a),v/(m*m));
 }
 close(discreteCentroidVarianceRatio(1,.98),1);close(discreteCentroidVarianceRatio(30,0),1/30);close(discreteCentroidVarianceRatio(30,1),1);
});
test('continuous shutter formula agrees with independent midpoint integral and small/large limits',()=>{
 close(continuousCentroidVarianceRatio(0,1),1);close(continuousCentroidVarianceRatio(1e-14,1),1,1e-14);
 for(const a of [.00001,.1,1,20,100]){let v=0;const n=200000;for(let i=0;i<n;i++){const x=(i+.5)/n;v+=2*(1-x)*Math.exp(-a*x)/n}close(continuousCentroidVarianceRatio(a,1),v,1e-8)}
});
test('same seed, paired prefixes, single frozen position and exact centroid reconstruction',()=>{
 const w=exposureWitness(DEFAULT_PARAMETERS,4711,256);assert.deepEqual(w,exposureWitness(DEFAULT_PARAMETERS,4711,256));assert.notDeepEqual(w.path,exposureWitness(DEFAULT_PARAMETERS,4712,256).path);assert.equal(w.path.length,30);
 const c=trapCoefficients(DEFAULT_PARAMETERS),init=normalSource(4711^0x681f),noise=normalSource(4711^0xbc32);let x=Math.sqrt(c.variance)*init(),y=Math.sqrt(c.variance)*init();
 for(let j=0;j<30;j++){if(j){x=c.decay*x+c.noiseStd*noise();y=c.decay*y+c.noiseStd*noise()}assert.deepEqual(w.path[j],[x,y]);}
 for(const ex of w.cases){assert.deepEqual(ex.positions,w.path.slice(0,ex.samples));assert.deepEqual(ex.instant,w.path[0]);close(ex.durationSeconds,ex.samples*STEP_SECONDS);assert.deepEqual(ex.centroid,[ex.positions.reduce((s,p)=>s+p[0],0)/ex.samples,ex.positions.reduce((s,p)=>s+p[1],0)/ex.samples]);close(ex.expectedCentroidRmsUm**2+ex.expectedBlurRmsUm**2,w.stationaryRmsUm**2)}
 const first=w.cases[0];assert.deepEqual(first.centroid,first.instant);assert.equal(first.observedBlurRmsUm,0);close(first.expectedBlurRmsUm,0);close(first.observedCentroidRmsUm,w.observedInstantRmsUm);close(first.expectedCentroidRmsUm,w.stationaryRmsUm);
});
test('stationary finite ensemble agrees with theory across temperature and stiffness extremes',()=>{
 for(const p of [{temperatureC:15,stiffnessPnPerUm:.05},DEFAULT_PARAMETERS,{temperatureC:35,stiffnessPnPerUm:1}]){
  const w=exposureWitness(p,4819,8192);for(let j=0;j<w.cases.length;j++){const ex=w.cases[j];assert.ok(Math.abs(ex.observedCentroidRmsUm/ex.expectedCentroidRmsUm-1)<.025);if(j){assert.ok(Math.abs(ex.observedBlurRmsUm/ex.expectedBlurRmsUm-1)<.03);assert.ok(ex.expectedRelativeRms<w.cases[j-1].expectedRelativeRms);assert.ok(ex.expectedBlurRmsUm>w.cases[j-1].expectedBlurRmsUm)}}
 }
 const low=exposureWitness({...DEFAULT_PARAMETERS,stiffnessPnPerUm:.05}),high=exposureWitness({...DEFAULT_PARAMETERS,stiffnessPnPerUm:1});assert.ok(high.cases[3].expectedRelativeRms<low.cases[3].expectedRelativeRms);
});
test('invalid inputs fail closed',()=>{
 for(const m of [0,-1,1.5,1201,NaN])assert.throws(()=>discreteCentroidVarianceRatio(m,.5));for(const d of [-1,1.1,NaN])assert.throws(()=>discreteCentroidVarianceRatio(4,d));assert.throws(()=>continuousCentroidVarianceRatio(-1,1));assert.throws(()=>continuousCentroidVarianceRatio(1,0));assert.throws(()=>exposureWitness(DEFAULT_PARAMETERS,1,0));assert.throws(()=>exposureWitness(DEFAULT_PARAMETERS,NaN,16));assert.throws(()=>exposureWitness({...DEFAULT_PARAMETERS,stiffnessPnPerUm:2}));
});
console.log('Default paired witness',exposureWitness(DEFAULT_PARAMETERS).cases.map(({samples,expectedCentroidRmsUm,observedCentroidRmsUm,expectedBlurRmsUm,observedBlurRmsUm})=>({samples,expectedCentroidRmsUm,observedCentroidRmsUm,expectedBlurRmsUm,observedBlurRmsUm})));
