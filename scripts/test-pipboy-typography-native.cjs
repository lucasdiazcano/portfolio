/* eslint-disable @typescript-eslint/no-require-imports -- actual CRT rhythm witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.PIPBOY_BASE||'http://127.0.0.1:3456',out=process.env.PIPBOY_TYPE_OUT||'/tmp/pipboy-typography-native';fs.mkdirSync(out,{recursive:true});
const vw=4.18*3.3/2.24,vh=4.18;
(async()=>{const browser=await chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const rows=[];try{
for(const [locale,touch] of [['en',false],['es',true]]){
 const p=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1,reducedMotion:'reduce',hasTouch:touch}),errors=[],external=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(base))external.push(r.url())});
 await p.addInitScript(()=>{window.__transitionReady=0;const old=window.setTimeout;window.setTimeout=function(fn,ms,...a){if(ms===150&&typeof fn==='function')return old(function(...args){try{return fn.apply(this,args)}finally{window.__transitionReady++}},ms,...a);return old(fn,ms,...a)}});
 await p.goto(base+'/'+locale+'/pipboy');const c=p.locator('canvas[data-fit-distance][data-screen-ready=true]');await c.waitFor({timeout:60000});
 await p.getByRole('button',{name:locale==='es'?'Pantalla: enfocar':'Screen: focus',exact:true}).click();await p.waitForFunction(()=>document.querySelector('canvas[data-view-mode]')?.dataset.viewMode==='screen');
 const d=await c.evaluate(e=>({rect:e.getBoundingClientRect().toJSON(),d:+e.dataset.fitDistance,size:e.dataset.focusScreenSize.split(',').map(Number)})),scale=d.rect.height/(2*Math.tan(Math.PI/8)*d.d);
 const tap=async(x,y)=>{const px=d.rect.x+d.rect.width/2+x/vw*d.size[0]*scale,py=d.rect.y+d.rect.height/2-y/vh*d.size[1]*scale;if(touch)await p.touchscreen.tap(px,py);else await p.mouse.click(px,py)};
 const wait=async(tab,index,detail=false)=>p.waitForFunction(([t,i,d])=>{const c=document.querySelector('canvas[data-terminal-tab]');return c?.dataset.terminalTab===t&&+c.dataset.terminalIndex===i&&(c.dataset.terminalDetail==='true')===d},[tab,index,detail],{timeout:25000});
 const key=async(k)=>{await c.focus();await p.keyboard.press(k)};
 const transition=async(k,t)=>{const before=await p.evaluate(()=>window.__transitionReady);await key(k);await wait(t,0);await p.waitForFunction(n=>window.__transitionReady>n,before)};
 const shot=async(name)=>{await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await p.screenshot({path:out+'/'+locale+'-'+name+'.png',timeout:45000})};
 await wait('STATS',0);await shot('stats-about');
 await transition('e','PROJECTS');await key('s');await wait('PROJECTS',1);await tap(1.30,-1.46);await wait('PROJECTS',1,true);await shot('project-long');await tap(0,-1.46);await wait('PROJECTS',1);
 await transition('e','SKILLS');await shot('skills-0');
 const seen=[0];for(let i=1;i<14;i++){await key('s');await wait('SKILLS',i);seen.push(i);if(i===5||i===10)await shot('skills-'+i)}
 await tap(0,.51-4*.43);await p.waitForTimeout(250);await wait('SKILLS',13);
 await tap(0,.51);await wait('SKILLS',10);await transition('e','DATA');await shot('data-education');
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);rows.push({locale,touch,seen,errors,external});console.log('PASS',locale,seen.length);await p.close();
}
}finally{await browser.close();fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));}})().catch(e=>{console.error(e);process.exit(1)});
