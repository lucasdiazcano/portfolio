/* eslint-disable @typescript-eslint/no-require-imports -- local browser evidence witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.FINDER_TEST_URL||'http://127.0.0.1:3281',out=process.env.FINDER_TEST_OUT||'/tmp/experiment-index-additions-browser';fs.mkdirSync(out,{recursive:true});
const additions=[
 ['matter-engine/motion','brownian-exposure','desenfoque browniano','Brownian exposure'],
 ['matter-engine/light','snell-window-lab','ventana Snell','Snell window'],
 ['matter-engine/materials','photoelastic-disk-lab','fotoelasticidad','photoelasticity'],
 ['matter-engine/fluids','finite-depth-wave-lab','órbitas profundidad finita','finite depth orbits'],
 ['matter-engine/fluids','viscous-wave-lab','amortiguamiento viscoso','viscous dissipation'],
 ['spatial-asset-engine','feature-edge-lab','ángulo diedro','dihedral angle'],
 ['spatial-asset-engine','two-point-diffraction','Rayleigh Sparrow','Rayleigh Sparrow'],
 ['spatial-asset-engine','scene-linear-relight','mezcla lineal luces','scene linear relighting'],
 ['matter-engine/motion','doppler-acoustic-lab','efecto Doppler','Doppler effect'],
 ['matter-engine/light','frustrated-tir-lab','reflexión total frustrada','frustrated total internal reflection'],
 ['spatial-asset-engine','perspective-lab','perspectiva distancia','dolly zoom'],
 ['matter-engine/heat','thermal-schlieren-lab','calor invisible','Schlieren'],
 ['matter-engine/heat','thermal-mirage-lab','espejismo térmico','thermal mirage'],
 ['matter-engine/heat','lorenz-convection-lab','convección Rayleigh Bénard','Lorenz convection'],
 ['matter-engine/fluids','shallow-current-lab','aguas someras choque','shallow water opposing currents']
];
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});const rows=[];
for(const [width,locale] of [[1280,'en'],[1280,'es'],[390,'es'],[320,'en']]){
 const p=await b.newPage({viewport:{width,height:1000},reducedMotion:'reduce'}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>localStorage.setItem('observable.graphics','static'));const es=locale==='es';
 await p.goto(`${base}/${locale}`,{waitUntil:'domcontentloaded'});const homeLink=p.getByRole('link',{name:es?/Explorar experimentos/:/Explore experiments/});await homeLink.click();await p.waitForURL('**/projects#experiment-index');
 const find=p.getByRole('region',{name:es?'Encontrá un experimento.':'Find an experiment.'});await find.waitFor();const q=find.getByRole('searchbox');
 const checks=width===1280?additions:additions.filter((_,i)=>i===2||i===4||i===7||i===8||i===9||i===10||i===11||i===14);
 for(const [project,anchor,esQuery,enQuery] of checks){
  await q.fill(es?esQuery:enQuery);const link=find.locator('a:visible').first();assert.match(await link.getAttribute('href'),new RegExp('/projects/'+project+'#'+anchor+'$'));const img=link.locator('img');await img.evaluate(x=>x.decode());assert.deepEqual(await img.evaluate(x=>[x.naturalWidth,x.naturalHeight]),[320,180]);
 }
 await q.fill(es?'aguas someras choque':'shallow water opposing currents');await find.locator('a:visible').first().click();await p.waitForURL('**/matter-engine/fluids#shallow-current-lab');assert.equal(await p.locator('#shallow-current-lab').count(),1);
 await p.goto(`${base}/${locale}/projects#experiment-index`,{waitUntil:'domcontentloaded'});await q.fill(es?'reflexión total frustrada':'frustrated total internal reflection');await find.locator('a:visible').first().click();await p.waitForURL('**/matter-engine/light#frustrated-tir-lab');assert.equal(await p.locator('#frustrated-tir-lab').count(),1);
 await p.goto(`${base}/${locale}/projects/matter-engine`,{waitUntil:'domcontentloaded'});
 const nav=p.locator('#case-journey');await nav.scrollIntoViewIfNeeded();await nav.locator('summary').click();const navLayout=await nav.evaluate(e=>({overflow:e.scrollWidth-e.clientWidth,links:[...e.querySelectorAll('a')].map(a=>({w:a.getBoundingClientRect().width,h:a.getBoundingClientRect().height})),cols:getComputedStyle(e.querySelector('ul')).gridTemplateColumns}));assert(navLayout.overflow<=1&&navLayout.links.every(x=>x.h>=44&&x.w>=116),JSON.stringify(navLayout));
 await nav.screenshot({path:`${out}/matter-journey-${width}-${locale}.png`});const link=nav.locator('a[href="#viscous-wave-lab"]');await link.focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>location.hash==='#viscous-wave-lab'&&document.activeElement.id==='viscous-wave-lab');assert.equal(await p.locator('#viscous-wave-lab').getAttribute('tabindex'),'-1');
 await p.goto(`${base}/${locale}/projects/spatial-asset-engine`,{waitUntil:'domcontentloaded'});const snav=p.locator('#case-journey');await snav.scrollIntoViewIfNeeded();await snav.locator('summary').click();await snav.screenshot({path:`${out}/spatial-journey-${width}-${locale}.png`});await snav.locator('a[href="#perspective-lab"]').click();await p.waitForFunction(()=>location.hash==='#perspective-lab'&&document.activeElement.id==='perspective-lab');assert.equal(await p.locator('#perspective-lab').getAttribute('data-perspective-active'),'85');await snav.locator('a[href="#scene-linear-relight"]').click();await p.waitForFunction(()=>location.hash==='#scene-linear-relight'&&document.activeElement.id==='scene-linear-relight');assert.equal(await p.locator('#scene-linear-relight').getAttribute('data-light-mix-state'),'idle');
 await p.goto(`${base}/${locale}/projects#experiment-index`,{waitUntil:'domcontentloaded'});const f=p.getByRole('region',{name:es?'Encontrá un experimento.':'Find an experiment.'});await f.getByLabel(es?'Proyecto':'Project',{exact:true}).selectOption('matter-engine');await f.locator('img').first().evaluate(x=>x.decode());await f.screenshot({path:`${out}/matter-index-${width}-${locale}.png`});
 assert.equal(errors.length,0,errors.join(';'));rows.push({width,locale,queries:checks.length,navLayout});await p.close();
}
await b.close();fs.writeFileSync(`${out}/results.json`,JSON.stringify(rows,null,2));console.log(rows)
})().catch(e=>{console.error(e);process.exit(1)});
