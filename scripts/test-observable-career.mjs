import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { careerEntries, getCareerEntry, careerFactLabels } from '../src/features/observable/careerRegistry.ts';

test('career entries map existing client brands to stable, unique exhibit anchors', () => {
  assert.deepEqual(careerEntries.map(x => x.id), ['hipotecario', 'johnson', 'bbva']);
  assert.equal(new Set(careerEntries.map(x => x.brandId)).size, careerEntries.length);
  for (const locale of ['en','es']) {
    const messages = JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url)));
    assert.deepEqual(new Set(careerEntries.map(x => x.brandId)),new Set(messages.projects.list.map(x => x.brandId)));
    for (const e of careerEntries) {
      assert.equal(getCareerEntry(e.brandId),e);
      for (const field of ['period','theme','context','contribution','method']) assert.ok(e[field][locale].length > 2);
    }
    assert.equal(Object.keys(careerFactLabels[locale]).length,3);
  }
  assert.equal(getCareerEntry('unknown'),undefined);
});
test('all career entry points use stable registry rather than list index', () => {
  const home = readFileSync(new URL('../src/app/[locale]/page.tsx', import.meta.url),'utf8');
  const archive = readFileSync(new URL('../src/app/[locale]/projects/page.tsx', import.meta.url),'utf8');
  const timeline = readFileSync(new URL('../src/features/observable/CareerTimeline.tsx', import.meta.url),'utf8');
  assert.match(home,/getCareerEntry\(w\.brandId\)/);
  assert.match(archive,/getCareerEntry\(project\.brandId\)/);
  assert.match(timeline,/aria-controls="career-stage-detail"/);
  assert.match(timeline,/aria-pressed=/);
});
