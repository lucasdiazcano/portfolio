import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clipped, ease, mixFrame, mixPose, poseFor } from '../src/features/observable/choreography.ts';
test('shared model viewport stays finite and reaches exact endpoints', () => {
  const a={left: -40,top:525,width:730,height:410}, b={left:560,top:85,width:640,height:545};
  assert.deepEqual(mixFrame(a,b,ease(0)),a);
  assert.deepEqual(mixFrame(a,b,ease(1)),b);
  assert.deepEqual(mixFrame(a,b,ease(.5)),{left:260,top:305,width:685,height:477.5});
  assert.equal(clipped(a,1200,800),true);
  assert.equal(clipped({...b,top:-550},1200,800),false);
  assert.equal(clipped({...b,width:0},1200,800),false);
});
test('case lighting and camera evolve without overshoot', () => {
  const gallery=poseFor(undefined), casePose=poseFor('case');
  for(const t of [0,.2,.5,.88,1]) {
    const pose=mixPose(gallery,casePose,ease(t));
    assert.ok(Object.values(pose).every(Number.isFinite));
    assert.ok(pose.dolly >= casePose.dolly && pose.dolly<=gallery.dolly);
  }
  assert.equal(ease(-1),0);assert.equal(ease(2),1);
  assert.notDeepEqual(poseFor('case'),poseFor('profile'));
});
