'use client';

import { useRef } from 'react';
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
  const es = locale === 'es';
  const wiel = project === 'wiel';
  const src = `/demos/${project}-en`;
  const label = wiel ? (es ? 'Wiel en acción' : 'Wiel in action') : (es ? 'El eco que dibuja el fondo del mar' : 'The echo that maps the seafloor');
  return (
    <section id="product-demo" className={styles.demo} aria-labelledby="product-demo-title" tabIndex={-1}>
      <div className={styles.demoHeading}>
        <div>
          <p className={styles.mono}>{wiel ? (es ? 'Demo del producto' : 'Product demo') : (es ? 'Mini documental y flujo local' : 'Mini-documentary and local workflow')}</p>
          <h2 id="product-demo-title">{label}</h2>
        </div>
        <p className={styles.mono}>{es ? 'Narración en inglés' : 'English narration'}</p>
      </div>
      <video ref={video} className={styles.demoVideo} aria-label={label} controls playsInline preload="none" poster={`/demos/${project}.jpg`}>
        <source src={`${src}.mp4`} type="video/mp4" />
        <track kind="captions" src={`${src}.vtt`} srcLang="en" label="English" default={!es} />
        <track kind="subtitles" src={`/demos/${project}-es.vtt`} srcLang="es" label="Español" default={es} />
        <a href={`${src}.mp4`}>{es ? 'Descargar video' : 'Download video'}</a>
      </video>
      <p className={styles.demoCaption}>{wiel
        ? (es ? 'Recorrido por la interfaz en español, con datos y órdenes de demostración. No se opera con dinero real.' : 'A walkthrough of the Spanish-language interface with demo data and simulated orders. No real money is involved.')
        : (es ? 'Primero, cómo se armó en local: tres planos animados originales y una locución en inglés preparados como fuentes. El motor leyó el manifiesto, ensambló y verificó el montaje. Después, el mini documental completo.' : 'First, the local workflow: three original animated shots and English narration were prepared separately. The engine read the edit manifest, assembled the cut and verified it. Then watch the full mini-documentary.')}</p>
      <DemoTranscript key={`${project}-${locale}`} video={video} onSeek={seek} locale={locale} project={project} />
    </section>
  );
}
