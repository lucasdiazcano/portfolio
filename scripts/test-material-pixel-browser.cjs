/* eslint-disable @typescript-eslint/no-require-imports -- browser witness */
const {chromium}=require('playwright-core'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const base=process.env.PIXEL_TEST_URL||'http://127.0.0.1:3220',out=process.env.PIXEL_TEST_OUT||'/tmp/material-pixel-proof';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'],headless:true});const results=[];
 for(const [width,locale] of [[1280,'en'],[390,'es'],[320,'en']]){
  const es=locale==='es',p=await b.newPage({viewport:{width,height:1050},isMobile:width<500,hasTouch:width<500,reducedMotion:'reduce',deviceScaleFactor:1});
  await p.addInitScript(()=>{window.__pixelReads=0;const old=CanvasRenderingContext2D.prototype.getImageData;CanvasRenderingContext2D.prototype.getImageData=function(...a){if(this.canvas.width===720&&this.canvas.height===540&&a[2]===720&&a[3]===540)window.__pixelReads++;return old.apply(this,a)}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(base+'/'+locale+'/projects/spatial-asset-engine',{waitUntil:'domcontentloaded',timeout:45000});
  const lab=p.locator('#material-light');await lab.scrollIntoViewIfNeeded();const box=lab.locator('[data-material-inspector]');
  const before=await p.evaluate(()=>window.__pixelReads);await box.getByRole('button',{name:es?'Abrir lupa de píxeles':'Open pixel loupe',exact:true}).click();
  const data=box.locator('[data-pixel-loaded]');await data.waitFor({state:'visible'});
  const after=await p.evaluate(()=>window.__pixelReads);assert.equal(after-before,3,'selected two images and mask decoded once');
  const get=async()=>data.evaluate(e=>({...e.dataset}));const checkRGB=(got,exp)=>got.split(',').map(Number).forEach((n,i)=>assert(Math.abs(n-exp[i])<=2,JSON.stringify({got,exp})));
  let a=await get();assert.equal(a.pixelX,'420');assert.equal(a.pixelY,'120');assert.equal(a.pixelMask,'true');assert.equal(a.pixelRoiCount,'121');
  const preview=box.getByRole('button',{name:/^(Select pixel|Seleccionar píxel)/});
  async function pick(x,y){await preview.evaluate(el=>el.scrollIntoView({block:'center'}));await p.waitForTimeout(120);const r=await preview.locator('img').boundingBox();const px=r.x+(x+.5)*r.width/720,py=r.y+(y+.5)*r.height/540;if(width<500)await p.touchscreen.tap(px,py);else await p.mouse.click(px,py);await p.waitForTimeout(80);const q=await get();assert(Math.abs(+q.pixelX-x)<=3&&Math.abs(+q.pixelY-y)<=3,JSON.stringify({q,x,y}));await box.getByRole('spinbutton',{name:es?'Píxel X':'Pixel X'}).fill(String(x));await box.getByRole('spinbutton',{name:es?'Píxel Y':'Pixel Y'}).fill(String(y));return get()}
  a=await pick(478,139);checkRGB(a.pixelOriginal,[224,227,226]);checkRGB(a.pixelMatte,[223,225,227]);assert.equal(a.pixelRoiCount,'121');assert(Math.abs(+a.pixelRoiDelta-3.23456)<.8);
  a=await pick(507,157);assert.equal(a.pixelRoiCount,'60');assert.equal(a.pixelRoiTotal,'121');assert(Math.abs(+a.pixelRoiDelta-8.78054667)<.8);
  a=await pick(90,300);assert.equal(a.pixelMask,'false');assert.equal(a.pixelRoiCount,'0');assert.equal(a.pixelDelta,undefined);assert.equal(a.pixelRoiDelta,undefined);
  // Edge clip is actual 6×6, not padded sample count.
  await box.getByRole('spinbutton',{name:es?'Píxel X':'Pixel X'}).fill('0');await box.getByRole('spinbutton',{name:es?'Píxel Y':'Pixel Y'}).fill('0');a=await get();assert.equal(a.pixelRoiTotal,'36');assert.equal(a.pixelRoiCount,'0');
  await preview.focus();await p.keyboard.press('Home');a=await get();assert.equal(a.pixelX,'420');await p.keyboard.press('ArrowRight');await p.keyboard.press('Shift+ArrowDown');a=await get();assert.equal(a.pixelX,'421');assert.equal(a.pixelY,'130');
  const reads=await p.evaluate(()=>window.__pixelReads);assert.equal(reads,after,'no readback/decode during selection');
  a=await pick(420,120);await box.screenshot({path:path.join(out,'pixel-'+width+'.png')});
  await lab.getByRole('group',{name:es?'Azimut de la luz':'Light azimuth'}).getByRole('button',{name:'−55°'}).click();await p.waitForFunction(()=>document.querySelector('[data-pixel-loaded]')?.dataset.pixelLoaded==='left');
  a=await get();assert.equal(a.pixelX,'420');assert.equal(a.pixelY,'120');assert.equal(await p.evaluate(()=>window.__pixelReads),after+2,'mask reused, pair refreshed');
  await box.getByRole('button',{name:es?'Cerrar inspector de píxeles':'Close pixel inspector',exact:true}).click();assert.equal(await box.locator('[data-pixel-loaded]').count(),0);assert.equal(await box.locator('canvas').count(),0);
  const layout=await box.evaluate(e=>({page:document.documentElement.scrollWidth-innerWidth,component:e.scrollWidth-e.clientWidth,controls:[...e.querySelectorAll('button')].map(b=>b.getBoundingClientRect().height)}));assert(layout.page<=1&&layout.component<=1);assert(layout.controls.every(n=>n>=44));assert.deepEqual(errors,[]);
  results.push({width,locale,readbacks:after-before,layout,heldout:true});await p.close();
 }
 await b.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));console.log(results);
})().catch(e=>{console.error(e);process.exit(1)});
