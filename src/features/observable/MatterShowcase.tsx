'use client';
import {useEffect,useRef,useState} from 'react';
import {Link} from '@/i18n/routing';
import type {CaseLocale} from './caseRegistry';
import {experimentHref} from './experimentDestination';
import s from './MatterShowcase.module.css';
const items=[
 {id:'capillary',name:{es:'Ondas',en:'Waves'},title:{es:'Una superficie en movimiento',en:'A surface in motion'},caption:{es:'Ondas capilares de 5 mm. La envolvente avanza más rápido que las crestas. Superficie calculada, óptica aproximada.',en:'5 mm capillary waves. The packet outruns the crests. Computed surface, approximate optics.'},metric:{es:'Velocidad de grupo',en:'Group speed'},value:{es:'44,81 cm/s',en:'44.81 cm/s'},poster:'/observable/capillary-wave/capillary.webp',width:768,height:480,anchor:'capillary-wave-lab',movie:'/observable/capillary-wave/capillary.mp4'},
 {id:'caustics',name:{es:'Cáusticas',en:'Caustics'},title:{es:'La luz se concentra bajo el agua',en:'Light concentrates beneath water'},caption:{es:'Mapa de irradiancia calculado sobre un receptor a 24 cm. Escala fija de 0–8×; no es una foto subacuática.',en:'Computed irradiance map on a receiver 24 cm below the surface. Fixed 0–8× scale; not an underwater photograph.'},metric:{es:'Percentil 95 de irradiancia',en:'95th percentile irradiance'},value:{es:'3,80×',en:'3.80×'},poster:'/observable/caustics/ripple-24cm.png',width:256,height:256,anchor:'caustic-lab',movie:null},
 {id:'brownian',name:{es:'Movimiento browniano',en:'Brownian motion'},title:{es:'Azar bajo una fuerza',en:'Random motion under a force'},caption:{es:'Difusión libre y confinamiento armónico de una partícula. Trayectorias simuladas, no microscopía experimental.',en:'Free diffusion and harmonic confinement of a particle. Simulated trajectories, not experimental microscopy.'},metric:{es:'Diámetro de la partícula',en:'Particle diameter'},value:{es:'1 μm',en:'1 μm'},poster:'/observable/brownian-trap/preview.webp',width:960,height:540,anchor:'brownian-trap-lab',movie:null},
] as const;
export function MatterShowcase({locale}:{locale:CaseLocale}){
 const es=locale==='es';const [index,setIndex]=useState(0),[active,setActive]=useState(false),[videoError,setVideoError]=useState(false),[imageError,setImageError]=useState(false);
 const root=useRef<HTMLElement>(null),video=useRef<HTMLVideoElement>(null),item=items[index];
 function release(){const v=video.current;if(v){v.pause();v.removeAttribute('src');v.load()}setActive(false)}
 function select(i:number){if(i===index)return;release();setVideoError(false);setImageError(false);setIndex(i)}
 function toggle(){if(active){release();return}const v=video.current;if(!v||!item.movie)return;setVideoError(false);setActive(true);v.src=item.movie;v.load();void v.play().catch(()=>{/* Native controls remain available if playback is blocked. */})}
 useEffect(()=>{const el=root.current;const media=video.current;if(!el)return;const stop=()=>{if(document.hidden)media?.pause()};const io=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{if(!entries[0]?.isIntersecting)media?.pause()});io?.observe(el);document.addEventListener('visibilitychange',stop);return()=>{io?.disconnect();document.removeEventListener('visibilitychange',stop);media?.pause()}},[index]);
 return <figure ref={root} className={s.showcase} data-matter-showcase data-showcase-active={item.id}>
  <div className={s.instrument}><span>MATTER / {es?'EXPERIMENTOS':'EXPERIMENTS'}</span><span>{es?'Evidencia calculada':'Computed evidence'}</span></div>
  <div className={s.media}>
   {!active&&!imageError&&(
     // Existing media retain their intrinsic dimensions and are loaded only for the selected exhibit.
     // eslint-disable-next-line @next/next/no-img-element
     <img key={item.id} src={item.poster} width={item.width} height={item.height} loading="lazy" decoding="async" alt={item.title[locale]+' · '+item.caption[locale]} onError={()=>setImageError(true)}/>
   )}
   {!active&&imageError&&<p role="status" className={s.unavailable}>{es?'Imagen no disponible. El experimento sigue disponible.':'Image unavailable. The experiment remains available.'}</p>}
   {item.movie&&<video ref={video} hidden={!active} controls={active} tabIndex={active?0:-1} aria-hidden={!active} playsInline preload="none" muted aria-label={es?'Simulación de ondas capilares a cámara lenta (sin audio)':'Slow-motion capillary wave simulation (no audio)'} onError={()=>{if(video.current?.getAttribute('src')){release();setVideoError(true)}}}/>}
   <span className={s.badge}>{item.movie?(es?'SUPERFICIE CALCULADA':'COMPUTED SURFACE'):(es?'MODELO NUMÉRICO':'NUMERICAL MODEL')}</span>
  </div>
  <div data-showcase-js className={s.select} role="group" aria-label={es?'Elegir experimento':'Choose experiment'}>{items.map((v,i)=><button type="button" key={v.id} aria-pressed={i===index} onClick={()=>select(i)}>{v.name[locale]}</button>)}</div>
  <figcaption className={s.caption}>
   <div className={s.finding} aria-live="polite"><div><strong>{item.title[locale]}</strong><p>{item.caption[locale]}</p></div><div className={s.metric}><small>{item.metric[locale]}</small><b>{item.value[locale]}</b></div></div>
   <div className={s.actions}>{item.movie&&<button type="button" data-showcase-js aria-pressed={active} onClick={toggle}><span aria-hidden="true">{active?'■':'▶︎'}</span>{active?(es?'Cerrar video':'Close video'):(es?'Reproducir 5 s':'Play 5 s')}</button>}<Link href={experimentHref('matter-engine',item.anchor)} prefetch={false}>{es?'Explorar experimento':'Explore experiment'} ↗</Link>{item.movie&&<small>{es?'0,5 s físicos · 10× lento':'0.5 physical seconds · 10× slower'}</small>}</div>
   {videoError&&<p role="status" className={s.unavailable}>{es?'Video no disponible. La imagen y el experimento siguen disponibles.':'Video unavailable. The image and experiment remain available.'}</p>}
  </figcaption>
  <noscript><style>{'[data-showcase-js]{display:none!important}'}</style><ul className={s.staticLinks}>{items.slice(1).map(v=><li key={v.id}><Link href={experimentHref('matter-engine',v.anchor)} prefetch={false}>{v.title[locale]} ↗</Link></li>)}</ul></noscript>
 </figure>
}
