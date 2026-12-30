/* eslint-disable @typescript-eslint/no-require-imports -- actual Chromium witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.LORENZ_TEST_URL||'http://127.0.0.1:3320',out=process.env.LORENZ_TEST_OUT||'/tmp/lorenz-browser';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});const rows=[],route=locale=>base+'/'+locale+'/projects/matter-engine';
 for(const [width,locale] of [[1280,'en'],[1280,'es'],[390,'es'],[320,'en']]){
  const p=await browser.newPage({viewport:{width,height:950},reducedMotion:'reduce'}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>localStorage.setItem('observable.graphics','static'));
  await p.goto(route(locale),{waitUntil:'domcontentloaded'});const panel=p.locator('#lorenz-convection-lab'),canvas=kind=>panel.locator('[data-lorenz-view="'+kind+'"]');
  assert.equal(await canvas('above').getAttribute('data-lorenz-ready'),'false');assert.equal(await panel.getAttribute('data-lorenz-playing'),'false');
  await panel.scrollIntoViewIfNeeded();await p.waitForFunction(()=>[...document.querySelectorAll('#lorenz-convection-lab canvas')].every(c=>c.dataset.lorenzReady==='true'));
  const capture=async name=>{const box=await panel.boundingBox();await p.setViewportSize({width,height:Math.ceil(Math.max(1000,box.height+180))});await panel.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await panel.screenshot({path:`${out}/${name}-${width}-${locale}.png`});await p.setViewportSize({width,height:950})};
  const num=async(kind,attr)=>Number(await panel.locator('[data-lorenz-ratio="'+kind+'"] ['+attr+']').getAttribute(attr));
  const close=(a,c,t=1e-7)=>assert(Math.abs(a-c)<t,`${a} vs ${c}`);
  close(await num('0.5','data-lorenz-x'),7.82894722e-7);close(await num('3','data-lorenz-x'),2.30940108187);close(await num('3','data-lorenz-nu'),2.3333333422);
  const snap=kind=>canvas(kind).evaluate(c=>c.toDataURL());
  const defaultBelow=await snap('below'),defaultAbove=await snap('above');assert.notEqual(defaultBelow,defaultAbove);
  for(const kind of ['below','above']){
   const same=await canvas(kind).evaluate(async c=>{const img=c.parentElement.querySelector('img');await img.decode();const t=document.createElement('canvas');t.width=c.width;t.height=c.height;const ctx=t.getContext('2d');ctx.drawImage(img,0,0);const a=ctx.getImageData(0,0,c.width,c.height).data,b=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return a.every((v,i)=>v===b[i])});assert(same);
  }
  if(width===1280&&locale==='es'){const raw=await snap('above');fs.writeFileSync(out+'/above-native.png',Buffer.from(raw.split(',')[1],'base64'))}
  await capture('default');
  const slider=panel.locator('#lorenz-time'),play=panel.getByRole('button',{name:locale==='es'?'Reproducir':'Play'}),pause=panel.getByRole('button',{name:locale==='es'?'Pausar':'Pause'});
  await slider.fill('200');close(await num('3','data-lorenz-x'),2.3089890229);assert.notEqual(await snap('above'),defaultAbove);
  await panel.getByRole('button',{name:locale==='es'?'1,5':'1.5',exact:true}).click();
  await slider.fill('400');close(await num('1.5','data-lorenz-x'),1.1546974027);close(await num('1.5','data-lorenz-nu'),1.66665978356);await capture('gentle');
  await panel.getByRole('button',{name:'3',exact:true}).click();
  await panel.getByRole('button',{name:locale==='es'?'Reiniciar':'Reset'}).click();assert.equal(await slider.inputValue(),'0');close(await num('3','data-lorenz-x'),.01);
  await capture('initial');
  await slider.focus();await p.keyboard.press('ArrowRight');assert.equal(await slider.inputValue(),'1');
  await play.click();await p.waitForFunction(()=>Number(document.querySelector('#lorenz-convection-lab').dataset.lorenzFrame)>3);
  await pause.click();const f=await slider.inputValue();await p.waitForTimeout(300);assert.equal(await slider.inputValue(),f);assert.equal(await panel.getAttribute('data-lorenz-playing'),'false');
  await play.click();await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await p.waitForFunction(()=>document.querySelector('#lorenz-convection-lab').dataset.lorenzPlaying==='false');
  await panel.scrollIntoViewIfNeeded();await slider.fill('395');await play.click();await p.waitForFunction(()=>document.querySelector('#lorenz-convection-lab').dataset.lorenzPlaying==='false'&&document.querySelector('#lorenz-convection-lab').dataset.lorenzFrame==='400');
  await play.click();await p.waitForFunction(()=>Number(document.querySelector('#lorenz-convection-lab').dataset.lorenzFrame)<20);
  await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))});await p.waitForFunction(()=>document.querySelector('#lorenz-convection-lab').dataset.lorenzPlaying==='false');await p.evaluate(()=>delete document.hidden);
  const layout=await panel.evaluate(e=>({page:document.documentElement.scrollWidth-innerWidth,overflow:e.scrollWidth-e.clientWidth,paint:[...e.querySelectorAll('canvas')].map(c=>Number(c.dataset.paintMs)),controls:[...e.querySelectorAll('button,input')].map(x=>[x.getBoundingClientRect().width,x.getBoundingClientRect().height])}));assert(layout.page<=1&&layout.overflow<=1&&layout.controls.every(x=>x[0]>=44&&x[1]>=44),JSON.stringify(layout));assert.deepEqual(errors,[]);rows.push({width,locale,layout});await p.close();
 }
 const nojs=await browser.newPage({viewport:{width:320,height:900},javaScriptEnabled:false});await nojs.goto(route('es')+'#lorenz-convection-lab',{waitUntil:'domcontentloaded'});const fallback=nojs.locator('#lorenz-convection-lab');await fallback.scrollIntoViewIfNeeded();assert(!await fallback.locator('[data-lorenz-controls]').isVisible());assert.equal(await fallback.locator('canvas:visible').count(),0);
 for(const img of await fallback.locator('img').all()){await img.evaluate(e=>e.decode());assert.deepEqual(await img.evaluate(e=>[e.naturalWidth,e.naturalHeight]),[640,226])}await nojs.close();
 const blocked=await browser.newPage({viewport:{width:390,height:950},reducedMotion:'reduce'});await blocked.addInitScript(()=>{localStorage.setItem('observable.graphics','static');const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(name,...args){if(name==='2d'&&this.closest('#lorenz-convection-lab'))return null;return orig.call(this,name,...args)}});
 await blocked.goto(route('en')+'#lorenz-convection-lab',{waitUntil:'domcontentloaded'});const failure=blocked.locator('#lorenz-convection-lab');await failure.scrollIntoViewIfNeeded();await failure.getByRole('status').first().waitFor();assert.equal(await failure.locator('canvas[data-lorenz-ready=true]').count(),0);assert.equal(await failure.locator('img:visible').count(),2);await failure.locator('#lorenz-time').fill('0');assert.equal(Number(await failure.locator('[data-lorenz-ratio="3"] [data-lorenz-x]').getAttribute('data-lorenz-x')),.01);await blocked.close();
 fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));console.log('PASS',rows.length,'browser cases + noJS and blocked context');await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
