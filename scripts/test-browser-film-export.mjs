import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const src=fs.readFileSync(new URL('../src/features/observable/browserFilmExport.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ESNext}}).outputText;
const mod=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
assert.equal(mod.BROWSER_FILM_FRAMES,1440);
assert.equal(mod.filmTimestamp(0),0);assert.equal(mod.filmTimestamp(1),41667);assert.equal(mod.filmTimestamp(1440),60e6);
for(let i=0;i<1440;i++)assert([41666,41667].includes(mod.filmTimestamp(i+1)-mod.filmTimestamp(i)));
for(const n of [-1,1441,.5,NaN])assert.throws(()=>mod.filmTimestamp(n));
const packets=Array.from({length:1440},(_,i)=>({timestamp:mod.filmTimestamp(i),key:i%48===0,data:new Uint8Array([i%256,42])}));
const blob=mod.muxBrowserFilm(640,360,'vp8',packets);
assert.equal(blob.type,'video/webm');
const bytes=new Uint8Array(await blob.arrayBuffer());
function readVint(a,o,marker=true){
 let len=1;while(!(a[o]&(1<<(8-len)))){len++;assert(len<=8)}
 let n=marker?a[o]&((1<<(8-len))-1):a[o];
 for(let i=1;i<len;i++)n=n*256+a[o+i];
 return [n,len];
}
function list(a,start,end){
 const rows=[];for(let o=start;o<end;){const [id,k]=readVint(a,o,false),[size,m]=readVint(a,o+k);const b=o+k+m;assert(b+size<=end);rows.push({id,start:o,p:b,end:b+size});o=b+size;}return rows
}
function val(row){let n=0;for(let i=row.p;i<row.end;i++)n=n*256+bytes[i];return n;}
const root=list(bytes,0,bytes.length);assert.deepEqual(root.map(x=>x.id),[0x1a45dfa3,0x18538067]);
const seg=root[1],children=list(bytes,seg.p,seg.end);
const clusters=children.filter(x=>x.id===0x1f43b675);assert.equal(clusters.length,1440);
for(let i=0;i<clusters.length;i++){const c=list(bytes,clusters[i].p,clusters[i].end);assert.deepEqual(c.map(x=>x.id),[0xe7,0xa3]);assert.equal(val(c[0]),mod.filmTimestamp(i));assert.deepEqual([...bytes.slice(c[1].p,c[1].p+4)],[0x81,0,0,i%48===0?0x80:0]);}
const cues=children.find(x=>x.id===0x1c53bb6b);
const cuePoints=list(bytes,cues.p,cues.end);assert.equal(cuePoints.length,30);
for(let i=0;i<30;i++){const [t,b]=list(bytes,cuePoints[i].p,cuePoints[i].end);assert.equal(val(t),mod.filmTimestamp(i*48));const [,p]=list(bytes,b.p,b.end);assert.equal(val(p),clusters[i*48].start-seg.p);}
const seek=children[0];const seeks=list(bytes,seek.p,seek.end);
for(const s of seeks){const [id,pos]=list(bytes,s.p,s.end);assert.equal(children.find(x=>x.id===val(id)).start-seg.p,val(pos));}
const info=list(bytes,children[1].p,children[1].end);
assert.equal(val(info[0]),1000);assert.equal(new DataView(bytes.buffer).getFloat64(info[1].p),60e6);
for(const invalid of [packets.slice(0,-1),packets.map((x,i)=>i===25?{...x,timestamp:0}:x),packets.map((x,i)=>i===0?{...x,key:false}:x)])assert.throws(()=>mod.muxBrowserFilm(640,360,'vp8',invalid));
assert.throws(()=>mod.muxBrowserFilm(640,361,'vp8',packets));
console.log('PASS EBML source clock, duration, 1440 clusters, 30 keyframe cue offsets, seek index and rejects.');
// Optional real browser acceptance. Writes artifacts to explicitly local directory.
if(process.argv[2]){
 const path=await import('node:path');const root=path.resolve(process.argv[2]);
 const dimensions=process.argv[3]??'640x360';assert(['640x360','360x640','960x540','540x960'].includes(dimensions));const [width,height]=dimensions.split('x').map(Number);
 const {chromium}=require('playwright-core');const packed=require('@sparticuz/chromium');
 fs.mkdirSync(root,{recursive:true});fs.writeFileSync(path.join(root,'browserFilmExport.mjs'),compiled);
 fs.writeFileSync(path.join(root,'index.html'),`<canvas id="c" width="${width}" height="${height}"></canvas><script type="module">import * as lab from "./browserFilmExport.mjs";window.lab=lab;</script>`);
 const browser=await chromium.launch({executablePath:await packed.executablePath(),headless:true,args:[...packed.args,'--allow-file-access-from-files']});
 try{
  const page=await browser.newPage({viewport:{width:800,height:500}});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('file://'+root+'/index.html');await page.waitForFunction(()=>!!window.lab);
  if(process.argv[4]==='vp9') await page.evaluate(()=>{
   // Exercise true VP9 fallback by suppressing only the VP8 capability result.
   const native=VideoEncoder.isConfigSupported.bind(VideoEncoder);
   VideoEncoder.isConfigSupported=cfg=>cfg.codec==='vp8'?Promise.resolve({supported:false,config:cfg}):native(cfg);
  });
  const support=await page.evaluate(async()=>window.lab.browserFilmSupport(document.querySelector('#c')));
  console.log('support',support);
  if(!support.supported){fs.writeFileSync(path.join(root,'result.json'),JSON.stringify({support,errors},null,2));process.exitCode=2;}
  else{
   const res=await page.evaluate(async()=>{
    const canvas=document.querySelector('#c'),ctx=canvas.getContext('2d'),progress=[],controller=new AbortController();
    const paint=(i,t)=>{ctx.fillStyle='#081326';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#87dbff';ctx.beginPath();ctx.arc(canvas.width/2+canvas.width*.31*Math.cos(t*.8),canvas.height/2+canvas.height*.25*Math.sin(t*.8),18,0,Math.PI*2);ctx.fill();ctx.fillStyle='#fff';ctx.font='24px sans-serif';ctx.fillText(i+' / '+t.toFixed(3),20,40);};
    let cancelled=false,cancelCount=0;
    try{await window.lab.exportBrowserFilm({canvas,paint,signal:controller.signal,onProgress:n=>{cancelCount=n;if(n===17)controller.abort();}})}catch(e){cancelled=e.name==='AbortError'}
    const start=performance.now();const result=await window.lab.exportBrowserFilm({canvas,paint,onProgress:(n,total)=>progress.push([n,total])});
    const elapsedMs=performance.now()-start;
    const video=document.createElement('video');video.src=URL.createObjectURL(result.blob);video.muted=true;video.preload='auto';document.body.append(video);
    await new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=()=>reject(Error('Video metadata: '+video.error?.message));setTimeout(()=>reject(Error('Metadata timeout')),7000)});
    const duration=video.duration;
    await new Promise((resolve,reject)=>{video.onseeked=resolve;video.currentTime=42.125;setTimeout(()=>reject(Error('Seek timeout')),7000)});
    const seek=video.currentTime;
    const array=Array.from(new Uint8Array(await result.blob.arrayBuffer()));
    URL.revokeObjectURL(video.src);
    return {array,frameCount:result.frameCount,codec:result.codec,duration,seek,elapsedMs,progress,cancelled,cancelCount};
   });
   const {array,...result}=res;assert.equal(result.frameCount,1440);assert.equal(result.duration,60);assert(Math.abs(result.seek-42.125)<.05);assert(result.cancelled);assert.equal(result.cancelCount,17);
   assert.equal(result.progress.length,1440);for(let i=0;i<1440;i++)assert.deepEqual(result.progress[i],[i+1,1440]);
   fs.writeFileSync(path.join(root,'actual.webm'),Buffer.from(array));
   fs.writeFileSync(path.join(root,'result.json'),JSON.stringify({...result,progressSamples:[result.progress[0],result.progress[719],result.progress[1439]],progress:undefined,errors},null,2));
   const target=path.join(root,'actual.webm');
   const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_packets','-show_format','-show_entries','stream=codec_name,codec_type,width,height,r_frame_rate,avg_frame_rate,time_base:format=duration:packet=pts,duration,flags','-of','json',target],{encoding:'utf8'}));
   assert.equal(probe.streams.length,1);const stream=probe.streams[0];
   assert.equal(stream.codec_name,result.codec);assert.equal(stream.codec_type,'video');assert.equal(stream.width,width);assert.equal(stream.height,height);
   assert.equal(stream.time_base,'1/1000000');assert.equal(stream.avg_frame_rate,'24/1');assert.equal(probe.format.duration,'60.000000');
   assert.equal(probe.packets.length,1440);for(let i=0;i<1440;i++)assert.equal(probe.packets[i].pts,mod.filmTimestamp(i));
   const md5=execFileSync('ffmpeg',['-v','error','-threads','1','-i',target,'-map','0:v:0','-f','framemd5','-'],{encoding:'utf8'}).split('\n').filter(x=>x&&!x.startsWith('#')).map(x=>x.split(',').at(-1)?.trim());
   assert.equal(md5.length,1440);assert.equal(new Set(md5).size,1440);
   fs.writeFileSync(path.join(root,'ffprobe-test.json'),JSON.stringify({stream,format:probe.format,packets:probe.packets.length,uniqueDecoded:new Set(md5).size},null,2));
   console.log('PASS real browser encoding, metadata, seek, cancellation, physical packet clock and decode',result.codec,result.elapsedMs);
  }
 }finally{await browser.close()}
}
