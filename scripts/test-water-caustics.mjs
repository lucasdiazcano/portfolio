import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const read=p=>readFileSync(new URL('../'+p,import.meta.url));
const m=JSON.parse(read('public/observable/caustics/metrics.json')),ui=JSON.parse(read('src/features/observable/generated/causticEvidence.json'));
assert.equal(m.grid,256);assert.equal(ui.samples.length,3);assert.equal(m.samples.length,3);assert.ok(m.full_vs_stream_max<1e-10);
for(const r of m.ripple_ledger){assert.ok(r.max_ledger_abs<1e-10);assert.ok(r.norm_error<1e-12)}
for(const a of m.seed_l1_p23['256'])assert.ok(a<.03);
for(const a of m.refinement_l1['256'])assert.ok(a<.03);
for(const [i,x] of m.samples.entries()){
 assert.ok(x.flat_actual_error<1e-12);assert.equal(x.depth_m,ui.samples[i].depthM);
 for(const f of x.maps){
  const b=read('public/observable/caustics/'+f.file);
  assert.equal(createHash('sha256').update(b).digest('hex'),f.sha256);
  assert.equal(b.readUInt32BE(16),m.grid);assert.equal(b.readUInt32BE(20),m.grid);
  assert.ok(Math.abs(f.reflected+f.absorbed+f.deposited-1)<1e-10);
  assert.equal(ui.samples[i][f.kind].clipped,f.display_clipped_fraction);
 }
 assert.ok(x.maps[1].CV<1e-10);assert.equal(ui.samples[i].rays.length,13);
 for(const r of ui.samples[i].rays){assert.ok(r.x>=-m.domain_m/2&&r.x<=m.domain_m/2);assert.ok(Number.isFinite(r.hitX))}
}
assert.ok(ui.samples[2].ripple.cv>ui.samples[1].ripple.cv&&ui.samples[1].ripple.cv>ui.samples[0].ripple.cv);
console.log('Source-bound caustic tiles, energy, seed accuracy, geometry and fixed flat reference verified.');
