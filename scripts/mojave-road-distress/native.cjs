/* eslint-disable @typescript-eslint/no-require-imports -- actual native witness */
// Same exact production runtime with only the opt-in road distress geometry and road material define changed.
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict');
const out=process.env.ROAD_DISTRESS_OUT||'/tmp/mojave-road-distress-native',base=process.env.ROAD_DISTRESS_BASE||'http://127.0.0.1:3456';fs.mkdirSync(out,{recursive:true});const rows=process.env.ROAD_DISTRESS_RESUME==='1'?JSON.parse(fs.readFileSync(out+'/results.json','utf8')).filter(r=>r.pass):[];
const save=()=>fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));
async function frames(p,n=6){await p.evaluate(n=>new Promise(r=>{let i=0;function f(){if(++i>=n)r();else requestAnimationFrame(f)}requestAnimationFrame(f)}),n);}
async function run(browser,mode,width,height,locale){
 const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce',hasTouch:width<1000}),row={mode,width,height,locale,shots:[],errors:[],warnings:[],external:[]};rows.push(row);
 p.on('pageerror',e=>row.errors.push(e.message));p.on('console',m=>{if(['error','warning'].includes(m.type()))row.warnings.push(m.text())});p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))row.external.push(r.url())});
 await p.addInitScript(()=>{
  const W=WebGL2RenderingContext.prototype,S=window.__facies={sceneDraws:0,terrainPrograms:0,faciesPrograms:0,faciesDraws:0,faciesRoles:{road:0,terrain:0}};
  const shaders=new WeakMap(),programs=new WeakMap(),active=new WeakMap(),locs=new WeakMap(),values=new WeakMap();const src=W.shaderSource;W.shaderSource=function(s,t){if(t.includes('vec3 terrainAlbedo')&&t.includes('vMaterial'))shaders.set(s,{terrain:true,facies:/#define MOJAVE_ROAD_DISTRESS 1/.test(t)});return src.apply(this,arguments)};
  const attach=W.attachShader;W.attachShader=function(p,s){const q=shaders.get(s);if(q){programs.set(p,q);S.terrainPrograms++;if(q.facies)S.faciesPrograms++;}return attach.apply(this,arguments)};
  const loc=W.getUniformLocation;W.getUniformLocation=function(p,n){const l=loc.apply(this,arguments);if(l&&(n==='uRoad'||n==='uTerrain'))locs.set(l,{p,n});return l;};const uni=W.uniform1f;W.uniform1f=function(l,v){const q=locs.get(l);if(q){if(!values.has(q.p))values.set(q.p,{});values.get(q.p)[q.n]=v;}return uni.apply(this,arguments);};
  const use=W.useProgram;W.useProgram=function(p){active.set(this,p);return use.apply(this,arguments)};
  for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){const f=W[name];W[name]=function(...a){const q=programs.get(active.get(this));if(q){S.sceneDraws++;if(q.facies){S.faciesDraws++;const v=values.get(active.get(this));if(v?.uRoad>.5)S.faciesRoles.road++;if(v?.uTerrain>.5)S.faciesRoles.terrain++;}}return f.apply(this,a);};}
 });
 try{
  await p.goto(base+'/'+locale+'/pipboy'+(mode==='base'?'?mojaveRoad=original':''),{waitUntil:'domcontentloaded'});
  const c=p.locator('canvas[data-screen-ready=true][data-fit-distance][data-mojave-ready=true][data-mojave-clouds=volume]');await c.waitFor({timeout:120000});
  const button=name=>p.getByRole('button',{name,exact:true});
  async function shot(name){await frames(p,6);const data=await c.evaluate(e=>({dataset:{...e.dataset},rect:e.getBoundingClientRect().toJSON()})),gl=await p.evaluate(()=>({...window.__facies}));assert.equal(data.dataset.mojaveMode,'cached-3d');assert.equal(data.dataset.mojaveAtmosphere,'physical-day');assert.equal(+data.dataset.mojaveTriangles,mode==='distress'?26264:26210);assert.ok(gl.terrainPrograms>0);
   if(mode==='distress'){assert.ok(gl.faciesPrograms>=1&&gl.faciesDraws>=1&&gl.faciesRoles.road>0&&gl.faciesRoles.terrain===0,JSON.stringify(gl));}else{assert.equal(gl.faciesPrograms,0);assert.equal(gl.faciesDraws,0);}
   await frames(p,6);const after=await p.evaluate(()=>({...window.__facies}));assert.equal(after.sceneDraws,gl.sceneDraws);assert.equal(+await c.getAttribute('data-mojave-paints'),+data.dataset.mojavePaints);
   await p.screenshot({path:out+'/'+mode+'-'+width+'-'+name+'.png',timeout:60000});row.shots.push({name,...data,gl});save();console.log('ACTUAL',mode,width,name,gl.faciesDraws);
  }
  const day=button(locale==='es'?'DÍA':'DAY');await day.click();await shot('day-front');
  if(width>=1000||process.env.ROAD_DISTRESS_MOBILE_ZOOM==='1'){
   const r=await c.boundingBox();await p.mouse.move(r.x+r.width*.07,r.y+r.height*.66);for(let i=0;i<24;i++)await p.mouse.wheel(0,120);await frames(p,8);await shot('day-maxzoom');
   const data=await c.evaluate(e=>({...e.dataset})),v=k=>data[k].split(',').map(Number),t=v('viewTarget'),pos=v('orbitEndPosition');assert.ok(Math.hypot(...pos.map((x,i)=>x-t[i]))>+data.fitDistance*2.49);
   if(width>=1000&&process.env.ROAD_DISTRESS_QUICK!=='1'){await button('DAWN').click();await shot('dawn-maxzoom');await button('SUNSET').click();await shot('sunset-maxzoom');await day.click();}
   if(process.env.ROAD_DISTRESS_QUICK!=='1'){await p.mouse.move(r.x+r.width*.07,r.y+r.height*.66);await p.mouse.down();await p.mouse.move(r.x+r.width*.07+r.height*.25,r.y+r.height*.66,{steps:8});await p.mouse.up();await shot('day-side');}
  }
  assert.deepEqual(row.errors,[]);assert.deepEqual(row.external,[]);assert.ok(!row.warnings.some(x=>/shader error|THREE.WebGLProgram|GL_INVALID|WebGL: INVALID/i.test(x)),row.warnings.join('\n'));row.pass=true;
 }catch(e){row.failure=String(e);try{await p.screenshot({path:out+'/'+mode+'-'+width+'-FAIL.png'});}catch{}throw e;}finally{save();await p.close();}
}
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling']});try{for(const w of process.env.ROAD_DISTRESS_MOBILE_ONLY==='1'?[390]:process.env.ROAD_DISTRESS_MOBILE==='1'?[1000,390]:[1000])for(const m of (process.env.ROAD_DISTRESS_MODES||'base,distress').split(','))await run(b,m,w,w===1000?700:844,w===1000?'en':'es');}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
