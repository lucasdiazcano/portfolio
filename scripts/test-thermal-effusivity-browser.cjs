/* eslint-disable @typescript-eslint/no-require-imports -- browser test */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.EFF_TEST_URL||'http://127.0.0.1:3267',out=process.env.EFF_TEST_OUT||'/tmp/eff-proof';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 const rows=[];
 for(const [width,locale] of [[1280,'en'],[768,'es'],[390,'es'],[320,'en']]){
  const p=await b.newPage({viewport:{width,height:1000},deviceScaleFactor:1,reducedMotion:'reduce'}),errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(base+'/'+locale+'/projects/matter-engine#thermal-effusivity-lab',{waitUntil:'domcontentloaded',timeout:45000});const s=p.locator('#thermal-effusivity-lab');await s.waitFor();
  const slider=s.locator('input[type=range]'),wood=s.locator('[data-effusivity-material=wood]'),copper=s.locator('[data-effusivity-material=copper]');
  const get=async (e,k)=>Number(await e.getAttribute('data-'+k)),start=await get(wood,'energy-j-m2'),temp=await get(wood,'contact-c'),fill=await wood.locator('stop').nth(15).getAttribute('stop-color'),line=await wood.locator('polyline').getAttribute('points');
  assert.equal(await slider.inputValue(),'1');assert.ok(Math.abs(temp-29.133896)<1e-6);assert.ok(Math.abs((await get(copper,'contact-c'))-22.305442)<1e-6);
  if(width===1280||width===390)await s.screenshot({path:path.join(out,'eff-'+width+'.png')});
  await slider.focus();await p.keyboard.press('End');await p.waitForFunction(()=>document.querySelector('#thermal-effusivity-lab input').value==='2');
  assert.ok(Math.abs((await get(wood,'energy-j-m2'))/start-Math.SQRT2)<1e-10);assert.equal(await get(wood,'contact-c'),temp);
  const ratio=(await get(copper,'energy-j-m2'))/(await get(wood,'energy-j-m2'));assert.ok(Math.abs(ratio-3.3824)<1e-4);
  assert.notEqual(await wood.locator('polyline').getAttribute('points'),line);
  await p.keyboard.press('Home');assert.equal(await slider.inputValue(),'0.1');assert.ok(Math.abs((await get(wood,'energy-j-m2'))/start-Math.sqrt(.1))<1e-10);
  const layout=await s.evaluate(e=>({page:document.documentElement.scrollWidth-innerWidth,section:e.scrollWidth-e.clientWidth,slider:e.querySelector('input').getBoundingClientRect().height}));assert(layout.page<=1&&layout.section<=1&&layout.slider>=44,JSON.stringify(layout));assert.deepEqual(errs,[]);
  rows.push({width,locale,layout,ratio,fill});await p.close();
 }
 const p=await b.newPage({javaScriptEnabled:false,viewport:{width:390,height:950}});await p.goto(base+'/es/projects/matter-engine#thermal-effusivity-lab',{waitUntil:'domcontentloaded'});const s=p.locator('#thermal-effusivity-lab');assert.equal(await s.locator('input:visible').count(),0);assert.equal(await s.locator('svg:visible').count(),2);assert.match(await s.innerText(),/Comparación estática/);await p.close();await b.close();
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({rows,noJS:true},null,2));console.log(rows);
})().catch(e=>{console.error(e);process.exit(1)});
