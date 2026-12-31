/* eslint-disable @typescript-eslint/no-require-imports -- native complete record replay */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),THREE=require('three');
const base=process.env.PIPBOY_BASE||'http://127.0.0.1:3456',out=process.env.PIPBOY_CRT_RECORD_OUT||'/tmp/pipboy-crt-cache-records';fs.mkdirSync(out,{recursive:true});
const vw=4.18*3.3/2.24,vh=4.18;
(async()=>{const rows=[];try{
 for(const arm of ['cached','continuous']){
  const b=await chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
  const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,reducedMotion:'reduce',hasTouch:true}),errors=[],external=[],shots=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(base))external.push(r.url())});
  await p.addInitScript(()=>{
   window.__recInner=0;window.__recTimer=0;let ctx=null,resolved=null;const G=window.WebGL2RenderingContext;if(G){const p=G.prototype,sizes=new WeakMap(),v=p.viewport;p.viewport=function(x,y,w,h){sizes.set(this,w+'x'+h);return v.apply(this,arguments)};
    for(const n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){const f=p[n];if(f)p[n]=function(...args){if(sizes.get(this)==='1024x696')window.__recInner++;return f.apply(this,args)}}
    const blit=p.blitFramebuffer;p.blitFramebuffer=function(...a){const yes=a[0]===0&&a[1]===0&&a[2]===1024&&a[3]===696&&a[4]===0&&a[5]===0&&a[6]===1024&&a[7]===696&&(a[8]&this.COLOR_BUFFER_BIT);const target=yes?this.getParameter(this.DRAW_FRAMEBUFFER_BINDING):null;const r=blit.apply(this,a);if(target){resolved=target;ctx=this}return r};
   }
   window.__recRaw=async()=>{
    if(!ctx||!resolved)throw Error('no resolved target');const g=ctx,prior=g.getParameter(g.READ_FRAMEBUFFER_BINDING);let raw,format,type;
    try{g.bindFramebuffer(g.READ_FRAMEBUFFER,resolved);if(g.checkFramebufferStatus(g.READ_FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('incomplete');format=g.getParameter(g.IMPLEMENTATION_COLOR_READ_FORMAT);type=g.getParameter(g.IMPLEMENTATION_COLOR_READ_TYPE);if(format!==g.RGBA||![g.FLOAT,g.HALF_FLOAT,g.UNSIGNED_BYTE].includes(type))throw Error('unexpected type');raw=type===g.FLOAT?new Float32Array(1024*696*4):type===g.HALF_FLOAT?new Uint16Array(1024*696*4):new Uint8Array(1024*696*4);g.readPixels(0,0,1024,696,format,type,raw);if(g.getError()!==g.NO_ERROR)throw Error('readPixels failed');}finally{g.bindFramebuffer(g.READ_FRAMEBUFFER,prior)}
    const hash=await crypto.subtle.digest('SHA-256',raw.buffer);return{sha:[...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join(''),bytes:raw.byteLength,format,type};
   };
   const raw=window.setTimeout;window.setTimeout=function(fn,ms,...args){return raw.call(this,ms===150&&typeof fn==='function'?function(...a){try{return fn.apply(this,a)}finally{window.__recTimer++}}:fn,ms,...args)};
  });
  await p.goto(base+'/es/pipboy?crtPass='+arm);const c=p.locator('canvas[data-fit-distance][data-screen-ready=true]');await c.waitFor({timeout:90000});assert.equal(await c.getAttribute('data-crt-pass'),arm);
  const state=()=>c.evaluate(e=>({tab:e.dataset.terminalTab,index:+e.dataset.terminalIndex,detail:e.dataset.terminalDetail==='true',page:+(e.dataset.compactPage||0),pages:+(e.dataset.compactPages||0)}));
  const wait=async(tab,index,detail=false)=>p.waitForFunction(([t,i,d])=>{const e=document.querySelector('canvas[data-terminal-tab]');return e?.dataset.terminalTab===t&&+e.dataset.terminalIndex===i&&(e.dataset.terminalDetail==='true')===d},[tab,index,detail],{timeout:25000});
  const key=async(k)=>{await c.focus();await p.keyboard.press(k)};
  const tab=async(k,t)=>{const old=await p.evaluate(()=>window.__recTimer);await key(k);await wait(t,0);await p.waitForFunction(n=>window.__recTimer>n,old)};
  async function crop(focused){
   const i=await c.evaluate(e=>({r:e.getBoundingClientRect().toJSON(),p:e.dataset.viewPosition.split(',').map(Number),t:e.dataset.viewTarget.split(',').map(Number),d:+e.dataset.fitDistance,s:e.dataset.focusScreenSize?.split(',').map(Number)}));
   let corners;
   if(focused){const k=i.r.height/(2*Math.tan(Math.PI/8)*i.d),cx=i.r.x+i.r.width/2,cy=i.r.y+i.r.height/2;corners=[[cx-i.s[0]*k*.455,cy-i.s[1]*k*.48],[cx+i.s[0]*k*.455,cy+i.s[1]*k*.48]];}
   else{const camera=new THREE.PerspectiveCamera(45,i.r.width/i.r.height,.1,100);camera.position.fromArray(i.p);camera.lookAt(new THREE.Vector3(...i.t));camera.updateMatrixWorld();corners=[[-vw*.455,vh*.48],[vw*.455,-vh*.48]].map(([x,y])=>{const v=new THREE.Vector3((-.62+x/vw*3.30)*1.5,(.12+y/vh*2.24)*1.5,.625*1.5).project(camera);return [i.r.x+(v.x*.5+.5)*i.r.width,i.r.y+(.5-v.y*.5)*i.r.height]});}
   const x=Math.ceil(corners[0][0]),y=Math.ceil(corners[0][1]);return{x,y,width:Math.floor(corners[1][0])-x,height:Math.floor(corners[1][1])-y};
  }
  let painted=0;
  async function shot(name,focused=false){
   await p.mouse.move(2,2);
   const inCount=await p.evaluate(async cached=>{let prev=-1,stable=0,n=0;for(let j=0;j<(cached?35:3);j++){await new Promise(r=>requestAnimationFrame(r));n=window.__recInner;if(n===prev)stable++;else stable=0;prev=n;if(cached&&stable>=3)break;}if(cached&&stable<3)throw Error('not idle');return n},arm==='cached');
   assert(inCount>painted,[arm,name,inCount,painted]);const updates=inCount-painted;painted=inCount;
   const rect=await crop(focused);await p.screenshot({path:out+'/'+arm+'-'+name+'.png',clip:rect,timeout:90000});
   const raw=await p.evaluate(()=>window.__recRaw());shots.push({name,rect,state:await state(),updates,raw});
  }
  for(const [t,count] of [['STATS',4],['PROJECTS',require('../messages/es.json').projects.list.length],['SKILLS',14],['DATA',3]]){
   if(t!=='STATS')await tab('e',t);
   for(let i=0;i<count;i++){
    if(i)await key('s');await wait(t,i);
    await shot(t+'-'+i);
    if(t==='PROJECTS'){await key('Enter');await wait(t,i,true);await shot(t+'-'+i+'-detail');await key('Enter');await wait(t,i);}
   }
  }
  // Rapid native selected-content sequence and exact wrap. The final state
  // must really redraw and settle, even if several changes coalesce.
  await key('s');await key('s');await wait('DATA',1);
  await shot('rapid-data-1');
  await tab('e','STATS');
  await p.getByRole('button',{name:'Pantalla: enfocar',exact:true}).click();
  await p.waitForFunction(()=>document.querySelector('canvas[data-terminal-layout]')?.dataset.terminalLayout==='compact');await wait('STATS',0);
  const st=await state();assert(st.pages>1);await shot('compact-profile-page0',true);
  for(let i=1;i<st.pages;i++){
   await key('s');await p.waitForFunction(i=>+(document.querySelector('canvas[data-compact-page]')?.dataset.compactPage)===i,i);await wait('STATS',0);await shot('compact-profile-page'+i,true);
  }
  for(let i=st.pages-2;i>=0;i--){await key('w');await p.waitForFunction(i=>+(document.querySelector('canvas[data-compact-page]')?.dataset.compactPage)===i,i);}
  await shot('compact-profile-restored',true);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);rows.push({arm,shots,errors,external});
  console.log('RECORDS PASS',arm,shots.length);
  await p.close();
  }finally{await b.close()}
 }
}finally{fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));}})().catch(e=>{console.error(e);process.exit(1)});
