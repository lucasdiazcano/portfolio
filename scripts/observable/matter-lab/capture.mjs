import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const dir=process.env.MATTER_LAB_DIR||'/tmp/matter-lab';
const browser=await chromium.launch({executablePath:process.env.OBS_BROWSER_BINARY,
 args:['--no-sandbox','--no-zygote','--single-process','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await browser.newPage(),errors=[],logs=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error'&&/WebGL|shader|GL_INVALID/i.test(m.text()))errors.push(m.text())});
 await p.goto(pathToFileURL(dir+'/index.html').href);
 await p.waitForFunction(()=>typeof window.paintMatter==='function');
 async function paint(t,q,w,h,alpha,yaw,name,exhibit="cycle",debug="beauty",seed=0,experiment=""){
  const r=await p.evaluate(args=>({metrics:window.paintMatter(...args),src:document.querySelector('canvas').toDataURL()}),[t,q,w,h,alpha,yaw,exhibit,debug,seed,experiment]);
  logs.push({t,q,w,h,yaw,exhibit,debug,...r.metrics});
  if(name)fs.writeFileSync(dir+'/'+name+'.png',Buffer.from(r.src.split(',')[1],'base64'));
  return r;
 }
 if(process.env.MATTER_EXHIBIT==="optics"){
  async function nearIdentical(a,b,label){
    const delta=await p.evaluate(async ([a,b])=>{
      const read=async url=>{
        const img=new Image();
        img.src=url;
        await img.decode();
        const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
        const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
        return ctx.getImageData(0,0,c.width,c.height).data;
      };
      const [x,y]=await Promise.all([read(a),read(b)]);
      let max=0,count=0;
      for(let i=0;i<x.length;i++){
        const difference=Math.abs(x[i]-y[i]);
        max=Math.max(max,difference);
        if(difference)count++;
      }
      return {max,count,channels:x.length};
    },[a,b]);
    // SwiftShader varies a few least-significant channels in repeated
    // readbacks even though this branch has the exact same material.
    assert.ok(delta.max<=2&&delta.count<=delta.channels*.00025,
      `${label} differs beyond readback tolerance: ${JSON.stringify(delta)}`);
  }
  const bake=await p.evaluate(()=>window.bakeMatterAtlas(true));
  assert.ok(bake.ready);
  for(const q of [1,0]){
   const [w,h]=q?[360,270]:[240,310];
   async function optic(t,suffix,query){
    const img=await paint(t,q,w,h,true,.13,`optics-${q}-${suffix}`,'header-front','beauty',0,query);
    assert.equal(img.metrics.triangles,12);
    const vapor=['cloud','condensing','sublimating'].includes(img.metrics.state);
    assert.equal(img.metrics.calls,vapor?2:1);
    return img.src;
   }
   const off=await optic(1,'off','');
   const bent=await optic(1,'bent','materia=schlieren');
   const physical=await optic(1,'physical','materia=schlieren&escala=fisica');
   if(q===1){
    assert.notEqual(off,bent);
    assert.notEqual(physical,bent);
   }else{
    await nearIdentical(off,bent,'compact Schlieren');
    await nearIdentical(off,physical,'compact physical Schlieren');
   }
   const emissions=new Set();
   for(const species of ['H','Na','Ne','Hg','He','Ar']){
    emissions.add(await optic(1,species,`materia=plasma&elemento=${species}`));
   }
   assert.equal(emissions.size,6);
   assert.ok(!emissions.has(off));
   const both=await optic(1,'both','materia=ambos&elemento=Hg');
   if(q===0)await nearIdentical(both,await optic(1,'fallback-plasma','materia=plasma&elemento=Hg'),'compact combined mode equals plasma only');
   await optic(15.3,'release','materia=ambos&elemento=Ne');
   for(const [t,stage] of [[6,'liquid'],[12.2,'crystal']]){
    const a=await optic(t,stage+'-baseline','');
    const b=await optic(t,stage+'-control','materia=ambos&elemento=Ar');
    await nearIdentical(a,b,`pure ${stage}`);
   }
  }
  assert.equal(await p.evaluate(()=>window.disposeMatterAtlas()),false);
 }else if(process.env.MATTER_EXHIBIT==="atlas"){
  const full=process.env.MATTER_ATLAS_DESKTOP==="1";
  const baseline=await paint(1,0,228,290,true,.13,'atlas-fallback','header-front');
  assert.equal(baseline.metrics.calls,1);
  const bake=await p.evaluate(compact=>window.bakeMatterAtlas(compact),!full);
  assert.ok(bake.ready);
  assert.equal(bake.noise,full?128:64);
  assert.equal(bake.curl,full?64:32);
  console.log('atlas bake (software renderer, ms)',bake.ms);
  const frames=new Set();
  for(const q of [1,0]){
   const [w,h]=q?[360,260]:[228,290];
   for(const [i,t] of [1,3.2,6,9,12.2,15.3,19,24,37,42,55,60,73,78].entries()){
    const {metrics,src}=await paint(t,q,w,h,true,.13,`atlas-${q}-${i}`,'header-front');
    const hasGrains=['cloud','condensing','sublimating'].includes(metrics.state);
    assert.equal(metrics.triangles,12);
    assert.equal(metrics.calls,hasGrains?2:1);
    assert.equal(metrics.points,hasGrains?(q?65_536:24_576):0);
    frames.add(src);
   }
  }
  assert.equal(frames.size,28);
  const current=await paint(1,0,228,290,true,.13,null,'header-front');
  assert.notEqual(current.src,baseline.src);
  if(!full){
   assert.ok(await p.evaluate(()=>window.rebakeMatterAtlas()));
   const again=await paint(1,0,228,290,true,.13,'atlas-rebaked','header-front');
   assert.equal(again.src,current.src);
  }
  assert.equal(await p.evaluate(()=>window.disposeMatterAtlas()),false);
  const disposed=await paint(1,0,228,290,true,.13,'atlas-disposed','header-front');
  assert.equal(disposed.metrics.calls,1);
  assert.equal(disposed.src,baseline.src);
 }else if(process.env.MATTER_EXHIBIT==="genome"){
  const seed=Number(process.env.MATTER_SEED||0);
  const stages=['cloud','condensing','liquid','crystallizing','crystal','sublimating'];
  const times=[1,3.2,6,9,12.2,15.3];
  for(const q of [1,0]){
   const [w,h]=q?[430,312]:[294,368];
   const genomes=new Set(),images=new Set();
   for(let cycle=0;cycle<3;cycle++){
    for(const [i,t] of times.entries()){
     const {metrics,src}=await paint(cycle*18+t,q,w,h,true,.13,`genome-${q}-${cycle}-${i}`,'header-front','beauty',seed);
     assert.equal(metrics.state,stages[i]);
     assert.equal(metrics.calls,1);
     assert.equal(metrics.triangles,12);
     genomes.add(metrics.genome.id);
     images.add(src);
    }
   }
   assert.equal(genomes.size,3);
   assert.equal(images.size,18);
   for(const t of [17.39,17.4,17.41,17.99,18,18.01]){
    await paint(t,q,w,h,true,.13,`seam-${q}-${t}`,'header-front','beauty',seed);
   }
  }
 }else if(process.env.MATTER_EXHIBIT==="liquid-physics"){
  for(const q of [1,0]){
   const w=q?620:390,h=q?450:460;
   for(const [i,phase] of [.38,.95,1.35,1.76,2.10,2.40,3.47,3.95].entries()){
    await paint(32.75+(phase+4.55-.71)/1.11,q,w,h,false,.13,`q${q}-p${i}`,"header-front");
   }
   await paint(37.8,q,w,h,false,.59,`q${q}-orbit`,"header-front");
  }
  if(!process.env.MATTER_STILLS_ONLY){
   for(let i=0;i<96;i++)await paint(36.32+i/24,1,448,360,false,.13,
    `frame-${String(i).padStart(3,"0")}`,"header-front");
  }
 }else if(process.env.MATTER_EXHIBIT==="liquid"){
  for(const q of [1,0]){
   const w=q?620:390,h=q?450:460;
   for(const [i,t] of [33.6,35.4,37.7,39.5,40.4].entries())
    await paint(t,q,w,h,false,.13,`q${q}-t${i}`,"header-front");
   await paint(37.8,q,w,h,false,.59,`q${q}-yaw`,"header-front");
   await paint(37.8,q,w,h,false,.13,`q${q}-header`,"header");
  }
  if(!process.env.MATTER_STILLS_ONLY){
   for(let i=0;i<144;i++)await paint(33.65+i/24,1,500,400,false,.13,
    `frame-${String(i).padStart(3,'0')}`,"header-front");
  }
 }else if(process.env.MATTER_EXHIBIT==="header"){
  for(const q of [1,0]){
   const w=q?600:390,h=q?480:460;
   for(let i=0;i<10;i++){
    await paint(.82+2.45*i,q,w,h,false,.13,`look-q${q}-${i}`,"header");
   }
   for(const [i,t] of [25.2,27.3,29.5,31.8,34.12].entries()) {
    await paint(t,q,w,h,false,.13,`veil-q${q}-${i}`,"header");
   }
   await paint(29.5,q,w,h,false,.59,`veil-q${q}-orbit`,"header");
   await paint(.82,q,q?780:520,q?620:640,true,.16,`poster-header-q${q}`,"header");
  }
 }else if(process.env.MATTER_EXHIBIT==="ink"){
  for(const q of [1,0]){
   for(const [i,t] of [.24,1.1,2.1,3.9,5.7].entries()){
    await paint(t,q,q?540:390,q?430:460,false,.13,`ink-q${q}-t${i}`,"ink");
   }
   for(const debug of ['density','shadow']){
    await paint(2.1,q,320,320,false,-.26,`ink-q${q}-${debug}`,"ink",debug);
   }
  }
  if(!process.env.MATTER_STILLS_ONLY){
   for(let i=0;i<120;i++) await paint(.5+i/24,1,420,336,false,.13,`ink-h-${String(i).padStart(3,'0')}`,"ink");
   for(let i=0;i<120;i++) await paint(.5+i/24,0,336,420,false,.13,`ink-v-${String(i).padStart(3,'0')}`,"ink");
  }
 }else if(process.env.MATTER_EXHIBIT==="nebula"){
  for(const q of [1,0]){
   for(const [i,yaw] of [-.42,.13,.48].entries()){
    await paint(8.82,q,q?540:390,q?430:460,false,yaw,`nebula-q${q}-yaw${i}`,"nebula");
   }
   for(const mode of ['density','shadow','depth']){
    await paint(8.82,q,320,320,false,.13,`nebula-q${q}-${mode}`,"nebula",mode);
   }
  }
  if(!process.env.MATTER_STILLS_ONLY){
   for(let i=0;i<120;i++) await paint(6+i/24,1,420,336,false,.13,`vf-${String(i).padStart(3,'0')}`,"nebula");
  }
 }else{
 const checkpoints=[.55,2.95,3.49,4.68,6.91,8.82,11.04,12.12,13.62,15.84,19.32,20.48];
 for(const q of [1,0])for(let i=0;i<checkpoints.length;i++)await paint(checkpoints[i],q,q?540:380,q?430:460,false,.16,`q${q}-${i}`);
 await paint(.55,1,720,630,true,.16,'poster');
 await paint(.55,0,540,650,true,.16,'poster-phone');
 if(!process.env.MATTER_STILLS_ONLY){
  for(let i=0;i<495;i++)await paint(i/24,1,420,336,false,.14,`vf-${String(i).padStart(3,'0')}`);
 }
 }
 fs.writeFileSync(dir+'/report.json',JSON.stringify({logs,errors},null,2));if(errors.length)throw Error(errors.join('\n'));
 console.log(logs.length,'browser captures, no GPU errors');
}finally{await browser.close()}
