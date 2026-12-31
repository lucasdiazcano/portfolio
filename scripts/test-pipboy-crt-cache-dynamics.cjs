/* eslint-disable @typescript-eslint/no-require-imports -- actual native cache dynamics */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.PIPBOY_BASE||'http://127.0.0.1:3456',out=process.env.PIPBOY_CRT_DYNAMIC_OUT||'/tmp/pipboy-crt-cache-dynamic';fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const rows=[];try{
 for(const arm of ['continuous','cached']){
  const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,reducedMotion:'no-preference',hasTouch:true}),errors=[],external=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(base))external.push(r.url())});
  await p.addInitScript(()=>{
   const stats=window.__cacheDynamics={inner:0,outer:0,frames:[],context:[]};
   const G=window.WebGL2RenderingContext;if(!G)return;const proto=G.prototype,sizes=new WeakMap(),v=proto.viewport;
   proto.viewport=function(x,y,w,h){sizes.set(this,w+'x'+h);return v.apply(this,arguments)};
   for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
    const f=proto[name];if(!f)continue;proto[name]=function(...args){if(sizes.get(this)==='1024x696')stats.inner++;else stats.outer++;return f.apply(this,args)};
   }
   const frame=t=>{const c=document.querySelector('canvas[data-fit-distance]');stats.frames.push({t,inner:stats.inner,outer:stats.outer,ready:c?.dataset.screenReady??null,tab:c?.dataset.terminalTab??null,index:c?.dataset.terminalIndex??null});requestAnimationFrame(frame)};requestAnimationFrame(frame);
   document.addEventListener('webglcontextlost',()=>stats.context.push('lost'),true);
   document.addEventListener('webglcontextrestored',()=>stats.context.push('restored'),true);
  });
  await p.goto(base+'/en/pipboy?crtPass='+arm);const c=p.locator('canvas[data-fit-distance]');await c.waitFor({timeout:90000});
  await p.waitForFunction(()=>document.querySelector('canvas[data-fit-distance]')?.dataset.screenReady==='true',{},{timeout:90000});
  const settled=async()=>{
   return p.evaluate(async cached=>{let prev=null,steady=0,frames=[];for(let i=0;i<64;i++){
    await new Promise(r=>requestAnimationFrame(r));const s=window.__cacheDynamics,cur={inner:s.inner,outer:s.outer};
    if(prev){const d={inner:cur.inner-prev.inner,outer:cur.outer-prev.outer};frames.push(d);steady=(cached?d.inner===0&&d.outer>0:d.inner>0&&d.outer>0)?steady+1:0;}prev=cur;if(steady>=6)break;
   }return {steady,frames}},arm==='cached');
  };
  assert((await settled()).steady>=6);
  const before=await p.evaluate(()=>({t:performance.now(),inner:window.__cacheDynamics.inner}));
  await c.focus();await p.keyboard.press('e');await p.waitForFunction(()=>document.querySelector('canvas[data-terminal-tab]')?.dataset.terminalTab==='PROJECTS');
  assert((await settled()).steady>=6);
  const after=await p.evaluate(t=>({inner:window.__cacheDynamics.inner,frames:window.__cacheDynamics.frames.filter(f=>f.t>=t)}),before.t);
  assert(after.inner>before.inner);
  const active=after.frames.slice(1).filter((f,i)=>f.inner>after.frames[i].inner&&f.outer>after.frames[i].outer);
  // In true normal motion, ensure more than one actual inner pass was drawn
  // during the live transition. Do not infer this from timing or React state.
  assert(active.length>=2,[arm,'normal transition frames',active.length,after.frames]);
  const boot=await p.evaluate(()=>window.__cacheDynamics.frames.filter(f=>f.ready==='false'));
  assert(boot.length>0&&boot.some(f=>f.inner>0),[arm,'boot frames',boot]);
  await p.screenshot({path:out+'/'+arm+'-normal-projects.png',timeout:90000});
  // Deterministic fixed pose for actual lost/restored texture witnesses.
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.getByRole('button',{name:'Screen: focus',exact:true}).click();
  await p.waitForFunction(()=>document.querySelector('canvas[data-view-mode]')?.dataset.viewMode==='screen');
  assert((await settled()).steady>=6);
  await p.mouse.move(2,2);
  await p.screenshot({path:out+'/'+arm+'-before-context.png',timeout:90000});
  const has=await c.evaluate(e=>{const ext=e.getContext('webgl2')?.getExtension('WEBGL_lose_context');if(!ext)return false;window.__crtLoseExt=ext;ext.loseContext();return true;});
  if(has){
   await p.waitForFunction(()=>window.__cacheDynamics.context.includes('lost'),{},{timeout:20000});
   const oldInner=await p.evaluate(()=>window.__cacheDynamics.inner);
   await p.evaluate(()=>window.__crtLoseExt.restoreContext());
   await p.waitForFunction(()=>window.__cacheDynamics.context.includes('restored'),{},{timeout:30000});
   await p.waitForFunction(n=>window.__cacheDynamics.inner>n,oldInner,{timeout:45000});
   assert((await settled()).steady>=6);
   await p.screenshot({path:out+'/'+arm+'-after-context.png',timeout:90000});
  }
  const context=await p.evaluate(()=>window.__cacheDynamics.context);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  rows.push({arm,bootFrames:boot,transition:after.frames,activeFrames:active.length,context,contextSupported:has,errors,external});
  console.log('DYNAMIC PASS',arm,'boot',boot.length,'active',active.length,'context',context);
  await p.close();
 }
}finally{await b.close();fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));}})().catch(e=>{console.error(e);process.exit(1)});
