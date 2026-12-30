/* eslint-disable @typescript-eslint/no-require-imports -- local native browser witness */
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base=process.env.LANGUAGE_TEST_URL||'http://127.0.0.1:3314';
const out=process.env.LANGUAGE_TEST_OUT||'/tmp/fragment-language-proof';
fs.mkdirSync(out,{recursive:true});
const routes=[['projects','experiment-index','portfolio-main'],['projects/matter-engine','thermal-schlieren-lab','snell-window-lab'],['projects/spatial-asset-engine','perspective-lab','two-point-diffraction'],['projects/documentary-engine','continuity-lab','film-scale-lab'],['projects/wiel','queue-lab','depth-counterfactual']];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'],headless:true});
 const results=[];
 for(const [route,anchor,alternateAnchor] of routes)for(const [locale,width] of [['es',390],['en',1280]]){
  const other=locale==='es'?'en':'es';const src=`${base}/${locale}/${route}`,dest=`${base}/${other}/${route}`;
  const p=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{if(location.protocol==='http:'||location.protocol==='https:')localStorage.setItem('observable.graphics','static')});
  await p.goto(src+'#'+anchor,{waitUntil:'domcontentloaded'});
  let link=p.locator('[data-fragment-language-link]');assert.equal(await link.count(),1);
  await p.waitForFunction(expected=>document.querySelector('[data-fragment-language-link]').getAttribute('href')===expected,`/${other}/${route}#${anchor}`);
  assert.equal(await link.getAttribute('hreflang'),other);assert.equal(await link.getAttribute('lang'),other);
  await link.focus();await p.keyboard.press('Enter');await p.waitForURL(dest+'#'+anchor);
  assert.equal(await p.locator('#'+anchor).count(),1);assert.equal(await p.locator('html').getAttribute('lang'),other);
  const target=await p.locator('#'+anchor).boundingBox();assert(target&&target.y<900&&target.y+target.height>0,JSON.stringify(target));
  await p.waitForFunction(id=>document.activeElement.id===id,anchor,{timeout:10000});
  const unobscured=await p.evaluate(id=>{const e=document.getElementById(id),r=e.getBoundingClientRect();const hit=document.elementFromPoint(Math.min(innerWidth-1,r.left+Math.min(30,r.width/2)),Math.max(1,Math.min(innerHeight-1,r.top+6)));return !!hit&&(hit===e||e.contains(hit));},anchor);
  assert(unobscured,`Focused target covered: ${route} ${locale}`);
  // Native fragment back/forward keeps both locale and target.
  await Promise.all([p.waitForURL(src+'#'+anchor),p.goBack({waitUntil:'domcontentloaded'})]);assert.equal(p.url(),src+'#'+anchor);
  await Promise.all([p.waitForURL(dest+'#'+anchor),p.goForward({waitUntil:'domcontentloaded'})]);assert.equal(p.url(),dest+'#'+anchor);
  // Wait for the newly restored document's client subscription before
  // testing events that cannot be known in its server snapshot.
  await p.waitForFunction(expected=>document.querySelector('[data-fragment-language-link]').getAttribute('href')===expected,`/${locale}/${route}#${anchor}`);
  await p.evaluate(a=>{history.replaceState(history.state,'', '#'+a);document.activeElement?.blur()},alternateAnchor);
  link=p.locator('[data-fragment-language-link]');await link.focus();await p.waitForFunction(expected=>document.querySelector('[data-fragment-language-link]').getAttribute('href')===expected,`/${locale}/${route}#${alternateAnchor}`);
  for(const unsafe of ['#unknown-target','#//example.invalid','#%74hermal-schlieren-lab']){
   await p.evaluate(h=>{history.replaceState(history.state,'',h);document.activeElement?.blur()},unsafe);await link.focus();
   assert.equal(await link.getAttribute('href'),`/${locale}/${route}`);
  }
  // hashchange updates the native copied URL; no global history mutation.
  await p.evaluate(a=>{location.hash=a;},anchor);await p.waitForFunction(expected=>document.querySelector('[data-fragment-language-link]').getAttribute('href')===expected,`/${locale}/${route}#${anchor}`);
  if(route==='projects/matter-engine'&&locale==='es'){
   await p.evaluate(a=>history.replaceState(history.state,'','#'+a),alternateAnchor);
   const [newTab]=await Promise.all([p.context().waitForEvent('page'),link.click({modifiers:['Control']})]);
   await newTab.waitForURL(src+'#'+alternateAnchor);assert.equal(await newTab.locator('#'+alternateAnchor).count(),1);await newTab.close();
  }
  await link.screenshot({path:path.join(out,`${route.replace('/','-')}-${other}-${width}.png`)});
  assert.equal(errors.length,0,errors.join(';'));results.push({route,locale,width,anchor,targetY:target.y});await p.close();
 }
 // With JS disabled the server cannot see a fragment; native locale route remains valid.
 for(const [route,anchor] of routes){const p=await browser.newPage({viewport:{width:320,height:900},javaScriptEnabled:false,reducedMotion:'reduce'});await p.goto(`${base}/es/${route}#${anchor}`,{waitUntil:'domcontentloaded'});const a=p.locator('[data-fragment-language-link]');assert.equal(await a.getAttribute('href'),`/en/${route}`);await a.focus();await Promise.all([p.waitForURL(`${base}/en/${route}`),p.keyboard.press('Enter')]);assert.equal(p.url(),`${base}/en/${route}`);await p.close();}
 // Unrelated route remains on Next-intl's existing link path.
 const p=await browser.newPage({viewport:{width:390,height:900}});await p.goto(`${base}/es/profile`,{waitUntil:'domcontentloaded'});assert.equal(await p.locator('[data-fragment-language-link]').count(),0);await p.close();
 await browser.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results));
})().catch(e=>{console.error(e);process.exit(1)});
