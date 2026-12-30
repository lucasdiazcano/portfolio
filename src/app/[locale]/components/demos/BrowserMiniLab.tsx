'use client';
import {useEffect,useRef,useState} from 'react';
import {miniPlan,paintMiniFrame,type MiniPlan,type Layout} from '@/features/observable/browserMiniFilm';
import {browserFilmSupport,exportBrowserFilm} from '@/features/observable/browserFilmExport';
import styles from './BrowserMiniLab.module.css';

export function BrowserMiniLab({locale}:{locale:'es'|'en'}){
 const es=locale==='es';const [prompt,setPrompt]=useState(es?'¿Por qué los dos grises parecen distintos?':'Why do two gray patches look different?');
 const [layout,setLayout]=useState<Layout>('wide');const [variation,setVariation]=useState(.8);
 const [plan,setPlan]=useState<MiniPlan|null>(null);const [frame,setFrame]=useState(0);const [playing,setPlaying]=useState(false);
 const [message,setMessage]=useState('');const [support,setSupport]=useState<'pending'|'yes'|'no'>('pending');const [busy,setBusy]=useState(false);const [progress,setProgress]=useState(0);const [url,setUrl]=useState('');
 const canvas=useRef<HTMLCanvasElement>(null);const source=useRef<HTMLImageElement|null>(null);const ready=useRef(false);const aborted=useRef<AbortController|null>(null);const oldURL=useRef('');const frameRef=useRef(0);
 const cleanPrompt=(s:string)=>s.replace(/^¿/,'').replace(/\?$/,'?');
 let thermalInput=false,mirageInput=false;try{const topic=miniPlan(cleanPrompt(prompt),layout,variation).topic;thermalInput=topic==='thermal';mirageInput=topic==='mirage'}catch{/* Unsupported prompts stay unprepared. */}
 const examples=es?['¿Por qué los dos grises parecen distintos?','¿Cómo enfoca una lente?','¿Por qué la luz forma franjas?','¿Qué es el movimiento browniano?','¿Por qué se propaga el calor?','¿Por qué parece mojado el asfalto caliente?']:['Why do two gray patches look different?','How does a lens focus light?','Why does light make fringes?','What is Brownian motion?','Why does heat spread?','Why do hot roads look wet?'];
 function revoke(){if(oldURL.current){URL.revokeObjectURL(oldURL.current);oldURL.current='';}setUrl('');}
 useEffect(()=>()=>{aborted.current?.abort();if(oldURL.current)URL.revokeObjectURL(oldURL.current)},[]);
 useEffect(()=>{if(!plan||!canvas.current)return;let alive=true;const c=canvas.current;ready.current=false;source.current=null;
 const start=(pic:HTMLImageElement|null)=>{if(!alive)return;source.current=pic;ready.current=true;paintMiniFrame(c,plan,pic,0);browserFilmSupport(c).then(s=>{if(alive)setSupport(s.supported?'yes':'no')}).catch(()=>{if(alive)setSupport('no')});};
 if(plan.topic==='perception'||plan.topic==='brownian'){const pic=new Image();pic.onload=()=>start(pic);pic.onerror=()=>{if(alive)setMessage(es?'No se pudo cargar la imagen de referencia.':'The public reference image could not be loaded.')};pic.src=plan.topic==='perception'?'/observable/perception-context/checker-132.png':'/observable/brownian-trap/focus-atlas.png';}else start(null);
 return()=>{alive=false;source.current=null;ready.current=false;}},[plan,es]);
 useEffect(()=>{if(!plan||!playing||busy)return;let raf=0;const start=performance.now(),initial=frameRef.current;function tick(now:number){if(!canvas.current||!ready.current||!plan)return;const f=Math.min(1439,initial+Math.floor((now-start)*24/1000));if(frameRef.current!==f){frameRef.current=f;paintMiniFrame(canvas.current,plan,source.current,f);setFrame(f);}if(f<1439)raf=requestAnimationFrame(tick);else setPlaying(false)}raf=requestAnimationFrame(tick);return()=>cancelAnimationFrame(raf)},[plan,playing,busy]);
 function prepare(){
  if(busy)return;
  setPlaying(false);setMessage('');revoke();frameRef.current=0;ready.current=false;setFrame(0);setSupport('pending');
  try {setPlan(miniPlan(cleanPrompt(prompt),layout,variation));}catch{setPlan(null);setMessage(es?'Tema no disponible en este laboratorio. Probá una de las seis preguntas de ejemplo.':'This topic is not supported in this lab. Try one of the six example questions.');}
 }
 function seek(f:number){if(!plan||!canvas.current||!ready.current)return;setPlaying(false);frameRef.current=f;setFrame(f);paintMiniFrame(canvas.current,plan,source.current,f);}
 async function save(){
  if(!plan||!canvas.current||!ready.current||busy||support!=='yes')return;
  setPlaying(false);setBusy(true);setProgress(0);setFrame(0);frameRef.current=0;setMessage('');revoke();const controller=new AbortController();aborted.current=controller;const c=canvas.current,pic=source.current,recipe=plan;
  try{const result=await exportBrowserFilm({canvas:c,paint:f=>paintMiniFrame(c,recipe,pic,f),signal:controller.signal,onProgress:(done)=>{if(done%12===0||done===1440)setProgress(done)}});const link=URL.createObjectURL(result.blob);oldURL.current=link;setUrl(link);setMessage(es?'Video generado en este dispositivo.':'Video generated on this device.');}
  catch{setMessage(controller.signal.aborted?(es?'Exportación cancelada.':'Export cancelled.'):(es?'No se pudo exportar con este navegador.':'Could not export on this browser.'));}
  finally{aborted.current=null;setBusy(false);frameRef.current=0;setFrame(0);paintMiniFrame(c,recipe,pic,0);}
 }
 return <section id="browser-mini-lab" tabIndex={-1} data-case-stop className={styles.lab} aria-labelledby="mini-lab-title">
  <header className={styles.head}><p className={styles.kicker}>{es?'PROTOTIPO INTERACTIVO / PROCESAMIENTO LOCAL':'INTERACTIVE PROTOTYPE / ON-DEVICE PROCESSING'}</p><h2 id="mini-lab-title">{es?'Creá tu minidocumental visual.':'Create your visual mini documentary.'}</h2><p>{es?'Experimentá con un minuto de animación científica generado en tu propio navegador. Por ahora hay seis temas revisados. No se conecta al motor privado ni genera narración.':'Create one minute of scientific animation in your own browser. Six reviewed subjects are currently available. This does not connect to the private engine or generate narration.'}</p></header>
  <div className={styles.grid}><div className={styles.controls}>
   <label htmlFor="mini-question">{es?'¿Qué querés entender?':'What do you want to understand?'}</label><div className={styles.chips}>{examples.map((x,i)=><button type="button" disabled={busy} key={x} onClick={()=>setPrompt(x)}>{(es?['Percepción','Enfoque óptico','Interferencia','Movimiento browniano','Conducción térmica','Espejismo térmico']:['Perception','Optical focus','Interference','Brownian motion','Heat conduction','Thermal mirage'])[i]}</button>)}</div>
   <textarea id="mini-question" maxLength={180} value={prompt} disabled={busy} onChange={e=>setPrompt(e.target.value)}/>
   <label htmlFor="mini-layout">{es?'Formato':'Format'}</label><select id="mini-layout" value={layout} disabled={busy} onChange={e=>setLayout(e.target.value as Layout)}><option value="wide">16:9</option><option value="vertical">9:16</option></select>
   <label htmlFor="mini-variation">{thermalInput?(es?'Difusividad térmica':'Thermal diffusivity'):mirageInput?(es?'Temperatura máxima del suelo':'Maximum ground temperature'):(es?'Variación visual':'Visual variation')} <output>{thermalInput?(0.8+0.4*variation).toFixed(2)+' × 10⁻⁵ m²/s':mirageInput?(60+10*variation).toFixed(1)+'°C':Math.round(variation*100)+'%'}</output></label><input id="mini-variation" type="range" min="0" max="1" step=".05" value={variation} disabled={busy} onChange={e=>setVariation(Number(e.target.value))}/>
   <button type="button" className={styles.primary} disabled={busy} onClick={prepare}>{es?'Preparar documental':'Prepare documentary'}</button>
   <p className={styles.small}>{es?'Sin enviar el prompt a un servidor. Narrativa revisada, animación calculada al instante. No es generación abierta con IA.':'No prompt sent to a server. Reviewed narrative, newly calculated animation. Not open-ended AI generation.'}</p>
  </div><div className={styles.viewer}>
   {!plan?<div className={styles.placeholder}><div aria-hidden="true" className={styles.orbit}>01:00</div><p>{es?'Seis escenas · 24 fps · visual sin audio':'Six scenes · 24 fps · silent visuals'}</p></div>:<>
    <div className={styles.viewport}><canvas ref={canvas} width={plan.layout==='wide'?960:540} height={plan.layout==='wide'?540:960} aria-label={es?'Vista previa de las animaciones calculadas':'Preview of computed animations'}/></div>
    <label className={styles.scrub} htmlFor="mini-time">{es?'Tiempo':'Time'} <output>{((busy?progress:frame)/24).toFixed(1)} / 60 s</output></label><input id="mini-time" type="range" min="0" max="1439" value={frame} disabled={busy} onChange={e=>seek(Number(e.target.value))}/>
    <div className={styles.actions}><button type="button" disabled={busy} onClick={()=>{if(frameRef.current>=1439)seek(0);setPlaying(x=>!x)}}>{playing?(es?'Pausar':'Pause'):(es?'Reproducir':'Play')}</button>
    <button type="button" disabled={busy||support!=='yes'} onClick={save}>{es?'Crear archivo WebM':'Create WebM file'}</button>
    {busy&&<button type="button" onClick={()=>aborted.current?.abort()}>{es?'Cancelar':'Cancel'}</button>}</div>
    <p className={styles.small}>{support==='pending'?(es?'Comprobando exportación…':'Checking export…'):support==='no'?(es?'La vista previa funciona, pero este navegador no dispone del codificador compatible.':'Preview works, but this browser lacks a compatible encoder.'):(es?'Exportación local; el tiempo depende de tu dispositivo.':'Local export; time depends on your device.')}</p>
    {busy&&<div className={styles.progress}><progress max={1440} value={progress}/><span>{progress} / 1440 {es?'cuadros codificados':'encoded frames'}</span></div>}
    {url&&<a className={styles.download} href={url} download={'documentary-lab-'+plan.topic+'.webm'}>{es?'Descargar video generado':'Download generated video'} ↓</a>}
    <ol className={styles.beats}>{plan.beats.map(([title],i)=><li key={title}><button disabled={busy} type="button" aria-pressed={Math.min(5,Math.floor((busy?progress:frame)/240))===i} onClick={()=>seek(i*240)}><span>{i*10}s</span>{title}</button></li>)}</ol>
    <a className={styles.source} href={plan.source} target="_blank" rel="noopener noreferrer">{es?'Fuente científica':'Scientific source'} ↗</a>
    {plan.sources&&<div className={styles.chips}>{plan.sources.map(item=><a key={item.url} className={styles.source} href={item.url} target="_blank" rel="noopener noreferrer">{item.title} ↗</a>)}</div>}
   </>}</div></div><p role="status" className={styles.status}>{message}</p>
 </section>
}
