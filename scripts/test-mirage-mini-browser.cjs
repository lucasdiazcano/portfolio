/* eslint-disable @typescript-eslint/no-require-imports -- production/browser evidence */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
const base=process.env.MIRAGE_TEST_URL||'http://127.0.0.1:3414',out=process.env.MIRAGE_TEST_OUT||'/tmp/mirage-mini-proof';fs.mkdirSync(out,{recursive:true});
const hash=v=>createHash('sha256').update(v).digest('hex');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'],headless:true}),results=[];
 try{
 for(const [label,width,locale,layout,W,H] of [['H',1280,'en','wide',960,540],['V',390,'es','vertical',540,960]]){
  const p=await browser.newPage({viewport:{width,height:1000},isMobile:width<500,hasTouch:width<500,reducedMotion:'reduce',acceptDownloads:true,deviceScaleFactor:1});
  const errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push(r.url()));
  await p.addInitScript(()=>localStorage.setItem('observable.graphics','static'));
  await p.goto(base+'/'+locale+'/projects/documentary-engine#browser-mini-lab',{waitUntil:'domcontentloaded'});
  const lab=p.locator('#browser-mini-lab'),es=locale==='es';await lab.waitFor({state:'visible'});
  await p.route('**/observable/perception-context/checker-132.png',r=>r.abort());await p.route('**/observable/brownian-trap/focus-atlas.png',r=>r.abort());
  await lab.getByRole('button',{name:es?'Espejismo térmico':'Thermal mirage',exact:true}).click();await lab.locator('#mini-layout').selectOption(layout);
  assert.match(await lab.locator('label[for="mini-variation"]').innerText(),es?/Temperatura máxima del suelo/:/Maximum ground temperature/);
  const prepare=lab.getByRole('button',{name:es?'Preparar documental':'Prepare documentary'}),save=lab.getByRole('button',{name:es?'Crear archivo WebM':'Create WebM file'});
  await prepare.click();const canvas=lab.locator('canvas');await canvas.waitFor();await p.waitForFunction(()=>{const c=document.querySelector('#browser-mini-lab canvas');return c?.getContext('2d').getImageData(10,10,1,1).data[3]>0});
  assert.equal(await canvas.getAttribute('width'),String(W));assert.equal(await canvas.getAttribute('height'),String(H));
  const slider=lab.locator('#mini-time'),sha=[];
  const image=async(frame,name)=>{await slider.fill(String(frame));const b=await canvas.evaluate(c=>c.toDataURL());if(name)fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(b.split(',')[1],'base64'));return hash(b)};
  for(let j=0;j<6;j++)sha.push(await image(j*240+120,label+'-beat-'+j));
  assert.equal(new Set(sha).size,6);assert.equal(await image(120),sha[0]);assert.equal(await image(840),sha[3]);
  const first=await image(0,label+'-initial'),last=await image(1439,label+'-final');assert.notEqual(first,last);
  // Verify actual independently parameterized rendering at equal film time.
  await lab.locator('#mini-variation').fill('0');await prepare.click();await p.waitForTimeout(150);const cold=await image(1200);
  await lab.locator('#mini-variation').fill('1');await prepare.click();await p.waitForTimeout(150);const hot=await image(1200);assert.notEqual(cold,hot);
  await lab.locator('#mini-variation').fill('.8');await prepare.click();await p.waitForTimeout(150);assert.equal(await image(840),sha[3]);
  await p.waitForFunction(label=>[...document.querySelectorAll('#browser-mini-lab button')].some(b=>b.textContent.trim()===label&&!b.disabled),es?'Crear archivo WebM':'Create WebM file',{timeout:15000});
  await image(840);await lab.scrollIntoViewIfNeeded();const box=await lab.boundingBox();await p.setViewportSize({width,height:Math.ceil(Math.max(1000,box.height+180))});await lab.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await lab.screenshot({path:path.join(out,'lab-'+label+'.png')});await p.setViewportSize({width,height:1000});
  if(!process.env.MIRAGE_PREVIEW_ONLY){
   const start=Date.now();await save.click();const link=lab.getByRole('link',{name:es?'Descargar video generado':'Download generated video'});
   await link.waitFor({state:'visible',timeout:180000});const elapsed=Date.now()-start;
   const dl=p.waitForEvent('download');await link.click();const file=path.join(out,'mirage-'+label+'.webm');await (await dl).saveAs(file);
   const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_packets','-show_format','-show_entries','stream=codec_name,codec_type,width,height,r_frame_rate,avg_frame_rate,time_base:format=duration:packet=pts,duration,flags','-of','json',file],{encoding:'utf8'}));
   assert.equal(probe.streams.length,1);assert.equal(probe.streams[0].codec_type,'video');assert.equal(probe.streams[0].width,W);assert.equal(probe.streams[0].height,H);assert.equal(probe.streams[0].avg_frame_rate,'24/1');assert.equal(probe.format.duration,'60.000000');assert.equal(probe.packets.length,1440);
   for(let i=0;i<1440;i++)assert.equal(probe.packets[i].pts,Math.round(i*1e6/24));
   const hashes=execFileSync('ffmpeg',['-v','error','-threads','1','-i',file,'-map','0:v:0','-f','framemd5','-'],{encoding:'utf8'}).split('\n').filter(x=>x&&!x.startsWith('#')).map(s=>s.split(',').at(-1).trim());assert.equal(hashes.length,1440);assert.ok(new Set(hashes).size>=400);
   results.push({label,elapsed,uniqueDecoded:new Set(hashes).size,stream:probe.streams[0],seconds:probe.format.duration,bytes:fs.statSync(file).size,nativeFrames:hashes.length});
  }
  await lab.locator('#mini-question').fill('Unsupported arbitrary quantum subject');await prepare.click();assert.equal(await lab.locator('canvas').count(),0);
  await lab.getByRole('button',{name:es?'Enfoque óptico':'Optical focus',exact:true}).click();await prepare.click();await p.waitForFunction(()=>{const c=document.querySelector('#browser-mini-lab canvas');return c?.getContext('2d').getImageData(10,10,1,1).data[3]>0});
  assert.equal(errors.length,0,errors.join(';'));const overflow=await lab.evaluate(e=>({lab:e.scrollWidth-e.clientWidth,page:document.documentElement.scrollWidth-innerWidth}));assert.ok(overflow.lab<=1&&overflow.page<=1,JSON.stringify(overflow));
  results.push({label,width,locale,sha,randomAccess:true,variationChanges:true,errors,overflow,requests:requests.length});await p.close();
 }
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));console.log(results);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
