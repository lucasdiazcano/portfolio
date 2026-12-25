/* eslint-disable @typescript-eslint/no-require-imports -- optional browser witness */
const {chromium}=require('playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const base=process.env.CAUSTIC_TEST_URL||'http://127.0.0.1:3208',out=process.env.CAUSTIC_TEST_OUT||'/tmp/caustic-proof';
fs.mkdirSync(out,{recursive:true});
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'],headless:true});
const rows=[];
for(const [width,locale] of [[1280,'en'],[390,'es'],[320,'en']]){
 const p=await b.newPage({viewport:{width,height:1000},reducedMotion:'reduce',isMobile:width<500,hasTouch:width<500,deviceScaleFactor:1});
 const errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().includes('/observable/caustics/')&&r.url().endsWith('.png'))requests.push(r.url().split('/').at(-1));});
 const es=locale==='es';
 await p.goto(base+'/'+locale+'/projects/matter-engine',{waitUntil:'domcontentloaded',timeout:45000});
 const s=p.locator('#caustic-lab');await s.scrollIntoViewIfNeeded();
 const wait=async file=>{await s.locator('[data-caustic-image="'+file+'"]').waitFor({timeout:15000});return s.locator('img').evaluate(async im=>{await im.decode();return [im.naturalWidth,im.naturalHeight]})};
 assert.deepEqual(await wait('ripple-12cm.png'),[256,256]);assert(requests.every(x=>x==='ripple-12cm.png'));
 const slider=s.getByRole('slider');
 await p.route('**/observable/caustics/ripple-24cm.png',r=>r.abort());
 await slider.focus();await p.keyboard.press('End');await s.getByRole('alert').waitFor();
 assert.equal(await s.locator('[data-caustic-image]').getAttribute('data-caustic-image'),'ripple-12cm.png');
 await p.unroute('**/observable/caustics/ripple-24cm.png');
 await s.getByRole('button',{name:es?'Reintentar':'Retry',exact:true}).click();await wait('ripple-24cm.png');
 await s.screenshot({path:path.join(out,'deep-'+width+'.png')});
 await s.getByRole('button',{name:es?'Plana':'Flat',exact:true}).click();await wait('flat-24cm.png');
 await s.screenshot({path:path.join(out,'flat-'+width+'.png')});
 await slider.focus();await p.keyboard.press('Home');await wait('flat-04cm.png');
 await s.getByRole('button',{name:es?'Ondulada':'Rippled',exact:true}).click();await wait('ripple-04cm.png');
 // Rapid input updates must not let stale responses overwrite the final desired state.
 await slider.focus();await p.keyboard.press('End');await p.keyboard.press('Home');await wait('ripple-04cm.png');
 const layout=await s.evaluate(el=>({page:document.documentElement.scrollWidth-innerWidth,section:el.scrollWidth-el.clientWidth,heights:[...el.querySelectorAll('button,input')].map(x=>x.getBoundingClientRect().height),canvases:el.querySelectorAll('canvas').length}));
 assert(layout.page<=1&&layout.section<=1,JSON.stringify(layout));assert(layout.heights.every(x=>x>=44));assert.equal(layout.canvases,0);assert.equal(errors.length,0,errors.join(';'));
 rows.push({width,locale,layout,requests,errors});await p.close();
}
const staticPage=await b.newPage({javaScriptEnabled:false,viewport:{width:390,height:850}});
await staticPage.goto(base+'/es/projects/matter-engine',{waitUntil:'domcontentloaded'});const s=staticPage.locator('#caustic-lab');await s.waitFor({state:'attached'});assert.equal(await s.locator('[data-caustic-image]').getAttribute('data-caustic-image'),'ripple-12cm.png');assert(await s.locator('noscript').count());await staticPage.close();
await b.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2));console.log(rows);
})().catch(e=>{console.error(e);process.exit(1)});
