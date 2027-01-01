/* eslint-disable @typescript-eslint/no-require-imports -- native real renderer witness */
// Run after actual isolated production build; one page/arm, no generated image.
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict');
const out=process.env.ATMO_OUT||'/tmp/mojave-cloud-volume-native',base=process.env.ATMO_BASE||'http://127.0.0.1:3456',baseline=process.env.ATMO_BASELINE||'http://127.0.0.1:3455';fs.mkdirSync(out,{recursive:true});const rows=[];
const save=()=>fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));
async function instrument(p){await p.addInitScript(()=>{
 const W=WebGL2RenderingContext.prototype,programs=new WeakMap(),locs=new WeakMap(),active=new WeakMap(),bound=new WeakMap(),atlasTex=new WeakSet(),cloudTex=new WeakSet(),bound3D=new WeakMap();
 const get=p=>{if(!p)return null;if(!programs.has(p))programs.set(p,{});return programs.get(p)};
 const S=window.__atmo={terrain:0,sky:0,latest:{},maps:[],mapMips:0,cloudMaps:[],cloudMips:0,cloudUploads:0};
 const loc=W.getUniformLocation;W.getUniformLocation=function(p,name){const l=loc.call(this,p,name);if(l)locs.set(l,{p,name});return l;};
 const use=W.useProgram;W.useProgram=function(p){active.set(this,p);return use.call(this,p)};
 for(const key of ['uniform1f','uniform1i','uniform3f','uniform3fv']){
  const f=W[key];W[key]=function(l,...args){const q=locs.get(l);if(q)get(q.p)[q.name]=key==='uniform1f'||key==='uniform1i'?args[0]:key==='uniform3f'?args:Array.from(args[0]).slice(0,3);return f.call(this,l,...args)};
 }
 const bind=W.bindTexture;W.bindTexture=function(target,t){if(target===this.TEXTURE_2D)bound.set(this,t);if(target===this.TEXTURE_3D)bound3D.set(this,t);return bind.call(this,target,t)};
 for(const key of ['texImage2D','texStorage2D']){
  const f=W[key];W[key]=function(...a){const width=a[3],height=a[4];if(a[2]===this.RGBA16F&&width===128&&height===264){const t=bound.get(this);if(t)atlasTex.add(t);S.maps.push({method:key,internalFormat:a[2],width,height});}return f.apply(this,a)};
 }
 for(const key of ['texImage3D','texStorage3D']){
  const f=W[key];W[key]=function(...a){if(a[3]===96&&a[4]===64&&a[5]===132){const t=bound3D.get(this);if(t)cloudTex.add(t);S.cloudMaps.push({method:key,internalFormat:a[2],width:a[3],height:a[4],depth:a[5]})}return f.apply(this,a)};
 }
 const sub3D=W.texSubImage3D;W.texSubImage3D=function(...a){if(cloudTex.has(bound3D.get(this)))S.cloudUploads++;return sub3D.apply(this,a)};
 const mip=W.generateMipmap;W.generateMipmap=function(target){if(atlasTex.has(bound.get(this)))S.mapMips++;if(target===this.TEXTURE_3D&&cloudTex.has(bound3D.get(this)))S.cloudMips++;return mip.call(this,target)};
 const draw=W.drawElements;W.drawElements=function(mode,count,...args){const d=get(active.get(this));if(mode===this.TRIANGLES&&d){if(count===25296&&d.uEye){S.terrain++;S.latest.terrain={...d}}else if(count===672&&d.uSunDir){S.sky++;S.latest.sky={...d}}}return draw.call(this,mode,count,...args)}
});}
async function frames(p,n=6){await p.evaluate(n=>new Promise(r=>{let i=0;function f(){if(++i>=n)r();else requestAnimationFrame(f)}requestAnimationFrame(f)}),n)}
async function run(browser,mode,width=1000,height=700,locale='en'){
 const origin=mode==='baseline'?baseline:base;
 const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce',hasTouch:width<1000}),row={mode,width,height,locale,shots:[],errors:[],warnings:[],external:[]};rows.push(row);
 p.on('pageerror',e=>row.errors.push(e.message));p.on('console',m=>{if(['error','warning'].includes(m.type()))row.warnings.push(m.text())});p.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(origin))row.external.push(r.url())});
 await instrument(p);let releaseCloud=()=>{},interceptCloud=()=>{};const cloudIntercepted=new Promise(resolve=>{interceptCloud=resolve});if(mode==='delayed')await p.route('**/cloud-volume-v2.rgba.gz',async r=>{await new Promise(resolve=>{releaseCloud=resolve;interceptCloud()});await r.continue()});if(mode==='fallback')await p.route('**/cloud-volume-v2.rgba.gz',r=>r.abort());if(mode==='airfallback')await p.route('**/atmosphere-single-scatter.rgba16f',r=>r.abort());
 try{
 const state=mode==='airfallback'?'fallback-original':mode==='artist'?'off':'physical-day',cloudState=mode==='physical'||mode==='delayed'?'volume':mode==='fallback'||mode==='airfallback'?'fallback-original':'off';
 await p.goto(origin+'/'+locale+'/pipboy'+(mode==='artist'?'?mojaveAtmosphere=artist&mojaveClouds=volume':(mode==='original'?'?mojaveClouds=artist':'')),{waitUntil:'domcontentloaded'});
 const c=p.locator('canvas[data-screen-ready="true"][data-fit-distance][data-mojave-ready="true"]');await c.waitFor({timeout:90000});
 if(mode==='delayed'){await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.mojaveClouds==='loading'&&window.__atmo.sky>0,{},{timeout:90000});const old=await p.evaluate(()=>window.__atmo);assert.equal(old.latest.sky.uCloudMode,0);assert.equal(old.cloudMaps.length,0);row.preCloudPaints=+(await c.getAttribute('data-mojave-paints'));await p.screenshot({path:out+'/delayed-'+width+'-original-ready.png'});await cloudIntercepted;releaseCloud();}
 await p.waitForFunction(({s,c})=>document.querySelector('canvas')?.dataset.mojaveAtmosphere===s&&document.querySelector('canvas')?.dataset.mojaveClouds===c&&window.__atmo.sky>0&&window.__atmo.terrain>0,{s:state,c:cloudState},{timeout:90000});
 let contextRestored=false;
 const button=name=>p.getByRole('button',{name,exact:true}),day=button(locale==='es'?'DÍA':'DAY'),night=button(locale==='es'?'NOCHE':'NIGHT');
 async function shot(name){
  await frames(p,6);const canvas=await c.evaluate(e=>({dataset:{...e.dataset},rect:e.getBoundingClientRect().toJSON()}));const gl=await p.evaluate(()=>window.__atmo);
  assert.equal(canvas.dataset.mojaveMode,'cached-3d');assert.equal(canvas.dataset.mojaveAtmosphere,state);assert.equal(canvas.dataset.mojaveClouds,cloudState);assert.equal(+canvas.dataset.mojaveTriangles,26210);
  if(mode==='physical'||mode==='delayed'){assert.equal(gl.latest.sky.uCloudSteps,width<600?16:24);assert.equal(gl.latest.sky.uCloudMode,1);assert.equal(gl.cloudMaps.length,contextRestored?2:1);assert.equal(gl.cloudMips,0);assert.ok(gl.latest.sky.uCloudEye?.length===3);assert.equal(gl.latest.terrain.uCloudSteps,undefined);assert.equal(gl.latest.sky.uAtmosphereMode,1);assert.equal(gl.latest.terrain.uAtmosphereMode,1);assert.ok(gl.latest.sky.uAtmosphereScale>0&&gl.latest.sky.uAtmosphereScale===gl.latest.terrain.uAtmosphereScale);assert.equal(gl.maps.length,contextRestored?2:1);assert.equal(gl.mapMips,0);}
  if(mode==='original'||mode==='baseline'){assert.equal(gl.latest.sky.uCloudSteps,undefined);}
  if(mode==='fallback'){assert.equal(gl.latest.sky.uAtmosphereMode,1);assert.equal(gl.latest.sky.uCloudMode,0);assert.equal(gl.cloudMaps.length,0);}
  if(mode==='airfallback'){assert.equal(gl.latest.sky.uAtmosphereMode,0);assert.equal(gl.latest.sky.uCloudMode,0);assert.equal(gl.cloudMaps.length,0);}
  if(mode==='artist'){assert.equal(gl.latest.sky.uCloudMode,undefined);assert.equal(gl.cloudMaps.length,0);}
  await frames(p,5);const after=await p.evaluate(()=>window.__atmo);assert.equal(after.sky,gl.sky);assert.equal(after.terrain,gl.terrain);assert.equal(+await c.getAttribute('data-mojave-paints'),+canvas.dataset.mojavePaints);
  await p.screenshot({path:out+'/'+mode+'-'+width+'-'+name+'.png',timeout:60000});row.shots.push({name,...canvas,gl,cloudResources:await p.evaluate(()=>performance.getEntriesByType('resource').filter(e=>e.name.includes('cloud-volume-v2')).map(e=>({name:e.name,transferSize:e.transferSize,encodedBodySize:e.encodedBodySize,decodedBodySize:e.decodedBodySize,duration:e.duration}))) });save();console.log('ACTUAL',mode,width,name,gl.latest.sky.uAtmosphereMode,gl.latest.sky.uTime,canvas.dataset.mojavePaints);
 }
 await day.click();await shot('day-front');
 if(process.env.ATMO_ZOOM==='1'&&width>=1000&&mode==='physical'){
  const r=await c.boundingBox();await p.mouse.move(r.x+r.width*.07,r.y+r.height*.66);for(let i=0;i<24;i++)await p.mouse.wheel(0,120);await frames(p,8);await shot('day-maxzoom');
  const dataset=await c.evaluate(e=>({...e.dataset})),v=k=>dataset[k].split(',').map(Number),t=v('viewTarget'),pos=v('orbitEndPosition');assert.ok(Math.hypot(...pos.map((x,i)=>x-t[i]))>+dataset.fitDistance*2.49);
  if(process.env.CLOUD_ZOOM_ONLY==='1'){assert.deepEqual(row.errors,[]);assert.deepEqual(row.external,[]);row.pass=true;return;}
  await button('Reset view').click();await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.viewMode==='device');await frames(p,8);
 }

 if(mode==='delayed'){assert.ok(+(await c.getAttribute('data-mojave-paints'))>row.preCloudPaints);assert.deepEqual(row.errors,[]);assert.deepEqual(row.external,[]);row.pass=true;return;}
 if(process.env.CLOUD_RELEASE_QUICK==='1'){assert.deepEqual(row.errors,[]);assert.deepEqual(row.external,[]);assert.ok(!row.warnings.some(x=>/shader error|THREE.WebGLProgram|GL_INVALID|WebGL: INVALID/i.test(x)));row.pass=true;return;}
 if(process.env.ATMO_FULL_FRONT==='1'&&width>=1000&&mode!=='baseline'&&!['fallback','airfallback','artist'].includes(mode)){await button('DAWN').click();await shot('dawn-front');await button('SUNSET').click();await shot('sunset-front');await day.click();}
 if(!['fallback','airfallback','artist'].includes(mode)){
  if(width>=1000&&mode!=='baseline'){
   const r=await c.boundingBox();await p.mouse.move(r.x+r.width*.07,r.y+r.height*.66);await p.mouse.down();await p.mouse.move(r.x+r.width*.07+r.height*.25,r.y+r.height*.66,{steps:8});await p.mouse.up();await shot('day-side');
   await button('DAWN').click();await shot('dawn-side');await button('SUNSET').click();await shot('sunset-side');await night.click();await shot('night-side');
   await day.click();await button('RAIN OFF').click();await p.waitForFunction(()=>window.__atmo.latest.terrain?.uRain===1,{},{timeout:120000});await shot('rain-side');
  }else if(mode!=='baseline'){await night.click();await shot('night-front');if(mode==='physical'&&process.env.CLOUD_CONTEXT==='1'){
    await day.click();await c.evaluate(el=>{const e=el.getContext('webgl2').getExtension('WEBGL_lose_context');if(!e)throw Error('context loss unavailable');window.__cloudLoss=e;e.loseContext()});
    await p.waitForFunction(()=>document.querySelector('canvas')?.getContext('webgl2')?.isContextLost(),{},{timeout:30000});await p.waitForTimeout(500);await p.evaluate(()=>window.__cloudLoss.restoreContext());
    await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.mojaveReady==='true'&&!document.querySelector('canvas')?.getContext('webgl2')?.isContextLost(),{},{timeout:120000});
    contextRestored=true;await shot('context-restored');await p.setViewportSize({width:320,height:640});await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.mojaveCacheTarget?.startsWith('320x'),{},{timeout:90000});await shot('resized');
   }}
 }
 assert.deepEqual(row.errors,[]);assert.deepEqual(row.external,[]);assert.ok(!row.warnings.some(x=>/shader error|THREE.WebGLProgram|GL_INVALID|WebGL: INVALID/i.test(x)&&!(contextRestored&&/delete(?:VertexArray)?: object does not belong/i.test(x))),row.warnings.join('\n'));row.pass=true;
 }catch(e){row.failure=String(e);try{await p.screenshot({path:out+'/'+mode+'-'+width+'-FAIL.png'});row.gl=await p.evaluate(()=>window.__atmo)}catch{}throw e}finally{save();await p.close()}
}
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling']});try{if(process.env.ATMO_MOBILE_ONLY!=='1')for(const mode of (process.env.ATMO_MODES||'original,physical,fallback,airfallback,artist').split(','))await run(b,mode);if(process.env.ATMO_MOBILE==='1'||process.env.ATMO_MOBILE_ONLY==='1')for(const mode of ['original','physical'])await run(b,mode,390,844,'es')}finally{save();await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
