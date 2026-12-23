/** Optional production-build Playwright regression. No new runtime dependencies.
 * PLAYWRIGHT_MODULE=/path/to/playwright OBS_BROWSER_BINARY=/path/to/chromium
 * OBS_SOFTWARE_WEBGL=1 OBS_BASE_URL=http://127.0.0.1:3000 node scripts/observable/check-spatial-flight.mjs
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base=new URL(process.env.OBS_BASE_URL||'http://127.0.0.1:3000');
if(!['127.0.0.1','localhost'].includes(base.hostname))throw new Error('Use a local production build.');
const args=process.env.OBS_SOFTWARE_WEBGL==='1'?['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[];
const b=await chromium.launch({executablePath:process.env.OBS_BROWSER_BINARY||undefined,args});
const path=(locale,route='')=>new URL('/'+locale+route,base).href;
const selector='[data-observable="spatial"]';
const ready=async page=>{
 const seat=page.locator(selector);await seat.scrollIntoViewIfNeeded();
 await page.waitForFunction(()=>document.querySelector('[data-observable="spatial"]')?.dataset.observableReady==='true',null,{timeout:60000});
 return seat;
};
const yaw=async seat=>Number(await seat.getAttribute('data-object-yaw'));
try{
 const page=await b.newPage({viewport:{width:1024,height:768}}),errors=[],requests=[];
 page.on('pageerror',err=>errors.push(String(err)));page.on('response',r=>{if(new URL(r.url()).pathname==='/observable/spatial.glb')requests.push(r.status());});
 await page.goto(path('es','/projects'),{waitUntil:'domcontentloaded'});let seat=await ready(page);
 await page.evaluate(()=>{
  window.spatialCanvas=document.querySelector('[data-observable-canvas]');
  window.spatialFlight=[];
  new MutationObserver(()=>{const canvas=window.spatialCanvas;if(canvas?.dataset.spatialHandoff)window.spatialFlight.push(canvas.dataset.spatialHandoff);}).observe(window.spatialCanvas,{attributes:true,attributeFilter:['data-spatial-handoff']});
 });
 await seat.locator('[data-object-orbit]').focus();await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');
 await page.waitForFunction(()=>Number(document.querySelector('[data-observable="spatial"]').dataset.objectYaw)>.76);
 const link=page.locator('#spatial-asset-engine a[data-art-flight="spatial"]');
 await link.hover();await page.waitForTimeout(500);const before=await yaw(seat);
 await link.click();await page.waitForURL(path('es','/projects/spatial-asset-engine'));
 seat=await ready(page);
 await page.waitForFunction(y=>Math.abs(Number(document.querySelector('[data-observable="spatial"]').dataset.objectYaw)-y)<.10,before,{timeout:20000});
 assert.equal(await page.evaluate(()=>document.querySelector('[data-observable-canvas]')===window.spatialCanvas),true);
 assert.equal(await page.locator('[data-observable-canvas]').count(),1);
 assert.deepEqual(requests,[200]);
 const buttons=page.locator('#spatial-scanner button[aria-pressed]');
 for(let i=0;i<4;i++){
  await buttons.nth(i).click();await page.waitForFunction(k=>document.querySelector('[data-observable="spatial"]').dataset.spatialScanMode===String(k),i,{timeout:30000});
 }
 const flight=await page.evaluate(()=>window.spatialFlight);
 // A slow renderer may skip the cosmetic flight rather than delaying native navigation.
 assert.ok(flight.includes('pending'),'the real link captured the source seat');
 assert.ok(flight.includes('animating')||flight.includes('late'),'flight completed or degraded safely');
 await seat.locator('[data-object-orbit]').focus();await page.keyboard.press('ArrowRight');
 await page.waitForFunction(y=>Number(document.querySelector('[data-observable="spatial"]').dataset.objectYaw)>y+.30,before,{timeout:30000});
 await page.waitForTimeout(500);const changed=await yaw(seat);
 await page.evaluate(()=>history.back());await page.waitForURL(path('es','/projects'),{timeout:30000});
 seat=await ready(page);
 await page.waitForFunction(y=>Math.abs(Number(document.querySelector('[data-observable="spatial"]').dataset.objectYaw)-y)<.12,changed,{timeout:30000});
 assert.deepEqual(requests,[200]);assert.deepEqual(errors,[]);
 assert.equal(await page.evaluate(()=>document.querySelector('[data-observable-canvas]')===window.spatialCanvas),true);
 await page.close();
 for(const [width,height] of [[1440,900],[390,844],[320,740]])for(const locale of ['es','en']){
  const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'});
  for(const route of ['', '/projects', '/projects/spatial-asset-engine']){
   await p.goto(path(locale,route),{waitUntil:'domcontentloaded'});
   assert.equal(await p.locator(selector).count(),1);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
   assert.equal(await p.locator('[data-observable-canvas]').count(),0);
   await p.locator(selector).scrollIntoViewIfNeeded();
   await p.locator(selector+' img').evaluate(img=>img.decode());
   if(route.endsWith('spatial-asset-engine')){
    const controls=p.locator('#spatial-scanner button[aria-pressed]');
    for(let i=0;i<4;i++){await controls.nth(i).focus();await p.keyboard.press('Enter');await p.waitForFunction(k=>document.querySelector('#spatial-scanner').dataset.stage===String(k),i);}
   }
  }
  await p.close();
 }
 console.log('Shared renderer, pose, one GLB load, history and 18 static route/viewport combinations passed.');
}finally{await b.close()}
