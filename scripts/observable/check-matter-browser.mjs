/** Playwright smoke against the actual portfolio application. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL(process.env.OBS_BASE_URL || 'http://127.0.0.1:3170');
if (!['localhost','127.0.0.1'].includes(base.hostname) && process.env.OBS_ALLOW_REMOTE !== '1') throw Error('Explicit opt-in required for remote browser checks.');
const browser = await chromium.launch({ executablePath: process.env.OBS_BROWSER_BINARY,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const log = [];
const testDpr=Number(process.env.OBS_TEST_DPR||1);
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage(mobile ? {
      viewport: {width:390,height:844}, deviceScaleFactor: testDpr, isMobile: true, hasTouch: true
    } : {viewport:{width:1280,height:820}, deviceScaleFactor:testDpr});
    page.on('pageerror', e => log.push(e.message));
    page.on('console', msg => {
      if (msg.type() === 'error' && /WebGL|shader|GL_INVALID/i.test(msg.text())) log.push(msg.text());
    });
    const canvas = page.locator('[data-observable-canvas]');
    const button = page.locator('[data-prism-pause]');
    const orbit = page.locator('[data-observable="identity"][data-composition="hero"] [data-object-orbit]');
    await page.goto(new URL(mobile?'/en':'/es',base).href,{waitUntil:'domcontentloaded'});
    await button.waitFor({state:'visible',timeout:30000});
    await page.waitForFunction(() => document.querySelector('[data-observable-canvas]')?.dataset.matterStage === 'cloud', null, {timeout:30000});
    assert.equal(await page.locator('[data-prism-counter]').count(),0);
    assert.equal(await canvas.getAttribute('data-matter-header'),'cloud-liquid-sculpture');
    assert.equal(await canvas.getAttribute('data-matter-backdrop'),null);
    const initialGenome=await canvas.getAttribute('data-matter-genome');
    const initialSpecies=await canvas.getAttribute('data-matter-species');
    assert.match(initialGenome||'',/^c\d+-[0-9a-f]{8}$/);
    assert.equal(initialSpecies?.split(' · ').length,3);
    assert.equal(await button.innerText().then(t=>/\d/.test(t)),false);
    assert.match(await button.getAttribute('aria-label'),mobile?/Pause Prisma/:/Pausar la metamorfosis/);
    await button.click();
    assert.equal(await button.getAttribute('aria-pressed'),'true');
    const frozen=await canvas.getAttribute('data-matter-beat');
    const frozenGenome=await canvas.getAttribute('data-matter-genome');
    await page.waitForTimeout(3600);
    assert.equal(await canvas.getAttribute('data-matter-beat'),frozen);
    assert.equal(await canvas.getAttribute('data-matter-genome'),frozenGenome);
    assert.equal(await canvas.getAttribute('data-matter-header'),'cloud-liquid-sculpture');
    assert.equal(await canvas.getAttribute('data-matter-backdrop'),null);
    await orbit.focus();
    await orbit.press('ArrowRight');
    await page.waitForFunction(() => +(document.querySelector('[data-observable="identity"][data-composition="hero"]')?.dataset.objectYaw || 0) > .3);
    await orbit.press('Home');
    await page.waitForFunction(() => !document.querySelector('[data-observable="identity"][data-composition="hero"]')?.hasAttribute('data-object-yaw'));
    if (mobile) {
      const cdp = await page.context().newCDPSession(page);
      const box = await orbit.boundingBox();
      const x = Math.round(box.x + .33*box.width), y = Math.min(670,Math.round(box.y + .51*box.height));
      const scroll = await page.evaluate(() => scrollY);
      const touch = (type, points) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
      await touch('touchStart',[{x,y}]);
      for (let i=1;i<=7;i++) await touch('touchMove',[{x,y:y-i*15}]);
      await touch('touchEnd',[]);
      await page.waitForFunction(start => scrollY > start+30, scroll);
      await page.evaluate(()=>scrollTo(0,0));
    }
    await button.click();
    assert.equal(await button.getAttribute('aria-pressed'),'false');
    const rect = await button.boundingBox();
    const viewport = page.viewportSize();
    assert.ok(rect && rect.x >= 0 && rect.x+rect.width <= viewport.width);
    if (process.env.OBS_CAPTURE_DIR) {
      await page.evaluate(()=>scrollTo(0,0));
      await page.screenshot({path:`${process.env.OBS_CAPTURE_DIR}/prism-${mobile?'mobile':'desktop'}.png`});
    }
    if (process.env.OBS_VALIDATE_LIQUID==="1") {
      for(const phase of ['condensing','liquid','crystallizing','crystal','sublimating','cloud']){
        await page.waitForFunction(name=>document.querySelector('[data-observable-canvas]')?.dataset.matterStage===name,phase,{timeout:95000});
        if(process.env.OBS_CAPTURE_DIR)await page.screenshot({path:`${process.env.OBS_CAPTURE_DIR}/${phase}-${mobile?'mobile':'desktop'}.png`});
      }
      assert.equal(await canvas.getAttribute('data-matter-backdrop'),null);

      await page.waitForFunction(id=>document.querySelector('[data-observable-canvas]')?.dataset.matterGenome!==id,initialGenome,{timeout:95000});
      const nextSpecies=await canvas.getAttribute('data-matter-species');
      assert.notEqual(nextSpecies,initialSpecies);
      console.log('The actual portfolio entered all six states and advanced to another set of forms');
    }
    if (!mobile) {
      const recovery = await page.evaluate(() => {
        const c = document.querySelector('[data-observable-canvas]');
        const ext = c?.getContext('webgl2')?.getExtension('WEBGL_lose_context');
        if (!ext) return false;
        c.addEventListener('webglcontextlost', () => setTimeout(() => ext.restoreContext(), 350), {once:true});
        ext.loseContext();
        return true;
      });
      assert.ok(recovery,'WEBGL_lose_context is available in the desktop witness');
      await button.waitFor({state:'hidden',timeout:10000});
      await button.waitFor({state:'visible',timeout:20000});
      await orbit.focus();
      await orbit.press('ArrowRight');
      await page.waitForFunction(()=>+(document.querySelector('[data-observable="identity"][data-composition="hero"]')?.dataset.objectYaw||0)>.35);
      await page.waitForTimeout(470); // orbit easing settles before navigation
      const initial = +(await page.locator('[data-observable="identity"][data-composition="hero"]').getAttribute('data-object-yaw'));
      await page.locator('a[data-art-flight="identity"]').first().click();
      await page.waitForURL(new URL('/es/profile',base).href);
      await page.waitForFunction(()=>{
        const ds=document.querySelector('[data-observable-canvas]')?.dataset;
        return ds&&!ds.matterHeader&&!ds.matterGenome&&!ds.matterSpecies;
      });
      await page.waitForFunction(yaw=>{
        const next=Number(document.querySelector('[data-observable-view="profile"]')?.dataset.objectYaw);
        return Number.isFinite(next) && Math.abs(next-yaw)<.15;
      },initial,{timeout:15000});
      console.log('Identity route retains manual orientation; lost GL context restored');
    }
    console.log(mobile?'Mobile: autoplay, pause, resume, keyboard, vertical touch scroll':'Desktop: autoplay, pause, resume, keyboard');
    await page.close();
  }
  const quiet = await browser.newPage({reducedMotion:'reduce'});
  await quiet.goto(new URL('/en',base).href);
  assert.equal(await quiet.locator('[data-observable-canvas]').count(),0);
  assert.equal(await quiet.locator('[data-prism-pause]:visible').count(),0);
  assert.equal(await quiet.locator('[data-observable="identity"][data-composition="hero"] img:visible').count(),1);
  assert.deepEqual(log,[]);
  console.log('Reduced motion stays poster-only; no WebGL or uncaught page errors');
} finally { await browser.close(); }
