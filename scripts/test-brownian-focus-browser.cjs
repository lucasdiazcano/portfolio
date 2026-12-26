/* eslint-disable @typescript-eslint/no-require-imports -- standalone browser QA */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.TRAP_TEST_URL||'http://127.0.0.1:3225',out=process.env.TRAP_TEST_OUT||'/tmp/focus-proof';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 const rows=[];
 for(const [width,locale] of [[1280,'en'],[768,'es'],[390,'es'],[320,'en']]){
  const es=locale==='es',errors=[];
  const p=await b.newPage({viewport:{width,height:1000},deviceScaleFactor:1,reducedMotion:'reduce',hasTouch:width<=390});
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base+'/'+locale+'/projects/matter-engine#brownian-trap-lab',{waitUntil:'domcontentloaded',timeout:45000});
  const s=p.locator('#brownian-trap-lab');const slider=s.locator('[data-brownian-focus-slider]');
  await slider.scrollIntoViewIfNeeded();await p.waitForFunction(()=>document.querySelector('#brownian-trap-lab')?.dataset.brownianOptics==='ready',{},{timeout:10000});
  const state=()=>s.evaluate(el=>({time:el.dataset.brownianTime,playing:el.dataset.brownianPlaying,positions:[...el.querySelectorAll('article')].slice(0,2).map(e=>e.innerText)}));
  const pixels=()=>s.locator('canvas').first().evaluate(c=>c.toDataURL());
  const initial=await state(),before=await pixels();assert.equal(initial.time,'0.000000');
  assert.equal(await slider.inputValue(),'0');
  const focus=await s.getAttribute('data-brownian-focus');assert.equal(focus,'0.00');
  if(width===1280)await s.locator('[aria-label="Digitally magnified view of the computed bead at the focus plane."]').screenshot({path:path.join(out,'focused-magnifier.png')});
  await slider.focus();await p.keyboard.press('End');
  assert.equal(await slider.inputValue(),'6');assert.equal(await s.getAttribute('data-brownian-focus'),'1.50');
  const defocused=await pixels();assert.notEqual(before,defocused);
  assert.deepEqual(await state(),initial);
  assert.match(await s.innerText(),es?/56,7%/:/56\.7%/);
  if(width===1280||width===390)await s.screenshot({path:path.join(out,'defocus-'+width+'.png')});
  await slider.focus();await p.keyboard.press('Home');
  assert.equal(await slider.inputValue(),'-6');assert.equal(await pixels(),defocused);assert.deepEqual(await state(),initial);
  for(let j=0;j<6;j++)await p.keyboard.press('ArrowRight');
  assert.equal(await slider.inputValue(),'0');assert.equal(await pixels(),before);
  const step=s.getByRole('button',{name:es?'Un cuadro':'One frame',exact:true});
  await step.click();const stepped=await state();assert.equal(stepped.time,'0.033333');
  const steppedPixels=await pixels();
  await slider.focus();await p.keyboard.press('End');assert.notEqual(await pixels(),steppedPixels);assert.deepEqual(await state(),stepped);
  await slider.focus();await p.keyboard.press('Home');for(let j=0;j<6;j++)await p.keyboard.press('ArrowRight');assert.equal(await pixels(),steppedPixels);
  await s.getByRole('button',{name:es?'Reproducir':'Play',exact:true}).click();
  await p.waitForFunction(()=>Number(document.querySelector('#brownian-trap-lab')?.dataset.brownianTime)>.2);
  const t0=Number(await s.getAttribute('data-brownian-time'));await slider.focus();await p.keyboard.press('End');
  await p.waitForFunction(t=>Number(document.querySelector('#brownian-trap-lab')?.dataset.brownianTime)>t,t0);
  assert.equal(await s.getAttribute('data-brownian-playing'),'true');
  await s.getByRole('button',{name:es?'Pausar':'Pause',exact:true}).click();
  const stopped=await state();assert(Number(stopped.time)>t0);
  await p.waitForTimeout(200);assert.deepEqual(await state(),stopped);
  const layout=await s.evaluate(el=>({page:document.documentElement.scrollWidth-innerWidth,section:el.scrollWidth-el.clientWidth,canvases:el.querySelectorAll('[data-brownian-live] canvas').length,focusHeight:el.querySelector('[data-brownian-focus-slider]').getBoundingClientRect().height}));
  assert(layout.page<=1&&layout.section<=1&&layout.canvases===2&&layout.focusHeight>=44,JSON.stringify(layout));
  assert.equal(errors.length,0,errors.join(';'));
  rows.push({width,locale,focusRestored:true,timeUnchanged:true,symmetric:true,playingContinuity:true,layout,errors});await p.close();
 }
 // Explicit single-asset error fallback, existing model still works.
 const p=await b.newPage({viewport:{width:390,height:1000},reducedMotion:'reduce'});
 await p.route('**/observable/brownian-trap/focus-atlas.png',r=>r.abort());
 await p.goto(base+'/es/projects/matter-engine#brownian-trap-lab',{waitUntil:'domcontentloaded'});
 const s=p.locator('#brownian-trap-lab');await s.locator('[data-brownian-focus-slider]').scrollIntoViewIfNeeded();
 await p.waitForFunction(()=>document.querySelector('#brownian-trap-lab')?.dataset.brownianOptics==='fallback');
 assert(await s.locator('[data-brownian-focus-slider]').isDisabled());await s.getByRole('button',{name:'Un cuadro',exact:true}).click();assert.equal(await s.getAttribute('data-brownian-time'),'0.033333');await p.close();
 const nojs=await b.newPage({javaScriptEnabled:false,viewport:{width:390,height:1000}});
 await nojs.goto(base+'/es/projects/matter-engine#brownian-trap-lab',{waitUntil:'domcontentloaded'});
 assert.equal(await nojs.locator('#brownian-trap-lab [data-brownian-focus-slider]:visible').count(),0);assert.equal(await nojs.locator('#brownian-trap-lab canvas:visible').count(),0);assert.equal(await nojs.locator('#brownian-trap-lab img').count(),1);
 await nojs.close();await b.close();fs.writeFileSync(path.join(out,'focus-browser.json'),JSON.stringify({rows,fallback:true,noJS:true},null,2));console.log(rows);
})().catch(e=>{console.error(e);process.exit(1)});
