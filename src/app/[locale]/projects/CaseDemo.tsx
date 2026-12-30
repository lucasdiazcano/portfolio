'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import chapterRecord from '@/features/observable/generated/documentaryChapters.json';
import { displayCueTime } from './demoCaptions';
import { documentaryEvidenceEvent } from '@/features/observable/productionEvidence';
import { DemoTranscript } from './DemoTranscript';
import { activeWielMediaMoment, wielDemoMoments, WIEL_DEMO_DURATION } from '@/features/observable/wielDemoMoments';
import styles from './Casebook.module.css';

type Language = 'es' | 'en';

export function CaseDemo({ locale, project }: { locale: Language; project: 'wiel' | 'documentary-engine' }) {
  const video = useRef<HTMLVideoElement>(null);
  const [currentSecond,setCurrentSecond]=useState(0);
  const updateTime=useCallback((element:HTMLVideoElement)=>{
    if (!Number.isFinite(element.currentTime)) return;
    const seconds = project === 'wiel'
      ? Math.min(WIEL_DEMO_DURATION, element.currentTime)
      : Math.min(chapterRecord.durationSeconds, Math.floor(element.currentTime));
    setCurrentSecond(Math.max(0, seconds));
  },[project]);
  const seek=useCallback((seconds: number)=>{
    const element = video.current;
    if (!element) return;
    // Load metadata only when a visitor explicitly selects a timestamp.
    // currentTime sets the default playback start even before metadata.
    if (element.readyState === 0 && element.preload === 'none') {
      element.preload = 'metadata';
      element.load();
    }
    element.currentTime = seconds;
    updateTime(element);
    // No autoplay or change to the visitor's selected caption track.
  },[updateTime]);
  useEffect(() => {
    if (project !== 'documentary-engine') return;
    const listener = (event: Event) => {
      const seconds = (event as CustomEvent<unknown>).detail;
      if (typeof seconds === 'number' && Number.isFinite(seconds) && seconds >= 0 && seconds < chapterRecord.durationSeconds) seek(seconds);
    };
    document.addEventListener(documentaryEvidenceEvent, listener);
    return () => document.removeEventListener(documentaryEvidenceEvent, listener);
  }, [project,seek]);
  function jumpChapter(seconds: number) {
    seek(seconds);
    video.current?.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
  const es = locale === 'es';
  const wiel = project === 'wiel';
  const src = `/demos/${project}-en`;
  const chapterTitles=es?['El mundo percibido','De la luz a las señales','El contexto y la claridad','La imagen ausente','Profundidad y movimiento','Lo que pasa inadvertido','Percepción en el tiempo','Combinar pistas','Materia y acción','Una construcción viva']:['The world we experience','From light to signals','Context shapes lightness','The missing image','Depth and motion','What attention misses','Perception in time','Combining uncertain cues','Matter and action','A living construction'];
  const activeChapter=Math.min(chapterTitles.length-1,Math.floor(currentSecond/60));
  const activeMoment = wiel ? activeWielMediaMoment(currentSecond) : -1;
  function jumpMoment(seconds: number) {
    video.current?.pause();
    jumpChapter(seconds);
  }
  const label = wiel ? (es ? 'Wiel en acción' : 'Wiel in action') : (es ? 'El mundo que percibimos' : 'The World We Experience');
  return (
    <section id="product-demo" data-case-stop className={styles.demo} aria-labelledby="product-demo-title" tabIndex={-1}>
      <div className={styles.demoHeading}>
        <div>
          <p className={styles.mono}>{wiel ? (es ? 'Demo del producto' : 'Product demo') : (es ? 'Documental científico / 10 min' : 'Science documentary / 10 min')}</p>
          <h2 id="product-demo-title">{label}</h2>
        </div>
        <p className={styles.mono}>{es ? 'Narración en inglés' : 'English narration'}</p>
      </div>
      {wiel && <nav className={styles.wielMoments} aria-label={es ? 'Momentos de la demo' : 'Recorded demo moments'} data-wiel-case-moments data-wiel-case-active={activeMoment}>
        <div className={styles.filmstripHeading}>
          <p className={styles.mono}>{es ? 'TRES MOMENTOS GRABADOS' : 'THREE RECORDED MOMENTS'}</p>
          <small>{es ? 'Elegí un momento para ubicar el video sin reproducirlo.' : 'Choose a moment to seek without playing.'}</small>
        </div>
        <ol data-wiel-case-js>{wielDemoMoments.map((moment,i)=><li key={moment.id}>
          <button type="button" data-wiel-case-moment={moment.id} aria-current={activeMoment===i?'true':undefined} onClick={()=>jumpMoment(moment.start)}>
            <div className={styles.wielMomentStill}>
              <Image src={`/observable/wiel-home/${moment.id}.webp`} width={960} height={540} unoptimized loading="lazy" alt=""/>
            </div>
            <span className={styles.wielMomentCopy}><time>{displayCueTime(moment.start)}–{displayCueTime(moment.end)}</time><strong>{moment.label[locale]}</strong></span>
          </button>
        </li>)}</ol>
        <noscript><style>{'[data-wiel-case-js]{display:none!important}'}</style><ul>{wielDemoMoments.map(moment=><li key={moment.id}><a href={`${src}.mp4#t=${moment.start}`}>{moment.label[locale]} · {displayCueTime(moment.start)}</a></li>)}</ul></noscript>
      </nav>}
      <video ref={video} className={styles.demoVideo} aria-label={label} controls playsInline preload="none" onTimeUpdate={e=>updateTime(e.currentTarget)} onSeeked={e=>updateTime(e.currentTarget)} onLoadedMetadata={e=>updateTime(e.currentTarget)} poster={`/demos/${project}.jpg`}>
        <source src={`${src}.mp4`} type="video/mp4" />
        <track kind="captions" src={`${src}.vtt`} srcLang="en" label="English" default={wiel && !es} />
        <track kind="subtitles" src={`/demos/${project}-es.vtt`} srcLang="es" label="Español" default={!wiel || es} />
        <a href={`${src}.mp4`}>{es ? 'Descargar video' : 'Download video'}</a>
      </video>
      {wiel && <div className={styles.filmPlayhead}>
        <div><span className={styles.filmChapterTag}>{es?'VIDEO COMPLETO':'FULL VIDEO'}</span><strong>{activeMoment>=0 ? wielDemoMoments[activeMoment].title[locale] : (es?'Otros momentos del recorrido':'Other moments in the walkthrough')}</strong><time>{displayCueTime(currentSecond)} / {displayCueTime(WIEL_DEMO_DURATION)}</time></div>
        <progress value={currentSecond} max={WIEL_DEMO_DURATION} aria-label={es?'Avance de la demo':'Demo playback progress'}/>
      </div>}
      {!wiel&&<div className={styles.filmPlayhead} data-film-active-chapter={activeChapter}>
        <div><span className={styles.filmChapterTag}>{es?'CAPÍTULO':'CHAPTER'} {String(activeChapter+1).padStart(2,'0')} / 10</span><strong>{chapterTitles[activeChapter]}</strong><time>{displayCueTime(currentSecond)} / 10:00</time></div>
        <progress value={currentSecond} max={chapterRecord.durationSeconds} aria-label={es?'Avance del documental':'Documentary playback progress'}/>
      </div>}
      <p className={styles.demoCaption}>{wiel
        ? (es ? 'Recorrido por la interfaz en español, con datos y órdenes de demostración. No se opera con dinero real.' : 'A walkthrough of the Spanish-language interface with demo data and simulated orders. No real money is involved.')
        : (es ? 'Diez minutos de experimentos visuales, imágenes microscópicas, renders Blender y materiales procedurales para explorar cómo el sistema nervioso construye la percepción. Ensamblado y verificado en local. Ilustraciones y modelos identificados como tales.' : 'Ten minutes of visual experiments, microscopy, Blender renders and procedural materials explore how the nervous system constructs perception. Assembled and verified locally. Illustrations and models are identified as such.')}</p>
      {!wiel && <nav className={styles.demoChapters} aria-label={es ? 'Capítulos del documental' : 'Documentary chapters'}>
        <div className={styles.filmstripHeading}><p className={styles.mono}>{es?'DIEZ CAPÍTULOS':'TEN CHAPTERS'}</p><small>{es?'Fotogramas del documental · elegí un capítulo':'Film stills · choose a chapter'}</small></div>
        <ol>{chapterRecord.entries.map((entry,i)=><li key={entry.id}><button type="button" data-film-chapter={i} aria-current={activeChapter===i?'true':undefined} onClick={()=>jumpChapter(entry.start)}>
          <div className={styles.chapterImage}><Image src={entry.path} width={320} height={180} unoptimized loading="lazy" alt=""/><time>{displayCueTime(entry.start)}</time></div>
          <span>{chapterTitles[i]}</span>
        </button></li>)}</ol>
      </nav>}
      {!wiel && <p className={styles.demoCaption}><a href="/demos/documentary-engine-sources.md">{es ? 'Bibliografía y créditos de imágenes' : 'Research sources and image credits'} ↗</a></p>}
      <DemoTranscript key={`${project}-${locale}`} video={video} onSeek={seek} locale={locale} project={project} />
    </section>
  );
}
