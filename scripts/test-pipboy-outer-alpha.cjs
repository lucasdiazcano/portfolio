/* eslint-disable @typescript-eslint/no-require-imports -- effective actual compositor foreground mask */
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),sharp=require('sharp');
const base=process.env.PIPBOY_BASE||'http://127.0.0.1:3456',out=process.env.PIPBOY_OUTER_OUT||'/tmp/pipboy-h-v3-native';fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await chromium.launch({headless:true,executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const rows=[];try{
const all=[['en',1440,900,false],['es',390,844,true],['en',320,640,true]],arm=process.env.PIPBOY_OUTER_ARM;
for(const [locale,w,h,touch] of (arm==='desktop'?all.slice(0,1):arm==='mobile'?all.slice(1):all)){
 const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:1,reducedMotion:'reduce',hasTouch:touch}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'/'+locale+'/pipboy');const c=p.locator('canvas[data-fit-distance][data-screen-ready=true]');await c.waitFor({timeout:90000});
 const geometry=await c.evaluate(e=>({stage:document.querySelector('[data-pipboy-stage]').getBoundingClientRect().toJSON(),fit:e.dataset.fitDistance,position:e.dataset.viewPosition,target:e.dataset.viewTarget,bounds:e.dataset.deviceBounds}));
 const prefix=out+'/'+locale+'-'+w;
 // Keep the live Canvas and scene unchanged. Suppress only scenic CSS and
 // ordinary root backgrounds, with the same physical viewport and pose.
 await p.evaluate(()=>{const plate=document.querySelector('[data-pipboy-wasteland]'),stage=document.querySelector('[data-pipboy-stage]');plate.style.visibility='hidden';for(const e of [document.documentElement,document.body,stage,stage.parentElement])e.style.setProperty('background','transparent','important')});
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const alpha=prefix+'-alpha.png';await p.screenshot({path:alpha,omitBackground:true,timeout:90000});
 const {data,info}=await sharp(alpha).ensureAlpha().raw().toBuffer({resolveWithObject:true});const y0=Math.ceil(geometry.stage.top),y1=Math.floor(geometry.stage.bottom);let zero=0,opaque=0,outside=0;
 for(let y=y0;y<y1;y++)for(let x=0;x<w;x++){const a=data[(y*info.width+x)*4+3];if(a===0)zero++;if(a>=250)opaque++;if(x<Math.floor(w*.04)&&a===0)outside++}
 let method='transparent';
 if(zero< w*(y1-y0)*.03||opaque<1000||outside<10){
  method='black-white';
  for(const [name,color] of [['black','#000'],['white','#fff']]){
   await p.evaluate(color=>{const stage=document.querySelector('[data-pipboy-stage]');stage.style.setProperty('background',color,'important')},color);
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   await p.screenshot({path:prefix+'-alpha-'+name+'.png',timeout:90000});
  }
 }
 assert.deepEqual(errors,[]);rows.push({locale,w,h,touch,geometry,method,zero,opaque,outside,errors});console.log('ALPHA',locale,w,method,zero,opaque,outside);await p.close();
}
}finally{await b.close();fs.writeFileSync(out+'/alpha-results.json',JSON.stringify(rows,null,2));}})().catch(e=>{console.error(e);process.exit(1)});
