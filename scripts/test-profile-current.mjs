import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('profile uses live hero pipeline and current material gallery',()=>{
 const profile=read('src/app/[locale]/profile/page.tsx');
 const runtime=read('src/features/observable/renderField.ts');
 assert.match(profile,/view="profile" poster="\/observable\/prisma-lab-cloud.webp"/);
 assert.match(profile,/<ProfileMatterGallery locale=\{locale\}/);
 assert.doesNotMatch(profile,/<Explore id="identity"/);
 assert.match(runtime,/header:card\|\|profileSculpture/);
 assert.match(runtime,/id==='identity'&&el.dataset.observableView==='profile'/);
});
test('the gallery provides real material seeds and matching local posters',()=>{
 const code=read('src/features/observable/ProfileMatterGallery.tsx');
 assert.match(code,/data-matter-lab data-lab-phase=\{phase\}/);
 for(const phase of ['refraction','liquid','crystal','dispersion']){
  assert.match(code,new RegExp("id:'"+phase+"'"));
  assert.ok(readFileSync(new URL('../public/observable/prisma-lab-'+phase+'.webp',import.meta.url)).length>1000);
 }
});
test('profile cold start prioritizes original atlas and retains bounded analytic fallback',()=>{
 const runtime=read('src/features/observable/renderField.ts');
 assert.match(runtime,/slicesPerFrame:foreground\?8:2/);
 assert.match(runtime,/now-profileAtlasStarted<4000/);
 assert.match(runtime,/if\(awaitingProfileAtlas\)/);
 assert.match(runtime,/if\(!profileRoute\)profileAtlasStarted=0/);
 assert.match(runtime,/profileGalleryPhase==='liquid'\|\|profileGalleryPhase==='crystal'/);
 const atlas=read('src/features/observable/matter/matterAtlas.ts');
 assert.doesNotMatch(atlas,/onSlice/);  // Offline probe cannot add production readbacks.
});
