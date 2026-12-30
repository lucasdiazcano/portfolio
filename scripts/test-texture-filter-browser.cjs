/* eslint-disable @typescript-eslint/no-require-imports -- local browser validation */
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const base=process.env.TEXTURE_TEST_URL||'http://127.0.0.1:3210',out=process.env.TEXTURE_TEST_OUT||'/tmp/texture-filter-proof';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'],headless:true});const rows=[];
 for(const [width,locale] of [[1280,'en'],[390,'es'],[320,'en']]){
  const p=await browser.newPage({viewport:{width,height:1000},deviceScaleFactor:1,isMobile:width<500,hasTouch:width<500,reducedMotion:'reduce'});
  const es=locale==='es',errors=[],api=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().includes('/api/'))api.push(r.url())});
  await p.goto(base+'/'+locale+'/projects/spatial-asset-engine',{waitUntil:'domcontentloaded',timeout:45000});
  const section=p.locator('#texture-filtering');
  await p.locator('#case-journey summary').click();
  await p.locator('#case-journey a[href="#texture-filtering"]').click();await p.waitForFunction(()=>location.hash==='#texture-filtering');
  const top=await section.evaluate(e=>e.getBoundingClientRect().top);assert(top>=(width<=680?8:64),JSON.stringify({width,top}));
  const stage=section.locator('[data-texture-method]'),methods=section.getByRole('group',{name:es?'Filtro de textura':'Texture filter'}),views=section.getByRole('group',{name:es?'Perspectiva':'Perspective'});
  assert.equal(await stage.getAttribute('data-texture-method'),'mip');assert.equal(await methods.getByRole('button').count(),4);assert.equal(await views.getByRole('button').count(),3);
  const images=()=>stage.locator('img').evaluateAll(a=>a.every(i=>i.complete&&i.naturalWidth>0));
  await p.waitForFunction(()=>[...document.querySelectorAll('#texture-filtering img')].every(i=>i.complete&&i.naturalWidth>0));
  const nativeWidth=await stage.locator('img').first().evaluate(i=>i.naturalWidth);assert(nativeWidth>=512,nativeWidth);
  const before=await section.locator('[data-metric=mae]').innerText();
  await section.getByRole('button',{name:es?'Ampliar zona lejana':'Magnify far detail',exact:true}).click();await p.setViewportSize({width,height:1800});await section.evaluate(e=>e.scrollIntoView({block:'start'}));await section.screenshot({path:path.join(out,'mip-far-'+width+'.png')});await p.setViewportSize({width,height:1000});await section.getByRole('button',{name:es?'Ver todo':'Full view',exact:true}).click();
  await methods.getByRole('button',{name:es?'Anisotrópico':'Anisotropic',exact:true}).click();await stage.locator('xpath=.').waitFor({state:'visible'});await p.waitForFunction(()=>document.querySelector('#texture-filtering [data-texture-method]')?.dataset.textureMethod==='anisotropic');
  assert(await images());assert.notEqual(await section.locator('[data-metric=mae]').innerText(),before);
  const slider=section.getByRole('slider');await slider.focus();await p.keyboard.press('Home');assert.equal(await slider.inputValue(),'0');await p.keyboard.press('End');assert.equal(await slider.inputValue(),'100');const box=await slider.boundingBox();await slider.click({position:{x:Math.floor(box.width/2),y:Math.floor(box.height/2)}});assert(Math.abs(Number(await slider.inputValue())-50)<4);
  const zoom=section.getByRole('button',{name:es?'Ampliar zona lejana':'Magnify far detail',exact:true});await zoom.click();assert.equal(await stage.locator('[data-zoom]').getAttribute('data-zoom'),'far');
  await p.setViewportSize({width,height:1800});await section.evaluate(e=>e.scrollIntoView({block:'start'}));await section.screenshot({path:path.join(out,'far-'+width+'.png')});await p.setViewportSize({width,height:1000});
  await section.getByRole('button',{name:es?'Ver todo':'Full view',exact:true}).click();
  const beforeView=await stage.getAttribute('data-texture-view');await views.getByRole('button').nth(1).click();
  await p.waitForFunction(v=>document.querySelector('#texture-filtering [data-texture-view]')?.dataset.textureView!==v,beforeView);assert(await images());
  const secondView=await stage.getAttribute('data-texture-view');await views.getByRole('button').nth(2).click();await p.waitForFunction(v=>document.querySelector('#texture-filtering [data-texture-view]')?.dataset.textureView!==v,secondView);
  const view=await stage.getAttribute('data-texture-view');
  // Failed local image load preserves current stage; retry restores selected image.
  const blocked='**/observable/texture-filtering/'+view+'-nearest.webp';await p.route(blocked,r=>r.abort());
  await methods.getByRole('button',{name:es?'Vecino próximo':'Nearest',exact:true}).click();await section.getByRole('alert').waitFor();assert.equal(await stage.getAttribute('data-texture-method'),'anisotropic');await p.unroute(blocked);
  await section.getByRole('button',{name:es?'Reintentar':'Retry',exact:true}).click();await p.waitForFunction(()=>document.querySelector('#texture-filtering [data-texture-method]')?.dataset.textureMethod==='nearest');assert(await images());
  const layout=await section.evaluate(e=>({page:document.documentElement.scrollWidth-innerWidth,section:e.scrollWidth-e.clientWidth,targets:[...e.querySelectorAll('button,input')].map(x=>x.getBoundingClientRect().height),canvases:e.querySelectorAll('canvas').length}));assert(layout.page<=1&&layout.section<=1,JSON.stringify(layout));assert(layout.targets.every(t=>t>=44),JSON.stringify(layout));assert.equal(layout.canvases,0);assert.equal(errors.length,0,errors.join(';'));
  await p.setViewportSize({width,height:1800});await section.evaluate(e=>e.scrollIntoView({block:'start'}));await section.screenshot({path:path.join(out,'full-'+width+'.png')});
  rows.push({width,locale,nativeWidth,layout,errors,api});await p.close();
 }
 const p=await browser.newPage({javaScriptEnabled:false,reducedMotion:'reduce',viewport:{width:390,height:900}});await p.goto(base+'/es/projects/spatial-asset-engine#texture-filtering',{waitUntil:'domcontentloaded'});const section=p.locator('#texture-filtering');assert.equal(await section.locator('[data-texture-method]').getAttribute('data-texture-method'),'mip');assert.equal(await section.locator('img').count(),2);await p.close();await browser.close();
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2));console.log(rows)
})().catch(e=>{console.error(e);process.exit(1)});
