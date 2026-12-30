/* eslint-disable @typescript-eslint/no-require-imports -- native Chromium proof */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.FILM_LEVEL_TEST_URL||'http://127.0.0.1:3362',out=process.env.FILM_LEVEL_TEST_OUT||'/tmp/film-leveling-final';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});const rows=[];
 try{
 for(const [width,locale] of [[1280,'es'],[1280,'en'],[390,'es'],[320,'en']]){
  const es=locale==='es',page=await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce',deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(()=>localStorage.setItem('observable.graphics','static'));
  await page.goto(base+'/'+locale+'/projects/matter-engine#film-leveling-lab',{waitUntil:'domcontentloaded',timeout:45000});const s=page.locator('#film-leveling-lab'),canvas=s.locator('canvas');
  await s.scrollIntoViewIfNeeded();await page.waitForFunction(()=>document.querySelector('#film-leveling-lab').dataset.filmLevelReady==='true');
  async function compare(t){
   return canvas.evaluate(async(c,t)=>{const ref=new Image();ref.src='/observable/film-leveling/level-'+t+'.png';await ref.decode();const x=document.createElement('canvas');x.width=c.width;x.height=c.height;const ctx=x.getContext('2d');ctx.drawImage(ref,0,0);const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data,b=ctx.getImageData(0,0,c.width,c.height).data;let max=0,n=0;for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);max=Math.max(max,d);n+=d>0;}return {max,mismatch:n,size:a.length};},t);
  }
  const initial=await compare(0);assert(initial.max<=1,JSON.stringify(initial));
  const slider=s.getByRole('slider',{name:es?'Tiempo físico':'Physical time'});
  const set=async t=>{await slider.fill(String(t));await page.waitForFunction(t=>Math.abs(Number(document.querySelector('#film-leveling-lab canvas').dataset.levelTime)-t)<1e-6,t);};
  await set(.06);assert.match(await s.innerText(),es?/16,25 nm/:/16.25 nm/);
  const rect=await s.boundingBox();await page.setViewportSize({width,height:Math.ceil(Math.max(1000,rect.height+200))});await s.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await s.screenshot({path:path.join(out,'initial-fine-'+width+'-'+locale+'.png')});
  await s.getByRole('button',{name:es?'Flujo':'Flow',exact:true}).click();assert(await s.locator('svg path[marker-end]').count()>0);
  await s.getByRole('button',{name:es?'Espesor':'Thickness',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#film-leveling-lab').dataset.filmLevelMode==='height');
  await page.waitForTimeout(80);const gray=await canvas.evaluate(c=>{const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=0;i<a.length;i+=4)if(a[i]!==a[i+1]||a[i+1]!==a[i+2])return false;return true;});assert(gray);
  await s.screenshot({path:path.join(out,'height-flow-'+width+'-'+locale+'.png')});
  await s.getByRole('button',{name:es?'Interferencia':'Interference',exact:true}).click();await s.getByRole('button',{name:es?'Flujo':'Flow',exact:true}).click();await set(16);const late=await compare(16);assert(late.max<=1,JSON.stringify(late));assert.match(await s.innerText(),es?/1,06 nm/:/1.06 nm/);
  await s.screenshot({path:path.join(out,'late-'+width+'-'+locale+'.png')});
  await set(0);
  const play=s.getByRole('button',{name:es?'Reproducir':'Play',exact:true});await s.getByRole('button',{name:es?'0,25×':'0.25×',exact:true}).click();await play.click();
  await page.waitForFunction(()=>Number(document.querySelector('#film-leveling-lab').dataset.filmLevelTime)>.06);
  const observed=Number(await s.getAttribute('data-film-level-time'));assert(observed<.5);
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await page.waitForFunction(()=>document.querySelector('#film-leveling-lab').dataset.filmLevelPlaying==='false');
  await s.scrollIntoViewIfNeeded();await set(15.8);await s.getByRole('button',{name:'4×',exact:true}).click();await play.click();
  await page.waitForFunction(()=>document.querySelector('#film-leveling-lab').dataset.filmLevelPlaying==='false'&&Number(document.querySelector('#film-leveling-lab').dataset.filmLevelTime)===16);
  // Probe changes physical coordinate; no decorative particle simulation.
  await set(.2);const box=await canvas.boundingBox();await canvas.click({position:{x:Math.floor(box.width*.7),y:Math.floor(box.height*.3)}});
  const layout=await s.evaluate(el=>({page:document.documentElement.scrollWidth-innerWidth,section:el.scrollWidth-el.clientWidth,targets:[...el.querySelectorAll('button,input')].map(x=>x.getBoundingClientRect().height),renderMs:Number(el.querySelector('canvas').dataset.renderMs)}));assert(layout.page<=1&&layout.section<=1&&layout.targets.every(x=>x>=44),JSON.stringify(layout));
  assert.equal(errors.length,0,errors.join(';'));rows.push({width,locale,initial,late,observed,layout,errors});await page.close();
 }
 const nojs=await browser.newPage({javaScriptEnabled:false,viewport:{width:320,height:900}});await nojs.goto(base+'/es/projects/matter-engine#film-leveling-lab',{waitUntil:'domcontentloaded'});const n=nojs.locator('#film-leveling-lab');assert.equal(await n.locator('button:visible').count(),0);assert.equal(await n.locator('img').count(),1);assert.equal(await n.locator('canvas').isVisible(),false);await nojs.close();
 const fail=await browser.newPage({viewport:{width:390,height:1000},reducedMotion:'reduce'});await fail.addInitScript(()=>{const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(...args){return this.closest('#film-leveling-lab')?null:old.apply(this,args);};});await fail.goto(base+'/es/projects/matter-engine#film-leveling-lab',{waitUntil:'domcontentloaded'});await fail.locator('#film-leveling-lab').getByRole('status').waitFor();assert.equal(await fail.locator('#film-leveling-lab img').isVisible(),true);assert(await fail.locator('#film-leveling-lab').getByRole('button',{name:'Reproducir',exact:true}).isDisabled());await fail.close();
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({rows,noJS:true,failedCanvas:true},null,2));console.log(rows);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
