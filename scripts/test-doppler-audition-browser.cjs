/* eslint-disable @typescript-eslint/no-require-imports -- real browser Web Audio witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.DOPPLER_TEST_URL||'http://127.0.0.1:3372',out=process.env.DOPPLER_AUDITION_TEST_OUT||'/tmp/doppler-audition-final';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--mute-audio']});const rows=[];
 try{
 for(const [width,locale] of [[1280,'es'],[1280,'en'],[390,'es'],[320,'en']]){
  const es=locale==='es',p=await b.newPage({viewport:{width,height:1000},deviceScaleFactor:1,reducedMotion:'reduce'}),errors=[],media=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/\.(mp3|wav|ogg|aac|flac)(?:\?|$)/i.test(r.url()))media.push(r.url());});
  await p.addInitScript(()=>{
   localStorage.setItem('observable.graphics','static');
   const Native=window.AudioContext;window.__audioRecords=[];
   window.AudioContext=class extends Native{
    constructor(...args){super(...args);this.record={ctx:this};window.__audioRecords.push(this.record);}
    createBuffer(...args){const buffer=super.createBuffer(...args);this.record.buffer=buffer;return buffer;}
    createBufferSource(){const node=super.createBufferSource();this.record.node=node;const start=node.start.bind(node);node.start=(when=0,...args)=>{this.record.startAt=when;return start(when,...args);};return node;}
   };
  });
  await p.goto(base+'/'+locale+'/projects/matter-engine#doppler-audition-lab',{waitUntil:'domcontentloaded',timeout:45000});
  const s=p.locator('#doppler-audition-lab'),listen=s.getByRole('button',{name:es?'Escuchar 2 s':'Listen for 2 s',exact:true}),stop=s.getByRole('button',{name:es?'Detener':'Stop',exact:true});
  await s.scrollIntoViewIfNeeded();assert.equal(await p.evaluate(()=>window.__audioRecords.length),0);
  await listen.click();await p.waitForFunction(()=>document.querySelector('#doppler-audition-lab').dataset.auditionStatus==='playing');
  await p.waitForFunction(()=>Number(document.querySelector('#doppler-audition-lab').dataset.auditionTime)>-.5);
  const clock=await p.evaluate(()=>{const r=window.__audioRecords.at(-1),shown=Number(document.querySelector('#doppler-audition-lab').dataset.auditionTime),actual=r.ctx.currentTime-r.startAt-1;return {shown,actual,rate:r.ctx.sampleRate,state:r.ctx.state}});
  assert(Math.abs(clock.shown-clock.actual)<.09,JSON.stringify(clock));
  await p.waitForFunction(()=>Number(document.querySelector('#doppler-audition-lab').dataset.auditionTime)>-.025);
  await stop.click();await p.waitForFunction(()=>window.__audioRecords.at(-1).ctx.state==='closed');
  // Native Web Audio render of the actual buffer, not a substitute tone.
  const phase=await p.evaluate(async()=>{
    const {buffer}=window.__audioRecords[0];
    const offline=new OfflineAudioContext(2,buffer.length,buffer.sampleRate);const src=offline.createBufferSource();src.buffer=buffer;src.connect(offline.destination);src.start(0);
    const rendered=await offline.startRendering();let max=0,peak=0,channelsDifferent=0;
    for(let c=0;c<2;c++){const a=buffer.getChannelData(c),b=rendered.getChannelData(c);for(let i=0;i<a.length;i++){max=Math.max(max,Math.abs(a[i]-b[i]));peak=Math.max(peak,Math.abs(b[i]));}}
    const l=rendered.getChannelData(0),r=rendered.getChannelData(1);for(let i=0;i<l.length;i++)channelsDifferent+=l[i]!==r[i];
    return {max,peak,channelsDifferent,rate:buffer.sampleRate,len:buffer.length,channels:buffer.numberOfChannels,first:l[0],last:l.at(-1)};
  });
  assert(phase.max<1e-7&&phase.peak<=.120001&&phase.channels===2&&phase.len===2*phase.rate&&phase.channelsDifferent>0&&phase.first===0&&phase.last===0,JSON.stringify(phase));
  const box=await s.boundingBox();await p.setViewportSize({width,height:Math.ceil(Math.max(1000,box.height+180))});await s.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await s.screenshot({path:path.join(out,'moving-'+width+'-'+locale+'.png')});
  // Real stationary two-channel audio must be sample-identical.
  await s.getByRole('button',{name:es?'Inmóvil':'Stationary',exact:true}).click();await listen.click();await p.waitForFunction(()=>document.querySelector('#doppler-audition-lab').dataset.auditionStatus==='playing');
  const stationary=await p.evaluate(()=>{const b=window.__audioRecords.at(-1).buffer,l=b.getChannelData(0),r=b.getChannelData(1);let delta=0;for(let i=0;i<l.length;i++)delta=Math.max(delta,Math.abs(l[i]-r[i]));return {delta,channels:b.numberOfChannels};});assert.equal(stationary.delta,0);
  // Let native audio naturally finish; the context closes and time reaches exactly +1.
  await p.waitForFunction(()=>document.querySelector('#doppler-audition-lab').dataset.auditionStatus==='ended',{},{timeout:6000});
  assert.equal(Number(await s.getAttribute('data-audition-time')),1);await p.waitForFunction(()=>window.__audioRecords.at(-1).ctx.state==='closed');
  await s.getByRole('button',{name:'100 m/s',exact:true}).click();await s.getByRole('button',{name:es?'Con distancia':'With distance',exact:true}).click();await listen.click();await p.waitForFunction(()=>document.querySelector('#doppler-audition-lab').dataset.auditionStatus==='playing');
  const distance=await p.evaluate(()=>{const b=window.__audioRecords.at(-1).buffer;let peak=0;for(let c=0;c<2;c++)for(const x of b.getChannelData(c))peak=Math.max(peak,Math.abs(x));return {peak,rate:b.sampleRate};});assert(distance.peak>.1&&distance.peak<.106);
  await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await p.waitForFunction(()=>document.querySelector('#doppler-audition-lab').dataset.auditionStatus==='idle'&&window.__audioRecords.at(-1).ctx.state==='closed');
  await s.scrollIntoViewIfNeeded();await listen.click();await p.waitForFunction(()=>document.querySelector('#doppler-audition-lab').dataset.auditionStatus==='playing');
  // Exercise visibility-change handler explicitly; this simulates the hidden-tab event.
  await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
  await p.waitForFunction(()=>document.querySelector('#doppler-audition-lab').dataset.auditionStatus==='idle'&&window.__audioRecords.at(-1).ctx.state==='closed');
  const layout=await s.evaluate(el=>({page:document.documentElement.scrollWidth-innerWidth,section:el.scrollWidth-el.clientWidth,targets:[...el.querySelectorAll('button')].map(x=>x.getBoundingClientRect().height)}));
  assert(layout.page<=1&&layout.section<=1&&layout.targets.every(x=>x>=44),JSON.stringify(layout));assert.equal(errors.length,0,errors.join(';'));
  assert.deepEqual(media,[]);rows.push({width,locale,clock,phase,stationary,distance,layout,media,errors});await p.close();
 }
 // Failure fallback without Web Audio constructor.
 const fail=await b.newPage({viewport:{width:390,height:1000},reducedMotion:'reduce'});await fail.addInitScript(()=>{window.AudioContext=undefined;window.webkitAudioContext=undefined;});await fail.goto(base+'/es/projects/matter-engine#doppler-audition-lab',{waitUntil:'domcontentloaded'});const s=fail.locator('#doppler-audition-lab');await s.getByRole('button',{name:'Escuchar 2 s',exact:true}).click();await fail.waitForFunction(()=>document.querySelector('#doppler-audition-lab').dataset.auditionStatus==='error');assert.equal(await s.getByRole('button',{name:'Escuchar 2 s',exact:true}).isEnabled(),true);await fail.close();
 const nojs=await b.newPage({viewport:{width:320,height:900},javaScriptEnabled:false});await nojs.goto(base+'/es/projects/matter-engine#doppler-audition-lab',{waitUntil:'domcontentloaded'});const n=nojs.locator('#doppler-audition-lab');assert.equal(await n.locator('button:visible').count(),0);assert.equal(await n.locator('svg').count(),2);await nojs.close();
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({rows,noJS:true,failedContext:true},null,2));console.log(rows);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
