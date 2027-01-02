/* eslint-disable @typescript-eslint/no-require-imports -- real native CRT witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),{instrument,snap,frames}=require('../pipboy-demand/probe.cjs');
const base=process.env.LAB_BASE||'http://127.0.0.1:3456',out=process.env.LAB_OUT||'/tmp/pipboy-lab-native',mode=process.env.LAB_MODE||'detail';fs.mkdirSync(out,{recursive:true});const rows=[],save=()=>fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2)),ids=['documentary-engine','wiel','matter-engine','spatial-asset-engine'];
const {PerspectiveCamera,Vector3}=require('three'),vw=4.18*3.3/2.24,vh=4.18;
async function capture(b,locale,w,h){
 const context=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,reducedMotion:'reduce',hasTouch:w<1000}),p=await context.newPage(),row={locale,w,h,mode,shots:[],errors:[],external:[]};rows.push(row);p.on('pageerror',e=>row.errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))row.external.push(r.url());});await instrument(p);
 try{
  await p.goto(base+'/'+locale+'/pipboy?pipboyLab='+mode,{waitUntil:'domcontentloaded'});
  const c=p.locator('canvas[data-screen-ready=true][data-fit-distance][data-mojave-ready=true]');await c.waitFor({timeout:120000});await p.waitForFunction(n=>document.querySelector('canvas')?.dataset.terminalProjectCount===String(n)&&document.querySelector('canvas')?.dataset.pipboyFrameloop==='demand',mode==='detail'?7:3);
  const state=()=>c.evaluate(e=>({...e.dataset})),wait=(i,detail)=>p.waitForFunction(([i,detail])=>{const d=document.querySelector('canvas')?.dataset;return d?.terminalTab==='PROJECTS'&&+d.terminalIndex===i&&d.terminalDetail===String(detail);},[i,detail],{timeout:30000});
  const key=async(k)=>{await c.focus();await p.keyboard.press(k);};
  const shot=async(name)=>{await frames(p,8);await p.waitForTimeout(800);const d=await state();await p.screenshot({path:`${out}/${locale}-${w}-${name}.png`,timeout:60000});row.shots.push({name,d});save();return d;};
  await key('e');await wait(0,false);await shot('device-list-0');
  await p.getByRole('button',{name:locale==='es'?'Pantalla: enfocar':'Screen: focus',exact:true}).click();await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.viewMode==='screen');
  const compact=w<1000;assert.equal((await state()).terminalLayout,compact?'compact':'standard');
  const ds=await c.evaluate(e=>({rect:e.getBoundingClientRect().toJSON(),d:+e.dataset.fitDistance,size:e.dataset.focusScreenSize.split(',').map(Number)})),scale=ds.rect.height/(2*Math.tan(Math.PI/8)*ds.d);
  const xy=(x,y)=>[ds.rect.x+ds.rect.width/2+x/vw*ds.size[0]*scale,ds.rect.y+ds.rect.height/2-y/vh*ds.size[1]*scale];
  const tap=async(x,y)=>{const [a,b]=xy(x,y);if(compact)await p.touchscreen.tap(a,b);else await p.mouse.click(a,b);};
  const n=mode==='detail'?7:3;
  for(let i=0;i<n;i++){
   if(i){for(let loops=0;+(await state()).terminalIndex!==i&&loops<20;loops++){await key('s');await frames(p,2);}await wait(i,false);}
   if(!compact){const y=.60-(i<3?i:i-3)*(i<3?.57:.50);await tap(-1.82,y);await wait(i,true);await key('Escape');await wait(i,false);}
   const list=await shot('list-'+i);if(i>=3)assert.equal(list.terminalProjectId,'lab-'+ids[i-3]);
   if(compact)await tap(0,-1.57);else await tap(1.30,-1.46);
   await wait(i,true);const details=await shot('detail-'+i+'-0');
   if(i<3){await key('l');assert.ok(p.url().includes('/pipboy'));assert.equal((await state()).terminalDetail,'true');}
   if(compact){const pages=+details.compactPages;for(let j=1;j<pages;j++){await tap(2.18,-1.57);await p.waitForFunction(k=>+document.querySelector('canvas')?.dataset.compactPage===k,j);await shot('detail-'+i+'-'+j);}await tap(0,-1.57);}
   else if(i>=3)await tap(-1.43,-1.46);else await tap(0,-1.46);
   await wait(i,false);
  }
  // LAB Visit is never caused by opening, clicking a noncontrol, or drag.
  if(mode==='detail'){
   await key('Enter');await wait(6,true);await shot('last-detail-before-drag');const [x,y]=xy(compact?1.67:1.43,compact?1.54:-1.46);for(const returning of [false,true]){await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+30,y+9,{steps:5});if(returning)await p.mouse.move(x,y,{steps:5});await p.mouse.up();await frames(p,5);assert.ok(p.url().includes('/pipboy'));assert.equal((await state()).terminalDetail,'true');}
   if(compact){
    const session=await p.context().newCDPSession(p),touch=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
    await touch('touchStart',[{x,y,id:0}]);await touch('touchCancel',[]);await frames(p,4);assert.ok(p.url().includes('/pipboy'));
    await touch('touchStart',[{x,y,id:0}]);await touch('touchStart',[{x,y,id:0},{x:x-40,y:y+30,id:1}]);await touch('touchEnd',[]);await frames(p,4);assert.ok(p.url().includes('/pipboy'));await session.detach();
   }
   // Real browser focus interruption, if this headless environment dispatches
   // it: record actual blur event, not a synthetic event or hidden claim.
   await p.evaluate(()=>{window.__labBlur=0;window.addEventListener('blur',()=>window.__labBlur++);});await p.mouse.move(x,y);await p.mouse.down();const other=await p.context().newPage();await other.bringToFront();await p.bringToFront();row.blurObserved=await p.evaluate(()=>window.__labBlur>0);if(!row.blurObserved)await p.mouse.move(x+30,y+9,{steps:5});await p.mouse.up();await other.close();assert.ok(p.url().includes('/pipboy'));
   await p.getByRole('button',{name:locale==='es'?'Recentrar dispositivo':'Reset view',exact:true}).click();await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.viewMode==='device');await frames(p,6);const r=await c.boundingBox();
   const projectVisit=async(rear=false)=>{const d=await state(),pos=(rear?d.orbitEndPosition:d.viewPosition).split(',').map(Number),target=d.viewTarget.split(',').map(Number),cam=new PerspectiveCamera(45,r.width/r.height,.1,1000);cam.position.fromArray(pos);cam.lookAt(new Vector3().fromArray(target));cam.updateMatrixWorld(true);const q=new Vector3((-.62+1.43/vw*3.3)*1.5,(.12-1.46/vh*2.24)*1.5,.625*1.5).project(cam);return [r.x+(q.x+1)*r.width/2,r.y+(1-q.y)*r.height/2];};
   const front=await projectVisit();await p.mouse.click(...front);assert.ok(p.url().includes('/pipboy'));
   await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.mouse.down();await p.mouse.move(r.x+r.width/2+r.height/2,r.y+r.height/2,{steps:10});await p.mouse.up();await frames(p,6);const d=await state();assert.ok(+d.orbitEndPosition.split(',')[2]<+d.viewTarget.split(',')[2],'actual rear pose');const rear=await projectVisit(true);await p.mouse.click(...rear);row.nonfocusedVisitHits={front,rear};assert.ok(p.url().includes('/pipboy'));assert.equal((await state()).terminalDetail,'true');
  }
  await p.mouse.move(1,1);await frames(p,8);await p.waitForTimeout(1500);const a=await snap(p);await p.waitForTimeout(12000);const z=await snap(p);row.idle={calls:z.calls-a.calls,outputs:z.outputs-a.outputs,scene:z.scene-a.scene};assert.deepEqual(row.idle,{calls:0,outputs:0,scene:0});
  assert.deepEqual(row.errors,[]);assert.deepEqual(row.external,[]);row.pass=true;save();console.log('ACTUAL LAB',locale,w,mode,row.shots.length);
 }catch(e){row.failure=String(e);await p.screenshot({path:`${out}/${locale}-${w}-FAIL.png`}).catch(()=>{});throw e;}finally{save();await context.close();}
}
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{for(const args of [['en',1440,900],['es',1000,700],['en',320,640],['es',390,844]])await capture(b,...args);}finally{await b.close();save();}})().catch(e=>{console.error(e);process.exitCode=1});
