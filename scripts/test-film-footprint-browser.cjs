/* eslint-disable @typescript-eslint/no-require-imports -- optional browser witness */
const {chromium}=require('playwright-core');const sp=require('@sparticuz/chromium');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const base=process.env.FILM_TEST_URL||'http://127.0.0.1:3200',out=process.env.FILM_TEST_OUT||'/tmp/portfolio-footprint-proof';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const executablePath=await sp.executablePath(),rows=[];
 for(const [width,locale] of [[1280,'en'],[390,'es'],[320,'en']]){
  const b=await chromium.launch({executablePath,args:sp.args,headless:true});const p=await b.newPage({viewport:{width,height:1000},reducedMotion:'reduce',isMobile:width<500,hasTouch:width<500,deviceScaleFactor:1});const errors=[];p.on('pageerror',e=>errors.push(e.message));const es=locale==='es';
  await p.goto(base+'/'+locale+'/projects/matter-engine',{waitUntil:'domcontentloaded',timeout:45000});const sec=p.locator('#thin-film-lab');await sec.scrollIntoViewIfNeeded();
  const lab=sec.locator('[data-film-footprint]');assert.equal(await lab.count(),0);
  await sec.getByRole('button',{name:es?'Abrir detector óptico: el detalle que pierde una cámara':'Open optical detector: detail a camera misses',exact:true}).click();await lab.waitFor();
  const delta=lab.locator('[data-footprint-delta]');assert.ok(Number(await delta.innerText())>0);
  const sample=async()=>lab.locator('canvas').evaluateAll(els=>{const a=els.map(x=>({w:x.width,h:x.height,d:Array.from(x.getContext('2d').getImageData(0,0,x.width,x.height).data)}));let changed=0;for(let i=0;i<a[1].d.length;i+=4)if(a[1].d.slice(i,i+3).some((c,k)=>c!==a[2].d[i+k]))changed++;return {fine:[a[0].w,a[0].h],coarse:[a[1].w,a[1].h],changed};});
  const start=await sample();assert.deepEqual(start.coarse,[16,10]);assert.ok(start.changed>50);await lab.scrollIntoViewIfNeeded();await lab.screenshot({path:path.join(out,'white-'+width+'.png')});
  await lab.getByRole('button',{name:es?'550 nm · intensidad gris':'550 nm · grayscale intensity',exact:true}).click();const mono=await sample();assert.ok(mono.changed>50);await lab.screenshot({path:path.join(out,'mono-'+width+'.png')});
  const sliders=lab.getByRole('slider');await sliders.first().focus();await p.keyboard.press('End');const hi=await sample();assert.deepEqual(hi.coarse,[40,25]);await sliders.nth(2).focus();await p.keyboard.press('End');const shift=await sample();assert.equal(shift.coarse[0],40);
  const overflow=await lab.evaluate(el=>({page:document.documentElement.scrollWidth-innerWidth,lab:el.scrollWidth-el.clientWidth,targets:[...el.querySelectorAll('button,input')].map(x=>x.getBoundingClientRect().height)}));assert.ok(overflow.page<=1&&overflow.lab<=1);assert.ok(overflow.targets.every(x=>x>=42));assert.equal(errors.length,0);
  await sec.getByRole('button',{name:es?'Ocultar detector óptico':'Hide optical detector',exact:true}).click();assert.equal(await lab.count(),0);
  rows.push({width,locale,start,mono,hi,shift,overflow,errors});await b.close();
 }
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2));console.log(rows);
})().catch(e=>{console.error(e);process.exit(1)});
