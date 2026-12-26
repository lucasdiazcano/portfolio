'use client';
import {useEffect,useRef,useState} from 'react';
import type {CaseLocale} from './caseRegistry';
import {capsFor,dryPixels,paintCaps,prepareCaps,paintPreparedCaps,type PreparedCaps} from './condensationOptics';
import s from './CondensationSpecimen.module.css';
import {Link} from '@/i18n/routing';
export function CondensationSpecimen({locale}:{locale:CaseLocale}){
 const es=locale==='es',surface=useRef<HTMLCanvasElement>(null),stage=useRef<HTMLDivElement>(null),model=useRef({lightX:0,lightY:0,wet:1,playing:true,dirty:true}),[playing,setPlaying]=useState(true),[wet,setWet]=useState(true);
 const [reduced,setReduced]=useState(false);
 useEffect(()=>{
  const canvas=surface.current,region=stage.current;if(!canvas||!region)return;
  const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)return;
  const media=matchMedia('(prefers-reduced-motion: reduce)');let visible=false,active=!document.hidden,raf=0,last=0,elapsed=0,drawn=0;
  let cached:{time:number;wet:number;caps:PreparedCaps|null}|null=null;let cacheBuilds=0;
  let size=0,base:Uint8ClampedArray<ArrayBufferLike>,output:ImageData,caps:ReturnType<typeof capsFor>;
  const resize=()=>{const w=Math.max(240,Math.min(760,Math.round(region.getBoundingClientRect().width))),h=Math.round(w*9/16);if(w===size)return;cached=null;size=w;canvas.width=w;canvas.height=h;base=dryPixels(w,h);output=ctx.createImageData(w,h);caps=capsFor(w,h);model.current.dirty=true;};
  const paint=()=>{if(!size)resize();if(!base||!output||!caps)return;const start=performance.now();const m=model.current;let path='live';
   if(m.playing&&!media.matches){cached=null;paintCaps(output.data,base,canvas.width,canvas.height,caps,elapsed,m.lightX,m.lightY,m.wet);}
   else if(m.wet===0){cached=null;output.data.set(base);path='dry';}
   else{
    if(!cached||cached.time!==elapsed||cached.wet!==m.wet){cached={time:elapsed,wet:m.wet,caps:prepareCaps(canvas.width,canvas.height,caps,elapsed,m.wet)};cacheBuilds++;}
    if(cached.caps){paintPreparedCaps(output.data,base,cached.caps,m.lightX,m.lightY);path='cached';}
    else paintCaps(output.data,base,canvas.width,canvas.height,caps,elapsed,m.lightX,m.lightY,m.wet);
   }
   canvas.dataset.opticPath=path;canvas.dataset.cacheBuilds=String(cacheBuilds);canvas.dataset.cacheBytes=String(cached?.caps?.allocatedBytes??0);ctx.putImageData(output,0,0);canvas.dataset.ready='true';canvas.dataset.frames=String(++drawn);canvas.dataset.paintMs=(performance.now()-start).toFixed(2);canvas.dataset.droplets=String(caps.length);model.current.dirty=false;};
  const tick=(now:number)=>{
   raf=0;if(!visible||!active)return;
   if(!last)last=now;
   if(now-last>=55){if(model.current.playing&&!media.matches)elapsed+=Math.min(.12,(now-last)/1000);last=now;if(model.current.playing&&!media.matches||model.current.dirty)paint()}
   if(visible&&active&&((model.current.playing&&!media.matches)||model.current.dirty))raf=requestAnimationFrame(tick);
  };
  const wake=()=>{if(visible&&active&&!raf){last=0;raf=requestAnimationFrame(tick)}};
  const release=()=>{cached=null;canvas.dataset.cacheBytes='0';};
  const visibility=()=>{active=!document.hidden;if(!active){release();if(raf)cancelAnimationFrame(raf);raf=0}else wake()};
  const motion=()=>{setReduced(media.matches);if(media.matches){model.current.playing=false;setPlaying(false)}model.current.dirty=true;wake()};
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting&&entry.intersectionRatio>=.5;if(!visible){release();if(raf)cancelAnimationFrame(raf);raf=0}else{resize();model.current.dirty=true;wake()}},{threshold:[0,.5]});
  const ro=new ResizeObserver(()=>{if(visible){resize();wake()}});observer.observe(region);ro.observe(region);
  const change=()=>wake();
  region.addEventListener('condensation-change',change);document.addEventListener('visibilitychange',visibility);media.addEventListener('change',motion);motion();
  return()=>{if(raf)cancelAnimationFrame(raf);observer.disconnect();ro.disconnect();region.removeEventListener('condensation-change',change);document.removeEventListener('visibilitychange',visibility);media.removeEventListener('change',motion)};
 },[]);
 const wake=()=>{model.current.dirty=true;stage.current?.dispatchEvent(new Event('condensation-change'))};
 const light=(x:number,y:number)=>{model.current.lightX=x;model.current.lightY=y;wake()};
 return <section id="condensation-specimen" className={s.specimen} aria-labelledby="condensation-title" tabIndex={-1}>
  <div className={s.label}><span>MATTER ENGINE / 01</span><span>{es?'EXPERIMENTO ÓPTICO':'OPTICAL EXPERIMENT'}</span></div>
  <div className={s.body}>
   <div ref={stage} className={s.pane} onPointerMove={e=>{if(e.pointerType==='touch')return;const r=e.currentTarget.getBoundingClientRect();light(2*(e.clientX-r.left)/r.width-1,2*(e.clientY-r.top)/r.height-1)}} onPointerUp={e=>{if(e.pointerType!=='touch')return;const r=e.currentTarget.getBoundingClientRect();light(2*(e.clientX-r.left)/r.width-1,2*(e.clientY-r.top)/r.height-1)}} onPointerLeave={e=>{if(e.pointerType!=='touch')light(0,0)}}>
    {/* A real default frame produced by this same analytic renderer is the fallback. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src="/observable/condensation-specimen.webp" width={760} height={428} alt={es?'Gotas transparentes sobre vidrio con luz azul y ámbar.':'Transparent drops on glass with blue and amber lighting.'}/>
    <canvas ref={surface} aria-hidden="true" width={760} height={428}/>
    <span className={s.reticle} aria-hidden="true">H₂O / n 1.333</span>
   </div>
   <div className={s.copy}>
    <p className={s.kicker}>{es?'CAMBIO DE FASE':'PHASE CHANGE'}</p>
    <h2 id="condensation-title">{es?'El agua que no se veía.':'Water, made visible.'}</h2>
    <p>{es?'El vapor se convierte en pequeñas lentes sobre el vidrio. Cada gota de esta escena refracta una fuente de luz y refleja otra.':'Vapor becomes tiny lenses on glass. Every drop in this scene refracts a background light and reflects another.'}</p>
    <p className={s.note}>{es?'Pasá el mouse, tocá el vidrio o usá las flechas para mover la luz. Crecimiento procedural inspirado en difusión, no una simulación completa de condensación.':'Move the pointer, tap the glass or use arrow keys to move the light. Diffusion-inspired procedural growth, not a full condensation simulation.'}</p>
    <div className={s.controls} data-condensation-control>
     <button type="button" aria-pressed={wet} onClick={()=>{const next=!wet;setWet(next);model.current.wet=next?1:0;wake()}}>{wet?(es?'Vidrio seco':'Dry glass'):(es?'Condensar':'Condense')}</button>
     <button type="button" aria-pressed={playing} disabled={reduced} onClick={()=>{setPlaying(!playing);model.current.playing=!playing;wake()}}>{playing?(es?'Pausa':'Pause'):(es?'Animar':'Animate')}</button>
     <button type="button" onClick={()=>light(0,0)} onKeyDown={e=>{const m=model.current,delta=.28;if(e.key==='ArrowLeft'){e.preventDefault();light(Math.max(-1,m.lightX-delta),m.lightY)}else if(e.key==='ArrowRight'){e.preventDefault();light(Math.min(1,m.lightX+delta),m.lightY)}else if(e.key==='ArrowUp'){e.preventDefault();light(m.lightX,Math.max(-1,m.lightY-delta))}else if(e.key==='ArrowDown'){e.preventDefault();light(m.lightX,Math.min(1,m.lightY+delta))}}}>{es?'Luz · flechas':'Light · arrows'}</button>
    </div>
    <noscript><style>{'#condensation-specimen [data-condensation-control]{display:none!important}'}</style></noscript>
    <Link href="/projects/matter-engine" className={s.more}>{es?'Explorar Matter Engine':'Explore Matter Engine'} ↗</Link>
   </div>
  </div>
 </section>;
}
