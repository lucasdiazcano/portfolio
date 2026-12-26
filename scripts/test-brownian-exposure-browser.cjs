/* eslint-disable @typescript-eslint/no-require-imports -- browser test */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.TRAP_TEST_URL||'http://127.0.0.1:3261',out=process.env.EXPOSURE_TEST_OUT||'/tmp/exposure-proof';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 const rows=[];
 for(const [width,locale] of [[1280,'en'],[768,'es'],[390,'es'],[320,'en']]){
  const p=await b.newPage({viewport:{width,height:1000},deviceScaleFactor:1,reducedMotion:'reduce'}),errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto(base+'/'+locale+'/projects/matter-engine#brownian-exposure',{waitUntil:'domcontentloaded',timeout:45000});
  const s=p.locator('#brownian-exposure'),can=s.locator('canvas'),buttons=s.getByRole('group').locator('button'),parent=p.locator('#brownian-trap-lab');
  await s.waitFor();await p.waitForFunction(()=>document.querySelector('#brownian-exposure canvas')?.getContext('2d').getImageData(0,0,1,1).data[3]===255);
  const snap=async i=>can.nth(i).evaluate(c=>c.toDataURL());const read=async name=>Number(await s.locator('[data-exposure-'+name+']').getAttribute('data-exposure-'+name));
  const first=await snap(0),long=await snap(1);assert.notEqual(first,long);assert.equal(await s.getAttribute('data-exposure-samples'),'30');
  assert(Math.abs(await read('expected-rms')-.2313372605365965)<1e-10);assert(Math.abs(await read('variance')-.5200355961)<1e-9);
  for(let i=0;i<4;i++){await buttons.nth(i).focus();await p.keyboard.press('Enter');assert.equal(await s.getAttribute('data-exposure-samples'),String([1,4,12,30][i]));assert.equal(await snap(0),first);assert.equal(await buttons.nth(i).getAttribute('aria-pressed'),'true');if(i===0){assert.equal(await snap(1),first);assert.equal(await read('bias'),1);}}
  assert.equal(await snap(1),long);assert.equal(await parent.getAttribute('data-brownian-time'),'0.000000');
  const es=locale==='es',toggle=s.getByRole('button',{name:es?'Mostrar posiciones muestreadas':'Show sampled positions',exact:true});
  await toggle.click();assert.notEqual(await snap(1),long);assert.equal(await snap(0),first);await s.getByRole('button',{name:es?'Ocultar posiciones':'Hide positions',exact:true}).click();assert.equal(await snap(1),long);
  await s.getByRole('button',{name:es?'Nueva trayectoria':'New trajectory',exact:true}).click();assert.notEqual(await snap(0),first);
  await s.getByRole('button',{name:es?'Semilla inicial':'Reset seed',exact:true}).click();assert.equal(await snap(0),first);assert.equal(await snap(1),long);
  const slider=parent.locator('input[type=range]').first();await slider.focus();await p.keyboard.press('End');assert.equal(await slider.inputValue(),'1');await p.waitForFunction(()=>+document.querySelector('[data-exposure-bias]').dataset.exposureBias>8);
  assert.notEqual(await snap(0),first);assert.equal(await s.getAttribute('data-exposure-samples'),'30');await slider.focus();await p.keyboard.press('Home');for(let i=0;i<3;i++)await p.keyboard.press('ArrowRight');assert.equal(await slider.inputValue(),'.08'.replace(/^\./,'0.'));await p.waitForFunction(()=>Math.abs(+document.querySelector('[data-exposure-expected-rms]').dataset.exposureExpectedRms-.2313372605365965)<1e-10);
  assert.equal(await snap(0),first);
  const layout=await s.evaluate(e=>({page:document.documentElement.scrollWidth-innerWidth,section:e.scrollWidth-e.clientWidth,targets:[...e.querySelectorAll('button')].map(x=>x.getBoundingClientRect().height)}));assert(layout.page<=1&&layout.section<=1,JSON.stringify(layout));assert(layout.targets.every(x=>x>=44));assert.deepEqual(errs,[]);
  if(width===1280||width===390)await s.screenshot({path:path.join(out,'exposure-'+width+'.png')});rows.push({width,locale,layout});await p.close();
 }
 const p=await b.newPage({javaScriptEnabled:false,viewport:{width:390,height:950}});await p.goto(base+'/es/projects/matter-engine#brownian-exposure',{waitUntil:'domcontentloaded'});const s=p.locator('#brownian-exposure');assert.equal(await s.locator('button:visible').count(),0);assert.equal(await s.locator('canvas:visible').count(),0);assert.match(await s.innerText(),/Activá JavaScript/);await p.close();await b.close();
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({rows,noJS:true},null,2));console.log(rows);
})().catch(e=>{console.error(e);process.exit(1)});
