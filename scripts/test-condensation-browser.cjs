/* eslint-disable @typescript-eslint/no-require-imports -- browser witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.COND_TEST_URL||'http://127.0.0.1:3272',out=process.env.COND_TEST_OUT||'/tmp/cond-proof';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});const rows=[];
 for(const [width,locale] of [[1280,'en'],[768,'es'],[390,'es'],[320,'en']]){
  const p=await b.newPage({viewport:{width,height:900},deviceScaleFactor:1,reducedMotion:'no-preference',isMobile:width<500,hasTouch:width<500}),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.addInitScript(()=>localStorage.setItem('observable.graphics','static'));
  await p.goto(base+'/'+locale,{waitUntil:'domcontentloaded',timeout:45000});const s=p.locator('#condensation-specimen'),canvas=s.locator('canvas'),pane=s.locator('canvas').locator('..');assert.equal(await s.count(),1);
  assert.equal(await p.locator('header h1').first().isVisible(),true);
  assert.equal(await p.locator('a[href="#condensation-specimen"]').count(),1);
  await s.scrollIntoViewIfNeeded();await p.waitForFunction(()=>document.querySelector('#condensation-specimen canvas')?.dataset.ready==='true');
  const frame=async()=>Number(await canvas.getAttribute('data-frames')),snap=async()=>canvas.evaluate(e=>e.toDataURL()),start=await frame();await p.waitForFunction(n=>+document.querySelector('#condensation-specimen canvas').dataset.frames>n,start);
  const times=[];for(let j=0;j<8;j++){const n=await frame();await p.waitForFunction(n=>+document.querySelector('#condensation-specimen canvas').dataset.frames>n,n);times.push(+(await canvas.getAttribute('data-paint-ms')))}
  const es=locale==='es',pause=s.getByRole('button',{name:es?'Pausa':'Pause',exact:true});await pause.click();await p.waitForTimeout(220);
  const f=await frame();await p.waitForTimeout(230);assert.equal(await frame(),f);
  const light=s.getByRole('button',{name:es?'Luz · flechas':'Light · arrows',exact:true});
  await light.focus();await p.keyboard.press('Enter');await p.waitForTimeout(140);let baseline=await snap();await light.focus();await p.keyboard.press('ArrowRight');await p.waitForTimeout(150);let shifted=await snap();assert.notEqual(baseline,shifted);
  await light.focus();await p.keyboard.press('Enter');await p.waitForTimeout(130);assert.equal(await snap(),baseline);
  if(width>=500){const box=await pane.boundingBox();await p.mouse.move(box.x+box.width*.78,box.y+box.height*.22);await p.waitForTimeout(160);assert.notEqual(await snap(),baseline);await p.mouse.move(1,1);await p.waitForTimeout(160);assert.equal(await snap(),baseline)}else{await pane.scrollIntoViewIfNeeded();const box=await pane.boundingBox();await p.touchscreen.tap(box.x+box.width*.8,box.y+box.height*.2);await p.waitForTimeout(180);assert.notEqual(await snap(),baseline);await light.focus();await p.keyboard.press('Enter');await p.waitForTimeout(180);assert.equal(await snap(),baseline)}
  const dry=s.getByRole('button',{name:es?'Vidrio seco':'Dry glass',exact:true});await dry.click();await p.waitForTimeout(150);let dryImg=await snap();assert.notEqual(dryImg,baseline);
  await s.getByRole('button',{name:es?'Condensar':'Condense',exact:true}).click();await p.waitForTimeout(150);assert.equal(await snap(),baseline);
  if(width===1280||width===390){await s.screenshot({path:path.join(out,'home-condensation-'+width+'.png')});await canvas.screenshot({path:path.join(out,'pane-'+width+'.png')});await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await p.waitForTimeout(100);await p.screenshot({path:path.join(out,'hero-'+width+'.png')})}
  const layout=await s.evaluate(e=>({page:document.documentElement.scrollWidth-innerWidth,section:e.scrollWidth-e.clientWidth,targets:[...e.querySelectorAll('button')].map(b=>b.getBoundingClientRect().height)}));assert(layout.page<=1&&layout.section<=1&&layout.targets.every(x=>x>=44),JSON.stringify(layout));assert.deepEqual(errs,[]);
  await s.getByRole('button',{name:es?'Animar':'Animate',exact:true}).click();await p.waitForTimeout(120);await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await p.waitForTimeout(500);
  // On viewport where the pane is fully below fold the draw loop stops.
  const paneRect=await pane.boundingBox(),n=await frame();await p.waitForTimeout(250);if(paneRect.y>=900)assert.equal(await frame(),n);
  rows.push({width,locale,layout,medianPaintMs:times.sort((a,b)=>a-b)[4],maxPaintMs:Math.max(...times),caps:await canvas.getAttribute('data-droplets')});await p.close();
 }
 const p=await b.newPage({viewport:{width:390,height:900},reducedMotion:'reduce'});await p.goto(base+'/es#condensation-specimen',{waitUntil:'domcontentloaded'});const s=p.locator('#condensation-specimen');await s.scrollIntoViewIfNeeded();await p.waitForFunction(()=>document.querySelector('#condensation-specimen canvas')?.dataset.ready==='true');assert(await s.getByRole('button',{name:'Animar',exact:true}).isDisabled());const n=await s.locator('canvas').getAttribute('data-frames');await p.waitForTimeout(300);assert.equal(await s.locator('canvas').getAttribute('data-frames'),n);await p.close();
 const q=await b.newPage({javaScriptEnabled:false,viewport:{width:390,height:900}});await q.goto(base+'/es#condensation-specimen',{waitUntil:'domcontentloaded'});const fallback=q.locator('#condensation-specimen');assert.equal(await fallback.locator('button:visible').count(),0);assert.equal(await fallback.locator('img:visible').count(),1);assert.equal(await fallback.locator('canvas:visible').count(),0);await q.close();await b.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({rows,reduced:true,noJS:true},null,2));console.log(rows);
})().catch(e=>{console.error(e);process.exit(1)});
