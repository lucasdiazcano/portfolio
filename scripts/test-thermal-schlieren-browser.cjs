/* eslint-disable @typescript-eslint/no-require-imports -- actual browser evidence */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.SCHLIEREN_TEST_URL||'http://127.0.0.1:3298',out=process.env.SCHLIEREN_TEST_OUT||'/tmp/schlieren-browser';
fs.mkdirSync(out,{recursive:true});
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});const rows=[];
const route=locale=>base+'/'+locale+'/projects/matter-engine';
for(const [width,locale] of [[1280,'en'],[1280,'es'],[390,'es'],[320,'en']]){
 const p=await browser.newPage({viewport:{width,height:950},reducedMotion:'reduce'}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>localStorage.setItem('observable.graphics','static'));const es=locale==='es';
 await p.goto(route(locale),{waitUntil:'domcontentloaded'});const panel=p.locator('#thermal-schlieren-lab'),field=kind=>panel.locator(`[data-schlieren-field="${kind}"]`),canvas=kind=>field(kind).locator('canvas');
 assert.equal(await canvas('optical').getAttribute('data-schlieren-ready'),'false');
 await panel.scrollIntoViewIfNeeded();await p.waitForFunction(()=>[...document.querySelectorAll('#thermal-schlieren-lab canvas')].every(c=>c.dataset.schlierenReady==='true'));
 const delta=panel.locator('#schlieren-temperature'),slit=panel.locator('#schlieren-slit'),cut=panel.locator('#schlieren-cut'),btn=(arrow)=>panel.getByRole('button',{name:(es?'Sensibilidad ':'Sensitivity ')+arrow,exact:true});
 const value=key=>panel.locator(`[data-schlieren-${key}]`).getAttribute(`data-schlieren-${key}`).then(Number);
 const near=(a,b,t=1e-10)=>assert(Math.abs(a-b)<t,`${a} != ${b}`);
 const capture=async name=>{const box=await panel.boundingBox();await p.setViewportSize({width,height:Math.ceil(Math.max(1000,box.height+180))});await panel.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await panel.screenshot({path:`${out}/${name}-${width}-${locale}.png`});await p.setViewportSize({width,height:950})};
 const pixels=kind=>canvas(kind).evaluate(c=>Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data));
 const native=async name=>{const d=await canvas('optical').evaluate(c=>c.toDataURL('image/png'));fs.writeFileSync(`${out}/${name}-${width}-${locale}-native.png`,Buffer.from(d.split(',')[1],'base64'))};
 const check=async (alpha,plus,minus)=>{near(await value('alpha')*1e6,alpha,1e-7);near(await value('plus'),plus);near(await value('minus'),minus);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))};
 await check(36.722483252,.86722483252,.13277516748);
 for(const kind of ['thermal','optical']){
  const mismatch=await field(kind).evaluate(async e=>{const img=e.querySelector('img'),c=e.querySelector('canvas');await img.decode();const d=document.createElement('canvas');d.width=c.width;d.height=c.height;d.getContext('2d').drawImage(img,0,0);const a=d.getContext('2d').getImageData(0,0,d.width,d.height).data,b=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return a.reduce((n,v,i)=>n+(v!==b[i]),0)});assert.equal(mismatch,0);
 }
 const initial=await pixels('optical'),temp=await pixels('thermal');await capture('default');await native('default');
 if(width===1280&&locale==='es')await panel.locator('figure').first().locator('..').screenshot({path:`${out}/preview-source.png`});
 await btn('←').click();await check(-36.722483252,.13277516748,.86722483252);assert.match(await canvas('optical').getAttribute('aria-label'),/−x/);const flipped=await pixels('optical');assert.notDeepEqual(flipped,initial);assert.deepEqual(await pixels('thermal'),temp);
 for(let y=0;y<256;y++)for(let x=0;x<256;x++)assert.equal(initial[(y*256+x)*4],flipped[(y*256+255-x)*4]);
 await btn('↑').click();await check(19.095691291,.69095691291,.30904308709);await capture('vertical');
 await btn('→').click();await slit.selectOption('100');await check(36.722483252,.68361241626,.31638758374);
 await cut.selectOption('0.75');await check(36.722483252,.43361241626,.06638758374);
 await cut.selectOption('0.5');await slit.selectOption('50');await delta.fill('-10');await check(-20.306631874,.296933681258,.703066318742);await capture('cold');
 await delta.fill('0');await check(0,.5,.5);assert.match(await canvas('optical').getAttribute('aria-label'),/uniform/i);const flat=await pixels('optical');assert(flat.every((v,i)=>v===(i%4===3?255:188)));
 await delta.fill('30');await check(53.379138003,1,0);await capture('saturated');await native('saturated');
 await panel.getByRole('button',{name:es?'Sin filo':'No blade',exact:true}).click();await check(53.379138003,1,1);assert(await cut.isDisabled());assert.match(await canvas('optical').getAttribute('aria-label'),es?/100%/:/full transmission/);assert((await pixels('optical')).every(v=>v===255));await capture('open');
 await btn('→').click();assert(!await cut.isDisabled());await delta.focus();await p.keyboard.press('Home');await check(-20.306631874,.296933681258,.703066318742);await p.keyboard.press('ArrowRight');assert.equal(await panel.getAttribute('data-schlieren-delta'),'-9');
 const layout=await panel.evaluate(e=>({page:document.documentElement.scrollWidth-innerWidth,overflow:e.scrollWidth-e.clientWidth,paint:[...e.querySelectorAll('canvas')].map(c=>Number(c.dataset.paintMs)),controls:[...e.querySelectorAll('button,input,select')].map(x=>[x.getBoundingClientRect().width,x.getBoundingClientRect().height])}));assert(layout.page<=1&&layout.overflow<=1&&layout.controls.every(b=>b[0]>=44&&b[1]>=44),JSON.stringify(layout));assert.equal(errors.length,0,errors.join(';'));rows.push({width,locale,layout});await p.close();
}
const nojs=await browser.newPage({viewport:{width:320,height:900},javaScriptEnabled:false});await nojs.goto(route('es')+'#thermal-schlieren-lab',{waitUntil:'domcontentloaded'});const fallback=nojs.locator('#thermal-schlieren-lab');await fallback.scrollIntoViewIfNeeded();assert.equal(await fallback.locator('[data-schlieren-controls]').isVisible(),false);assert.equal(await fallback.locator('canvas:visible').count(),0);for(const img of await fallback.locator('img').all()){await img.evaluate(e=>e.decode());assert.equal(await img.evaluate(e=>e.naturalWidth),256)}await nojs.close();
// A failed canvas context preserves static evidence and exposes the limitation honestly.
const blocked=await browser.newPage({viewport:{width:390,height:950},reducedMotion:'reduce'});await blocked.addInitScript(()=>{localStorage.setItem('observable.graphics','static');const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(name,...args){if(name==='2d'&&this.closest('#thermal-schlieren-lab'))return null;return orig.call(this,name,...args)}});
await blocked.goto(route('en')+'#thermal-schlieren-lab',{waitUntil:'domcontentloaded'});const error=blocked.locator('#thermal-schlieren-lab');await error.scrollIntoViewIfNeeded();await error.getByRole('status').first().waitFor();assert.equal(await error.locator('canvas[data-schlieren-ready=true]').count(),0);assert.equal(await error.locator('img:visible').count(),2);await error.locator('#schlieren-temperature').fill('0');assert.equal(Number(await error.locator('[data-schlieren-plus]').getAttribute('data-schlieren-plus')),.5);await blocked.close();
await browser.close();fs.writeFileSync(`${out}/results.json`,JSON.stringify(rows,null,2));console.log(rows);
})().catch(e=>{console.error(e);process.exit(1)});
