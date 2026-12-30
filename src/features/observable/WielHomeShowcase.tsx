'use client';
import {useEffect,useRef,useState} from 'react';
import {Link} from '@/i18n/routing';
import type {CaseLocale} from './caseRegistry';
import s from './WielHomeShowcase.module.css';
import { wielDemoMoments as chapters } from './wielDemoMoments';
const fmt=(t:number)=>`${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}`;
export function WielHomeShowcase({locale}:{locale:CaseLocale}){
 const es=locale==='es';const [index,setIndex]=useState(0),[active,setActive]=useState(false),[failed,setFailed]=useState(false),[imageError,setImageError]=useState(false);
 const chapter=chapters[index],video=useRef<HTMLVideoElement>(null),root=useRef<HTMLElement>(null);
 const poster=`/observable/wiel-home/${chapter.id}.webp`;
 function release(){const v=video.current;if(v){v.pause();v.removeAttribute('src');v.load()}setActive(false)}
 function choose(i:number){if(i===index)return;release();setFailed(false);setImageError(false);setIndex(i)}
 function open(){if(active){release();return}setFailed(false);setActive(true)}
 useEffect(()=>{const v=video.current,el=root.current;if(!active||!v||!el)return;v.pause();const hide=()=>{if(document.hidden)v.pause()};const io=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{if(!entries[0]?.isIntersecting)v.pause()});io?.observe(v);document.addEventListener('visibilitychange',hide);return()=>{v.pause();io?.disconnect();document.removeEventListener('visibilitychange',hide)}},[active,chapter]);
 const bound=(v:HTMLVideoElement)=>{if(v.readyState===0)return;if(v.currentTime<chapter.start-.03)v.currentTime=chapter.start;if(v.currentTime>=chapter.end){v.pause();if(v.currentTime>chapter.end+.03)v.currentTime=chapter.end}};
 return <section ref={root} className={s.shell} data-wiel-home-showcase data-wiel-home-active={chapter.id} aria-labelledby="wiel-home-title">
 <header className={s.head}><span>WIEL / {es?'RECORRIDO GRABADO':'RECORDED WALKTHROUGH'}</span><h4 id="wiel-home-title">{es?'Tres momentos en la terminal':'Three moments in the terminal'}</h4></header>
 <div className={s.layout}>
  <figure className={s.preview}>
   {!active&&!imageError&&(
    // eslint-disable-next-line @next/next/no-img-element
    <img key={chapter.id} src={poster} width={960} height={540} loading="lazy" decoding="async" alt={chapter.title[locale]} onError={()=>setImageError(true)}/>
   )}
   {!active&&imageError&&<p role="status">{es?'Vista previa no disponible. El caso sigue accesible.':'Preview unavailable. The case is still accessible.'}</p>}
   {active&&<video ref={video} key={chapter.id} controls playsInline preload="metadata" poster={poster} src="/demos/wiel-en.mp4" aria-label={chapter.title[locale]} onLoadedMetadata={e=>{e.currentTarget.currentTime=chapter.start}} onSeeking={e=>bound(e.currentTarget)} onTimeUpdate={e=>bound(e.currentTarget)} onPlay={e=>{if(e.currentTarget.currentTime>=chapter.end-.03)e.currentTarget.currentTime=chapter.start}} onError={()=>{if(video.current?.getAttribute('src')){release();setFailed(true)}}}>
    <track kind="captions" src="/demos/wiel-en.vtt" srcLang="en" label="English" default={!es}/><track kind="subtitles" src="/demos/wiel-es.vtt" srcLang="es" label="Español" default={es}/>
   </video>}
  </figure>
  <div className={s.details}>
   <div className={s.switch} role="group" aria-label={es?'Elegí un capítulo':'Choose a chapter'} data-wiel-home-js>{chapters.map((v,i)=><button type="button" key={v.id} aria-pressed={i===index} onClick={()=>choose(i)}>{v.label[locale]}</button>)}</div>
   <div className={s.summary} aria-live="polite" aria-atomic="true"><small>{fmt(chapter.start)}–{fmt(chapter.end)} · {es?'NARRACIÓN EN INGLÉS':'ENGLISH NARRATION'}</small><strong>{chapter.title[locale]}</strong><p>{chapter.body[locale]}</p></div>
   <div className={s.actions}><button type="button" data-wiel-home-js aria-pressed={active} onClick={open}>{active?(es?'Cerrar fragmento':'Close excerpt'):(es?'Abrir fragmento':'Open excerpt')} <span aria-hidden="true">{active?'■':'▶'}</span></button><Link className={s.open} href={`/projects/wiel#${chapter.anchor}`} prefetch={false}>{chapter.link[locale]} ↗</Link><Link className={s.open} href="/projects/wiel#product-demo" prefetch={false}>{es?'Video completo':'Full video'} ↗</Link></div>
   {active&&<p className={s.note}>{es?'Usá los controles del video para reproducir el fragmento.':'Use the video controls to play the excerpt.'}</p>}
   {failed&&<p className={s.note} role="status">{es?'Video no disponible. Podés abrir el caso.':'Video unavailable. You can open the case.'}</p>}
  </div>
 </div>
 <p className={s.note}>{es?'Demo grabada, sin una cuenta real. Los experimentos del portfolio usan simulaciones educativas; no se envían órdenes reales.':'Recorded demo, without a live account. Portfolio experiments are educational simulations; no live orders are placed.'}</p>
 <noscript><style>{'[data-wiel-home-js]{display:none!important}'}</style><ul className={s.staticLinks}>{chapters.slice(1).map(v=><li key={v.id}><Link href={`/projects/wiel#${v.anchor}`} prefetch={false}>{v.link[locale]} ↗</Link></li>)}</ul></noscript>
 </section>
}
