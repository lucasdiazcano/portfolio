/** Run against a production build. Optional dependency: Playwright in the test environment. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL(process.env.OBS_BASE_URL || 'http://127.0.0.1:3000');
if (!['127.0.0.1','localhost'].includes(base.hostname) && process.env.OBS_ALLOW_REMOTE !== '1') {
  throw new Error('Use a local production build, or deliberately set OBS_ALLOW_REMOTE=1 for your preview.');
}
const opts = process.env.OBS_SOFTWARE_WEBGL === '1' ? [
  '--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader',
] : [];
const b = await chromium.launch({ executablePath: process.env.OBS_BROWSER_BINARY || undefined, args: opts });
function pageUrl(locale, route = '') { return new URL(`/${locale}${route}`,base).href; }
const routes = ['', '/projects', '/projects/documentary-engine', '/projects/wiel', '/projects/matter-engine', '/projects/spatial-asset-engine', '/profile', '/blog', '/blog/invalid'];
const viewports = [[2560,1080],[1920,1080],[1440,900],[1280,720],[1024,768],[768,1024],[844,390],[390,844],[360,800],[320,740]];
try {
  for (const [width,height] of viewports) {
    const ctx = await b.newContext({ viewport: { width,height }, reducedMotion: 'reduce' });
    for (const locale of ['es','en']) {
      const page = await ctx.newPage();
      for (const route of routes) {
        const response = await page.goto(pageUrl(locale,route),{waitUntil:'domcontentloaded'});
        assert.equal(response?.status(),200);
        await page.locator('main').waitFor();
        const doc = await page.evaluate(()=>document.documentElement.scrollWidth);
        assert.equal(doc,width,`${locale}${route} ${width}x${height}`);
        assert.equal(await page.locator('[data-observable-canvas]').count(),0);
      }
      await page.close();
    }
    await ctx.close();
  }
  for (const [locale,id,route,width] of [
    ['es','documentary','/projects/documentary-engine',1440],
    ['en','wiel','/projects/wiel',390],
  ]) {
    const page = await b.newPage({viewport:{width,height:900},hasTouch:width<700});
    const from = pageUrl(locale,'/projects');
    const destination = pageUrl(locale,route);
    const requests = [];
    page.on('request',r=>requests.push(new URL(r.url()).pathname));
    await page.goto(from);
    const image = page.locator(`[data-observable="${id}"]`).first();
    await image.scrollIntoViewIfNeeded();
    await page.waitForFunction(id=>document.querySelector(`[data-observable="${id}"][data-observable-ready="true"]`),id);
    await page.evaluate(()=>{
      window.startCanvas=document.querySelector('[data-observable-canvas]');
      window.motionSeen=false;
      new MutationObserver((records)=>{
        if(records.some(r=>r.target instanceof HTMLElement&&r.target.dataset.routeFlight)) window.motionSeen=true;
      }).observe(window.startCanvas,{attributes:true,attributeFilter:['data-route-flight','data-flight-progress']});
    });
    const link=page.locator(`a[data-art-flight="${id}"]`).first();
    if(width<700) await link.tap(); else { await link.focus(); await page.keyboard.press('Enter'); }
    await page.waitForURL(destination);
    await page.waitForFunction(()=>window.motionSeen,true,{timeout:6000});
    assert.ok(await page.evaluate(()=>document.querySelector('[data-observable-canvas]')===window.startCanvas));
    assert.equal(requests.filter(path=>path===`/observable/${id}.glb`).length,1);
    await page.goBack();await page.waitForURL(from);
    await page.goForward();await page.waitForURL(destination);
    const toggle=page.getByRole('button',{name:/vista estática|static view/i});
    await toggle.click();
    await page.locator('[data-observable-canvas]').waitFor({state:'detached'});
    await page.reload();
    await page.getByRole('button',{name:/vista estática|static view/i,pressed:true}).waitFor();
    assert.equal(await page.locator('[data-observable-canvas]').count(),0);
    await page.close();
  }
  console.log('180 responsive route checks; keyboard/touch handoff, cached GLB, history and persistent static mode passed.');
} finally { await b.close(); }
