import assert from 'node:assert/strict';
import { PRISM_HOLD_SECONDS, PRISM_STEP_SECONDS, PRISM_VARIANTS, samplePrismCycle } from '../../src/features/observable/prismCycle.ts';

assert.equal(PRISM_VARIANTS,20);
for (let i=0;i<20;i++) {
  const t=i*PRISM_STEP_SECONDS;
  assert.deepEqual(samplePrismCycle(t+.1),{from:i,to:(i+1)%20,blend:0});
  const half = samplePrismCycle(t+(PRISM_HOLD_SECONDS+PRISM_STEP_SECONDS)/2);
  assert.ok(Math.abs(half.blend-.5)<1e-10);
  assert.ok(samplePrismCycle(t+PRISM_STEP_SECONDS-.001).blend>.999);
  assert.equal(samplePrismCycle(t+PRISM_STEP_SECONDS+.0001).from,(i+1)%20);
}
assert.deepEqual(samplePrismCycle(NaN),{from:0,to:1,blend:0});
console.log('20 holds, smooth midpoint and continuous cyclic order');
