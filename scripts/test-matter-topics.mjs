import assert from 'node:assert/strict';
import {test} from 'node:test';
import {registerHooks} from 'node:module';
import {existsSync,readFileSync} from 'node:fs';
registerHooks({resolve(specifier,context,next){if(specifier.startsWith('./')&&context.parentURL?.includes('/src/features/observable/')&&existsSync(new URL(specifier+'.ts',context.parentURL)))return next(specifier+'.ts',context);return next(specifier,context)}});
const {matterTopics,matterEntry,matterTopicStops,matterTopicPath,matterTopicCount,MATTER_EXPLORE,MATTER_ROOT}=await import('../src/features/observable/matterTopics.ts');
const {experimentIndex}=await import('../src/features/observable/experimentIndex.ts');
const {matterTopicMetadata}=await import('../src/features/observable/matterTopicMetadata.ts');
const {portfolioShareMetadata}=await import('../src/features/observable/shareMetadata.ts');
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const page='src/app/[locale]/projects/matter-engine/';
const expected={
 fluids:['MatterLiveLab','CapillaryWaveLab','ShallowCurrentLab','RotatingWaterLab'],
 heat:['HeatWitness','LorenzConvectionLab','ThermalEffusivityLab','ThermalSchlierenLab','ThermalMirageLab'],
 light:['MetamerismLab','CausticLab','MovingCausticLab','SnellWindowLab','FrustratedTirLab','PoissonSpotLab','PoissonCoherenceLab'],
 materials:['ThinFilmLab','FilmLevelingLab','PhotoelasticContactLab'],
 motion:['BrownianTrapLab','BrownianCouplingLab','DopplerAcousticLab','DopplerAuditionLab','PlateModesLab']
};
test('all 24 actual indexed Matter experiments exactly once; original 50 catalog entries retained plus plate modes',()=>{
 const all=experimentIndex.flatMap(p=>p.entries),matter=experimentIndex.find(p=>p.id==='matter-engine').entries;
 assert.equal(all.length,51);assert.equal(matter.length,24);assert.equal(matterTopicCount,24);
 const selected=matterTopics.flatMap(t=>t.anchors);assert.equal(new Set(selected).size,24);assert.deepEqual([...selected].sort(),matter.map(e=>e[0]).sort());
 for(const anchor of selected){const entry=matterEntry(anchor);assert.equal(entry.anchor,anchor);assert.equal(entry.preview.scope,'experiment');assert(existsSync(new URL('../public'+entry.preview.path,import.meta.url)));assert(entry.label.es.length>4&&entry.label.en.length>4);}
 const stops=matterTopics.flatMap(t=>matterTopicStops(t.id).map(x=>x.anchor));assert.equal(stops.length,28);assert.equal(new Set(stops).size,28);
 assert.deepEqual(stops.filter(a=>!selected.includes(a)).sort(),['doppler-audition-lab','film-leveling-lab','moving-caustic-lab','photoelastic-contact-lab']);
});
test('route-specific entry modules use only assigned actual labs; shared shell and catalog have no lab runtime imports',()=>{
 const labs=[];
 for(const [topic,names] of Object.entries(expected)){
  const p=read(page+topic+'/page.tsx'),actual=[...p.matchAll(/from ['"]@\/features\/observable\/([A-Z]\w+Lab|HeatWitness)['"]/g)].map(m=>m[1]);
  assert.deepEqual([...actual].sort(),[...names].sort());labs.push(...actual);
  for(const stop of matterTopicStops(topic))assert(p.includes(`step("${stop.anchor}")`),topic+' '+stop.anchor);
  assert.doesNotMatch(p,/import\s*\(|dynamic\(/);
 }
 assert.equal(new Set(labs).size,24);
 for(const f of [page+'MatterTopicShell.tsx',page+'explore/page.tsx','src/features/observable/matterTopics.ts'])assert.doesNotMatch(read(f),/from ['"].*(?:[A-Z]\w+Lab|HeatWitness)['"]/);
 assert.doesNotMatch(read(page+'MatterTopicShell.tsx'),/'use client'/);
 assert.doesNotMatch(read(page+'explore/page.tsx'),/'use client'/);
});
test('localized canonical and social identities are unique; legacy Matter metadata unchanged',()=>{
 const seen=new Set();
 for(const locale of ['en','es'])for(const id of [undefined,...matterTopics.map(t=>t.id)]){
  const m=matterTopicMetadata(locale,id),path=id?matterTopicPath(id):MATTER_EXPLORE,url=lang=>'https://www.lucasdiazcano.com/'+lang+path;
  assert.equal(m.alternates.canonical,url(locale));assert.equal(m.openGraph.url,url(locale));assert.equal(m.alternates.languages.es,url('es'));assert.equal(m.alternates.languages.en,url('en'));assert.equal(m.alternates.languages['x-default'],url('en'));
  assert.equal(m.title,m.openGraph.title);assert.equal(m.title,m.twitter.title);assert.equal(m.description,m.openGraph.description);assert(m.description.length>35);assert(!seen.has(m.alternates.canonical));seen.add(m.alternates.canonical);
 }
 assert.equal(seen.size,12);assert.equal(portfolioShareMetadata('matter','es').alternates.canonical,'https://www.lucasdiazcano.com/es'+MATTER_ROOT);
});
