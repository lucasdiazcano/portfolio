import fs from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const { chromium }=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const dir=process.env.PRISMA_LAB_DIR||'/tmp/phase-lab';
(async()=>{
  const b=await chromium.launch({executablePath:process.env.OBS_BROWSER_BINARY,args:['--no-sandbox','--no-zygote','--single-process','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const p=await b.newPage();
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error'&&/shader|WebGL|GL_INVALID/i.test(m.text()))errors.push(m.text())});
    await p.goto(pathToFileURL(dir+'/index.html').href)
    await p.waitForFunction(()=>typeof window.drawPrismaPhase==='function');
    const logs=[];
    const render=async(o,name)=>{
      const r=await p.evaluate(o=>({info:window.drawPrismaPhase(o),src:window.prismaCanvas.toDataURL()}),o);
      if(name)fs.writeFileSync(`${dir}/${name}.png`,Buffer.from(r.src.split(',')[1],'base64'));
      logs.push({params:o,...r.info});
    };
    for(const quality of [1,0]){
      for(let state=0;state<20;state++){
        const id=String(state).padStart(2,'0');
        const common={quality,state,w:234,h:256};
        await render(common,`q${quality}-${id}-hold`);
        for(const progress of [.26,.50,.74]) await render({...common,progress},`q${quality}-${id}-${Math.round(progress*100)}`);
      }
    }
    for(const transmit of [false,true])await render({state:0,transmit,w:440,h:540},`optics-${transmit}`);
    await render({state:0,transmit:false,w:560,h:610,alpha:true},'poster');
    await render({state:0,quality:0,transmit:false,w:462,h:640,alpha:true},'poster-narrow');
        // Six cuts of intact native motion, including the wrap. Each excerpt
    // retains a hold, the full transformation, and the new settled form.
    for(const [clip,state] of [0,3,7,11,15,19].entries()){
      for(let i=0;i<45;i++){
        const progress=Math.max(0,Math.min(1,(i-10)/26));
        await render({state,progress,w:420,h:480,yaw:.31+.16*Math.sin(i/32),transmit:state<4},
          `motion-${String(clip*45+i).padStart(3,'0')}`);
      }
    }
    for(const transmit of [false,true]){
      const r=await p.evaluate(v=>window.auditPrismaScissor(v),transmit);
      if(r.targetSamples!==Number(transmit))throw Error('Wrong transmission prepass count');
      fs.writeFileSync(`${dir}/scissor-${transmit}.png`,Buffer.from(r.src.split(',')[1],'base64'));
    }
    fs.writeFileSync(dir+'/report.json',JSON.stringify({logs,errors},null,2));
    if(errors.length)throw Error(errors.join('\n'));
    console.log(logs.length,'browser frames', errors.length,'shader errors');
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
