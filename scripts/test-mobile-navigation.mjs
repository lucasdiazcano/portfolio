import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('mobile world disclosure retains ordinary localized links and native semantics', () => {
  const nav=read('src/app/[locale]/components/PortfolioNav.tsx');
  const menu=read('src/app/[locale]/components/MobileWorldNav.tsx');
  assert.match(nav,/<MobileWorldNav locale=\{locale\}/);
  assert.match(nav,/<GraphicsControl locale=\{locale\} compact/);
  assert.match(menu,/<details[^>]+>/);
  assert.match(menu,/<summary[^>]+>/);
  for (const path of ['city','pipboy']) {
    assert.match(nav,new RegExp('href="/'+path+'"'));
    assert.match(menu,new RegExp('href="/'+path+'"'));
  }
  for (const source of [nav,menu]) {
    assert.match(source,/<a[^>]+href=\{`\/\$\{locale\}\/projects#experiment-index`\}/);
    assert.ok(source.indexOf('/projects#experiment-index') < source.indexOf('href="/city"'));
  }
  assert.match(menu,/Lab: experimentos y mundos independientes/);
  assert.match(menu,/Lab: experiments and independent worlds/);
  assert.match(menu,/event.key === 'Escape'/);
  assert.match(menu,/querySelector\('summary'\)\?\.focus\(\)/);
});
