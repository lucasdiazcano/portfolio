import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { portfolioShareMetadata } from '../src/features/observable/shareMetadata.ts';
test('each supported share route has accurate locale, canonical URL and its own card', () => {
  const cards = new Set();
  for (const [key, suffix] of [['home',''], ['documentary','/projects/documentary-engine'], ['wiel','/projects/wiel'], ['matter','/projects/matter-engine'], ['spatial','/projects/spatial-asset-engine'], ['projects','/projects'], ['profile','/profile']]) {
    const es = portfolioShareMetadata(key, 'es');
    const en = portfolioShareMetadata(key, 'en');
    assert.notEqual(es.description, en.description);
    assert.equal(es.alternates.canonical, 'https://www.lucasdiazcano.com/es'+suffix);
    assert.equal(en.alternates.canonical, 'https://www.lucasdiazcano.com/en'+suffix);
    assert.equal(es.openGraph.url, es.alternates.canonical);
    assert.equal(en.openGraph.url, en.alternates.canonical);
    assert.deepEqual(es.alternates.languages, { es: es.alternates.canonical, en: en.alternates.canonical, 'x-default': en.alternates.canonical });
    assert.deepEqual(en.alternates.languages, es.alternates.languages);
    assert.equal(en.openGraph.locale, 'en_US');
    assert.equal(es.openGraph.locale, 'es_AR');
    assert.equal(es.twitter.card, 'summary_large_image');
    const img = es.openGraph.images[0];
    assert.equal(img.width, 1200);
    assert.equal(img.height, 630);
    assert.equal(img.url, en.openGraph.images[0].url);
    assert.notEqual(img.alt, en.openGraph.images[0].alt);
    assert.equal(es.twitter.images[0].url, img.url);
    assert.equal(en.twitter.images[0].url, img.url);
    cards.add(img.url);
    const bytes = readFileSync(new URL('../public'+new URL(img.url).pathname, import.meta.url));
    assert.equal(bytes.readUInt16BE(0), 0xffd8);
    assert.ok(bytes.length < 200_000);
  }
  assert.equal(cards.size, 7);
});
