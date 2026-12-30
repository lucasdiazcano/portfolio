import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { featuredCases, engineCount, getFeaturedCase } from '../src/features/observable/caseRegistry.ts';
import { portfolioShareMetadata } from '../src/features/observable/shareMetadata.ts';
const read = file => readFileSync(new URL('../src/app/[locale]/'+file,import.meta.url),'utf8');
test('four discoverable cases, exactly three distinct engines',()=>{
  assert.deepEqual(featuredCases.map(p=>p.id),['documentary-engine','wiel','matter-engine','spatial-asset-engine']);
  assert.equal(engineCount,3);
  assert.equal(new Set(featuredCases.map(x=>x.route)).size,4);
  for(const p of featuredCases){
    assert.equal(p.route,'/projects/'+p.id);
    assert.equal(getFeaturedCase(p.id),p);
    assert.notEqual(p.summary.en,p.summary.es);
    assert.notEqual(p.status.en,p.status.es);
    assert.equal(p.facts.length,3);
  }
});
test('research routes reuse a native accessible detail shell',()=>{
  const c=read('projects/ResearchEngineCase.tsx');
  assert.match(c,/<main id="portfolio-main" tabIndex=\{-1\}/);
  assert.match(c,/href="https:\/\/github\.com\/lucasdiazcano\/matter-engine"/);
  assert.doesNotMatch(c,/github\.com\/lucasdiazcano\/spatial-asset-engine/);
  for(const id of ['matter-engine','spatial-asset-engine']){
    const route=read('projects/'+id+'/page.tsx');
    assert.match(route,/ResearchEngineCase/);
    const key=id==='matter-engine'?'matter':'spatial';
    assert.ok(route.includes("portfolioShareMetadata('"+key+"',"));
    for(const locale of ['es','en'])assert.equal(portfolioShareMetadata(key,locale).alternates.canonical, 'https://www.lucasdiazcano.com/'+locale+'/projects/'+id);
  }
});
test('home and project archive share the registry',()=>{
  assert.match(read('page.tsx'),/featuredCases\.map\(/);
  assert.match(read('projects/page.tsx'),/featuredCases\.filter\(/);
  for(const id of ['matter-engine','spatial-asset-engine']){
    for(const p of ['page.tsx','projects/page.tsx'])assert.match(read(p),new RegExp('id="'+id+'"'));
  }
});
test('engine atlas exposes native controls and distinguishes experimental relationships',()=>{
  const atlas=readFileSync(new URL('../src/features/observable/EngineAtlas.tsx',import.meta.url),'utf8');
  assert.match(atlas,/aria-pressed=\{selected===key\}/);
  assert.match(atlas,/aria-live="polite"/);
  assert.match(atlas,/className=\{s\.experimental\}/);
  assert.match(atlas,/remains experimental/);
  assert.match(read('page.tsx'),/<EngineAtlas locale=\{locale\}/);
});
test('Matter case links its public optical model to the real thin-film lab',()=>{
  const c=read('projects/matter-engine/page.tsx');
  assert.match(c,/ThinFilmEvidencePlate locale=\{locale\}/);
  assert.match(c,/src="\/observable\/thin-film-reference.webp"/);
  assert.match(c,/href="#thin-film-lab"/);
  assert.match(c,/independent of Matter Engine/);
  assert.match(c,/independiente de Matter Engine/);
  const lab=readFileSync(new URL('../src/features/observable/ThinFilmLab.tsx',import.meta.url),'utf8');
  assert.match(lab,/id="thin-film-lab" tabIndex=\{-1\}/);
});

test('shared case shell does not pull route-only client labs into both bundles',()=>{
  const shared=read('projects/ResearchEngineCase.tsx');
  const matter=read('projects/matter-engine/page.tsx');
  const spatial=read('projects/spatial-asset-engine/page.tsx');
  const labs=['MatterLiveLab','BrownianTrapLab','HeatWitness','ThermalEffusivityLab','ThermalSchlierenLab','ThinFilmLab','MetamerismLab','CausticLab','SnellWindowLab','FrustratedTirLab','CapillaryWaveLab','DopplerAcousticLab','PoissonSpotLab','PoissonCoherenceLab'];
  for(const name of labs){
    assert.match(matter,new RegExp('import \\{ '+name+' \\}'));
    assert.doesNotMatch(shared,new RegExp(name));
    assert.doesNotMatch(spatial,new RegExp(name));
  }
  assert.match(spatial,/import \{ SpatialScan \}/);
  assert.doesNotMatch(shared,/SpatialScan/);
  assert.doesNotMatch(matter,/SpatialScan/);
  assert.match(shared,/children: ReactNode/);
  assert.match(shared,/\{children\}/);
});
