/* eslint-disable @typescript-eslint/no-require-imports -- real browser evidence */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const base=process.env.DIFFRACTION_TEST_URL||'http://127.0.0.1:3230',out=process.env.DIFFRACTION_TEST_OUT||'/tmp/diffraction-proof';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'],headless:true}),results=[];
 for(const [label,width,locale,layout,W,H] of [['H',1280,'en','wide',960,540],['V',390,'es','vertical',540,960]]){
  const page=await browser.newPage({viewport:{width,height:1000},isMobile:width<500,hasTouch:width<500,reducedMotion:'reduce',acceptDownloads:true,deviceScaleFactor:1});
  const errors=[],req=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>req.push(r.url()));
  await page.goto(base+'/'+locale+'/projects/documentary-engine#browser-mini-lab',{waitUntil:'domcontentloaded'});
  const lab=page.locator('#browser-mini-lab'),es=locale==='es';await lab.waitFor({state:'visible'});
  // Independent optical recipes must remain usable when the perception image is unavailable.
  await page.route('**/observable/perception-context/checker-132.png',r=>r.abort());
  await lab.getByRole('button',{name:es?'Interferencia':'Interference',exact:true}).click();
  await lab.locator('#mini-layout').selectOption(layout);
  const prepare=lab.getByRole('button',{name:es?'Preparar documental':'Prepare documentary'});
  const save=lab.getByRole('button',{name:es?'Crear archivo WebM':'Create WebM file'});
  await prepare.click();const canvas=lab.locator('canvas');await canvas.waitFor({state:'visible'});await page.waitForFunction(()=>{const c=document.querySelector('#browser-mini-lab canvas');return c&&c.getContext('2d').getImageData(10,10,1,1).data[3]>0});
  assert.equal(await canvas.getAttribute('width'),String(W));assert.equal(await canvas.getAttribute('height'),String(H));
  const slider=lab.locator('#mini-time');
  const sha=[];
  for(let j=0;j<6;j++){
   await slider.fill(String(j*240+120));await canvas.screenshot({path:path.join(out,label+'-beat-'+j+'.png')});
   const bytes=await canvas.evaluate(c=>c.toDataURL());sha.push(require('node:crypto').createHash('sha256').update(bytes).digest('hex'));
  }
  assert.equal(new Set(sha).size,6);
  await page.waitForFunction(button=>[...document.querySelectorAll('#browser-mini-lab button')].some(b=>b.textContent.trim()===button&&!b.disabled),es?'Crear archivo WebM':'Create WebM file',{timeout:15000});
  const start=Date.now();await save.click();
  const link=lab.getByRole('link',{name:es?'Descargar video generado':'Download generated video'});
  await link.waitFor({state:'visible',timeout:120000});const elapsed=Date.now()-start;
  const dl=page.waitForEvent('download');await link.click();const file=path.join(out,'diffraction-'+label+'.webm');await (await dl).saveAs(file);
  const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_packets','-show_format','-show_entries','stream=codec_name,codec_type,width,height,r_frame_rate,avg_frame_rate,time_base:format=duration:packet=pts,duration,flags','-of','json',file],{encoding:'utf8'}));
  assert.equal(probe.streams.length,1);assert.equal(probe.streams[0].codec_type,'video');assert.equal(probe.streams[0].width,W);assert.equal(probe.streams[0].height,H);assert.equal(probe.streams[0].avg_frame_rate,'24/1');assert.equal(probe.format.duration,'60.000000');assert.equal(probe.packets.length,1440);
  for(let i=0;i<1440;i++)assert.equal(probe.packets[i].pts,Math.round(i*1e6/24));
  const hashes=execFileSync('ffmpeg',['-v','error','-threads','1','-i',file,'-map','0:v:0','-f','framemd5','-'],{encoding:'utf8'}).split('\n').filter(x=>x&&!x.startsWith('#')).map(s=>s.split(',').at(-1).trim());assert.equal(hashes.length,1440);assert(new Set(hashes).size>=1400);
  await lab.locator('#mini-question').fill('Unsupported arbitrary quantum subject');await prepare.click();assert.equal(await lab.locator('canvas').count(),0);assert.equal(await link.count(),0);
  // Lens recipe remains usable even with checker blocked; no stale diffraction preview.
  await lab.getByRole('button',{name:es?'Enfoque óptico':'Optical focus',exact:true}).click();await prepare.click();
  await page.waitForFunction(()=>{const c=document.querySelector('#browser-mini-lab canvas');return c&&c.getContext('2d').getImageData(10,10,1,1).data[3]>0});
  assert.equal(errors.length,0,errors.join(';'));const overflow=await lab.evaluate(e=>({lab:e.scrollWidth-e.clientWidth,page:document.documentElement.scrollWidth-innerWidth}));assert(overflow.lab<=1&&overflow.page<=1,JSON.stringify(overflow));
  results.push({label,width,locale,layout,elapsed,sha,uniqueDecoded:new Set(hashes).size,physicalFrames:hashes.length,stream:probe.streams[0],errors,overflow});await page.close();
 }
 await browser.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));console.log(results);
})().catch(e=>{console.error(e);process.exit(1)});
