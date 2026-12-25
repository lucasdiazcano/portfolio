'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import type { CaseLocale } from './caseRegistry';
import { matterLaboratoryUrl } from './caseRegistry';
import s from './MatterLiveLab.module.css';

const studies = [
  { id:'streams', title:{en:'Curled streams',es:'Corrientes curvas'}, copy:{en:'Prescribed vortical initial velocity bends three separate pigment concentrations.',es:'El campo inicial de velocidad, con remolinos prescritos, curva tres concentraciones de pigmento.'}, step:0, mass:'0.0172', divergence:'0.00', time:'0.0' },
  { id:'baseline', title:{en:'Original blobs',es:'Concentraciones iniciales'}, copy:{en:'The reproducible baseline: pigment clouds and a smooth initial velocity field.',es:'La referencia reproducible: concentraciones de pigmento y un campo inicial de velocidad suave.'}, step:0, mass:'0.0107', divergence:'0.00', time:'0.0' },
  { id:'jets', title:{en:'Continuous ink sources',es:'Fuentes continuas de tinta'}, copy:{en:'Two moving sources add pigment over time. This is a prescribed scalar source, not a resolved nozzle.',es:'Dos fuentes móviles agregan pigmento con el tiempo. Son fuentes prescritas, no una simulación de la boquilla.'}, step:24, mass:'0.0064', divergence:'3.98 × 10⁻⁶', time:'0.8' },
] as const;

export function MatterLiveLab({locale}:{locale:CaseLocale}) {
  const es=locale==='es';
  const [selection,setSelection]=useState(0);
  const [liveMode,setLiveMode]=useState<'volume'|'cpu'|null>(null);
  const [frameOpened,setFrameOpened]=useState(false);
  const start=useRef<HTMLButtonElement>(null);
  const launch=(mode:'volume'|'cpu')=>{
    if(mode===liveMode)return;
    setFrameOpened(false);setLiveMode(mode);
  };
  const close=()=>{setLiveMode(null);setFrameOpened(false);start.current?.focus();};
  const active=studies[selection]!;
  return <section id="matter-live-lab" tabIndex={-1} data-case-stop className={s.lab} aria-labelledby="matter-live-title">
    <header className={s.heading}>
      <div><p className={s.kicker}><span className={s.dot} aria-hidden="true"/> {es?'LABORATORIO PÚBLICO / EN VIVO':'PUBLIC LABORATORY / LIVE'}</p><h2 id="matter-live-title">{es?'Experimentá con la tinta.':'Experiment with ink.'}</h2></div>
      <a className={s.launch} href={matterLaboratoryUrl} target="_blank" rel="noopener noreferrer">{es?'Abrir pestaña aparte':'Open separate tab'} <span aria-hidden="true">↗</span></a>
    </header>
    <p className={s.intro}>{es?'El simulador publicado ejecuta el cálculo de pigmento y velocidad en el navegador. Pausá, avanzá un paso o inyectá tinta. No requiere iniciar sesión.':'The published simulator advances pigment and velocity in your browser. Pause it, step forward or inject ink. No sign-in required.'}</p>
    <section className={s.liveShell} aria-labelledby="matter-embedded-title" data-matter-live-mode={liveMode??'off'}>
      <div className={s.liveIntro}><div><p className={s.kicker}>{es?'EJECUTAR / EN ESTE PORTFOLIO':'RUN / INSIDE THIS PORTFOLIO'}</p><h3 id="matter-embedded-title">{es?'Probá el simulador real.':'Try the actual simulator.'}</h3><p>{es?'Cargá el laboratorio público solo cuando quieras usarlo. Elegí el volumen 3D o la proyección CPU más liviana.':'Load the public laboratory only when you want to use it. Choose the 3D volume or the lighter CPU projection.'}</p></div>
      <div className={s.liveState} role="status"><span className={liveMode?s.running:s.stopped} aria-hidden="true"/>{liveMode?(frameOpened?(es?'Marco abierto':'Frame opened'):(es?'Cargando laboratorio…':'Loading lab…')):(es?'Sin ejecución':'Not running')}</div></div>
      <div className={s.liveButtons} role="group" aria-label={es?'Modo del laboratorio':'Laboratory mode'}>
        <button type="button" ref={start} aria-pressed={liveMode==='volume'} aria-expanded={liveMode==='volume'} aria-controls="matter-live-frame" onClick={()=>launch('volume')}>{es?'Ejecutar volumen 3D':'Run 3D volume'}</button>
        <button type="button" aria-pressed={liveMode==='cpu'} aria-expanded={liveMode==='cpu'} aria-controls="matter-live-frame" onClick={()=>launch('cpu')}>{es?'Ejecutar modo CPU':'Run CPU mode'}</button>
        {liveMode&&<button type="button" className={s.stop} onClick={close}>{es?'Cerrar y detener':'Close and stop'}</button>}
      </div>
      <div id="matter-live-frame">
        {liveMode&&<iframe key={liveMode} className={s.liveFrame} title={es?'Laboratorio público Matter Engine (interfaz en inglés)':'Public Matter Engine laboratory'} src={liveMode==='cpu'?matterLaboratoryUrl+'?view=cpu':matterLaboratoryUrl} sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer" loading="eager" onLoad={()=>setFrameOpened(true)}/>}
      </div>
      <p className={s.embedNote}>{es?'El laboratorio tiene su propia interfaz en inglés. Pausá o avanzá cuadros desde sus controles. Cerrar o cambiar de modo reinicia la sesión local; no se ejecuta nada hasta elegir un modo.':'The lab has its own English interface. Pause or step from its own controls. Closing or switching modes resets the local session; nothing runs until you choose a mode.'} {es?'Si no carga, abrilo en otra pestaña.':'If it does not load, open it in a separate tab.'}</p>
    </section>
    <div className={s.body}>
      <div className={s.controls}>
        <p className={s.kicker}>{es?'ESTUDIOS / ELEGIR REFERENCIA':'STUDIES / CHOOSE REFERENCE'}</p>
        <div role="group" aria-label={es?'Estudios de tinta':'Ink studies'} className={s.studies}>
          {studies.map((study,i)=><button type="button" key={study.id} aria-pressed={i===selection} aria-controls="matter-study-detail" onClick={()=>setSelection(i)}><span>0{i+1}</span><strong>{study.title[locale]}</strong><span aria-hidden="true">→</span></button>)}
        </div>
        <div className={s.detail} id="matter-study-detail" aria-live="polite">
          <h3>{active.title[locale]}</h3><p>{active.copy[locale]}</p>
          <dl className={s.metrics}><div><dt>{es?'Tiempo del modelo':'Model time'}</dt><dd>{active.time} s</dd></div><div><dt>{es?'Masa de pigmento':'Pigment mass'}</dt><dd>{active.mass}</dd></div><div><dt>{es?'Divergencia RMS':'RMS divergence'}</dt><dd>{active.divergence}</dd></div></dl>
        </div>
        <p className={s.note}>{es?'Vista de referencia: cambiala aquí, luego elegí el mismo estudio en el laboratorio. El selector del portfolio no ejecuta el solver.':'Reference view: switch it here, then select the same study in the lab. This portfolio selector does not run the solver.'}</p>
      </div>
      <figure className={s.figure}>
        <div className={s.plot} key={active.id}>
          <Image unoptimized src={'/observable/matter-live/'+active.id+'.webp'} width={540} height={540} alt={es?'Corte xy del campo de pigmento, con contornos de concentración y vectores de velocidad de '+active.title.es+'.':'XY slice of pigment concentration contours and velocity vectors for '+active.title.en+'.'}/>
          <span className={s.stamp}>XY / Z = 10 / 20</span>
        </div>
        <figcaption><span>{es?'Pigmento y concentración (color) · velocidad (flechas)':'Pigment and concentration (colour) · velocity (arrows)'}</span><small>{es?'Corte numérico del solver público 20³. Misma escala de color y flechas en los tres cortes; valores del modelo, no mediciones físicas.':'Numerical slice of the public 20³ solver. Identical colour and arrow scales in all three slices; model values, not physical measurements.'}</small></figcaption>
      </figure>
    </div>
    <footer className={s.footer}><span>{es?'WebGL 2 en 3D · alternativa CPU automática':'3D WebGL 2 · automatic CPU fallback'}</span><a href="https://github.com/lucasdiazcano/matter-engine/tree/work/pages-lab" target="_blank" rel="noopener noreferrer">{es?'Código del laboratorio':'Laboratory source'} ↗</a></footer>
  </section>;
}
