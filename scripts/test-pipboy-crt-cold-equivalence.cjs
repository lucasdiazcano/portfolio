/* eslint-disable @typescript-eslint/no-require-imports -- actual cold-context diagnosis */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.PIPBOY_BASE||'http://127.0.0.1:3456',out=process.env.PIPBOY_CRT_COLD_OUT||'/tmp/pipboy-crt-cold';fs.mkdirSync(out,{recursive:true});
const launch=()=>chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
async function one(b,arm,label){
 const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,reducedMotion:'reduce'});const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{window.__inner=0;const G=window.WebGL2RenderingContext;if(!G)return;const p=G.prototype,sizes=new WeakMap(),v=p.viewport;p.viewport=function(x,y,w,h){sizes.set(this,w+'x'+h);return v.apply(this,arguments)};for(const n of ['drawElements','drawArrays','drawArraysInstanced','drawElementsInstanced']){const f=p[n];if(f)p[n]=function(...args){if(sizes.get(this)==='1024x696')window.__inner++;return f.apply(this,args)}}});
 await p.goto(base+'/es/pipboy?crtPass='+arm);const c=p.locator('canvas[data-fit-distance][data-screen-ready=true]');await c.waitFor({timeout:90000});
 const stable=async()=>p.evaluate(async cached=>{let prev=-1,steady=0;for(let i=0;i<36;i++){await new Promise(r=>requestAnimationFrame(r));const s=window.__inner;steady=(cached?s===prev:s>prev)?steady+1:0;prev=s;if(steady>=6)return s;}throw Error('not settled')},arm==='cached');
 const initial=await stable();await p.screenshot({path:out+'/'+label+'.png',timeout:90000});
 // Real user changes and returns to the same committed state/target. This
 // witnesses cache repaint without changing the shader, scene or camera.
 if(arm==='cached'){
  await c.focus();await p.keyboard.press('s');await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.terminalIndex==='1');await stable();
  await p.keyboard.press('w');await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.terminalIndex==='0');const after=await stable();assert(after>initial);
  await p.mouse.move(2,2);await p.screenshot({path:out+'/'+label+'-repaint.png',timeout:90000});
 }
 assert.deepEqual(errors,[]);await p.close();console.log('COLD WITNESS',label,initial);
}
(async()=>{
 for(const [arm,label] of [['continuous','cold-A1'],['cached','cold-B1'],['cached','cold-B2'],['continuous','cold-A2']]){
  const b=await launch();try{await one(b,arm,label)}finally{await b.close()}
 }
 const b=await launch();try{await one(b,'continuous','shared-A1');await one(b,'continuous','shared-A2');await one(b,'cached','shared-B1');await one(b,'continuous','shared-A3');}finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
