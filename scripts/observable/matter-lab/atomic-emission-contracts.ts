import assert from 'node:assert/strict';
import {readMatterExperiment,NO_MATTER_EXPERIMENT} from '../../../src/features/observable/matter/opticalExperiments';
import {
  ATOMIC_EMISSION_RGB,
  ATOMIC_EMISSION_RGB_EXCITED,
  ATOMIC_LINES,
  ATOMIC_SPECIES,
} from '../../../src/features/observable/matter/optics/materials/emissionSpectra';

assert.deepEqual(ATOMIC_SPECIES, ['H', 'Na', 'Ne', 'Hg', 'He', 'Ar']);
assert.equal(ATOMIC_EMISSION_RGB.length, ATOMIC_SPECIES.length);
assert.equal(ATOMIC_EMISSION_RGB_EXCITED.length, ATOMIC_SPECIES.length);

for (const [i, species] of ATOMIC_SPECIES.entries()) {
  let prior = 380;
  for (const [nm, low, high, ion] of ATOMIC_LINES[species]) {
    assert.ok(nm > prior && nm < 780, species + ' wavelengths should be ordered and visible');
    assert.ok(low >= 0 && high >= 0);
    assert.ok(ion === 'I' || ion === 'II');
    prior = nm;
  }
  const low = ATOMIC_EMISSION_RGB[i], high = ATOMIC_EMISSION_RGB_EXCITED[i];
  assert.ok([...low, ...high].every(x => Number.isFinite(x) && x >= 0 && x <= 1 + 1e-12));
  assert.ok(Math.abs(Math.max(...low, ...high) - 1) < 1e-12);
  assert.notDeepEqual(low, high);
  for (let j = i + 1; j < ATOMIC_SPECIES.length; j++) {
    const b = ATOMIC_EMISSION_RGB_EXCITED[j];
    assert.ok(Math.hypot(high[0] - b[0], high[1] - b[1], high[2] - b[2]) > .19);
  }
}

assert.ok(ATOMIC_LINES.Na.some(([nm]) => Math.abs(nm - 588.995) < 1e-6));
assert.ok(ATOMIC_LINES.Na.some(([nm]) => Math.abs(nm - 589.5924) < 1e-6));
assert.ok(ATOMIC_LINES.H.some(([nm]) => Math.abs(nm - 656.28518) < 1e-6));
const [, Na, Ne, Hg, , Ar] = ATOMIC_EMISSION_RGB_EXCITED;
assert.ok(Na[1] > .15 && Na[2] < .01, 'sodium has amber hues');
assert.ok(Ne[0] > 4 * Math.max(Ne[1], Ne[2]), 'neon is red-dominant');
assert.ok(Hg[1] > 3 * Hg[0] && Hg[2] > 3 * Hg[0], 'mercury is blue-green dominant');
assert.ok(Ar[2] > 4 * Math.max(Ar[0], Ar[1]), 'argon is blue-violet dominant');
console.log('Six Gaussian NIST wavelength profiles: finite scene-linear colors and distinct display endpoints');

assert.equal(readMatterExperiment('?materia=halo&elemento=Ne'),NO_MATTER_EXPERIMENT);
assert.deepEqual(readMatterExperiment('?materia=ambos&elemento=Hg'),{mode:'both',species:3,schlierenGain:36});
assert.deepEqual(readMatterExperiment('?materia=schlieren&escala=fisica'),{mode:'schlieren',species:undefined,schlierenGain:1});
assert.deepEqual(readMatterExperiment('?materia=plasma&elemento=no-such-element'),{mode:'plasma',species:undefined,schlierenGain:0});
