/* eslint-disable @typescript-eslint/no-require-imports -- browser witness */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.SWEEP_TEST_URL||'http://127.0.0.1:3220',out=process.env.SWEEP_TEST_OUT||'/tmp/wiel-sweep-proof';
fs.mkdirSync(out,{recursive:true});
const asks=[[10000,6],[10005,8],[10010,7],[10020,5]];
const oracle=(q,cap,step)=>{const filled=asks.slice(0,step).flatMap(([p,n])=>Array(n).fill(p)).filter(p=>cap===null||p<=cap).slice(0,q);return {filled:filled.length,remaining:q-filled.length,notional:filled.reduce((a,b)=>a+b,0),levels:asks.map(([p,n])=>({p,used:filled.filter(x=>x===p).length,remaining:n-filled.filter(x=>x===p).length}))}};
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});let rows=[];
 for(const [width,locale] of [[1280,'en'],[768,'es'],[390,'es'],[320,'en']]){
  const es=locale==='es',p=await b.newPage({viewport:{width,height:950},reducedMotion:'reduce',isMobile:width<500,hasTouch:width<500,deviceScaleFactor:1}),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.addInitScript(()=>localStorage.setItem('observable.graphics','static'));
  await p.goto(`${base}/${locale}/projects/wiel#depth-counterfactual`,{waitUntil:'domcontentloaded'});
  const sec=p.locator('#depth-counterfactual');await sec.waitFor();const range=sec.getByRole('slider'),sel=sec.getByRole('combobox');
  async function check(q,cap,step){
   assert.equal(await sec.getAttribute('data-sweep-step'),String(step));assert.equal(await sec.getAttribute('data-sweep-quantity'),String(q));assert.equal(await sec.getAttribute('data-sweep-limit'),String(cap));
   for(const [branch,c] of [['market',null],['limit',cap]]){
    const el=sec.locator(`[data-sweep-branch="${branch}"]`),exp=oracle(q,c,step);
    assert.equal(+await el.getAttribute('data-sweep-filled'),exp.filled);assert.equal(+await el.getAttribute('data-sweep-remaining'),exp.remaining);assert.equal(+await el.getAttribute('data-sweep-notional'),exp.notional);
    for(const l of exp.levels){const r=el.locator(`[data-sweep-price="${l.p}"]`);assert.equal(+await r.getAttribute('data-sweep-used'),l.used);assert.equal(+await r.getAttribute('data-sweep-resting'),l.remaining);}
   }
  }
  await check(18,10005,4);
  await range.focus();await p.keyboard.press('ArrowRight');await check(19,10005,4);
  for(const [q,cap] of [[1,10000],[18,10005],[24,10010],[30,10020],[30,10000]]){
   await range.fill(String(q));await sel.selectOption(String(cap));await check(q,cap,4);
   await sec.getByRole('button',{name:es?'Reiniciar':'Reset',exact:true}).click();await check(q,cap,0);
   for(let step=1;step<=4;step++){await sec.getByRole('button',{name:es?'Siguiente nivel':'Next level',exact:true}).click();await check(q,cap,step);}
  }
  await range.fill('18');await sel.selectOption('10005');await check(18,10005,4);
  const layout=await sec.evaluate(e=>({page:document.documentElement.scrollWidth-innerWidth,component:e.scrollWidth-e.clientWidth,targets:[...e.querySelectorAll('button,input,select')].map(b=>b.getBoundingClientRect().height),canvas:e.querySelectorAll('canvas').length}));
  assert(layout.page<=1&&layout.component<=1&&layout.canvas===0&&layout.targets.every(n=>n>=44),JSON.stringify(layout));assert.equal(errs.length,0,errs.join(';'));
  const rect=await sec.boundingBox();await p.setViewportSize({width,height:Math.ceil(rect.height)+140});await sec.evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));await p.waitForTimeout(300);const box=await sec.boundingBox();
  await p.screenshot({path:`${out}/${width}-${locale}.png`,clip:{x:Math.max(0,Math.floor(box.x)),y:Math.max(0,Math.floor(box.y)),width:Math.floor(box.width),height:Math.floor(box.height)},animations:'disabled'});
  if(width===1280){const bb=await sec.locator('[data-sweep-branch="market"]').boundingBox(),bb2=await sec.locator('[data-sweep-branch="limit"]').boundingBox();await p.screenshot({path:`${out}/branches.png`,clip:{x:Math.floor(bb.x),y:Math.floor(bb.y),width:Math.floor(bb2.x+bb2.width-bb.x),height:Math.floor(Math.min(bb.height,bb2.height))},animations:'disabled'});}
  rows.push({width,locale,layout});await p.close();
 }
 const no=await b.newPage({viewport:{width:390,height:950},javaScriptEnabled:false});await no.goto(`${base}/es/projects/wiel#depth-counterfactual`,{waitUntil:'domcontentloaded'});const ns=no.locator('#depth-counterfactual');assert.equal(await ns.locator('button:visible,input:visible,select:visible').count(),0);assert.equal(await ns.locator('[data-sweep-branch="market"]').getAttribute('data-sweep-filled'),'18');await no.close();
 await b.close();fs.writeFileSync(`${out}/results.json`,JSON.stringify(rows,null,2));console.log(rows);
})().catch(e=>{console.error(e);process.exit(1)});
