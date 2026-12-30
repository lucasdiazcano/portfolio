/* eslint-disable @typescript-eslint/no-require-imports -- standalone browser witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.AIRY_TEST_URL||'http://127.0.0.1:3223',out=process.env.AIRY_TEST_OUT||'/tmp/two-point-proof';
fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});const rows=[];
for(const [width,locale] of [[1280,'en'],[1280,'es'],[390,'es'],[320,'en']]){
 const p=await b.newPage({viewport:{width,height:1000},reducedMotion:'reduce'}),err=[];p.on('pageerror',e=>err.push(e.message));
 await p.goto(`${base}/${locale}/projects/spatial-asset-engine#lens-bench`,{waitUntil:'domcontentloaded'});
 const bench=p.locator('#lens-bench'),panel=bench.locator('#two-point-diffraction'),aperture=bench.getByRole('slider',{name:locale==='es'?'Diámetro de apertura':'Aperture diameter'});
 await panel.waitFor();await p.waitForFunction(()=>document.querySelector('#two-point-diffraction')?.dataset.ready==='true');
 const sep=panel.getByRole('slider'),rayleigh=panel.getByRole('button',{name:'Rayleigh'}),value=()=>panel.getAttribute('data-separation').then(Number);
 await aperture.fill('30');await rayleigh.click();assert(Math.abs(await value()-1.0809943887250626)<1e-10);
 await p.waitForTimeout(100);await panel.screenshot({path:`${out}/rayleigh-${width}-${locale}.png`});
 const pixels=()=>panel.locator('canvas').evaluate(c=>Array.from(c.getContext('2d').getImageData(160,160,1,1).data));
 const midRay=await pixels();assert(midRay[2]>120&&midRay[2]<200);
 await panel.getByRole('button',{name:locale==='es'?'Coincidentes':'Coincident'}).click();assert.equal(await value(),0);
 await p.waitForTimeout(100);const coincident=await pixels();assert.equal(coincident[2],255);
 await panel.getByRole('button',{name:'Sparrow'}).click();assert(Math.abs(await value()/.83946444916-1)<1e-9);
 await rayleigh.click();await aperture.fill('6');assert(Math.abs(await value()-5.404971943625312)<1e-10);
 await panel.getByRole('button',{name:locale==='es'?'Coincidentes':'Coincident'}).click();
 await panel.getByRole('button',{name:locale==='es'?'Igual iluminación de pupila':'Same pupil illumination'}).click();await p.waitForTimeout(100);const fixed=await pixels();assert.equal(fixed[2],5);await panel.screenshot({path:`${out}/fixed-exposure-${width}-${locale}.png`});
 await panel.getByRole('button',{name:locale==='es'?'Forma normalizada':'Normalize shape'}).click();await p.waitForTimeout(100);assert.equal((await pixels())[2],255);
 await sep.fill('1.08');assert(Math.abs(await value()-1.08)<1e-10);await aperture.fill('30');assert(Math.abs(await value()-1.08)<1e-10);
 await sep.focus();await p.keyboard.press('ArrowRight');assert(await value()>1.08);
 await sep.fill('0.4');await p.waitForTimeout(100);await panel.screenshot({path:`${out}/unresolved-${width}-${locale}.png`});
 await panel.getByRole('button',{name:locale==='es'?'Doble radio':'Double radius'}).click();await p.waitForTimeout(100);await panel.screenshot({path:`${out}/double-${width}-${locale}.png`});
 const layout=await panel.evaluate(e=>({overflow:e.scrollWidth-e.clientWidth,page:document.documentElement.scrollWidth-innerWidth,buttons:[...e.querySelectorAll('button')].map(x=>x.getBoundingClientRect().height)}));assert(layout.overflow<=1&&layout.page<=1&&layout.buttons.every(x=>x>=44),JSON.stringify(layout));assert.equal(err.length,0,err.join(';'));rows.push({width,locale,layout,midRay,coincident,fixed});await p.close();
}
const p=await b.newPage({viewport:{width:320,height:1000},javaScriptEnabled:false});await p.goto(`${base}/es/projects/spatial-asset-engine#lens-bench`,{waitUntil:'domcontentloaded'});const panel=p.locator('#two-point-diffraction');assert.equal(await panel.locator('svg').count(),1);assert.equal(await panel.locator('input').isVisible(),false);await p.close();
await b.close();fs.writeFileSync(`${out}/results.json`,JSON.stringify(rows,null,2));console.log(rows);
})().catch(e=>{console.error(e);process.exit(1)});
