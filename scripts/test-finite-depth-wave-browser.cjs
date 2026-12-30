/* eslint-disable @typescript-eslint/no-require-imports -- standalone browser witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.WAVE_TEST_URL||'http://127.0.0.1:3270',out=process.env.WAVE_TEST_OUT||'/tmp/finite-wave-browser';fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});const rows=[];
for(const [width,locale] of [[1280,'en'],[1280,'es'],[390,'es'],[320,'en']]){
 const p=await b.newPage({viewport:{width,height:1000},reducedMotion:'reduce'}),errors=[];await p.addInitScript(()=>localStorage.setItem('observable.graphics','static'));p.on('pageerror',e=>errors.push(e.message));
 await p.goto(`${base}/${locale}/projects/matter-engine#finite-depth-wave-lab`,{waitUntil:'domcontentloaded'});const panel=p.locator('#finite-depth-wave-lab');await panel.waitFor();
 const get=key=>panel.getAttribute(key);assert.equal(await get('data-playing'),'false');
 const wave=panel.getByRole('group',{name:locale==='es'?'Longitud de onda orbital':'Orbital wavelength'}),depth=panel.getByRole('group',{name:locale==='es'?'Profundidad relativa':'Relative depth'});
 await wave.getByRole('button',{name:locale==='es'?'17,2 mm':'17.2 mm'}).click();await depth.getByRole('button',{name:'¼ λ'}).click();assert(Math.abs(Number(await panel.locator('[data-orbit-phase-speed]').getAttribute('data-orbit-phase-speed'))-.2214479328)<1e-9);
 assert(Math.abs(Number(await panel.locator('[data-orbit-group-speed]').getAttribute('data-orbit-group-speed'))-.2511088529)<1e-9);
 const slider=panel.getByRole('slider');await slider.fill('0.25');assert(Math.abs(Number(await get('data-wave-phase'))-Math.PI/2)<1e-10);
 const dots=()=>panel.locator('svg').first().locator('circle').evaluateAll(nodes=>nodes.map(x=>[Number(x.getAttribute('cx')),Number(x.getAttribute('cy'))]));
 const before=await dots();await slider.fill('0.5');const after=await dots();assert(before.some((p,i)=>p[0]!==after[i][0]||p[1]!==after[i][1]));assert(before.slice(-7).every((p,i)=>p[1]===after.slice(-7)[i][1]),'bed vertical movement');
 await panel.getByRole('button',{name:locale==='es'?'Ampliar movimiento ×5':'Magnify motion ×5'}).click();assert.equal(await get('data-motion-magnification'),'5');
 await depth.getByRole('button',{name:'⅛ λ'}).click();await slider.fill('0.125');await panel.screenshot({path:`${out}/shallow-${width}-${locale}.png`});
 await depth.getByRole('button',{name:'1 λ'}).click();await panel.screenshot({path:`${out}/deep-${width}-${locale}.png`});
 await panel.getByRole('button',{name:locale==='es'?'Movimiento ampliado ×5':'Motion magnified ×5'}).click();assert.equal(await get('data-motion-magnification'),'1');await panel.screenshot({path:`${out}/true-scale-${width}-${locale}.png`});
 await panel.getByRole('button',{name:locale==='es'?'Reproducir':'Play',exact:true}).click();assert.equal(await get('data-playing'),'true');const initial=Number(await get('data-wave-phase'));await p.waitForTimeout(350);assert.notEqual(Number(await get('data-wave-phase')),initial);await panel.getByRole('button',{name:locale==='es'?'Pausar':'Pause',exact:true}).click();const stopped=await get('data-wave-phase');await p.waitForTimeout(200);assert.equal(await get('data-wave-phase'),stopped);
 await slider.focus();await p.keyboard.press('Home');assert.equal(Number(await get('data-wave-phase')),0);
 const layout=await panel.evaluate(e=>({overflow:e.scrollWidth-e.clientWidth,page:document.documentElement.scrollWidth-innerWidth,controls:[...e.querySelectorAll('button,input')].map(x=>x.getBoundingClientRect().height)}));assert(layout.overflow<=1&&layout.page<=1&&layout.controls.every(x=>x>=44),JSON.stringify(layout));assert.equal(errors.length,0,errors.join(';'));
 rows.push({width,locale,layout,dots:before.length});await p.close()
}
const p=await b.newPage({viewport:{width:320,height:1000},javaScriptEnabled:false});await p.goto(`${base}/es/projects/matter-engine#finite-depth-wave-lab`,{waitUntil:'domcontentloaded'});let panel=p.locator('#finite-depth-wave-lab');assert.equal(await panel.locator('svg').count(),3);assert.equal(await panel.getByRole('slider').isVisible(),false);await p.close();
await b.close();fs.writeFileSync(`${out}/results.json`,JSON.stringify(rows,null,2));console.log(rows)
})().catch(e=>{console.error(e);process.exit(1)});
