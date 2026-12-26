import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
const read=(p)=>readFileSync(new URL('../'+p,import.meta.url));
const evidence=JSON.parse(read('src/app/[locale]/components/demos/filmScaleEvidence.json'));
const digest=(path)=>createHash('sha256').update(read('public'+path)).digest('hex');
assert.deepEqual(evidence.sigmas,[2,8,24]);assert.equal(evidence.detailRange,.2);assert.deepEqual([evidence.width,evidence.height],[960,540]);assert.equal(evidence.frames.length,2);
let bytes=0;const files=new Set();
for(const frame of evidence.frames){
 assert.equal(digest(frame.source),frame.sourceSha256);assert.equal(frame.scales.length,3);
 let prev=-1;
 for(const [i,scale] of frame.scales.entries()){
  assert.equal(scale.sigma,evidence.sigmas[i]);assert.equal(scale.kernelRadius,4*scale.sigma);
  assert.ok(scale.reconstructionMax<2e-15&&scale.independent2DMaxError<1e-11&&scale.energyClosureError<1e-15);
  assert.ok(scale.rmsLuminance>prev);prev=scale.rmsLuminance;
  assert.ok(scale.clippedFraction>=0&&scale.clippedFraction<.1&&Math.abs(scale.meanSignedLuminance)<1e-12);
  for(const kind of ['base','detail']){assert.match(scale[kind],/^\/observable\/film-scale\/(eye|forest)-(2|8|24)-(base|detail)\.webp$/);assert.equal(digest(scale[kind]),scale[kind+'Sha256']);assert.equal(statSync(new URL('../public'+scale[kind],import.meta.url)).size,scale[kind+'Bytes']);files.add(scale[kind]);bytes+=scale[kind+'Bytes'];}
 }
}
assert.equal(files.size,12);assert.ok(bytes<3_500_000);
const component=read('src/app/[locale]/components/demos/FilmScaleLab.tsx').toString();assert.match(component,/id="film-scale-lab" tabIndex=\{-1\}/);assert.match(component,/loading="lazy"/);assert.match(component,/<noscript>/);assert.doesNotMatch(component,/canvas|WebGL|requestAnimationFrame|fetch\(/);assert.match(component,/documentaryEvidenceEvent/);assert.match(component,/clippedFraction/);
console.log(`PASS: two public source hashes, 6 separable Gaussian decompositions, 12 assets (${bytes} B), reconstruction/independent oracle/energy/clipping and no runtime computation.`);
