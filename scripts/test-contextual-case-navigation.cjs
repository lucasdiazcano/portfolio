/* eslint-disable @typescript-eslint/no-require-imports -- local native browser proof */
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const base=process.env.JOURNEY_TEST_URL||'http://127.0.0.1:3310';
const out=process.env.JOURNEY_TEST_OUT||'/tmp/contextual-case-navigation';
const routes={'matter-engine':20,'spatial-asset-engine':14,'documentary-engine':9,wiel:7};
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'],headless:true});
 const result=[];
 for(const [route,total] of Object.entries(routes))for(const [width,locale,js] of [[1280,'en',true],[768,'en',true],[390,'es',true],[320,'en',false],[320,'es',true]]){
  const p=await browser.newPage({viewport:{width,height:900},javaScriptEnabled:js,reducedMotion:'reduce'}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));if(js)await p.addInitScript(()=>{if(location.protocol==='http:'||location.protocol==='https:')localStorage.setItem('observable.graphics','static')});
  const url=`${base}/${locale}/projects/${route}`;
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
  const data=await p.evaluate(()=>{
   const ids=[...document.querySelectorAll('#case-journey a')].map(a=>a.hash.slice(1));
   const rows=[...document.querySelectorAll('[data-case-section-nav]')].map(el=>({id:el.dataset.caseSectionNav,label:el.getAttribute('aria-label'),links:[...el.querySelectorAll('a')].map(a=>({href:a.getAttribute('href'),text:a.innerText,height:a.getBoundingClientRect().height,width:a.getBoundingClientRect().width})),overflow:el.scrollWidth-el.clientWidth,after:document.getElementById(el.dataset.caseSectionNav)?.compareDocumentPosition(el)&Node.DOCUMENT_POSITION_FOLLOWING}));
   return {ids,rows,overflow:document.documentElement.scrollWidth-innerWidth,targets:ids.map(id=>document.querySelectorAll('#'+CSS.escape(id)).length)};
  });
  assert.equal(data.ids.length,total);assert.equal(data.rows.length,total);assert.deepEqual(data.rows.map(r=>r.id),data.ids);
  assert(data.overflow<=1&&data.targets.every(x=>x===1),JSON.stringify(data));
  for(let i=0;i<total;i++){
   const row=data.rows[i],expected=[...(i>0?['#'+data.ids[i-1]]:[]),...(i+1<total?['#'+data.ids[i+1]]:[]),'#case-journey',`/${locale}/projects#experiment-index`];
   assert.deepEqual(row.links.map(l=>l.href),expected);assert(row.label&&row.after&&row.overflow<=1&&row.links.every(l=>l.height>=44&&l.width>30&&l.text.trim()),JSON.stringify(row));
  }
  const i=Math.floor(total/2),id=data.ids[i],next=data.ids[i+1];
  await p.goto(url+'#'+id,{waitUntil:'domcontentloaded'});
  await p.locator(`[data-case-section-nav="${id}"]`).scrollIntoViewIfNeeded();
  const row=p.locator(`[data-case-section-nav="${id}"]`);
  const link=row.locator(`a[href="#${next}"]`);await link.focus();await p.keyboard.press('Enter');
  await p.waitForFunction(next=>location.hash==='#'+next&&document.activeElement.id===next,next,{timeout:10000});
  const nextBox=await p.locator('#'+next).boundingBox();assert(nextBox&&nextBox.y>=0&&nextBox.y<900,JSON.stringify(nextBox));
  const unobscured=await p.evaluate(id=>{const e=document.getElementById(id),r=e.getBoundingClientRect(),x=Math.max(1,Math.min(innerWidth-1,r.left+Math.min(r.width/2,30))),y=Math.max(1,Math.min(innerHeight-1,r.top+Math.min(r.height/2,6)));const hit=document.elementFromPoint(x,y);return !!hit&&(hit===e||e.contains(hit));},next);
  assert(unobscured,`Focused target covered: ${route} ${locale} ${width} #${next}`);
  const nextRow=p.locator(`[data-case-section-nav="${next}"]`);await nextRow.locator('a[href="#case-journey"]').click();
  await p.waitForFunction(()=>location.hash==='#case-journey'&&document.activeElement.id==='case-journey',null,{timeout:10000});
  if(width===390||width===1280){await row.scrollIntoViewIfNeeded();await row.screenshot({path:path.join(out,`${route}-${locale}-${width}.png`)});}
  if(width===320&&js){await row.locator(`a[href="/${locale}/projects#experiment-index"]`).click();await p.waitForURL(`${base}/${locale}/projects#experiment-index`);assert.equal(await p.locator('#experiment-index').count(),1);}
  assert.equal(errors.length,0,errors.join(';'));
  result.push({route,width,locale,js,rows:data.rows.length,links:data.rows.reduce((a,b)=>a+b.links.length,0),overflow:data.overflow,focusY:nextBox.y});await p.close();
 }
 // Archive demos must not accidentally inherit detailed-case navigation.
 for(const locale of ['en','es']){const p=await browser.newPage({viewport:{width:390,height:900},javaScriptEnabled:false});await p.goto(`${base}/${locale}/projects`,{waitUntil:'domcontentloaded'});assert.equal(await p.locator('[data-case-section-nav]').count(),0);assert.equal(await p.locator('#experiment-index').count(),1);await p.close();}
 await browser.close();fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
})().catch(e=>{console.error(e);process.exit(1)});
