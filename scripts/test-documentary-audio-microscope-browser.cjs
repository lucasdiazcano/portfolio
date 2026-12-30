/* eslint-disable @typescript-eslint/no-require-imports -- native Chromium witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.AUDIO_SCOPE_TEST_URL||'http://127.0.0.1:3321',out=process.env.AUDIO_MICROSCOPE_TEST_OUT||'/tmp/audio-microscope-final';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'],headless:true}),results=[];
 for(const [width,locale] of [[1280,'es'],[1280,'en'],[390,'es'],[320,'en']]){
  const es=locale==='es',p=await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce',deviceScaleFactor:1});
  const errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().endsWith('.spectrum.bin'))requests.push(r.url().split('/').at(-1));});
  await p.goto(base+'/'+locale+'/projects/documentary-engine',{waitUntil:'domcontentloaded'});const lab=p.locator('[data-documentary-lab]'),s=lab.locator('[data-audio-scope-open]');
  await s.getByRole('button',{name:es?'Abrir inspector sonoro':'Open audio inspector'}).click();await s.locator('img').evaluate(im=>im.decode());
  assert.deepEqual(requests,[]);
  const microscope=()=>s.getByRole('region',{name:es?'Microscopio espectral':'Spectrum microscope'});
  await s.getByRole('button',{name:es?'Abrir microscopio espectral':'Open spectrum microscope'}).click();
  await p.locator('[data-spectrum-state=ready]').waitFor();assert.deepEqual(requests,['mist.spectrum.bin']);
  const cursor=s.getByRole('slider',{name:es?'Cursor del corte':'Cut cursor'});await cursor.fill('8.09');
  const frame=()=>microscope().locator('[data-spectrum-frame]');
  await p.waitForFunction(()=>document.querySelector('[data-spectrum-frame]')?.getAttribute('data-window-center')==='00:08.090'||document.querySelector('[data-spectrum-frame]')?.getAttribute('data-window-center')==='8.090');
  assert.equal(await frame().getAttribute('data-spectrum-frame'),'404');
  assert.ok(Math.abs(Number(await frame().getAttribute('data-total-power'))-.006989689543843269)<1e-10);
  const freq=microscope().getByRole('slider',{name:es?'Frecuencia de la sonda':'Probe frequency'});await freq.focus();await p.keyboard.press('Home');assert.equal(await microscope().locator('[data-probe-row]').getAttribute('data-probe-row'),'127');await p.keyboard.press('End');assert.equal(await microscope().locator('[data-probe-row]').getAttribute('data-probe-row'),'0');
  await freq.fill('64');
  const shares=await microscope().locator('[data-band-share]').evaluateAll(ns=>ns.map(n=>Number(n.getAttribute('data-band-share'))));assert.ok(Math.abs(shares.reduce((a,b)=>a+b,0)-100)<.0001);
  assert.ok(Math.abs(shares[4]-86.42908)<.0001);
  // Capture the complete new detail, not a cropped sticky-header viewport.
  await microscope().screenshot({path:path.join(out,'scope-'+width+'-'+locale+'.png')});
  const layout=await microscope().evaluate(el=>({page:document.documentElement.scrollWidth-innerWidth,scope:el.scrollWidth-el.clientWidth,targets:[...el.querySelectorAll('button,input')].map(x=>x.getBoundingClientRect().height),chart:el.querySelector('svg').getBoundingClientRect().height}));
  assert(layout.page<=1&&layout.scope<=1&&layout.targets.every(v=>v>=44),JSON.stringify(layout));
  // Pointer selects both the source time and frequency row in original spectrogram.
  const img=s.locator('img').locator('..');await img.click({position:{x:10,y:10}});
  const r=Number(await microscope().locator('[data-probe-row]').getAttribute('data-probe-row'));assert(r<16);
  // Closing stops future sidecar loads; existing audio playback and native source clock still work.
  await cursor.fill('8.09');
  const can=await p.evaluate(()=>document.createElement('video').canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"'));
  let playback=null;
  if(can){await s.getByRole('button',{name:es?'▶ Reproducir desde el cursor':'▶ Play from cursor'}).click();
   const v=lab.locator('video');await v.waitFor();await p.waitForFunction(()=>{const v=document.querySelector('[data-documentary-lab] video');return v?.readyState>=2&&v.currentTime>=8.09&&v.currentTime<10;},{},{timeout:12000});
   playback=await v.evaluate(v=>v.currentTime);const observed=Number(await s.locator('[data-source-cursor]').getAttribute('data-source-cursor')),center=Number(await frame().getAttribute('data-window-center'));
   assert(Math.abs(observed-center)<=.011,JSON.stringify({observed,center,playback}));await lab.getByRole('button',{name:es?'■ Detener':'■ Stop',exact:true}).click();
  }
  await s.getByRole('button',{name:es?'Cerrar microscopio espectral':'Close spectrum microscope'}).click();
  assert.equal(await microscope().count(),0);
  await lab.locator('button[aria-pressed=false]').first().click();
  assert.equal(await microscope().count(),0);assert.deepEqual(requests,['mist.spectrum.bin']);
  await p.route('**/refraction.spectrum.bin',r=>r.fulfill({body:Buffer.alloc(198800)}));
  await s.getByRole('button',{name:es?'Abrir microscopio espectral':'Open spectrum microscope'}).click();
  await p.locator('[data-spectrum-state=error]').waitFor();assert.equal(await frame().count(),0);
  await p.unroute('**/refraction.spectrum.bin');
  await microscope().getByRole('button',{name:es?'Reintentar':'Retry'}).click();await p.locator('[data-spectrum-state=ready][data-spectrum-shot=refraction]').waitFor();
  assert.equal(errors.length,0,errors.join(';'));results.push({width,locale,layout,requests,playback,shares});
  await p.close();
 }
 // Cancellation is observed at the actual fetch signal, not inferred from hidden DOM.
 const race=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'});
 await race.addInitScript(()=>{const old=window.fetch;window.__spectrumAborted=[];window.fetch=function(input,init){const url=String(input);if(url.endsWith('.spectrum.bin')&&init?.signal)init.signal.addEventListener('abort',()=>window.__spectrumAborted.push(url));return old.apply(this,arguments);};});
 await race.goto(base+'/en/projects/documentary-engine',{waitUntil:'domcontentloaded'});
 const raceLab=race.locator('[data-documentary-lab]'),raceScope=raceLab.locator('[data-audio-scope-open]');
 await raceScope.getByRole('button',{name:'Open audio inspector'}).click();
 let release;const gate=new Promise(resolve=>{release=resolve;});
 await race.route('**/mist.spectrum.bin',async route=>{await gate;await route.continue().catch(()=>{});});
 await raceScope.getByRole('button',{name:'Open spectrum microscope'}).click();
 await race.locator('[data-spectrum-state=loading]').waitFor();
 await raceLab.locator('button[aria-pressed=false]').first().click();
 await race.waitForFunction(()=>window.__spectrumAborted.some(x=>x.endsWith('mist.spectrum.bin')));
 release();
 await raceScope.getByRole('button',{name:'Open spectrum microscope'}).click();
 await race.locator('[data-spectrum-state=ready][data-spectrum-shot=refraction]').waitFor();
 assert.equal(await race.locator('[data-spectrum-shot=mist]').count(),0);
 assert.equal(Number(await race.locator('[data-window-center]').getAttribute('data-window-center')),39.01);
 await race.close();
 // No-JS preserves native case full-film markup and no eager analysis payload.
 const p=await browser.newPage({javaScriptEnabled:false,viewport:{width:320,height:900}});let bins=0;p.on('request',r=>{if(r.url().endsWith('.spectrum.bin'))bins++;});await p.goto(base+'/es/projects/documentary-engine',{waitUntil:'load'});
 assert.equal(await p.locator('[data-spectrum-state]').count(),0);assert.equal(bins,0);assert.equal(await p.locator('#product-demo video').count(),1);await p.close();
 await browser.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));console.log(results);
})().catch(e=>{console.error(e);process.exit(1);});
