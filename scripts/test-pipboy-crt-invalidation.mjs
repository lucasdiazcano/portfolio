import assert from 'node:assert/strict';
import {CrtInvalidation} from '../src/app/[locale]/components/3d/render/crtInvalidation.ts';
const c=new CrtInvalidation();
const first=c.snapshot();assert.equal(first,1);c.didPaint(first);assert.equal(c.snapshot(),null);
assert.equal(c.snapshot(true),1);
c.mark();c.mark();const old=c.snapshot();assert.equal(old,3);
// Simulate async sync or store change during a draw. Only the snapshot painted
// is acknowledged, never a newer requested revision. Failed render no didPaint.
c.mark();c.didPaint(old);assert.equal(c.snapshot(),4);const pending=c.snapshot();assert.equal(c.snapshot(),pending);
c.didPaint(pending);assert.equal(c.snapshot(),null);
const a=c.beginAnimation(),b=c.beginAnimation();let paint=c.snapshot();c.didPaint(paint);assert.equal(c.snapshot(),paint,'active animation must render even without a new mutation');
a();a();paint=c.snapshot();c.didPaint(paint);assert.equal(c.snapshot(),paint,'second animation still active');
b();paint=c.snapshot();assert(paint!==null,'final state must paint');c.didPaint(paint);assert.equal(c.snapshot(),null);
c.mark();const last=c.snapshot();c.didPaint(last);c.didPaint(old);assert.equal(c.snapshot(),null,'out of order completion cannot move painted revision backwards');
console.log('CRT invalidation PASS: initial, coalesce, race, failed draw, continuous, concurrent/idempotent leases, final frame, out-of-order completion');
