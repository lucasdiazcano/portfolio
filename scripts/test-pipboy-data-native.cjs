/* eslint-disable @typescript-eslint/no-require-imports -- actual native CRT witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.PIPBOY_BASE||'http://127.0.0.1:3456',out=process.env.PIPBOY_DATA_OUT||'/tmp/pipboy-data-native';fs.mkdirSync(out,{recursive:true});
const vw=4.18*3.3/2.24,vh=4.18;
(async()=>{const browser=await chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const rows=[];try{
 for(const [locale,motion,touch] of [['en','no-preference',false],['es','reduce',true]]){
  const p=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1,reducedMotion:motion,hasTouch:touch}),errors=[],external=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(base))external.push(r.url())});
  await p.addInitScript(()=>{window.__dataTransition=0;const original=window.setTimeout;window.setTimeout=function(fn,ms,...a){if(ms===150&&typeof fn==='function')return original(function(...args){try{return fn.apply(this,args)}finally{window.__dataTransition++}},ms,...a);return original(fn,ms,...a)}});
  await p.goto(base+'/'+locale+'/pipboy');const c=p.locator('canvas[data-fit-distance][data-screen-ready=true]');await c.waitFor({timeout:60000});
  const wait=async(index)=>p.waitForFunction(i=>{const c=document.querySelector('canvas[data-terminal-tab]');return c?.dataset.terminalTab==='DATA'&&+c.dataset.terminalIndex===i},index,{timeout:20000});
  const key=async(k)=>{await c.focus();await p.keyboard.press(k)};
  const shot=async(name)=>{await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await p.screenshot({path:out+'/'+locale+'-'+name+'.png',timeout:30000})};
  const prior=await p.evaluate(()=>window.__dataTransition);await key('q');await wait(0);await p.waitForFunction(n=>window.__dataTransition>n,prior);
  await shot('device-education');for(let i=1;i<3;i++){await key('s');await wait(i);if(i===2)await shot('device-contact');}
  await p.getByRole('button',{name:locale==='es'?'Pantalla: enfocar':'Screen: focus',exact:true}).click();await p.waitForFunction(()=>document.querySelector('canvas[data-view-mode]')?.dataset.viewMode==='screen');
  const ds=await c.evaluate(e=>({rect:e.getBoundingClientRect().toJSON(),d:+e.dataset.fitDistance,size:e.dataset.focusScreenSize.split(',').map(Number)})),scale=ds.rect.height/(2*Math.tan(Math.PI/8)*ds.d);
  const tap=async(x,y)=>{const px=ds.rect.x+ds.rect.width/2+x/vw*ds.size[0]*scale,py=ds.rect.y+ds.rect.height/2-y/vh*ds.size[1]*scale;if(touch)await p.touchscreen.tap(px,py);else await p.mouse.click(px,py)};
  const seen=[];for(let i=0;i<3;i++){await tap(-1.53,.60-i*.57);await wait(i);seen.push(i);await shot('focused-'+i);}
  await tap(.8,.03);await p.waitForTimeout(250);await wait(2);assert.equal(p.url(),base+'/'+locale+'/pipboy');
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);rows.push({locale,motion,touch,seen,errors,external});console.log('PASS',locale,seen);await p.close();
 }
}finally{await browser.close();fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));}})().catch(e=>{console.error(e);process.exit(1)});
