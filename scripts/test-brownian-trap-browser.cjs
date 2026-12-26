/* eslint-disable @typescript-eslint/no-require-imports -- test runner */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.TRAP_TEST_URL||'http://127.0.0.1:3219',out=process.env.TRAP_TEST_OUT||'/tmp/trap-proof';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 const rows=[];
 for(const [width,locale] of [[1280,'en'],[768,'es'],[390,'es'],[320,'en']]){
  const p=await b.newPage({viewport:{width,height:1000},deviceScaleFactor:1,reducedMotion:'reduce'});
  const es=locale==='es',errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(base+'/'+locale+'/projects/matter-engine#brownian-trap-lab',{waitUntil:'domcontentloaded',timeout:45000});
  const s=p.locator('#brownian-trap-lab');await s.waitFor({state:'visible'});await s.locator('input').first().waitFor();
  const time=async()=>Number(await s.getAttribute('data-brownian-time'));
  const playing=async()=>await s.getAttribute('data-brownian-playing');
  const reset=s.getByRole('button',{name:es?'Reiniciar':'Reset',exact:true});
  const step=s.getByRole('button',{name:es?'Un cuadro':'One frame',exact:true});
  const play=s.getByRole('button',{name:es?'Reproducir':'Play',exact:true});
  const pause=s.getByRole('button',{name:es?'Pausar':'Pause',exact:true});
  await step.scrollIntoViewIfNeeded();assert.equal(await time(),0);assert.equal(await playing(),'false');
  await p.waitForFunction(()=>{const c=document.querySelector('#brownian-trap-lab canvas');return c&&c.getContext('2d').getImageData(0,0,1,1).data[3]>0});
  // Initial pixel baseline must be taken after the optional diffraction atlas settles.
  await p.waitForFunction(()=>document.getElementById('brownian-trap-lab')?.dataset.brownianOptics!=='loading');
  const initial=await s.locator('canvas').first().evaluate(c=>c.toDataURL());
  await step.click();assert(Math.abs(await time()-1/30)<1e-6);assert.notEqual(await s.locator('canvas').first().evaluate(c=>c.toDataURL()),initial);
  await reset.click();assert.equal(await time(),0);assert.equal(await s.locator('canvas').first().evaluate(c=>c.toDataURL()),initial);
  // Same seeded simulation and bounded visible elapsed time. Offscreen pauses.
  await play.click();await p.waitForFunction(()=>Number(document.getElementById('brownian-trap-lab').dataset.brownianTime)>.4,{},{timeout:7000});
  await pause.click();assert.equal(await playing(),'false');let stopped=await time();await p.waitForTimeout(300);assert.equal(await time(),stopped);
  // Parameter change resets and updates physical coefficients.
  const slider=s.locator('input[type=range]').first();await slider.focus();await p.keyboard.press('End');
  await p.waitForFunction(()=>Number(document.getElementById('brownian-trap-lab').dataset.brownianTime)===0);assert.equal(await slider.inputValue(),'1');
  assert.equal(await playing(),'false');await slider.focus();await p.keyboard.press('Home');
  assert.equal(await slider.inputValue(),'0.05');for(let i=0;i<3;i++)await p.keyboard.press('ArrowRight');assert.equal(await slider.inputValue(),'0.08');
  await step.click();assert(Math.abs(await time()-1/30)<1e-6);
  await reset.click();
  // Enough actual steps to reveal traces without relying on wall timing or screenshots of generated art.
  if(width===1280){
   for(let i=0;i<60;i++)await step.click();
   assert(Math.abs(await time()-2)<1e-6);
   const grid=s.locator('article').first().locator('..');await grid.screenshot({path:path.join(out,'preview-grid.png')});await s.screenshot({path:path.join(out,'desktop.png')});
  }
  if(width===390){for(let i=0;i<24;i++)await step.click();await s.screenshot({path:path.join(out,'mobile.png')});}
  await reset.click();await play.click();await p.waitForFunction(()=>Number(document.getElementById('brownian-trap-lab').dataset.brownianTime)>.15,{},{timeout:5000});
  await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await p.waitForFunction(()=>document.getElementById('brownian-trap-lab').dataset.brownianPlaying==='false',{},{timeout:5000});
  stopped=await time();await p.waitForTimeout(300);assert.equal(await time(),stopped);
  // Motion preference changes while actively playing and synthetic visibility event.
  if(width===1280){
   await play.scrollIntoViewIfNeeded();await p.emulateMedia({reducedMotion:'no-preference'});await play.click();
   await p.waitForFunction(()=>document.getElementById('brownian-trap-lab').dataset.brownianPlaying==='true');
   await p.emulateMedia({reducedMotion:'reduce'});await p.waitForFunction(()=>document.getElementById('brownian-trap-lab').dataset.brownianPlaying==='false');
   await play.click();await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))});
   await p.waitForFunction(()=>document.getElementById('brownian-trap-lab').dataset.brownianPlaying==='false');await p.evaluate(()=>{delete document.hidden});
  }
  const layout=await s.evaluate(el=>({page:document.documentElement.scrollWidth-innerWidth,component:el.scrollWidth-el.clientWidth,canvas:el.querySelectorAll('[data-brownian-live] canvas').length,targets:[...el.querySelectorAll('button,input[type=range],summary')].map(x=>x.getBoundingClientRect().height)}));
  assert(layout.page<=1&&layout.component<=1&&layout.canvas===2,JSON.stringify(layout));assert(layout.targets.every(x=>x>=44),JSON.stringify(layout));assert.equal(errs.length,0,errs.join(';'));
  rows.push({width,locale,layout,errs,pausedOffscreen:stopped});await p.close();
 }
 if(process.env.TRAP_SKIP_NOJS!=='1'){
  const p=await b.newPage({javaScriptEnabled:false,viewport:{width:390,height:950}});await p.goto(base+'/es/projects/matter-engine#brownian-trap-lab',{waitUntil:'domcontentloaded'});
  const s=p.locator('#brownian-trap-lab'),img=s.locator('img');assert.equal(await s.locator('button:visible').count(),0);assert.equal(await s.locator('canvas:visible').count(),0);assert.equal(await img.count(),1);await s.evaluate(e=>e.scrollIntoView({block:'start',behavior:'instant'}));await p.waitForFunction(()=>{const i=document.querySelector('#brownian-trap-lab img');return i?.complete&&i.naturalWidth===960});assert.match(await s.innerText(),/0,227/);await p.close();
 }
 await b.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({rows,noJS:process.env.TRAP_SKIP_NOJS!=='1'},null,2));console.log(rows)
})().catch(e=>{console.error(e);process.exit(1)})
