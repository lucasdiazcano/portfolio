import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { productionEvidence } from '../src/features/observable/productionEvidence.ts';
test('four public evidence stages use actual published timestamps and bounded WebP stills',()=>{
  const en=productionEvidence.en,es=productionEvidence.es;
  assert.equal(en.length,4);assert.equal(es.length,4);
  const vtt=readFileSync(new URL('../public/demos/documentary-engine-en.vtt',import.meta.url),'utf8');
  const secs=s=>{const [h,m,x]=s.split(':').map(Number);return h*3600+m*60+x};
  const ranges=Array.from(vtt.matchAll(/(\d\d:\d\d:\d\d\.\d+) --> (\d\d:\d\d:\d\d\.\d+)/g),m=>[secs(m[1]),secs(m[2])]);
  for(let i=0;i<4;i++){
    assert.equal(en[i].time,es[i].time);assert.equal(en[i].image,es[i].image);assert.notEqual(en[i].description,es[i].description);
    assert.ok(ranges.some(([a,b])=>en[i].time>=a&&en[i].time<b));
    const data=readFileSync(new URL('../public'+en[i].image,import.meta.url));
    assert.equal(data.toString('ascii',8,12),'WEBP');assert.ok(data.length<150_000);
  }
});
test('the seek bridge is explicit and preserves disabled autoplay',()=>{
  const explore=readFileSync(new URL('../src/features/observable/Explore.tsx',import.meta.url),'utf8');
  const demo=readFileSync(new URL('../src/app/[locale]/projects/CaseDemo.tsx',import.meta.url),'utf8');
  assert.match(explore,/onClick=\{\(\)=>document\.dispatchEvent/);
  assert.match(demo,/preload="none"/);assert.doesNotMatch(demo,/\.play\(/);
  assert.match(demo,/seconds >= 0 && seconds < 600/);
});
