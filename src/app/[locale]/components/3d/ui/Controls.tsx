'use client';

import Link from 'next/link';
import type {ReactNode} from 'react';
import styles from '../../PipBoyFullscreen.module.css';
import { useLocale } from 'next-intl';
import { TIME_PRESETS, BACKGROUND_GRADIENTS } from '../config';

interface TimeControlProps {
  timeIndex: number;
  onTimeChange: (index: number) => void;
  rainControl?: ReactNode;
}

export function TimeControl({timeIndex,onTimeChange,rainControl}:TimeControlProps){
 const es=useLocale()==='es',labels=es?['ALBA','DÍA','OCASO','NOCHE']:['DAWN','DAY','SUNSET','NIGHT'];
 return <section aria-label={es?'Hora del día':'Time of day'} className={styles.environmentGroup}>
  <div className={styles.groupTitle}>{es?'AMBIENTE / HORA DEL DÍA':'ENVIRONMENT / TIME OF DAY'}</div>
  <div className={styles.environmentButtons}>
   {rainControl}
   {TIME_PRESETS.map((preset,idx)=><button key={preset.name} type="button" aria-pressed={timeIndex===idx} onClick={()=>onTimeChange(idx)} className={styles.instrumentButton}>{labels[idx]}</button>)}
  </div>
  <input type="range" aria-label={es?'Seleccionar hora del día':'Select time of day'} min={0} max={TIME_PRESETS.length-1} value={timeIndex} onChange={e=>onTimeChange(Number(e.target.value))} className={styles.timeSlider}/>
 </section>;
}

interface RainControlProps { isRaining: boolean; onToggle: () => void; }
export function RainControl({isRaining,onToggle}:RainControlProps){
 const es=useLocale()==='es';
 return <button type="button" onClick={onToggle} aria-pressed={isRaining} className={`${styles.instrumentButton} ${styles.rainButton}`}>{es?(isRaining?'LLUVIA SÍ':'LLUVIA NO'):(isRaining?'RAIN ON':'RAIN OFF')}</button>;
}

export function BackButton(){
 const locale=useLocale();
 return <Link href={`/${locale}`} aria-label="← PORTFOLIO" className={styles.instrumentButton}>
  <span className={styles.backFull} aria-hidden="true">← PORTFOLIO</span>
  <span className={styles.backShort} aria-hidden="true">← PORTF.</span>
 </Link>;
}

export function Instructions({screenFocused=false}:{screenFocused?:boolean}) {
  const es = useLocale() === 'es';
  return (
    <div className="px-3 py-2 text-center font-mono text-[10px] sm:text-xs text-[#d7ffe3] bg-[#07120f] pointer-events-none">
      {screenFocused?(es?'Pantalla enfocada · Q/E, W/S y Enter para navegar · Pulsá PANTALLA otra vez para salir':'Screen focused · Q/E, W/S and Enter to navigate · Press SCREEN again to exit'):es ? 'Controles der. de arriba abajo: pestaña, siguiente, detalle · Shift invierte · Arrastrá/girá · Pellizcá o rueda · Q/E, W/S, Enter' : 'Right controls top to bottom: tab, next item, inspect/back · Shift reverses · Drag/orbit · Pinch or scroll · Q/E, W/S, Enter'}
    </div>
  );
}

interface BackgroundLayersProps {
  displayIndex: number;
}

/**
 * Capas de fondo con transición suave
 */
export function BackgroundLayers({ displayIndex }: BackgroundLayersProps) {
  return (
    <div aria-hidden="true" className={styles.wastelandBackdrop} data-pipboy-wasteland data-wasteland-time={displayIndex}>
      <div className={styles.wastelandImage}/>
      {Object.entries(BACKGROUND_GRADIENTS).map(([idx, gradient]) => (
        <div 
          key={idx}
          className="absolute inset-0 transition-opacity duration-1000 ease-in-out motion-reduce:transition-none"
          style={{ 
            background: gradient,
            opacity: displayIndex === parseInt(idx) ? 1 : 0 
          }}
        />
      ))}
    </div>
  );
}

interface RainOverlayProps {
  rainIntensity: number;
}

/**
 * Overlay de lluvia CSS para el fondo
 */
export function RainOverlay({ rainIntensity }: RainOverlayProps) {
  if (rainIntensity === 0) return null;
  
  return (
    <div 
      className="absolute inset-0 z-5 pointer-events-none transition-opacity duration-500"
      style={{ 
        opacity: rainIntensity * 0.3,
        background: 'linear-gradient(to bottom, rgba(50,70,100,0.5), rgba(20,30,50,0.7))'
      }}
    />
  );
}
