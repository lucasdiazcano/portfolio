/* eslint-disable @typescript-eslint/no-require-imports -- standalone browser witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.POISSON_TEST_URL||'http://127.0.0.1:3223',out=process.env.POISSON_TEST_OUT||'/tmp/poisson-proof';
fs.mkdirSync(out,{recursive:true});const data=JSON.parse(fs.readFileSync('src/features/observable/poissonData.json','utf8'));
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});const rows=[];
for(const [width,locale] of [[1280,'en'],[768,'es'],[390,'es'],[320,'en']]){
 const p=await b.newPage({viewport:{width,height:1000},reducedMotion:'reduce'}),errs=[];
 p.on('pageerror',e=>errs.push(e.message));
 await p.goto(`${base}/${locale}/projects/matter-engine#poisson-spot-lab`,{waitUntil:'domcontentloaded'});
 const sec=p.locator('#poisson-spot-lab'),buttons=sec.getByRole('button');await sec.waitFor();assert.equal(await buttons.count(),3);
 await buttons.first().focus();await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.textContent.includes('120')),true);await p.keyboard.press('Space');assert.equal(await buttons.nth(1).getAttribute('aria-pressed'),'true');
 for(let i=0;i<3;i++){
  const c=data.cases[i];await buttons.nth(i).click();assert.equal(await sec.getAttribute('data-poisson-distance'),String(c.distanceMm));assert(Math.abs(Number(await sec.locator('[data-poisson-width]').getAttribute('data-poisson-width'))-c.halfMaxWidthUm)<1e-8);assert(Math.abs(Number(await sec.locator('[data-poisson-center]').getAttribute('data-poisson-center'))-1)<1e-10);
  const images=sec.locator('img');assert.equal(await images.count(),2);for(let j=0;j<2;j++){const img=images.nth(j);await img.scrollIntoViewIfNeeded();await img.evaluate(el=>el.decode());assert.equal(await img.evaluate(el=>el.naturalWidth),601);assert.equal(await img.evaluate(el=>el.naturalHeight),601);assert((await img.getAttribute('src')).endsWith(j?c.macroImage:c.image));}
 }
 const check=sec.getByRole('checkbox');await check.check();assert.equal(await sec.locator('img').count(),1);assert.equal(await sec.getByRole('img',{name:/predicci[oó]n de [óo]ptica geom[eé]trica|geometric optics prediction/i}).count(),1);await check.uncheck();assert.equal(await sec.locator('img').count(),2);
 const layout=await sec.evaluate(e=>({component:e.scrollWidth-e.clientWidth,page:document.documentElement.scrollWidth-innerWidth,targets:[...e.querySelectorAll('button')].map(x=>x.getBoundingClientRect().height),canvas:e.querySelectorAll('canvas').length}));
 assert(layout.component<=1&&layout.page<=1&&layout.targets.every(x=>x>=44)&&layout.canvas===0,JSON.stringify(layout));assert.equal(errs.length,0,errs.join(';'));await buttons.first().click();await sec.locator('img').first().evaluate(el=>el.decode());await sec.screenshot({path:`${out}/${width}-${locale}.png`});rows.push({width,locale,layout,errs});await p.close();
}
const p=await b.newPage({viewport:{width:390,height:950},javaScriptEnabled:false});await p.goto(`${base}/es/projects/matter-engine#poisson-spot-lab`,{waitUntil:'domcontentloaded'});const sec=p.locator('#poisson-spot-lab');assert.equal(await sec.locator('button:visible').count(),0);assert.equal(await sec.locator('img').count(),2);assert.equal(await sec.locator('noscript a').count(),2);await p.close();
const f=await b.newPage({viewport:{width:390,height:950},reducedMotion:'reduce'});await f.route('**/poisson-spot/poisson-50-full.webp',r=>r.abort());await f.goto(`${base}/en/projects/matter-engine#poisson-spot-lab`,{waitUntil:'domcontentloaded'});const s=f.locator('#poisson-spot-lab');await s.scrollIntoViewIfNeeded();await s.getByRole('status').waitFor();assert(await s.locator('[data-poisson-center]').count()===1);await s.getByRole('button').nth(1).click();assert.equal(await s.locator('img').count(),2);await f.close();
await b.close();fs.writeFileSync(`${out}/results.json`,JSON.stringify(rows,null,2));console.log(rows);
})().catch(e=>{console.error(e);process.exit(1)});
