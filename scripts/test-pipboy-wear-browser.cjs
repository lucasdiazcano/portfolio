/* eslint-disable @typescript-eslint/no-require-imports -- native WebGL witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.PIPBOY_FOCUS_URL||'http://127.0.0.1:3456',out=process.env.PIPBOY_WEAR_OUT||'/tmp/pipboy-wear-browser';fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const results=[];
try{for(const [width,height] of [[1440,900],[390,844]]){
 const p=await b.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce'}),errors=[],shaderErrors=[],external=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error'&&/shader|webglprogram|validate_status/i.test(e.text()))shaderErrors.push(e.text())});p.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(base))external.push(r.url())});
 try{
  await p.goto(`${base}/en/pipboy`);const c=p.locator('canvas[data-fit-distance][data-screen-ready="true"]');await c.waitFor({timeout:45000});
  await c.focus();await p.keyboard.press('e');await p.waitForFunction(()=>document.querySelector('canvas[data-terminal-tab]').dataset.terminalTab==='PROJECTS');await p.waitForTimeout(900);
  const data=await c.evaluate(e=>({...e.dataset,rect:e.getBoundingClientRect().toJSON()}));assert.deepEqual([+data.deviceMeshes,+data.deviceInstances,+data.deviceTriangles],[42,57,17928]);
  const center=p.getByRole('button',{name:'Reset view',exact:true}),day=p.getByRole('button',{name:'DAY',exact:true}),night=p.getByRole('button',{name:'NIGHT',exact:true}),focus=p.getByRole('button',{name:'Screen: focus',exact:true});
  const frames={};
  // CSS opacity transitions can finish after wall-clock sleeps under software rendering.
  async function waitBackground(index){await p.waitForFunction(index=>{const layers=[...document.querySelectorAll('div.transition-opacity.duration-1000')];return layers.length===4&&layers.every((el,i)=>Math.abs(+getComputedStyle(el).opacity-(i===index?1:0))<.001&&Number(el.style.opacity)===(i===index?1:0));},index,{timeout:30000})}
  async function capture(label,orbit=false){await p.waitForTimeout(700);frames[label]=await c.evaluate((e,orbit)=>({position:orbit?e.dataset.orbitEndPosition:e.dataset.viewPosition,target:e.dataset.viewTarget,tab:e.dataset.terminalTab,index:e.dataset.terminalIndex,mode:e.dataset.viewMode,layout:e.dataset.terminalLayout}),orbit);await p.screenshot({path:`${out}/${width}-${label}.png`});}
  async function drag(sign){const r=await c.boundingBox(),x=r.x+r.width*.78,y=r.y+r.height*.5;const dx=Math.min(100,r.width*.2)*sign;await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+dx,y+22,{steps:6});await p.mouse.up();await p.waitForTimeout(350);}
  if(process.env.PIPBOY_WEAR_STABLE_NIGHT_ONLY==='1'){await night.click();await waitBackground(3);await capture('night-front');assert.deepEqual(errors,[]);assert.deepEqual(shaderErrors,[]);assert.deepEqual(external,[]);results.push({width,height,data,frames,errors,shaderErrors,external});console.log('PASS stable night',width);continue;}
  await capture('day-front');await drag(-1);await capture('day-oblique-left',true);await center.click();await p.waitForTimeout(350);await drag(1);await capture('day-oblique-right',true);await center.click();await night.click();await waitBackground(3);await capture('night-front');await drag(-1);await capture('night-oblique-left',true);await center.click();await day.click();await waitBackground(1);await focus.click();await p.waitForFunction(()=>document.querySelector('canvas[data-view-mode]').dataset.viewMode==='screen');await capture('focus');
  assert.deepEqual(errors,[]);assert.deepEqual(shaderErrors,[]);assert.deepEqual(external,[]);results.push({width,height,data,frames,errors,shaderErrors,external});console.log('PASS',width);
 }catch(e){await p.screenshot({path:`${out}/${width}-failure.png`}).catch(()=>{});console.log('FAIL',width,e.message,errors,shaderErrors);throw e;}finally{await p.close();}
}}finally{await b.close();fs.writeFileSync(out+'/results.json',JSON.stringify(results,null,2));}})().catch(e=>{console.error(e);process.exit(1)});
