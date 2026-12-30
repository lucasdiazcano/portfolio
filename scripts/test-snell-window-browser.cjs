/* eslint-disable @typescript-eslint/no-require-imports -- production browser witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.SNELL_TEST_URL||'http://127.0.0.1:3234',out=process.env.SNELL_TEST_OUT||'/tmp/snell-browser';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 const rows=[];
 try {
 for(const width of [1280,768,390,320])for(const locale of ['en','es']){
  const p=await b.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});
  await p.addInitScript(()=>localStorage.setItem('observable.graphics','static'));
  const errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().includes('/observable/snell-window/'))requests.push(r.url())});
  await p.goto(`${base}/${locale}/projects/matter-engine#snell-window-lab`,{waitUntil:'domcontentloaded'});
  const s=p.locator('#snell-window-lab'),slider=s.locator('input[type=range]'),get=async name=>Number(await s.getAttribute('data-snell-'+name));
  await s.waitFor();await s.scrollIntoViewIfNeeded();
  await p.waitForFunction(()=>[...document.querySelectorAll('#snell-window-lab img')].every(i=>i.complete&&i.naturalWidth===480));
  assert.equal(await s.locator('img').count(),2);assert.equal(await slider.inputValue(),'60');
  assert.equal(await s.getAttribute('data-snell-tir'),'true');assert.equal(await get('reflect'),1);assert.equal(await get('transmit'),0);
  assert.equal(await s.locator('[data-snell-ray-marker]').count(),1);
  assert(!requests.some(r=>r.includes('water-0-35')||r.includes('water-2.png')));
  const initial=await get('radius');assert.ok(Math.abs(initial-1/Math.sqrt(1.333**2-1))<1e-12);
  await s.locator('[data-snell-depth-choice="2"]').click();
  await p.waitForFunction(()=>document.querySelector('#snell-window-lab').dataset.snellDepth==='2'&&document.querySelector('#snell-window-lab img[src$="water-2.png"]')?.complete);
  assert.ok(Math.abs(await get('radius')-2*initial)<1e-12);
  await s.locator('[data-snell-depth-choice="0.35"]').click();
  await p.waitForFunction(()=>document.querySelector('#snell-window-lab').dataset.snellDepth==='0.35');
  assert.ok(Math.abs(await get('radius')-.35*initial)<1e-12);
  await slider.focus();await p.keyboard.press('Home');
  assert.equal(await slider.inputValue(),'0');assert.equal(await s.getAttribute('data-snell-tir'),'false');
  assert.ok(Math.abs(await get('reflect')-((1.333-1)/(1.333+1))**2)<1e-12);
  assert.equal(await s.locator('[data-snell-ray-marker]').count(),2);
  await p.keyboard.press('End');assert.equal(await slider.inputValue(),'89');assert.equal(await get('transmit'),0);
  for(let i=0;i<40;i++)await p.keyboard.press('ArrowLeft');
  assert.equal(await slider.inputValue(),'49');assert.equal(await s.getAttribute('data-snell-tir'),'true');
  await p.keyboard.press('ArrowLeft');assert.equal(await slider.inputValue(),'48');assert.equal(await s.getAttribute('data-snell-tir'),'false');
  assert.ok(await get('transmit')>0);assert.equal(await s.locator('[data-snell-ray-marker]').count(),2);
  const markers=await s.locator('[data-snell-ray-marker]').evaluateAll(els=>els.map(e=>Number(e.getAttribute('cx'))));
  assert(markers[0]>markers[1]);
  assert.ok(Math.abs(await get('reflect')+await get('transmit')-1)<1e-12);
  const guide=s.getByRole('button',{name:locale==='es'?'Ocultar guías angulares':'Hide angle guides'});
  await guide.click();assert.equal(await s.locator('[data-snell-ray-marker]').count(),0);
  await s.getByRole('button',{name:locale==='es'?'Mostrar guías angulares':'Show angle guides'}).click();assert.equal(await s.locator('[data-snell-ray-marker]').count(),2);
  await s.locator('[data-snell-depth-choice="1"]').click();await p.waitForFunction(()=>document.querySelector('#snell-window-lab').dataset.snellDepth==='1');
  const layout=await s.evaluate(e=>({page:document.documentElement.scrollWidth-innerWidth,excess:e.scrollWidth-e.clientWidth,canvas:e.querySelectorAll('canvas').length,targets:[...e.querySelectorAll('button,input')].map(b=>b.getBoundingClientRect().height)}));
  assert(layout.excess<=1&&layout.page<=1&&layout.canvas===0&&layout.targets.every(h=>h>=44),JSON.stringify(layout));
  assert.equal(errors.length,0,errors.join(';'));
  await s.evaluate(e=>e.scrollIntoView({block:'start',behavior:'instant'}));await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await p.screenshot({path:`${out}/viewport-${width}-${locale}.png`});
  if(locale==='es'&&(width===1280||width===390)){const rect=await s.boundingBox();await p.setViewportSize({width,height:Math.ceil(Math.max(1000,rect.height+200))});await s.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await s.screenshot({path:`${out}/full-${width}-${locale}.png`});await p.setViewportSize({width,height:1000});}
  const pair=s.locator('figure');await pair.first().waitFor();
  await s.locator('figure').first().evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
  await s.locator('figure').first().screenshot({path:`${out}/air-${width}-${locale}.png`});
  await s.locator('figure').nth(1).evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
  await s.locator('figure').nth(1).screenshot({path:`${out}/water-${width}-${locale}.png`});
  rows.push({width,locale,layout,requests:requests.length});await p.close();
 }
 const nojs=await b.newPage({viewport:{width:390,height:1000},javaScriptEnabled:false});await nojs.goto(base+'/es/projects/matter-engine#snell-window-lab',{waitUntil:'domcontentloaded'});
 const n=nojs.locator('#snell-window-lab');assert.equal(await n.locator('button:visible,input:visible').count(),0);assert.equal(await n.locator('img').count(),2);assert.match(await n.innerText(),/Comparación calculada fija/);await nojs.close();
 const fail=await b.newPage({viewport:{width:390,height:1000},reducedMotion:'reduce'});await fail.addInitScript(()=>localStorage.setItem('observable.graphics','static'));await fail.route('**/snell-window/water-2.png',r=>r.abort());await fail.goto(base+'/en/projects/matter-engine#snell-window-lab',{waitUntil:'domcontentloaded'});const f=fail.locator('#snell-window-lab');await f.locator('[data-snell-depth-choice="2"]').click();await f.getByRole('alert').waitFor();assert.equal(await f.getAttribute('data-snell-depth'),'1');await fail.unroute('**/snell-window/water-2.png');await f.getByRole('button',{name:'Retry'}).click();await fail.waitForFunction(()=>document.querySelector('#snell-window-lab').dataset.snellDepth==='2');await fail.close();
 fs.writeFileSync(out+'/results.json',JSON.stringify({rows,noJS:true,failureRecovery:true},null,2));console.log(rows);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
