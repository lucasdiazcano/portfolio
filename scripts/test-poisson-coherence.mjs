import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
const data=JSON.parse(readFileSync('src/features/observable/poissonCoherenceData.json','utf8'));
const metrics=JSON.parse(readFileSync('scripts/observable/poisson-spot-visual/finite-source-metrics.json','utf8'));
const oracle={50:[.706541500,.163535503,.102769899],120:[.706557691,.166244693,.107271881],250:[.706623126,.177113851,.127152843]};
assert.equal(data.cases.length,9);
for(const [distance,values] of Object.entries(oracle)){
 const cases=data.cases.filter(c=>c.distanceMm===+distance);assert.equal(cases.length,3);
 for(const [i,c] of cases.entries()){
  assert.equal(c.angularMrad,[.2,.6,1][i]);assert.ok(Math.abs(c.centerIntensity-values[i])<1e-5);
  assert.equal(c.radial.length,301);assert.equal(c.radial[0].radiusUm,0);assert.equal(c.radial.at(-1).radiusUm,150);
  assert.ok(Math.abs(c.radial[0].intensity-c.centerIntensity)<1e-7);
  assert.ok(c.radial.every((v,j)=>v.radiusUm===j*.5&&Number.isFinite(v.intensity)&&v.intensity>=0));
  const f='public/observable/poisson-spot/'+c.macroImage;
  assert.ok(existsSync(f));
  const m=metrics.cases.find(v=>v.distance_mm===c.distanceMm&&v.angular_radius_mrad===c.angularMrad);
  assert.equal(createHash('sha256').update(readFileSync(f)).digest('hex'),m.image_sha256);
  assert.ok(m.center_abs_error<1e-5&&m.constant_kernel_max_error<1e-8&&m.polar_independent_max_error<1e-5&&m.profile_interp_max_error<1e-4);
 }
}
console.log('PASS: 9 independent center oracles, exact asset hashes, 2709 finite radial samples and quadrature guards');
