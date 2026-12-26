import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const base=new URL('../public/observable/brownian-trap/',import.meta.url);
const d=JSON.parse(readFileSync(new URL('focus-optics.json',base),'utf8'));
const atlas=readFileSync(new URL('focus-atlas.png',base));
assert.equal(atlas.readUInt32BE(16),1792);assert.equal(atlas.readUInt32BE(20),256);
assert.equal(createHash('sha256').update(atlas).digest('hex'),d.png_sha256);
assert.deepEqual(d.focus_um,[0,.25,.5,.75,1,1.25,1.5]);
assert.equal(d.px_per_um,60);assert.equal(d.size_px,256);assert.equal(d.radius_um,.5);
assert.ok(Math.abs(d.airy_first_zero_um-.4972500326)<1e-8);
assert.ok(d.airy_max_intensity_abs_error<1e-10);
assert.equal(d.peak_ratio[0],1);
assert.ok(Math.abs(d.peak_ratio[6]-.56656773)<5e-5);
for(const [i,e] of d.sprite_captured_fraction.entries()){
 assert.ok(e>.95&&e<.98);
 if(i>0)assert.ok(d.peak_ratio[i]<d.peak_ratio[i-1]);
}
assert.ok(atlas.length<80_000);
console.log('PASS',atlas.length,d.peak_ratio,d.sprite_captured_fraction);
