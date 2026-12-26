/* eslint-disable @typescript-eslint/no-require-imports -- browser witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.COHERENCE_TEST_URL||'http://127.0.0.1:3220',out=process.env.COHERENCE_TEST_OUT||'/tmp/poisson-coherence/browser';
fs.mkdirSync(out,{recursive:true});
const data=JSON.parse(fs.readFileSync('src/features/observable/poissonCoherenceData.json','utf8'));
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});const rows=[];
 for(const [width,locale] of [[1280,'en'],[768,'es'],[390,'es'],[320,'en']]){
  const p=await b.newPage({viewport:{width,height:950},reducedMotion:'reduce'}),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.addInitScript(()=>localStorage.setItem('observable.graphics','static'));
  await p.goto(`${base}/${locale}/projects/matter-engine#coherence-lab`,{waitUntil:'domcontentloaded'});
  const sec=p.locator('#coherence-lab'),d=sec.locator('select').first(),a=sec.locator('select').last();
  await sec.waitFor();assert.equal(await sec.getAttribute('data-coherence-distance'),'120');assert.equal(await sec.getAttribute('data-coherence-angle'),'0.6');
  await d.focus();await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');assert.equal(await d.inputValue(),'250');
  for(const distance of [50,120,250])for(const angle of [0,.2,.6,1]){
   await d.selectOption(String(distance));await a.selectOption(String(angle));
   const v=angle===0?1:data.cases.find(c=>c.distanceMm===distance&&c.angularMrad===angle).centerIntensity;
   assert.equal(await sec.getAttribute('data-coherence-distance'),String(distance));assert.equal(await sec.getAttribute('data-coherence-angle'),String(angle));
   assert.ok(Math.abs(Number(await sec.locator('[data-coherence-center]').getAttribute('data-coherence-center'))-v)<1e-10);
   assert.ok(Math.abs(Number(await sec.locator('[data-coherence-blur]').getAttribute('data-coherence-blur'))-distance*angle)<1e-8);
   const imgs=sec.locator('img');for(let i=0;i<2;i++){const im=imgs.nth(i);await im.scrollIntoViewIfNeeded();await im.evaluate(e=>e.decode());assert.equal(await im.evaluate(e=>e.naturalWidth),601)}
   if(angle===0)assert.equal(await imgs.first().getAttribute('src'),await imgs.last().getAttribute('src'));
   else assert.ok((await imgs.last().getAttribute('src')).endsWith(data.cases.find(c=>c.distanceMm===distance&&c.angularMrad===angle).macroImage))
  }
  await d.selectOption('120');await a.selectOption('0.6');await sec.locator('img').last().evaluate(e=>e.decode());const layout=await sec.evaluate(e=>({overflow:e.scrollWidth-e.clientWidth,page:document.documentElement.scrollWidth-innerWidth,target:[...e.querySelectorAll('select')].map(x=>x.getBoundingClientRect().height),canvas:e.querySelectorAll('canvas').length,scaleRatios:[...e.querySelectorAll('figure img')].map(im=>im.parentElement.querySelector('i').getBoundingClientRect().width/im.getBoundingClientRect().width)}));
  assert.ok(layout.overflow<=1&&layout.page<=1&&layout.target.every(x=>x>=44)&&layout.canvas===0,JSON.stringify(layout));
  assert.ok(layout.scaleRatios.every(v=>Math.abs(v-1/6)<.005));assert.equal(errs.length,0,errs.join(';'));const rect=await sec.boundingBox();await p.setViewportSize({width,height:Math.ceil(rect.height)+140});await sec.evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));await p.waitForTimeout(350);const box=await sec.boundingBox();await p.screenshot({path:`${out}/${width}-${locale}.png`,clip:{x:Math.max(0,Math.floor(box.x)),y:Math.max(0,Math.floor(box.y)),width:Math.floor(box.width),height:Math.floor(box.height)},animations:'disabled'});rows.push({width,locale,layout});await p.close();
 }
 const no=await b.newPage({viewport:{width:390,height:950},javaScriptEnabled:false});await no.goto(`${base}/es/projects/matter-engine#coherence-lab`,{waitUntil:'domcontentloaded'});const ns=no.locator('#coherence-lab');assert.equal(await ns.locator('select:visible').count(),0);assert.equal(await ns.locator('img').count(),2);await no.close();
 const f=await b.newPage({viewport:{width:390,height:950},reducedMotion:'reduce'});await f.route('**/poisson-120-source-06-macro.webp',r=>r.abort());await f.goto(`${base}/en/projects/matter-engine#coherence-lab`,{waitUntil:'domcontentloaded'});const ss=f.locator('#coherence-lab');await ss.scrollIntoViewIfNeeded();await ss.locator('img').first().scrollIntoViewIfNeeded();await ss.getByRole('status').waitFor();await ss.locator('select').last().selectOption('0.2');const recovered=ss.locator('img[src$="poisson-120-source-02-macro.webp"]');await recovered.waitFor();await recovered.scrollIntoViewIfNeeded();await recovered.evaluate(e=>e.decode());assert.equal(await ss.locator('img').count(),2);await f.close();
 await b.close();fs.writeFileSync(`${out}/results.json`,JSON.stringify(rows,null,2));console.log(rows);
})().catch(e=>{console.error(e);process.exit(1)});
