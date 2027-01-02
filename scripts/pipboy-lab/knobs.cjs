/* eslint-disable @typescript-eslint/no-require-imports -- native WebGL witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const {PerspectiveCamera,Vector3}=require('three');
const base=process.env.PIPBOY_FOCUS_URL||'http://127.0.0.1:3456',out=process.env.PIPBOY_KNOBS_OUT||'/tmp/pipboy-mkiv-knobs';fs.mkdirSync(out,{recursive:true});
const vec=s=>s.split(',').map(Number),distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const results=[];
 try{for(const [locale,width,height,touch] of [['en',1440,900,false],['es',390,844,true],['en',320,640,true]]){
  const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce',hasTouch:touch});const errors=[],external=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{window.__knobTimers=[];window.__knobKeys=[];const raw=window.setTimeout;window.setTimeout=function(fn,ms,...args){if(ms!==150||typeof fn!=='function')return raw.call(this,fn,ms,...args);const record={start:performance.now(),end:null};window.__knobTimers.push(record);return raw.call(this,function(...a){record.end=performance.now();return fn.apply(this,a);},ms,...args);};document.addEventListener('keydown',event=>window.__knobKeys.push({key:event.key,t:performance.now(),target:event.target?.tagName}),{capture:true});});p.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(base))external.push(r.url())});
  try{
   await p.goto(`${base}/${locale}/pipboy${process.env.DEMAND_CANDIDATE_QUERY??'?pipboyLab=detail'}`);const c=p.locator('canvas[data-screen-ready="true"][data-fit-distance][data-pipboy-frameloop=demand]');await c.waitFor({timeout:45000});await p.waitForTimeout(250);
   const initial=await c.evaluate(e=>({pos:e.dataset.viewPosition,target:e.dataset.viewTarget,aspect:+e.dataset.fitAspect,geometry:[+e.dataset.deviceMeshes,+e.dataset.deviceInstances,+e.dataset.deviceTriangles]}));
   assert(initial.geometry[2]<=25000&&initial.geometry[0]>0);
   async function state(){return c.evaluate(e=>({tab:e.dataset.terminalTab,index:+e.dataset.terminalIndex,detail:e.dataset.terminalDetail==='true',orbit:e.dataset.orbitEndPosition||e.dataset.viewPosition,view:e.dataset.viewMode}));}
   async function project(x,y,z,cameraPosition=initial.pos){const r=await c.boundingBox(),cam=new PerspectiveCamera(45,r.width/r.height,.1,1000);cam.position.fromArray(vec(cameraPosition));cam.lookAt(new Vector3().fromArray(vec(initial.target)));cam.updateMatrixWorld(true);const n=new Vector3(x*1.5,y*1.5,z*1.5).project(cam);return [r.x+(n.x+1)*r.width/2,r.y+(1-n.y)*r.height/2];}
   const top=await project(2.21,.99,.935),mid=await project(2.04,-.20,.90),bottom=await project(1.91,-.96,.84);
   const before=await state();assert.equal(before.tab,'STATS');await p.screenshot({path:`${out}/${locale}-${width}-before.png`});
   async function tap(point,shift=false){if(touch)await p.touchscreen.tap(...point);else{if(shift)await p.keyboard.down('Shift');await p.mouse.click(...point);if(shift)await p.keyboard.up('Shift');}await p.waitForTimeout(350);}
   async function waitState(pred){for(let i=0;i<25;i++){const s=await state();if(pred(s))return s;await p.waitForTimeout(100);}throw Error(`state mismatch ${JSON.stringify(await state())}`);}
   await tap(top);await waitState(s=>s.tab==='PROJECTS');await tap(mid);await waitState(s=>s.index===1);await tap(bottom);await waitState(s=>s.detail);await p.screenshot({path:`${out}/${locale}-${width}-detail.png`});await tap(touch?[bottom[0],bottom[1]-11]:bottom);await waitState(s=>!s.detail&&s.index===1);
   // Actual existing physical ITEM knob crosses career->LAB, and existing
   // physical OPEN knob opens/back without implicit route navigation.
   await tap(mid);await waitState(s=>s.index===2);await tap(mid);await waitState(s=>s.index===3);assert.equal(await c.getAttribute('data-terminal-project-id'),'lab-documentary-engine');
   await tap(bottom);await waitState(s=>s.detail&&s.index===3);assert.ok(p.url().includes('/pipboy'));await p.screenshot({path:`${out}/${locale}-${width}-lab-detail.png`});await tap(touch?[bottom[0],bottom[1]-11]:bottom);await waitState(s=>!s.detail&&s.index===3);assert.ok(p.url().includes('/pipboy'));
   if(!touch){await tap(mid,true);await waitState(s=>s.index===2);await tap(mid,true);await waitState(s=>s.index===1);}else{await c.focus();await p.keyboard.press('w');await waitState(s=>s.index===2);await p.keyboard.press('w');await waitState(s=>s.index===1);}

   if(!touch){await tap(mid,true);await waitState(s=>s.index===0);await tap(top,true);await waitState(s=>s.tab==='STATS');}
   else{await tap([top[0]-10,top[1]]);await waitState(s=>s.tab==='SKILLS');await tap([top[0],top[1]+11]);await waitState(s=>s.tab==='DATA');}
   const stable=await state();assert(distance(vec(stable.orbit),vec(initial.pos))<1e-6,'tap moved camera');
   await p.screenshot({path:`${out}/${locale}-${width}-after.png`});
   // Click an ordinary vent, not a knob: no state change.
   await tap(await project(2.20,.46,.725));assert.deepEqual(await state(),stable);await tap(await project(1.70,.44,.739));assert.deepEqual(await state(),stable);await tap(await project(1.47,-1.12,.805));assert.deepEqual(await state(),stable);
   if(!touch){
    // Out-and-back drag from a knob must not activate even if its endpoint is the origin.
    await p.mouse.move(...top);await p.mouse.down();await p.mouse.move(top[0]+70,top[1]+24,{steps:6});await p.mouse.move(...top,{steps:6});await p.mouse.up();await p.waitForTimeout(350);const returned=await state();assert.equal(returned.tab,stable.tab);assert.equal(returned.index,stable.index);assert.equal(returned.detail,stable.detail);
    // One-way drag remains actual orbit, not a button gesture; camera end telemetry changes.
    await p.mouse.move(...top);await p.mouse.down();await p.mouse.move(top[0]+85,top[1]+35,{steps:6});await p.mouse.up();await p.waitForTimeout(350);const drag=await state();assert.equal(drag.tab,stable.tab);assert.equal(drag.index,stable.index);assert(distance(vec(drag.orbit),vec(initial.pos))>.001);await p.screenshot({path:`${out}/${locale}-${width}-orbit.png`});
    await p.getByRole('button',{name:'Reset view',exact:true}).click();await p.waitForTimeout(250);
    const box=await c.boundingBox();await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();await p.mouse.move(box.x+box.width/2+box.height/2,box.y+box.height/2,{steps:10});await p.mouse.up();await p.waitForTimeout(350);const rear=await state();assert(vec(rear.orbit)[2]<0,'rear orbit did not reach back');
    await tap(await project(2.21,.99,.935,rear.orbit));const rearAfter=await state();assert.equal(rearAfter.tab,stable.tab);assert.equal(rearAfter.index,stable.index);assert.equal(rearAfter.detail,stable.detail);await p.screenshot({path:`${out}/${locale}-${width}-rear.png`});
   }
   await c.focus();const mark=await p.evaluate(()=>performance.now());await p.keyboard.press('e');await waitState(s=>s.tab!==stable.tab);await p.waitForFunction(start=>{const pending=window.__knobTimers.filter(r=>r.start>=start);return pending.length>0&&pending.every(r=>r.end!==null);},mark);await p.keyboard.press('s');await waitState(s=>s.index===1);const transition=await p.evaluate(start=>({timers:window.__knobTimers.filter(r=>r.start>=start),keys:window.__knobKeys.filter(r=>r.t>=start)}),mark);console.log('keyboard readiness',locale,width,transition); // same state path via keyboard
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);results.push({url:p.url(),locale,width,touch,top,mid,bottom,geometry:initial.geometry,transition,errors,external});console.log('PASS',locale,width,touch);
  }catch(e){await p.screenshot({path:`${out}/${locale}-${width}-failure.png`}).catch(()=>{});console.log('FAIL',locale,width,e.message);throw e;}finally{await p.close();}
 }}finally{await browser.close();fs.writeFileSync(out+'/results.json',JSON.stringify(results,null,2));}
})().catch(e=>{console.error(e);process.exit(1)});
