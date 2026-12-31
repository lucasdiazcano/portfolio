/* eslint-disable @typescript-eslint/no-require-imports -- actual CRT display witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.PIPBOY_BASE||'http://127.0.0.1:3456',out=process.env.PIPBOY_PHOSPHOR_OUT||'/tmp/pipboy-phosphor-native',arm=process.env.PIPBOY_PHOSPHOR_ARM||'candidate';fs.mkdirSync(out,{recursive:true});
(async()=>{const browser=await chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const rows=[];try{
 for(const [locale,w,h,touch] of (arm==='baseline'||arm==='contrast2')?[['en',1440,900,false]]:[['en',1440,900,false],['es',390,844,true],['en',320,640,false]]){
 const p=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:1,reducedMotion:'reduce',hasTouch:touch}),errors=[],external=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(base))external.push(r.url())});
 await p.addInitScript(()=>{
  const proto=window.WebGL2RenderingContext?.prototype,viewport=new WeakMap();window.__phosphorDraws={};if(!proto)return;
  const vp=proto.viewport;proto.viewport=function(x,y,w,h){viewport.set(this,w+'x'+h);return vp.apply(this,arguments)};
  for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
    const f=proto[name];if(!f)continue;proto[name]=function(...a){const k=viewport.get(this)||this.drawingBufferWidth+'x'+this.drawingBufferHeight;window.__phosphorDraws[k]=(window.__phosphorDraws[k]||0)+1;return f.apply(this,a)};
  }
 });
 const draws=async()=>p.evaluate(async()=>{let previous;const samples=[];for(let i=0;i<4;i++)await new Promise(r=>requestAnimationFrame(()=>{const s={...window.__phosphorDraws};if(previous){const d={};for(const k in s)d[k]=s[k]-(previous[k]||0);samples.push(d)}previous=s;r()}));return samples});
 const openRoute=async()=>{await p.goto(base+'/'+locale+'/pipboy');await p.locator('canvas[data-fit-distance][data-screen-ready=true]').waitFor({timeout:60000})};await openRoute();
 const c=p.locator('canvas[data-fit-distance][data-screen-ready=true]'),focus=p.getByRole('button',{name:locale==='es'?'Pantalla: enfocar':'Screen: focus',exact:true});
 const settled=async()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const shot=async(name)=>{await p.mouse.move(4,4);await settled();await p.screenshot({path:out+'/'+locale+'-'+w+'-'+name+'.png',timeout:45000})};
 const mode=async(name,brightness=1)=>p.waitForFunction(([n,b])=>{const c=document.querySelector('canvas[data-phosphor]');return c?.dataset.phosphor===n&&+c.dataset.phosphorBrightness===b},[name,brightness]);
 await focus.click();await p.waitForFunction(()=>document.querySelector('canvas[data-view-mode]')?.dataset.viewMode==='screen');
 if(arm==='baseline'){await shot('green');rows.push({locale,w,arm,fit:await c.getAttribute('data-fit-distance')});await p.close();continue;}
 const display=p.getByRole('button',{name:locale==='es'?'Ajustes de pantalla':'Display settings'});
 const section=p.getByRole('region',{name:locale==='es'?'Ajustes del fósforo CRT':'CRT phosphor settings'});
 const select=p.getByLabel(locale==='es'?'COLOR DEL FÓSFORO':'PHOSPHOR COLOR');
 await mode('green');await shot('green');const counts={green:w===1440?await draws():null};
 const fit=await c.getAttribute('data-fit-distance');const selected=await c.getAttribute('data-terminal-index');
 for(const theme of ['amber','ice','white']){
   await display.click();await section.waitFor();
   const box=await section.boundingBox();assert(box&&box.x>=0&&box.x+box.width<=w+1&&box.y+box.height<=h+1);
   await select.selectOption(theme);await mode(theme);await p.keyboard.press('Escape');await section.waitFor({state:'hidden'});
   assert.equal(await c.getAttribute('data-terminal-index'),selected);assert.equal(await c.getAttribute('data-fit-distance'),fit);
   await shot(theme);if(w===1440)counts[theme]=await draws();
 }
 if(arm==='contrast2'){assert.deepEqual(errors,[]);assert.deepEqual(external,[]);rows.push({locale,w,touch,fit,themeCount:4,counts,errors,external,contrast2:true});console.log('CONTRAST2 PASS',locale,w);await p.close();continue;}
 await display.click();const slider=p.getByLabel(locale==='es'?'BRILLO':'BRIGHTNESS');await slider.focus();await p.keyboard.press('Home');await mode('white',.8);await p.keyboard.press('End');await mode('white',1.15);await p.screenshot({path:out+'/'+locale+'-'+w+'-settings.png',timeout:45000});
 await p.reload();await c.waitFor({timeout:60000});await mode('white',1.15);
 await display.click();await p.getByRole('button',{name:locale==='es'?'RESTABLECER':'RESET',exact:true}).click();await mode('green');await p.keyboard.press('Escape');
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('pipboy-display-v1')).brightness),1);
 await p.evaluate(()=>localStorage.setItem('pipboy-display-v1','invalid'));await p.reload();await c.waitFor({timeout:60000});await mode('green');
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);rows.push({locale,w,touch,fit,themeCount:4,counts,errors,external});console.log('PASS',locale,w);await p.close();
 }
}finally{await browser.close();fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));}})().catch(e=>{console.error(e);process.exit(1)});
