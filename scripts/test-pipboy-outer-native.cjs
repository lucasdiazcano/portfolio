/* eslint-disable @typescript-eslint/no-require-imports -- native stage evidence */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),sharp=require('sharp');
const base=process.env.PIPBOY_BASE||'http://127.0.0.1:3456',out=process.env.PIPBOY_OUTER_OUT||'/tmp/pipboy-outer-native';fs.mkdirSync(out,{recursive:true});
(async()=>{const browser=await chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const rows=[],alphaRows=[];try{
const all=[['en',1440,900,false],['es',390,844,true],['en',320,640,true],['es',768,680,false],['en',820,720,false]],arm=process.env.PIPBOY_OUTER_ARM;
for(const [locale,width,height,touch] of ((arm==='desktop'||arm==='dayGrade')?all.slice(0,1):arm==='mobile'?all.slice(1):arm==='tablet'?all.filter(r=>r[1]===768):all)){
 const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce',hasTouch:touch}),errors=[],external=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(base))external.push(r.url())});
 await p.goto(base+'/'+locale+'/pipboy');const c=p.locator('canvas[data-fit-distance][data-screen-ready=true]');await c.waitFor({timeout:60000});
 const geometry=await p.evaluate(()=>{const h=document.querySelector('header[aria-label]'),stage=document.querySelector('[data-pipboy-stage]'),rect=e=>e.getBoundingClientRect().toJSON();return {header:rect(h),stage:rect(stage),controls:[...h.querySelectorAll('button,a,input'),...document.querySelectorAll('button[aria-label="Toggle theme"]')].map(e=>{const r=rect(e);return {label:e.getAttribute('aria-label')||e.innerText,tag:e.tagName,rect:r,hit:e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}}),body:[document.documentElement.scrollWidth,document.documentElement.scrollHeight]};});
 assert(geometry.body[0]<=width&&geometry.body[1]<=height);
 assert(await p.locator('[data-pipboy-wasteland]').count()===1);assert.equal(await p.locator('[data-pipboy-wasteland]').getAttribute('aria-hidden'),'true');
 const image=await p.evaluate(async()=>{const img=new Image();img.src='/pipboy/mojave-wasteland.webp';await img.decode();return [img.naturalWidth,img.naturalHeight]});assert.deepEqual(image,[1672,941]);
 if(width<=390||width===768)assert(geometry.header.height<=210,geometry.header.height);
 for(const v of geometry.controls){assert(v.hit,v.label);assert(v.rect.left>=0&&v.rect.right<=width+.01&&v.rect.bottom<=geometry.stage.top+.01);if(v.tag!=='INPUT'){assert(v.rect.width>=44&&v.rect.height>=44,v)}}
 for(let i=0;i<geometry.controls.length;i++)for(let j=i+1;j<geometry.controls.length;j++){const a=geometry.controls[i].rect,b=geometry.controls[j].rect;assert(Math.min(a.right,b.right)-Math.max(a.left,b.left)<.1||Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)<.1);}
 const backLink=p.getByRole('link',{name:'← PORTFOLIO',exact:true});await backLink.focus();
 const flow=[];for(let i=0;i<9;i++){await p.keyboard.press('Tab');flow.push(await p.evaluate(()=>{const e=document.activeElement;return e?.getAttribute('aria-label')||e?.textContent?.trim()}));}
 const expectedFlow=locale==='es'?['Recentrar dispositivo','Pantalla: enfocar','Ajustes de pantalla','LLUVIA NO','ALBA','DÍA','OCASO','NOCHE','Seleccionar hora del día']:['Reset view','Screen: focus','Display settings','RAIN OFF','DAWN','DAY','SUNSET','NIGHT','Select time of day'];
 assert.deepEqual(flow,expectedFlow);
 if(width===768||width===820){if(arm==='tablet')await p.screenshot({path:`${out}/${locale}-${width}-tablet.png`,timeout:90000});assert.deepEqual(errors,[]);assert.deepEqual(external,[]);rows.push({locale,width,height,touch,geometry,flow,breakpointOnly:true,errors,external});console.log('BREAKPOINT PASS',locale,width,geometry.header.height);await p.close();continue;}
 const button=name=>p.getByRole('button',{name,exact:true});
 const night=button(locale==='es'?'NOCHE':'NIGHT'),day=button(locale==='es'?'DÍA':'DAY'),focus=button(locale==='es'?'Pantalla: enfocar':'Screen: focus'),reset=button(locale==='es'?'Recentrar dispositivo':'Reset view'),rain=p.getByRole('button',{name:locale==='es'?/^LLUVIA (NO|SÍ)$/:/^RAIN (ON|OFF)$/});
 async function waitBackground(index){await p.waitForFunction(i=>{const layers=[...document.querySelectorAll('div.transition-opacity.duration-1000')];return layers.length===4&&layers.every((el,j)=>Math.abs(+getComputedStyle(el).opacity-(j===i?1:0))<.002);},index,{timeout:30000})}
 async function shot(name){await p.waitForTimeout(400);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await p.screenshot({path:`${out}/${locale}-${width}-${name}.png`,timeout:90000});}
 await day.click();await waitBackground(1);await shot('day');
 if(arm==='dayGrade'){
  await night.focus();await p.keyboard.press('Enter');await waitBackground(3);await shot('night');
  await c.evaluate(e=>e.style.visibility='hidden');await day.click();await waitBackground(1);await p.screenshot({path:`${out}/${locale}-${width}-day-background.png`,timeout:90000});
  await night.click();await waitBackground(3);await p.screenshot({path:`${out}/${locale}-${width}-night-background.png`,timeout:90000});
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);rows.push({locale,width,height,touch,geometry,flow,gradeOnly:true,errors,external});console.log('GRADE PASS',locale,width);await p.close();continue;
 }
 await night.focus();await p.keyboard.press('Enter');assert.equal(await night.getAttribute('aria-pressed'),'true');await waitBackground(3);await shot('night');
 const slider=p.getByRole('slider',{name:locale==='es'?'Seleccionar hora del día':'Select time of day'});await slider.focus();await p.keyboard.press('Home');await waitBackground(0);assert.equal(await slider.inputValue(),'0');await p.keyboard.press('End');await waitBackground(3);assert.equal(await slider.inputValue(),'3');
 await rain.focus();await p.keyboard.press('Space');assert.equal(await rain.getAttribute('aria-pressed'),'true');await p.keyboard.press('Enter');assert.equal(await rain.getAttribute('aria-pressed'),'false');
 await focus.click();await p.waitForFunction(()=>document.querySelector('canvas[data-view-mode]')?.dataset.viewMode==='screen');assert.equal(await focus.getAttribute('aria-pressed'),'true');await shot('focused-night');
 await day.click();await waitBackground(1);await shot('focused-day');
 await reset.click();await p.waitForFunction(()=>document.querySelector('canvas[data-view-mode]')?.dataset.viewMode==='device');assert.equal(await focus.getAttribute('aria-pressed'),'false');
 // Measure actual foreground alpha in the same live page/pose, changing only
 // CSS scenic/background layers; not material/geometry or physical lighting.
 const alphaGeometry=await c.evaluate(e=>({stage:document.querySelector('[data-pipboy-stage]').getBoundingClientRect().toJSON(),fit:e.dataset.fitDistance,position:e.dataset.viewPosition,target:e.dataset.viewTarget,bounds:e.dataset.deviceBounds}));
 const prefix=`${out}/${locale}-${width}`;
 await p.evaluate(()=>{const plate=document.querySelector('[data-pipboy-wasteland]'),stage=document.querySelector('[data-pipboy-stage]');window.__outerMaskCss={plate,visibility:plate.style.visibility,entries:[document.documentElement,document.body,stage,stage.parentElement].map(e=>[e,e.style.getPropertyValue('background'),e.style.getPropertyPriority('background')])};plate.style.visibility='hidden';for(const [e] of window.__outerMaskCss.entries)e.style.setProperty('background','transparent','important')});
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 await p.screenshot({path:prefix+'-alpha.png',omitBackground:true,timeout:90000});
 const {data,info}=await sharp(prefix+'-alpha.png').ensureAlpha().raw().toBuffer({resolveWithObject:true});const y0=Math.ceil(alphaGeometry.stage.top),y1=Math.floor(alphaGeometry.stage.bottom);let zero=0,opaque=0,outside=0;
 for(let y=y0;y<y1;y++)for(let x=0;x<width;x++){const a=data[(y*info.width+x)*4+3];if(a===0)zero++;if(a>=250)opaque++;if(x<Math.floor(width*.04)&&a===0)outside++}
 let method='transparent';
 if(zero<width*(y1-y0)*.03||opaque<1000||outside<10){
  method='black-white';for(const [name,color] of [['black','#000'],['white','#fff']]){
   await p.evaluate(color=>document.querySelector('[data-pipboy-stage]').style.setProperty('background',color,'important'),color);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await p.screenshot({path:prefix+'-alpha-'+name+'.png',timeout:90000});
  }
 }
 await p.evaluate(()=>{const state=window.__outerMaskCss;state.plate.style.visibility=state.visibility;for(const [e,value,priority] of state.entries){if(value)e.style.setProperty('background',value,priority);else e.style.removeProperty('background')}delete window.__outerMaskCss});
 alphaRows.push({locale,w:width,h:height,touch,geometry:alphaGeometry,method,zero,opaque,outside,errors:[]});
 // Capture all visible states before hiding canvas once; avoid software compositor
 // reactivation after visibility toggles. Static image/grade/geometry stay registered.
 await c.evaluate(e=>e.style.visibility='hidden');
 await day.click();await waitBackground(1);await p.screenshot({path:`${out}/${locale}-${width}-day-background.png`,timeout:90000});
 await night.click();await waitBackground(3);await p.screenshot({path:`${out}/${locale}-${width}-night-background.png`,timeout:90000});
 const back=p.getByRole('link',{name:'← PORTFOLIO',exact:true});assert.equal(await back.getAttribute('href'),'/'+locale);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);rows.push({locale,width,height,touch,geometry,flow,errors,external});console.log('PASS',locale,width,geometry.header.height);await p.close();
}
}finally{await browser.close();fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));fs.writeFileSync(out+'/alpha-results.json',JSON.stringify(alphaRows,null,2));}})().catch(e=>{console.error(e);process.exit(1)});
