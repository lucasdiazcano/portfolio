/* eslint-disable @typescript-eslint/no-require-imports -- local browser witness */
const { chromium } = require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const base=process.env.JOURNEY_TEST_URL||'http://127.0.0.1:3270';
const out=process.env.JOURNEY_TEST_OUT||'/tmp/journey-disclosure-proof';
fs.mkdirSync(out,{recursive:true});
const routes={
 'matter-engine': ['matter-live-lab','brownian-trap-lab','brownian-exposure','heat-witness','lorenz-convection-lab','thermal-effusivity-lab','thermal-schlieren-lab','thermal-mirage-lab','thin-film-lab','photoelastic-disk-lab','metamerism-lab','caustic-lab','snell-window-lab','frustrated-tir-lab','capillary-wave-lab','finite-depth-wave-lab','viscous-wave-lab','shallow-current-lab','doppler-acoustic-lab','poisson-spot-lab','coherence-lab','engine-workflow','engine-evidence'],
 'spatial-asset-engine': ['spatial-scanner-title','feature-edge-lab','spatial-sections','lens-bench','two-point-diffraction','mesh-budget','material-light','scene-linear-relight','focus-rack','perspective-lab','texture-filtering','surface-relief','engine-workflow','engine-evidence'],
 'documentary-engine':['browser-mini-lab','film-process','product-demo','perception-context','film-scale-lab','film-editing','framing-lab','continuity-lab','film-scope'],
 wiel:['intention-flow','wiel-architecture','product-demo','wiel-simulator','depth-counterfactual','queue-lab','causal-audit']
};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'],headless:true});
 const results=[];
 for(const [route,ids] of Object.entries(routes))for(const [width,locale,js] of [[1280,'en',true],[390,'es',true],[320,'en',false],[390,'en',false],[320,'es',true],[1280,'es',true]]){
  const isLong=ids.length>10;
  if(!isLong && width!==390)continue;
  const p=await browser.newPage({viewport:{width,height:900},javaScriptEnabled:js,reducedMotion:'reduce'}),errs=[];
  p.on('pageerror',e=>errs.push(e.message));if(js)await p.addInitScript(()=>{if(location.protocol==='http:'||location.protocol==='https:')localStorage.setItem('observable.graphics','static')});
  const url=base+'/'+locale+'/projects/'+route;
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
  const nav=p.locator('#case-journey'),detail=nav.locator('details'), summary=detail.locator('summary'),links=nav.locator('a');
  const initialIds=await links.evaluateAll(ls=>ls.map(a=>a.getAttribute('href').slice(1)));assert.deepEqual(initialIds,ids);
  assert.equal(await p.locator('h1').count(),1);
  const before=await nav.evaluate(e=>({height:e.getBoundingClientRect().height,h1:document.querySelector('h1').getBoundingClientRect().top+scrollY,pageOverflow:document.documentElement.scrollWidth-innerWidth,journeyOverflow:e.scrollWidth-e.clientWidth}));
  assert(before.pageOverflow<=1&&before.journeyOverflow<=1,JSON.stringify(before));
  const row={route,width,locale,js,before};
  if(isLong){
    assert.equal(await detail.count(),1);assert.equal(await detail.getAttribute('open'),null);
    assert.equal(await nav.locator('a:visible').count(),0);
    assert.equal(await summary.innerText(),locale==='es'?`Explorar ${ids.length} secciones`:`Explore ${ids.length} sections`);
    const box=await summary.boundingBox();assert(box.height>=44,JSON.stringify(box));
    assert(before.height<=64,JSON.stringify(before));
    await p.screenshot({path:path.join(out,`${route}-${width}-${locale}-${js?'js':'nojs'}-closed.png`)});
    await summary.focus();await p.keyboard.press('Enter');assert.notEqual(await detail.getAttribute('open'),null);
    assert.equal(await nav.locator('a:visible').count(),ids.length);
    const after=await nav.evaluate(e=>({height:e.getBoundingClientRect().height,h1:document.querySelector('h1').getBoundingClientRect().top+scrollY,overflow:e.scrollWidth-e.clientWidth,targets:[...e.querySelectorAll('a')].map(a=>({h:a.getBoundingClientRect().height,w:a.getBoundingClientRect().width}))}));
    assert(after.overflow<=1&&after.targets.every(b=>b.h>=44&&b.w>=116),JSON.stringify(after));
    assert(after.height>before.height+100);assert(after.h1>before.h1+100);
    await nav.screenshot({path:path.join(out,`${route}-${width}-${locale}-${js?'js':'nojs'}-open.png`)});
    await summary.focus();await p.keyboard.press('Space');assert.equal(await detail.getAttribute('open'),null);
    await summary.focus();await p.keyboard.press('Space');assert.notEqual(await detail.getAttribute('open'),null);
    row.after=after;
  }else{assert.equal(await detail.count(),0);assert.equal(await nav.locator('a:visible').count(),ids.length);}
  // All targets exist. Actual fragment click and keyboard jump work in both modes.
  for(const id of ids){const target=p.locator('#'+id);assert.equal(await target.count(),1,id);assert.equal(await target.getAttribute('tabindex'),'-1',id);}
  for(const [index,id] of [[0,ids[0]],[1,ids[ids.length-1]]]){
    const a=nav.locator(`a[href="#${id}"]`);
    if(index===0){await a.focus();await p.keyboard.press('Enter');}else await a.click();
    await p.waitForFunction(id=>location.hash==='#'+id&&document.activeElement.id===id,id,{timeout:10000});
  }
  // A fresh document must start collapsed; same-document hash navigation correctly preserves disclosure state.
  await p.goto('about:blank');
  await p.goto(url+'#'+ids[Math.floor(ids.length/2)],{waitUntil:'domcontentloaded'});
  assert.equal(await p.locator('#'+ids[Math.floor(ids.length/2)]).count(),1);
  if(isLong)assert.equal(await p.locator('#case-journey details').getAttribute('open'),null);
  assert.equal(errs.length,0,errs.join(';'));results.push(row);await p.close();
 }
 await browser.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results));
})().catch(e=>{console.error(e);process.exit(1)});

