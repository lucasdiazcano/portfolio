import assert from 'node:assert/strict';import {test} from 'node:test';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('context mask leaves the actual samples intact',()=>{
 const s=read('src/app/[locale]/components/demos/PerceptionContextLab.tsx');
 assert.match(s,/value: 95, a: \[250, 299\], b: \[540, 241\], width: 60, height: 36/);
 assert.match(s,/fill="black"/);assert.match(s,/mask=\{.url/);assert.match(s,/opacity=\{1-context\/100\}/);
 assert.match(s,/data-context-bridge/);assert.match(s,/detail:132/);
 assert.doesNotMatch(s,/canvas|requestAnimationFrame|setInterval/);
 const png=readFileSync(new URL('../public/observable/perception-context/checker-132.png',import.meta.url));
 assert.equal(png.readUInt32BE(16),900);assert.equal(png.readUInt32BE(20),391);assert(png.length<60_000);
});
