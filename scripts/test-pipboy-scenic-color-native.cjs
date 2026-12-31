/* eslint-disable @typescript-eslint/no-require-imports -- real post-layout display control integration */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.PIPBOY_BASE||'http://127.0.0.1:3456',out=process.env.PIPBOY_SCENIC_COLOR_OUT||'/tmp/pipboy-h-color-native';fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const rows=[];try{
for(const [locale,w,h,theme,brightness,touch] of [['en',1440,900,'amber',1,false],['es',390,844,'amber',.8,true],['en',320,640,'ice',.8,false]]){
 const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:1,reducedMotion:'reduce',hasTouch:touch}),errors=[],external=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(base))external.push(r.url())});
 await p.goto(base+'/'+locale+'/pipboy');const c=p.locator('canvas[data-fit-distance][data-screen-ready=true]');await c.waitFor({timeout:90000});
 if(w<1440){await p.getByRole('button',{name:locale==='es'?'Pantalla: enfocar':'Screen: focus',exact:true}).click();await p.waitForFunction(()=>document.querySelector('canvas[data-terminal-layout]')?.dataset.terminalLayout==='compact')}
 const state=await c.getAttribute('data-terminal-index'),fit=await c.getAttribute('data-fit-distance'),display=p.getByRole('button',{name:locale==='es'?'Ajustes de pantalla':'Display settings'});await display.click();
 const panel=p.getByRole('region',{name:locale==='es'?'Ajustes del fósforo CRT':'CRT phosphor settings'});await panel.waitFor();const box=await panel.boundingBox();assert(box&&box.x>=0&&box.x+box.width<=w+1&&box.y+box.height<=h+1);
 await p.getByLabel(locale==='es'?'COLOR DEL FÓSFORO':'PHOSPHOR COLOR').selectOption(theme);
 if(brightness===.8){const slider=p.getByLabel(locale==='es'?'BRILLO':'BRIGHTNESS');await slider.focus();await p.keyboard.press('Home')}
 await p.waitForFunction(([t,b])=>{const c=document.querySelector('canvas[data-phosphor]');return c?.dataset.phosphor===t&&+c.dataset.phosphorBrightness===b},[theme,brightness]);
 await p.keyboard.press('Escape');await panel.waitFor({state:'hidden'});assert.equal(await c.getAttribute('data-terminal-index'),state);assert.equal(await c.getAttribute('data-fit-distance'),fit);
 await p.mouse.move(2,2);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await p.screenshot({path:out+'/'+locale+'-'+w+'-'+theme+'.png',timeout:90000});
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);rows.push({locale,w,h,theme,brightness,touch,box,fit,errors,external});console.log('SCENIC COLOR PASS',locale,w);await p.close();
}
}finally{await b.close();fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));}})().catch(e=>{console.error(e);process.exit(1)});
