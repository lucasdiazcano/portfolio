'use client';

import { useState } from 'react';
import styles from './Editorial.module.css';

type Language = 'es' | 'en';

export function ProjectDemo({ locale, project }: { locale: Language; project: 'wiel' | 'documentary-engine' }) {
  const [audio, setAudio] = useState<Language>(locale);
  const es = locale === 'es';
  const wiel = project === 'wiel';
  const src = wiel ? `/demos/wiel-${audio}` : '/demos/documentary-engine';
  const label = wiel ? (es ? 'Wiel en acción' : 'Wiel in action') : (es ? 'Del proyecto al render' : 'From project to render');
  return (
    <section className={styles.demo} aria-labelledby="product-demo">
      <div className={styles.demoHeading}>
        <div>
          <p className={styles.mono}>{es ? 'Demo del producto' : 'Product demo'}</p>
          {wiel ? <h1 id="product-demo">{label}</h1> : <h2 id="product-demo">{label}</h2>}
        </div>
        {wiel && (
          <label className={styles.demoLanguage}>
            <span>{es ? 'Idioma del audio' : 'Audio language'}</span>
            <select value={audio} onChange={(event) => setAudio(event.target.value === 'es' ? 'es' : 'en')}>
              <option value="es" lang="es">Español</option>
              <option value="en" lang="en">English</option>
            </select>
          </label>
        )}
      </div>
      <video key={src} className={styles.demoVideo} aria-label={label} controls playsInline preload="metadata" poster={`/demos/${project}.jpg`}>
        <source src={`${src}.mp4`} type="video/mp4" />
        <track kind="captions" src={`${src}.vtt`} srcLang={wiel ? audio : 'es'} label={(wiel ? audio : 'es') === 'es' ? 'Español' : 'English'} default={!wiel && es} />
        {!wiel && <track kind="subtitles" src="/demos/documentary-engine-en.vtt" srcLang="en" label="English" default={!es} />}
        <a href={`${src}.mp4`}>{es ? 'Descargar video' : 'Download video'}</a>
      </video>
      <p>{wiel
        ? (es ? 'Recorrido por la app con datos y órdenes de demostración. No se opera con dinero real. Ambas narraciones usan la misma captura de la interfaz en español.' : 'A walkthrough with demo data and simulated orders. No real money is involved. Both versions use the same footage of the Spanish-language interface.')
        : (es ? 'Captura de Documentary Studio con una escena de prueba. Con música y subtítulos en español e inglés.' : 'Recorded in Documentary Studio with a test scene. With music and Spanish and English captions.')}</p>
      {wiel && <p className={styles.demoCredits}>
        {es ? 'Voz en español: ' : 'Spanish voice: '}
        <a href="https://huggingface.co/rhasspy/piper-voices/blob/main/es/es_AR/daniela/high/MODEL_CARD">Daniela / Piper</a>{' · '}
        {es ? 'Voz en inglés: ' : 'English voice: '}
        <a href="https://huggingface.co/rhasspy/piper-voices/blob/main/en/en_US/ljspeech/medium/MODEL_CARD">LJ Speech / Piper</a>.
      </p>}
    </section>
  );
}
