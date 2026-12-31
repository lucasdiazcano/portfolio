'use client';

import { Canvas } from '@react-three/fiber';
import { Suspense, useEffect, useState } from 'react';
import {
  EffectComposer,
  Bloom,
  Vignette,
} from '@react-three/postprocessing';

import {
  Scene3DContent,
  TimeControl,
  RainControl,
  BackButton,
  Instructions,
  BackgroundLayers,
  RainOverlay,
  useDelayedIndex,
  useRainIntensity,
  usePortfolioData,
  usePipBoyNavigation,
  useTabGlitch,
  GlitchEffect,
} from './3d';
import { useLocale } from 'next-intl';
import styles from './PipBoyFullscreen.module.css';
import DisplayControl from './3d/ui/DisplayControl';
import {useDisplaySettings} from './3d/display/useDisplaySettings';
import { PipBoyLoader, PipBoyLoaderOverlay } from './3d/ui/PipBoyLoader';

/**
 * Página fullscreen del PipBoy con ciclo día/noche y lluvia
 */
export default function Scene3DFullscreen() {
  // Cargar datos del portfolio en el store
  usePortfolioData();
  
  // Activar navegación con teclado y mouse
  usePipBoyNavigation();
  
  // Hook para efecto glitch durante el boot/carga inicial
  const { glitchRef } = useTabGlitch();
  
  // Estado del tiempo
  const [timeIndex, setTimeIndex] = useState(1); // Empieza en DAY
  const displayIndex = useDelayedIndex(timeIndex);
  
  // Estado de lluvia
  const [isRaining, setIsRaining] = useState(false);
  const [resetView, setResetView] = useState(0);
  const [screenFocused,setScreenFocused]=useState(false);
  const [displaySettings,setDisplaySettings]=useDisplaySettings();
  const [reducedMotion, setReducedMotion] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const locale = useLocale();
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);
  const rainIntensity = useRainIntensity(isRaining);
  
  return (
    <div className={`${styles.shell} relative isolate grid h-[100dvh] w-full grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden`}>
      {/* Loader con progreso - fuera del Canvas para evitar conflictos */}
      <PipBoyLoaderOverlay />
      
      {/* Capas de fondo con transición suave */}
      <BackgroundLayers displayIndex={displayIndex} />
      
      {/* Overlay de lluvia */}
      <RainOverlay rainIntensity={rainIntensity} />
      
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-2 p-2 sm:p-3 sm:pr-[88px] bg-black/30" aria-label={locale === 'es' ? 'Controles del dispositivo' : 'Device controls'}>
        <div className="flex min-h-16 w-full flex-wrap items-center content-center gap-2 pr-[72px] sm:w-auto sm:pr-0">
          <BackButton />
          <RainControl isRaining={isRaining} onToggle={() => setIsRaining(prev => !prev)} />
          <button type="button" aria-label={locale === 'es' ? 'Recentrar dispositivo' : 'Reset view'} onClick={() => {setScreenFocused(false);setResetView(value => value + 1);}} className="min-h-10 rounded border border-green-500/40 bg-black/70 px-3 py-2 font-mono text-xs text-green-200 hover:bg-green-900/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-300">
            {locale === 'es' ? 'CENTRAR' : 'CENTER'}
          </button>
          <button type="button" aria-pressed={screenFocused} aria-label={locale==='es'?'Pantalla: enfocar':'Screen: focus'} onClick={()=>setScreenFocused(value=>!value)} className="min-h-11 rounded border border-green-500/50 bg-black/70 px-3 py-2 font-mono text-xs text-green-200 hover:bg-green-900/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-300 aria-pressed:bg-green-900">{locale==='es'?'PANTALLA':'SCREEN'}</button>
          <DisplayControl settings={displaySettings} onChange={setDisplaySettings}/>
        </div>
        <TimeControl timeIndex={timeIndex} onTimeChange={setTimeIndex} />
      </header>
      <div className="relative z-10 min-h-0 min-w-0" data-pipboy-stage>
      {/* Canvas 3D a pantalla completa */}
      <Canvas
        className="absolute inset-0"
        camera={{ position: [0, 0, 6], fov: 45 }}
        style={{ background: 'transparent' }}
        shadows
      >
        <Suspense fallback={<PipBoyLoader />}>
          <Scene3DContent displaySettings={displaySettings} timeIndex={timeIndex} rainIntensity={rainIntensity} resetView={resetView} reducedMotion={reducedMotion} screenFocused={screenFocused} screenLabel={locale==='es'?(screenFocused?'Terminal 3D interactiva. Q/E, W/S y Enter para navegar.':'Terminal 3D interactiva. Controles derechos: selector de pestaña, siguiente elemento, abrir o volver. Q/E, W/S y Enter para navegar.'):(screenFocused?'Interactive 3D terminal. Q/E, W/S and Enter to navigate.':'Interactive 3D terminal. Right controls: mode selector, next item, open/back. Q/E, W/S and Enter to navigate.')} />
          
          {/* Post-processing effects - Sutiles para no afectar mucho el dispositivo */}
          <EffectComposer>
            {/* Glitch - Efecto de interferencia durante el boot */}
            <GlitchEffect ref={reducedMotion ? undefined : glitchRef} duration={80} intensity={0.1} />
            
            {/* Bloom - Glow verde estilo Pip-Boy */}
            <Bloom 
              intensity={0.22}
              luminanceThreshold={0.75}
              luminanceSmoothing={0.20}
              mipmapBlur
            />
            
            {/* Vignette - Oscurecimiento en esquinas (sutil) */}
            <Vignette 
              offset={0.60}
              darkness={0.25}
            />
          </EffectComposer>
        </Suspense>
      </Canvas>
      </div>
      <div className="relative z-20"><Instructions screenFocused={screenFocused} /></div>
    </div>
  );
}
