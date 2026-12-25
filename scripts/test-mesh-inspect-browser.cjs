/** Optional actual-browser regression for a locally served production build; no runtime dependency. */
/* eslint-disable @typescript-eslint/no-require-imports -- optional CJS browser test tools */
const {chromium}=require('playwright-core');const sp=require('@sparticuz/chromium');
const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
/* eslint-enable @typescript-eslint/no-require-imports */
const base=process.env.SPATIAL_TEST_URL||'http://127.0.0.1:3196';
const out=process.env.SPATIAL_TEST_OUT||path.resolve(__dirname,'../../portfolio-mesh-inspect-evidence');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const executablePath=await sp.executablePath();
 const rows=[];
 for(const [width,locale] of [[1280,'en'],[390,'es'],[320,'en']]){
  const b=await chromium.launch({executablePath,args:sp.args,headless:true});
  const page=await b.newPage({viewport:{width,height:900},reducedMotion:'reduce',isMobile:width<500,deviceScaleFactor:1,hasTouch:width<500});let errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/'+locale+'/projects/spatial-asset-engine',{waitUntil:'domcontentloaded',timeout:45000});
  const sec=page.locator('#mesh-budget');await sec.scrollIntoViewIfNeeded();const es=locale==='es';
  const btn=(en,sp)=>sec.getByRole('button',{name:es?sp:en,exact:true});
  // baseline retained
  await sec.locator('input[type=range]').first().focus();await page.keyboard.press('End');assert.equal(await sec.locator('output').innerText(),'100%');
  await page.keyboard.press('Home');assert.equal(await sec.locator('output').innerText(),'0%');
  await btn('Difference map','Mapa de diferencias').click();
  await sec.locator('[data-mesh-delta=ready]').waitFor({timeout:15000});
  await btn('≥48','≥48').click();assert.equal(await btn('≥48','≥48').getAttribute('aria-pressed'),'true');
  await btn('Synced inspector','Lupa sincronizada').click();
  await btn('Grip','Estrías').click();await sec.locator('[data-local-total="6400"]').waitFor({timeout:15000});
  const inspector=sec.locator('[data-mesh-inspector]');assert.equal(await inspector.getAttribute('data-crop-x'),'460');assert.equal(await inspector.getAttribute('data-crop-y'),'252');
  await sec.getByRole('button',{name:/Compact|Compacto/}).click();
  // Wait for new actual decoded candidate, not stale state.
  await page.waitForFunction(()=>document.querySelector('#mesh-budget [data-mesh-tier=compact][data-mesh-display=inspect] [data-local-total="6400"]'));
  const local=await sec.locator('[data-local-delta]').evaluate(el=>Number(el.dataset.localDelta));
  const independent=await sec.evaluate(async(el)=>{
   const r=el.querySelector('[data-mesh-inspector]').dataset,x=Number(r.cropX),y=Number(r.cropY),size=Number(r.cropSize);
   const imgs=[...el.querySelectorAll('[data-mesh-inspector] figure img')];const pix=[];
   for(const im of imgs){await im.decode();const cv=document.createElement('canvas');cv.width=560;cv.height=470;const ctx=cv.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0);pix.push(ctx.getImageData(x,y,size,size).data);}
   let n=0;for(let i=0;i<pix[0].length;i+=4)if(Math.max(...[0,1,2].map(k=>Math.abs(pix[0][i+k]-pix[1][i+k])))>=24)n++;
   return n;
  });assert.equal(local,independent);
  // both crops use the same exact scaled placement.
  const styles=await inspector.locator('figure img').evaluateAll(els=>els.map(e=>[e.style.width,e.style.height,e.style.left,e.style.top]));assert.deepEqual(styles[0],styles[1]);
  await inspector.screenshot({path:path.join(out,'inspect-'+width+'.png')});
  const sliders=inspector.locator('input[type=range]');await sliders.first().focus();await page.keyboard.press('Home');assert.equal(await inspector.getAttribute('data-crop-x'),'0');await page.keyboard.press('End');assert.equal(await inspector.getAttribute('data-crop-x'),'480');
  await sliders.last().focus();await page.keyboard.press('End');assert.equal(await inspector.getAttribute('data-crop-y'),'390');
  await btn('144 × 144 px','144 × 144 px').click();assert.equal(await inspector.getAttribute('data-crop-x'),'416');assert.equal(await inspector.getAttribute('data-crop-y'),'326');await sec.locator('[data-local-total="20736"]').waitFor({timeout:15000});
  await btn('Topology','Topología').click();await sec.locator('[data-local-total="20736"]').waitFor({timeout:15000});
  await btn('Split view','Deslizar').click();assert.equal(await sec.locator('output').innerText(),'0%');
  await btn('Difference map','Mapa de diferencias').click();assert.equal(await btn('≥48','≥48').getAttribute('aria-pressed'),'true');
  await sec.locator('[data-mesh-delta=ready]').waitFor({timeout:15000});
  const overflow=await sec.evaluate(el=>({page:document.documentElement.scrollWidth-innerWidth,component:el.scrollWidth-el.clientWidth}));assert.ok(overflow.page<=1&&overflow.component<=1,JSON.stringify(overflow));
  assert.equal(errors.length,0,errors.join(';'));
  rows.push({width,locale,local,independent,overflow,errors,tests:'wipe0/100, delta, presets, crop, exact local pixels, native sliders, sizes, topology, mode retention'});
  await b.close();
 }
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2));console.log(rows);
})().catch(e=>{console.error(e);process.exit(1)});
