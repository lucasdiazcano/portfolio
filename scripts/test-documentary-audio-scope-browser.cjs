/* eslint-disable @typescript-eslint/no-require-imports -- optional browser witness */
const {chromium}=require('playwright-core');
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const base=process.env.AUDIO_SCOPE_TEST_URL||'http://127.0.0.1:3204',out=process.env.AUDIO_SCOPE_TEST_OUT||'/tmp/audio-scope-proof';
fs.mkdirSync(out,{recursive:true});
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'],headless:true});
const rows=[];
for(const [width,locale] of [[1280,'en'],[390,'es'],[320,'en']]){
const p=await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce',isMobile:width<500,hasTouch:width<500,deviceScaleFactor:1});
const errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().includes('/demos/audio-scope/'))requests.push(r.url().split('/').at(-1));});
await p.goto(base+'/'+locale+'/projects/documentary-engine',{waitUntil:'domcontentloaded',timeout:45000});
const lab=p.locator('[data-documentary-lab]'),s=lab.locator('[data-audio-scope-open]'),es=locale==='es';
await s.scrollIntoViewIfNeeded();assert.deepEqual(requests,[]);
await s.getByRole('button',{name:es?'Abrir inspector sonoro':'Open audio inspector'}).click();
const image=s.locator('img');assert.deepEqual(await image.evaluate(async im=>{await im.decode();return [im.naturalWidth,im.naturalHeight]}),[550,128]);
const rng=s.getByRole('slider');await rng.focus();await p.keyboard.press('End');
const cursor=await s.locator('[data-source-cursor]').getAttribute('data-source-cursor');assert.equal(Number(cursor),10.99);
const select=s.locator('select');const opts=await select.locator('option').evaluateAll(os=>os.map(o=>o.value).filter(Boolean));assert(opts.length>0);await select.selectOption(opts.at(-1));assert.equal(await s.locator('[data-caption-start]').getAttribute('data-caption-start'),opts.at(-1));
await s.screenshot({path:path.join(out,'scope-'+width+'.png')});
const layout=await s.evaluate(el=>({page:document.documentElement.scrollWidth-innerWidth,component:el.scrollWidth-el.clientWidth,targets:[...el.querySelectorAll('button,input,select')].map(x=>x.getBoundingClientRect().height)}));
assert(layout.page<=1&&layout.component<=1,JSON.stringify(layout));
assert(layout.targets.every(x=>x>=44),JSON.stringify(layout));
// Actual native video launch from a selected caption. Software-browser codec support varies.
let playback={supported:false,observed:null};
const start=Number(opts.at(-1));const can=await p.evaluate(()=>document.createElement('video').canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"'));
if(can){
 await s.getByRole('button',{name:es?'▶ Reproducir desde el cursor':'▶ Play from cursor'}).click();
 const video=lab.locator('video');await video.waitFor();
 await video.evaluate((v,start)=>new Promise((resolve,reject)=>{const cleanup=()=>{clearTimeout(t);v.removeEventListener('timeupdate',check);v.removeEventListener('seeked',check)};const check=()=>{if(v.readyState>=2&&Math.abs(v.currentTime-start)<.5){cleanup();resolve();}};const t=setTimeout(()=>{cleanup();reject(Error('media seek timeout'))},12000);v.addEventListener('timeupdate',check);v.addEventListener('seeked',check);check();}),start);
 playback={supported:true,observed:await video.evaluate(v=>v.currentTime)};assert(Math.abs(playback.observed-start)<1.0,JSON.stringify(playback));
 await lab.getByRole('button',{name:es?'■ Detener':'■ Stop',exact:true}).click();
}
await lab.locator('button[aria-pressed=false]').first().click();
await s.locator('[data-audio-scope]:not([data-audio-scope=mist])').waitFor();await image.evaluate(im=>im.decode());
assert(requests.some(r=>r!=='mist.png'));
assert.equal(errors.length,0,errors.join(';'));
rows.push({width,locale,cursor,requests,layout,errors,playback});await p.close();
}
await browser.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2));console.log(rows);
})().catch(e=>{console.error(e);process.exit(1)});
