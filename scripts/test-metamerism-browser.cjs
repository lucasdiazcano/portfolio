/* eslint-disable @typescript-eslint/no-require-imports -- real production-browser witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.METAMER_TEST_URL||'http://127.0.0.1:3217';const out=process.env.METAMER_TEST_OUT||'/tmp/metamer-proof';fs.mkdirSync(out,{recursive:true});
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'],headless:true});
const checks=[];
for(const [width,locale] of [[1280,'en'],[768,'es'],[390,'es'],[320,'en']]){
const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce',deviceScaleFactor:1,isMobile:width<500,hasTouch:width<500});const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.goto(base+'/'+locale+'/projects/matter-engine#metamerism-lab',{waitUntil:'domcontentloaded',timeout:45000});
const lab=page.locator('#metamerism-lab');const d=lab.locator('[data-metamer-delta]'),first=lab.getByRole('button',{name:/D65/}),second=lab.getByRole('button',{name:/A ·/});
await lab.scrollIntoViewIfNeeded();await lab.locator('img').first().evaluate(el=>el.decode());
assert.equal(await lab.getAttribute('data-metamer-illuminant'),'D65');assert(+await d.getAttribute('data-metamer-delta')<1e-7);
const curves=await lab.locator('polyline').evaluateAll(els=>els.map(e=>e.getAttribute('points')));
const swatches=()=>lab.locator('[style*="background-color"]').evaluateAll(xs=>xs.map(x=>x.style.backgroundColor));
const before=await swatches();assert.deepEqual(before.slice(0,2),[before[0],before[0]]);
await lab.screenshot({path:path.join(out,'D65-'+width+'.png')});
await first.focus();await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.textContent.includes('A ·')),true);await page.keyboard.press('Enter');
await lab.locator('img[src$="tungsten.webp"]').evaluate(el=>el.decode());
assert.equal(await second.getAttribute('aria-pressed'),'true');assert(Math.abs(+await d.getAttribute('data-metamer-delta')-37.597412)<1e-5);
assert.deepEqual(await lab.locator('polyline').evaluateAll(els=>els.map(e=>e.getAttribute('points'))),curves);
const after=await swatches();assert.notEqual(after[0],after[1]);await lab.screenshot({path:path.join(out,'A-'+width+'.png')});
await first.click();await lab.locator('img[src$="daylight.webp"]').evaluate(el=>el.decode());assert.deepEqual((await swatches()).slice(0,2),before.slice(0,2));
const layout=await lab.evaluate(e=>({page:document.documentElement.scrollWidth-innerWidth,component:e.scrollWidth-e.clientWidth,targets:[...e.querySelectorAll('button')].map(x=>x.getBoundingClientRect().height),canvases:e.querySelectorAll('canvas').length}));
assert(layout.page<=1&&layout.component<=1,JSON.stringify(layout));assert(layout.targets.every(x=>x>=44));assert.equal(layout.canvases,0);assert.equal(errs.length,0,errs.join(';'));
checks.push({width,locale,layout,errs,before:before.slice(0,2),after:after.slice(0,2)});await page.close();
}
const fail=await browser.newPage({viewport:{width:390,height:900},reducedMotion:'reduce'});await fail.route('**/observable/metamerism/tungsten.webp',r=>r.abort());
await fail.goto(base+'/es/projects/matter-engine#metamerism-lab',{waitUntil:'domcontentloaded'});const lab=fail.locator('#metamerism-lab');await lab.getByRole('button',{name:/A ·/}).click();await lab.getByText('El render no está disponible.',{exact:false}).waitFor();assert(+await lab.locator('[data-metamer-delta]').getAttribute('data-metamer-delta')>37);await fail.close();
const nojs=await browser.newPage({javaScriptEnabled:false,viewport:{width:390,height:900},reducedMotion:'reduce'});await nojs.goto(base+'/es/projects/matter-engine',{waitUntil:'domcontentloaded'});const n=nojs.locator('#metamerism-lab');assert.equal(await n.locator('img').count(),2);assert.equal(await n.getByRole('button').count(),0);assert.equal(await nojs.locator('a[href="#metamerism-lab"]').count(),1);await nojs.close();
await browser.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(checks,null,2));console.log('PASS layouts, keyboard, switch, chart invariant, image failure, no-JS controls and anchors',checks);
})().catch(e=>{console.error(e);process.exit(1)});
