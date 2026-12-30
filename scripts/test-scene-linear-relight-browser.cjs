/* eslint-disable @typescript-eslint/no-require-imports -- production-browser evidence */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),{createHash}=require('node:crypto');
const base=process.env.RELIGHT_TEST_URL||'http://127.0.0.1:3271',out=process.env.RELIGHT_TEST_OUT||'/tmp/relight-browser-proof';fs.mkdirSync(out,{recursive:true});
const meta=JSON.parse(fs.readFileSync('src/features/observable/generated/lightMix.json')),raw=fs.readFileSync('public/observable/light-mix/bases.bin'),n=480*360*3;
const half=w=>{const e=(w>>10)&31,m=w&1023;return e===0?m*Math.pow(2,-24):(1024+m)*Math.pow(2,e-25)};
const a=Float64Array.from({length:n*3},(_,i)=>half(raw.readUInt16LE(i*2)));
const srgb=v=>{v=Math.max(0,Math.min(1,v));return Math.round(255*(v<=.0031308?12.92*v:1.055*Math.pow(v,1/2.4)-.055))};
function oracle(weight){
 const w=weight/100,o=Buffer.alloc(n/3*4);let sum=0,clip=0;
 for(let i=0,j=0;i<n;i+=3,j+=4){const r=a[i]+w*a[n+i]+(1-w)*a[n*2+i],g=a[i+1]+w*a[n+i+1]+(1-w)*a[n*2+i+1],b=a[i+2]+w*a[n+i+2]+(1-w)*a[n*2+i+2],Y=.2126*r+.7152*g+.0722*b,s=meta.exposure/(1+meta.exposure*Y);sum+=Y;if(Math.max(r*s,g*s,b*s)>1)clip++;o[j]=srgb(r*s);o[j+1]=srgb(g*s);o[j+2]=srgb(b*s);o[j+3]=255;}
 return {sha:createHash('sha256').update(o).digest('hex'),mean:sum/(n/3),clip:clip/(n/3)};
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});const rows=[];
 try{
 for(const width of [1280,768,390,320])for(const locale of ['en','es']){
  const p=await b.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});await p.addInitScript(()=>localStorage.setItem('observable.graphics','static'));const requests=[],errors=[];
  p.on('request',r=>{if(r.url().includes('/light-mix/bases.bin'))requests.push(r.url())});p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base+'/'+locale+'/projects/spatial-asset-engine#scene-linear-relight',{waitUntil:'domcontentloaded'});
  const s=p.locator('#scene-linear-relight');await s.waitFor();await s.scrollIntoViewIfNeeded();
  await p.waitForFunction(()=>{const i=document.querySelector('#scene-linear-relight img');return i.complete&&i.naturalWidth===480});
  assert.equal(requests.length,0);assert.equal(await s.locator('canvas').count(),0);
  await s.locator('[data-light-mix-activate]').click();await p.waitForFunction(()=>document.querySelector('#scene-linear-relight').dataset.lightMixPainted==='true');
  assert.equal(requests.length,1);const c=s.locator('canvas'),slider=s.getByRole('slider');
  assert.equal(await c.getAttribute('width'),'480');assert.equal(await c.getAttribute('height'),'360');
  const wait=async(w)=>p.waitForFunction(w=>document.querySelector('#scene-linear-relight').dataset.lightMixRendered===String(w),w);
  const verify=async(w)=>{
   await wait(w);const expected=oracle(w);
   const actual=await c.evaluate(async c=>{const ctx=c.getContext('2d'),raw=ctx.getImageData(0,0,c.width,c.height).data;return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),v=>v.toString(16).padStart(2,'0')).join('')});
   assert.equal(actual,expected.sha);assert.ok(Math.abs(Number(await s.getAttribute('data-light-mix-mean'))-expected.mean)<1e-13);assert.equal(Number(await s.getAttribute('data-light-mix-clipped')),expected.clip);
  };
  await verify(50);
  await slider.focus();await p.keyboard.press('Home');await verify(0);
  if(width===1280&&locale==='es'){const x=await c.evaluate(c=>c.toDataURL());fs.writeFileSync(out+'/right-native.png',Buffer.from(x.split(',')[1],'base64'));}
  await p.keyboard.press('End');await verify(100);
  if(width===1280&&locale==='es'){const x=await c.evaluate(c=>c.toDataURL());fs.writeFileSync(out+'/left-native.png',Buffer.from(x.split(',')[1],'base64'));}
  await slider.fill('25');await verify(25);await slider.fill('75');await verify(75);
  const paintTimes=[];for(const w of [0,5,10,15,20,25,30,35,40,45,50,55,60,65,70,75,80,85,90,95,100]){await slider.fill(String(w));await wait(w);paintTimes.push(Number(await s.getAttribute('data-light-mix-paint-ms')));}
  assert.equal(requests.length,1);
  await s.locator('[data-light-mix-preset="50"]').click();await verify(50);
  const layout=await s.evaluate(e=>({page:document.documentElement.scrollWidth-innerWidth,section:e.scrollWidth-e.clientWidth,targets:[...e.querySelectorAll('button,input')].map(x=>x.getBoundingClientRect().height)}));assert.ok(layout.page<=1&&layout.section<=1&&Math.min(...layout.targets)>=44,JSON.stringify(layout));assert.deepEqual(errors,[]);
  if(locale==='es'&&(width===1280||width===390||width===320)){const box=await s.boundingBox();await p.setViewportSize({width,height:Math.ceil(Math.max(1000,box.height+200))});await s.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await s.screenshot({path:out+'/balanced-'+width+'-es.png'});if(width===1280){await s.locator('[data-light-mix-preset="100"]').click();await wait(100);await s.screenshot({path:out+'/left-'+width+'-es.png'});await s.locator('[data-light-mix-preset="0"]').click();await wait(0);await s.screenshot({path:out+'/right-'+width+'-es.png'});}}
  await s.getByRole('button',{name:locale==='es'?'Cerrar mezcla':'Close mixer'}).click();assert.equal(await s.locator('canvas').count(),0);assert.equal(await s.getAttribute('data-light-mix-state'),'idle');assert.equal(await s.getAttribute('data-light-mix-weight'),'50');
  paintTimes.sort((a,b)=>a-b);rows.push({width,locale,layout,oneBinary:true,exactFiveWeights:true,paintMedianMs:paintTimes[10],paintP95Ms:paintTimes[19],paintMaxMs:paintTimes.at(-1)});await p.close();
 }
 const nojs=await b.newPage({javaScriptEnabled:false,viewport:{width:390,height:1000}});await nojs.goto(base+'/es/projects/spatial-asset-engine#scene-linear-relight',{waitUntil:'domcontentloaded'});const n=nojs.locator('#scene-linear-relight');assert.equal(await n.locator('button:visible,input:visible,canvas').count(),0);assert.equal(await n.locator('img').count(),1);assert.match(await n.innerText(),/Vista equilibrada fija/);await nojs.close();
 const fail=await b.newPage({viewport:{width:390,height:1000},reducedMotion:'reduce'});await fail.addInitScript(()=>localStorage.setItem('observable.graphics','static'));await fail.route('**/light-mix/bases.bin',r=>r.fulfill({status:200,contentType:'application/octet-stream',body:Buffer.alloc(meta.bytes)}));await fail.goto(base+'/en/projects/spatial-asset-engine#scene-linear-relight',{waitUntil:'domcontentloaded'});
 const f=fail.locator('#scene-linear-relight');await f.locator('[data-light-mix-activate]').click();await f.getByRole('alert').waitFor();assert.equal(await f.locator('canvas').count(),0);assert.equal(await f.getAttribute('data-light-mix-state'),'error');await fail.unroute('**/light-mix/bases.bin');await f.getByRole('button',{name:'Retry'}).click();await fail.waitForFunction(()=>document.querySelector('#scene-linear-relight').dataset.lightMixPainted==='true');await fail.close();
 const missing=await b.newPage({viewport:{width:390,height:1000}});await missing.addInitScript(()=>{localStorage.setItem('observable.graphics','static');const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...rest){return type==='2d'&&this.closest('#scene-linear-relight')?null:old.call(this,type,...rest)}});await missing.goto(base+'/en/projects/spatial-asset-engine#scene-linear-relight',{waitUntil:'domcontentloaded'});const m=missing.locator('#scene-linear-relight');await m.locator('[data-light-mix-activate]').click();await m.getByRole('alert').waitFor();assert.equal(await m.locator('canvas').count(),0);await missing.close();
 const cancel=await b.newPage({viewport:{width:390,height:1000}});await cancel.addInitScript(()=>localStorage.setItem('observable.graphics','static'));await cancel.route('**/light-mix/bases.bin',async r=>{await new Promise(resolve=>setTimeout(resolve,600));try{await r.continue()}catch{/* expected cancelled route */}});await cancel.goto(base+'/en/projects/spatial-asset-engine#scene-linear-relight',{waitUntil:'domcontentloaded'});const k=cancel.locator('#scene-linear-relight');await k.locator('[data-light-mix-activate]').click();await k.getByRole('button',{name:'Cancel',exact:true}).click();await cancel.waitForTimeout(700);assert.equal(await k.getAttribute('data-light-mix-state'),'idle');assert.equal(await k.locator('canvas').count(),0);await cancel.close();
 fs.writeFileSync(out+'/results.json',JSON.stringify({rows,noJS:true,invalidDigestRecovery:true,noContextFallback:true,cancel:true},null,2));console.log(rows);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
