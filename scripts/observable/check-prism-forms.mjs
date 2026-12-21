import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  createPrismForms,
  PRISM_FORM_COUNT,
  PRISM_FORM_NAMES,
} from '../../src/features/observable/prismForms.ts';

assert.equal(PRISM_FORM_COUNT, 20);
assert.equal(new Set(PRISM_FORM_NAMES).size, PRISM_FORM_COUNT);
const geometryA = createPrismForms();
const geometryB = createPrismForms();
const position = geometryA.geometry.getAttribute('position');
const normal = geometryA.geometry.getAttribute('normal');
const uv = geometryA.geometry.getAttribute('uv');
const seed = geometryA.geometry.getAttribute('aFacetSeed');
assert.equal(normal.count, position.count);
assert.equal(uv.count, position.count);
assert.equal(seed.count, position.count);
const bound = geometryA.geometry.boundingSphere.radius;
const seen = new Set();

function assertClosedSurface(data, index, t) {
  let sixVolume = 0;
  for (let j = 0; j < data.length; j += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = data.subarray(j, j + 9);
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const x = uy * vz - uz * vy;
    const y = uz * vx - ux * vz;
    const z = ux * vy - uy * vx;
    assert.ok(Math.hypot(x, y, z) > .00001, `degenerate face at ${index}/${t}`);
    sixVolume += ax * x + ay * y + az * z;
  }
  assert.ok(sixVolume > .1, `nonpositive volume at ${index}/${t}`);
}

for (let i = 0; i < PRISM_FORM_COUNT; i++) {
  const next = (i + 1) % PRISM_FORM_COUNT;
  geometryA.update(i, next, 0);
  geometryB.update(i, i, 0);
  assert.deepEqual(position.array, geometryB.geometry.getAttribute('position').array);
  const hash = createHash('sha256').update(new Uint8Array(position.array.buffer)).digest('hex');
  seen.add(hash);
  const version = position.version;
  geometryA.update(i, i, 1);
  geometryA.update(i, next, 0);
  assert.equal(position.version, version, 'hold must not upload either attribute');
  for (const t of [0, .25, .5, .75, 1]) {
    geometryA.update(i, next, t);
    assert.strictEqual(geometryA.geometry.getAttribute('position'), position);
    assert.strictEqual(geometryA.geometry.getAttribute('normal'), normal);
    assert.ok(normal.array.every(Number.isFinite));
    assertClosedSurface(position.array, i, t);
    const a = position.array;
    for (let j = 0; j < a.length; j += 3) {
      assert.ok(Math.hypot(a[j], a[j + 1], a[j + 2]) < bound);
    }
  }
  geometryB.update(next, next, 0);
  assert.deepEqual(position.array, geometryB.geometry.getAttribute('position').array);
}
assert.equal(seen.size, 20);
geometryA.geometry.dispose();
geometryB.geometry.dispose();
console.log('20 distinct deterministic prism forms; all 20 transitions, including wrap, remain finite and bounded.');
