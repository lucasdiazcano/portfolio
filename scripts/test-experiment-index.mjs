import assert from 'node:assert/strict';import {test} from 'node:test';import {readFileSync,existsSync} from 'node:fs';
import {experimentIndex} from '../src/features/observable/experimentIndex.ts';
import {getFeaturedCase} from '../src/features/observable/caseRegistry.ts';
const read=(p)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('four projects have bilingual actual previews and direct anchored labs',()=>{
 const journeys=read('src/app/[locale]/projects/CaseJourney.tsx');
 const keys=['documentary','wiel','matter','spatial'];
 for(const [i,project] of experimentIndex.entries()){
  assert.match(getFeaturedCase(project.id).route,/^\/projects\//);
  assert(existsSync(new URL('../public'+project.image,import.meta.url)));
  assert.notEqual(project.hint.en,project.hint.es);
  const start=journeys.indexOf('  '+keys[i]+': [');const end=journeys.indexOf('\n  ],',start);assert(start>=0&&end>start);const body=journeys.slice(start,end);
  for(const [anchor,mode,copy] of project.entries){assert(body.includes("'"+anchor+"'"),anchor);assert.notEqual(copy.en,copy.es);assert(['watch','interactive'].includes(mode))}
 }
 assert.equal(experimentIndex.length,4);
});
test('native fallback directory, interactive accessible selection and reduced motion',()=>{
 const component=read('src/features/observable/ExperimentIndex.tsx');
 assert.match(component,/<details className=\{s.directory\}>/);
 assert.match(component,/aria-pressed=\{i===selected\}/);
 assert.match(component,/aria-controls=\{id\+'-detail'\}/);
 assert.match(component,/href=\{experimentHref\(active.id,anchor\)\} prefetch=\{false\}/);
 assert.match(component,/href=\{experimentHref\(item.id,anchor\)\} prefetch=\{false\}/);
 assert.match(read('src/features/observable/ExperimentIndex.module.css'),/prefers-reduced-motion:reduce/);
 assert.match(read('src/app/[locale]/projects/page.tsx'),/<ExperimentIndex locale=\{locale\}/);
});
