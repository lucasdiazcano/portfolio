import assert from 'node:assert/strict';
import {test} from 'node:test';
import {registerHooks} from 'node:module';
import {existsSync,readFileSync} from 'node:fs';
registerHooks({resolve(specifier,context,next){if(specifier.startsWith('./')&&context.parentURL?.includes('/src/features/observable/')&&existsSync(new URL(specifier+'.ts',context.parentURL)))return next(specifier+'.ts',context);return next(specifier,context)}});
const {experimentHref,localizedExperimentHref}=await import('../src/features/observable/experimentDestination.ts');
const {focusedMatterTopic}=await import('../src/features/observable/matterTopicRoutes.ts');
const {experimentIndex}=await import('../src/features/observable/experimentIndex.ts');
const {getFeaturedCase}=await import('../src/features/observable/caseRegistry.ts');
const {searchExperiments}=await import('../src/features/observable/experimentSearch.ts');
const expected={fluids:['matter-live-lab','capillary-wave-lab','finite-depth-wave-lab','viscous-wave-lab','shallow-current-lab','rotating-water-lab'],heat:['heat-witness','lorenz-convection-lab','thermal-effusivity-lab','thermal-schlieren-lab','thermal-mirage-lab'],light:['metamerism-lab','caustic-lab','snell-window-lab','frustrated-tir-lab','poisson-spot-lab','coherence-lab'],materials:['thin-film-lab','photoelastic-disk-lab'],motion:['brownian-trap-lab','brownian-exposure','brownian-coupling-lab','doppler-acoustic-lab','plate-modes-lab']};
test('102 bilingual registered discovery destinations: 48 focused Matter, 54 unchanged',()=>{
 const seen=new Set();let changed=0,unchanged=0;
 for(const locale of ['es','en'])for(const project of experimentIndex)for(const [anchor] of project.entries){
  const root=getFeaturedCase(project.id).route,topic=project.id==='matter-engine'?Object.keys(expected).find(id=>expected[id].includes(anchor)):undefined;
  if(project.id==='matter-engine'){assert(topic);assert.equal(focusedMatterTopic(anchor),topic);changed++}else unchanged++;
  const href=root+(topic?'/'+topic:'')+'#'+anchor;
  assert.equal(experimentHref(project.id,anchor),href);assert.equal(localizedExperimentHref(project.id,anchor,locale),'/'+locale+href);
  const result=searchExperiments('',locale).find(e=>e.projectId===project.id&&e.anchor===anchor);assert.equal(result.href,href);assert.equal(result.localizedHref,'/'+locale+href);seen.add(result.localizedHref);
 }
 assert.equal(changed,48);assert.equal(unchanged,54);assert.equal(seen.size,102);
});
test('unregistered anchors and non-Matter anchors are never inferred or redirected',()=>{
 for(const a of ['engine-workflow','engine-evidence','moving-caustic-lab','photoelastic-contact-lab','film-leveling-lab','doppler-audition-lab','Capillary-wave-lab','capillary-wave','capillary-wave-lab/','__proto__','constructor','toString','']){
  assert.equal(focusedMatterTopic(a),undefined);assert.equal(experimentHref('matter-engine',a),'/projects/matter-engine#'+a);
 }
 assert.equal(experimentHref('wiel','capillary-wave-lab'),'/projects/wiel#capillary-wave-lab');
 assert.equal(getFeaturedCase('matter-engine').route,'/projects/matter-engine');
});
test('destination helper remains data-only and existing discovery surfaces consume it',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 for(const file of ['experimentDestination.ts','matterTopicRoutes.ts'])assert.doesNotMatch(read('src/features/observable/'+file),/from ['"].*(?:Lab|matterTopics|experimentVisuals|Exhibit|react|next)/);
 for(const file of ['ExperimentIndex.tsx','HomeExperimentShelf.tsx','MatterShowcase.tsx','experimentSearch.ts'])assert.match(read('src/features/observable/'+file),/experimentDestination/);
 assert.match(read('src/app/[locale]/components/demos/MatterEngineDemo.tsx'),/localizedExperimentHref\('matter-engine','heat-witness',locale\)/);
 assert.match(read('src/app/[locale]/projects/matter-engine/explore/page.tsx'),/localizedExperimentHref\('matter-engine',anchor,locale\)/);
});
