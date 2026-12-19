/** Run on the production build with Playwright. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL(process.env.OBS_BASE_URL||'http://127.0.0.1:3170');
if (!['localhost','127.0.0.1'].includes(base.hostname) && process.env.OBS_ALLOW_REMOTE!=='1') throw Error('Set OBS_ALLOW_REMOTE=1 for the deployed portfolio.');
const browser=await chromium.launch({executablePath:process.env.OBS_BROWSER_BINARY,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const ids=['identity','documentary','wiel','bbva','johnson','hipotecario','city','pipboy','archive'];
const site=(path)=>new URL(path,base).href;
async function get(page,id) {
  const exhibit=page.locator(`[data-observable="${id}"]`).first();
  await exhibit.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  const button=exhibit.locator('button[data-object-orbit]');
  await button.waitFor({state:'visible'});
  return {exhibit,button,box:await button.boundingBox()};
}
async function drag(page, box, x=65, y=28) {
  const {x:left,y:top,width,height}=box;
  await page.mouse.move(left+width*.43,top+height*.44);
  await page.mouse.down();
  await page.mouse.move(left+width*.43+x,top+height*.44+y,{steps:5});
  await page.mouse.up();
}
try{
  const page=await browser.newPage({viewport:{width:1280,height:820}});
  await page.goto(site('/es'),{waitUntil:'domcontentloaded'});
  for(const id of ids){
    const {exhibit,button,box}=await get(page,id);
    assert.match(await button.getAttribute('aria-label'),/Girar modelo 3D/);
    await drag(page,box);
    await page.waitForFunction(id=>+document.querySelector(`[data-observable="${id}"]`).dataset.objectYaw>.35,id);
    assert.ok(+(await exhibit.getAttribute('data-object-pitch'))>.05,id);
    await button.focus();
    await button.press('Home');
    await page.waitForFunction(id=>!document.querySelector(`[data-observable="${id}"]`).hasAttribute('data-object-yaw'),id);
    await button.press('ArrowLeft');
    await page.waitForFunction(id=>+document.querySelector(`[data-observable="${id}"]`).dataset.objectYaw<-.35,id);
    console.log('rotates and resets',id);
  }
  const {exhibit,button}=await get(page,'documentary');
  await button.press('Home');
  await button.press('ArrowRight');
  await page.waitForFunction(()=>+document.querySelector('[data-observable="documentary"]').dataset.objectYaw>.35);
  const angle=await exhibit.getAttribute('data-object-yaw');
  await page.locator('a[data-art-flight="documentary"]').first().click();
  await page.waitForURL(site('/es/projects/documentary-engine'));
  await page.waitForFunction(angle=>document.querySelector('[data-observable-view="case"]')?.dataset.objectYaw===angle,angle);
  await page.close();

  const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await mobile.goto(site('/en'),{waitUntil:'domcontentloaded'});
  const {exhibit:mobileExhibit,box}=await get(mobile,'johnson');
  const cdp=await mobile.context().newCDPSession(mobile);
  const x=Math.round(box.x+box.width*.35), y=Math.round(box.y+box.height*.45);
  const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  await touch('touchStart',[{x,y}]);
  for(let i=1;i<=7;i++) await touch('touchMove',[{x:x+i*11,y}]);
  await touch('touchEnd',[]);
  await mobile.waitForFunction(()=>+document.querySelector('[data-observable="johnson"]').dataset.objectYaw>.35);
  const yaw=await mobileExhibit.getAttribute('data-object-yaw');
  const position=await mobile.evaluate(()=>scrollY);
  await touch('touchStart',[{x,y}]);
  for(let i=1;i<=7;i++) await touch('touchMove',[{x,y:y-i*14}]);
  await touch('touchEnd',[]);
  await mobile.waitForFunction(old=>scrollY>old+30,position);
  assert.equal(await mobileExhibit.getAttribute('data-object-yaw'),yaw);
  console.log('native touch: X rotates, Y scrolls');
  await mobile.close();

  const quiet=await browser.newPage({reducedMotion:'reduce'});
  await quiet.goto(site('/en'));
  assert.equal(await quiet.locator('[data-observable-canvas]').count(),0);
  assert.equal(await quiet.locator('[data-object-orbit]:visible').count(),0);
  await quiet.close();
  console.log('reduced-motion still preserves poster-only mode');
}finally{await browser.close();}
