/* eslint-disable @typescript-eslint/no-require-imports -- actual browser test */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.PIPBOY_BASE||'http://127.0.0.1:3456',out=process.env.PIPBOY_SKILL_OUT||'/tmp/pipboy-skills-native',arm=process.env.PIPBOY_SKILL_ARM||'candidate';fs.mkdirSync(out,{recursive:true});
const vw=4.18*3.3/2.24,vh=4.18;
(async()=>{const browser=await chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const rows=[];try{
 for(const [locale,motion,touch] of (arm==='baseline'?[['en','reduce',false]]:[['en','no-preference',false],['es','reduce',true]])){
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1,reducedMotion:motion,hasTouch:touch}),errors=[],external=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(base))external.push(r.url())});
 await page.addInitScript(()=>{window.__transitionReady=0;const old=window.setTimeout;window.setTimeout=function(fn,ms,...a){if(ms===150&&typeof fn==='function')return old(function(...args){try{return fn.apply(this,args)}finally{window.__transitionReady++}},ms,...a);return old(fn,ms,...a)};
  const proto=window.WebGL2RenderingContext?.prototype,viewports=new WeakMap();window.__skillDraws={};if(!proto)return;const vp=proto.viewport;proto.viewport=function(x,y,w,h){viewports.set(this,w+'x'+h);return vp.apply(this,arguments)};
  for(const n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){const f=proto[n];if(!f)continue;proto[n]=function(...a){const key=viewports.get(this)||this.drawingBufferWidth+'x'+this.drawingBufferHeight;window.__skillDraws[key]=(window.__skillDraws[key]||0)+1;return f.apply(this,a)}}
 });
 await page.goto(base+'/'+locale+'/pipboy');const canvas=page.locator('canvas[data-fit-distance][data-screen-ready=true]');await canvas.waitFor({timeout:60000});
 const wait=async(index)=>page.waitForFunction(i=>{const c=document.querySelector('canvas[data-terminal-tab]');return c?.dataset.terminalTab==='SKILLS'&&+c.dataset.terminalIndex===i},index,{timeout:20000});
 const key=async(k)=>{await canvas.focus();await page.keyboard.press(k)};
 const transition=async(k,tab)=>{const before=await page.evaluate(()=>window.__transitionReady);await key(k);await page.waitForFunction(t=>document.querySelector('canvas[data-terminal-tab]')?.dataset.terminalTab===t,tab);await page.waitForFunction(n=>window.__transitionReady>n,before)};
 const shot=async(name)=>{await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await page.screenshot({path:out+'/'+locale+'-'+name+'.png',timeout:30000})};
 await transition('e','PROJECTS');await transition('e','SKILLS');await wait(0);await shot('device-0');
 const firstDraws=await page.evaluate(async()=>{let prev;const rows=[];for(let i=0;i<7;i++)await new Promise(r=>requestAnimationFrame(()=>{const snap={...window.__skillDraws};if(prev){const d={};for(const k in snap)d[k]=snap[k]-(prev[k]||0);rows.push(d)}prev=snap;r()}));return rows});
 const seen=[0];for(let i=1;i<14;i++){await key('s');await wait(i);seen.push(i);}
 await shot('device-13');
 if(arm==='candidate'){
 await page.getByRole('button',{name:locale==='es'?'Pantalla: enfocar':'Screen: focus',exact:true}).click();await page.waitForFunction(()=>document.querySelector('canvas[data-view-mode]')?.dataset.viewMode==='screen');assert.equal(await canvas.getAttribute('data-terminal-layout'),'standard');
 const ds=await canvas.evaluate(c=>({rect:c.getBoundingClientRect().toJSON(),d:+c.dataset.fitDistance,size:c.dataset.focusScreenSize.split(',').map(Number)})),scale=ds.rect.height/(2*Math.tan(Math.PI/8)*ds.d);
 const click=async(x,y)=>{const px=ds.rect.x+ds.rect.width/2+x/vw*ds.size[0]*scale,py=ds.rect.y+ds.rect.height/2-y/vh*ds.size[1]*scale;if(touch)await page.touchscreen.tap(px,py);else await page.mouse.click(px,py)};
 await shot('focused-13');await key('s');await wait(0);await shot('focused-0');
 await click(0,.51-4*.43);await wait(4);await key('s');await wait(5);await shot('focused-5');
 await click(0,.51-4*.43);await wait(9);await key('s');await wait(10);await click(0,.51-3*.43);await wait(13);
 await click(0,.51-4*.43);await page.waitForTimeout(250);await wait(13);await key('s');await wait(0);await key('w');await wait(13);
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);rows.push({locale,motion,touch,arm,seen,firstDraws,errors,external});console.log('PASS',arm,locale,seen.length,firstDraws);await page.close();
 }
}finally{await browser.close();fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));}})().catch(e=>{console.error(e);process.exit(1)});
