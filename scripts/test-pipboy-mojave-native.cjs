/* eslint-disable @typescript-eslint/no-require-imports -- actual native visual gate; no timing claim */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.PIPBOY_BASE||'http://127.0.0.1:3456',out=process.env.PIPBOY_MOJAVE_OUT||'/tmp/pipboy-mojave-native';
const target=process.env.PIPBOY_MOJAVE_ARM||'all';
fs.mkdirSync(out,{recursive:true});
const rows=[];
function save(){fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));}
function project(p,m,q){
 const mul=(a,v)=>[0,1,2,3].map(i=>a[i]*v[0]+a[4+i]*v[1]+a[8+i]*v[2]+a[12+i]*v[3]);
 const v=mul(m,[...p,1]),clip=mul(q,v);return {ndc:clip.slice(0,3).map(x=>x/clip[3]),depth:-v[2]};
}
const vec=s=>s.split(',').map(Number),length=v=>Math.hypot(...v),unit=v=>v.map(x=>x/length(v)),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
async function instrument(p){
 await p.addInitScript(()=>{
  const state=window.__mojaveGL={vertices:{},draws:{},latest:{},programs:0,contexts:0,shaderFailures:[],buffers:0,deletes:0,photos:[]};
  const W=WebGL2RenderingContext.prototype,locs=new WeakMap(),programs=new WeakMap(),active=new WeakMap(),gls=new WeakSet();
  const dataFor=p=>{if(!p)return null;if(!programs.has(p))programs.set(p,{u:{},scenic:false,sky:false});return programs.get(p);};
  const glState=new WeakMap(),fbIds=new WeakMap();let fbId=0;
  const st=g=>{if(!glState.has(g))glState.set(g,{fb:0,depth:false,mask:true,func:g.LESS,blend:false});return glState.get(g);};
  const bind=W.bindFramebuffer;W.bindFramebuffer=function(target,fb){if(target===this.FRAMEBUFFER||target===this.DRAW_FRAMEBUFFER){if(fb&&!fbIds.has(fb))fbIds.set(fb,++fbId);st(this).fb=fb?fbIds.get(fb):0;}return bind.call(this,target,fb);};
  const enable=W.enable;W.enable=function(cap){if(cap===this.DEPTH_TEST)st(this).depth=true;if(cap===this.BLEND)st(this).blend=true;return enable.call(this,cap);};
  const disable=W.disable;W.disable=function(cap){if(cap===this.DEPTH_TEST)st(this).depth=false;if(cap===this.BLEND)st(this).blend=false;return disable.call(this,cap);};
  const mask=W.depthMask;W.depthMask=function(value){st(this).mask=value;return mask.call(this,value);};
  const func=W.depthFunc;W.depthFunc=function(value){st(this).func=value;return func.call(this,value);};
  const recent=[];
  const same=(a,b)=>a&&b&&a.length===b.length&&a.every((x,i)=>x===b[i]);
  function record(g,d,name,count){if(!d?.u?.projectionMatrix||!d?.u?.modelViewMatrix)return;
   const event={name,count,projection:d.u.projectionMatrix, ...st(g)};
   recent.push(event);if(recent.length>900)recent.shift();
   if(name==='sky'){
    if(!state.skyDepth){const bits=g.getParameter(g.DEPTH_BITS);let attachmentBits=null;if(event.fb){const kind=g.getFramebufferAttachmentParameter(g.DRAW_FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE);if(kind!==g.NONE)attachmentBits=g.getFramebufferAttachmentParameter(g.DRAW_FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.FRAMEBUFFER_ATTACHMENT_DEPTH_SIZE);}state.skyDepth={bits,attachmentBits,fb:event.fb};}
    let first=recent.length-2;for(;first>=0;first--)if(recent[first].name==='sky'&&recent[first].fb===event.fb)break;
    state.orderWitness=recent.slice(first+1).filter(e=>e.fb===event.fb&&same(e.projection,event.projection)).map(({projection,...e})=>e);
   }
  }
  const getLoc=W.getUniformLocation;W.getUniformLocation=function(p,name){const loc=getLoc.call(this,p,name);if(loc){locs.set(loc,{p,name});const d=dataFor(p);if(name==='uEye'||name==='uRoad'||name==='uTerrain')d.scenic=true;if(name==='uHorizon')d.sky=true;}return loc;};
  const use=W.useProgram;W.useProgram=function(p){if(!gls.has(this)){gls.add(this);state.contexts++;}active.set(this,p);return use.call(this,p);};
  const mat4=W.uniformMatrix4fv;W.uniformMatrix4fv=function(loc,t,data,...args){const l=locs.get(loc);if(l){const d=dataFor(l.p);if(l.name==='modelViewMatrix'||l.name==='projectionMatrix')d.u[l.name]=Array.from(data).slice(0,16);}return mat4.call(this,loc,t,data,...args);};
  const u3f=W.uniform3f;W.uniform3f=function(loc,x,y,z){const l=locs.get(loc);if(l&&l.name==='uEye')dataFor(l.p).u.uEye=[x,y,z];return u3f.call(this,loc,x,y,z);};
  const u3fv=W.uniform3fv;W.uniform3fv=function(loc,data,...args){const l=locs.get(loc);if(l&&l.name==='uEye')dataFor(l.p).u.uEye=Array.from(data).slice(0,3);return u3fv.call(this,loc,data,...args);};
  const upload=W.bufferData;W.bufferData=function(t,d,...args){
   if(t===this.ARRAY_BUFFER&&d instanceof Float32Array){
    let name=null;if(d.length===13041&&Math.abs(d[0]+140.81366)<.01)name='terrain';
    if(d.length===6234&&Math.abs(d[0]+7.86637)<.01)name='props';
    if(name&&!state.vertices[name]){let best=Infinity,point;const target=name==='props'?[-7.9,5.9,-14]:[-45,7,-108];for(let i=0;i<d.length;i+=3){const dist=(d[i]-target[0])**2+(d[i+1]-target[1])**2+(d[i+2]-target[2])**2;if(dist<best){best=dist;point=[d[i],d[i+1],d[i+2]];}}state.vertices[name]={point,target,error:Math.sqrt(best)};state.buffers++;}
   }
   return upload.call(this,t,d,...args);
  };
  const del=W.deleteBuffer;W.deleteBuffer=function(v){state.deletes++;return del.call(this,v);};
  const linked=W.linkProgram;W.linkProgram=function(p){state.programs++;return linked.call(this,p);};
  const draw=W.drawElements;W.drawElements=function(mode,count,...args){const d=dataFor(active.get(this));let name='device';if(d&&(d.scenic||d.sky)&&mode===this.TRIANGLES){name=d.sky?'sky':({25296:'terrain',1296:'road',8064:'architecture',2928:'props'})[count]||'other';state.draws[name]=(state.draws[name]||0)+1;state.latest[name]={count,modelViewMatrix:d.u.modelViewMatrix,projectionMatrix:d.u.projectionMatrix,eye:d.u.uEye};}record(this,d,name,count);return draw.call(this,mode,count,...args);};
  const inst=W.drawElementsInstanced;W.drawElementsInstanced=function(mode,count,type,offset,instances){const d=dataFor(active.get(this));let name='device';if(d?.scenic&&mode===this.TRIANGLES){name=count===3579?'shrub':count===2700?'rock':'otherInstanced';state.draws[name]=(state.draws[name]||0)+1;state.latest[name]={count,instances,modelViewMatrix:d.u.modelViewMatrix,projectionMatrix:d.u.projectionMatrix,eye:d.u.uEye};}record(this,d,name,count);return inst.call(this,mode,count,type,offset,instances);};
  const arrays=W.drawArrays;W.drawArrays=function(mode,first,count){record(this,dataFor(active.get(this)),'device',count);return arrays.call(this,mode,first,count);};
  const arraysInst=W.drawArraysInstanced;W.drawArraysInstanced=function(mode,first,count,instances){record(this,dataFor(active.get(this)),'device',count);return arraysInst.call(this,mode,first,count,instances);};
  const shader=W.getShaderInfoLog;W.getShaderInfoLog=function(s){const v=shader.call(this,s);if(v&&v.trim())state.shaderFailures.push(v.slice(0,1000));return v;};
  window.__mojaveSnapshot=()=>({...state,renderer:document.querySelector('canvas')?.getContext('webgl2')?.getParameter(7937)});
 });
}
async function settle(p,frames=4){await p.evaluate(n=>new Promise(r=>{let i=0;function tick(){if(++i>=n)r();else requestAnimationFrame(tick);}requestAnimationFrame(tick);}),frames);}
async function run(browser,locale,width,height,touch){
 const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce',hasTouch:touch}),errors=[],warnings=[],external=[],row={locale,width,height,touch,shots:[],errors,warnings,external};
 rows.push(row);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')warnings.push(m.text());});p.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(base))external.push(r.url());});
 await instrument(p);
 try{
  await p.goto(base+'/'+locale+'/pipboy',{waitUntil:'domcontentloaded'});
  const c=p.locator('canvas[data-screen-ready="true"][data-fit-distance]');await c.waitFor({timeout:90000});
  // On failure retain actual screenshot and partial shader state; never mistake fallback for 3D pass.
  await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.mojaveReady==='true'&&window.__mojaveGL.draws.terrain>0&&window.__mojaveGL.draws.road>0&&window.__mojaveGL.draws.architecture>0&&window.__mojaveGL.draws.props>0&&window.__mojaveGL.draws.sky>0&&window.__mojaveGL.draws.shrub>0&&window.__mojaveGL.draws.rock>0,{},{timeout:45000});
  const button=name=>p.getByRole('button',{name,exact:true}),day=button(locale==='es'?'DÍA':'DAY'),night=button(locale==='es'?'NOCHE':'NIGHT'),focus=button(locale==='es'?'Pantalla: enfocar':'Screen: focus'),reset=button(locale==='es'?'Recentrar dispositivo':'Reset view');
  async function shot(name){
   await settle(p);const canvas=await c.evaluate(el=>({dataset:{...el.dataset},rect:el.getBoundingClientRect().toJSON(),fallback:[...document.querySelectorAll('[data-pipboy-wasteland] > div')].some(e=>getComputedStyle(e).backgroundImage.includes('mojave-wasteland.webp')&&getComputedStyle(e).display!=='none'),body:[document.documentElement.scrollWidth,document.documentElement.scrollHeight]}));
   const gl=await p.evaluate(()=>window.__mojaveSnapshot());
   assert.equal(canvas.dataset.mojaveReady,'true');assert.equal(canvas.fallback,false);assert.equal(+canvas.dataset.mojaveTriangles,26210);assert.ok(canvas.body[0]<=width&&canvas.body[1]<=height);
   const markers={};for(const k of ['props','terrain']){const v=gl.vertices[k],d=gl.latest[k];assert(v&&d?.modelViewMatrix&&d?.projectionMatrix,`missing actual native draw/vertex ${k}`);markers[k]=project(v.point,d.modelViewMatrix,d.projectionMatrix);assert.ok(markers[k].depth>0);}
   const order=gl.orderWitness||[],sceneOrder=order.filter(e=>e.name!=='device'),names=sceneOrder.map(e=>e.name),firstScene=order.findIndex(e=>e.name!=='device');
   assert.deepEqual(names,['shrub','rock','architecture','props','road','terrain','sky']);
   assert.ok(firstScene>0&&order.slice(0,firstScene).some(e=>e.name==='device'&&e.depth&&e.mask&&!e.blend),'actual opaque device before stage');
   assert.ok(order.slice(firstScene).every(e=>e.name!=='device'),'no device draw after stage starts and before sky');
   assert.ok(sceneOrder.slice(0,-1).every(e=>e.depth&&e.mask),'actual scenery depth writes');
   assert.ok(sceneOrder.at(-1).depth&&!sceneOrder.at(-1).mask&&sceneOrder.at(-1).func===515,'actual sky GL_LEQUAL at depth1, no write');
   assert.ok(gl.skyDepth&&Math.max(gl.skyDepth.bits||0,gl.skyDepth.attachmentBits||0)>=24,`actual main depth precision insufficient: ${JSON.stringify(gl.skyDepth)}`);
   assert.equal(gl.latest.sky.count,672);assert.equal(gl.latest.terrain.count,25296);assert.equal(gl.latest.road.count,1296);assert.equal(gl.latest.architecture.count,8064);assert.equal(gl.latest.props.count,2928);assert.equal(gl.latest.shrub.count,3579);assert.equal(gl.latest.shrub.instances,6);assert.equal(gl.latest.rock.count,2700);assert.equal(gl.latest.rock.instances,7);
   await p.screenshot({path:`${out}/${locale}-${width}-${name}.png`,timeout:90000});
   const entry={name,canvas:canvas.dataset,rect:canvas.rect,gl,markers};row.shots.push(entry);save();console.log('ACTUAL',locale,width,name,'eye',gl.latest.terrain.eye,'near/far NDC',markers.props.ndc,markers.terrain.ndc,'draws',gl.draws);return entry;
  }
  await day.click();const front=await shot('day-front');
  if(width===1440&&target!=='desktop-focus'&&target!=='desktop-zoom'){
   await night.focus();await p.keyboard.press('Enter');assert.equal(await night.getAttribute('aria-pressed'),'true');await shot('night-front');
   await day.click();
   // Existing native OrbitControls, not source-injected camera. Drag on left edge, then rear.
   const r=await c.boundingBox(),step=r.height*.25;
   async function drag(){await p.mouse.move(r.x+r.width*.07,r.y+r.height*.66);await p.mouse.down();await p.mouse.move(r.x+r.width*.07+step,r.y+r.height*.66,{steps:8});await p.mouse.up();await settle(p,5);}
   await drag();const side=await shot('day-side');await drag();const rear=await shot('day-rear');
   const origin=vec(front.canvas.viewTarget),direction=e=>unit(vec(e.canvas.orbitEndPosition).map((x,i)=>x-origin[i])),sd=direction(side),rd=direction(rear);assert.ok(Math.abs(sd[2])<.2,`not side ${sd}`);assert.ok(rd[2]<-.85,`not rear ${rd}`);
   const delta=k=>Math.abs(side.markers[k].ndc[0]-front.markers[k].ndc[0]);assert.ok(delta('props')>2*delta('terrain')&&delta('terrain')>.001,'native depth-dependent parallax');row.parallax={near:delta('props'),far:delta('terrain'),side:sd,rear:rd};
   await reset.click();await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.viewMode==='device');await shot('day-reset');
  }
  if(target==='desktop-zoom'){const r=await c.boundingBox();await p.mouse.move(r.x+r.width*.07,r.y+r.height*.66);for(let notch=0;notch<24;notch++)await p.mouse.wheel(0,120);await settle(p,8);const zoom=await shot('day-maxzoom');assert.ok(+zoom.canvas.fitDistance>0);assert.ok(length(vec(zoom.canvas.orbitEndPosition||zoom.canvas.viewPosition).map((x,i)=>x-vec(zoom.canvas.viewTarget)[i]))>+zoom.canvas.fitDistance*2.49);row.pass=true;return;}
  // Existing keyboard and native touchscreen physical focus controls remain usable.
  await c.evaluate(e=>e.focus());await p.keyboard.press('e');await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.terminalTab==='PROJECTS',{},{timeout:20000});
  await focus.click();await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.viewMode==='screen');
  const f=await shot('day-focus');assert.equal(f.canvas.terminalTab,'PROJECTS');const d=+f.canvas.fitDistance,[pw,ph]=vec(f.canvas.focusScreenSize),scale=f.rect.height/(2*Math.tan(Math.PI/8)*d),sw=pw*scale,sh=ph*scale;
  assert.ok(Math.abs(Math.max(sw/f.rect.width,sh/f.rect.height)-.88)<1e-5,'physical focus fit');
  const compact=f.canvas.terminalLayout==='compact',tabSpacing=compact?1.5:.95,tabY=compact?1.54:1.5,px=f.rect.x+f.rect.width/2+(.5*tabSpacing/(4.18*pw/ph))*sw,py=f.rect.y+f.rect.height/2-(tabY/4.18)*sh;
  if(touch)await p.touchscreen.tap(px,py);else await p.mouse.click(px,py);await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.terminalTab==='SKILLS',{},{timeout:20000});
  await night.click();await shot('night-focus');
  await reset.click();await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.viewMode==='device');assert.equal(await focus.getAttribute('aria-pressed'),'false');
  if(width!==1440){await shot('night-restored');await day.click();await shot('day-restored');}
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.ok(!warnings.some(s=>/THREE.WebGLProgram|shader error|GL_INVALID|WebGL: INVALID/i.test(s)),warnings.join('\n'));row.pass=true;
 }catch(e){row.failure=String(e);try{await p.screenshot({path:`${out}/${locale}-${width}-FAILED.png`,timeout:30000});row.partialGL=await p.evaluate(()=>window.__mojaveSnapshot());}catch{}save();throw e;}finally{save();await p.close();}
}
(async()=>{const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling']});try{
 const all=[['en',1440,900,false],['es',390,844,true],['en',320,640,true]];
 for(const a of all.filter(a=>target==='all'||((target==='desktop'||target==='desktop-focus'||target==='desktop-zoom')?a[1]===1440:target==='mobile'?a[1]<1440:String(a[1])===target)))await run(b,...a);
}finally{save();await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
