import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {existsSync} from 'node:fs';
// Resolve extensionless TypeScript runtime imports exactly as the application bundler does.
registerHooks({resolve(specifier,context,next){
 if(specifier.startsWith('./')&&context.parentURL?.includes('/src/features/observable/')&&existsSync(new URL(specifier+'.ts',context.parentURL)))return next(specifier+'.ts',context);
 return next(specifier,context);
}});
const {searchExperiments,normalizeExperimentText}=await import('../src/features/observable/experimentSearch.ts');
import {experimentIndex} from '../src/features/observable/experimentIndex.ts';
import {featuredCases} from '../src/features/observable/caseRegistry.ts';
const groups={fluids:['matter-live-lab','capillary-wave-lab','finite-depth-wave-lab','viscous-wave-lab','shallow-current-lab','rotating-water-lab'],heat:['heat-witness','lorenz-convection-lab','thermal-effusivity-lab','thermal-schlieren-lab','thermal-mirage-lab'],light:['metamerism-lab','caustic-lab','snell-window-lab','frustrated-tir-lab','poisson-spot-lab','coherence-lab'],materials:['thin-film-lab','photoelastic-disk-lab'],motion:['brownian-trap-lab','brownian-exposure','brownian-coupling-lab','doppler-acoustic-lab','plate-modes-lab']};
const all=searchExperiments('', 'es');
assert.equal(all.length,51);
assert.equal(searchExperiments('  ---  ', 'en').length,51);
assert.equal(searchExperiments('', 'es','interactive').length,49);
assert.equal(searchExperiments('', 'es','watch').length,2);
assert.deepEqual(all.map(x=>x.anchor),experimentIndex.flatMap(p=>p.entries.map(e=>e[0])));
for(const locale of ['es','en']){
 for(const item of searchExperiments('',locale)){
  const c=featuredCases.find(p=>p.id===item.projectId);
  const entry=experimentIndex.find(p=>p.id===item.projectId).entries.find(e=>e[0]===item.anchor);
  const topic=item.projectId==='matter-engine'?Object.keys(groups).find(id=>groups[id].includes(item.anchor)):null;
  assert.equal(item.href,c.route+(topic?'/'+topic:'')+'#'+item.anchor);
  assert.equal(item.localizedHref,'/'+locale+item.href);assert.equal(item.label,entry[2][locale]);
 }
}
assert.equal(normalizeExperimentText('  CÁUSTICAS — 3Ｄ  '),'causticas 3d');
assert.equal(searchExperiments('CÁUSTICAS','es')[0]?.anchor,'caustic-lab');
assert.equal(searchExperiments('caust','en')[0]?.anchor,'caustic-lab');
assert.equal(searchExperiments('cáusticas movimiento','es')[0]?.anchor,'caustic-lab');
assert.equal(searchExperiments('moving caustics','en')[0]?.anchor,'caustic-lab');
assert.equal(searchExperiments('película nivelación','es')[0]?.anchor,'thin-film-lab');
assert.equal(searchExperiments('thin film leveling','en')[0]?.anchor,'thin-film-lab');
assert.equal(searchExperiments('doppler escuchar','es')[0]?.anchor,'doppler-acoustic-lab');
assert.equal(searchExperiments('doppler stereo','en')[0]?.anchor,'doppler-acoustic-lab');
assert.equal(searchExperiments('fotoelasticidad mordaza','es')[0]?.anchor,'photoelastic-disk-lab');
assert.equal(searchExperiments('photoelasticity contact jaw','en')[0]?.anchor,'photoelastic-disk-lab');
assert.equal(searchExperiments('difusión TÉRMICA','es')[0]?.anchor,'heat-witness');
assert.equal(searchExperiments('HEAT diffusion','en')[0]?.anchor,'heat-witness');
assert.equal(searchExperiments('cola FIFO','es')[0]?.anchor,'queue-lab');
assert.equal(searchExperiments('queue partial','en')[0]?.anchor,'queue-lab');
assert.equal(searchExperiments('Wiel FIFO','en')[0]?.anchor,'queue-lab');
assert.equal(searchExperiments('matter caustic','en')[0]?.anchor,'caustic-lab');
assert.equal(searchExperiments('enfoque óptico','es')[0]?.anchor,'lens-bench');
assert.equal(searchExperiments('reencuadr','es')[0]?.anchor,'framing-lab');
assert.equal(searchExperiments('portrait','en')[0]?.anchor,'framing-lab');
assert.equal(searchExperiments('subtítulos','es')[0]?.anchor,'film-editing');
assert.equal(searchExperiments('captions','en')[0]?.anchor,'film-editing');
assert.equal(searchExperiments('watch','en','interactive').length,0);
assert.equal(searchExperiments('percepción','es','watch')[0]?.projectId,'documentary-engine');
assert.equal(searchExperiments('noexistentword xyz','en').length,0);
assert.equal(searchExperiments('fifo heat','en').length,0);
assert.deepEqual(searchExperiments('FIFO FIFO','en'),searchExperiments('fifo','en'));
const a=searchExperiments('camera','en'),b=searchExperiments('camera','en');
assert.deepEqual(a,b);
a[0].label='mutated';assert.notEqual(searchExperiments('camera','en')[0].label,'mutated');
console.log('PASS: catalogue, locale, filters, 2x anchor mapping, normalization, relevance, prefixes, misses, deterministic ranking, mutation isolation');
for(const [q,l] of [['CÁUSTICAS','es'],['queue partial','en'],['enfoque óptico','es'],['camera','en'],['matter caustic','en'],['percepción','es'] ])console.log(q,l,searchExperiments(q,l).map(x=>[x.anchor,x.score]));

assert.equal(searchExperiments('cáusticas','en')[0]?.anchor,'caustic-lab');
assert.equal(searchExperiments('caustics','es')[0]?.anchor,'caustic-lab');
assert.equal(searchExperiments('queue','es')[0]?.anchor,'queue-lab');
assert.equal(searchExperiments('cola','en')[0]?.anchor,'queue-lab');


assert.equal(searchExperiments('mipmap','es')[0]?.anchor,'texture-filtering');
assert.equal(searchExperiments('anisotrópico','en')[0]?.anchor,'texture-filtering');

assert.equal(searchExperiments("relieve físico","es")[0]?.anchor,"surface-relief");
assert.equal(searchExperiments("displacement","en")[0]?.anchor,"surface-relief");

assert.equal(searchExperiments('metamerismo','es')[0]?.anchor,'metamerism-lab');
assert.equal(searchExperiments('metamerism','en')[0]?.anchor,'metamerism-lab');

assert.equal(searchExperiments('movimiento browniano','es')[0]?.anchor,'brownian-trap-lab');
assert.equal(searchExperiments('optical trap','en')[0]?.anchor,'brownian-trap-lab');
assert.equal(searchExperiments('ondas capilares','es')[0]?.anchor,'capillary-wave-lab');
assert.equal(searchExperiments('capillary waves','en')[0]?.anchor,'capillary-wave-lab');

assert.equal(searchExperiments('mancha arago','es')[0]?.anchor,'poisson-spot-lab');
assert.equal(searchExperiments('poisson spot','en')[0]?.anchor,'poisson-spot-lab');

assert.equal(searchExperiments('efusividad','es')[0]?.anchor,'thermal-effusivity-lab');
assert.equal(searchExperiments('copper wood','en')[0]?.anchor,'thermal-effusivity-lab');

assert.equal(searchExperiments('coherencia espacial','es')[0]?.anchor,'coherence-lab');
assert.equal(searchExperiments('extended source','en')[0]?.anchor,'coherence-lab');

assert.equal(searchExperiments('límite IOC','es')[0]?.anchor,'depth-counterfactual');
assert.equal(searchExperiments('market IOC','en')[0]?.anchor,'depth-counterfactual');

assert.equal(searchExperiments('detalle espacial','es')[0]?.anchor,'film-scale-lab');
assert.equal(searchExperiments('Gaussian residual','en')[0]?.anchor,'film-scale-lab');

assert.equal(searchExperiments('mini conducción térmica','es')[0]?.anchor,'browser-mini-lab');
assert.equal(searchExperiments('mini thermal conduction','en')[0]?.anchor,'browser-mini-lab');

assert.equal(searchExperiments('resistencia contacto','es')[0]?.anchor,'thermal-effusivity-lab');
assert.equal(searchExperiments('thermal contact resistance','en')[0]?.anchor,'thermal-effusivity-lab');

assert.equal(searchExperiments('mezcla luces','es')[0]?.anchor,'scene-linear-relight');
assert.equal(searchExperiments('radiance relighting','en')[0]?.anchor,'material-light');

// Every newly indexed independent exhibit ranks for a distinct bilingual query.
const added=[
 ['brownian-exposure','desenfoque browniano','Brownian exposure'],
 ['brownian-coupling-lab','acoplamiento hidrodinámico','hydrodynamic coupling'],
 ['snell-window-lab','ventana Snell','Snell window'],
 ['photoelastic-disk-lab','fotoelasticidad','photoelasticity'],
 ['finite-depth-wave-lab','órbitas profundidad finita','finite depth orbits'],
 ['viscous-wave-lab','disipación viscosa','viscous dissipation'],
 ['feature-edge-lab','ángulo diedro','dihedral angle'],
 ['two-point-diffraction','Rayleigh Sparrow','Rayleigh Sparrow'],
 ['scene-linear-relight','mezcla lineal luces','scene linear relighting']
];
for(const [anchor,es,en] of added){
 for(const [locale,q] of [['es',es],['en',en],['en',es],['es',en]])assert.equal(searchExperiments(q,locale)[0]?.anchor,anchor,`${locale} ${q}`);
}
for(const locale of ['es','en'])assert.equal(new Set(searchExperiments('',locale).map(x=>x.localizedHref)).size,51);

assert.equal(searchExperiments('amortiguamiento viscoso','es')[0]?.anchor,'viscous-wave-lab');
assert.equal(searchExperiments('amortiguamiento viscoso','en')[0]?.anchor,'viscous-wave-lab');

for(const [q,l] of [['efecto Doppler','es'],['Doppler effect','en'],['fuente móvil','en'],['retarded time','es']])assert.equal(searchExperiments(q,l)[0]?.anchor,'doppler-acoustic-lab');

for(const [q,l] of [['reflexión total frustrada','es'],['frustrated total internal reflection','en'],['acoplamiento evanescente','es'],['FTIR','en']])assert.equal(searchExperiments(q,l)[0]?.anchor,'frustrated-tir-lab');

for(const [q,l] of [['dolly zoom','en'],['perspectiva distancia','es'],['perspective compression','en'],['compresión perspectiva','es']])assert.equal(searchExperiments(q,l)[0]?.anchor,'perspective-lab');

for(const [q,l] of [['Schlieren','en'],['calor invisible','es'],['knife edge','en'],['pluma térmica','es']])assert.equal(searchExperiments(q,l)[0]?.anchor,'thermal-schlieren-lab');

for(const [q,l] of [['espejismo inferior','es'],['thermal mirage','en'],['hot air asphalt','en']])assert.equal(searchExperiments(q,l)[0]?.anchor,'thermal-mirage-lab');

for(const [q,l] of [['convección Rayleigh Bénard','es'],['Lorenz convection','en'],['convection onset','en']])assert.equal(searchExperiments(q,l)[0]?.anchor,'lorenz-convection-lab');

assert.equal(searchExperiments('aguas someras choque','es')[0]?.anchor,'shallow-current-lab');
assert.equal(searchExperiments('shallow water opposing currents','en')[0]?.anchor,'shallow-current-lab');

assert.equal(searchExperiments('núcleo seco','es')[0]?.anchor,'rotating-water-lab');
assert.equal(searchExperiments('rotating water dry core','en')[0]?.anchor,'rotating-water-lab');

assert.equal(searchExperiments('obturador rodante','es')[0]?.anchor,'rolling-rotor-lab');
assert.equal(searchExperiments('rolling shutter rotor','en')[0]?.anchor,'rolling-rotor-lab');

assert.equal(searchExperiments('líneas reflexión cebra','es')[0]?.anchor,'spatial-scanner-title');
assert.equal(searchExperiments('zebra reflection lines','en')[0]?.anchor,'spatial-scanner-title');

assert.equal(searchExperiments('modos degenerados placa','es')[0]?.anchor,'plate-modes-lab');
assert.equal(searchExperiments('elastic plate Chladni','en')[0]?.anchor,'plate-modes-lab');

assert.equal(searchExperiments('reenfoque computacional pupila','es')[0]?.anchor,'focus-rack');
assert.equal(searchExperiments('computational refocus pupil','en')[0]?.anchor,'focus-rack');
