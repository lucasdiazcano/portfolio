import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {experimentIndex} from '../src/features/observable/experimentIndex.ts';
import {experimentVisuals,experimentPreviewPath} from '../src/features/observable/experimentVisuals.ts';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
test('curated shelf is server-rendered and reuses four actual public preview assets',()=>{
 const source=read('src/features/observable/HomeExperimentShelf.tsx'),home=read('src/app/[locale]/page.tsx');
 assert(!source.includes("'use client'"));assert(!source.includes('experimentSearch'));assert(!source.includes('useEffect'));
 assert(home.indexOf('<HomeExperimentShelf locale={locale} />')<home.indexOf('<EngineAtlas locale={locale} />'));
 assert.match(source,/experimentIndex\.reduce\(/);assert.match(source,/getExperimentPreview\(project,anchor\)/);assert.match(source,/preview\?\.scope!=='experiment'/);
 assert.equal([...source.matchAll(/prefetch=\{false\}/g)].length,2);
 assert.match(source,/loading="lazy" decoding="async"/);assert.match(source,/Sin operaciones reales/);assert.match(source,/No real trades/);
 const curated=[...source.matchAll(/project:'([^']+)',anchor:'([^']+)'/g)].map(m=>m.slice(1));
 assert.equal(curated.length,4);assert.equal(new Set(curated.map(([project])=>project)).size,4);
 let bytes=0;
 for(const [project,anchor] of curated){
  assert(experimentIndex.find(p=>p.id===project)?.entries.some(e=>e[0]===anchor&&e[1]==='interactive'));
  const preview=experimentVisuals[project][anchor];assert.equal(preview.scope,'experiment');
  const file=new URL('../public'+experimentPreviewPath(preview.file),import.meta.url),b=readFileSync(file);
  assert.equal(b.toString('ascii',12,16),'VP8 ');assert.equal(b.readUInt16LE(26)&0x3fff,320);assert.equal(b.readUInt16LE(28)&0x3fff,180);
  bytes+=statSync(file).size;
 }
 assert(bytes<=25000,`Shelf preview budget: ${bytes} bytes`);
});
