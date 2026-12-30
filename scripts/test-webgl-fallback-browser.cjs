/* eslint-disable @typescript-eslint/no-require-imports -- actual local production Chromium witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const base=process.env.WEBGL_TEST_URL||'http://127.0.0.1:3403',out=process.env.WEBGL_TEST_OUT||'/tmp/webgl-fallback-final';fs.mkdirSync(out,{recursive:true});
const scriptRoot=path.join(__dirname,'../.next/static/chunks');
const rendererMarker=b=>b.includes('renderSuspended')&&b.includes('routeFlight');
const threeMarker=b=>b.includes('THREE.WebGLRenderer')&&b.includes('Error creating WebGL context');
const rendererChunks=fs.readdirSync(scriptRoot).filter(f=>f.endsWith('.js')&&rendererMarker(fs.readFileSync(path.join(scriptRoot,f))));
assert(rendererChunks.length>0,'actual renderer chunk missing');
const startPage=async(b,{mode,width,locale,reduce='no-preference',stored=false})=>{
 const p=await b.newPage({viewport:{width,height:850},reducedMotion:reduce,deviceScaleFactor:1}),errors=[],requests=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/\/_next\/static\/.*\.js/.test(r.url()))requests.push(r.url())});
 await p.addInitScript(({mode,stored})=>{
  window.__wg={epoch:Math.random(),calls:[],losses:0,overlays:0};
  if(location.hostname==='127.0.0.1'&&stored)localStorage.setItem('observable.graphics','static');
  const observer=new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes){if(n instanceof Element&&(n.matches('[data-observable-preloader]')||n.querySelector('[data-observable-preloader]')))window.__wg.overlays++}});
  observer.observe(document,{childList:true,subtree:true});
  const orig=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,...args){
   if(type==='webgl2'){
    const field=this.hasAttribute('data-observable-canvas');window.__wg.calls.push({field,type,at:performance.now(),attrs:args[0]??null});
    if(field&&mode==='null'){window.__wg.failedAt=performance.now();return null;}
    if(field&&mode==='context-throws'){window.__wg.failedAt=performance.now();throw new Error('Injected getContext rejection');}
    const ctx=orig.call(this,type,...args);
    if(field&&ctx){window.__wgContext=ctx;window.__wgCanvas=this;const ext=ctx.getExtension.bind(ctx);
     ctx.getExtension=name=>{const e=ext(name);if(name==='WEBGL_lose_context'&&e&&!e.__witness){const lose=e.loseContext.bind(e);e.loseContext=()=>{window.__wg.losses++;return lose()};e.__witness=true}return e};
     if(mode==='constructor-throws')ctx.getContextAttributes=()=>{window.__wg.failedAt=performance.now();throw Error('Injected renderer constructor failure')};
    }
    return ctx;
   }
   return orig.call(this,type,...args);
  };
 },{mode,stored});
 return {p,errors,requests};
};
const snapshot=p=>p.evaluate(()=>{
 const canvas=document.querySelector('[data-observable-canvas]'),overlay=document.querySelector('[data-observable-preloader]'),toggle=document.querySelector('button[data-graphics-availability]'),hero=document.querySelector('[data-composition="hero"]');
 return {time:performance.now(),failedAt:window.__wg.failedAt??null,epoch:window.__wg.epoch,calls:window.__wg.calls,losses:window.__wg.losses,overlays:window.__wg.overlays,overlay:!!overlay,
  canvas:canvas?{hidden:canvas.hidden,engine:canvas.dataset.engine,first:canvas.dataset.observableFirstFrame}:null,motion:document.documentElement.dataset.spatialMotion??null,
  toggle:toggle?{status:toggle.dataset.graphicsAvailability,pressed:toggle.getAttribute('aria-pressed'),text:toggle.innerText,title:toggle.title,disabled:toggle.disabled,ariaDisabled:toggle.getAttribute('aria-disabled')}:null,
  poster:hero?.dataset.observableReady??null,preference:localStorage.getItem('observable.graphics')};
});
function actualScripts(requests){
 const files=[...new Set(requests.map(u=>new URL(u).pathname.split('/').at(-1)))];
 return files.map(f=>{const p=path.join(scriptRoot,f);if(!fs.existsSync(p))return {file:f,decoded:0,gzip:0,renderer:false,three:false};const b=fs.readFileSync(p);return {file:f,decoded:b.length,gzip:zlib.gzipSync(b,{level:9}).length,renderer:rendererMarker(b),three:threeMarker(b)}});
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),rows=[];
 try{
 for(const cfg of [{mode:'null',width:1280,locale:'es'},{mode:'null',width:390,locale:'en'},{mode:'context-throws',width:320,locale:'es'},{mode:'constructor-throws',width:1280,locale:'es'},{mode:'constructor-throws',width:390,locale:'en'},{mode:'import-failure',width:390,locale:'en'}]){
  const {p,errors,requests}=await startPage(b,cfg),url=base+'/'+cfg.locale;
  if(cfg.mode==='import-failure')for(const chunk of rendererChunks)await p.route('**/'+chunk,r=>r.abort());
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:45000});
  await p.waitForFunction(()=>document.querySelector('button[data-graphics-availability]')?.dataset.graphicsAvailability==='unavailable'&&!document.querySelector('[data-observable-canvas]')&&!document.querySelector('[data-observable-preloader]'),null,{timeout:45000});
  const first=await snapshot(p);assert.equal(first.calls.filter(c=>c.field).length,1);assert.equal(first.canvas,null);assert.equal(first.motion,null);assert.equal(first.poster,null);assert.equal(first.preference,null);assert.equal(first.toggle.pressed,'true');assert.equal(first.toggle.disabled,false);assert.equal(first.toggle.ariaDisabled,'true');assert.match(first.toggle.text,cfg.locale==='es'?/Solo 2D/:/2D only/);assert.match(first.toggle.title,cfg.locale==='es'?/3D no disponible/:/3D unavailable/);
  if(cfg.mode==='null'||cfg.mode==='context-throws')assert.equal(first.overlays,0,'null context flashed a loader');
  else await p.waitForFunction(()=>window.__wg.losses===1);
  await p.waitForTimeout(300);const scripts=actualScripts(requests);if(cfg.mode==='null'||cfg.mode==='context-throws'){assert(!scripts.some(x=>x.renderer||x.three),JSON.stringify(scripts));assert.equal(first.losses,0)}
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  await p.screenshot({path:out+'/'+cfg.mode+'-'+cfg.width+'-'+cfg.locale+'.png'});
  const control=p.locator('button[data-graphics-availability]').first();await control.focus();assert(await control.evaluate(e=>document.activeElement===e));await p.keyboard.press('Enter');await p.keyboard.press('Space');assert.equal((await snapshot(p)).preference,null);assert.equal((await snapshot(p)).toggle.status,'unavailable');
  // Actual same-document navigation preserves failure without repeated probe or overlay.
  if(cfg.mode==='null'){
   const nav=p.locator('header a[href="/'+cfg.locale+'/projects"]').first();await nav.click();await p.waitForURL(url+'/projects');await p.waitForTimeout(200);
   const after=await snapshot(p);assert.equal(after.epoch,first.epoch);assert.equal(after.calls.filter(c=>c.field).length,1);assert.equal(after.toggle.status,'unavailable');assert.equal(after.motion,null);
   await p.locator('header a[href="/'+cfg.locale+'"]').first().click();await p.waitForURL(url);await p.waitForTimeout(250);const returned=await snapshot(p);assert.equal(returned.epoch,first.epoch);assert.equal(returned.calls.filter(c=>c.field).length,1);assert.equal(returned.overlays,0);
  }
  const last=await snapshot(p);assert.equal(last.preference,null);assert.equal(errors.length,0,errors.join(';'));
  rows.push({...cfg,first,last,scripts,errors});console.log(cfg.mode,cfg.width,'capability',first.toggle.status,'overlays',first.overlays,'contexts',first.calls.filter(c=>c.field).length,'release',last.losses,'JS',scripts.reduce((s,e)=>s+e.gzip,0));await p.close();
 }
 for(const cfg of [{mode:'null',width:390,locale:'es',stored:true},{mode:'null',width:320,locale:'en',reduce:'reduce'}]){
  const {p,errors,requests}=await startPage(b,cfg);await p.goto(base+'/'+cfg.locale,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>document.querySelector('button[data-graphics-availability]'));await p.waitForTimeout(400);
  const init=await snapshot(p);assert.equal(init.calls.filter(c=>c.field).length,0);assert.equal(init.overlays,0);assert.equal(init.toggle.status,'idle');assert.equal(init.toggle.pressed,'true');assert.equal(init.toggle.disabled,cfg.reduce==='reduce');assert.equal(init.preference,cfg.stored?'static':null);assert(!actualScripts(requests).some(x=>x.renderer||x.three));
  if(cfg.stored){await p.locator('button[data-graphics-availability]').first().click();await p.waitForFunction(()=>document.querySelector('button[data-graphics-availability]')?.dataset.graphicsAvailability==='unavailable');const after=await snapshot(p);assert.equal(after.preference,null);assert.equal(after.calls.filter(c=>c.field).length,1);assert.equal(after.overlays,0);}
  else {assert.match(init.toggle.title,/reduced motion/);await p.emulateMedia({reducedMotion:'no-preference'});await p.waitForFunction(()=>document.querySelector('button[data-graphics-availability]')?.dataset.graphicsAvailability==='unavailable');assert.equal((await snapshot(p)).preference,null);}
  assert.equal(errors.length,0);rows.push({...cfg,init,last:await snapshot(p)});await p.close();
 }
 // Cancellation while the renderer chunk is delayed: the acquired context is released once
 // and the late import must not mount a renderer on the detached canvas.
 {
  const cfg={mode:'cancel',width:390,locale:'en'},{p,errors}=await startPage(b,cfg);
  let release;const blocker=new Promise(r=>{release=r});for(const chunk of rendererChunks)await p.route('**/'+chunk,async route=>{await blocker;await route.continue()});
  await p.goto(base+'/en',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>document.querySelector('button[data-graphics-availability]')?.dataset.graphicsAvailability==='starting'&&window.__wg.calls.filter(c=>c.field).length===1);
  await p.locator('button[data-graphics-availability]').first().click();await p.waitForFunction(()=>!document.querySelector('[data-observable-canvas]')&&window.__wg.losses===1);release();await p.waitForTimeout(850);
  const c=await snapshot(p);assert.equal(c.toggle.status,'idle');assert.equal(c.preference,'static');assert.equal(c.motion,null);assert.equal(c.canvas,null);assert.equal(c.calls.filter(x=>x.field).length,1);assert.equal(c.losses,1);assert.equal(errors.length,0);rows.push({...cfg,c});await p.close();
 }
 // Real successful compact 3D run on software WebGL2. Explicitly no GPU speed claim.
 {
  const cfg={mode:'success',width:390,locale:'en'},{p,errors,requests}=await startPage(b,cfg);
  await p.goto(base+'/en',{waitUntil:'domcontentloaded',timeout:45000});
  await p.waitForFunction(()=>document.querySelector('[data-observable-canvas]')?.dataset.observableFirstFrame==='/en'&&document.querySelector('[data-composition="hero"]')?.dataset.observableReady==='true',null,{timeout:90000});
  await p.waitForFunction(()=>!document.querySelector('[data-observable-preloader]'));
  const ready=await snapshot(p);assert.equal(ready.calls.filter(c=>c.field).length,1);assert.equal(ready.canvas.engine,'three.js r182');assert.equal(ready.toggle.status,'available');assert.equal(ready.toggle.pressed,'false');assert.equal(ready.motion,'on');assert.equal(ready.preference,null);assert.equal(ready.poster,'true');assert(await p.evaluate(()=>window.__wgCanvas===document.querySelector('[data-observable-canvas]')&&window.__wgContext.canvas===window.__wgCanvas));await p.screenshot({path:out+'/success-390-en.png'});
  // The existing renderer supports genuine context loss and restore on the same canvas.
  const restoreSupported=await p.evaluate(()=>{const ext=window.__wgContext.getExtension('WEBGL_lose_context');if(!ext)return false;window.__wgExt=ext;ext.loseContext();return true;});
  let lost,restored;
  if(restoreSupported){
   await p.waitForFunction(()=>document.querySelector('button[data-graphics-availability]')?.dataset.graphicsAvailability==='recovering'&&!document.documentElement.dataset.spatialMotion&&!document.querySelector('[data-composition="hero"]')?.dataset.observableReady);
   lost=await snapshot(p);assert.equal(lost.toggle.pressed,'true');assert.equal(lost.overlay,false);assert.equal(lost.preference,null);await p.screenshot({path:out+'/context-lost-390-en.png'});
   await p.evaluate(()=>window.__wgExt.restoreContext());await p.waitForFunction(()=>document.querySelector('[data-observable-canvas]')?.dataset.observableFirstFrame==='/en'&&document.querySelector('[data-composition="hero"]')?.dataset.observableReady==='true',null,{timeout:90000});
   restored=await snapshot(p);assert.equal(restored.toggle.status,'available');assert.equal(restored.motion,'on');assert.equal(restored.calls.filter(c=>c.field).length,1);assert.equal(restored.overlay,false);await p.screenshot({path:out+'/context-restored-390-en.png'});
  }
  // Explicit user toggle removes renderer, keeps saved preference. A second enable uses a fresh canvas/context.
  await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))});
  await p.locator('button[data-graphics-availability]').first().focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>!document.querySelector('[data-observable-canvas]'));const off=await snapshot(p);
  await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))});assert.equal(off.preference,'static');assert.equal(off.toggle.status,'idle');assert.equal(off.motion,null);
  await p.locator('button[data-graphics-availability]').first().focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>document.querySelector('[data-observable-canvas]')?.dataset.observableFirstFrame==='/en',null,{timeout:90000});const again=await snapshot(p);assert.equal(again.preference,null);assert.equal(again.calls.filter(c=>c.field).length,2);assert.equal(again.toggle.status,'available');assert.equal(again.motion,'on');
  assert.equal(errors.length,0,errors.join(';'));rows.push({...cfg,ready,restoreSupported,lost,restored,off,again,scripts:actualScripts(requests)});await p.close();
 }
 fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
