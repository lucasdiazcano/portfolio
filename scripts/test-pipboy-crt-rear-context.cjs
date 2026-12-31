/* eslint-disable @typescript-eslint/no-require-imports -- actual rear pose context diagnostic */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.PIPBOY_BASE||'http://127.0.0.1:3456',out=process.env.PIPBOY_CRT_REAR_OUT||'/tmp/pipboy-crt-rear';fs.mkdirSync(out,{recursive:true});
(async()=>{const browser=await chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const rows=[];try{
 for(const [arm,label] of [['continuous','A1'],['continuous','A2'],['cached','B1'],['continuous','A3']]){
  const p=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1,reducedMotion:'reduce'}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(base+'/en/pipboy?crtPass='+arm);
  const c=p.locator('canvas[data-fit-distance][data-screen-ready=true]');await c.waitFor({timeout:90000});await p.getByRole('button',{name:'Reset view',exact:true}).click();
  const box=await c.boundingBox();await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();await p.mouse.move(box.x+box.width/2+box.height/2,box.y+box.height/2,{steps:10});await p.mouse.up();
  await p.waitForFunction(()=>{const a=document.querySelector('canvas')?.dataset.orbitEndPosition;return a&&Number(a.split(',')[2])<0});
  await p.mouse.move(2,2);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const pose=await c.evaluate(e=>({orbit:e.dataset.orbitEndPosition,target:e.dataset.viewTarget,view:e.dataset.viewPosition,fit:e.dataset.fitDistance,rect:e.getBoundingClientRect().toJSON()}));
  await p.screenshot({path:out+'/'+label+'.png',timeout:90000});await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await p.screenshot({path:out+'/'+label+'-again.png',timeout:90000});
  assert.deepEqual(errors,[]);rows.push({arm,label,pose});await p.close();console.log('REAR',label,pose.orbit);
 }
}finally{await browser.close();fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));}})().catch(e=>{console.error(e);process.exit(1)});
