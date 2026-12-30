/* eslint-disable @typescript-eslint/no-require-imports -- actual browser witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.FINDER_TEST_URL||'http://127.0.0.1:3210',out=process.env.FINDER_TEST_OUT||'/tmp/finder-proof';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'],headless:true});
 const rows=[];
 for(const [width,locale] of [[1280,'en'],[768,'es'],[390,'es'],[320,'en']]){
  const p=await browser.newPage({viewport:{width,height:1000},isMobile:width<500,hasTouch:width<500,reducedMotion:'reduce',deviceScaleFactor:1});
  const es=locale==='es',errs=[],requests=[];p.on('pageerror',e=>errs.push(e.message));p.on('request',q=>requests.push(q.url()));
  await p.goto(base+'/'+locale+'/projects#experiment-index',{waitUntil:'domcontentloaded',timeout:45000});
  const s=p.getByRole('region',{name:es?'Encontrá un experimento.':'Find an experiment.'});await s.waitFor({state:'visible'});
  const q=s.getByRole('searchbox'),project=s.getByLabel(es?'Proyecto':'Project',{exact:true}),kind=s.getByLabel(es?'Tipo':'Type',{exact:true}),clear=s.getByRole('button',{name:es?'Limpiar':'Clear',exact:true}),status=s.getByRole('status');
  assert.match(await status.innerText(),/49/);assert(await clear.isDisabled());assert.equal(await s.locator('a:visible').count(),0);
  assert.equal(await s.locator('img').count(),0);assert.equal(requests.filter(x=>x.includes('/experiment-index/visual/')).length,0);
  const browse=s.getByRole('button',{name:es?/Explorar las 49 vistas/:/Browse all 49 previews/});await browse.click();assert.equal(await s.locator('a:visible').count(),49);assert.equal(await s.locator('img').count(),49);await s.locator('img').first().scrollIntoViewIfNeeded();await p.waitForFunction(()=>{const i=document.querySelector('[data-experiment-view="visual"] img');return i?.complete&&i.naturalWidth===320;});await s.screenshot({path:path.join(out,'all-'+width+'.png')});await clear.click();assert.equal(await s.locator('img').count(),0);assert.equal(await p.evaluate(()=>document.activeElement.type),'search');
  await q.focus();await q.fill(es?'CAUSTICAS':'cáusticas');assert.match(await status.innerText(),/1 result|1 resultado/);
  assert.equal(await s.locator('a:visible').count(),1);assert.match(await s.locator('a:visible').getAttribute('href'),/\/projects\/matter-engine\/light#caustic-lab$/);
  assert.equal(await p.evaluate(()=>document.activeElement.type),'search');
  await s.screenshot({path:path.join(out,'caustics-'+width+'.png')});
  const visual=s.getByRole('button',{name:'Visual',exact:true}),list=s.getByRole('button',{name:es?'Lista':'List',exact:true});
  assert.equal(await visual.getAttribute('aria-pressed'),'true');
  assert.equal(await s.locator('[data-preview-scope="experiment"] img').count(),1);
  await p.waitForFunction(()=>{const i=document.querySelector('[data-experiment-view="visual"] img');return i?.complete&&i.naturalWidth>0;});
  const before=await s.locator('a:visible').evaluateAll(xs=>xs.map(x=>x.getAttribute('href')));
  const beforeStatus=await status.innerText();
  await list.click();assert.equal(await list.getAttribute('aria-pressed'),'true');assert.equal(await s.locator('img').count(),0);
  assert.deepEqual(await s.locator('a:visible').evaluateAll(xs=>xs.map(x=>x.getAttribute('href'))),before);assert.equal(await status.innerText(),beforeStatus);
  assert.equal(await q.inputValue(),es?'CAUSTICAS':'cáusticas');
  await visual.click();assert.equal(await visual.getAttribute('aria-pressed'),'true');assert.equal(await s.locator('img').count(),1);
  await project.selectOption('wiel');assert.equal(await s.locator('a:visible').count(),0);assert.match(await status.innerText(),/0/);
  await q.fill('wiel FIFO');assert.equal(await s.locator('a:visible').count(),1);assert.match(await s.locator('a:visible').getAttribute('href'),/\/projects\/wiel#queue-lab$/);
  await clear.click();assert.match(await status.innerText(),/49/);assert(await clear.isDisabled());assert.equal(await s.locator('img').count(),0);
  await kind.selectOption('watch');assert.equal(await s.locator('a:visible').count(),2);
  await project.selectOption('documentary-engine');assert.equal(await s.locator('a:visible').count(),1);assert.match(await s.locator('a:visible').getAttribute('href'),/\/projects\/documentary-engine#product-demo$/);
  await clear.click();await q.fill('zzzzzzz-no-match');assert.equal(await s.locator('a:visible').count(),0);assert.match(await status.innerText(),/0/);
  await clear.click();await q.fill('focus');assert(await s.locator('a:visible').count()>=2);await s.screenshot({path:path.join(out,'focus-'+width+'.png')});
  const layout=await s.evaluate(e=>({page:document.documentElement.scrollWidth-innerWidth,component:e.scrollWidth-e.clientWidth,targets:[...e.querySelectorAll('input,button,select')].map(x=>x.getBoundingClientRect().height),canvases:e.querySelectorAll('canvas').length}));assert(layout.page<=1&&layout.component<=1,JSON.stringify(layout));assert(layout.targets.every(x=>x>=44),JSON.stringify(layout));assert.equal(layout.canvases,0);assert.equal(errs.length,0,errs.join(';'));
  // Keyboard navigation, native links remain ordinary routes.
  await q.focus();await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.tagName),'SELECT');
  await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.tagName),'SELECT');
  await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.tagName),'BUTTON');
  await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.textContent),'Visual');
  await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.textContent),es?'Lista':'List');
  await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.tagName),'A');
  rows.push({width,locale,layout,errs,requests:requests.length});await p.close();
 }
 const all=[];
 for(const locale of ['en','es']){
  const p=await browser.newPage({javaScriptEnabled:false,reducedMotion:'reduce',viewport:{width:390,height:900}});await p.goto(base+'/'+locale+'/projects',{waitUntil:'domcontentloaded'});
  const d=p.locator('#experiment-index details');await d.locator('summary').focus();await p.keyboard.press('Space');assert.equal(await d.locator('a:visible').count(),49);
  assert.equal(await p.getByRole('search',{name:locale==='es'?'Buscar en el archivo de experimentos':'Search the experiment archive'}).count(),0);
  const links=await d.locator('a').evaluateAll(xs=>xs.map(x=>x.href));const routes=new Map();
  links.forEach(l=>{const u=new URL(l);const id=u.hash.slice(1);u.hash='';if(!routes.has(u.href))routes.set(u.href,[]);routes.get(u.href).push(id)});
  for(const [url,anchors] of routes){await p.goto(url,{waitUntil:'domcontentloaded'});for(const id of anchors){assert.equal(await p.locator('[id="'+id+'"]').count(),1,locale+' '+id);all.push(locale+' '+url+'#'+id)}}
  await p.close();
 }
 const fail=await browser.newPage({viewport:{width:390,height:900},reducedMotion:'reduce'});
 await fail.route('**/experiment-index/visual/caustic-lab.webp',r=>r.abort());await fail.goto(base+'/es/projects#experiment-index',{waitUntil:'domcontentloaded'});const f=fail.getByRole('region',{name:'Encontrá un experimento.'});await f.getByRole('searchbox').fill('cáusticas');await f.getByText('Vista previa no disponible',{exact:true}).waitFor();assert.match(await f.locator('a:visible').getAttribute('href'),/caustic-lab$/);await fail.close();
 await browser.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({rows,anchors:all},null,2));console.log({rows,anchors:all.length});
})().catch(e=>{console.error(e);process.exit(1)});
