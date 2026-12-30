/* eslint-disable @typescript-eslint/no-require-imports -- native production Chromium witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),zlib=require('node:zlib');
const base=process.env.MATTER_TOPIC_TEST_URL||'http://127.0.0.1:3394',out=process.env.MATTER_TOPIC_TEST_OUT||'/tmp/matter-topic-proof';
fs.mkdirSync(out,{recursive:true});
const root='/projects/matter-engine',groups={
 fluids:{ids:['matter-live-lab','capillary-wave-lab','finite-depth-wave-lab','viscous-wave-lab','shallow-current-lab','rotating-water-lab'],modules:['MatterLiveLab','CapillaryWaveLab','ShallowCurrentLab','RotatingWaterLab']},
 heat:{ids:['heat-witness','lorenz-convection-lab','thermal-effusivity-lab','thermal-schlieren-lab','thermal-mirage-lab'],modules:['HeatWitness','LorenzConvectionLab','ThermalEffusivityLab','ThermalSchlierenLab','ThermalMirageLab']},
 light:{ids:['metamerism-lab','caustic-lab','moving-caustic-lab','snell-window-lab','frustrated-tir-lab','poisson-spot-lab','coherence-lab'],modules:['MetamerismLab','CausticLab','MovingCausticLab','SnellWindowLab','FrustratedTirLab','PoissonSpotLab','PoissonCoherenceLab']},
 materials:{ids:['thin-film-lab','film-leveling-lab','photoelastic-disk-lab','photoelastic-contact-lab'],modules:['ThinFilmLab','FilmLevelingLab','PhotoelasticContactLab']},
 motion:{ids:['brownian-trap-lab','brownian-exposure','brownian-coupling-lab','doppler-acoustic-lab','doppler-audition-lab','plate-modes-lab'],modules:['BrownianTrapLab','BrownianCouplingLab','DopplerAcousticLab','DopplerAuditionLab','PlateModesLab']}
},allIds=Object.values(groups).flatMap(g=>g.ids),allModules=Object.values(groups).flatMap(g=>g.modules),routeIds=['full','explore',...Object.keys(groups)];
const route=r=>root+(r==='full'?'':'/'+r),manifest=r=>{const c={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../.next/server/app/[locale]/projects/matter-engine',r==='full'?'':r,'page_client-reference-manifest.js'),'utf8'),c);return Object.keys(Object.values(c.__RSC_MANIFEST)[0].clientModules)};
const canon=(l,r)=>'https://www.lucasdiazcano.com/'+l+route(r);
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']}),rows=[];
 try{
 for(const r of routeIds){
  const expected=r==='full'?allIds:r==='explore'?[]:groups[r].ids,modules=manifest(r);
  for(const name of allModules)assert.equal(modules.some(m=>m.endsWith('/'+name+'.tsx')),r==='full'||r!=='explore'&&groups[r].modules.includes(name),r+' '+name);
  for(const [locale,width] of [['es',1280],['en',390],['en',1280],['es',320]]){
   const p=await b.newPage({viewport:{width,height:900},reducedMotion:'reduce',deviceScaleFactor:1}),session=await p.context().newCDPSession(p),requests=new Map(),errors=[];
   await p.addInitScript(()=>localStorage.setItem('observable.graphics','static'));
   await session.send('Network.enable');await session.send('Network.setCacheDisabled',{cacheDisabled:true});session.on('Network.requestWillBeSent',e=>{if(e.request.url.match(/\/_next\/static\/.*\.js(?:\?|$)/)||e.type==='Document'||e.request.url.includes('_rsc='))requests.set(e.requestId,{url:e.request.url,type:e.type,initiator:e.initiator.type})});session.on('Network.loadingFinished',e=>{if(requests.has(e.requestId))requests.get(e.requestId).transfer=e.encodedDataLength;});
   p.on('pageerror',e=>errors.push(e.message));const url=base+'/'+locale+route(r);
   const response=await p.goto(url,{waitUntil:'load',timeout:60000});assert.equal(response.status(),200);await p.waitForTimeout(650);
   const html=await p.request.get(url);const body=await html.body();
   const facts=await p.evaluate(ids=>({
    main:[...document.querySelectorAll('main [id]')].map(e=>e.id),
    known:ids.filter(id=>document.getElementById(id)),h1:document.querySelector('main h1')?.innerText,
    h1Count:document.querySelectorAll('main h1').length,lang:document.documentElement.lang,canvases:document.querySelectorAll('main canvas').length,
    buttons:document.querySelectorAll('main button').length,images:document.querySelectorAll('main img').length,
    overflow:document.documentElement.scrollWidth-innerWidth,canonical:document.querySelector('link[rel=canonical]')?.href,
    alt:[...document.querySelectorAll('link[rel=alternate][hreflang]')].map(e=>[e.hreflang,e.href]),og:document.querySelector('meta[property="og:url"]')?.content,
    declared:[...document.querySelectorAll('script[src]')].map(e=>e.src).filter(u=>u.includes('/_next/static/')),
    invalidLocal:[...document.querySelectorAll('main a[href^="#"]')].map(e=>e.getAttribute('href').slice(1)).filter(id=>id&&!document.getElementById(id))
   }),allIds);
   assert.equal(facts.h1Count,1);assert.equal(facts.lang,locale);assert(facts.overflow<=1,JSON.stringify({r,locale,width,overflow:facts.overflow}));assert.deepEqual([...facts.known].sort(),[...expected].sort());
   assert.equal(facts.canonical,canon(locale,r));assert.equal(facts.og,canon(locale,r));for(const l of ['en','es'])assert(facts.alt.some(([x,u])=>x===l&&u===canon(l,r)));assert.equal(facts.invalidLocal.length,0,JSON.stringify(facts.invalidLocal));
   for(const id of expected)assert.equal(await p.locator('[id="'+id+'"]').count(),1);
   const reqs=[...requests.values()],scriptRequests=reqs.filter(x=>x.url.match(/\/_next\/static\/.*\.js(?:\?|$)/));
   const scripts=[];
   for(const u of new Set(scriptRequests.map(x=>x.url))){const a=await p.request.get(u),bytes=await a.body();assert(a.ok());scripts.push({url:u,decoded:bytes.length,gzip:zlib.gzipSync(bytes,{level:9}).length,markers:allIds.filter(id=>bytes.includes(id))});}
   const markers=new Set(scripts.flatMap(x=>x.markers));
   // Registry labels in a static script can contain IDs even without a client runtime;
   // enforce real module graph in all routes, actual script markers in focused routes.
   if(r!=='full')for(const id of allIds.filter(x=>!expected.includes(x)))assert(!markers.has(id),r+' foreign marker '+id);
   const transfer=scriptRequests.reduce((sum,v)=>sum+(v.transfer??0),0),decoded=scripts.reduce((sum,v)=>sum+v.decoded,0),gzip=scripts.reduce((sum,v)=>sum+v.gzip,0);
   assert(scriptRequests.every(v=>v.transfer>0));assert.equal(errors.length,0,errors.join(';'));
   const row={r,locale,width,html:body.length,htmlGzip:zlib.gzipSync(body,{level:9}).length,docTransfer:reqs.find(x=>x.type==='Document')?.transfer,scriptCount:scripts.length,transfer,decoded,gzip,canvases:facts.canvases,buttons:facts.buttons,images:facts.images,modules,markers:[...markers],facts,requests:reqs};
   rows.push(row);console.log(r,locale,width,body.length,transfer,facts.canvases,scripts.length);
   if(r!=='full'){
    const before=rows.find(x=>x.r==='full'&&x.locale===locale&&x.width===width);assert(before);assert(row.html<before.html*.6);assert(row.transfer<before.transfer*.82);
    await p.screenshot({path:out+'/'+r+'-'+width+'-'+locale+'.png'});
   }
   if(r==='explore'){
    const cards=p.locator('[data-matter-experiment]');assert.equal(await cards.count(),24);assert.equal(facts.canvases,0);assert.equal(facts.buttons,0);
    const links=await cards.evaluateAll(es=>es.map(e=>({id:e.dataset.matterExperiment,href:e.getAttribute('href'),img:e.querySelector('img').getAttribute('src'),loading:e.querySelector('img').loading,w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height})));
    for(const c of links){const topic=Object.keys(groups).find(g=>groups[g].ids.includes(c.id));assert.equal(c.href,'/'+locale+route(topic)+'#'+c.id);assert(c.loading==='lazy'&&c.w>=44&&c.h>=44);assert(c.img.startsWith('/observable/experiment-index/visual/'))}
    assert(!reqs.some(x=>x.url.includes('_rsc=')&&x.url.includes('matter-engine/')));
    const last=cards.last();await last.scrollIntoViewIfNeeded();await last.locator('img').scrollIntoViewIfNeeded();await p.waitForFunction(()=>{const im=[...document.querySelectorAll('[data-matter-experiment] img')].at(-1);return im?.complete&&im.naturalWidth>0});
    await last.focus();const href=await last.getAttribute('href');await Promise.all([p.waitForURL(base+href),p.keyboard.press('Enter')]);assert.equal(await p.locator('#'+href.split('#')[1]).count(),1);
   }else if(r!=='full'){
    const nav=p.locator('#topic-jump'),target=expected.at(-1);assert.deepEqual(await nav.locator('a').evaluateAll(a=>a.map(e=>e.hash.slice(1))),expected);
    const link=nav.locator('a[href="#'+target+'"]');await link.focus();await p.keyboard.press('Enter');await p.waitForFunction(id=>location.hash==='#'+id&&document.activeElement.id===id,target);
    const other=locale==='es'?'en':'es',language=p.locator('[data-fragment-language-link]');await p.waitForFunction(h=>document.querySelector('[data-fragment-language-link]').getAttribute('href')===h,'/'+other+route(r)+'#'+target);
    assert(await p.locator('a[href="/'+locale+root+'#'+target+'"]').count()>=1);
   }
   await p.close();
  }
 }
 // True native no-JS catalog and all six routes in both languages. Every destination remains present.
 for(const locale of ['en','es'])for(const r of routeIds.slice(1)){const p=await b.newPage({viewport:{width:320,height:900},javaScriptEnabled:false,reducedMotion:'reduce'});await p.goto(base+'/'+locale+route(r),{waitUntil:'domcontentloaded',timeout:60000});
  if(r==='explore'){assert.equal(await p.locator('[data-matter-experiment]').count(),24);const a=p.locator('[data-matter-experiment]').first();const href=await a.getAttribute('href');await a.focus();await Promise.all([p.waitForURL(base+href),p.keyboard.press('Enter')]);assert.equal(await p.locator('#'+href.split('#')[1]).count(),1)}
  else for(const id of groups[r].ids)assert.equal(await p.locator('#'+id).count(),1);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);await p.close();
 }
 const missing=await b.newPage();assert.equal((await missing.goto(base+'/es'+root+'/not-a-topic')).status(),404);await missing.close();
 fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
