/* eslint-disable @typescript-eslint/no-require-imports -- standalone browser witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.AIRY_TEST_URL||'http://127.0.0.1:3223',out=process.env.AIRY_TEST_OUT||'/tmp/airy-proof';fs.mkdirSync(out,{recursive:true});
const data=JSON.parse(fs.readFileSync('src/features/observable/apertureDiffractionData.json','utf8'));
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});const rows=[];
for(const [width,locale] of [[1280,'en'],[768,'es'],[390,'es'],[320,'en']]){
 const p=await b.newPage({viewport:{width,height:1000},reducedMotion:'reduce'}),err=[];p.on('pageerror',e=>err.push(e.message));
 await p.goto(`${base}/${locale}/projects/spatial-asset-engine#lens-bench`,{waitUntil:'domcontentloaded'});const bench=p.locator('#lens-bench'),panel=bench.locator('#aperture-diffraction');await panel.waitFor();const aperture=bench.getByRole('slider',{name:locale==='es'?'Diámetro de apertura':'Aperture diameter'});const sensor=bench.getByRole('slider',{name:locale==='es'?'Distancia del sensor':'Sensor distance'});
 await aperture.focus();await p.keyboard.press('Home');assert.equal(await panel.getAttribute('data-aperture-diffraction'),'3');await p.keyboard.press('ArrowRight');assert.equal(await panel.getAttribute('data-aperture-diffraction'),'3.5');
 const cases=width===1280?data.cases:[data.cases[0],data.cases[6],data.cases[18],data.cases[24]];
 for(const c of cases){
  await aperture.fill(String(c.apertureRadiusMm*2));assert.equal(Number(await panel.getAttribute('data-aperture-diffraction')),c.apertureRadiusMm);
  assert(Math.abs(Number(await panel.locator('[data-airy-radius]').getAttribute('data-airy-radius'))-c.firstZeroUm)<1e-10);
  const img=panel.locator('img');assert.equal(await img.count(),1);assert((await img.getAttribute('src')).endsWith(c.image));
  if([3,6,12,15].includes(c.apertureRadiusMm)){await img.scrollIntoViewIfNeeded();await img.evaluate(x=>x.decode());assert.equal(await img.evaluate(x=>x.naturalWidth),601);}
 }
 await aperture.fill('6');const airy=await panel.locator('[data-airy-radius]').getAttribute('data-airy-radius'),geom=await panel.locator('[data-geometric-rms]').getAttribute('data-geometric-rms');assert(Math.abs(Number(geom)-3.21031)<1e-4);
 await sensor.fill('53');assert.equal(await panel.locator('[data-airy-radius]').getAttribute('data-airy-radius'),airy);assert(Math.abs(Number(await panel.locator('[data-geometric-rms]').getAttribute('data-geometric-rms'))-Number(geom))<1e-8);
 await bench.getByRole('button',{name:locale==='es'?'Tres longitudes de onda':'Three wavelengths'}).click();assert.equal(await panel.locator('[data-airy-radius]').getAttribute('data-airy-radius'),airy);assert(Math.abs(Number(await panel.locator('[data-geometric-rms]').getAttribute('data-geometric-rms'))-Number(geom))<1e-8);
 const lay=await panel.evaluate(e=>({component:e.scrollWidth-e.clientWidth,page:document.documentElement.scrollWidth-innerWidth,canvas:e.querySelectorAll('canvas').length}));assert(lay.component<=1&&lay.page<=1&&lay.canvas===0,JSON.stringify(lay));assert.equal(err.length,0,err.join(';'));
 await panel.locator('img').evaluate(x=>x.decode());await panel.screenshot({path:`${out}/${width}-${locale}.png`});rows.push({width,locale,lay,err,apertures:cases.length});await p.close();
}
const p=await b.newPage({viewport:{width:390,height:1000},javaScriptEnabled:false});await p.goto(`${base}/es/projects/spatial-asset-engine#lens-bench`,{waitUntil:'domcontentloaded'});const panel=p.locator('#aperture-diffraction');assert.equal(await panel.locator('img').count(),1);assert.equal(await panel.locator('noscript a').count(),3);await p.close();
const f=await b.newPage({viewport:{width:390,height:1000},reducedMotion:'reduce'});await f.route('**/aperture-diffraction/airy-12-shape.webp',r=>r.abort());await f.goto(`${base}/en/projects/spatial-asset-engine#lens-bench`,{waitUntil:'domcontentloaded'});const q=f.locator('#aperture-diffraction');await q.scrollIntoViewIfNeeded();await q.getByRole('status').waitFor();assert.equal(await q.locator('[data-airy-radius]').count(),1);await f.locator('#lens-bench').getByRole('slider',{name:'Aperture diameter'}).fill('6');assert.equal(await q.locator('img').count(),1);await f.close();
await b.close();fs.writeFileSync(`${out}/results.json`,JSON.stringify(rows,null,2));console.log(rows);
})().catch(e=>{console.error(e);process.exit(1)});
