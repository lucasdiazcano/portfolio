/* eslint-disable @typescript-eslint/no-require-imports -- browser witness */
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'), fs=require('node:fs');
const base=process.env.WIEL_CASE_TEST_URL||'http://127.0.0.1:3225';
const out=process.env.WIEL_CASE_TEST_OUT||'/tmp/portfolio-wiel-case-moments';
fs.mkdirSync(out,{recursive:true});
const starts=[179/24,794/24,1596/24], ends=[447/24,1102/24,1866/24];
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 const results=[];
 try {
 for(const width of [1280,768,390,320]) for(const locale of ['en','es']){
  const p=await b.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
  await p.addInitScript(()=>localStorage.setItem('observable.graphics','static'));
  const errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/\/demos\/wiel-en\.mp4(?:\?|$)/.test(r.url()))requests.push(r.url())});
  await p.goto(`${base}/${locale}/projects/wiel#product-demo`,{waitUntil:'domcontentloaded'});
  const section=p.locator('#product-demo'),nav=section.locator('[data-wiel-case-moments]'),v=section.locator('video'),buttons=nav.locator('button');
  await nav.waitFor();await nav.scrollIntoViewIfNeeded();await p.waitForFunction(()=>[...document.querySelectorAll('[data-wiel-case-moments] img')].every(i=>i.complete&&i.naturalWidth===960));
  assert.equal(await buttons.count(),3);
  assert.equal(await nav.getAttribute('data-wiel-case-active'),'-1');
  assert.equal(requests.length,0,'no source request before interaction in this Chromium run');
  assert.equal(await v.evaluate(e=>e.paused),true);
  assert.equal(await v.locator('track[default]').getAttribute('srclang'),locale);
  await nav.screenshot({path:`${out}/initial-${width}-${locale}.png`});
  for(let i=0;i<3;i++){
    await buttons.nth(i).focus();await p.keyboard.press('Enter');
    await p.waitForFunction(({start,i})=>{const e=document.querySelector('#product-demo video'),n=document.querySelector('[data-wiel-case-moments]');return e?.videoWidth>0&&e.paused&&!e.seeking&&Math.abs(e.currentTime-start)<.12&&n.dataset.wielCaseActive===String(i)},{start:starts[i],i});
    assert.equal(await buttons.nth(i).getAttribute('aria-current'),'true');
    await v.evaluate((e,t)=>{e.currentTime=t},ends[i]+.2);
    await p.waitForFunction(()=>document.querySelector('[data-wiel-case-moments]').dataset.wielCaseActive==='-1');
  }
  await v.evaluate(async e=>{e.muted=true;await e.play()});
  await p.waitForFunction(()=>!document.querySelector('#product-demo video').paused);
  await buttons.first().click();
  assert.equal(await v.evaluate(e=>e.paused),true);
  await p.waitForFunction(()=>document.querySelector('[data-wiel-case-moments]').dataset.wielCaseActive==='0');
  await nav.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await nav.screenshot({path:`${out}/active-${width}-${locale}.png`});
  // Unrestricted full timeline is permitted before, between, and after the excerpts.
  for(const t of [1,24,50,100]){
   await v.evaluate((e,s)=>{e.currentTime=s},t);
   await p.waitForFunction(t=>{const e=document.querySelector('#product-demo video');return !e.seeking&&Math.abs(e.currentTime-t)<.12&&document.querySelector('[data-wiel-case-moments]').dataset.wielCaseActive==='-1'},t);
  }
  const transcript=section.locator('details');await transcript.locator('summary').click();
  const cue=transcript.locator('ol button').first();await cue.waitFor();await cue.click();await p.waitForFunction(()=>{const e=document.querySelector('#product-demo video');return e.paused&&!e.seeking&&Math.abs(e.currentTime-.2)<.12&&document.querySelector('[data-wiel-case-moments]').dataset.wielCaseActive==='-1'});
  const layout=await nav.evaluate(n=>({excess:n.scrollWidth-n.clientWidth,page:document.documentElement.scrollWidth-innerWidth,hits:[...n.querySelectorAll('button')].map(b=>b.getBoundingClientRect().height),canvas:n.querySelectorAll('canvas').length}));
  assert(layout.excess<=1&&layout.page<=1&&layout.hits.every(x=>x>=44)&&layout.canvas===0,JSON.stringify(layout));
  assert.equal(errors.length,0,errors.join(';'));
  results.push({width,locale,layout,sourceRequests:requests.length});await p.close();
 }
 const p=await b.newPage({viewport:{width:390,height:900},javaScriptEnabled:false,reducedMotion:'reduce'});
 await p.goto(base+'/es/projects/wiel#product-demo',{waitUntil:'domcontentloaded'});
 const section=p.locator('#product-demo'),nav=section.locator('[data-wiel-case-moments]');
 assert.equal(await nav.locator('button:visible').count(),0);assert.equal(await nav.locator('a:visible').count(),3);assert.equal(await section.locator('video[controls]').count(),1);
 await nav.screenshot({path:out+'/nojs-390-es.png'});await p.close();
 console.log(JSON.stringify(results,null,2));fs.writeFileSync(out+'/results.json',JSON.stringify(results,null,2));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
