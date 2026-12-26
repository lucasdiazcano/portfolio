/* eslint-disable @typescript-eslint/no-require-imports -- explicit browser witness */
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const base=process.env.QUEUE_TEST_URL||'http://127.0.0.1:3210',out=process.env.QUEUE_TEST_OUT||'/tmp/wiel-queue-proof';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'],headless:true});
 const rows=[];
 for(const [width,locale] of [[1280,'en'],[390,'es'],[320,'en']]){
  const p=await browser.newPage({viewport:{width,height:1000},isMobile:width<500,hasTouch:width<500,reducedMotion:'reduce',deviceScaleFactor:1});
  const errs=[],requests=[];p.on('pageerror',e=>errs.push(e.message));p.on('request',q=>{if(q.url().includes('/api/'))requests.push(q.url())});
  const es=locale==='es';await p.goto(base+'/'+locale+'/projects/wiel',{waitUntil:'domcontentloaded',timeout:45000});
  const s=p.locator('#queue-lab');
  // Verify native case navigation anchor leaves room for sticky header.
  await p.locator('#case-journey a[href="#queue-lab"]').click();
  await p.waitForFunction(()=>location.hash==='#queue-lab');
  const top=await s.evaluate(e=>e.getBoundingClientRect().top);assert(top>=(width<=680?8:64),JSON.stringify({width,top}));
  const targets=()=>s.locator('[data-target-filled]').evaluateAll(xs=>xs.map(x=>Number(x.dataset.targetFilled)));
  assert.deepEqual(await targets(),[3,0]);assert.deepEqual(await s.locator('[data-executed-order]').evaluateAll(xs=>xs.map(x=>x.dataset.executedOrder)),['Y','Y','Y','B','A','A','A','A']);assert.equal(await s.locator('[data-state=resting]').count()+await s.locator('[data-state=target]').count(),6);
  await p.setViewportSize({width,height:2400});await s.evaluate(e=>e.scrollIntoView({block:'start'}));await s.screenshot({path:path.join(out,'divergence-'+width+'.png')});
  await p.setViewportSize({width,height:1000});
  await s.getByRole('button',{name:es?'Ocultar identidades':'Hide identities',exact:true}).click();assert.deepEqual(await targets(),[]);assert.equal(await s.locator('[data-order]').count(),0);assert.equal(await s.locator('[data-executed-order]').count(),0);
  await s.screenshot({path:path.join(out,'hidden-'+width+'.png')});
  await s.getByRole('button',{name:es?'Revelar identidades':'Reveal identities',exact:true}).click();assert.deepEqual(await targets(),[3,0]);
  const slider=s.getByRole('slider');await slider.focus();await p.keyboard.press('Home');assert.equal(await s.getAttribute('data-queue-step'),'0');assert.deepEqual(await targets(),[0,0]);
  await p.keyboard.press('ArrowRight');assert.equal(await s.getAttribute('data-queue-step'),'1');assert.deepEqual(await targets(),[0,0]);
  await p.keyboard.press('End');assert.deepEqual(await targets(),[3,0]);
  await s.getByRole('button',{name:es?'Secuencia parcial':'Partial-fill sequence',exact:true}).click();assert.equal(await s.getAttribute('data-queue-mode'),'extended');assert.deepEqual(await targets(),[0]);
  await slider.focus();await p.keyboard.press('End');assert.deepEqual(await targets(),[9]);assert.equal(await s.getAttribute('data-queue-step'),'9');
  await s.screenshot({path:path.join(out,'partial-'+width+'.png')});
  // The lifecycle is a causal prefix; no not-yet-submitted units or event columns.
  assert.equal(await s.locator('[data-lifecycle-unit]').count(),35);assert.equal(await s.locator('thead th[scope=col]').count(),11);assert.equal(await s.locator('[data-queue-unallocated]').getAttribute('data-queue-unallocated'),'7');assert.equal(await s.locator('td[data-life-state=filled]').count(),30);assert.equal(await s.locator('td[data-life-state=cancelled]').count(),5);
  const region=s.locator('[data-lifecycle-scroll]');await region.focus();assert(await region.evaluate(e=>document.activeElement===e));const beforeScroll=await region.evaluate(e=>({h:e.scrollHeight-e.clientHeight,w:e.scrollWidth-e.clientWidth,font:parseFloat(getComputedStyle(e.querySelector('td')).fontSize),y:e.scrollTop,x:e.scrollLeft}));assert(beforeScroll.font>=10.5);if(beforeScroll.h>1){await p.keyboard.press('PageDown');await p.waitForFunction(()=>document.activeElement.scrollTop>0);}if(beforeScroll.w>1){await p.keyboard.press('ArrowRight');await p.waitForFunction(()=>document.activeElement.scrollLeft>0);}
  for(const i of [0,3,4,6]){await slider.fill(String(i));assert.equal(await s.locator('thead th[scope=col]').count(),i+2);assert.equal(await s.locator('[data-lifecycle-unit^="D:"]').count(),i>=4?4:0);const tape=s.locator(`[aria-label="${es?'Eventos sintéticos':'Synthetic event tape'}"] button`);for(let j=i+1;j<10;j++)assert.equal(await tape.nth(j).locator('strong').innerText(),'—');}
  await s.getByRole('button',{name:es?'Ocultar identidades':'Hide identities',exact:true}).click();
  for(const i of [0,3,4,6,9]){await slider.fill(String(i));assert.equal(await s.getAttribute('data-queue-reveal'),'false');assert.equal(await s.locator('[data-order],[data-executed-order],[data-lifecycle-unit],[data-target-filled]').count(),0);assert.equal(await s.locator('[data-lifecycle-step]').count(),0);const leak=await s.evaluate(e=>({text:e.innerText,attrs:[...e.querySelectorAll('[aria-label],[title]')].map(x=>(x.getAttribute('aria-label')||'')+' '+(x.getAttribute('title')||'')).join(' ')}));assert(!/(?:Cancelar|Cancel|Entra|Arriving) [0-9]+ · [A-Z]|ORDER Y|ORDEN Y|[A-Z]:[0-9]{2}/.test(leak.text+' '+leak.attrs));}
  await s.getByRole('button',{name:es?'Dos colas':'Two queues',exact:true}).click();assert.deepEqual(await targets(),[]);assert.equal(await s.getAttribute('data-queue-reveal'),'false');assert.equal(await s.locator('[data-lifecycle-step]').count(),0);
  await s.getByRole('button',{name:es?'Revelar identidades':'Reveal identities',exact:true}).click();assert.deepEqual(await targets(),[3,0]);assert.equal(await s.locator('[data-lifecycle-unit]').count(),22);assert.equal(await s.locator('td[data-life-state=filled]').count(),8);assert.equal(await s.locator('td[data-life-state=cancelled]').count(),8);
  const layout=await s.evaluate(e=>({page:document.documentElement.scrollWidth-innerWidth,component:e.scrollWidth-e.clientWidth,targets:[...e.querySelectorAll('input,button')].map(x=>x.getBoundingClientRect().height),canvases:e.querySelectorAll('canvas').length}));assert(layout.page<=1&&layout.component<=1,JSON.stringify(layout));assert(layout.targets.every(x=>x>=44),JSON.stringify(layout));assert.equal(errs.length,0,errs.join(';'));assert.equal(layout.canvases,0);
  rows.push({width,locale,layout,errs,apiRequests:requests});await p.close();
 }
 const staticPage=await browser.newPage({javaScriptEnabled:false,viewport:{width:390,height:900}});await staticPage.goto(base+'/es/projects/wiel',{waitUntil:'domcontentloaded'});const s=staticPage.locator('#queue-lab');await s.waitFor({state:'attached'});assert.equal(await s.getAttribute('data-queue-step'),'3');assert.equal(await s.locator('[data-target-filled]').count(),2);await staticPage.close();await browser.close();
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2));console.log(rows)
})().catch(e=>{console.error(e);process.exit(1)});
