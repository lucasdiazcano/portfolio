import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
const read = name => readFileSync(new URL('../src/app/[locale]/'+name, import.meta.url), 'utf8');
test('portfolio skip targets can receive native focus without joining the tab order', () => {
  for (const route of ['page.tsx','projects/page.tsx','projects/documentary-engine/page.tsx','projects/wiel/page.tsx','profile/page.tsx','blog/page.tsx','blog/[id]/page.tsx']) {
    assert.match(read(route), /<main\s+id="portfolio-main"\s+tabIndex=\{-1\}/, route);
  }
  assert.match(read('components/PortfolioNav.tsx'), /href="#portfolio-main"/);
});
test('both demo links resolve to the complete named region, not a clipped heading', () => {
  for (const route of ['projects/documentary-engine/page.tsx','projects/wiel/page.tsx']) assert.match(read(route), /href="#product-demo"/,route);
  const demo = read('projects/CaseDemo.tsx');
  assert.match(demo, /<section id="product-demo"[^>]*aria-labelledby="product-demo-title" tabIndex=\{-1\}/);
  assert.match(demo, /<h2 id="product-demo-title">/);
});
