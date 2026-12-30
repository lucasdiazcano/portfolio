/* eslint-disable @typescript-eslint/no-require-imports -- actual local Chromium witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.FOOTPRINT_TEST_URL||'http://127.0.0.1:3327',out=process.env.FOOTPRINT_TEST_OUT||'/tmp/texture-footprint-browser';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});const rows=[],route=locale=>base+'/'+locale+'/projects/spatial-asset-engine';
 for(const [width,locale] of [[1280,'en'],[1280,'es'],[390,'es'],[320,'en']]){
  const p=await b.newPage({viewport:{width,height:950},reducedMotion:'reduce',deviceScaleFactor:1}),errors=[],assets=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().includes('/observable/texture-filtering/'))assets.push(r.url())});await p.addInitScript(()=>localStorage.setItem('observable.graphics','static'));
  await p.goto(route(locale)+'#texture-filtering',{waitUntil:'domcontentloaded'});const section=p.locator('#texture-filtering'),stage=section.locator('[data-texture-method]'),mic=section.locator('#texture-footprint-microscope'),es=locale==='es';
  const method=section.getByRole('group',{name:es?'Filtro de textura':'Texture filter'}),views=section.getByRole('group',{name:es?'Perspectiva':'Perspective'});
  const x=mic.locator('[data-footprint-coordinate=x]'),y=mic.locator('[data-footprint-coordinate=y]'),crop=mic.locator('[data-footprint-crop]');
  await p.waitForFunction(()=>[...document.querySelectorAll('#texture-filtering img')].length===2&&[...document.querySelectorAll('#texture-filtering img')].every(i=>i.complete&&i.naturalWidth===640));
  const num=async attr=>Number(await mic.locator('['+attr+']').getAttribute(attr)),close=(a,c,t=1e-7)=>assert(Math.abs(a-c)<t,`${a} vs ${c}`);
  const capture=async name=>{const box=await mic.boundingBox();await p.setViewportSize({width,height:Math.ceil(Math.max(1000,box.height+180))});await mic.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await mic.screenshot({path:`${out}/${name}-${width}-${locale}.png`});await p.setViewportSize({width,height:950})};
  const settled=async(view,method)=>{await p.waitForFunction(([v,m])=>{const e=document.querySelector('#texture-footprint-microscope');return e?.dataset.footprintView===String(v)&&e?.dataset.footprintMethod===m},[view,method]);await p.waitForFunction(()=>[...document.querySelectorAll('#texture-filtering img')].every(i=>i.complete&&i.naturalWidth===640));await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))};
  assert.equal(await crop.count(),2);assert.equal(await crop.first().getAttribute('data-footprint-crop'),'308,8,25');assert.equal(await crop.nth(1).getAttribute('data-footprint-crop'),'308,8,25');
  assert.match(await crop.first().getAttribute('data-footprint-source'),/pitch17-mip\.webp$/);assert.match(await crop.nth(1).getAttribute('data-footprint-source'),/pitch17-reference\.webp$/);
  close(await num('data-footprint-major'),83.21767541224642);close(await num('data-footprint-minor'),7.840878590346377);close(await num('data-footprint-area'),652.5444747222532);close(await num('data-footprint-lod'),6.378818083846047);assert.equal(await num('data-footprint-count'),1);
  await capture('mip-far');
  if(width===1280&&locale==='en'){await crop.first().screenshot({path:out+'/crop-mip-native.png'});await crop.nth(1).screenshot({path:out+'/crop-reference-native.png'})}
  await method.getByRole('button',{name:es?'Anisotrópico':'Anisotropic',exact:true}).click();await settled(17,'anisotropic');assert.equal(await num('data-footprint-count'),11);close(await num('data-footprint-lod'),2.971015321039159);assert.equal(await mic.locator('[data-filter-probe]').count(),11);assert.match(await crop.first().getAttribute('data-footprint-source'),/pitch17-anisotropic\.webp$/);
  await capture('aniso-far');if(width===1280&&locale==='en')await crop.first().screenshot({path:out+'/crop-aniso-native.png'});
  await mic.getByRole('button',{name:es?'256 puntos de referencia':'256 reference points'}).click();assert.equal(await mic.locator('[data-reference-probe]').count(),256);await capture('reference-grid');
  await mic.getByRole('button',{name:es?'256 puntos de referencia':'256 reference points'}).click();assert.equal(await mic.locator('[data-reference-probe]').count(),0);
  await mic.getByRole('button',{name:es?'Cerca':'Near',exact:true}).click();assert.equal(await y.inputValue(),'350');
  await method.getByRole('button',{name:es?'Bilineal':'Bilinear',exact:true}).click();await settled(17,'bilinear');assert.equal(await mic.locator('[data-texel-center]').count(),4);assert.equal(await num('data-footprint-count'),1);
  await x.fill('639');await y.fill('399');assert.equal(await crop.first().getAttribute('data-footprint-crop'),'615,375,25');await x.focus();await p.keyboard.press('ArrowDown');assert.equal(await x.inputValue(),'638');
  await views.getByRole('button').nth(2).click();await settled(55,'bilinear');await x.fill('639');close(await num('data-footprint-major'),.88983978,1e-7);close(await num('data-footprint-minor'),.71259686,1e-7);close(await num('data-footprint-area'),.63409719,1e-7);
  await capture('steep-edge');
  // Full and far-view pointer mapping preserve selected native pixel.
  const frame=stage.locator('[data-zoom]');await frame.scrollIntoViewIfNeeded();let box=await frame.boundingBox();await frame.click({position:{x:Math.round(box.width*.5),y:Math.round(box.height*.5)}});
  assert(Math.abs(Number(await x.inputValue())-320)<=3);assert(Math.abs(Number(await y.inputValue())-200)<=3);
  await section.getByRole('button',{name:es?'Ampliar zona lejana':'Magnify far detail',exact:true}).click();await frame.scrollIntoViewIfNeeded();box=await frame.boundingBox();await frame.click({position:{x:Math.round(box.width*.5),y:Math.round(box.height*.5)}});
  assert(Math.abs(Number(await x.inputValue())-320)<=3);assert(Math.abs(Number(await y.inputValue())-134)<=3);
  await mic.getByRole('button',{name:es?'Lejos':'Far',exact:true}).click();assert.equal(await stage.locator('[data-footprint-marker]').count(),0);
  await section.getByRole('button',{name:es?'Ver todo':'Full view',exact:true}).click();assert.equal(await stage.locator('[data-footprint-marker]').count(),1);
  // Active reference, crop and geometry remain synchronized after failed lookup.
  await p.route('**/observable/texture-filtering/pitch55-nearest.webp',r=>r.abort());
  await method.getByRole('button',{name:es?'Vecino próximo':'Nearest',exact:true}).click();await section.getByRole('alert').waitFor();assert.equal(await mic.getAttribute('data-footprint-method'),'bilinear');assert.match(await crop.first().getAttribute('data-footprint-source'),/pitch55-bilinear\.webp$/);
  await p.unroute('**/observable/texture-filtering/pitch55-nearest.webp');await section.getByRole('button',{name:es?'Reintentar':'Retry'}).click();await settled(55,'nearest');assert.equal(await mic.locator('[data-texel-center]').count(),1);
  const layout=await section.evaluate(e=>({page:document.documentElement.scrollWidth-innerWidth,overflow:e.scrollWidth-e.clientWidth,targets:[...e.querySelectorAll('button,input')].map(a=>[a.getBoundingClientRect().width,a.getBoundingClientRect().height]),canvases:e.querySelectorAll('canvas').length,imgs:e.querySelectorAll('img').length}));assert(layout.page<=1&&layout.overflow<=1&&layout.targets.every(a=>a[0]>=44&&a[1]>=44),JSON.stringify(layout));assert.equal(layout.canvases,0);assert.equal(layout.imgs,2);assert.deepEqual(errors,[]);
  rows.push({width,locale,layout,uniqueExistingAssets:[...new Set(assets)]});await p.close();
 }
 const n=await b.newPage({viewport:{width:320,height:900},javaScriptEnabled:false});await n.goto(route('es')+'#texture-filtering',{waitUntil:'domcontentloaded'});
 const fallback=n.locator('#texture-footprint-microscope');assert.equal(await n.locator('#texture-filtering img').count(),2);assert.equal(await fallback.locator('svg[data-footprint-crop]').count(),2);assert(!await fallback.locator('[data-footprint-controls]').isVisible());assert.equal(await fallback.locator('[data-footprint-quad]').count(),1);await n.close();
 fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));console.log('PASS',rows.length,'native browser cases + noJS static crop');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
