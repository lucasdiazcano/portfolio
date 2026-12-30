import assert from 'node:assert/strict';
import {existsSync,statSync,readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
registerHooks({resolve(specifier,context,next){
 if(specifier.startsWith('./')&&context.parentURL?.includes('/src/features/observable/')&&existsSync(new URL(specifier+'.ts',context.parentURL)))return next(specifier+'.ts',context);
 return next(specifier,context);
}});
const {experimentVisuals,getExperimentPreview,experimentPreviewPath}=await import('../src/features/observable/experimentVisuals.ts');
const {experimentIndex}=await import('../src/features/observable/experimentIndex.ts');
const {searchExperiments}=await import('../src/features/observable/experimentSearch.ts');
let total=0,exact=0,context=0,unavailable=0;
const files=new Set();
for(const p of experimentIndex){
 const anchors=p.entries.map(e=>e[0]);
 assert.deepEqual(Object.keys(experimentVisuals[p.id]).sort(),[...anchors].sort());
 for(const anchor of anchors){
  total++;
  const v=getExperimentPreview(p.id,anchor);
  if(v===null){unavailable++;continue;}
  assert.match(v.file,/^[a-z0-9-]+\.webp$/);
  assert.match(experimentPreviewPath(v.file),/^\/observable\/experiment-index\/visual\/[a-z0-9-]+\.webp$/);
  for(const l of ['en','es']) {
   assert.ok(v.alt[l].trim().length>5);
   assert.ok(v.caption[l].trim().length>5);
  }
  if(v.scope==='experiment')exact++;else if(v.scope==='project')context++;else assert.fail('Unknown scope');
  files.add(v.file);
 }
 assert.equal(getExperimentPreview(p.id,'unknown'),null);
 assert.equal(getExperimentPreview(p.id,'__proto__'),null);
}
assert.equal(total,51);assert.equal(exact,total);assert.equal(context,0);assert.equal(unavailable,0);assert.equal(files.size,total);
assert.equal(getExperimentPreview('matter-engine','heat-witness').scope,'experiment');
assert.equal(getExperimentPreview('documentary-engine','browser-mini-lab').scope,'experiment');
assert.ok(getExperimentPreview('wiel','queue-lab'));
for(const locale of ['en','es']){
 const all=searchExperiments('',locale);
 assert.equal(all.length,total);
 assert.equal(all.filter(m=>getExperimentPreview(m.projectId,m.anchor)!==null).length,total-unavailable);
}
if(process.env.VISUALS_SKIP_FILE_CHECK!=='1'){
 let size=0;
 for(const file of files){
  const path=new URL('../public'+experimentPreviewPath(file),import.meta.url);
  assert.ok(existsSync(path),'Missing thumbnail: '+file);
  assert.ok(statSync(path).size<=25000,'Thumbnail exceeds 25 KB: '+file);size+=statSync(path).size;
 }
 const additions=['brownian-coupling-lab','brownian-exposure','snell-window-lab','photoelastic-disk-lab','finite-depth-wave-lab','viscous-wave-lab','feature-edge-lab','two-point-diffraction','scene-linear-relight','doppler-acoustic-lab','frustrated-tir-lab','perspective-lab','thermal-schlieren-lab','thermal-mirage-lab','lorenz-convection-lab','shallow-current-lab','rotating-water-lab','rolling-rotor-lab','plate-modes-lab'];
 for(const anchor of additions){
  const b=readFileSync(new URL('../public'+experimentPreviewPath(anchor+'.webp'),import.meta.url));
  assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');
  // PIL output here is a lossy VP8 chunk; dimensions are stored in its keyframe header.
  assert.equal(b.toString('ascii',12,16),'VP8 ');
  assert.equal(b.readUInt16LE(26)&0x3fff,320);assert.equal(b.readUInt16LE(28)&0x3fff,180);
 }
 // Keep the original average preview budget (130 KB across 28 entries).
 assert.ok(size<Math.ceil(130000*total/28));
}
console.log(`PASS: ${total} entries, ${exact} exhibit evidence, ${context} related context, ${unavailable} no image, ${files.size} unique local previews; search unchanged`);
