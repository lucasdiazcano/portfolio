/* eslint-disable @typescript-eslint/no-require-imports -- actual local native video witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.CAUSTIC_TEST_URL||'http://127.0.0.1:3350',out=process.env.CAUSTIC_MOTION_TEST_OUT||'/tmp/caustic-motion-final';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});const rows=[];
 try{
 for(const [width,locale] of [[1280,'es'],[1280,'en'],[390,'es'],[320,'en']]){
  const es=locale==='es',p=await b.newPage({viewport:{width,height:1000},reducedMotion:'reduce',isMobile:width<500,hasTouch:width<500});
  const errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().includes('/observable/caustic-motion/'))requests.push(r.url().split('/').at(-1));});
  await p.goto(base+'/'+locale+'/projects/matter-engine#moving-caustic-lab',{waitUntil:'domcontentloaded',timeout:45000});const s=p.locator('#moving-caustic-lab');
  await s.scrollIntoViewIfNeeded();await s.locator('img').first().evaluate(im=>im.decode());
  assert.equal(await s.getAttribute('data-moving-frame'),'0');assert.equal(await s.locator('video').count(),0);assert(!requests.includes('motion.mp4'));
  const play=s.getByRole('button',{name:es?'Reproducir':'Play',exact:true}),pause=s.getByRole('button',{name:es?'Pausar':'Pause',exact:true});
  await play.click();const v=s.locator('video');await v.waitFor();
  await p.waitForFunction(()=>{const v=document.querySelector('#moving-caustic-lab video');return v?.readyState>=2&&v.currentTime>.3&&!v.paused;},{},{timeout:15000});
  await pause.click();await p.waitForFunction(()=>document.querySelector('#moving-caustic-lab video').paused);
  const initial=await v.evaluate(video=>({time:video.currentTime,width:video.videoWidth,height:video.videoHeight,paused:video.paused}));
  assert.equal(initial.width,576);assert.equal(initial.height,576);
  const slider=s.getByRole('slider');
  const seek=async i=>{
    await slider.fill(String(i));
    await p.waitForFunction(i=>Number(document.querySelector('#moving-caustic-lab').dataset.movingFrame)===i,i,{timeout:12000});
    const media=await v.evaluate(video=>({t:video.currentTime,paused:video.paused}));
    assert(media.paused&&Math.floor(media.t*24+1e-5)===i,JSON.stringify({i,media}));
    return media;
  };
  const first=await seek(47);const rect=await s.boundingBox();await p.setViewportSize({width,height:Math.ceil(Math.max(1000,rect.height+220))});await s.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await s.screenshot({path:path.join(out,'ripple-'+width+'-'+locale+'.png')});
  const last=await seek(95);await seek(0);
  await s.getByRole('button',{name:es?'Plana':'Flat',exact:true}).click();assert.equal(await s.getAttribute('data-moving-surface'),'flat');
  assert.equal(await v.isVisible(),false);assert.equal(await slider.isDisabled(),true);
  if(width===1280||width===320)await s.screenshot({path:path.join(out,'flat-'+width+'-'+locale+'.png')});
  await s.getByRole('button',{name:es?'Ondulada':'Rippled',exact:true}).click();assert(await v.isVisible());
  await seek(87);await play.click();await p.waitForFunction(()=>document.querySelector('#moving-caustic-lab video').ended);assert.equal(await s.getAttribute('data-moving-frame'),'95');await play.click();await p.waitForFunction(()=>{const v=document.querySelector('#moving-caustic-lab video');return v.currentTime<.8&&!v.paused;});await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await p.waitForFunction(()=>document.querySelector('#moving-caustic-lab video').paused);
  const layout=await s.evaluate(el=>({page:document.documentElement.scrollWidth-innerWidth,section:el.scrollWidth-el.clientWidth,targets:[...el.querySelectorAll('button,input')].map(x=>x.getBoundingClientRect().height)}));
  assert(layout.page<=1&&layout.section<=1&&layout.targets.every(x=>x>=44),JSON.stringify(layout));assert.equal(errors.length,0,errors.join(';'));
  rows.push({width,locale,requests,layout,initial,first,last,errors});
  await p.close();
 }
 const p=await b.newPage({viewport:{width:390,height:1000},reducedMotion:'reduce'});await p.route('**/caustic-motion/motion.mp4',r=>r.abort());await p.goto(base+'/es/projects/matter-engine#moving-caustic-lab',{waitUntil:'domcontentloaded'});const s=p.locator('#moving-caustic-lab');await s.getByRole('button',{name:'Reproducir',exact:true}).click();await s.getByRole('alert').waitFor();assert.equal(await s.locator('img').first().isVisible(),true);await p.unroute('**/caustic-motion/motion.mp4');await s.getByRole('button',{name:'Reintentar'}).click();await s.getByRole('alert').waitFor({state:'hidden'});await p.waitForFunction(()=>document.querySelector('#moving-caustic-lab video')?.readyState>=2);assert.equal(await s.locator('video').isVisible(),true);await p.close();
 const nojs=await b.newPage({javaScriptEnabled:false,viewport:{width:320,height:900}});const nReq=[];nojs.on('request',r=>{if(r.url().endsWith('motion.mp4'))nReq.push(r.url());});await nojs.goto(base+'/es/projects/matter-engine#moving-caustic-lab',{waitUntil:'domcontentloaded'});const n=nojs.locator('#moving-caustic-lab');assert.equal(await n.locator('button:visible').count(),0);assert.equal(await n.locator('img').count(),2);assert.deepEqual(nReq,[]);await nojs.close();
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({rows,noJS:true,failureRecovery:true},null,2));console.log(rows);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
