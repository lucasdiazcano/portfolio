/* eslint-disable @typescript-eslint/no-require-imports -- optional browser witness */
/** Optional actual production/browser witness. */
const {chromium}=require('playwright-core');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const path=require('node:path');
const base=process.env.FOCUS_TEST_URL||'http://127.0.0.1:3203';
const out=process.env.FOCUS_TEST_OUT||'/tmp/portfolio-focus-rack-proof';
const data=require('../src/features/observable/generated/focusRack.json');
fs.mkdirSync(out,{recursive:true});
const executablePath=process.env.CHROMIUM_PATH||'/tmp/chromium';
(async()=>{
 const rows=[];
 const browser=await chromium.launch({executablePath,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'],headless:true});
 for(const [width,locale] of [[1280,'en'],[390,'es'],[320,'en']]){
  const page=await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce',isMobile:width<500,hasTouch:width<500,deviceScaleFactor:1});
  const errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().includes('/observable/focus-rack/'))requests.push(r.url().split('/').at(-1));});
  const es=locale==='es';
  await page.goto(base+'/'+locale+'/projects/spatial-asset-engine',{waitUntil:'domcontentloaded',timeout:45000});const sec=page.locator('#focus-rack');await sec.scrollIntoViewIfNeeded();
  const wait=async(id)=>{await sec.locator('[data-focus-image="'+id+'"]').waitFor({timeout:15000});const image=sec.locator('img');return image.evaluate(async im=>{await im.decode();return {w:im.naturalWidth,h:im.naturalHeight,src:im.src};});};
  const original=await wait(data.samples[0].id);assert.deepEqual([original.w,original.h],[data.width,data.height]);
  assert(requests.every(x=>x===data.samples[0].id+'.webp'));
  const slider=sec.getByRole('slider'),compare=sec.getByRole('button',{name:es?'Comparar sin desenfoque':'Compare without blur',exact:true});
  // Exercise actual failure and retry before fetching this frame.
  const candidate=data.samples[1].id;
  await page.route('**/observable/focus-rack/'+candidate+'.webp',r=>r.abort());
  await sec.getByRole('button',{name:new RegExp(data.samples[1].label[locale])}).click();
  await sec.getByRole('alert').waitFor();assert.equal(await sec.locator('[data-focus-image]').getAttribute('data-focus-image'),data.samples[0].id);
  await page.unroute('**/observable/focus-rack/'+candidate+'.webp');
  await sec.getByRole('button',{name:es?'Reintentar':'Retry',exact:true}).click();await wait(candidate);
  await slider.focus();await page.keyboard.press('End');const finalId=data.samples.at(-1).id;await wait(finalId);
  await sec.screenshot({path:path.join(out,'far-'+width+'.png')});
  await page.keyboard.press('Home');await wait(data.samples[0].id);
  await sec.screenshot({path:path.join(out,'near-'+width+'.png')});
  await compare.click();await wait(data.reference.id);
  await sec.getByRole('button',{name:es?'Volver al enfoque seleccionado':'Return to selected focus',exact:true}).click();await wait(data.samples[0].id);
  await slider.focus();await page.keyboard.press('End');await page.keyboard.press('Home');await wait(data.samples[0].id);
  const layout=await sec.evaluate(el=>({page:document.documentElement.scrollWidth-innerWidth,component:el.scrollWidth-el.clientWidth,targets:[...el.querySelectorAll('button,input')].map(x=>x.getBoundingClientRect().height),canvas:el.querySelectorAll('canvas').length}));
  assert(layout.page<=1&&layout.component<=1,JSON.stringify(layout));assert(layout.targets.every(x=>x>=44));assert.equal(layout.canvas,0);assert.equal(errors.length,0,errors.join(';'));
  rows.push({width,locale,original,requests,layout,errors});await page.close();
 }
 const staticPage=await browser.newPage({javaScriptEnabled:false,viewport:{width:390,height:850}});
 await staticPage.goto(base+'/es/projects/spatial-asset-engine',{waitUntil:'domcontentloaded'});const staticSec=staticPage.locator('#focus-rack');await staticSec.waitFor({state:'attached'});
 assert(await staticSec.locator('noscript').count());assert.equal(await staticSec.locator('[data-focus-image]').getAttribute('data-focus-image'),data.samples[0].id);
 await staticPage.close();await browser.close();
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2));console.log(rows);
})().catch(e=>{console.error(e);process.exit(1)});
