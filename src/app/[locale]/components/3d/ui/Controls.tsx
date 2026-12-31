'use client';

import Link from 'next/link';
import { useLocale } from 'next-intl';
import { TIME_PRESETS, BACKGROUND_GRADIENTS } from '../config';

interface TimeControlProps {
  timeIndex: number;
  onTimeChange: (index: number) => void;
}

export function TimeControl({ timeIndex, onTimeChange }: TimeControlProps) {
  const es = useLocale() === 'es';
  const labels = es ? ['ALBA', 'DÍA', 'OCASO', 'NOCHE'] : ['DAWN', 'DAY', 'SUNSET', 'NIGHT'];
  return (
    <section aria-label={es ? 'Hora del día' : 'Time of day'} className="min-w-0 basis-full grow rounded border border-green-500/30 bg-black/70 p-2 sm:basis-auto sm:max-w-[360px] font-mono">
      <div className="mb-1 text-xs text-green-300">{es ? 'HORA DEL DÍA' : 'TIME OF DAY'}</div>
      <div className="grid grid-cols-4 gap-1">
        {TIME_PRESETS.map((preset, idx) => (
          <button key={preset.name} type="button" aria-pressed={timeIndex === idx} onClick={() => onTimeChange(idx)}
            className={`min-h-9 rounded px-1 text-[10px] sm:text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-300 ${timeIndex === idx ? 'bg-green-400 font-bold text-black' : 'bg-green-900/40 text-green-200 hover:bg-green-800/60'}`}>
            {labels[idx]}
          </button>
        ))}
      </div>
      <input type="range" aria-label={es ? 'Seleccionar hora del día' : 'Select time of day'} min={0} max={TIME_PRESETS.length - 1}
        value={timeIndex} onChange={e => onTimeChange(Number(e.target.value))} className="mt-2 block h-3 w-full accent-green-500 cursor-pointer" />
    </section>
  );
}

interface RainControlProps { isRaining: boolean; onToggle: () => void; }
export function RainControl({ isRaining, onToggle }: RainControlProps) {
  const es = useLocale() === 'es';
  return (
    <button type="button" onClick={onToggle} aria-pressed={isRaining} className={`min-h-10 rounded border px-3 py-2 font-mono text-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-300 ${isRaining ? 'border-blue-400 bg-blue-900/80 text-blue-100' : 'border-green-500/40 bg-black/70 text-green-200 hover:bg-green-900/70'}`}>
      {es ? (isRaining ? 'LLUVIA SÍ' : 'LLUVIA NO') : (isRaining ? 'RAIN ON' : 'RAIN OFF')}
    </button>
  );
}

export function BackButton() {
  const locale = useLocale();
  return (
    <Link href={`/${locale}`} className="inline-flex min-h-10 items-center rounded border border-green-500/50 bg-black/70 px-3 py-2 font-mono text-xs text-green-200 hover:bg-green-900/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-300">
      ← PORTFOLIO
    </Link>
  );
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
    <>
      {Object.entries(BACKGROUND_GRADIENTS).map(([idx, gradient]) => (
        <div 
          key={idx}
          className="absolute inset-0 transition-opacity duration-1000 ease-in-out"
          style={{ 
            background: gradient,
            opacity: displayIndex === parseInt(idx) ? 1 : 0 
          }}
        />
      ))}
    </>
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
