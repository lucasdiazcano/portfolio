/* eslint-disable @typescript-eslint/no-require-imports -- actual frame scheduling witness */
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict');
const A=process.env.PIP_RAIN_A||'http://127.0.0.1:3455',B=process.env.PIP_RAIN_B||'http://127.0.0.1:3456',out=process.env.PIP_RAIN_PERF_OUT||'/tmp/pipboy-rain-perf.json',seconds=Number(process.env.PIP_RAIN_PERF_MS||8000),rows=[];assert.ok(seconds>=6000);
async function arm(b,tag,width,height){
 const p=await b.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce'}),url=tag==='A'?A:B;
 const row={tag,width,height,seconds,states:{},errors:[]};rows.push(row);p.on('pageerror',e=>row.errors.push(e.message));
 await p.addInitScript(()=>{const W=WebGL2RenderingContext.prototype,loc=W.getUniformLocation,names=new WeakMap(),S=window.__rainPerf={rain:-1,points:0,total:0};W.getUniformLocation=function(p,n){const l=loc.call(this,p,n);if(l)names.set(l,n);return l};const u=W.uniform1f;W.uniform1f=function(l,v){if(names.get(l)==='uRain')S.rain=v;return u.call(this,l,v)};for(const k of ['drawArrays','drawElements','drawElementsInstanced','drawArraysInstanced']){const f=W[k];W[k]=function(...a){S.total++;if(k==='drawArrays'&&a[0]===this.POINTS&&a[2]===1500)S.points++;return f.apply(this,a)}}});
 try{
 await p.goto(url+'/en/pipboy',{waitUntil:'domcontentloaded'});await p.locator('canvas[data-mojave-ready="true"][data-screen-ready="true"]').waitFor({timeout:120000});
 await p.waitForFunction(()=>window.__rainPerf.rain===0,{},{timeout:120000});await p.waitForTimeout(1200);
 for(const state of ['dry','wet']){
  if(state==='wet'){await p.getByRole('button',{name:'RAIN OFF',exact:true}).click();await p.waitForFunction(()=>window.__rainPerf.rain===1,{},{timeout:120000});await p.waitForTimeout(1200)}
  row.states[state]=await p.evaluate(ms=>new Promise(resolve=>{const frames=[],s=window.__rainPerf,start=performance.now(),initial={...s};let prev=null;function step(t){if(prev!==null)frames.push(t-prev);prev=t;if(performance.now()-start<ms)requestAnimationFrame(step);else resolve({frames,pointDraws:s.points-initial.points,totalDraws:s.total-initial.total,elapsed:performance.now()-start})}requestAnimationFrame(step)}),seconds);
  assert.ok(row.states[state].frames.length>=8);
  if(state==='dry'||tag==='A')assert.equal(row.states[state].pointDraws,0);else assert.ok(row.states[state].pointDraws>=8);
  console.log('timed',tag,width,state,row.states[state].frames.length,row.states[state].pointDraws);
 }
 assert.deepEqual(row.errors,[]);
 }finally{fs.writeFileSync(out,JSON.stringify(rows,null,2));await p.close()}
}
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling']});try{for(const [w,h] of [[1000,700],[390,844]].filter(([w])=>!process.env.PIP_RAIN_PERF_WIDTH||String(w)===process.env.PIP_RAIN_PERF_WIDTH))for(const t of (process.env.PIP_RAIN_PERF_ORDER||'ABBA'))await arm(b,t,w,h)}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
