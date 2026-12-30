/* eslint-disable @typescript-eslint/no-require-imports -- production browser witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.FEATURE_TEST_URL||'http://127.0.0.1:3262',out=process.env.FEATURE_TEST_OUT||'/tmp/feature-browser';
fs.mkdirSync(out,{recursive:true});
const labels={'15':21884,'30':9109,'60':2560,'90':2149,'boundary':104,'clay':0};
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});const rows=[];
try{
 for(const width of [1280,768,390,320])for(const locale of ['en','es']){
  const p=await b.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});await p.addInitScript(()=>localStorage.setItem('observable.graphics','static'));
  const errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().includes('/observable/feature-edges/'))requests.push(r.url())});
  await p.goto(base+'/'+locale+'/projects/spatial-asset-engine#feature-edge-lab',{waitUntil:'domcontentloaded'});
  const s=p.locator('#feature-edge-lab');await s.waitFor(); await s.scrollIntoViewIfNeeded();
  await p.waitForFunction(()=>[...document.querySelectorAll('#feature-edge-lab img')].every(i=>i.complete&&i.naturalWidth===720));
  assert.equal(await s.getAttribute('data-feature-mode'),'30');assert.equal(await s.getAttribute('data-feature-count'),'9109');
  assert.equal(new Set(requests).size,2);
  for(const mode of ['15','60','90','boundary','clay','30']){
    const button=s.locator('[data-feature-choice="'+mode+'"]');await button.focus();await p.keyboard.press('Enter');
    await p.waitForFunction(mode=>document.querySelector('#feature-edge-lab').dataset.featureMode===mode&&document.querySelector('#feature-edge-lab img[src$="'+mode+'.webp"]')?.complete,mode);
    assert.equal(await s.getAttribute('data-feature-count'),String(labels[mode]));assert.equal(await button.getAttribute('aria-pressed'),'true');
  }
  let layout=await s.evaluate(e=>({page:document.documentElement.scrollWidth-innerWidth,excess:e.scrollWidth-e.clientWidth,canvas:e.querySelectorAll('canvas').length,targets:[...e.querySelectorAll('button')].map(x=>x.getBoundingClientRect().height)}));
  assert.ok(layout.page<=1&&layout.excess<=1&&layout.canvas===0&&Math.min(...layout.targets)>=44,JSON.stringify(layout));assert.equal(errors.length,0,errors.join(';'));
  if(locale==='es'&&(width===1280||width===390)){const rect=await s.boundingBox();await p.setViewportSize({width,height:Math.ceil(Math.max(1000,rect.height+200))});await s.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await s.screenshot({path:out+'/full-'+width+'-'+locale+'.png'});}
  await s.evaluate(e=>e.scrollIntoView({block:'start',behavior:'instant'}));await p.screenshot({path:out+'/viewport-'+width+'-'+locale+'.png'});
  rows.push({width,locale,layout,requests:new Set(requests).size});await p.close();
 }
 const nojs=await b.newPage({viewport:{width:390,height:1000},javaScriptEnabled:false});await nojs.goto(base+'/es/projects/spatial-asset-engine#feature-edge-lab',{waitUntil:'domcontentloaded'});const n=nojs.locator('#feature-edge-lab');assert.equal(await n.locator('button:visible').count(),0);assert.equal(await n.locator('img').count(),2);await nojs.close();
 const fail=await b.newPage({viewport:{width:390,height:1000},reducedMotion:'reduce'});await fail.addInitScript(()=>localStorage.setItem('observable.graphics','static'));await fail.route('**/feature-edges/60.webp',r=>r.abort());await fail.goto(base+'/en/projects/spatial-asset-engine#feature-edge-lab',{waitUntil:'domcontentloaded'});const f=fail.locator('#feature-edge-lab');await f.locator('[data-feature-choice="60"]').click();await f.getByRole('alert').waitFor();assert.equal(await f.getAttribute('data-feature-mode'),'30');await fail.unroute('**/feature-edges/60.webp');await f.getByRole('button',{name:'Retry'}).click();await fail.waitForFunction(()=>document.querySelector('#feature-edge-lab').dataset.featureMode==='60');await fail.close();
 fs.writeFileSync(out+'/results.json',JSON.stringify({rows,noJS:true,failureRecovery:true},null,2));console.log(rows);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
