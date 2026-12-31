/* eslint-disable @typescript-eslint/no-require-imports -- actual native visual gate; no timing claim */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.PIPBOY_BASE||'http://127.0.0.1:3456',out=process.env.PIPBOY_MOJAVE_OUT||'/tmp/pipboy-mojave-v7-native';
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
  const state=window.__mojaveGL={vertices:{},draws:{},latest:{},programs:0,contexts:0,shaderFailures:[],buffers:0,deletes:0,photos:[],cacheQuads:0,depthResolves:[],mainDepth:null,pointsDraws:0,pointsPrimitives:0};
  const W=WebGL2RenderingContext.prototype,locs=new WeakMap(),programs=new WeakMap(),active=new WeakMap(),gls=new WeakSet();
  const dataFor=p=>{if(!p)return null;if(!programs.has(p))programs.set(p,{u:{},scenic:false,sky:false});return programs.get(p);};
  const glState=new WeakMap(),fbIds=new WeakMap(),textureBindings=new WeakMap(),activeUnits=new WeakMap(),depthUnits=new WeakMap();let actualDepthTexture=null,actualDepthContext=null;let fbId=0;
  const st=g=>{if(!glState.has(g))glState.set(g,{fb:0,depth:false,mask:true,func:g.LESS,blend:false});return glState.get(g);};
  const bind=W.bindFramebuffer;W.bindFramebuffer=function(target,fb){if(target===this.FRAMEBUFFER||target===this.DRAW_FRAMEBUFFER){if(fb&&!fbIds.has(fb))fbIds.set(fb,++fbId);st(this).fb=fb?fbIds.get(fb):0;}return bind.call(this,target,fb);};
  const enable=W.enable;W.enable=function(cap){if(cap===this.DEPTH_TEST)st(this).depth=true;if(cap===this.BLEND)st(this).blend=true;return enable.call(this,cap);};
  const disable=W.disable;W.disable=function(cap){if(cap===this.DEPTH_TEST)st(this).depth=false;if(cap===this.BLEND)st(this).blend=false;return disable.call(this,cap);};
  const mask=W.depthMask;W.depthMask=function(value){st(this).mask=value;return mask.call(this,value);};
  const func=W.depthFunc;W.depthFunc=function(value){st(this).func=value;return func.call(this,value);};
  const recent=[];
  const same=(a,b)=>a&&b&&a.length===b.length&&a.every((x,i)=>x===b[i]);
  function record(g,d,name,count){if(d?.cache){const event={name:'quad',count,...st(g)};const unit=depthUnits.get(active.get(g));actualDepthTexture=textureBindings.get(g)?.get(unit);actualDepthContext=g;state.cacheQuads++;state.mainDepth={bits:g.getParameter(g.DEPTH_BITS),...event,depthTextureBound:!!actualDepthTexture};let first=recent.length-1;for(;first>=0;first--)if(recent[first].name==='quad'&&recent[first].fb===event.fb)break;state.quadWitness=recent.slice(first+1).filter(e=>e.fb===event.fb).map(({projection,...e})=>e);recent.push(event);if(recent.length>900)recent.shift();return;}if(!d?.u?.projectionMatrix||!d?.u?.modelViewMatrix)return;
   const event={name,count,projection:d.u.projectionMatrix, ...st(g)};
   recent.push(event);if(recent.length>900)recent.shift();
   if(name==='sky'){
    if(!state.skyDepth||state.skyDepth.fb!==event.fb){const bits=g.getParameter(g.DEPTH_BITS);let attachmentBits=null;if(event.fb){const kind=g.getFramebufferAttachmentParameter(g.DRAW_FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE);if(kind!==g.NONE)attachmentBits=g.getFramebufferAttachmentParameter(g.DRAW_FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.FRAMEBUFFER_ATTACHMENT_DEPTH_SIZE);}state.skyDepth={bits,attachmentBits,fb:event.fb};}
    let first=recent.length-2;for(;first>=0;first--)if(recent[first].name==='sky'&&recent[first].fb===event.fb)break;
    state.orderWitness=recent.slice(first+1).filter(e=>e.fb===event.fb&&same(e.projection,event.projection)).map(({projection,...e})=>e);
   }
  }
  const actTex=W.activeTexture;W.activeTexture=function(unit){activeUnits.set(this,unit-this.TEXTURE0);return actTex.call(this,unit);};
  const bindTex=W.bindTexture;W.bindTexture=function(target,t){if(target===this.TEXTURE_2D){if(!textureBindings.has(this))textureBindings.set(this,new Map());textureBindings.get(this).set(activeUnits.get(this)||0,t);}return bindTex.call(this,target,t);};
  const ui=W.uniform1i;W.uniform1i=function(loc,v){const l=locs.get(loc);if(l?.name==='uScenicDepth')depthUnits.set(l.p,v);return ui.call(this,loc,v);};
  const blit=W.blitFramebuffer;W.blitFramebuffer=function(...a){const mask=a[8],source=this.getParameter(this.READ_FRAMEBUFFER_BINDING),dst=this.getParameter(this.DRAW_FRAMEBUFFER_BINDING);if(mask&this.DEPTH_BUFFER_BIT&&source&&dst&&fbIds.get(source)===state.skyDepth?.fb){const query=target=>({status:this.checkFramebufferStatus(target),bits:this.getFramebufferAttachmentParameter(target,this.DEPTH_ATTACHMENT,this.FRAMEBUFFER_ATTACHMENT_DEPTH_SIZE),kind:this.getFramebufferAttachmentParameter(target,this.DEPTH_ATTACHMENT,this.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE)});state.depthResolves.push({source:fbIds.get(source),dest:fbIds.get(dst),mask,width:a[2],height:a[3],read:query(this.READ_FRAMEBUFFER),write:query(this.DRAW_FRAMEBUFFER)});if(state.depthResolves.length>24)state.depthResolves.shift();}return blit.apply(this,a);};
  const getLoc=W.getUniformLocation;W.getUniformLocation=function(p,name){const loc=getLoc.call(this,p,name);if(loc){locs.set(loc,{p,name});const d=dataFor(p);if(name==='uEye'||name==='uRoad'||name==='uTerrain')d.scenic=true;if(name==='uHorizon')d.sky=true;if(name==='uScenicColor'||name==='uScenicDepth')d.cache=true;}return loc;};
  const use=W.useProgram;W.useProgram=function(p){if(!gls.has(this)){gls.add(this);state.contexts++;}active.set(this,p);return use.call(this,p);};
  const mat4=W.uniformMatrix4fv;W.uniformMatrix4fv=function(loc,t,data,...args){const l=locs.get(loc);if(l){const d=dataFor(l.p);if(l.name==='modelViewMatrix'||l.name==='projectionMatrix')d.u[l.name]=Array.from(data).slice(0,16);}return mat4.call(this,loc,t,data,...args);};
  const u1f=W.uniform1f;W.uniform1f=function(loc,v){const l=locs.get(loc);if(l?.name==='uRain')dataFor(l.p).u.rain=v;return u1f.call(this,loc,v);};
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
  const draw=W.drawElements;W.drawElements=function(mode,count,...args){const d=dataFor(active.get(this));let name='device';if(d&&(d.scenic||d.sky)&&mode===this.TRIANGLES){name=d.sky?'sky':({25296:'terrain',1296:'road',8064:'architecture',2928:'props'})[count]||'other';state.draws[name]=(state.draws[name]||0)+1;state.latest[name]={count,modelViewMatrix:d.u.modelViewMatrix,projectionMatrix:d.u.projectionMatrix,eye:d.u.uEye,rain:d.u.rain};}record(this,d,name,count);return draw.call(this,mode,count,...args);};
  const inst=W.drawElementsInstanced;W.drawElementsInstanced=function(mode,count,type,offset,instances){const d=dataFor(active.get(this));let name='device';if(d?.scenic&&mode===this.TRIANGLES){name=count===3579?'shrub':count===2700?'rock':'otherInstanced';state.draws[name]=(state.draws[name]||0)+1;state.latest[name]={count,instances,modelViewMatrix:d.u.modelViewMatrix,projectionMatrix:d.u.projectionMatrix,eye:d.u.uEye,rain:d.u.rain};}record(this,d,name,count);return inst.call(this,mode,count,type,offset,instances);};
  const arrays=W.drawArrays;W.drawArrays=function(mode,first,count){if(mode===this.POINTS&&count>0){state.pointsDraws++;state.pointsPrimitives+=count;}record(this,dataFor(active.get(this)),'device',count);return arrays.call(this,mode,first,count);};
  const arraysInst=W.drawArraysInstanced;W.drawArraysInstanced=function(mode,first,count,instances){record(this,dataFor(active.get(this)),'device',count);return arraysInst.call(this,mode,first,count,instances);};
  const shader=W.getShaderInfoLog;W.getShaderInfoLog=function(s){const v=shader.call(this,s);if(v&&v.trim())state.shaderFailures.push(v.slice(0,1000));return v;};
  // Test-only actual sampling of the real cached depth texture. Temporary
  // 8x1 RGBA8 output encodes the sampled DEPTH24 integer; restore all changed
  // GL state and delete debug resources before the next normal scene frame.
  window.__mojaveReadDepth=()=>{
   const g=actualDepthContext,source=actualDepthTexture;if(!g||!source)throw Error('actual depth texture not bound');
   if(g.getError()!==g.NO_ERROR)throw Error('prior GL error before depth sample');
   const enabled=[g.DEPTH_TEST,g.BLEND,g.CULL_FACE,g.SCISSOR_TEST,g.STENCIL_TEST,g.DITHER,g.RASTERIZER_DISCARD].map(c=>[c,g.isEnabled(c)]),prior={program:g.getParameter(g.CURRENT_PROGRAM),vao:g.getParameter(g.VERTEX_ARRAY_BINDING),draw:g.getParameter(g.DRAW_FRAMEBUFFER_BINDING),read:g.getParameter(g.READ_FRAMEBUFFER_BINDING),viewport:g.getParameter(g.VIEWPORT),scissor:g.getParameter(g.SCISSOR_BOX),mask:g.getParameter(g.COLOR_WRITEMASK),depthMask:g.getParameter(g.DEPTH_WRITEMASK),active:g.getParameter(g.ACTIVE_TEXTURE),pack:g.getParameter(g.PIXEL_PACK_BUFFER_BINDING)};
   g.activeTexture(g.TEXTURE0);prior.tex0=g.getParameter(g.TEXTURE_BINDING_2D);
   let f,tex,vao,program,vs,fs;try{
    const compile=(type,text)=>{const s=g.createShader(type);g.shaderSource(s,text);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s));return s;};
    vs=compile(g.VERTEX_SHADER,'#version 300 es\nvoid main(){vec2 p=gl_VertexID==0?vec2(-1.,-1.):gl_VertexID==1?vec2(3.,-1.):vec2(-1.,3.);gl_Position=vec4(p,0.,1.);}');
    fs=compile(g.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;uniform sampler2D zmap;out vec4 value;void main(){int i=int(gl_FragCoord.x);vec2 uv[8]=vec2[8](vec2(.1,.93),vec2(.9,.93),vec2(.5,.07),vec2(.1,.1),vec2(.9,.1),vec2(.5,.5),vec2(.2,.45),vec2(.8,.45));float z=texture(zmap,uv[i]).r;float x=floor(clamp(z,0.,1.)*16777215.);value=vec4(floor(x/65536.),floor(mod(x,65536.)/256.),mod(x,256.),255.)/255.;}');
    program=g.createProgram();g.attachShader(program,vs);g.attachShader(program,fs);g.linkProgram(program);if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program));
    tex=g.createTexture();g.bindTexture(g.TEXTURE_2D,tex);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);g.texImage2D(g.TEXTURE_2D,0,g.RGBA8,8,1,0,g.RGBA,g.UNSIGNED_BYTE,null);
    f=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tex,0);if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('depth sample target incomplete');
    vao=g.createVertexArray();g.bindVertexArray(vao);g.useProgram(program);g.bindTexture(g.TEXTURE_2D,source);g.uniform1i(g.getUniformLocation(program,'zmap'),0);enabled.forEach(([c])=>g.disable(c));g.depthMask(false);g.colorMask(true,true,true,true);g.viewport(0,0,8,1);g.bindBuffer(g.PIXEL_PACK_BUFFER,null);g.drawArrays(g.TRIANGLES,0,3);const pixels=new Uint8Array(32);g.readPixels(0,0,8,1,g.RGBA,g.UNSIGNED_BYTE,pixels);if(g.getError()!==g.NO_ERROR)throw Error('depth sample GL error');
    return Array.from({length:8},(_,i)=>(pixels[4*i]*65536+pixels[4*i+1]*256+pixels[4*i+2])/16777215);
   }finally{g.useProgram(prior.program);g.bindVertexArray(prior.vao);g.bindFramebuffer(g.DRAW_FRAMEBUFFER,prior.draw);g.bindFramebuffer(g.READ_FRAMEBUFFER,prior.read);g.viewport(...prior.viewport);g.scissor(...prior.scissor);g.colorMask(...prior.mask);g.depthMask(prior.depthMask);enabled.forEach(([c,v])=>v?g.enable(c):g.disable(c));g.bindBuffer(g.PIXEL_PACK_BUFFER,prior.pack);g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,prior.tex0);g.activeTexture(prior.active);if(f)g.deleteFramebuffer(f);if(tex)g.deleteTexture(tex);if(vao)g.deleteVertexArray(vao);if(program)g.deleteProgram(program);if(vs)g.deleteShader(vs);if(fs)g.deleteShader(fs);}
  };
  window.__mojaveSnapshot=()=>({...state,renderer:document.querySelector('canvas')?.getContext('webgl2')?.getParameter(7937)});
 });
}
async function settle(p,frames=4){await p.evaluate(n=>new Promise(r=>{let i=0;function tick(){if(++i>=n)r();else requestAnimationFrame(tick);}requestAnimationFrame(tick);}),frames);}
async function run(browser,locale,width,height,touch){
 const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:target==='normal-idle'?'no-preference':'reduce',hasTouch:touch}),errors=[],warnings=[],external=[],row={locale,width,height,touch,shots:[],errors,warnings,external};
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
   assert.equal(canvas.dataset.mojaveReady,'true');assert.equal(canvas.dataset.mojaveAtmosphere,'physical-day');assert.equal(canvas.fallback,false);assert.equal(+canvas.dataset.mojaveTriangles,26210);assert.ok(canvas.body[0]<=width&&canvas.body[1]<=height);
   const markers={};for(const k of ['props','terrain']){const v=gl.vertices[k],d=gl.latest[k];assert(v&&d?.modelViewMatrix&&d?.projectionMatrix,`missing actual native draw/vertex ${k}`);markers[k]=project(v.point,d.modelViewMatrix,d.projectionMatrix);assert.ok(markers[k].depth>0);}
   const order=gl.orderWitness||[],sceneOrder=order.filter(e=>e.name!=='device'),names=sceneOrder.map(e=>e.name);
   assert.deepEqual(names,['shrub','rock','architecture','props','road','terrain','sky']);
   assert.ok(sceneOrder.slice(0,-1).every(e=>e.depth&&e.mask),'actual offscreen scene depth writes');
   assert.ok(sceneOrder.at(-1).depth&&!sceneOrder.at(-1).mask&&sceneOrder.at(-1).func===515,'actual offscreen sky LEQUAL no-write');
   assert.ok(gl.skyDepth&&Math.max(gl.skyDepth.bits||0,gl.skyDepth.attachmentBits||0)>=24,`offscreen depth precision ${JSON.stringify(gl.skyDepth)}`);
   assert.ok(gl.mainDepth?.depth&&gl.mainDepth?.mask&&gl.mainDepth?.func===515&&gl.mainDepth?.depthTextureBound,'actual main depth composite uses attached texture, writes LEQUAL');
   assert.notEqual(gl.mainDepth.fb,gl.skyDepth.fb,'cache and main actual framebuffer distinct');
   assert.ok(gl.quadWitness?.some(e=>e.name==='device'&&e.depth&&e.mask&&!e.blend),'actual main opaque device before scenic composite');
   assert.ok(gl.depthResolves.length>0&&gl.depthResolves.every(e=>(e.mask&256)!==0&&e.read.bits>=24&&e.write.bits>=24&&e.read.status===36053&&e.write.status===36053),'actual completed color/depth24 MSAA resolve');
   assert.equal(canvas.dataset.mojaveMode,'cached-3d');assert.ok(!canvas.dataset.mojaveFallback);
   const drawsBefore=gl.draws,quadBefore=gl.cacheQuads,paintsBefore=+canvas.dataset.mojavePaints;
   await settle(p,6);const after=await p.evaluate(()=>window.__mojaveSnapshot());assert.deepEqual(after.draws,drawsBefore,'zero actual seven scene draws while stable');assert.ok(after.cacheQuads>=quadBefore+4,'actual cached quad continues drawing');assert.equal(+await c.getAttribute('data-mojave-paints'),paintsBefore);
   row.idle=(row.idle||[]).concat({name,paints:paintsBefore,draws:drawsBefore,quads:after.cacheQuads-quadBefore,target:canvas.dataset.mojaveCacheTarget,bytes:canvas.dataset.mojaveCacheBytes});
   assert.equal(gl.latest.sky.count,672);assert.equal(gl.latest.terrain.count,25296);assert.equal(gl.latest.road.count,1296);assert.equal(gl.latest.architecture.count,8064);assert.equal(gl.latest.props.count,2928);assert.equal(gl.latest.shrub.count,3579);assert.equal(gl.latest.shrub.instances,6);assert.equal(gl.latest.rock.count,2700);assert.equal(gl.latest.rock.instances,7);
   await p.screenshot({path:`${out}/${locale}-${width}-${name}.png`,timeout:90000});
   let depthSamples=null;if(['day-front','day-side','rain-restored','rain-off-restored','context-restored','resized'].includes(name)){if(name==='context-restored'||name==='resized'){const oldErrors=await c.evaluate(e=>{const g=e.getContext('webgl2'),a=[];for(let i=0;i<10;i++){const x=g.getError();if(x===g.NO_ERROR)break;a.push(x)}return a});(row.preReadContextErrors??=[]).push({name,oldErrors});assert.ok(oldErrors.every(x=>x===1282),'only previously observed baseline stale-generation warning');}depthSamples=await p.evaluate(()=>window.__mojaveReadDepth());assert.ok(depthSamples.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert.ok(depthSamples.slice(0,2).some(x=>x>.99999)&&depthSamples.slice(2,5).some(x=>x<.9999),'actual depth texture has distinct sky and ground values');}
   const entry={name,canvas:canvas.dataset,rect:canvas.rect,gl,markers,depthSamples};row.shots.push(entry);save();console.log('ACTUAL',locale,width,name,'eye',gl.latest.terrain.eye,'near/far NDC',markers.props.ndc,markers.terrain.ndc,'draws',gl.draws);return entry;
  }
  await day.click();const front=await shot('day-front');
  if(target==='rain'){
   const off=locale==='es'?'LLUVIA NO':'RAIN OFF',on=locale==='es'?'LLUVIA SÍ':'RAIN ON';await button(off).click();await p.waitForFunction(()=>window.__mojaveGL.latest.terrain?.rain===1,{},{timeout:120000});await settle(p,8);const wet=await shot('rain-restored');assert.ok(+wet.canvas.mojavePaints>+front.canvas.mojavePaints);assert.ok(wet.depthSamples.every((v,i)=>Math.abs(v-front.depthSamples[i])<=1/16777215),'rain shading only, same actual scenic depth');row.rainPointDraws=wet.gl.pointsDraws-front.gl.pointsDraws;row.rainPointPrimitives=wet.gl.pointsPrimitives-front.gl.pointsPrimitives;await button(on).click();await p.waitForFunction(()=>window.__mojaveGL.latest.terrain?.rain===0,{},{timeout:120000});await settle(p,8);const dry=await shot('rain-off-restored');assert.ok(+dry.canvas.mojavePaints>+wet.canvas.mojavePaints);assert.ok(dry.depthSamples.every((v,i)=>Math.abs(v-front.depthSamples[i])<=1/16777215));assert.deepEqual(errors,[]);assert.deepEqual(external,[]);row.pass=true;return;
  }
  if(target==='normal-idle'){await settle(p,12);const idle=await shot('normal-idle-stable');const r=await c.boundingBox();await p.mouse.move(r.x+r.width*.07,r.y+r.height*.66);await p.mouse.down();await p.mouse.move(r.x+r.width*.07+r.height*.12,r.y+r.height*.66,{steps:4});await p.mouse.up();const damped=await p.evaluate(async()=>{let prev=-1,stable=0;const trace=[];for(let i=0;i<300;i++){await new Promise(r=>requestAnimationFrame(r));const n=+(document.querySelector('canvas')?.dataset.mojavePaints||0);trace.push(n);stable=n===prev?stable+1:0;prev=n;if(stable>=30)return{frames:i+1,trace};}throw Error('normal damping never settled in 300 real frames');});row.normalDamping=damped;const after=await shot('normal-idle-after-drag');assert.ok(+after.canvas.mojavePaints>+idle.canvas.mojavePaints);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);row.pass=true;return;}
  if(target==='context'){
   const before=+front.canvas.mojavePaints;await c.evaluate(el=>{const g=el.getContext('webgl2'),e=g.getExtension('WEBGL_lose_context');if(!e)throw Error('context loss extension unavailable');window.__testLoss=e;e.loseContext();});
   await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.mojaveReady!=='true'&&document.querySelector('canvas')?.getContext('webgl2')?.isContextLost(),{},{timeout:30000});
   await p.waitForTimeout(500);await p.evaluate(()=>window.__testLoss.restoreContext());await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.mojaveReady==='true'&&!document.querySelector('canvas')?.getContext('webgl2')?.isContextLost(),{},{timeout:120000});const restored=await shot('context-restored');assert.ok(+restored.canvas.mojavePaints>before);assert.equal(restored.canvas.mojaveMode,'cached-3d');
   await p.setViewportSize({width:320,height:640});await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.mojaveCacheTarget?.startsWith('320x')&&document.querySelector('canvas')?.dataset.mojaveReady==='true',{},{timeout:90000});const resized=await shot('resized');assert.ok(+resized.canvas.mojavePaints>+restored.canvas.mojavePaints);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);row.pass=true;return;
  }
  if(width===1440&&target!=='desktop-focus'&&target!=='desktop-zoom'){
   await night.focus();await p.keyboard.press('Enter');assert.equal(await night.getAttribute('aria-pressed'),'true');await shot('night-front');
   await day.click();
   // Existing native OrbitControls, not source-injected camera. Drag on left edge, then rear.
   const r=await c.boundingBox(),step=r.height*.25;
   async function drag(){await p.mouse.move(r.x+r.width*.07,r.y+r.height*.66);await p.mouse.down();await p.mouse.move(r.x+r.width*.07+step,r.y+r.height*.66,{steps:8});await p.mouse.up();await settle(p,5);}
   await drag();const side=await shot('day-side');await drag();const rear=await shot('day-rear');
   const origin=vec(front.canvas.viewTarget),direction=e=>unit(vec(e.canvas.orbitEndPosition).map((x,i)=>x-origin[i])),sd=direction(side),rd=direction(rear);assert.ok(Math.abs(sd[2])<.2,`not side ${sd}`);assert.ok(rd[2]<-.85,`not rear ${rd}`);
   const delta=k=>Math.abs(side.markers[k].ndc[0]-front.markers[k].ndc[0]);assert.ok(delta('props')>2*delta('terrain')&&delta('terrain')>.001,'native depth-dependent parallax');row.parallax={near:delta('props'),far:delta('terrain'),side:sd,rear:rd};assert.ok(front.depthSamples.some((v,i)=>Math.abs(v-side.depthSamples[i])>1/16777215),'actual sampled depth changes with camera B/scale');assert.ok(+side.canvas.mojavePaints>+front.canvas.mojavePaints&&+rear.canvas.mojavePaints>+side.canvas.mojavePaints,'new actual scene paints per camera movement');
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
  if(width===1440&&target!=='desktop-focus'){
   await day.click();await button('RAIN OFF').click();await p.waitForFunction(()=>window.__mojaveGL.latest.terrain?.rain===1,{},{timeout:120000});await settle(p,10);await shot('rain-restored');
   await button('RAIN ON').click();await p.waitForFunction(()=>window.__mojaveGL.latest.terrain?.rain===0,{},{timeout:120000});await settle(p,10);await shot('rain-off-restored');
  }
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.ok(!warnings.some(s=>/THREE.WebGLProgram|shader error|GL_INVALID|WebGL: INVALID/i.test(s)),warnings.join('\n'));row.pass=true;
 }catch(e){row.failure=String(e);try{await p.screenshot({path:`${out}/${locale}-${width}-FAILED.png`,timeout:30000});row.partialGL=await p.evaluate(()=>window.__mojaveSnapshot());}catch{}save();throw e;}finally{save();await p.close();}
}
(async()=>{const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling']});try{
 const all=[['en',1440,900,false],['es',390,844,true],['en',320,640,true]];
 for(const a of all.filter(a=>target==='all'||((target==='context'||target==='normal-idle'||target==='rain')&&a[1]===390)||((target==='desktop'||target==='desktop-focus'||target==='desktop-zoom')?a[1]===1440:target==='mobile'?a[1]<1440:String(a[1])===target)))await run(b,...a);
}finally{save();await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
