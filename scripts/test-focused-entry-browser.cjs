/* eslint-disable @typescript-eslint/no-require-imports -- actual production Chromium witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.FOCUSED_ENTRY_TEST_URL||'http://127.0.0.1:3396',out=process.env.FOCUSED_ENTRY_TEST_OUT||'/tmp/focused-entry-proof';fs.mkdirSync(out,{recursive:true});
const root='/projects/matter-engine',groups={fluids:['matter-live-lab','capillary-wave-lab','finite-depth-wave-lab','viscous-wave-lab','shallow-current-lab','rotating-water-lab'],heat:['heat-witness','lorenz-convection-lab','thermal-effusivity-lab','thermal-schlieren-lab','thermal-mirage-lab'],light:['metamerism-lab','caustic-lab','snell-window-lab','frustrated-tir-lab','poisson-spot-lab','coherence-lab'],materials:['thin-film-lab','photoelastic-disk-lab'],motion:['brownian-trap-lab','brownian-exposure','brownian-coupling-lab','doppler-acoustic-lab','plate-modes-lab']},anchors=Object.values(groups).flat(),expected=(l,a)=>'/'+l+root+'/'+Object.keys(groups).find(k=>groups[k].includes(a))+'#'+a;
const focusedUrl=u=>/\/projects\/matter-engine\/(?:explore|fluids|heat|light|materials|motion)(?:[?#]|$)/.test(u);
const settle=async p=>{await p.waitForLoadState('load');await p.waitForTimeout(700)};
async function setup(b,width,locale,js=true){
 const ctx=await b.newContext({viewport:{width,height:900},javaScriptEnabled:js,reducedMotion:'reduce',deviceScaleFactor:1});
 // Playwright routing disables HTTP cache for every page, including actual link-opened tabs.
 await ctx.route('**/*',r=>r.continue());if(js)await ctx.addInitScript(()=>{try{if(location.hostname==='127.0.0.1')localStorage.setItem('observable.graphics','static')}catch{}});
 const requests=[],errors=[];ctx.on('request',r=>{let p;try{p=r.frame().page()}catch{}requests.push({r,p})});ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
 const p=await ctx.newPage();return {ctx,p,requests,errors,width,locale};
}
async function inspectTransfer(requests,page,from=0){
 // Real browser performance entries avoid waiting on unrelated pending fetches.
 // HTTP cache is disabled at the context; navigation transfer includes response headers.
 return page.evaluate(()=>{
  const nav=performance.getEntriesByType('navigation')[0],resources=performance.getEntriesByType('resource');
  const scripts=resources.filter(e=>/\/_next\/static\/.*\.js(?:\?|$)/.test(e.name)),rsc=resources.filter(e=>e.name.includes('_rsc='));
  return {doc:nav?.transferSize||0,script:scripts.reduce((s,e)=>s+e.transferSize,0),rsc:rsc.reduce((s,e)=>s+e.transferSize,0),scripts:scripts.map(e=>[e.name,e.transferSize])};
 });
}
async function popupFrom(ctx,p,link,url,requests){
 const start=requests.length;
 const [pop]=await Promise.all([ctx.waitForEvent('page'),link.click({modifiers:['Control']})]);
 console.log('popup opened',url);
 await pop.waitForURL(base+url,{timeout:45000});await settle(pop);console.log('popup loaded',url);
 const m=await inspectTransfer(requests,pop,start);assert(m.doc>0&&m.script>0,JSON.stringify(m));return {pop,m};
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']}),results=[];
 try{
 for(const [width,locale] of [[1280,'es'],[390,'en'],[1280,'en'],[320,'es']]){
  const {ctx,p,requests,errors}=await setup(b,width,locale),es=locale==='es';console.log('start',width,locale);
  await p.goto(base+'/'+locale+'/projects#experiment-index',{waitUntil:'load',timeout:45000});
  const index=p.locator('#experiment-index'),finder=p.getByRole('region',{name:es?'Encontrá un experimento.':'Find an experiment.'}),search=finder.getByRole('searchbox');
  await finder.getByRole('button',{name:es?/Explorar las 51 vistas/:/Browse all 51 previews/}).click();
  console.log('finder ready');const hrefs=await finder.locator('a:visible').evaluateAll(as=>as.map(a=>a.getAttribute('href')));
  assert.equal(hrefs.length,51);assert.equal(new Set(hrefs).size,51);assert.equal(hrefs.filter(h=>h.startsWith('/'+locale+root+'/')).length,24);
  for(const a of anchors)assert(hrefs.includes(expected(locale,a)),a);
  const directory=index.locator('details');await directory.locator('summary').click();const dirs=await directory.locator('a').evaluateAll(as=>as.map(a=>a.getAttribute('href')));assert.deepEqual([...dirs].sort(),[...hrefs].sort());
  await index.getByRole('button',{name:/Matter Engine/}).click();
  const detail=index.locator('[data-selected="matter-engine"]');
  const matterLinks=await detail.locator('ul a').evaluateAll(as=>as.map(a=>a.getAttribute('href')));
  assert.equal(matterLinks.length,24);assert.deepEqual([...matterLinks].sort(),anchors.map(a=>expected(locale,a)).sort());
  const full=detail.locator('a[href="/'+locale+root+'"]');assert.equal(await full.count(),1);
  await search.fill(es?'cáusticas':'caustics');const found=finder.locator('a:visible').first();assert.equal(await found.getAttribute('href'),expected(locale,'caustic-lab'));
  await found.hover();await p.waitForTimeout(800);
  assert.equal(requests.filter(x=>focusedUrl(x.r.url())&&(x.r.url().includes('_rsc=')||x.r.resourceType()==='document')).length,0);
  // New tab is opened by the actual visible Finder link. Fresh document, cache disabled, all CSS/JS requested normally.
  console.log('preclick verified');const focused=await popupFrom(ctx,p,found,expected(locale,'caustic-lab'),requests);
  assert.equal(await focused.pop.locator('#caustic-lab').count(),1);assert.equal(await focused.pop.locator('[data-matter-topic="light"]').count(),1);assert.equal(await focused.pop.locator('#heat-witness').count(),0);await focused.pop.close();
  console.log('focused popup measured',focused.m.doc,focused.m.script);const baseline=await popupFrom(ctx,p,full,'/'+locale+root,requests);
  assert.equal(await baseline.pop.locator('#caustic-lab').count(),1);assert.equal(await baseline.pop.locator('#heat-witness').count(),1);await baseline.pop.close();
  console.log('full popup measured',baseline.m.doc,baseline.m.script);assert(focused.m.doc+focused.m.script<(baseline.m.doc+baseline.m.script)*.82,JSON.stringify({focused:focused.m,baseline:baseline.m}));
  // Real same-tab keyboard navigation as well.
  await found.focus();await p.evaluate(()=>performance.clearResourceTimings());let before=requests.length;await Promise.all([p.waitForURL(base+expected(locale,'caustic-lab')),p.keyboard.press('Enter')]);await p.locator('[data-matter-topic="light"]').waitFor();await p.waitForTimeout(650);
  const incremental=await inspectTransfer(requests,p,before);assert.equal(await p.locator('#caustic-lab').count(),1);assert.equal(await p.locator('#heat-witness').count(),0);
  console.log('keyboard click verified');await p.goto(base+'/'+locale+'#matter-engine',{waitUntil:'load'});const art=p.locator('#matter-engine'),shelf=p.locator('#home-experiment-shelf');
  const pick=shelf.locator('[data-home-experiment="photoelastic-disk-lab"] a');assert.equal(await pick.getAttribute('href'),expected(locale,'photoelastic-disk-lab'));
  const launch=art.locator('a[href="/'+locale+root+'/explore"]');assert.equal(await launch.count(),1);assert.equal(await art.locator('a[href="/'+locale+root+'"]').count(),1);assert.equal(await art.locator('a[href="https://lucasdiazcano.github.io/matter-engine/"]').count(),1);
  const showcase=art.locator('[data-matter-showcase]'),buttons=showcase.getByRole('group').getByRole('button');
  for(const [i,a] of ['capillary-wave-lab','caustic-lab','brownian-trap-lab'].entries()){await buttons.nth(i).click();assert.equal(await showcase.locator('figcaption a').getAttribute('href'),expected(locale,a))}
  await art.scrollIntoViewIfNeeded();const box=await art.boundingBox();await p.setViewportSize({width,height:Math.ceil(box.height+140)});await art.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await art.screenshot({path:out+'/home-matter-'+width+'-'+locale+'.png'});
  const dimensions=await art.evaluate(e=>({overflow:document.documentElement.scrollWidth-innerWidth,targets:[...e.querySelectorAll('a')].filter(a=>a.getBoundingClientRect().height>0).map(a=>[a.getBoundingClientRect().width,a.getBoundingClientRect().height])}));assert(dimensions.overflow<=1);assert(!errors.length,errors.join(';'));
  // Native home CTA and archive scientific link both deliver the intended focused route.
  await launch.click();await p.waitForURL(base+'/'+locale+root+'/explore');assert.equal(await p.locator('[data-matter-experiment]').count(),24);
  await p.goto(base+'/'+locale+'/projects#matter-engine',{waitUntil:'domcontentloaded'});const heat=p.locator('a[href="'+expected(locale,'heat-witness')+'"]').last();assert(await heat.count());await heat.click();await p.waitForURL(base+expected(locale,'heat-witness'));assert.equal(await p.locator('#heat-witness').count(),1);
  results.push({locale,width,focused:{doc:focused.m.doc,script:focused.m.script},legacy:{doc:baseline.m.doc,script:baseline.m.script},incremental:{script:incremental.script,rsc:incremental.rsc},dimensions});
  console.log(results.at(-1));await ctx.close();
 }
 // Actual native no-JS directory/shelf/showcase links, plus old direct fragments without redirects.
 for(const locale of ['es','en']){
  const {ctx,p,requests}=await setup(b,320,locale,false);
  await p.goto(base+'/'+locale+'/projects#experiment-index',{waitUntil:'domcontentloaded'});const directory=p.locator('#experiment-index details');await directory.locator('summary').click();const links=await directory.locator('a').evaluateAll(as=>as.map(a=>a.getAttribute('href')));assert.equal(links.length,51);
  for(const a of anchors)assert(links.includes(expected(locale,a)),a);
  const a=directory.locator('a[href="'+expected(locale,'caustic-lab')+'"]');await a.focus();let start=requests.length;await Promise.all([p.waitForURL(base+expected(locale,'caustic-lab')),p.keyboard.press('Enter')]);await settle(p);const focused=await inspectTransfer(requests,p,start);assert(focused.doc>0);assert.equal(await p.locator('#caustic-lab').count(),1);
  const legacyLink=p.locator('a[href="/'+locale+root+'#caustic-lab"]').first();start=requests.length;await legacyLink.click();await p.waitForURL(base+'/'+locale+root+'#caustic-lab');await settle(p);const legacy=await inspectTransfer(requests,p,start);assert(legacy.doc>focused.doc);for(const id of anchors)assert.equal(await p.locator('#'+id).count(),1);
  await p.goto(base+'/'+locale+'#matter-engine',{waitUntil:'domcontentloaded'});const art=p.locator('#matter-engine'),showcase=art.locator('[data-matter-showcase]');
  const hs=await showcase.locator('a').evaluateAll(as=>as.map(a=>a.getAttribute('href')));assert.deepEqual(hs,['capillary-wave-lab','caustic-lab','brownian-trap-lab'].map(id=>expected(locale,id)));
  const shelf=p.locator('#home-experiment-shelf [data-home-experiment="photoelastic-disk-lab"] a');await shelf.click();await p.waitForURL(base+expected(locale,'photoelastic-disk-lab'));assert.equal(await p.locator('#photoelastic-disk-lab').count(),1);
  results.push({locale,noJS:true,focusedDoc:focused.doc,legacyDoc:legacy.doc});await ctx.close();
 }
 fs.writeFileSync(out+'/results.json',JSON.stringify(results,null,2));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
