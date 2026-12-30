/* eslint-disable @typescript-eslint/no-require-imports -- actual Chromium witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.CONTACT_TEST_URL||'http://127.0.0.1:3384',out=process.env.CONTACT_TEST_OUT||'/tmp/photoelastic-contact-final';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'],headless:true}),rows=[];
 try{for(const [width,locale] of [[1280,'es'],[1280,'en'],[390,'es'],[320,'en']]){
  const es=locale==='es',p=await b.newPage({viewport:{width,height:1000},reducedMotion:'reduce',deviceScaleFactor:1}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>localStorage.setItem('observable.graphics','static'));
  await p.goto(base+'/'+locale+'/projects/matter-engine#photoelastic-contact-lab',{waitUntil:'domcontentloaded',timeout:45000});const s=p.locator('#photoelastic-contact-lab');
  await s.scrollIntoViewIfNeeded();await p.waitForFunction(()=>[...document.querySelectorAll('#photoelastic-contact-lab [data-contact-view]')].every(el=>el.dataset.contactReady==='true'));
  const point=s.locator('[data-contact-view=point] canvas'),arc=s.locator('[data-contact-view=arc] canvas');
  const compare=async(c,name)=>c.evaluate(async(el,name)=>{const ref=new Image();ref.src='/observable/photoelastic-contact/'+name+'.png';await ref.decode();const q=document.createElement('canvas');q.width=el.width;q.height=el.height;const ctx=q.getContext('2d');ctx.drawImage(ref,0,0);const a=el.getContext('2d').getImageData(0,0,el.width,el.height).data,b=ctx.getImageData(0,0,el.width,el.height).data;let max=0,n=0;for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);max=Math.max(max,d);n+=d>0;}return {max,mismatch:n,length:a.length};},name);
  const initialPoint=await compare(point,'point'),initialArc=await compare(arc,'arc-15');assert(initialPoint.max<=1&&initialArc.max<=1,JSON.stringify({initialPoint,initialArc}));
  const initialData=await point.evaluate(el=>el.toDataURL());
  const delta=()=>s.locator('[data-contact-finite-delta]').getAttribute('data-contact-finite-delta').then(Number);
  assert(Math.abs(await delta()-8305258.215)<.01);
  const select=async a=>{await s.getByRole('button',{name:a+'°',exact:true}).click();await p.waitForFunction(a=>document.querySelector('#photoelastic-contact-lab [data-contact-view=arc] canvas').dataset.contactAlpha===String(a),a);};
  const capture=async name=>{const rect=await s.boundingBox();await p.setViewportSize({width,height:Math.ceil(Math.max(1000,rect.height+180))});await s.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await s.screenshot({path:path.join(out,name+'-'+width+'-'+locale+'.png')});};
  await capture('arc-15');
  await select(45);assert(Math.abs(await delta()-1777103.832)<.01);assert.equal(await point.evaluate(el=>el.toDataURL()),initialData);await capture('arc-45');
  await select(5);assert(Math.abs(await delta()-12824365.906)<.01);
  await s.getByRole('button',{name:es?'Cerca del contacto':'Near contact',exact:true}).click();assert.equal(await s.locator('[data-contact-point-delta]').getAttribute('data-contact-point-delta'),'');assert(Math.abs(await delta()-12150367.536)<.01);
  await select(15);assert(Math.abs(await delta()-1478677.037)<.01);await capture('near-contact-15');
  await s.getByRole('button',{name:es?'Centro':'Centre',exact:true}).click();assert(Math.abs(await delta()-6395245.788)<.01);
  await s.getByRole('button',{name:'550 nm',exact:true}).click();await s.getByRole('button',{name:es?'Lineal cruzado':'Crossed linear',exact:true}).click();
  const slider=s.getByRole('slider',{name:es?'Ángulo polarizador':'Polarizer angle'});await slider.fill('0');
  await p.waitForTimeout(100);
  const center=await arc.evaluate(el=>Array.from(el.getContext('2d').getImageData(220,220,1,1).data));assert(center[0]<4&&center[1]<4&&center[2]<4,JSON.stringify(center));
  await slider.fill('45');
  await p.waitForTimeout(100);
  const bright=await arc.evaluate(el=>Array.from(el.getContext('2d').getImageData(220,220,1,1).data));assert(bright[0]>50,JSON.stringify(bright));
  const load=s.getByRole('slider',{name:es?'Fuerza resultante por lado':'Resultant force per side'});await load.fill('0');await p.waitForFunction(()=>document.querySelector('#photoelastic-contact-lab [data-contact-view=arc] canvas').dataset.contactLoad==='0');assert.equal(await delta(),0);assert.deepEqual(await arc.evaluate(el=>Array.from(el.getContext('2d').getImageData(220,220,1,1).data)),[0,0,0,255]);
  await load.fill('1000');await p.waitForFunction(()=>document.querySelector('#photoelastic-contact-lab [data-contact-view=arc] canvas').dataset.contactLoad==='1000');
  const layout=await s.evaluate(el=>({page:document.documentElement.scrollWidth-innerWidth,section:el.scrollWidth-el.clientWidth,targets:[...el.querySelectorAll('button,input')].map(e=>e.getBoundingClientRect().height),paint:[...el.querySelectorAll('canvas')].map(e=>Number(e.dataset.contactPaintMs))}));assert(layout.page<=1&&layout.section<=1&&layout.targets.every(v=>v>=44),JSON.stringify(layout));assert.equal(errors.length,0,errors.join(';'));rows.push({width,locale,initialPoint,initialArc,layout,center,bright,errors});await p.close();
 }
 const nojs=await b.newPage({javaScriptEnabled:false,viewport:{width:320,height:900}});await nojs.goto(base+'/es/projects/matter-engine#photoelastic-contact-lab',{waitUntil:'domcontentloaded'});const n=nojs.locator('#photoelastic-contact-lab');assert.equal(await n.locator('button:visible').count(),0);assert.equal(await n.locator('img').count(),2);assert.equal(await n.locator('canvas:visible').count(),0);await nojs.close();
 const fail=await b.newPage({viewport:{width:390,height:900},reducedMotion:'reduce'});await fail.addInitScript(()=>{const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(...args){return this.closest('#photoelastic-contact-lab')?null:old.apply(this,args);};});await fail.goto(base+'/es/projects/matter-engine#photoelastic-contact-lab',{waitUntil:'domcontentloaded'});await fail.locator('#photoelastic-contact-lab').getByText('Lienzo no disponible',{exact:false}).first().waitFor();assert.equal(await fail.locator('#photoelastic-contact-lab img:visible').count(),2);await fail.close();
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({rows,noJS:true,failedCanvas:true},null,2));console.log(rows);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
