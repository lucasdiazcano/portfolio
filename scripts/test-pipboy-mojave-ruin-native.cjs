/* eslint-disable @typescript-eslint/no-require-imports -- actual native witness */
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict');
const out=process.env.RUIN_OUT||'/tmp/mojave-v10b-native',baseline=process.env.RUIN_BASELINE||'http://127.0.0.1:3456',candidate=process.env.RUIN_CANDIDATE||'http://127.0.0.1:3457';fs.mkdirSync(out,{recursive:true});const rows=[];
const save=()=>fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));
async function instrument(p){await p.addInitScript(()=>{
 const W=WebGL2RenderingContext.prototype,programs=new WeakMap(),locs=new WeakMap(),active=new WeakMap();
 const get=p=>{if(!p)return null;if(!programs.has(p))programs.set(p,{});return programs.get(p)};
 const state=window.__ao={draws:0,latest:null,sceneDraws:{},r8:[],r8mip:0,glErrors:[]},bound=new WeakMap(),r8tex=new WeakSet();
 const getLoc=W.getUniformLocation;W.getUniformLocation=function(p,name){const l=getLoc.call(this,p,name);if(l)locs.set(l,{p,name});return l;};
 const use=W.useProgram;W.useProgram=function(p){active.set(this,p);return use.call(this,p);};
 for(const method of ['uniform1f','uniform3f','uniform3fv','uniformMatrix4fv']){
  const f=W[method];W[method]=function(loc,...args){const l=locs.get(loc);if(l){let value=method==='uniform1f'?args[0]:method==='uniform3f'?args:method==='uniform3fv'?Array.from(args[0]).slice(0,3):Array.from(args[1]).slice(0,16);get(l.p)[l.name]=value;}return f.call(this,loc,...args);};
 }
 const binding=W.bindTexture;W.bindTexture=function(target,texture){if(target===this.TEXTURE_2D)bound.set(this,texture);return binding.call(this,target,texture);};
 for(const method of ['texImage2D','texStorage2D']){
  const f=W[method];W[method]=function(...a){const width=a[3],height=a[4];if(a[2]===this.R8&&width===1024&&height===1024){const t=bound.get(this);if(t)r8tex.add(t);state.r8.push({method,levels:a[1],internalFormat:a[2],width,height});}return f.apply(this,a);};
 }
 const gen=W.generateMipmap;W.generateMipmap=function(target){const t=bound.get(this);if(t&&r8tex.has(t))state.r8mip++;return gen.call(this,target);};
 const draw=W.drawElements;W.drawElements=function(mode,count,...args){const d=get(active.get(this));if(mode===this.TRIANGLES&&(d?.uEye||d?.uHorizon)){const k=({672:'sky',25296:'terrain',1296:'road',2448:'architecture',8064:'architecture',2928:'props'})[count];if(k)state.sceneDraws[k]=(state.sceneDraws[k]||0)+1;if(k==='architecture'){state.draws++;state.latest={...d,count};}}return draw.call(this,mode,count,...args);};
 const drawInst=W.drawElementsInstanced;W.drawElementsInstanced=function(mode,count,type,offset,instances){const d=get(active.get(this));if(mode===this.TRIANGLES&&d?.uEye){const k=({3579:'shrub',2700:'rock'})[count];if(k)state.sceneDraws[k]=(state.sceneDraws[k]||0)+1;}return drawInst.call(this,mode,count,type,offset,instances);};
});}
async function frames(p,n=8){await p.evaluate(n=>new Promise(r=>{let i=0;function f(){if(++i>=n)r();else requestAnimationFrame(f);}requestAnimationFrame(f);}),n);}
async function run(b,mode,width,height,loc,touch=false){
 const base=mode==='baseline'?baseline:candidate;
 const p=await b.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce',hasTouch:touch}),errors=[],warnings=[],external=[],row={mode,width,height,loc,errors,warnings,external,shots:[]};rows.push(row);
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')warnings.push(m.text());});p.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(base))external.push(r.url());});
 await instrument(p);
 try{
 await p.goto(base+'/'+loc+'/pipboy',{waitUntil:'domcontentloaded'});
 const c=p.locator('canvas[data-screen-ready="true"][data-fit-distance][data-mojave-ready="true"]');await c.waitFor({timeout:90000});
 await p.waitForFunction(()=>window.__ao.draws>0,undefined,{timeout:90000});
 const button=name=>p.getByRole('button',{name,exact:true}),day=button(loc==='es'?'DÍA':'DAY'),night=button(loc==='es'?'NOCHE':'NIGHT');
 async function shot(name){
 await frames(p,8);const d=await c.evaluate(el=>({dataset:{...el.dataset},rect:el.getBoundingClientRect().toJSON()})),gl=await p.evaluate(()=>window.__ao);
 assert.equal(d.dataset.mojaveMode,'cached-3d');assert.equal(+d.dataset.mojaveTriangles,mode==='baseline'?24338:26210);assert.ok(!d.dataset.mojaveFallback);
 assert.ok(gl.latest);assert.equal(gl.latest.count,mode==='baseline'?2448:8064);assert.deepEqual(Object.keys(gl.sceneDraws).sort(),['architecture','props','road','rock','shrub','sky','terrain']);assert.ok(Object.values(gl.sceneDraws).every(n=>n===gl.draws));
 const paints=+d.dataset.mojavePaints,draws=gl.draws;await frames(p,5);assert.equal(+await c.getAttribute('data-mojave-paints'),paints);assert.equal(await p.evaluate(()=>window.__ao.draws),draws);assert.deepEqual(await p.evaluate(()=>window.__ao.sceneDraws),gl.sceneDraws);
 await p.screenshot({path:out+'/'+mode+'-'+width+'-'+name+'.png',timeout:60000});
 row.shots.push({name,...d,gl});save();console.log('ACTUAL',mode,width,name,gl.latest.count,gl.latest.uSunDir,paints,draws,gl.sceneDraws);
 }
 if(process.env.RUIN_NIGHT_ONLY==='1'){await night.click();await shot('night-front');row.pass=true;return;}
 await day.click();await shot('day-front');if(process.env.RUIN_FRONT_ONLY==='1'){row.pass=true;return;}
 {
 if(process.env.RUIN_DAY_ONLY!=='1'){await night.click();await shot('night-front');await day.click();}
 if(width===1440){
 const r=await c.boundingBox();await p.mouse.move(r.x+r.width*.07,r.y+r.height*.66);await p.mouse.down();await p.mouse.move(r.x+r.width*.07+r.height*.25,r.y+r.height*.66,{steps:8});await p.mouse.up();await frames(p,8);await shot('day-side');
 const reset=button('Reset view');await reset.click();await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.viewMode==='device');
 await p.mouse.move(r.x+r.width*.07,r.y+r.height*.66);for(let notch=0;notch<24;notch++)await p.mouse.wheel(0,120);await frames(p,8);await shot('day-maxzoom');if(process.env.RUIN_DAY_ONLY!=='1'){await night.click();await shot('night-maxzoom');}
 }
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.ok(!warnings.some(x=>/shader error|THREE.WebGLProgram|GL_INVALID|WebGL: INVALID/i.test(x)),warnings.join('\n'));row.pass=true;
 }catch(e){row.failure=String(e);try{await p.screenshot({path:out+'/'+mode+'-'+width+'-FAIL.png'});row.gl=await p.evaluate(()=>window.__ao)}catch{}throw e;}finally{save();await p.close();}
}
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling']});try{
 for(const mode of (process.env.RUIN_MODES||'candidate,baseline').split(','))await run(b,mode,1440,900,'en');
 if(process.env.RUIN_MOBILE==='1')for(const mode of ['candidate','baseline'])await run(b,mode,390,844,'es',true);
}finally{save();await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
