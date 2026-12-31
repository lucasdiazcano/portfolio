/* eslint-disable @typescript-eslint/no-require-imports -- actual portal correctness comparison */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),THREE=require('three');
const base=process.env.PIPBOY_BASE||'http://127.0.0.1:3456',out=process.env.PIPBOY_CRT_OUT||'/tmp/pipboy-crt-continuous';fs.mkdirSync(out,{recursive:true});
const vw=4.18*3.3/2.24,vh=4.18;
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const rows=[];try{
for(const arm of (process.env.PIPBOY_CRT_ARMS||'drei,continuous').split(','))for(const [locale,w,h,touch] of [['en',1440,900,false],['es',390,844,true],['en',320,640,true]]){
 const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:1,reducedMotion:'reduce',hasTouch:touch}),errors=[],external=[],shots={},passes={},checks={},updates={};let lastInner=0;
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(base))external.push(r.url())});
 await p.addInitScript(()=>{
  // Count actual WebGL submissions grouped by active viewport. In reduced
  // motion the shadow/CRT/main/composer calls must match the reference.
  const stats=window.__crtPassStats={groups:{},allocations:[],crtTargets:[]},G=window.WebGL2RenderingContext;if(G){
   const proto=G.prototype,sizes=new WeakMap(),viewport=proto.viewport,active=new WeakMap(),ids=new WeakMap();let nextId=1;
   const bind=proto.bindFramebuffer;proto.bindFramebuffer=function(target,framebuffer){
    if(target===this.DRAW_FRAMEBUFFER||target===this.FRAMEBUFFER){if(framebuffer&&!ids.has(framebuffer))ids.set(framebuffer,nextId++);active.set(this,framebuffer);}
    return bind.apply(this,arguments);
   };
   for(const name of ['renderbufferStorageMultisample','texStorage2D']){
    const original=proto[name];if(!original)continue;proto[name]=function(...args){
      const width=args[3],height=args[4];
      if(width===1024&&height===696)stats.allocations.push({name,args:[...args]});
      return original.apply(this,args);
    }
   }
   proto.viewport=function(x,y,w,h){sizes.set(this,w+'x'+h);return viewport.apply(this,arguments)};
   for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
    const original=proto[name];if(!original)continue;proto[name]=function(...args){const k=sizes.get(this)||this.drawingBufferWidth+'x'+this.drawingBufferHeight;stats.groups[k]=(stats.groups[k]||0)+1;if(k==='1024x696'){const id=ids.get(active.get(this))??0;if(!stats.crtTargets.includes(id))stats.crtTargets.push(id);}return original.apply(this,args)};
   }
  }
  window.__transitionReady=0;const old=window.setTimeout;window.setTimeout=function(fn,ms,...a){if(ms===150&&typeof fn==='function')return old(function(...args){try{return fn.apply(this,args)}finally{window.__transitionReady++}},ms,...a);return old(fn,ms,...a)}});
 await p.goto(base+'/'+locale+'/pipboy?crtPass='+arm);const c=p.locator('canvas[data-fit-distance][data-screen-ready=true]');await c.waitFor({timeout:90000});
 assert.equal(await c.getAttribute('data-crt-pass'),arm==='drei'?null:arm);
 const wait=async(t,i,d=false)=>p.waitForFunction(([t,i,d])=>{const c=document.querySelector('canvas[data-terminal-tab]');return c?.dataset.terminalTab===t&&+c.dataset.terminalIndex===i&&(c.dataset.terminalDetail==='true')===d},[t,i,d],{timeout:25000});
 const key=async(k)=>{await c.focus();await p.keyboard.press(k)};
 const transition=async(k,t)=>{const before=await p.evaluate(()=>window.__transitionReady);await key(k);await wait(t,0);await p.waitForFunction(n=>window.__transitionReady>n,before)};
 async function project(x,y,focused=false){
   const info=await c.evaluate(e=>({r:e.getBoundingClientRect().toJSON(),p:e.dataset.viewPosition.split(',').map(Number),t:e.dataset.viewTarget.split(',').map(Number),d:+e.dataset.fitDistance,size:e.dataset.focusScreenSize?.split(',').map(Number)}));
   let px,py;
   if(focused){const scale=info.r.height/(2*Math.tan(Math.PI/8)*info.d);px=info.r.x+info.r.width/2+x/vw*info.size[0]*scale;py=info.r.y+info.r.height/2-y/vh*info.size[1]*scale;}
   else{
    const camera=new THREE.PerspectiveCamera(45,info.r.width/info.r.height,.1,100);camera.position.fromArray(info.p);camera.lookAt(new THREE.Vector3(...info.t));camera.updateMatrixWorld();const v=new THREE.Vector3((-.62+x/vw*3.30)*1.5,(.12+y/vh*2.24)*1.5,.625*1.5).project(camera);px=info.r.x+(v.x*.5+.5)*info.r.width;py=info.r.y+(.5-v.y*.5)*info.r.height;
   }
   return [px,py];
 }
 async function tap(x,y,focused=false){const [px,py]=await project(x,y,focused);if(touch)await p.touchscreen.tap(px,py);else await p.mouse.click(px,py);}
 async function tabTap(x,t){const before=await p.evaluate(()=>window.__transitionReady);await tap(x,1.82,true);await wait(t,0);await p.waitForFunction(n=>window.__transitionReady>n,before);}
 async function measure(label){
   // The first settled witness in cached mode must retain the texture across
   // 24 consecutive actual outer frames. Remaining state captures verify
   // invalidation happened and that the same target then goes idle again.
   const target=arm==='cached'&&label==='device'?24:4;
   const frames=await p.evaluate(async({target,cached})=>{
     let prev,steady=[];const all=[];
     for(let i=0;i<target+36;i++){
      await new Promise(r=>requestAnimationFrame(()=>{
       const g={...window.__crtPassStats.groups};
       if(prev){const d={};for(const k in g){const n=g[k]-(prev[k]||0);if(n)d[k]=n;}all.push(d);if(cached){if((d['1024x696']||0)===0&&Object.values(d).some(n=>n>0))steady.push(d);else steady=[]}}
       prev=g;r();
      }));
      if(cached?steady.length>=target:all.length>=target)break;
     }return {all,steady};
   },{target,cached:arm==='cached'});
   if(arm==='cached'){assert(frames.steady.length>=target,[label,frames]);passes[label]=frames.steady;}
   else{for(const frame of frames.all.slice(-2))assert(frame['1024x696']>0,[label,frame]);passes[label]=frames.all;}
   const inner=await p.evaluate(()=>window.__crtPassStats.groups['1024x696']||0);
   updates[label]=inner-lastInner;assert(updates[label]>0,[arm,label,inner,lastInner]);lastInner=inner;
 }
 async function shot(name,hover=false){
   if(!hover)await p.mouse.move(2,2);
   await p.evaluate(async cached=>{
    let previous=-1,steady=0;
    for(let i=0;i<(cached?30:2);i++){
     await new Promise(r=>requestAnimationFrame(r));
     if(!cached)continue;
     const n=window.__crtPassStats.groups['1024x696']||0;
     steady=n===previous?steady+1:0;previous=n;if(steady>=3)break;
    }
   },arm==='cached');
   const focused=await c.getAttribute('data-view-mode')==='screen';
   // Actual screen plane geometry, central 91% × 96% with rounded corners
   // excluded. The registered crop includes meaningful content and footer.
   const corners=await Promise.all([project(-vw*.455,vh*.48,focused),project(vw*.455,-vh*.48,focused)]);
   const rect=[Math.ceil(corners[0][0]),Math.ceil(corners[0][1]),Math.floor(corners[1][0]),Math.floor(corners[1][1])];
   assert(rect[2]-rect[0]>35&&rect[3]-rect[1]>20,[name,rect]);
   shots[name]={rect,mode:focused?'screen':'device'};
   if(name==='focused-stats'){
    const [a,b]=await Promise.all([project(1.58,.70,true),project(2.14,-.14,true)]);
    shots[name].portrait=[Math.ceil(a[0]),Math.ceil(a[1]),Math.floor(b[0]),Math.floor(b[1])];
   }
   await p.screenshot({path:out+'/'+arm+'-'+locale+'-'+w+'-'+name+'.png',timeout:90000});
 }
 await wait('STATS',0);await shot('device');await measure('device');
 // Stage-only no-hit test from genuine pointer position outside the device.
 const cb=await c.boundingBox();if(touch)await p.touchscreen.tap(cb.x+4,cb.y+4);else await p.mouse.click(cb.x+4,cb.y+4);await wait('STATS',0);
 if(!touch){const [x,y]=await project(0,.3);await p.mouse.move(x,y);await shot('device-hover',true);await measure('hover');}

 // Default device portal click (not focused native handler), actual physical projected UV.
 await tap(-.8,.69-.28);await wait('STATS',1);await shot('portal-selection');await measure('portal-selection');
 const focus=p.getByRole('button',{name:locale==='es'?'Pantalla: enfocar':'Screen: focus',exact:true});await focus.click();await p.waitForFunction(()=>document.querySelector('canvas[data-view-mode]')?.dataset.viewMode==='screen');
 if(w===1440){await tap(-.8,.69,true);await wait('STATS',0);await shot('focused-stats');await measure('focused-stats');await transition('e','PROJECTS');await tap(1.3,-1.46,true);await wait('PROJECTS',0,true);await shot('focused-detail');await measure('focused-detail');await tap(0,-1.46,true);await wait('PROJECTS',0);await transition('e','SKILLS');await shot('focused-skills');await measure('focused-skills');await transition('e','DATA');await shot('focused-data');await measure('focused-data');}
 else{await shot('compact-stats');await measure('compact-stats');await tabTap((1-1.5)*1.5,'PROJECTS');await shot('compact-project');await measure('compact-project');await tabTap((2-1.5)*1.5,'SKILLS');await shot('compact-skills');await measure('compact-skills');}
 // Resize while focused, prove real layout/selection survives, then restore.
 const beforeResize=await c.evaluate(e=>({tab:e.dataset.terminalTab,index:e.dataset.terminalIndex,detail:e.dataset.terminalDetail,fit:e.dataset.fitAspect}));
 await p.setViewportSize({width:w===1440?1280:w+30,height:h});
 await p.waitForFunction(a=>document.querySelector('canvas[data-fit-aspect]')?.dataset.fitAspect!==a,beforeResize.fit);
 await wait(beforeResize.tab,+beforeResize.index,beforeResize.detail==='true');
 await p.setViewportSize({width:w,height:h});
 await p.waitForFunction(a=>Math.abs(Number(document.querySelector('canvas[data-fit-aspect]')?.dataset.fitAspect)-Number(a))<1e-5,beforeResize.fit);
 checks.resize=true;
 await focus.click();await p.waitForFunction(()=>document.querySelector('canvas[data-view-mode]')?.dataset.viewMode==='device');
 // Reset to known front device pose and exercise the actual physical selector
 // and item control, plus inspect/back on PROJECTS. All are existing geometry.
 const reset=p.getByRole('button',{name:locale==='es'?'Recentrar dispositivo':'Reset view',exact:true});
 await reset.click();
 const info=await c.evaluate(e=>({r:e.getBoundingClientRect().toJSON(),p:e.dataset.viewPosition.split(',').map(Number),t:e.dataset.viewTarget.split(',').map(Number)}));
 function physical(x,y,z,position=info.p){
  const cam=new THREE.PerspectiveCamera(45,info.r.width/info.r.height,.1,100);cam.position.fromArray(position);cam.lookAt(new THREE.Vector3(...info.t));cam.updateMatrixWorld();
  const v=new THREE.Vector3(x*1.5,y*1.5,z*1.5).project(cam);return [info.r.x+(v.x*.5+.5)*info.r.width,info.r.y+(.5-v.y*.5)*info.r.height];
 }
 const clickAt=async(point)=>touch?p.touchscreen.tap(...point):p.mouse.click(...point);
 async function physicalTab(next){const ready=await p.evaluate(()=>window.__transitionReady);await clickAt(physical(2.21,.99,.935));await wait(next,0);await p.waitForFunction(n=>window.__transitionReady>n,ready);}
 if(beforeResize.tab==='SKILLS')await physicalTab('DATA');
 await physicalTab('STATS');await physicalTab('PROJECTS');
 await clickAt(physical(2.04,-.20,.90));await wait('PROJECTS',1);
 await clickAt(physical(1.91,-.96,.84));await wait('PROJECTS',1,true);
 // Existing mobile carrier tolerance was proven with top-edge of bottom knob.
 const bottom=physical(1.91,-.96,.84);await clickAt(touch?[bottom[0],bottom[1]-11]:bottom);await wait('PROJECTS',1);
 checks.physical=true;
 const current=()=>c.evaluate(e=>({tab:e.dataset.terminalTab,index:+e.dataset.terminalIndex,detail:e.dataset.terminalDetail,orbit:e.dataset.orbitEndPosition||e.dataset.viewPosition}));
 if(touch){
  const sess=await p.context().newCDPSession(p),point=physical(2.21,.99,.935);
  await sess.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:point[0],y:point[1]}]});
  await sess.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
  await wait('PROJECTS',1);await sess.detach();checks.cancel=true;
 }else{
  const point=physical(2.21,.99,.935);
  await p.mouse.move(...point);await p.mouse.down();await p.mouse.move(point[0]+70,point[1]+24,{steps:6});await p.mouse.move(...point,{steps:6});await p.mouse.up();await wait('PROJECTS',1);checks.drag=true;
  await reset.click();const box=await c.boundingBox();
  await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();await p.mouse.move(box.x+box.width/2+box.height/2,box.y+box.height/2,{steps:10});await p.mouse.up();
  await p.waitForFunction(()=>{const a=document.querySelector('canvas')?.dataset.orbitEndPosition;return a&&Number(a.split(',')[2])<0});
  const rear=await current(),pos=rear.orbit.split(',').map(Number);assert(pos[2]<0);
  await clickAt(physical(-.62,.12,.625,pos));await wait('PROJECTS',1);
  await clickAt(physical(2.21,.99,.935,pos));await wait('PROJECTS',1);
  await p.screenshot({path:out+'/'+arm+'-'+locale+'-'+w+'-rear.png',timeout:90000});checks.rear=true;
 }
 await reset.click();
 const night=p.getByRole('button',{name:locale==='es'?'NOCHE':'NIGHT',exact:true});await night.click();await p.waitForFunction(()=>document.querySelector('[data-pipboy-wasteland]')?.getAttribute('data-wasteland-time')==='3');
 const rain=p.getByRole('button',{name:locale==='es'?'LLUVIA NO':'RAIN OFF',exact:true});await rain.click();assert.equal(await p.getByRole('button',{name:locale==='es'?'LLUVIA SÍ':'RAIN ON',exact:true}).getAttribute('aria-pressed'),'true');await p.getByRole('button',{name:locale==='es'?'LLUVIA SÍ':'RAIN ON',exact:true}).click();
 await p.getByRole('button',{name:locale==='es'?'DÍA':'DAY',exact:true}).click();await p.waitForFunction(()=>document.querySelector('[data-pipboy-wasteland]')?.getAttribute('data-wasteland-time')==='1');checks.timeRain=true;
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 const fbo=await p.evaluate(()=>({allocations:window.__crtPassStats.allocations,targets:window.__crtPassStats.crtTargets}));assert(fbo.targets.length===1&&fbo.targets[0]>0,[arm,w,fbo]);assert(fbo.allocations.length>0,[arm,w,fbo]);
 rows.push({arm,locale,w,touch,shots,passes,checks,fbo,updates,errors,external});console.log('PASS',arm,locale,w);await p.close();
}
}finally{await b.close();fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));}})().catch(e=>{console.error(e);process.exit(1)});
