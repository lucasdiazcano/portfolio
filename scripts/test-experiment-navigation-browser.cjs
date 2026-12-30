/* eslint-disable @typescript-eslint/no-require-imports -- optional production browser witness */
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const fs=require('node:fs');
const path=require('node:path');
const base=process.env.NAV_TEST_URL||'http://127.0.0.1:3438';
const out=process.env.NAV_TEST_OUT||'/tmp/experiment-nav-browser';
const widths=[320,390,680,681,768,1080,1081,1440];
const labels={en:{short:'Experiments',long:'Explore experiments',summary:'Lab: experiments and independent worlds'},es:{short:'Experimentos',long:'Explorar experimentos',summary:'Lab: experimentos y mundos independientes'}};
async function geometry(page){
 return page.evaluate(()=>{
  const nav=document.querySelector('header nav[aria-label="Main navigation"],header nav[aria-label="Navegación principal"]');
  const chrome=nav.closest('header');
  const bounds=chrome.getBoundingClientRect();
  const targets=[...chrome.querySelectorAll('a,button,summary')].filter(e=>!e.className.includes('skip')&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').map(e=>{
   const r=e.getBoundingClientRect();return {label:e.textContent.trim(),x:r.x,y:r.y,w:r.width,h:r.height,r:r.right,b:r.bottom,scroll:e.scrollWidth,client:e.clientWidth};});
  const exp=nav.querySelector('a[href$="/projects#experiment-index"]').getAttribute('href');
  return {width:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,bounds:{x:bounds.x,r:bounds.right,y:bounds.y,b:bounds.bottom},targets,exp};
 });
}
function check(g){
 assert.ok(g.overflow<=1,JSON.stringify(g));
 for(const a of g.targets){assert.ok(a.x>=-1&&a.r<=g.width+1,JSON.stringify(a));assert.ok(a.scroll<=a.client+2,JSON.stringify(a));}
 for(let i=0;i<g.targets.length;i++)for(let j=i+1;j<g.targets.length;j++){
  const a=g.targets[i],b=g.targets[j];const w=Math.min(a.r,b.r)-Math.max(a.x,b.x),h=Math.min(a.b,b.b)-Math.max(a.y,b.y);
  assert.ok(w<=1||h<=1,`overlap ${JSON.stringify(a)}, ${JSON.stringify(b)}`);
 }
}
(async()=>{
 fs.mkdirSync(out,{recursive:true});const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-webgl']});const results=[];
 try{
 for(const locale of ['en','es'])for(const width of widths){
  const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`${base}/${locale}`,{waitUntil:'domcontentloaded'}); const nav=page.getByRole('navigation',{name:locale==='es'?'Navegación principal':'Main navigation'});await nav.waitFor();const mobile=width<=680;
  const summary=nav.locator('summary').filter({hasText:'Lab'});assert.equal(await summary.getAttribute('aria-label'),labels[locale].summary);const desktop=nav.getByRole('link',{name:labels[locale].short,exact:true});
  await (mobile?summary:desktop).waitFor({state:'visible'});assert.equal(await desktop.isVisible(),!mobile,`${locale} ${width} desktop`);assert.equal(await summary.isVisible(),mobile,`${locale} ${width} summary`);
  const initial=await geometry(page,false);check(initial);
  let menu;
  if(mobile){
   await summary.focus();await page.keyboard.press('Space');const first=nav.getByRole('link',{name:labels[locale].long,exact:true});await first.waitFor();assert.equal(await first.getAttribute('href'),`/${locale}/projects#experiment-index`);
   assert.equal(await nav.getByRole('link',{name:'CITY',exact:true}).count(),1);assert.equal(await nav.getByRole('link',{name:'PIP-BOY',exact:true}).count(),1);
   await page.keyboard.press('Tab');assert.equal(await first.evaluate(e=>document.activeElement===e),true);menu=await geometry(page,true);check(menu);
   for(const a of menu.targets.filter(x=>x.label.includes(labels[locale].long)||x.label==='CITY↗'||x.label==='PIP-BOY↗')) assert.ok(a.h>=44&&a.w>=44);
   await page.screenshot({path:path.join(out,`${locale}-${width}-open.png`),clip:{x:0,y:0,width,height:320}});
   await page.keyboard.press('Escape');assert.equal(await summary.evaluate(e=>document.activeElement===e&&!e.parentElement.open),true);
   await summary.press('Enter');await first.waitFor();await page.mouse.click(width/2,500);assert.equal(await first.isVisible(),false);
   await summary.press('Enter');await first.focus();await first.press('Enter');
  }else{
   assert.equal(await desktop.getAttribute('href'),`/${locale}/projects#experiment-index`);assert.equal(await nav.getByRole('link',{name:'CITY',exact:true}).count(),1);assert.equal(await nav.getByRole('link',{name:'PIP-BOY',exact:true}).count(),1);
   assert.ok((await desktop.boundingBox()).height>=44);await nav.locator('..').screenshot({path:path.join(out,`${locale}-${width}.png`)});await desktop.focus();await desktop.press('Enter');
  }
  await page.waitForURL(`**/${locale}/projects#experiment-index`);const index=page.locator('#experiment-index');await index.waitFor();await page.waitForFunction(()=>{const r=document.querySelector('#experiment-index').getBoundingClientRect();return r.top>=-1&&r.top<innerHeight&&r.bottom>0});
  await page.waitForFunction(()=>document.activeElement?.id==='experiment-index');const target=await index.evaluate(e=>({top:e.getBoundingClientRect().top,active:document.activeElement===e,tabindex:e.getAttribute('tabindex'),hash:location.hash,headerBottom:document.querySelector('main#portfolio-main').previousElementSibling.getBoundingClientRect().bottom}));
  assert.ok(target.top>=Math.max(0,target.headerBottom)-1,JSON.stringify(target));assert.equal(target.active,true,`${locale} ${width} target focus`);assert.equal(target.tabindex,'-1');assert.equal(target.hash,'#experiment-index');await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.querySelector('#experiment-index').contains(document.activeElement)),true);assert.equal(errors.length,0,errors.join('\n'));results.push({locale,width,initial,menu,target,errors});await ctx.close();
 }
 for(const locale of ['en','es'])for(const width of [320,1440]){
  const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});const page=await ctx.newPage();await page.goto(`${base}/${locale}/projects`);const nav=page.getByRole('navigation',{name:locale==='es'?'Navegación principal':'Main navigation'});
  if(width===320)await nav.locator('summary').filter({hasText:'Lab'}).press('Space');
  await nav.getByRole('link',{name:width===320?labels[locale].long:labels[locale].short,exact:true}).press('Enter');await page.waitForURL(`**/${locale}/projects#experiment-index`);await page.waitForFunction(()=>document.activeElement?.id==='experiment-index');
  await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.querySelector('#experiment-index').contains(document.activeElement)),true);results.push({locale,width,sameRoute:true,targetFocus:true,nextTabInside:true});await ctx.close();
 }
 for(const locale of ['en','es']){
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});const page=await ctx.newPage();await page.goto(`${base}/${locale}`);const nav=page.getByRole('navigation',{name:locale==='es'?'Navegación principal':'Main navigation'});
  await nav.locator('summary').filter({hasText:'Lab'}).tap();await nav.getByRole('link',{name:labels[locale].long,exact:true}).tap();await page.waitForURL(`**/${locale}/projects#experiment-index`);await page.waitForFunction(()=>document.activeElement?.id==='experiment-index');results.push({locale,width:390,touch:true,targetFocus:true});await ctx.close();
 }
 for(const locale of ['en','es'])for(const width of [320,1440]){
  const ctx=await browser.newContext({javaScriptEnabled:false,viewport:{width,height:900},reducedMotion:'reduce'});const page=await ctx.newPage();await page.goto(`${base}/${locale}`);const nav=page.getByRole('navigation',{name:locale==='es'?'Navegación principal':'Main navigation'});
  if(width===320)await nav.locator('summary').filter({hasText:'Lab'}).press('Space');
  await nav.getByRole('link',{name:width===320?labels[locale].long:labels[locale].short,exact:true}).press('Enter');await page.waitForURL(`**/${locale}/projects#experiment-index`);await page.locator('#experiment-index').waitFor();const active=await page.locator('#experiment-index').evaluate(e=>document.activeElement===e);assert.equal(active,true);results.push({locale,width,noJS:true,active});await ctx.close();
 }
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));console.log('PASS',results.length);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
