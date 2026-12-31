/* eslint-disable @typescript-eslint/no-require-imports -- native WebGL evidence */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const roots={baseline:process.env.CITY_LAMP_BASELINE_URL||'http://127.0.0.1:3455',candidate:process.env.CITY_LAMP_CANDIDATE_URL||'http://127.0.0.1:3456'},out=process.env.CITY_LAMP_OUT||'/tmp/city-historic-lamps-browser';fs.mkdirSync(out,{recursive:true});
const marker='aside[aria-label="District map"],aside[aria-label="Mapa del distrito"]';
const stats=a=>{const sorted=[...a].sort((x,y)=>x-y),q=p=>sorted[Math.max(0,Math.ceil(p*sorted.length)-1)];return {n:a.length,p50:q(.5),p95:q(.95),mean:a.reduce((s,n)=>s+n,0)/a.length};};
async function settle(p,n=5){await p.evaluate(n=>new Promise(r=>{let i=0;function tick(){if(++i>=n)r();else requestAnimationFrame(tick);}requestAnimationFrame(tick);}),n);}
async function sample(p,ms=10000){const v=await p.evaluate(ms=>new Promise(r=>{let first=0,last=0,prior=null;const records=[];function go(t){const now={...window.__cityGL};if(!first){first=last=t;prior=now;}else{records.push({ms:t-last,calls:now.calls-prior.calls,tri:now.tri-prior.tri,buffers:now.buffers,tex:now.tex,heap:performance.memory?.usedJSHeapSize??null});last=t;prior=now;}if(t-first<ms)requestAnimationFrame(go);else r(records);}requestAnimationFrame(go);}),ms);return {records:v,stats:{ms:stats(v.map(x=>x.ms)),calls:stats(v.map(x=>x.calls)),tri:stats(v.map(x=>x.tri)),buffers:v.at(-1).buffers,textures:v.at(-1).tex,heap:v.at(-1).heap}};}
async function position(p){return p.locator(marker).locator('span[style*="left"][style*="top"]').evaluate(e=>({x:parseFloat(e.style.left)*.5-25,z:parseFloat(e.style.top)*.78-54}));}
async function move(p,key,axis,target,negative){await p.keyboard.down(key);try{await p.waitForFunction(({axis,target,negative,marker})=>{const e=document.querySelector(marker)?.querySelector('span[style*="left"][style*="top"]');if(!e)return false;const q=axis==='x'?parseFloat(e.style.left)*.5-25:parseFloat(e.style.top)*.78-54;return negative?q<=target:q>=target;},{axis,target,negative,marker},{timeout:90000,polling:'raf'});}finally{await p.keyboard.up(key);}await settle(p);}
async function instrument(p){await p.addInitScript(()=>{
 window.__cityGL={calls:0,tri:0,buffers:0,tex:0};
 const s=window.__cityGL,proto=WebGL2RenderingContext.prototype;
 for(const [name,count,instance] of [['drawElements',1,-1],['drawArrays',2,-1],['drawElementsInstanced',1,4],['drawArraysInstanced',2,3]]){const original=proto[name];proto[name]=function(...args){s.calls++;const n=args[count]*(instance<0?1:args[instance]);s.tri+=args[0]===4?n/3:args[0]===5||args[0]===6?Math.max(0,n-2):0;return original.apply(this,args);};}
 for(const [name,k,delta] of [['createBuffer','buffers',1],['deleteBuffer','buffers',-1],['createTexture','tex',1],['deleteTexture','tex',-1]]){const original=proto[name];proto[name]=function(...args){const v=original.apply(this,args);if(delta===1?v:args[0])s[k]+=delta;return v;};}
 });}
(async()=>{const b=await chromium.launch({executablePath:'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling']});const results=[];const builds={baseline:process.env.CITY_LAMP_BASELINE_BUILD||null,candidate:process.env.CITY_LAMP_CANDIDATE_BUILD||null};fs.writeFileSync(out+'/builds.json',JSON.stringify(builds,null,2));try{
 for(const [locale,width,height,quality,near] of (process.env.CITY_LAMP_HEAD_ONLY?[['en',1000,700,'high',true]]:[['en',1000,700,'low',false],['es',390,844,'low',false],['en',1000,700,'high',true]]))for(const [kind,round] of (near?[['baseline',0],['candidate',0]]:[['baseline',0],['candidate',0],['candidate',1],['baseline',1]])){
  const p=await b.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce',isMobile:width<500,hasTouch:width<500}),errors=[],warnings=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',msg=>{if(msg.type()==='error'||msg.type()==='warning')warnings.push(msg.text());});
  await instrument(p);
  await p.goto(roots[kind]+'/'+locale+'/city',{waitUntil:'domcontentloaded'});await p.locator('canvas').waitFor({timeout:45000});await p.locator('select').selectOption(quality);await p.getByRole('button',{name:locale==='es'?/Entrar al distrito/:/Enter the district/}).click({timeout:45000});await settle(p);
  const pre=kind+'-'+width+'-'+quality+'-'+round,cap=async label=>{await p.screenshot({path:out+'/'+pre+'-'+label+'.png'});};
  if(process.env.CITY_LAMP_HEAD_ONLY){
   await p.getByRole('button',{name:'3rd person',exact:true}).click();await settle(p);
   await move(p,'KeyA','x',-5.15,true);
   const x=width-95,y=Math.round(height*.56);await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x,y-100,{steps:5});await p.mouse.up();await settle(p);await cap('full-head');const actual=await position(p);
   assert.equal(errors.length,0,errors.join(';'));results.push({kind,round,locale,width,height,quality,position:actual,drag:{dx:0,dy:-100},errors,warnings});
   fs.writeFileSync(out+'/results.json',JSON.stringify(results,null,2));console.log('FULL HEAD',kind,actual);await p.close();continue;
  }
  await cap('iso');const iso=await sample(p);
  await p.getByRole('button',{name:locale==='es'?'3ª persona':'3rd person',exact:true}).click();await settle(p);await cap('third');const third=await sample(p);
  let close=null,closePosition=null,touchPosition=null;
  // Narrow mobile third-person does not show lamp center from spawn.
  // Native touch yaw into the lamp row, matched positions and exact drag across A/B.
  if(width<500&&round===1){
   const client=await p.context().newCDPSession(p),y=Math.round(height*.36);
   await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:280,y}]});
   for(const x of [260,240,220,200,180])await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y}]});
   await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await settle(p);
   touchPosition=await position(p);await cap('third-touch-lamp');await client.detach();
  }
  if(near){
   // Reach the west lamp row at (-7,12) via actual keyboard motion; no direct scene state edits.
   await move(p,'KeyA','x',-5.15,true);await move(p,'KeyW','z',14.25,true);
   closePosition=await position(p);await cap('near-default');
   // Raise viewing direction by lowering the orbit camera to minimum pitch via actual pointer drag.
   const x=width-95,y=Math.round(height*.56);
   await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x,y-100,{steps:5});await p.mouse.up();await settle(p);
   await cap('near-head');close=await sample(p);console.log('NEAR POSITION',kind,closePosition);
  }
  const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert.ok(overflow<=1);assert.equal(errors.length,0,errors.join(';'));assert.equal(await p.locator('canvas').count(),1);
  results.push({kind,round,locale,width,height,quality,iso,third,near:close,nearPosition:closePosition,touchPosition,position:await position(p),drag:near?{dx:0,dy:-100}:width<500&&round===1?{dx:-100,dy:0}:null,overflow,errors,warnings});fs.writeFileSync(out+'/results.json',JSON.stringify(results,null,2));console.log(pre,JSON.stringify({iso:iso.stats,third:third.stats,near:close?.stats,warnings:warnings.slice(0,4)}));await p.close();
 }
 }finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
