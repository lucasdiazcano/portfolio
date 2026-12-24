/** Optional actual-browser proof, run against a locally started production build.
 * Uses Playwright + Chromium supplied by the test environment, not app dependencies.
 */
/* eslint-disable @typescript-eslint/no-require-imports -- Browser probes use optional NODE_PATH-provided CJS tools, not app runtime dependencies. */
const {chromium}=require('playwright-core');
const packed=require('@sparticuz/chromium');
const fs=require('node:fs');const path=require('node:path');const assert=require('node:assert/strict');
/* eslint-enable @typescript-eslint/no-require-imports */
const base=process.env.SPATIAL_TEST_URL||'http://127.0.0.1:3178';
const out=process.env.SPATIAL_TEST_OUT||path.resolve(__dirname,'../../portfolio-assembly-evidence');
const names=['Body','TopPlate','LensBarrel','LensGlass','ShutterButton','Dial','Viewfinder'];
const expected={Body:4704,TopPlate:1652,LensBarrel:20720,LensGlass:7196,ShutterButton:2868,Dial:3224,Viewfinder:1100};
(async()=>{
fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({executablePath:await packed.executablePath(),args:packed.args,headless:true});
const p=await b.newPage({viewport:{width:1280,height:900}});p.setDefaultTimeout(30000);
const errors=[],requests=[];p.on('pageerror',e=>errors.push(String(e)));p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))requests.push(r.url())});
const results=[];let routeProof=null;
async function frameState(separation,isolated,mode=2){
 const f=p.locator('[data-observable="spatial"][data-observable-view="case"]');
 await f.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
 await p.waitForFunction(({separation,isolated,mode})=>{
  const e=document.querySelector('[data-observable="spatial"][data-observable-view="case"]');
  return e?.dataset.observableReady==='true'&&e.dataset.spatialSeparation===String(separation)&&e.dataset.spatialIsolated===isolated&&e.dataset.spatialScanMode===String(mode);
 },{separation,isolated,mode},{timeout:40000,polling:100});
 const d=await f.evaluate(e=>({...e.dataset}));assert.equal(d.spatialTriangles,String(isolated==='all'?41464:expected[isolated]));
 assert.equal(d.spatialVisible,isolated==='all'?names.join(','):isolated);return {separation:Number(d.spatialSeparation),triangles:Number(d.spatialTriangles),visible:d.spatialVisible,mode:Number(d.spatialScanMode)};
}
async function capture(f,n){
 await f.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
 await p.waitForTimeout(150);
 await p.screenshot({path:path.join(out,n+'.png'),timeout:40000});
}
for(const [locale,width,height] of [['en',1280,900],['es',390,844],['es',320,800]]){
 await p.setViewportSize({width,height});await p.emulateMedia({reducedMotion:'no-preference'});
 await p.goto(base+'/'+locale+'/projects/spatial-asset-engine',{waitUntil:'domcontentloaded',timeout:40000});
 const section=p.locator('#spatial-scanner'),field=section.locator('[data-observable="spatial"]');
 await field.scrollIntoViewIfNeeded();await frameState(0,'all',0);
 assert.equal(await p.locator('canvas[data-observable-canvas]').count(),1);
 const states=[await frameState(0,'all',0)];
 await section.locator('button').filter({hasText:locale==='es'?'Componentes':'Components'}).first().click();
 const slider=section.locator('#spatial-separation');await slider.waitFor({state:'visible'});await p.waitForFunction(()=>!document.querySelector('#spatial-separation')?.disabled);
 states.push(await frameState(100,'all'));
 await capture(field,locale+'-'+width+'-exploded-full');console.log(locale,width,'exploded');
 // actual control events, not dataset injection
 await slider.focus();await p.keyboard.press('Home');states.push(await frameState(0,'all'));
 if(width===1280)await capture(field,locale+'-'+width+'-assembled-full');
 await slider.focus();await p.keyboard.press('End');states.push(await frameState(100,'all'));
 // Rotate actual model through existing orbit control, then isolate without loss of orientation.
 await field.locator('[data-object-orbit]').focus();await p.keyboard.press('ArrowRight');
 await p.waitForFunction(()=>Number(document.querySelector('[data-observable="spatial"]')?.dataset.objectYaw)>.30);
 const yaw=Number(await field.getAttribute('data-object-yaw'));
 for(const name of width===1280?names:['LensBarrel']){
  await section.locator('[data-assembly-part="'+name+'"]').click();
  states.push(await frameState(100,name));console.log(locale,width,'isolated',name);
  assert.equal(await section.locator('[data-assembly-triangles]').getAttribute('data-assembly-triangles'),String(expected[name]));
  if(name==='LensBarrel')await capture(field,locale+'-'+width+'-isolated-full');
 }
 const isolatedYaw=Number(await field.getAttribute('data-object-yaw'));assert.ok(Math.abs(isolatedYaw-yaw)<.1);
 await section.locator('[data-assembly-part="all"]').click();states.push(await frameState(100,'all'));
 // switch material, no visible/leaked explosion or isolate
 await section.locator('button').filter({hasText:locale==='es'?'Materiales':'Materials'}).first().click();states.push(await frameState(0,'all',0));
 const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);assert.ok(overflow<=1,'viewport overflow '+overflow);
 // screenshot full visual and control panel at native dimensions
 await section.locator('button').filter({hasText:locale==='es'?'Componentes':'Components'}).first().click();await frameState(100,'all');
 await section.locator('#spatial-separation').scrollIntoViewIfNeeded();await p.screenshot({path:path.join(out,locale+'-'+width+'-controls.png')});
 // actual 2D preference and reduced motion fallback: no new canvas and disabled controls
 await p.emulateMedia({reducedMotion:'reduce'});await p.waitForFunction(()=>document.querySelectorAll('canvas[data-observable-canvas]').length===0);
 await p.waitForFunction(()=>document.querySelector('#spatial-separation')?.disabled);
 assert.equal(await section.locator('[data-assembly-part="LensBarrel"]').isDisabled(),false);
 await section.locator('[data-assembly-part="LensBarrel"]').click();
 await p.waitForFunction(()=>document.querySelector('[data-observable="spatial"] img')?.getAttribute('src')?.endsWith('/LensBarrel.webp'));
 await section.locator('[data-assembly-part="all"]').click();
 await field.scrollIntoViewIfNeeded();await capture(field,locale+'-'+width+'-static');
 const fallback=await section.locator('p').filter({hasText:/separación continua requiere|Continuous separation requires/}).textContent();assert.match(fallback,/encuadres independientes|framed independently/);
 results.push({locale,width,height,states,orientationBefore:yaw,orientationAfter:isolatedYaw,overflow,staticCanvasCount:await p.locator('canvas[data-observable-canvas]').count(),staticSliderDisabled:true,staticPartPickerEnabled:true});
 fs.writeFileSync(path.join(out,'browser-partial.json'),JSON.stringify({results,errors,remoteRequests:requests},null,2));
 console.log(locale,width,'complete');
 await p.emulateMedia({reducedMotion:'no-preference'});
 if(width===1280){
   // Case → archive via actual existing SPA link, with isolated group active.
   await frameState(100,'all');
   await section.locator('[data-assembly-part="LensBarrel"]').click();await frameState(100,'LensBarrel');
   await p.evaluate(()=>window.__inspectorCanvas=document.querySelector('canvas[data-observable-canvas]'));
   await p.getByRole('link',{name:/All projects/}).click();
   await p.waitForURL('**/en/projects');
   const archive=p.locator('[data-observable="spatial"][data-observable-view="archive"]');
   await archive.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   await p.waitForFunction(()=>{const e=document.querySelector('[data-observable="spatial"][data-observable-view="archive"]');return e?.dataset.observableReady==='true'&&e.dataset.spatialSeparation==='0'&&e.dataset.spatialIsolated==='all'&&e.dataset.spatialTriangles==='41464';},{},{timeout:45000,polling:100});
   const sameCanvas=await p.evaluate(()=>window.__inspectorCanvas===document.querySelector('canvas[data-observable-canvas]'));
   assert.equal(sameCanvas,true);routeProof={sameCanvas,archiveState:await archive.evaluate(e=>({...e.dataset}))};
   await capture(archive,'en-1280-archive-restored');console.log('archive same canvas, assembled all');
 }
}
await p.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){if(['webgl','webgl2','experimental-webgl'].includes(type))return null;return original.call(this,type,...args);};});
await p.goto(base+'/es/projects/spatial-asset-engine',{waitUntil:'domcontentloaded'});const noWebGL=p.locator('#spatial-scanner');await noWebGL.locator('button').filter({hasText:'Componentes'}).first().click();
await p.waitForFunction(()=>document.querySelector('#spatial-separation')?.disabled===true && document.querySelector('[data-observable="spatial"]')?.dataset.observableReady!=='true');
await capture(noWebGL.locator('[data-observable="spatial"]'),'es-320-no-webgl');
const noWebGLProof={disabled:await noWebGL.locator('#spatial-separation').isDisabled(),ready:await noWebGL.locator('[data-observable="spatial"]').getAttribute('data-observable-ready')};assert.equal(noWebGLProof.disabled,true);assert.notEqual(noWebGLProof.ready,'true');
await b.close();assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
fs.writeFileSync(path.join(out,'browser-audit.json'),JSON.stringify({results,routeProof,noWebGLProof,errors,remoteRequests:requests},null,2));console.log(JSON.stringify({results,routeProof,noWebGLProof,errors,remoteRequests:requests},null,2));
})().catch(e=>{console.error(e);process.exit(1)});
