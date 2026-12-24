'use client';

import { useId, useState } from 'react';
import { documentaryEvidenceEvent } from '@/features/observable/productionEvidence';
import styles from './PerceptionContextLab.module.css';

export const checkerSamples = { value: 95, a: [250, 299], b: [540, 241], width: 60, height: 36 } as const;

export function PerceptionContextLab({ locale }: { locale: 'en' | 'es' }) {
  const es = locale === 'es';
  const [context, setContext] = useState(100);
  const [bridge, setBridge] = useState(false);
  const maskId = useId();
  const {a,b,width,height,value} = checkerSamples;
  function watch() {
    document.dispatchEvent(new CustomEvent(documentaryEvidenceEvent, {detail:132}));
    document.getElementById('product-demo')?.scrollIntoView({block:'center',behavior:'instant'});
  }
  return (
    <section id="perception-context" data-case-stop tabIndex={-1} className={styles.lab} aria-labelledby="perception-title">
      <header className={styles.head}>
        <div><p className={styles.kicker}>{es ? 'EXPERIMENTO / 02:12 DE LA PELÍCULA' : 'EXPERIMENT / 02:12 IN THE FILM'}</p>
        <h2 id="perception-title">{es ? 'El contexto cambia lo que ves.' : 'Context changes what you see.'}</h2>
        <p>{es ? 'Mirá A y B antes de mover el control. ¿Cuál parece más claro? Los dos recortes vienen del mismo fotograma del documental.' : 'Look at A and B before moving the control. Which looks lighter? Both patches come from the same documentary frame.'}</p></div>
        <button className={styles.seek} type="button" onClick={watch}>{es ? 'Ver en la película' : 'See it in the film'} ↗</button>
      </header>
      <div className={styles.stage}>
        <div className={styles.visual}>
          <svg viewBox="0 0 900 391" role="img" aria-label={es ? 'Tablero del documental con dos recortes grises idénticos sobre contextos distintos. El control desvanece el contexto sin alterar los recortes.' : 'Documentary checkerboard with two identical gray samples on different surrounds. The control fades the surround without altering either sample.'}>
            <defs><mask id={maskId}><rect width="900" height="391" fill="white"/>{[a,b].map(([x,y])=><rect key={x} x={x-width/2} y={y-height/2} width={width} height={height} fill="black"/>)}</mask></defs>
            <image href="/observable/perception-context/checker-132.png" width="900" height="391"/>
            <rect data-context-mask x="0" y="0" width="900" height="391" fill="#808080" mask={`url(#${maskId})`} opacity={1-context/100}/>
            {bridge && <path data-context-bridge d={`M ${a[0]} ${a[1]} L ${b[0]} ${b[1]}`} stroke={`rgb(${value},${value},${value})`} strokeWidth="28" strokeLinecap="butt"/>}
            {[a,b].map(([x,y],i)=><g key={i} aria-hidden="true">
              <rect x={x-width/2} y={y-height/2} width={width} height={height} fill="none" stroke="#e8c48b" strokeWidth="1.5" strokeDasharray="4 5"/>
              <g opacity={1-context/100}><path d={`M ${x} ${y+height/2} v 14`} stroke="#e8c48b" strokeWidth="1.5"/>
              <rect x={x-13} y={y+height/2+14} width="26" height="22" rx="3" fill="#0b1422"/>
              <text x={x} y={y+height/2+30} fontSize="15" fontWeight="700" textAnchor="middle" fill="#f1d5a9">{i===0?'A':'B'}</text></g>
            </g>)}
          </svg>
          <div className={styles.frameLabel}><span>132.000 s · 1280 × 720</span><span>{es ? 'Fotograma decodificado · recorte nativo' : 'Decoded frame · native-resolution crop'}</span></div>
        </div>
        <aside className={styles.instrument}>
          <p className={styles.kicker}>{es ? 'CONTROL DE CONTEXTO' : 'CONTEXT CONTROL'}</p>
          <div className={styles.control}>
            <label htmlFor="surround-reveal">{es ? 'Contexto visible' : 'Visible surround'} <output>{context}%</output></label>
            <input id="surround-reveal" type="range" min="0" max="100" step="1" value={context} onChange={e=>setContext(Number(e.target.value))}/>
            <div className={styles.ends}><span>{es?'Aislado':'Isolated'}</span><span>{es?'Original':'Original'}</span></div>
          </div>
          <button className={styles.toggle} type="button" aria-pressed={bridge} onClick={()=>setBridge(x=>!x)}>{bridge ? (es?'Quitar puente':'Remove bridge'):(es?'Unir con el mismo gris':'Connect with the same gray')}</button>
          <div className={styles.readouts}>
            {['A','B'].map(letter=><div key={letter}><i style={{background:'rgb(95,95,95)'}}/><span>{letter}</span><b>95 · 95 · 95</b></div>)}
          </div>
          <p className={styles.explanation}>{es ? 'Δ RGB = 0. El fotograma decodificado contiene el mismo valor en los 2.160 píxeles de cada recorte. El entorno cambia; esos valores no.' : 'Δ RGB = 0. The decoded frame has the same value in all 2,160 pixels of each sample. The surround changes; those values do not.'}</p>
        </aside>
      </div>
      <footer className={styles.note}>{es ? 'La percepción de claridad depende de la iluminación y del entorno que el sistema visual interpreta. El gris de origen del film es 96; la decodificación H.264 da 95 en ambos recortes. Adaptación de la ilusión de Edward H. Adelson. El resultado no mide tu percepción individual.' : 'Perceived lightness depends on illumination and the surroundings the visual system interprets. The source film uses gray 96; its H.264 decode yields 95 in both samples. Adapted from Edward H. Adelson’s illusion. This does not measure your individual perception.'} <a href="https://web.mit.edu/9.35/www/archives/2020/vision/papers/lightness_review.pdf" target="_blank" rel="noreferrer">{es?'Referencia científica':'Scientific reference'} ↗</a></footer>
    </section>
  );
}
