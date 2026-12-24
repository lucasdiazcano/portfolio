'use client';

import { useEffect, useRef } from 'react';
import { documentaryEvidenceEvent } from '@/features/observable/productionEvidence';
import { DemoTranscript } from './DemoTranscript';
import styles from './Casebook.module.css';

type Language = 'es' | 'en';

export function CaseDemo({ locale, project }: { locale: Language; project: 'wiel' | 'documentary-engine' }) {
  const video = useRef<HTMLVideoElement>(null);
  function seek(seconds: number) {
    const element = video.current;
    if (!element) return;
    // Load metadata only when a visitor explicitly selects a timestamp.
    // currentTime sets the default playback start even before metadata.
    if (element.readyState === 0 && element.preload === 'none') {
      element.preload = 'metadata';
      element.load();
    }
    element.currentTime = seconds;
    // No autoplay or change to the visitor's selected caption track.
  }
  useEffect(() => {
    if (project !== 'documentary-engine') return;
    const listener = (event: Event) => {
      const seconds = (event as CustomEvent<unknown>).detail;
      if (typeof seconds === 'number' && Number.isFinite(seconds) && seconds >= 0 && seconds < 600) seek(seconds);
    };
    document.addEventListener(documentaryEvidenceEvent, listener);
    return () => document.removeEventListener(documentaryEvidenceEvent, listener);
  }, [project]);
  function jumpChapter(seconds: number) {
    seek(seconds);
    video.current?.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
  const es = locale === 'es';
  const wiel = project === 'wiel';
  const src = `/demos/${project}-en`;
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
      <video ref={video} className={styles.demoVideo} aria-label={label} controls playsInline preload="none" poster={`/demos/${project}.jpg`}>
        <source src={`${src}.mp4`} type="video/mp4" />
        <track kind="captions" src={`${src}.vtt`} srcLang="en" label="English" default={wiel && !es} />
        <track kind="subtitles" src={`/demos/${project}-es.vtt`} srcLang="es" label="Español" default={!wiel || es} />
        <a href={`${src}.mp4`}>{es ? 'Descargar video' : 'Download video'}</a>
      </video>
      <p className={styles.demoCaption}>{wiel
        ? (es ? 'Recorrido por la interfaz en español, con datos y órdenes de demostración. No se opera con dinero real.' : 'A walkthrough of the Spanish-language interface with demo data and simulated orders. No real money is involved.')
        : (es ? 'Diez minutos de experimentos visuales, imágenes microscópicas, renders Blender y materiales procedurales para explorar cómo el sistema nervioso construye la percepción. Ensamblado y verificado en local. Ilustraciones y modelos identificados como tales.' : 'Ten minutes of visual experiments, microscopy, Blender renders and procedural materials explore how the nervous system constructs perception. Assembled and verified locally. Illustrations and models are identified as such.')}</p>
      {!wiel && <nav className={styles.demoChapters} aria-label={es ? 'Capítulos del documental' : 'Documentary chapters'}>
        <p className={styles.mono}>{es ? 'Diez capítulos' : 'Ten chapters'}</p>
        <ol>{(es
          ? ['El mundo percibido', 'De la luz a las señales', 'El contexto y la claridad', 'La imagen ausente', 'Profundidad y movimiento', 'Lo que pasa inadvertido', 'Percepción en el tiempo', 'Combinar pistas', 'Materia y acción', 'Una construcción viva']
          : ['The world we experience', 'From light to signals', 'Context shapes lightness', 'The missing image', 'Depth and motion', 'What attention misses', 'Perception in time', 'Combining uncertain cues', 'Matter and action', 'A living construction']
        ).map((name, i) => <li key={name}><button type="button" onClick={() => jumpChapter(i * 60)}><time>{i}:00</time><span>{name}</span></button></li>)}</ol>
      </nav>}
      {!wiel && <p className={styles.demoCaption}><a href="/demos/documentary-engine-sources.md">{es ? 'Bibliografía y créditos de imágenes' : 'Research sources and image credits'} ↗</a></p>}
      <DemoTranscript key={`${project}-${locale}`} video={video} onSeek={seek} locale={locale} project={project} />
    </section>
  );
}
