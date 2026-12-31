/* eslint-disable @typescript-eslint/no-require-imports -- actual mobile phosphor legibility witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.PIPBOY_BASE||'http://127.0.0.1:3456',out=process.env.PIPBOY_PHOSPHOR_MIN_OUT||'/tmp/pipboy-phosphor-minimum';fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const rows=[];try{
for(const [locale,w,h,theme,touch] of [['es',390,844,'amber',true],['en',320,640,'ice',false]]){
const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:1,reducedMotion:'reduce',hasTouch:touch}),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto(base+'/'+locale+'/pipboy');const c=p.locator('canvas[data-fit-distance][data-screen-ready=true]');await c.waitFor({timeout:60000});await p.getByRole('button',{name:locale==='es'?'Pantalla: enfocar':'Screen: focus',exact:true}).click();await p.waitForFunction(()=>document.querySelector('canvas[data-terminal-layout]')?.dataset.terminalLayout==='compact');
await p.getByRole('button',{name:locale==='es'?'Ajustes de pantalla':'Display settings'}).click();await p.getByLabel(locale==='es'?'COLOR DEL FÓSFORO':'PHOSPHOR COLOR').selectOption(theme);const slider=p.getByLabel(locale==='es'?'BRILLO':'BRIGHTNESS');await slider.focus();await p.keyboard.press('Home');await p.waitForFunction(t=>{const c=document.querySelector('canvas[data-phosphor]');return c?.dataset.phosphor===t&&c.dataset.phosphorBrightness==='0.8'},theme);await p.keyboard.press('Escape');await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await p.screenshot({path:out+'/'+locale+'-'+w+'-'+theme+'-minimum.png',timeout:45000});
assert.deepEqual(errors,[]);rows.push({locale,w,theme,touch,brightness:.8,errors});console.log('PASS',locale,w,theme);await p.close();
}
}finally{await b.close();fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));}})().catch(e=>{console.error(e);process.exit(1)});
