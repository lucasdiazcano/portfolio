import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { wielDemoMoments, activeWielDemoMoment, activeWielMediaMoment, WIEL_DEMO_DURATION } from '../src/features/observable/wielDemoMoments.ts';
const read = path => readFileSync(new URL('../' + path, import.meta.url));
const hash = path => createHash('sha256').update(read(path)).digest('hex');
const expected = [
  ['market', 179, 447, 240, 'fb097491b22060dbec8c4ab3a1ee46cc19f8b95739bd5cb493282e38f1958b9a'],
  ['voice', 794, 1102, 912, 'c6f4d00f0371a391dcb176a65a42fe011375139ce22b037b38fa9f2ee19102a7'],
  ['rules', 1596, 1866, 1776, 'ad864327f3da10c25acdc02c26d44c814615d1a831b8edeec8f2ec81b280f869'],
];
test('shared moments bind the three existing public stills to exact film frame positions', () => {
  assert.equal(hash('public/demos/wiel-en.mp4'), 'fefbe12b49da15646c462a9de814526818888e75d7d2815f09e9d12e4cc88774');
  assert.equal(WIEL_DEMO_DURATION, 2920 / 24);
  assert.equal(wielDemoMoments.length, 3);
  for (const [i, [id, start, end, frame, sha]] of expected.entries()) {
    const moment = wielDemoMoments[i];
    assert.equal(moment.id, id); assert.equal(moment.start, start / 24);
    assert.equal(moment.end, end / 24); assert.equal(moment.frame, frame);
    assert(moment.start < frame/24 && frame/24 < moment.end);
    assert.equal(hash(`public/observable/wiel-home/${id}.webp`), sha);
  }
});
test('all 2920 frame boundaries and interstitial times report only the actual excerpt', () => {
  for(let n=0;n<2920;n++){
    const index=expected.findIndex(([,start,end])=>n>=start&&n<end);
    assert.equal(activeWielDemoMoment(n/24), index);
    assert.equal(activeWielDemoMoment((n+.5)/24), index);
  }
  for (const [,start,end] of expected) {
    assert.equal(activeWielDemoMoment(start/24-1e-9),-1);
    assert.equal(activeWielDemoMoment(end/24),-1);
  }
  assert.equal(activeWielDemoMoment(NaN),-1);
  assert.equal(activeWielDemoMoment(WIEL_DEMO_DURATION),-1);
});
test('native microsecond clock classifies rounded boundary timestamps consistently', () => {
  const micro = t=>Math.round(t*1e6)/1e6;
  for (let n=0;n<2920;n++) {
    assert.equal(activeWielMediaMoment(micro(n/24)),activeWielDemoMoment(n/24));
  }
  assert.equal(activeWielMediaMoment(7.458333),0);
});
test('case and home share metadata; case keeps full native film, transcripts, captions and no JS fallback', () => {
  const home=read('src/features/observable/WielHomeShowcase.tsx').toString();
  const demo=read('src/app/[locale]/projects/CaseDemo.tsx').toString();
  assert.match(home,/wielDemoMoments as chapters/);
  assert.match(demo,/activeWielMediaMoment\(currentSecond\)/);
  assert.match(demo,/data-wiel-case-moment=\{moment.id\}/);
  assert.match(demo,/aria-current=\{activeMoment===i/);
  assert.match(demo,/video.current\?\.pause\(\);/);
  assert.match(demo,/controls playsInline preload="none"/);
  assert.match(demo,/<noscript>/);
  assert.match(demo,/DemoTranscript/);
  assert.doesNotMatch(demo,/autoplay=|\.play\(/i);
});
