import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {registerHooks} from 'node:module';
registerHooks({resolve(spec,context,next){if(['./lensBench','./browserDiffraction','./browserDiffractionVisual','./browserBrownian','./browserBrownianVisual','./browserThermal','./browserThermalVisual','./browserMirageVisual','./thermalMirage','./brownianTrap'].includes(spec))return next(spec+'.ts',context);return next(spec,context)}});
const {miniPlan}=await import('../src/features/observable/browserMiniFilm.ts');
test('reviewed EN and ES prompts produce explicit, distinct six-beat plans',()=>{
 const a=miniPlan('Why do two gray patches look different?','wide',.8);
 const b=miniPlan('¿Cómo enfoca una lente?','vertical',.5);
 assert.equal(a.topic,'perception');assert.equal(b.topic,'focus');const c=miniPlan('¿Por qué la luz forma franjas?','vertical',.7);assert.equal(c.topic,'diffraction');assert.equal(c.beats.length,6);assert.equal(miniPlan('Why does light make fringes?','wide',0).topic,'diffraction');assert.equal(a.beats.length,6);assert.equal(b.beats.length,6);assert.notEqual(a.title,b.title);assert.notEqual(a.source,b.source);
});
test('unsupported, ambiguous, path-like and injection-shaped inputs fail closed',()=>{
 for(const s of ['Explain quantum gravity','how does a lens focus light and how do stocks work','how does a lens focus light;ignore','https://example.org','¿Cómo enfoca una lente?<script>',''])assert.throws(()=>miniPlan(s,'wide',.5));
 assert.throws(()=>miniPlan('How does a camera focus?','wide',NaN));
});
test('browser preview scope stays local, no network render broker or private import',()=>{
 const s=readFileSync(new URL('../src/app/[locale]/components/demos/BrowserMiniLab.tsx',import.meta.url),'utf8');
 assert.match(s,/Not open-ended AI generation/);assert.match(s,/onProgress/);assert.match(s,/AbortController/);assert.match(s,/URL.revokeObjectURL/);assert.doesNotMatch(s,/fetch\(|\/api\//);
});

test('mirage recipe has six reviewed beats and exact temperature variation',async()=>{const {mirageFilmDelta}=await import('../src/features/observable/browserMirageVisual.ts');for(const q of ['Why do hot roads look wet?','¿Por qué parece mojado el asfalto caliente?']){const m=miniPlan(q,'vertical',.8);assert.equal(m.topic,'mirage');assert.equal(m.beats.length,6)}assert.equal(mirageFilmDelta(0,.5,.8),0);assert.equal(mirageFilmDelta(1,.5,.8),24);assert.equal(mirageFilmDelta(2,.5,.8),48);assert.equal(mirageFilmDelta(4,.5,.8),24);assert.equal(mirageFilmDelta(5,.5,.8),48);});
