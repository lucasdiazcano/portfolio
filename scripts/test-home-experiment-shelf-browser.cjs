/* eslint-disable @typescript-eslint/no-require-imports -- local production Chromium witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const base=process.env.HOME_SHELF_TEST_URL||'http://127.0.0.1:3312',out=process.env.HOME_SHELF_TEST_OUT||'/tmp/home-shelf-browser';fs.mkdirSync(out,{recursive:true});
const cases=[['documentary-engine','film-scale-lab'],['wiel','depth-counterfactual'],['matter-engine/materials','photoelastic-disk-lab'],['spatial-asset-engine','scene-linear-relight']];
const before=process.env.HOME_SHELF_BASELINE?JSON.parse(fs.readFileSync(process.env.HOME_SHELF_BASELINE,'utf8')):null;
const stable=ids=>ids.filter(id=>!/^_[RS]_/.test(id));
(async()=>{
 const manifestContext={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../.next/server/app/[locale]/page_client-reference-manifest.js'),'utf8'),manifestContext);
 const modules=Object.keys(Object.values(manifestContext.__RSC_MANIFEST)[0].clientModules);
 assert(!modules.some(m=>/HomeExperimentShelf|PhotoelasticDiskLab|SceneLinearRelight|FilmScaleLab|WielDepth|ExperimentFinder/.test(m)));
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});const rows=[];
 for(const [width,locale] of [[1280,'en'],[1280,'es'],[390,'en'],[390,'es'],[320,'en'],[320,'es']]){
  const p=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce',deviceScaleFactor:1}),errors=[],requests=[],scripts=new Map(),cdp=await p.context().newCDPSession(p);
  p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>localStorage.setItem('observable.graphics','static'));await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
  cdp.on('Network.requestWillBeSent',e=>{requests.push({url:e.request.url,headers:e.request.headers});if(/\/_next\/static\/.*\.js(?:\?|$)/.test(e.request.url))scripts.set(e.requestId,{url:e.request.url})});
  cdp.on('Network.loadingFinished',e=>{if(scripts.has(e.requestId))scripts.get(e.requestId).transfer=e.encodedDataLength});
  await p.goto(base+'/'+locale,{waitUntil:'load'});await p.waitForTimeout(600);
  const initial=[...scripts.values()],initialTransfer=initial.reduce((sum,e)=>sum+(e.transfer||0),0);
  const shelf=p.locator('#home-experiment-shelf'),cards=shelf.locator('li');
  assert.equal(await cards.count(),4);assert.equal(await shelf.locator('a').count(),5);
  const anchors=await p.evaluate(()=>[...document.querySelectorAll('main [id]')].map(e=>e.id)),expectedOld=before?.find(x=>x.width===width&&x.locale===locale);
  if(expectedOld)assert.deepEqual(stable(anchors.filter(id=>!id.startsWith('home-experiment-shelf'))),stable(expectedOld.anchors));
  assert(await shelf.evaluate(e=>e.parentElement.id==='projects'&&e.nextElementSibling?.hasAttribute('data-atlas-active')));
  for(let i=0;i<cases.length;i++){
   const [route,anchor]=cases[i],card=cards.nth(i),a=card.locator('a'),img=card.locator('img');
   assert.equal(await a.getAttribute('href'),`/${locale}/projects/${route}#${anchor}`);
   assert.equal(await img.getAttribute('width'),'320');assert.equal(await img.getAttribute('height'),'180');
   assert.equal(await img.getAttribute('loading'),'lazy');assert.equal(await img.getAttribute('decoding'),'async');assert((await img.getAttribute('alt')).length>8);
  }
  assert.match(await cards.nth(1).innerText(),locale==='es'?/sintético.*Sin operaciones reales/s:/synthetic.*No real trades/s);
  assert.equal(await shelf.locator('header a').getAttribute('href'),`/${locale}/projects#experiment-index`);
  // All four lazy local previews are actual exact 320x180 evidence and only
  // after scrolling. Other original home links may prefetch; isolate the
  // period AFTER the shelf is fully visible and prior requests settle.
  const box=await shelf.boundingBox();await p.setViewportSize({width,height:Math.ceil(Math.max(1000,box.height+180))});
  await shelf.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
  for(const img of await shelf.locator('img').all()){await img.evaluate(x=>x.decode());assert.deepEqual(await img.evaluate(x=>[x.naturalWidth,x.naturalHeight]),[320,180])}
  await p.waitForTimeout(800);const hoverStart=requests.length;
  for(const link of await shelf.locator('a').all()){await link.hover();await p.waitForTimeout(140)}
  await p.waitForTimeout(300);
  const hoverRsc=requests.slice(hoverStart).filter(r=>r.url.includes('/projects')&&(r.url.includes('_rsc=')||Object.keys(r.headers).some(h=>h.toLowerCase().includes('router-prefetch'))));
  assert.deepEqual(hoverRsc,[],JSON.stringify(hoverRsc));
  const layout=await shelf.evaluate(e=>({pageOverflow:document.documentElement.scrollWidth-innerWidth,shelfOverflow:e.scrollWidth-e.clientWidth,targets:[...e.querySelectorAll('a')].map(a=>[a.getBoundingClientRect().width,a.getBoundingClientRect().height]),canvases:e.querySelectorAll('canvas').length,cols:getComputedStyle(e.querySelector('ul')).gridTemplateColumns}));
  assert(layout.pageOverflow<=1&&layout.shelfOverflow<=1&&layout.targets.every(a=>a[0]>=44&&a[1]>=44),JSON.stringify(layout));assert.equal(layout.canvases,0);
  await shelf.locator('a').first().focus();assert(await shelf.locator('a').first().evaluate(a=>getComputedStyle(a).outlineStyle!=='none'));
  await shelf.locator('a').first().blur();await p.mouse.move(1,1);await shelf.screenshot({path:`${out}/shelf-${width}-${locale}.png`});
  assert.deepEqual(errors,[]);
  rows.push({width,locale,layout,initialScripts:initial.length,initialTransfer,hoverPrefetch:0,requests:requests.filter(r=>r.url.includes('/projects')).length});
  await p.close();
 }
 // Native no-JavaScript link navigation through the actual home shelf.
 for(const locale of ['en','es']){
  const p=await browser.newPage({viewport:{width:320,height:900},javaScriptEnabled:false,reducedMotion:'reduce'});
  for(const [route,anchor] of [...cases,['','experiment-index']]){
   await p.goto(base+'/'+locale,{waitUntil:'domcontentloaded'});const shelf=p.locator('#home-experiment-shelf');
   const a=route?shelf.locator(`[data-home-experiment="${anchor}"] a`):shelf.locator('header a');
   await a.scrollIntoViewIfNeeded();const expected=`/${locale}/projects${route?'/'+route:''}#${anchor}`;assert.equal(await a.getAttribute('href'),expected);
   await Promise.all([p.waitForURL(base+expected),a.click()]);
   const target=p.locator('#'+anchor);assert.equal(await target.count(),1);
   await p.waitForFunction(id=>{const e=document.getElementById(id),r=e?.getBoundingClientRect();return r&&r.bottom>0&&r.top<innerHeight},anchor);
  }
  await p.close();
 }
 await browser.close();fs.writeFileSync(out+'/results.json',JSON.stringify({rows,modules},null,2));console.log(JSON.stringify({rows,nativeLinks:10,modules:modules.length}));
})().catch(e=>{console.error(e);process.exit(1)});
