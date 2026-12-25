/* eslint-disable @typescript-eslint/no-require-imports -- optional browser fixture */
const {chromium}=require('playwright-core');const sp=require('@sparticuz/chromium');
const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const base=process.env.WIEL_TEST_URL||'http://127.0.0.1:3197';
const out=process.env.WIEL_TEST_OUT||'/tmp/portfolio-depth-proof';
const dollar=(s)=>Math.round(Number(s.replace(/[^0-9.]/g,''))*100);
(async()=>{
 fs.mkdirSync(out,{recursive:true});const executablePath=await sp.executablePath();const results=[];
 for(const [width,locale] of [[1280,'en'],[390,'es'],[320,'en']]){
  const b=await chromium.launch({executablePath,args:sp.args,headless:true});const p=await b.newPage({viewport:{width,height:1000},reducedMotion:'reduce',isMobile:width<500,deviceScaleFactor:1,hasTouch:width<500});const errors=[];p.on('pageerror',e=>errors.push(e.message));const es=locale==='es';
  await p.goto(base+'/'+locale+'/projects/wiel',{waitUntil:'domcontentloaded',timeout:45000});
  const sec=p.locator('[data-wiel-depth]');const plot=sec.locator('[data-depth-curve]');await sec.scrollIntoViewIfNeeded();assert.equal(await plot.count(),0);
  const toggle=sec.getByRole('button',{name:es?'Ver curva acumulada':'Show cumulative curve',exact:true});await toggle.click();await plot.waitFor();
  const size=sec.getByRole('slider',{name:es?'Unidades hipotéticas':'Hypothetical units'});
  const compare=async()=>{
   // use accessible label on the actual old consumption table, not class heuristics.
   const actual=await sec.locator('[aria-label="'+(es?'Detalle del consumo hipotético':'Hypothetical consumption detail')+'"] > div').evaluateAll(els=>els.slice(1).map(e=>Array.from(e.querySelectorAll('span,b')).map(x=>x.textContent)));
   assert.equal(actual.length,7);
   const filled=actual.reduce((a,r)=>a+Number(r[2]),0),notional=actual.reduce((a,r)=>a+dollar(r[0])*Number(r[2]),0);
   const displayed=await plot.locator('dd').allTextContents();assert.equal(dollar(displayed[1]),notional);
   assert.match(await plot.getByRole('img').getAttribute('aria-label'),new RegExp(es?filled+' de '+await size.inputValue():filled+' of '+await size.inputValue()));
   return {filled,notional,quantity:Number(await size.inputValue())};
  };
  await size.scrollIntoViewIfNeeded();await size.focus();await p.keyboard.press('End');const buy=await compare();assert.equal(buy.quantity,100);assert.equal(buy.filled,100);
  await plot.scrollIntoViewIfNeeded();await plot.screenshot({path:path.join(out,'curve-'+width+'.png')});
  await sec.getByRole('button',{name:es?'Vender':'Sell',exact:true}).click();const sell=await compare();assert.equal(sell.filled,100);
  await sec.getByRole('button',{name:es?'Comprar':'Buy',exact:true}).click();
  const check=sec.getByRole('checkbox');await check.check();const blocked=await compare();assert.equal(blocked.filled,0);assert.equal(blocked.notional,0);
  await check.uncheck();await size.focus();await p.keyboard.press('Home');const min=await compare();assert.equal(min.quantity,1);
  await sec.getByRole('button',{name:es?'Ocultar curva acumulada':'Hide cumulative curve',exact:true}).click();assert.equal(await plot.count(),0);
  const overflow=await sec.evaluate(el=>({page:document.documentElement.scrollWidth-innerWidth,component:el.scrollWidth-el.clientWidth}));assert.ok(overflow.page<=1&&overflow.component<=1,JSON.stringify(overflow));assert.equal(errors.length,0,errors.join(';'));
  results.push({width,locale,buy,sell,blocked,min,overflow,errors});await b.close();
 }
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));console.log(results);
})().catch(e=>{console.error(e);process.exit(1)});
