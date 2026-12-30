import {test} from 'node:test';import assert from 'node:assert/strict';import {registerHooks} from 'node:module';import {readFileSync} from 'node:fs';
registerHooks({resolve(spec,context,next){if(['./lensBench','./browserDiffraction','./browserDiffractionVisual','./browserBrownian','./browserBrownianVisual','./browserThermal','./browserThermalVisual','./browserMirageVisual','./browserRackVisual','./thermalMirage','./brownianTrap'].includes(spec))return next(spec+'.ts',context);return next(spec,context)}});
const {buildBrownianFilm,brownianFilmSeed,brownianFilmFor,BROWNIAN_FILM_TEMPERATURES,BROWNIAN_FILM_STIFFNESS}=await import('../src/features/observable/browserBrownian.ts');
const {createExperiment}=await import('../src/features/observable/brownianTrap.ts');
const {miniPlan}=await import('../src/features/observable/browserMiniFilm.ts');
test('strict bilingual Brownian recipe and 6 explicit beats',()=>{
 const a=miniPlan('What is Brownian motion?','wide',.371);const b=miniPlan('¿Qué es el movimiento browniano?','vertical',.371);
 assert.equal(a.topic,'brownian');assert.equal(b.topic,'brownian');assert.equal(a.beats.length,6);assert.equal(a.source,'https://doi.org/10.1002/andp.19053220806');assert.throws(()=>miniPlan('What is Brownian motion? and how do stocks work','wide',.8));
});
test('4320 native states and random accesses match original exact model, bounded cache',()=>{
 const v=.371,q=buildBrownianFilm(v);assert.equal(q.bytes,276480);assert.equal(q.frameCount,1440);
 for(let c=0;c<3;c++){
  const run=createExperiment({temperatureC:BROWNIAN_FILM_TEMPERATURES[c],stiffnessPnPerUm:BROWNIAN_FILM_STIFFNESS},brownianFilmSeed(v),128);
  for(let i=0;i<1440;i++)assert.deepEqual(q.at(c,i),i?run.step():run.snapshot());
  const tr=q.trace(c,'trap',400,120,3);for(let j=0;j<tr.length;j++)assert.deepEqual(tr[j],q.at(c,400-(tr.length-1-j)*3).trap);
 }
 const owner={};assert.equal(brownianFilmFor(owner,v),brownianFilmFor(owner,v));assert.deepEqual(brownianFilmFor({},v).at(1,987),q.at(1,987));
 assert.notEqual(brownianFilmFor(owner,v),brownianFilmFor(owner,.9));
 for(const x of [-1,1440,.2,NaN])assert.throws(()=>q.at(1,x));
 assert.throws(()=>q.point(4,'trap',0));assert.throws(()=>q.point(1,'invalid',0));
});
test('seeded temperature comparisons scale the free Brownian path without pretending independent runs',()=>{
 const q=buildBrownianFilm(.8);const factor=Math.sqrt(q.conditions[2].D/q.conditions[0].D);
 assert(factor>1.29&&factor<1.31);
 for(let i of [60,700,1439]){
  const a=q.at(0,i).free,b=q.at(2,i).free;
  assert(Math.abs(a[0]*factor-b[0])<1e-12&&Math.abs(a[1]*factor-b[1])<1e-12);
 }
 const s=readFileSync(new URL('../src/app/[locale]/components/demos/BrowserMiniLab.tsx',import.meta.url),'utf8');
 assert.match(s,/focus-atlas\.png/);assert.doesNotMatch(s,/fetch\(|\/api\//);
});
