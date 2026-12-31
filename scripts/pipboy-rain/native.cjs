/* eslint-disable @typescript-eslint/no-require-imports -- actual WebGL witness */
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict');
const base=process.env.PIP_RAIN_BASE||'http://127.0.0.1:3456',out=process.env.PIP_RAIN_OUT||'/tmp/pipboy-rain-native',mode=process.env.PIP_RAIN_MODE||'candidate';
fs.mkdirSync(out,{recursive:true});const rows=[],save=()=>fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));
async function frames(p,n=8){await p.evaluate(n=>new Promise(r=>{let i=0;function f(){if(++i>=n)r();else requestAnimationFrame(f)}requestAnimationFrame(f)}),n)}
async function instrument(p){await p.addInitScript(()=>{
 const W=WebGL2RenderingContext.prototype,S=window.__rain={draws:0,uploads:0,bytes:0,allocs:0,pointStates:[],buffers:[],positionSamples:[],sceneDraws:0,quad:0};
 const uniformNames=new WeakMap(),buf=new WeakMap(),ids=new WeakMap(),rainBuffers=new WeakSet(),progs=new WeakMap(),active=new WeakMap();let next=0;
 function id(b){if(!ids.has(b))ids.set(b,++next);return ids.get(b)}
 const bind=W.bindBuffer;W.bindBuffer=function(t,b){if(t===this.ARRAY_BUFFER)buf.set(this,b);return bind.call(this,t,b)};
 const data=W.bufferData;W.bufferData=function(t,a,u,...args){const b=buf.get(this);if(t===this.ARRAY_BUFFER&&a instanceof Float32Array&&a.length===4500&&u===this.DYNAMIC_DRAW&&b){rainBuffers.add(b);S.allocs++;S.buffers.push(id(b));S.bytes+=a.byteLength;S.positionSamples.push(Array.from(a.slice(0,12)))}return data.call(this,t,a,u,...args)};
 const sub=W.bufferSubData;W.bufferSubData=function(t,o,a,...args){const b=buf.get(this);if(t===this.ARRAY_BUFFER&&b&&rainBuffers.has(b)){S.uploads++;S.bytes+=a.byteLength;if(S.positionSamples.length<120)S.positionSamples.push(Array.from(a.slice(0,12)))}return sub.call(this,t,o,a,...args)};
 const loc=W.getUniformLocation;W.getUniformLocation=function(p,n){if(n==='uEye'||n==='uHorizon')progs.set(p,'scene');if(n==='uScenicDepth')progs.set(p,'quad');const l=loc.call(this,p,n);if(l)uniformNames.set(l,n);return l};
 const uni=W.uniform1f;W.uniform1f=function(l,v){if(uniformNames.get(l)==='uRain')S.rain=v;return uni.call(this,l,v)};
 const use=W.useProgram;W.useProgram=function(p){active.set(this,p);return use.call(this,p)};
 for(const name of ['drawArrays','drawElements','drawElementsInstanced','drawArraysInstanced']){
  const old=W[name];W[name]=function(...args){
   const kind=progs.get(active.get(this));if(kind==='scene')S.sceneDraws++;if(kind==='quad')S.quad++;
   if(name==='drawArrays'&&args[0]===this.POINTS&&args[2]===1500){
    S.draws++;if(S.pointStates.length<120)S.pointStates.push({depth:this.isEnabled(this.DEPTH_TEST),mask:this.getParameter(this.DEPTH_WRITEMASK),blend:this.isEnabled(this.BLEND),func:this.getParameter(this.DEPTH_FUNC),depthBits:this.getParameter(this.DEPTH_BITS),pointRange:Array.from(this.getParameter(this.ALIASED_POINT_SIZE_RANGE))});
   }
   return old.apply(this,args)
  }
 }
})}
async function run(b,locale,width,height){
 const p=await b.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce',hasTouch:width<1000}),row={locale,width,height,mode,shots:[],errors:[],warnings:[],external:[]};rows.push(row);
 p.on('pageerror',e=>row.errors.push(e.message));p.on('console',m=>{if(['warning','error'].includes(m.type()))row.warnings.push(m.text())});p.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(base))row.external.push(r.url())});
 await instrument(p);
 if(process.env.PIP_RAIN_BLOCK_ATLAS==='1')await p.route('**/atmosphere-single-scatter.rgba16f',r=>r.abort());
 try{
 await p.goto(base+'/'+locale+'/pipboy',{waitUntil:'domcontentloaded'});
 const c=p.locator('canvas[data-mojave-ready="true"][data-screen-ready="true"]');await c.waitFor({timeout:120000});
 const button=n=>p.getByRole('button',{name:n,exact:true}),off=locale==='es'?'LLUVIA NO':'RAIN OFF',on=locale==='es'?'LLUVIA SÍ':'RAIN ON';
 const snap=()=>p.evaluate(()=>JSON.parse(JSON.stringify(window.__rain)));
 async function shot(name,wet){
  await frames(p,12);const before=await snap();await frames(p,8);const after=await snap();const delta={draws:after.draws-before.draws,uploads:after.uploads-before.uploads,sceneDraws:after.sceneDraws-before.sceneDraws,quad:after.quad-before.quad};
  if(mode==='candidate'){if(wet){assert.ok(delta.draws>=4&&delta.uploads>=4,JSON.stringify(delta));assert.ok(after.pointStates.every(v=>v.depth&&!v.mask&&v.blend&&v.depthBits>=24));assert.ok(after.positionSamples.some((v,i)=>i>0&&v.some((x,j)=>x!==after.positionSamples[i-1][j])))}else{assert.equal(delta.draws,0);assert.equal(delta.uploads,0)}}
  assert.equal(delta.sceneDraws,0,'scenery must settle independently of local rain');assert.ok(delta.quad>=4);
  await p.screenshot({path:`${out}/${locale}-${width}-${name}.png`,timeout:60000});row.shots.push({name,delta,after,dataset:await c.evaluate(e=>({...e.dataset}))});save();console.log('ACTUAL',mode,width,name,delta,after.allocs);
 }
 await shot('dry-initial',false);
 await button(off).click();await p.waitForFunction(()=>window.__rain.rain===1,{},{timeout:120000});await shot('wet-1',true);
 if(process.env.PIP_RAIN_MOTION==='1'){for(let i=0;i<3;i++){await frames(p,1);await p.screenshot({path:`${out}/${locale}-${width}-wet-motion-${i}.png`})}}
 if(process.env.PIP_RAIN_VISUAL_ONLY==='1'){assert.deepEqual(row.errors,[]);assert.deepEqual(row.external,[]);row.pass=true;return;}
 if(process.env.PIP_RAIN_CONTROLS==='1'&&mode==='candidate'){
  await c.evaluate(e=>e.focus());await p.keyboard.press('e');await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.terminalTab==='PROJECTS',{},{timeout:30000});
  await button(locale==='es'?'Pantalla: enfocar':'Screen: focus').click();await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.viewMode==='screen',{},{timeout:30000});await shot('wet-focus',true);
  await button(locale==='es'?'Recentrar dispositivo':'Reset view').click();await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.viewMode==='device',{},{timeout:30000});await shot('wet-reset',true);
 }
 if(process.env.PIP_RAIN_CONTEXT==='1'&&mode==='candidate'){
  await c.evaluate(el=>{const e=el.getContext('webgl2').getExtension('WEBGL_lose_context');if(!e)throw Error('no context test extension');window.__rainLoss=e;e.loseContext()});
  await p.waitForFunction(()=>document.querySelector('canvas')?.getContext('webgl2')?.isContextLost(),{},{timeout:30000});await p.waitForTimeout(500);await p.evaluate(()=>window.__rainLoss.restoreContext());
  await c.waitFor({timeout:120000});await p.waitForTimeout(2000);await shot('wet-context-restored',true);
  await p.setViewportSize({width:320,height:640});await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.mojaveCacheTarget?.startsWith('320x')&&document.querySelector('canvas')?.dataset.mojaveReady==='true',{},{timeout:120000});await shot('wet-resized',true);
 }
 await button(on).click();await p.waitForFunction(()=>window.__rain.rain===0,{},{timeout:120000});await shot('dry-again',false);
 if(mode==='baseline'){assert.deepEqual(row.errors,[]);assert.deepEqual(row.external,[]);row.pass=true;return;}
 await button(off).click();await p.waitForFunction(()=>window.__rain.rain===1,{},{timeout:120000});await shot('wet-2',true);
 if(process.env.PIP_RAIN_CONTEXT!=='1'&&mode==='candidate'){const r=row.shots;assert.equal(r[1].after.allocs,1);assert.equal(r.at(-1).after.allocs,1,'same GPU attribute across toggles')}
 await button(on).click();await p.waitForFunction(()=>window.__rain.rain===0,{},{timeout:120000});await shot('dry-final',false);
 assert.deepEqual(row.errors,[]);assert.deepEqual(row.external,[]);row.pass=true;
 }catch(e){row.failure=String(e);await p.screenshot({path:`${out}/${locale}-${width}-FAIL.png`}).catch(()=>{});throw e}finally{save();await p.close()}
}
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{const a=process.env.PIP_RAIN_WIDTH==='390'?['es',390,844]:['en',1000,700];await run(b,...a)}finally{save();await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
