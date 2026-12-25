/* eslint-disable @typescript-eslint/no-require-imports -- actual browser witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.RELIEF_TEST_URL||'http://127.0.0.1:3210',out=process.env.RELIEF_TEST_OUT||'/tmp/relief-proof';fs.mkdirSync(out,{recursive:true});
const data=require('../src/features/observable/generated/surfaceRelief.json');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'],headless:true}),rows=[];
 for(const [width,locale] of [[1280,'en'],[390,'es'],[320,'en']]){
  const page=await browser.newPage({viewport:{width,height:1000},hasTouch:width<500,isMobile:width<500,reducedMotion:'reduce',deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/'+locale+'/projects/spatial-asset-engine#surface-relief',{waitUntil:'domcontentloaded',timeout:45000});
  const section=page.locator('#surface-relief'),stage=section.locator('[data-relief-view]'),groups=section.getByRole('group').first(),slider=section.getByRole('slider');await section.waitFor({state:'visible'});await section.scrollIntoViewIfNeeded();
  const urls=await section.locator('img').evaluateAll(imgs=>imgs.map(i=>i.currentSrc||i.src));assert.equal(urls.length,2);
  const waitImages=()=>page.waitForFunction(()=>[...document.querySelectorAll('#surface-relief img')].every(i=>i.complete&&i.naturalWidth>0));
  await waitImages();assert.equal(await stage.getAttribute('data-relief-view'),data.views[0].id);
  await section.screenshot({path:path.join(out,'default-'+width+'.png')});
  // Fail the first unseen view, preserving the previously rendered pair, then retry.
  if(data.views.length>1){const target=data.views[1];await page.route('**/observable/surface-relief/'+target.bump,route=>route.abort());await groups.getByRole('button').nth(1).click();const alert=section.getByRole('alert');await alert.waitFor({state:'visible'});assert.equal(await stage.getAttribute('data-relief-view'),data.views[0].id);await page.unroute('**/observable/surface-relief/'+target.bump);await alert.getByRole('button').click();await page.waitForFunction(id=>document.querySelector('#surface-relief [data-relief-view]')?.getAttribute('data-relief-view')===id,target.id);await waitImages()}
  for(let i=0;i<data.views.length;i++){
   await groups.getByRole('button').nth(i).click();await page.waitForFunction(id=>document.querySelector('#surface-relief [data-relief-view]')?.getAttribute('data-relief-view')===id,data.views[i].id);await waitImages();
   const actual=await section.locator('img').evaluateAll(imgs=>imgs.map(i=>i.getAttribute('src')));
   assert(actual.some(s=>s.endsWith(data.views[i].bump)));assert(actual.some(s=>s.endsWith(data.views[i].displaced)));
  }
  if(data.views.every(v=>v.hybrid)){const method=section.getByRole('group').nth(1);await method.getByRole('button').nth(1).click();await page.waitForFunction(()=>document.querySelector('#surface-relief [data-relief-method]')?.getAttribute('data-relief-method')==='hybrid');await waitImages();assert((await section.locator('img').evaluateAll(xs=>xs.map(x=>x.getAttribute('src')))).some(s=>s.endsWith(data.views.at(-1).hybrid)));await method.getByRole('button').nth(0).click();await page.waitForFunction(()=>document.querySelector('#surface-relief [data-relief-method]')?.getAttribute('data-relief-method')==='displaced');await waitImages()}
  await slider.focus();await page.keyboard.press('Home');assert.equal(await slider.inputValue(),'0');await page.keyboard.press('End');assert.equal(await slider.inputValue(),'100');await page.keyboard.press('ArrowLeft');assert.equal(await slider.inputValue(),'99');
  await slider.fill('50');const clip=await section.locator('[data-crop]').evaluate(el=>getComputedStyle(el).getPropertyValue('--wipe').trim());assert.equal(clip,'50%');
  const zoom=section.getByRole('button',{name:locale==='es'?'Ampliar relieve':'Inspect relief'});await zoom.click();assert.equal(await section.locator('[data-crop]').getAttribute('data-crop'),'macro');await section.screenshot({path:path.join(out,'macro-'+width+'.png')});
  const layout=await section.evaluate(e=>({overflow:e.scrollWidth-e.clientWidth,page:document.documentElement.scrollWidth-innerWidth,targets:[...e.querySelectorAll('button,input')].map(x=>x.getBoundingClientRect().height),canvas:e.querySelectorAll('canvas').length}));
  assert(layout.overflow<=1&&layout.page<=1,JSON.stringify(layout));assert(layout.targets.every(x=>x>=44),JSON.stringify(layout));assert.equal(layout.canvas,0);assert.equal(errors.length,0,errors.join(';'));rows.push({width,locale,layout,errors});await page.close();
 }
 const nojs=await browser.newPage({javaScriptEnabled:false,viewport:{width:390,height:900}});await nojs.goto(base+'/es/projects/spatial-asset-engine#surface-relief',{waitUntil:'domcontentloaded'});await nojs.evaluate(()=>document.getElementById('surface-relief').scrollIntoView({block:'start',behavior:'instant'}));
 assert.equal(await nojs.locator('#surface-relief img').count(),2);await nojs.waitForFunction(()=>[...document.querySelectorAll('#surface-relief img')].every(i=>i.complete&&i.naturalWidth>0));await nojs.screenshot({path:path.join(out,'no-js.png')});await nojs.close();
 await browser.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2));console.log(rows);
})().catch(e=>{console.error(e);process.exit(1)});
