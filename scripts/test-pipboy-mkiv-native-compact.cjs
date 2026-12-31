/* eslint-disable @typescript-eslint/no-require-imports -- native browser witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.PIPBOY_FOCUS_URL||'http://127.0.0.1:3456',out=process.env.PIPBOY_COMPACT_OUT||'/tmp/pipboy-compact-browser';fs.mkdirSync(out,{recursive:true});
const vw=4.18*3.3/2.24,vh=4.18;
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const results=[];
 try{
 for(const [locale,width,height,touch] of [['es',390,844,true],['en',320,640,false]]){
  const p=await b.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce',hasTouch:touch});
  const errors=[],external=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(base))external.push(r.url())});
  try{
   await p.goto(`${base}/${locale}/pipboy`);const c=p.locator('canvas[data-screen-ready="true"][data-fit-distance]');await c.waitFor({timeout:45000});
   const focus=p.getByRole('button',{name:locale==='es'?'Pantalla: enfocar':'Screen: focus',exact:true});
   await p.screenshot({path:`${out}/${locale}-${width}-device.png`});await focus.click();
   await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.terminalLayout==='compact');
   async function state(){return c.evaluate(e=>({tab:e.dataset.terminalTab,index:+e.dataset.terminalIndex,detail:e.dataset.terminalDetail==='true',page:+e.dataset.compactPage,count:+e.dataset.compactPages,layout:e.dataset.terminalLayout}));}
   async function point(x,y){const info=await c.evaluate(e=>({d:+e.dataset.fitDistance,rect:e.getBoundingClientRect().toJSON(),size:e.dataset.focusScreenSize.split(',').map(Number)}));const scale=info.rect.height/(2*Math.tan(Math.PI/8)*info.d),sw=info.size[0]*scale,sh=info.size[1]*scale;return [info.rect.x+info.rect.width/2+x/vw*sw,info.rect.y+info.rect.height/2-y/vh*sh];}
   async function tap(x,y){const [cx,cy]=await point(x,y);if(touch)await p.touchscreen.tap(cx,cy);else await p.mouse.click(cx,cy);await p.waitForTimeout(350);}
   async function waitState(pred){for(let i=0;i<25;i++){const value=await state();if(pred(value))return value;await p.waitForTimeout(100);}throw Error(`state mismatch ${JSON.stringify(await state())}`);}
   async function tab(i,name){await tap((i-1.5)*1.5,1.82);return waitState(s=>s.tab===name);}
   const initial=await state();assert.equal(initial.tab,'STATS');assert(initial.count>1);await p.screenshot({path:`${out}/${locale}-${width}-stats.png`});
   await tap(2.18,-1.57);await waitState(s=>s.page===1&&s.index===0);await tap(-2.18,-1.57);await waitState(s=>s.page===0&&s.index===0);
   await tab(1,'PROJECTS');let first=await state();assert.equal(first.index,0);if(first.count===1){await tap(2.18,-1.57);first=await waitState(s=>s.index===1&&s.page===0);}assert(first.count>1);await p.screenshot({path:`${out}/${locale}-${width}-project.png`});
   await tap(0,.1);assert.deepEqual(await state(),first); // body is not a false target
   await tap(2.18,-1.57);const listCursor=await waitState(s=>s.page===1&&s.index===first.index);
   await tap(0,-1.57);const start=await waitState(s=>s.detail&&s.page===0);assert(start.count>=5);await p.screenshot({path:`${out}/${locale}-${width}-detail.png`});
   await c.focus();await p.keyboard.press('s');await waitState(s=>s.detail&&s.page===1&&s.index===first.index);await p.keyboard.press('w');await waitState(s=>s.detail&&s.page===0);
   // For a staged standard-only UI change, preserve the full default
   // exhaustive test but allow a focused compact cross-path smoke witness.
   if(process.env.PIPBOY_COMPACT_SMOKE==='1'){
    await tap(0,-1.57);await waitState(s=>!s.detail&&s.index===first.index&&s.page===listCursor.page);
    await tab(2,'SKILLS');await p.screenshot({path:`${out}/${locale}-${width}-skills.png`});
    await tab(3,'DATA');await tap(2.18,-1.57);const beforeResize=await state();
    await p.setViewportSize({width:1440,height:900});await waitState(s=>s.layout==='standard');assert.equal((await state()).tab,beforeResize.tab);
    await p.setViewportSize({width,height});await waitState(s=>s.layout==='compact'&&s.page===beforeResize.page&&s.index===beforeResize.index);
    await focus.click();await waitState(s=>s.layout==='standard');assert.equal((await state()).tab,beforeResize.tab);
    const aria=await c.getAttribute('aria-label');assert(aria?.includes(locale==='es'?'Controles derechos':'Right controls'));assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
    results.push({locale,width,touch,smoke:true,detailPages:start.count,beforeResize,aria,errors,external});console.log('SMOKE PASS',locale,width,start.count);
    continue;
   }
   for(let i=1;i<start.count;i++){await tap(2.18,-1.57);await waitState(s=>s.page===i&&s.index===first.index&&s.detail);if(i===Math.floor(start.count/2))await p.screenshot({path:`${out}/${locale}-${width}-detail-middle.png`});}
   await tap(2.18,-1.57);assert.equal((await state()).page,start.count-1);assert.equal((await state()).index,first.index);
   await p.screenshot({path:`${out}/${locale}-${width}-detail-last.png`});await tap(0,-1.57);await waitState(s=>!s.detail&&s.index===first.index&&s.page===listCursor.page);
   await tab(2,'SKILLS');await p.screenshot({path:`${out}/${locale}-${width}-skills.png`});
   const visited=new Set([0]);let guard=0;
   while(visited.size<14&&guard++<45){const prev=await state();await tap(2.18,-1.57);const next=await waitState(s=>s.index!==prev.index||s.page!==prev.page);visited.add(next.index);}
   assert.equal(visited.size,14);await p.screenshot({path:`${out}/${locale}-${width}-skill-last.png`});
   await tab(3,'DATA');await p.screenshot({path:`${out}/${locale}-${width}-data.png`});await tap(2.18,-1.57);const beforeResize=await state();
   await p.setViewportSize({width:1440,height:900});await waitState(s=>s.layout==='standard');assert.equal((await state()).tab,beforeResize.tab);assert.equal((await state()).index,beforeResize.index);
   await p.setViewportSize({width,height});await waitState(s=>s.layout==='compact'&&s.page===beforeResize.page&&s.index===beforeResize.index);
   await focus.click();await waitState(s=>s.layout==='standard');assert.equal((await state()).tab,beforeResize.tab);assert.equal((await state()).index,beforeResize.index);
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   results.push({locale,width,touch,detailPages:start.count,skillsVisited:[...visited],beforeResize,errors,external});console.log('PASS',locale,width,start.count,visited.size);
  }catch(e){await p.screenshot({path:`${out}/${locale}-${width}-failure.png`}).catch(()=>{});console.log('FAIL',locale,width,e.message);throw e;}
  finally{await p.close();}
 }
 }finally{await b.close();fs.writeFileSync(out+'/results.json',JSON.stringify(results,null,2));}
})().catch(e=>{console.error(e);process.exit(1)});
