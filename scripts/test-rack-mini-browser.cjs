/* eslint-disable @typescript-eslint/no-require-imports -- optional native browser/export witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
const base=process.env.RACK_TEST_URL||'http://127.0.0.1:3439',out=process.env.RACK_TEST_OUT||'/tmp/rack-mini-proof';fs.mkdirSync(out,{recursive:true});
const hash=v=>createHash('sha256').update(v).digest('hex');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'],headless:true}),results=[];
 try{
 for(const [label,width,locale,layout,W,H] of [['H',1280,'en','wide',960,540],['V',390,'es','vertical',540,960]]){
  const p=await browser.newPage({viewport:{width,height:1000},isMobile:width<500,hasTouch:width<500,reducedMotion:'reduce',acceptDownloads:true,deviceScaleFactor:1});
  const errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().includes('/observable/lightfield-focus/pupils-'))requests.push(r.url())});
  await p.addInitScript(()=>localStorage.setItem('observable.graphics','static'));
  await p.goto(base+'/'+locale+'/projects/documentary-engine#browser-mini-lab',{waitUntil:'domcontentloaded'});
  const lab=p.locator('#browser-mini-lab'),es=locale==='es';await lab.waitFor({state:'visible'});
  const chip=lab.getByRole('button',{name:es?'Cambio de enfoque':'Focus rack',exact:true}),prepare=lab.getByRole('button',{name:es?'Preparar documental':'Prepare documentary'}),save=lab.getByRole('button',{name:es?'Crear archivo WebM':'Create WebM file'}),canvas=lab.locator('canvas');
  await chip.click();await lab.locator('#mini-layout').selectOption(layout);assert.equal(await lab.locator('#mini-variation').inputValue(),'384.2');assert.equal(requests.length,0);
  if(!es){let corrupted=true;await p.route('**/observable/lightfield-focus/pupils-00.bin',async route=>{if(corrupted){const response=await route.fetch();const body=await response.body();body[0]^=1;await route.fulfill({response,body});}else await route.continue()});await prepare.click();await lab.getByText('Could not prepare the light field.',{exact:false}).waitFor();assert.equal(await canvas.count(),0);corrupted=false;
   await prepare.click();await lab.getByRole('button',{name:'Cancel preparation'}).click();assert.equal(await canvas.count(),0);
  }
  const start=Date.now();await prepare.click();await p.waitForFunction(()=>{const c=document.querySelector('#browser-mini-lab canvas');return c?.getContext('2d').getImageData(10,10,1,1).data[3]>0},{},{timeout:45000});const loadMs=Date.now()-start;
  assert.equal(await canvas.getAttribute('width'),String(W));assert.equal(await canvas.getAttribute('height'),String(H));
  const slider=lab.locator('#mini-time');const image=async(frame,name)=>{await slider.fill(String(frame));const b=await canvas.evaluate(c=>c.toDataURL());if(name)fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(b.split(',')[1],'base64'));return hash(b)};
  const optical=async frame=>{await slider.fill(String(frame));return canvas.evaluate(async(c,v)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',c.getContext('2d').getImageData(...v).data)),v=>v.toString(16).padStart(2,'0')).join(''),layout==='wide'?[24,125,590,302]:[20,132,500,350])};
  const hashes=[];for(let j=0;j<48;j++)hashes.push(await optical(576+j));assert.equal(new Set(hashes).size,48);for(let j=47;j>=0;j--)assert.equal(await optical(1103-j),hashes[j]);
  const sha=[];for(const [n,f] of [['near',120],['detail',360],['forward',600],['far',840],['reverse',1080],['compare',1320]])sha.push(await image(f,label+'-'+n));assert.equal(new Set(sha).size,6);assert.equal(await image(120),sha[0]);assert.equal(await image(840),sha[3]);
  await p.waitForFunction(label=>[...document.querySelectorAll('#browser-mini-lab button')].some(b=>b.textContent.trim()===label&&!b.disabled),es?'Crear archivo WebM':'Create WebM file',{timeout:15000});
  await image(1320);await lab.scrollIntoViewIfNeeded();const box=await lab.boundingBox();await p.setViewportSize({width,height:Math.ceil(Math.max(1000,box.height+180))});await lab.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await lab.screenshot({path:path.join(out,'lab-'+label+'.png')});await p.setViewportSize({width,height:1000});
  if(!process.env.RACK_PREVIEW_ONLY){
   const now=Date.now();await save.click();const link=lab.getByRole('link',{name:es?'Descargar video generado':'Download generated video'});await link.waitFor({state:'visible',timeout:120000});const elapsed=Date.now()-now;
   const dl=p.waitForEvent('download');await link.click();const file=path.join(out,'rack-'+label+'.webm');await (await dl).saveAs(file);
   const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_packets','-show_format','-show_entries','stream=codec_name,codec_type,width,height,r_frame_rate,avg_frame_rate,time_base:format=duration:packet=pts,duration,flags','-of','json',file],{encoding:'utf8'}));
   assert.equal(probe.streams.length,1);assert.equal(probe.streams[0].codec_type,'video');assert.equal(probe.streams[0].width,W);assert.equal(probe.streams[0].height,H);assert.equal(probe.streams[0].avg_frame_rate,'24/1');assert.equal(probe.format.duration,'60.000000');assert.equal(probe.packets.length,1440);for(let i=0;i<1440;i++)assert.equal(probe.packets[i].pts,Math.round(i*1e6/24));
   const decoded=execFileSync('ffmpeg',['-v','error','-threads','1','-i',file,'-map','0:v:0','-f','framemd5','-'],{encoding:'utf8'}).split('\n').filter(x=>x&&!x.startsWith('#')).map(s=>s.split(',').at(-1).trim());assert.equal(decoded.length,1440);
   results.push({label,elapsed,decodedUnique:new Set(decoded).size,stream:probe.streams[0],seconds:probe.format.duration,bytes:fs.statSync(file).size,nativeFrames:decoded.length});
  }
  await lab.getByRole('button',{name:es?'Liberar campo de luz':'Release light field'}).click();assert.equal(await canvas.count(),0);const previous=requests.length;
  const legacy=es?['Percepción','Enfoque óptico','Interferencia','Movimiento browniano','Conducción térmica','Espejismo térmico']:['Perception','Optical focus','Interference','Brownian motion','Heat conduction','Thermal mirage'];const previousHashes=[];
  for(const topic of legacy){await lab.getByRole('button',{name:topic,exact:true}).click();await prepare.click();await p.waitForFunction(label=>[...document.querySelectorAll('#browser-mini-lab button')].some(b=>b.textContent.trim()===label&&!b.disabled),es?'Crear archivo WebM':'Create WebM file',{timeout:15000});const a=await image(120);assert.notEqual(await image(840),a);assert.equal(await image(120),a);previousHashes.push(a)}assert.equal(new Set(previousHashes).size,6);assert.equal(requests.length,previous);
  // Configurable far plane actually changes the optical image; hold cache is cleared before another topic.
  await chip.click();await lab.locator('#mini-variation').fill(es?'400':'370');await prepare.click();await p.waitForFunction(()=>{const c=document.querySelector('#browser-mini-lab canvas');return c?.getContext('2d').getImageData(10,10,1,1).data[3]>0},{},{timeout:45000});assert.notEqual(await image(840),sha[3]);await lab.getByRole('button',{name:es?'Liberar campo de luz':'Release light field'}).click();

  assert.equal(errors.length,0,errors.join(';'));const overflow=await lab.evaluate(e=>({lab:e.scrollWidth-e.clientWidth,page:document.documentElement.scrollWidth-innerWidth}));assert.ok(overflow.lab<=1&&overflow.page<=1,JSON.stringify(overflow));
  results.push({label,width,locale,loadMs,uniqueOptical:hashes.length,reversedExact:true,legacyTopics:previousHashes.length,farVariation:true,sha,errors,overflow,requests:requests.length});await p.close();
 }
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));console.log(results);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
