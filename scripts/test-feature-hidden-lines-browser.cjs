/* eslint-disable @typescript-eslint/no-require-imports -- actual local production browser witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.FEATURE_TEST_URL||'http://127.0.0.1:3344',out=process.env.FEATURE_HIDDEN_TEST_OUT||'/tmp/feature-hidden-final';
const metrics=JSON.parse(fs.readFileSync('public/observable/feature-edges/exact-metrics.json'));
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'],headless:true});
 const results=[];
 try{
 for(const [width,locale] of [[1280,'es'],[1280,'en'],[390,'es'],[320,'en']]){
  const p=await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});
  await p.addInitScript(()=>localStorage.setItem('observable.graphics','static'));
  const requests=[],errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().includes('/observable/feature-edges/'))requests.push(r.url().split('/').at(-1));});
  await p.goto(base+'/'+locale+'/projects/spatial-asset-engine#feature-edge-lab',{waitUntil:'domcontentloaded'});
  const lab=p.locator('#feature-edge-lab');
  await lab.scrollIntoViewIfNeeded();await p.waitForFunction(()=>[...document.querySelectorAll('#feature-edge-lab img')].every(i=>i.complete&&i.naturalWidth===720));
  assert.equal(await lab.getAttribute('data-feature-visibility'),'sampled');assert.deepEqual(new Set(requests),new Set(['all.webp','30.webp']));
  async function select(method,mode){
   await lab.locator('[data-feature-choice="'+mode+'"]').click();
   if(mode!=='clay')await lab.locator('[data-feature-visibility-choice="'+method+'"]').click();
   const file=mode==='clay'||method==='sampled'?mode+'.webp':'exact-'+mode+'-'+method+'.webp';
   await p.waitForFunction(({method,mode,file})=>{const l=document.querySelector('#feature-edge-lab'),im=l.querySelectorAll('img')[1];return l.dataset.featureVisibility===method&&l.dataset.featureMode===mode&&im.src.endsWith('/'+file)&&im.complete&&im.naturalWidth===720;},{method,mode,file});
   if(method!=='sampled'&&mode!=='clay'){
    const v=metrics.modes[mode],read=lab.locator('[data-exact-visible-count]');
    assert.equal(Number(await read.getAttribute('data-exact-visible-count')),v.visible);
    assert(Math.abs(Number(await read.getAttribute('data-exact-visible-length'))-v.visibleLengthM)<1e-12);
    assert(Math.abs(Number(await read.getAttribute('data-exact-total-length'))-v.totalLengthM)<1e-12);
   }else assert.equal(await lab.locator('[data-exact-visible-count]').count(),0);
  }
  for(const mode of ['15','30','60','90','boundary'])for(const method of ['visible','hidden'])await select(method,mode);
  await select('hidden','clay');assert.equal(await lab.locator('[data-feature-visibility-choice]:disabled').count(),3);
  await select('hidden','30');
  await lab.screenshot({path:path.join(out,'hidden-'+width+'-'+locale+'.png')});
  await lab.locator('img').last().screenshot({path:path.join(out,'hidden-30-'+width+'-'+locale+'.png')});
  await select('visible','30');await lab.locator('img').last().screenshot({path:path.join(out,'visible-30-'+width+'-'+locale+'.png')});
  await select('sampled','30');
  const layout=await lab.evaluate(e=>({page:document.documentElement.scrollWidth-innerWidth,overflow:e.scrollWidth-e.clientWidth,canvas:e.querySelectorAll('canvas').length,targets:[...e.querySelectorAll('button')].map(x=>x.getBoundingClientRect().height)}));
  assert(layout.page<=1&&layout.overflow<=1&&layout.canvas===0&&layout.targets.every(v=>v>=44),JSON.stringify(layout));assert.equal(errors.length,0,errors.join(';'));
  // Existing sampled view is retained when analytic asset fails.
  await p.route('**/exact-30-hidden.webp',r=>r.abort());
  // Fresh browser reload prevents old cached success from bypassing the failure path.
  await p.reload({waitUntil:'domcontentloaded'});await lab.locator('[data-feature-visibility-choice="hidden"]').click();
  await lab.getByRole('alert').waitFor();assert.equal(await lab.getAttribute('data-feature-visibility'),'sampled');
  await p.unroute('**/exact-30-hidden.webp');await lab.getByRole('button',{name:locale==='es'?'Reintentar':'Retry'}).click();
  await p.waitForFunction(()=>document.querySelector('#feature-edge-lab').dataset.featureVisibility==='hidden');
  results.push({width,locale,layout,requests:[...new Set(requests)],errors});
  await p.close();
 }
 const nojs=await browser.newPage({viewport:{width:320,height:1000},javaScriptEnabled:false});await nojs.goto(base+'/es/projects/spatial-asset-engine#feature-edge-lab',{waitUntil:'domcontentloaded'});const n=nojs.locator('#feature-edge-lab');assert.equal(await n.locator('button:visible').count(),0);assert.equal(await n.locator('img').count(),2);assert.equal(await n.locator('img').last().getAttribute('src'),'/observable/feature-edges/30.webp');await nojs.close();
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({results,noJS:true},null,2));console.log(results);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
