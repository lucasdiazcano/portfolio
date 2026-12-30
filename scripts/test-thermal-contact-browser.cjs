/* eslint-disable @typescript-eslint/no-require-imports -- production browser proof */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.CONTACT_TEST_URL||'http://127.0.0.1:3268',out=process.env.CONTACT_TEST_OUT||'/tmp/contact-proof';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});const rows=[];
 try{
 for(const width of [1280,768,390,320])for(const locale of ['en','es']){
  const p=await b.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});await p.addInitScript(()=>localStorage.setItem('observable.graphics','static'));const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base+'/'+locale+'/projects/matter-engine#thermal-effusivity-lab',{waitUntil:'domcontentloaded'});
  const lab=p.locator('#thermal-effusivity-lab'),wood=lab.locator('[data-effusivity-material=wood]'),cu=lab.locator('[data-effusivity-material=copper]');await lab.waitFor();await lab.scrollIntoViewIfNeeded();
  const get=async(e,k)=>Number(await e.getAttribute('data-'+k)),close=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
  assert.equal(await lab.getAttribute('data-effusivity-mode'),'ideal');assert.equal(await lab.locator('input[type=range]').count(),1);
  close(await get(wood,'contact-c'),29.1338959624);close(await get(cu,'contact-c'),22.3054418394);
  const initial=await get(wood,'energy-j-m2');assert.equal(await lab.locator('svg').count(),2);
  await lab.locator('[data-contact-mode="finite"]').focus();await p.keyboard.press('Enter');assert.equal(await lab.getAttribute('data-effusivity-mode'),'finite');assert.equal(await lab.locator('input[type=range]').count(),2);
  const slider=lab.locator('[data-contact-conductance]'),time=lab.locator('input[type=range]').first();
  assert.equal(await slider.inputValue(),'3');close(await get(wood,'skin-interface-c'),29.649753189);close(await get(wood,'object-interface-c'),27.849897985);close(await get(cu,'skin-interface-c'),26.786616415);close(await get(cu,'object-interface-c'),22.1642556);
  close(await get(wood,'energy-j-m2'),2861.813644852,1e-5);close(await get(cu,'energy-j-m2'),5880.133750783,1e-5);
  const q0=await get(cu,'flux-w-m2'),oldLine=await cu.locator('[data-finite-profile=object]').getAttribute('points'),oldCurve=await lab.locator('[data-contact-curve=flux-copper]').getAttribute('points');
  const geometry=await cu.evaluate(e=>{let a=e.querySelector('[data-finite-profile=skin]').getAttribute('points').split(' ').at(-1).split(',').map(Number),b=e.querySelector('[data-finite-profile=object]').getAttribute('points').split(' ')[0].split(',').map(Number);return {a,b,rects:[...e.querySelectorAll('[data-finite-section]')].map(r=>[+r.getAttribute('x'),+r.getAttribute('width')])}});
  assert.equal(geometry.a[0],geometry.b[0]);assert.ok(geometry.b[1]>geometry.a[1]);assert.equal(geometry.rects[0][0]+geometry.rects[0][1],geometry.rects[1][0]);
  assert.equal(await cu.locator('[data-finite-zoom]').count(),2);const ids=await lab.locator('[id]').evaluateAll(els=>els.map(el=>el.id));assert.equal(new Set(ids).size,ids.length);assert.ok(await lab.evaluate(e=>[...e.querySelectorAll('[id]')].every(i=>document.querySelectorAll('#'+CSS.escape(i.id)).length===1)));
  assert.ok(geometry.a[1]>=183&&geometry.a[1]<=281&&geometry.b[1]>=183&&geometry.b[1]<=281);
  assert.equal(await lab.locator('[data-contact-curve]').count(),4);
  await slider.focus();await p.keyboard.press('Home');assert.equal(await slider.inputValue(),'2');close(await get(cu,'conductance'),100);close(await get(cu,'flux-w-m2'),907.807774202,1e-5);
  if(locale==='es'&&width===1280)await cu.screenshot({path:out+'/copper-h100.png'});
  assert.ok(await get(cu,'flux-w-m2')<q0);assert.notEqual(await cu.locator('[data-finite-profile=object]').getAttribute('points'),oldLine);assert.notEqual(await lab.locator('[data-contact-curve=flux-copper]').getAttribute('points'),oldCurve);
  await p.keyboard.press('End');close(await get(cu,'conductance'),10000);close(await get(cu,'skin-interface-c'),22.921940987);close(await get(cu,'object-interface-c'),22.286018094);assert.ok(await get(cu,'flux-w-m2')>q0);
  if(locale==='es'&&width===1280)await cu.screenshot({path:out+'/copper-h10000.png'});
  await time.focus();await p.keyboard.press('End');assert.equal(await time.inputValue(),'2');close(await get(wood,'energy-j-m2'),5240.401480313,1e-5);close(await get(cu,'energy-j-m2'),16872.275585758,1e-5);
  await slider.fill('3');await time.fill('1');
  const layout=await lab.evaluate(e=>({page:document.documentElement.scrollWidth-innerWidth,section:e.scrollWidth-e.clientWidth,canvas:e.querySelectorAll('canvas').length,targets:[...e.querySelectorAll('button,input')].map(i=>i.getBoundingClientRect().height)}));assert.ok(layout.page<=1&&layout.section<=1&&layout.canvas===0&&Math.min(...layout.targets)>=44,JSON.stringify(layout));assert.deepEqual(errors,[]);
  if(locale==='es'&&(width===1280||width===390||width===320)){
    const box=await lab.boundingBox();await p.setViewportSize({width,height:Math.ceil(Math.max(1000,box.height+200))});await lab.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await lab.screenshot({path:out+'/finite-'+width+'-es.png'});await p.setViewportSize({width,height:1000});}
  await lab.locator('[data-contact-mode="ideal"]').click();assert.equal(await lab.locator('input[type=range]').count(),1);close(await get(wood,'energy-j-m2'),initial);assert.equal(await lab.locator('[data-contact-curves]').count(),0);
  if(locale==='es'&&(width===1280||width===390)){const box=await lab.boundingBox();await p.setViewportSize({width,height:Math.ceil(Math.max(1000,box.height+200))});await lab.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await lab.screenshot({path:out+'/ideal-'+width+'-es.png'});}
  rows.push({width,locale,layout,geometry,idealRestored:true});await p.close();
 }
 const p=await b.newPage({viewport:{width:390,height:1000},javaScriptEnabled:false});await p.goto(base+'/es/projects/matter-engine#thermal-effusivity-lab',{waitUntil:'domcontentloaded'});const s=p.locator('#thermal-effusivity-lab');assert.equal(await s.locator('input:visible,button:visible').count(),0);assert.equal(await s.locator('svg:visible').count(),2);assert.equal(await s.getAttribute('data-effusivity-mode'),'ideal');await p.close();
 fs.writeFileSync(out+'/results.json',JSON.stringify({rows,noJS:true},null,2));console.log(rows);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
