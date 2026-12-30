import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const file = local => readFileSync(new URL('../src/' + local, import.meta.url), 'utf8');
const guide = file('app/[locale]/projects/CaseJourney.tsx');

test('case journey is a server-rendered native, bilingual fragment guide', () => {
  assert.match(guide, /<nav className=\{styles\.rail\} aria-label=\{locale === 'es' \? 'En este caso' : 'In this case'\}/);
  assert.match(guide, /<a href=\{'#' \+ anchor\}/);
  assert.doesNotMatch(guide, /use client|onClick|canvas/);
  assert.match(guide, /id="case-journey"\s+tabIndex=\{-1\}/);
  assert.doesNotMatch(guide, /tabIndex=\{\s*(?:0|[1-9]\d*)\s*\}/);
  for (const route of ['documentary-engine','wiel']) {
    assert.match(file('app/[locale]/projects/' + route + '/page.tsx'), /<CaseJourney variant=/);
  }
  assert.match(file('app/[locale]/projects/ResearchEngineCase.tsx'), /<CaseJourney variant=\{kind\}/);
});

test('all case journey destinations are real focusable anchors', () => {
  const files = [
    'app/[locale]/projects/documentary-engine/page.tsx',
    'app/[locale]/projects/wiel/page.tsx',
    'app/[locale]/projects/ResearchEngineCase.tsx',
    'app/[locale]/projects/CaseDemo.tsx',
    'app/[locale]/components/demos/WielCausalLab.tsx',
    'app/[locale]/components/demos/WielQueueLab.tsx',
    'app/[locale]/components/demos/WielDemo.tsx',
    'app/[locale]/components/demos/WielSweepCompare.tsx',
    'app/[locale]/components/demos/DocumentaryFramingLab.tsx',
    'app/[locale]/components/demos/DocumentaryContinuityLab.tsx',
    'app/[locale]/components/demos/PerceptionContextLab.tsx',
    'app/[locale]/components/demos/FilmScaleLab.tsx',
    'app/[locale]/components/demos/BrowserMiniLab.tsx',
    ...['RollingRotorLab','MatterLiveLab','BrownianTrapLab','BrownianCouplingLab','CapillaryWaveLab','PoissonSpotLab','PoissonCoherenceLab','ThermalEffusivityLab','ThermalSchlierenLab','ThermalMirageLab','HeatWitness','LorenzConvectionLab','ThinFilmLab','MetamerismLab','CausticLab','SpatialScan','SpatialSectionLab','LensBench','MeshBudgetLab','MaterialLightLab','FocusRackLab','TextureFilterLab','SurfaceReliefLab','BrownianExposureLab','SnellWindowLab','PhotoelasticDiskLab','FiniteDepthWaveLab','ViscousWaveLab','ShallowCurrentLab','RotatingWaterLab','FeatureEdgeLab','TwoPointDiffraction','SceneLinearRelight','DopplerAcousticLab','PlateModesLab','FrustratedTirLab','PerspectiveLab'].map(n => 'features/observable/' + n + '.tsx'),
  ].map(file).join('\n');
  for (const id of new Set([...guide.matchAll(/\['([a-z-]+)', '(?:try|watch|read)'/g)].map(m=>m[1]))) {
    assert.match(files, new RegExp('id="' + id + '"[^>]*tabIndex=\\{\\s*-1\\s*\\}'));
    assert.equal([...files.matchAll(new RegExp('id="' + id + '"', 'g'))].length,1,id);
  }
});

test('long native journeys are collapsed and retain the same stop list', () => {
  assert.match(guide,/const longJourney = stops.length > 10/);
  assert.match(guide, /<details className=\{styles\.disclosure\}>/);
  assert.match(guide, /<summary className=\{styles\.summary\}>/);
  assert.match(guide, /Explorar \$\{stops\.length\} secciones/);
  assert.match(guide, /Explore \$\{stops\.length\} sections/);
  assert.equal([...guide.matchAll(/<ul className=\{styles\.stops\}>/g)].length,1);
  assert.doesNotMatch(guide, /<details[^>]*\bopen(?:=|\s|>)/);
  const css = file('app/[locale]/projects/CaseJourney.module.css');
  assert.match(css, /\.summary\s*\{[^}]*min-height: 2\.75rem/);
  assert.match(css, /\.summary:focus-visible/);
});
