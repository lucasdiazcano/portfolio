/* eslint-disable @typescript-eslint/no-require-imports -- real explicit local route witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),{instrument,frames}=require('../pipboy-demand/probe.cjs');
const base=process.env.LAB_BASE||'http://127.0.0.1:3456',out=process.env.LAB_VISIT_OUT||'/tmp/pipboy-lab-visits';fs.mkdirSync(out,{recursive:true});const rows=[],save=()=>fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2)),ids=['documentary-engine','wiel','matter-engine','spatial-asset-engine'],vw=4.18*3.3/2.24,vh=4.18;
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 for(const [locale,w,h] of [['en',1440,900],['es',390,844]])for(let j=0;j<ids.length;j++){
  const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:1,reducedMotion:'reduce',hasTouch:w<1000}),row={locale,w,id:ids[j],errors:[],external:[],visits:[]};rows.push(row);let source=true;p.on('pageerror',e=>row.errors.push(e.message));p.on('request',r=>{if(source&&/^https?:/.test(r.url())&&!r.url().startsWith(base))row.external.push(r.url());});
  try{
   await instrument(p);
   await p.goto(base+'/'+locale+'/pipboy?pipboyLab=detail',{waitUntil:'domcontentloaded'});const c=p.locator('canvas[data-screen-ready=true][data-fit-distance][data-mojave-ready=true]');await c.waitFor({timeout:120000});
   const key=async(k)=>{await c.focus();await p.keyboard.press(k);};await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.terminalProjectCount==='7'&&document.querySelector('canvas')?.dataset.pipboyFrameloop==='demand');await key('e');await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.terminalTab==='PROJECTS');await p.waitForTimeout(250);console.log('VISIT SOURCE READY',locale,ids[j]);
   for(let i=1;i<=j+3;i++){await key('s');await p.waitForFunction(k=>+document.querySelector('canvas')?.dataset.terminalIndex===k,i);}
   await key('Enter');await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.terminalDetail==='true');assert.equal(await c.getAttribute('data-terminal-project-id'),'lab-'+ids[j]);
   // All four actual destinations in each language; alternate explicit action.
   const path='/'+locale+'/projects/'+ids[j],link=p.getByRole('link',{name:locale==='es'?'Visitar proyecto del laboratorio':'Visit laboratory project'});assert.equal(await link.getAttribute('href'),path);
   const transition=p.waitForResponse(r=>r.url()===base+path&&r.request().isNavigationRequest(),{timeout:120000});p.on('framenavigated',f=>{if(f===p.mainFrame()&&f.url()===base+path){row.visits.push(f.url());source=false;}});
   if(j===0){row.method='keyboard-L';await key('l');}
   else if(j===1){row.method='semantic-link';await link.focus();await p.keyboard.press('Enter');}
   else{
    row.method=w<1000?'focused-touch':'focused-ray';await p.getByRole('button',{name:locale==='es'?'Pantalla: enfocar':'Screen: focus',exact:true}).click();await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.viewMode==='screen');const ds=await c.evaluate(e=>({rect:e.getBoundingClientRect().toJSON(),d:+e.dataset.fitDistance,size:e.dataset.focusScreenSize.split(',').map(Number)})),s=ds.rect.height/(2*Math.tan(Math.PI/8)*ds.d),x=w<1000?1.67:1.43,y=w<1000?1.54:-1.46,a=ds.rect.x+ds.rect.width/2+x/vw*ds.size[0]*s,b=ds.rect.y+ds.rect.height/2-y/vh*ds.size[1]*s;
    if(w<1000)await p.touchscreen.tap(a,b);else await p.mouse.click(a,b);
   }
   const response=await transition;assert.equal(response.status(),200);await p.waitForURL(base+path,{timeout:120000});await p.waitForLoadState('domcontentloaded');assert.deepEqual(row.visits,[base+path]);row.status=response.status();row.final=p.url();await p.screenshot({path:`${out}/${locale}-${ids[j]}.png`,timeout:60000});
   await p.goBack({waitUntil:'domcontentloaded'});await p.waitForURL(base+'/'+locale+'/pipboy?pipboyLab=detail');await c.waitFor({timeout:120000});row.returned=p.url();assert.deepEqual(row.errors,[]);assert.deepEqual(row.external,[]);row.pass=true;save();console.log('ACTUAL VISIT',locale,ids[j],row.method);
  }catch(e){row.failure=String(e);row.page=p.url();row.canvas=await p.locator('canvas').first().evaluate(e=>({...e.dataset})).catch(()=>null);await p.screenshot({path:`${out}/${locale}-${ids[j]}-FAIL.png`,timeout:30000}).catch(()=>{});throw e;}finally{save();await p.close();}
 }
}finally{await b.close();save();}})().catch(e=>{console.error(e);process.exitCode=1});
