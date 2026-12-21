import fs from 'node:fs';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const dir=process.env.MATTER_LAB_DIR||'/tmp/matter-lab';
const browser=await chromium.launch({executablePath:process.env.OBS_BROWSER_BINARY,
 args:['--no-sandbox','--no-zygote','--single-process','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await browser.newPage(),errors=[],logs=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error'&&/WebGL|shader|GL_INVALID/i.test(m.text()))errors.push(m.text())});
 await p.goto(pathToFileURL(dir+'/index.html').href);
 await p.waitForFunction(()=>typeof window.paintMatter==='function');
 async function paint(t,q,w,h,alpha,yaw,name){
  const r=await p.evaluate(args=>({metrics:window.paintMatter(...args),src:document.querySelector('canvas').toDataURL()}),[t,q,w,h,alpha,yaw]);
  logs.push({t,q,w,h,...r.metrics});
  if(name)fs.writeFileSync(dir+'/'+name+'.png',Buffer.from(r.src.split(',')[1],'base64'));
 }
 const checkpoints=[.55,2.95,3.49,4.68,6.91,8.82,11.04,12.12,14.52,15.68];
 for(const q of [1,0])for(let i=0;i<checkpoints.length;i++)await paint(checkpoints[i],q,q?540:380,q?430:460,false,.16,`q${q}-${i}`);
 await paint(.55,1,720,630,true,.16,'poster');
 await paint(.55,0,540,650,true,.16,'poster-phone');
 if(!process.env.MATTER_STILLS_ONLY){
  for(let i=0;i<380;i++)await paint(i/24,1,420,336,false,.14,`vf-${String(i).padStart(3,'0')}`);
 }
 fs.writeFileSync(dir+'/report.json',JSON.stringify({logs,errors},null,2));if(errors.length)throw Error(errors.join('\n'));
 console.log(logs.length,'browser captures, no GPU errors');
}finally{await browser.close()}
