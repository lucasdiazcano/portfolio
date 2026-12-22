'use client';

import { useEffect, useState, type RefObject } from 'react';
import { displayCueTime, parseDemoCaptions, type DemoCue } from './demoCaptions';
import styles from './Casebook.module.css';

type Props = {
  video: RefObject<HTMLVideoElement | null>;
  locale: 'es' | 'en';
  project: 'wiel' | 'documentary-engine';
  onSeek: (seconds: number) => void;
};

export function DemoTranscript({ video, locale, project, onSeek }: Props) {
  const es = locale === 'es';
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState(locale);
  const [track, setTrack] = useState<{ language: 'es' | 'en'; cues: DemoCue[] } | null>(null);
  const [failed, setFailed] = useState<'es' | 'en' | null>(null);
  const [retry, setRetry] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    if (!open || track?.language === language) return;
    const controller = new AbortController();
    fetch(`/demos/${project}-${language}.vtt`, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('caption track unavailable');
        return response.text();
      })
      .then(text => {
        const cues = parseDemoCaptions(text);
        if (!cues.length) throw new Error('caption track empty');
        if (!controller.signal.aborted) {
          setTrack({ language, cues });
          setFailed(null);
        }
      }).catch(() => {
        if (!controller.signal.aborted) setFailed(language);
      });
    return () => controller.abort();
  }, [open, language, project, track?.language, retry]);

  useEffect(() => {
    const element = video.current;
    if (!open || !element || track?.language !== language) return;
    const update = () => {
      const i = track.cues.findIndex(cue => element.currentTime >= cue.start && element.currentTime < cue.end);
      setActive(i < 0 ? null : i);
    };
    element.addEventListener('timeupdate', update);
    element.addEventListener('seeked', update);
    // Defer the initial update until the effect has attached its listeners.
    const initial = requestAnimationFrame(update);
    return () => {
      cancelAnimationFrame(initial);
      element.removeEventListener('timeupdate', update);
      element.removeEventListener('seeked', update);
    };
  }, [open, track, language, video]);


  return (
    <details className={styles.transcript} onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>{es ? 'Leer los subtítulos y saltar a una escena' : 'Read captions and jump to a scene'}</summary>
      <div className={styles.transcriptTools}>
        <label>
          {es ? 'Idioma del texto' : 'Text language'}
          <select aria-label={es ? 'Idioma del texto' : 'Text language'} value={language} onChange={e => setLanguage(e.target.value === 'es' ? 'es' : 'en')}>
            <option value="es">Español</option><option value="en">English</option>
          </select>
        </label>
        <small>{es ? 'Elegí una marca de tiempo para ubicar el video. No se reproduce automáticamente.' : 'Choose a timestamp to seek. Audio does not start automatically.'}</small>
      </div>
      {track?.language === language ? (
        <ol className={styles.transcriptList} aria-label={es ? 'Subtítulos con marcas de tiempo' : 'Timestamped captions'}>
          {track.cues.map((cue, index) => (
            <li key={`${cue.start}-${index}`}>
              <button type="button" aria-current={active === index ? 'true' : undefined} onClick={() => onSeek(cue.start)}>
                <time>{displayCueTime(cue.start)}</time><span>{cue.text}</span>
              </button>
            </li>
          ))}
        </ol>
      ) : failed === language ? (
        <div role="status" className={styles.transcriptStatus}>
          {es ? 'No se pudieron cargar los subtítulos.' : 'Could not load captions.'}{' '}
          <button type="button" onClick={() => { setFailed(null); setRetry(i => i + 1); }}>{es ? 'Reintentar' : 'Retry'}</button>
        </div>
      ) : <div role="status" className={styles.transcriptStatus}>{es ? 'Cargando subtítulos…' : 'Loading captions…'}</div>}
    </details>
  );
}
