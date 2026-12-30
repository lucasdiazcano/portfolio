/* eslint-disable @typescript-eslint/no-require-imports -- actual browser evidence */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.MIRAGE_TEST_URL||'http://127.0.0.1:3309',out=process.env.MIRAGE_TEST_OUT||'/tmp/mirage-browser';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});const rows=[],route=locale=>base+'/'+locale+'/projects/matter-engine';
 for(const [width,locale] of [[1280,'en'],[1280,'es'],[390,'es'],[320,'en']]){
  const p=await b.newPage({viewport:{width,height:950},reducedMotion:'reduce'}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>localStorage.setItem('observable.graphics','static'));
  await p.goto(route(locale),{waitUntil:'domcontentloaded'});const panel=p.locator('#thermal-mirage-lab'),canvas=kind=>panel.locator('[data-mirage-view="'+kind+'"]');
  assert.equal(await canvas('gradient').getAttribute('data-mirage-ready'),'false');
  await panel.scrollIntoViewIfNeeded();await p.waitForFunction(()=>[...document.querySelectorAll('#thermal-mirage-lab canvas')].every(c=>c.dataset.mirageReady==='true'));
  const capture=async name=>{const box=await panel.boundingBox();await p.setViewportSize({width,height:Math.ceil(Math.max(1000,box.height+180))});await panel.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await panel.screenshot({path:`${out}/${name}-${width}-${locale}.png`});await p.setViewportSize({width,height:950})};
  const num=async attr=>Number(await panel.locator('['+attr+']').getAttribute(attr));
  const probe=panel.locator('#mirage-angle'),delta=panel.locator('#mirage-temperature'),distance=panel.locator('#mirage-distance');
  const snapshot=async kind=>canvas(kind).evaluate(c=>c.toDataURL());
  const close=(a,c,t=1e-7)=>assert(Math.abs(a-c)<t,`${a} vs ${c}`);
  close(await num('data-mirage-critical'),.5113989109367603);close(await num('data-mirage-inferior'),-.444310926469);close(await num('data-mirage-y'),1.8319381261424);close(await num('data-mirage-turn'),.022570218637);
  const normal=await snapshot('reference'),warm=await snapshot('gradient');assert.notEqual(normal,warm);
  for(const kind of ['reference','gradient']){
   const same=await canvas(kind).evaluate(async c=>{const img=c.parentElement.querySelector('img');await img.decode();const temp=document.createElement('canvas');temp.width=c.width;temp.height=c.height;const ctx=temp.getContext('2d');ctx.drawImage(img,0,0);const a=ctx.getImageData(0,0,c.width,c.height).data,b=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return a.every((v,i)=>v===b[i])});assert(same);
  }
  if(width===1280&&locale==='es'){
   const raw=await canvas('gradient').evaluate(c=>c.toDataURL('image/png'));fs.writeFileSync(out+'/warm-native.png',Buffer.from(raw.split(',')[1],'base64'));
  }
  await capture('default');
  await probe.fill('-0.55');assert.equal(await panel.locator('[data-mirage-kind]').getAttribute('data-mirage-kind'),'ground');close(await num('data-mirage-x'),129.8174942554,1e-6);
  await panel.getByRole('button',{name:locale==='es'?'Apuntar cerca del cartel invertido':'Aim near the inverted sign'}).click();assert.equal(await probe.inputValue(),'-0.444');assert.equal(await panel.locator('[data-mirage-kind]').getAttribute('data-mirage-kind'),'plane');
  await delta.fill('0');await p.waitForFunction(()=>{const c=[...document.querySelectorAll('#thermal-mirage-lab canvas')];return c[0].toDataURL()===c[1].toDataURL()});
  assert.equal(await snapshot('gradient'),normal);assert.equal(await panel.locator('[data-mirage-inferior]').getAttribute('data-mirage-inferior'),'');await capture('uniform');
  await delta.fill('50');await p.waitForFunction(()=>{const c=[...document.querySelectorAll('#thermal-mirage-lab canvas')];return c[0].toDataURL()!==c[1].toDataURL()});
  await distance.selectOption('200');await p.waitForFunction(()=>document.querySelector('[data-mirage-view="gradient"]').getAttribute('aria-label').includes('200'));
  assert.equal(await panel.locator('[data-mirage-inferior]').getAttribute('data-mirage-inferior'),'');
  await probe.fill('-0.45');close(await num('data-mirage-y'),.26110950,1e-7);
  await delta.fill('35');assert.equal(await panel.locator('[data-mirage-kind]').getAttribute('data-mirage-kind'),'ground');close(await num('data-mirage-x'),160.6936879,2e-6);
  await delta.focus();await p.keyboard.press('Home');assert.equal(await delta.inputValue(),'0');await p.keyboard.press('ArrowRight');assert.equal(await delta.inputValue(),'1');
  const layout=await panel.evaluate(e=>({page:document.documentElement.scrollWidth-innerWidth,overflow:e.scrollWidth-e.clientWidth,paint:[...e.querySelectorAll('canvas')].map(c=>Number(c.dataset.paintMs)),controls:[...e.querySelectorAll('button,input,select')].map(x=>[x.getBoundingClientRect().width,x.getBoundingClientRect().height])}));
  assert(layout.page<=1&&layout.overflow<=1&&layout.controls.every(x=>x[0]>=44&&x[1]>=44),JSON.stringify(layout));assert.deepEqual(errors,[]);rows.push({width,locale,layout});await p.close();
 }
 const nojs=await b.newPage({viewport:{width:320,height:900},javaScriptEnabled:false});await nojs.goto(route('es')+'#thermal-mirage-lab',{waitUntil:'domcontentloaded'});
 const fallback=nojs.locator('#thermal-mirage-lab');await fallback.scrollIntoViewIfNeeded();assert(!await fallback.locator('[data-mirage-controls]').isVisible());assert.equal(await fallback.locator('canvas:visible').count(),0);
 for(const img of await fallback.locator('img').all()){await img.evaluate(e=>e.decode());assert.equal(await img.evaluate(e=>e.naturalWidth),640)}await nojs.close();
 const blocked=await b.newPage({viewport:{width:390,height:950},reducedMotion:'reduce'});await blocked.addInitScript(()=>{localStorage.setItem('observable.graphics','static');const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(name,...args){if(name==='2d'&&this.closest('#thermal-mirage-lab'))return null;return orig.call(this,name,...args)}});
 await blocked.goto(route('en')+'#thermal-mirage-lab',{waitUntil:'domcontentloaded'});const failure=blocked.locator('#thermal-mirage-lab');await failure.scrollIntoViewIfNeeded();await failure.getByRole('status').first().waitFor();assert.equal(await failure.locator('canvas[data-mirage-ready=true]').count(),0);assert.equal(await failure.locator('img:visible').count(),2);
 await failure.locator('#mirage-temperature').fill('0');assert.equal(await failure.locator('[data-mirage-inferior]').getAttribute('data-mirage-inferior'),'');await blocked.close();
 fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));console.log('PASS',rows.length,'native browser cases + no-JS and blocked canvas');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
