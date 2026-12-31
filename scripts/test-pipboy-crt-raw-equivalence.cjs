/* eslint-disable @typescript-eslint/no-require-imports -- actual resolved texture diagnostic */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs');
const base=process.env.PIPBOY_BASE||'http://127.0.0.1:3456',out=process.env.PIPBOY_CRT_RAW_OUT||'/tmp/pipboy-crt-raw';fs.mkdirSync(out,{recursive:true});
const launch=()=>chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
(async()=>{const rows=[];for(const [arm,label] of [['continuous','A1'],['cached','B1'],['cached','B2'],['continuous','A2']]){
 const browser=await launch();try{
  const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,reducedMotion:'reduce'});const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
   const G=window.WebGL2RenderingContext;let resolved=null,ctx=null,resolveCount=0;if(!G)return;
   const proto=G.prototype,blit=proto.blitFramebuffer;
   proto.blitFramebuffer=function(...args){
    const witness=args[0]===0&&args[1]===0&&args[2]===1024&&args[3]===696&&args[4]===0&&args[5]===0&&args[6]===1024&&args[7]===696&&(args[8]&this.COLOR_BUFFER_BIT)!==0;
    const target=witness?this.getParameter(this.DRAW_FRAMEBUFFER_BINDING):null;
    const result=blit.apply(this,args);if(witness&&target){ctx=this;resolved=target;resolveCount++;}return result;
   };
   window.__crtRawCount=()=>resolveCount;
   window.__crtRaw=async()=>{
    if(!ctx||!resolved)throw Error('no actual resolved CRT framebuffer');
    const g=ctx,prior=g.getParameter(g.READ_FRAMEBUFFER_BINDING);
    let raw,format,type;
    try{
     g.bindFramebuffer(g.READ_FRAMEBUFFER,resolved);
     if(g.checkFramebufferStatus(g.READ_FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('resolved framebuffer incomplete');
     format=g.getParameter(g.IMPLEMENTATION_COLOR_READ_FORMAT);type=g.getParameter(g.IMPLEMENTATION_COLOR_READ_TYPE);
     if(format!==g.RGBA||![g.FLOAT,g.HALF_FLOAT,g.UNSIGNED_BYTE].includes(type))throw Error('unexpected read format '+format+'/'+type);
     raw=type===g.FLOAT?new Float32Array(1024*696*4):type===g.HALF_FLOAT?new Uint16Array(1024*696*4):new Uint8Array(1024*696*4);
     g.readPixels(0,0,1024,696,format,type,raw);const err=g.getError();if(err!==g.NO_ERROR)throw Error('readPixels GL error '+err);
    }finally{g.bindFramebuffer(g.READ_FRAMEBUFFER,prior);}
    const bytes=new Uint8Array(raw.buffer),hash=await crypto.subtle.digest('SHA-256',bytes);
    let min=Infinity,max=-Infinity,sum=0;for(const x of raw){min=Math.min(min,x);max=Math.max(max,x);sum+=x;}
    // Preserve exact actual raw read for independent diagnosis, not inferred image.
    let content='';const step=0x8000;for(let i=0;i<bytes.length;i+=step)content+=String.fromCharCode(...bytes.subarray(i,i+step));
    return {sha:[...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join(''),bytes:bytes.length,format,type,min,max,mean:sum/raw.length,resolveCount,content:btoa(content)};
   };
  });
  await p.goto(base+'/es/pipboy?crtPass='+arm);const c=p.locator('canvas[data-fit-distance][data-screen-ready=true]');await c.waitFor({timeout:90000});
  const settle=async()=>p.evaluate(async cached=>{let prev=-1,steady=0;for(let i=0;i<50;i++){await new Promise(r=>requestAnimationFrame(r));const n=window.__crtRawCount();steady=(cached?n===prev:n>prev)?steady+1:0;prev=n;if(n>0&&steady>=6)return n;}throw Error('no stable CRT resolve')},arm==='cached');
  await settle();
  async function read(name){const result=await p.evaluate(()=>window.__crtRaw());fs.writeFileSync(out+'/'+label+'-'+name+'.raw',Buffer.from(result.content,'base64'));delete result.content;rows.push({arm,label,name,...result});console.log('RAW',label,name,result.sha,result.resolveCount,result.format,result.type);}
  await read('initial');await p.screenshot({path:out+'/'+label+'-initial.png',timeout:90000});
  // Return selected record to the same state after actual successful paints.
  await c.focus();await p.keyboard.press('s');await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.terminalIndex==='1');await settle();await read('selected1');
  await p.keyboard.press('w');await p.waitForFunction(()=>document.querySelector('canvas')?.dataset.terminalIndex==='0');await settle();await read('restored0');
  await p.mouse.move(2,2);await p.screenshot({path:out+'/'+label+'-restored0.png',timeout:90000});assert.deepEqual(errors,[]);await p.close();
 }finally{await browser.close();fs.writeFileSync(out+'/results.json',JSON.stringify(rows,null,2));}
}
})().catch(e=>{console.error(e);process.exit(1)});
