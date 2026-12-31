/* eslint-disable @typescript-eslint/no-require-imports -- real route witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.PIPBOY_BASE||'http://127.0.0.1:3456',out=process.env.PIPBOY_PROJECT_OUT||'/tmp/pipboy-project-native',arm=process.env.PIPBOY_PROJECT_ARM||'candidate';fs.mkdirSync(out,{recursive:true});
const viewW=4.18*3.3/2.24,viewH=4.18;
(async()=>{const browser=await chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const rows=[];try{
 for(const [locale,width,height,motion,touch] of [['en',1440,900,'no-preference',false],['es',1440,900,'reduce',true]]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:motion,hasTouch:touch});const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(base))external.push(r.url())});
  // Existing store intentionally has a 150 ms tab transition guard. Observe the
  // actual scheduled callback rather than a guessed wall-clock delay.
  await page.addInitScript(()=>{window.__pipTransitionReady=0;const old=window.setTimeout;window.setTimeout=function(fn,ms,...args){if(ms===150&&typeof fn==='function')return old(function(...a){try{return fn.apply(this,a)}finally{window.__pipTransitionReady++}},ms,...args);return old(fn,ms,...args)}});
  const state=async()=>await page.locator('canvas[data-fit-distance]').evaluate(c=>({tab:c.dataset.terminalTab,index:+c.dataset.terminalIndex,detail:c.dataset.terminalDetail==='true'}));
  const wait=async(index,detail)=>await page.waitForFunction(({index,detail})=>{const c=document.querySelector('canvas[data-terminal-tab]');return c?.dataset.terminalTab==='PROJECTS'&&+c.dataset.terminalIndex===index&&c.dataset.terminalDetail===String(detail)},{index,detail},{timeout:20000});
  const screenshot=async(label)=>{await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await page.screenshot({path:out+'/'+locale+'-'+label+'.png',timeout:30000});};
  const key=async(k)=>{await page.locator('canvas[data-fit-distance]').focus();await page.keyboard.press(k);};
  await page.goto(base+'/'+locale+'/pipboy');const canvas=page.locator('canvas[data-fit-distance][data-screen-ready=true]');await canvas.waitFor({timeout:60000});const prior=await page.evaluate(()=>window.__pipTransitionReady);await key('e');await wait(0,false);await page.waitForFunction(n=>window.__pipTransitionReady>n,prior);
  assert.equal(await canvas.getAttribute('data-view-mode'),'device');
  for(let i=0;i<3;i++){if(i)await key('s');await wait(i,false);await screenshot('device-list-'+i);await key('Enter');await wait(i,true);await screenshot('device-detail-'+i);await key('Escape');await wait(i,false);}
  await page.getByRole('button',{name:locale==='es'?'Pantalla: enfocar':'Screen: focus',exact:true}).click();await page.waitForFunction(()=>document.querySelector('canvas[data-view-mode]')?.dataset.viewMode==='screen');assert.equal(await canvas.getAttribute('data-terminal-layout'),'standard');
  const ds=await canvas.evaluate(c=>({rect:c.getBoundingClientRect().toJSON(),d:+c.dataset.fitDistance,size:c.dataset.focusScreenSize.split(',').map(Number)})),sc=ds.rect.height/(2*Math.tan(Math.PI/8)*ds.d);
  const pt=(x,y)=>[ds.rect.x+ds.rect.width/2+x/viewW*ds.size[0]*sc,ds.rect.y+ds.rect.height/2-y/viewH*ds.size[1]*sc];
  const click=async(x,y)=>{const [a,b]=pt(x,y);if(touch)await page.touchscreen.tap(a,b);else await page.mouse.click(a,b);};
  const hits=[];
  for(let i=0;i<3;i++){
    if(arm==='candidate'){
      await click(-1.53,.60-i*.57);await wait(i,false);
      await screenshot('focused-list-'+i);
      // Test actual selected row itself and the visible separate OPEN target.
      if(i===1)await click(-1.53,.60-i*.57);else await click(1.30,-1.46);
      await wait(i,true);await screenshot('focused-detail-'+i);
      await click(0,-1.46);await wait(i,false);hits.push(i);
    }else{
      while((await state()).index!==i){await key('s');await page.waitForTimeout(200)}
      await wait(i,false);await screenshot('focused-list-'+i);await key('Enter');await wait(i,true);await screenshot('focused-detail-'+i);await key('Escape');await wait(i,false);
    }
  }
  if(arm==='candidate'){await click(1.25,.05);await page.waitForTimeout(250);assert.deepEqual(await state(),{tab:'PROJECTS',index:2,detail:false});}
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);rows.push({locale,width,motion,touch,arm,hits,screen:[ds.size[0]*sc,ds.size[1]*sc],errors,external});console.log('PASS',locale,motion,arm,hits);await page.close();
 }
}finally{await browser.close();fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));}})().catch(e=>{console.error(e);process.exit(1)});
