/* eslint-disable @typescript-eslint/no-require-imports -- explicit browser witness */
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const base=process.env.QUEUE_TEST_URL||'http://127.0.0.1:3210',out=process.env.QUEUE_TEST_OUT||'/tmp/wiel-flow-proof';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'],headless:true});
 const results=[];
 for(const [width,locale] of [[1280,'en'],[390,'es'],[320,'en']]){
  const es=locale==='es',p=await browser.newPage({viewport:{width,height:1100},isMobile:width<500,hasTouch:width<500,reducedMotion:'reduce',deviceScaleFactor:1});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(base+'/'+locale+'/projects/wiel',{waitUntil:'domcontentloaded',timeout:45000});
  const s=p.locator('#queue-lab'),slider=s.getByRole('slider');
  await s.getByRole('button',{name:es?'Ver flujo por evento':'View event flow',exact:true}).click();
  assert.equal(await s.locator('[data-event-flow]').count(),2);
  const pathRecords=async()=>s.locator('[data-event-flow]').evaluateAll(els=>els.map(e=>[...e.querySelectorAll('[data-flow-path]')].map(q=>({id:q.dataset.flowPath,from:q.dataset.flowFrom,to:q.dataset.flowTo,fp:q.dataset.flowFromPosition,tp:q.dataset.flowToPosition}))));
  let a=await pathRecords();assert.deepEqual(a.map(r=>r.length),[7,7]);
  assert.deepEqual(a[0].filter(x=>x.to==='filled').map(x=>x.id),['Y:01','Y:02','Y:03','B:01']);
  assert.deepEqual(a[1].filter(x=>x.to==='filled').map(x=>x.id),['A:01','A:02','A:03','A:04']);
  await s.locator('[data-event-flow]').first().scrollIntoViewIfNeeded();
  await p.screenshot({path:path.join(out,'flow-final-'+width+'.png')});
  const viewport=s.locator('[data-event-flow]').first().getByRole('region');
  const overflow=await viewport.evaluate(e=>e.scrollWidth-e.clientWidth);
  if(overflow>1){await viewport.focus();assert(await viewport.evaluate(e=>document.activeElement===e));await p.keyboard.press('End');await viewport.evaluate(e=>e.scrollLeft=e.scrollWidth-e.clientWidth);assert(await viewport.evaluate(e=>e.scrollLeft>0));await p.screenshot({path:path.join(out,'flow-destinations-'+width+'.png')});}
  if(width===390)assert(overflow<=1,'390px should show both flow destinations without horizontal clipping');
  await slider.fill('2');a=await pathRecords();assert.deepEqual(a.map(r=>r.length),[11,11]);
  assert.deepEqual(a[0].filter(x=>x.to==='cancelled').map(x=>x.id),['A:01','A:02','A:03','A:04']);
  assert.deepEqual(a[1].filter(x=>x.to==='cancelled').map(x=>x.id),['B:01','B:02','B:03','B:04']);
  for(const step of [0,1,2,3]){await slider.fill(String(step));for(const r of await pathRecords()){assert.equal(new Set(r.map(x=>x.id)).size,r.length);assert(r.every(x=>x.from==='arriving'?x.fp===undefined:x.fp!==undefined));assert(r.every(x=>x.to==='resting'?x.tp!==undefined:x.tp===undefined));if(step===1)assert(r.every(x=>x.fp===x.tp&&x.to==='resting'));}}
  await s.getByRole('button',{name:es?'Secuencia parcial':'Partial-fill sequence',exact:true}).click();await slider.fill('4');
  a=await pathRecords();assert.deepEqual(a[0].filter(x=>x.from==='arriving').map(x=>x.id),['D:01','D:02','D:03','D:04']);
  await slider.fill('9');a=await pathRecords();assert.deepEqual(a[0].filter(x=>x.to==='filled').map(x=>x.id),['D:02','D:03','D:04']);assert.equal(a[0].length,3);
  await s.getByRole('button',{name:es?'Ocultar identidades':'Hide identities',exact:true}).click();
  for(const step of [0,4,9]){await slider.fill(String(step));assert.equal(await s.locator('[data-event-flow],[data-flow-unit],[data-flow-path],[data-lifecycle-unit]').count(),0);
   const leak=await s.evaluate(e=>({text:e.innerText,attrs:[...e.querySelectorAll('[aria-label],[title]')].map(x=>(x.getAttribute('aria-label')||'')+' '+(x.getAttribute('title')||'')).join(' ')}));assert(!/[A-Z]:[0-9]{2}/.test(leak.text+' '+leak.attrs))}
  await s.getByRole('button',{name:es?'Revelar identidades':'Reveal identities',exact:true}).click();
  await s.getByRole('button',{name:es?'Ver tabla histórica':'View history table',exact:true}).click();assert.equal(await s.locator('[data-event-flow]').count(),0);assert.equal(await s.locator('[data-lifecycle-unit]').count(),35);
  const layout=await s.evaluate(e=>({page:document.documentElement.scrollWidth-innerWidth,component:e.scrollWidth-e.clientWidth,controls:[...e.querySelectorAll('button,input')].map(x=>x.getBoundingClientRect().height)}));assert(layout.page<=1&&layout.component<=1);assert(layout.controls.every(x=>x>=44));assert.deepEqual(errors,[]);
  results.push({width,locale,pathsValidated:true,layout});await p.close();
 }
 await browser.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));console.log(results);
})().catch(e=>{console.error(e);process.exit(1)});
