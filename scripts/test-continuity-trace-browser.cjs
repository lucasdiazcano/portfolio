/* eslint-disable @typescript-eslint/no-require-imports -- production browser witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.TRACE_TEST_URL||'http://127.0.0.1:3264',out=process.env.TRACE_TEST_OUT||'/tmp/continuity-trace-browser';
const data=JSON.parse(fs.readFileSync('src/app/[locale]/components/demos/continuityTraceEvidence.json'));fs.mkdirSync(out,{recursive:true});
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});const rows=[];
try{
 for(const width of [1280,768,390,320])for(const locale of ['en','es']){
  const p=await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});await p.addInitScript(()=>localStorage.setItem('observable.graphics','static'));
  const errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().includes('/observable/continuity-trace/'))requests.push(r.url())});
  await p.goto(base+'/'+locale+'/projects/documentary-engine#continuity-lab',{waitUntil:'domcontentloaded'});
  const lab=p.locator('#continuity-lab');await lab.waitFor();await lab.scrollIntoViewIfNeeded();assert.equal(requests.length,0);
  assert.equal(await lab.locator('[data-continuity-mode="wipe"]').count(),1);
  await lab.getByRole('button',{name:locale==='es'?'Mapa de diferencias':'Difference map'}).click();assert.equal(await lab.locator('[data-continuity-mode="heat"]').count(),1);
  await lab.locator('[data-continuity-trace-tab]').click();const trace=lab.locator('[data-temporal-trace]');await trace.waitFor();
  for(const [i,clip] of data.clips.entries()){
   if(i)await lab.getByRole('button',{name:locale==='es'?(i===1?/Movimiento dentro/:/Imagen sostenida/):(i===1?/Motion within/:/Held image/)}).click();
   await p.waitForFunction(id=>document.querySelector('[data-temporal-trace]')?.dataset.temporalTrace===id&&document.querySelector('[data-temporal-trace]').dataset.temporalLoaded==='true',clip.id);
   assert.equal(await trace.getAttribute('data-temporal-frame'),String(clip.startFrame+13));assert.ok(Math.abs(Number(await trace.getAttribute('data-temporal-mean'))-clip.mean[12])<1e-12);
   await trace.locator('[data-temporal-scale="4"]').click();assert.equal(await trace.locator('[data-temporal-scale="4"]').getAttribute('aria-pressed'),'true');
   const graph=trace.getByRole('img',{name:/Graph of mean|Gráfico del cambio/});const geometry=await graph.evaluate(e=>({graph:e.getBoundingClientRect().bottom,svg:e.querySelector('svg').getBoundingClientRect().bottom}));assert.ok(geometry.svg<=geometry.graph+1,JSON.stringify(geometry));
   const slider=trace.getByRole('slider');await slider.focus();await p.keyboard.press('Home');
   assert.equal(await trace.getAttribute('data-temporal-frame'),String(clip.startFrame));assert.equal(await trace.getAttribute('data-temporal-mean'),'');
   const tile=trace.locator('img');assert.equal(await tile.evaluate(i=>i.style.left),'0%');assert.equal(await tile.evaluate(i=>i.style.top),'0%');
   await p.keyboard.press('End');assert.equal(await trace.getAttribute('data-temporal-frame'),String(clip.endFrame));assert.equal(await tile.evaluate(i=>i.style.left),'-400%');assert.equal(await tile.evaluate(i=>i.style.top),'-400%');
   await p.keyboard.press('Home');await trace.getByRole('button',{name:locale==='es'?'Reproducir':'Play',exact:true}).click();
   await p.waitForFunction(()=>document.querySelector('[data-temporal-trace]').dataset.temporalPlaying==='false'&&document.querySelector('[data-temporal-trace]').dataset.temporalIndex==='24');
   assert.equal(await trace.getAttribute('data-temporal-frame'),String(clip.endFrame));await slider.fill('13');
   if(locale==='es'&&(width===1280||width===390)){if(i===0)await trace.locator('[data-temporal-scale="64"]').click();const rect=await lab.boundingBox();await p.setViewportSize({width,height:Math.ceil(Math.max(1000,rect.height+200))});await lab.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await lab.screenshot({path:out+'/full-'+clip.id+'-'+width+'-'+locale+'.png'});await p.setViewportSize({width,height:1000});}
  }
  assert.equal(new Set(requests).size,3);
  const layout=await lab.evaluate(e=>({page:document.documentElement.scrollWidth-innerWidth,excess:e.scrollWidth-e.clientWidth,canvas:e.querySelectorAll('canvas').length,targets:[...e.querySelectorAll('button,input')].map(b=>b.getBoundingClientRect().height)}));
  assert.ok(layout.page<=1&&layout.excess<=1&&layout.canvas===0&&Math.min(...layout.targets)>=44,JSON.stringify(layout));assert.equal(errors.length,0,errors.join(';'));
  await trace.locator('[data-temporal-seek]').click();const video=p.locator('#product-demo video');
  await p.waitForFunction(()=>{const v=document.querySelector('#product-demo video');return v.readyState>=2&&Math.abs(v.currentTime-88.04166666666667)<.01},null,{timeout:25000});assert.equal(await video.evaluate(v=>v.paused),true);
  rows.push({width,locale,layout,requests:new Set(requests).size,seek:await video.evaluate(v=>v.currentTime)});await p.close();
 }
 const nojs=await browser.newPage({viewport:{width:390,height:1000},javaScriptEnabled:false});await nojs.goto(base+'/es/projects/documentary-engine#continuity-lab',{waitUntil:'domcontentloaded'});const n=nojs.locator('#continuity-lab');assert.equal(await n.locator('[data-continuity-trace-tab]:visible').count(),0);assert.equal(await n.locator('[data-continuity-mode="wipe"]').count(),1);await nojs.close();
 const fail=await browser.newPage({viewport:{width:390,height:1000},reducedMotion:'reduce'});await fail.addInitScript(()=>localStorage.setItem('observable.graphics','static'));await fail.route('**/continuity-trace/cut.webp',r=>r.abort());await fail.goto(base+'/en/projects/documentary-engine#continuity-lab',{waitUntil:'domcontentloaded'});const f=fail.locator('#continuity-lab');await f.locator('[data-continuity-trace-tab]').click();await f.getByRole('alert').waitFor();assert.equal(await f.getByRole('slider').isDisabled(),true);await fail.unroute('**/continuity-trace/cut.webp');await f.getByRole('button',{name:'Retry'}).click();await fail.waitForFunction(()=>document.querySelector('[data-temporal-trace]').dataset.temporalLoaded==='true');await fail.close();
 fs.writeFileSync(out+'/results.json',JSON.stringify({rows,noJS:true,failureRecovery:true},null,2));console.log(rows);
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
