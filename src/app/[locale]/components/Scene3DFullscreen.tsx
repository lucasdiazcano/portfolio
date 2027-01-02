'use client';

import { Canvas } from '@react-three/fiber';
import { Suspense, useEffect, useRef, useState } from 'react';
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
import type {EffectComposer as ComposerInstance} from "postprocessing";
import { useLocale } from 'next-intl';
import styles from './PipBoyFullscreen.module.css';
import DisplayControl from './3d/ui/DisplayControl';
import {usePipBoyStore} from './3d/store';
import {labVisitPath} from './3d/ui/pipBoyLabDirectory';
import {useDisplaySettings} from './3d/display/useDisplaySettings';
import { PipBoyLoader, PipBoyLoaderOverlay } from './3d/ui/PipBoyLoader';
import {pipBoyDemandRequested,pipBoyReferenceCRT,pipBoyStaticReady,pipBoyFrameLoop} from './3d/render/pipBoyFramePolicy';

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
  const labVisit=usePipBoyStore(s=>labVisitPath(s,locale));
  const scenicComposer=useRef<ComposerInstance|null>(null);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);
  const rainIntensity = useRainIntensity(isRaining);
  const [renderSearch]=useState(()=>typeof window==='undefined'?'':window.location.search),demandRequested=pipBoyDemandRequested(renderSearch);
  const [surface,setSurface]=useState<HTMLCanvasElement|null>(null),[staticReady,setStaticReady]=useState(false);
  useEffect(()=>{
    if(!surface||!demandRequested)return;
    // Readiness disappears during context loss. Do not reconfigure the Canvas or
    // rebuild composer passes while WebGL context attributes are unavailable.
    // The actual restored event resumes readiness sampling and existing scene,
    // CRT and lighting restore handlers invalidate the root.
    const context=surface.getContext('webgl2');
    const sync=()=>{if(context?.isContextLost())return;setStaticReady(pipBoyStaticReady(surface.dataset));};
    const observer=new MutationObserver(sync);
    observer.observe(surface,{attributes:true,attributeFilter:['data-screen-ready','data-mojave-ready','data-mojave-mode','data-mojave-clouds']});
    surface.addEventListener('webglcontextrestored',sync);
    sync();
    return()=>{observer.disconnect();surface.removeEventListener('webglcontextrestored',sync);};
  },[surface,demandRequested]);
  const frameloop=pipBoyFrameLoop({requested:demandRequested,referenceCrt:pipBoyReferenceCRT(renderSearch),reducedMotion,isRaining,rainIntensity,ready:staticReady});
  useEffect(()=>{if(!surface)return;surface.setAttribute('data-pipboy-frameloop',frameloop);return()=>surface.removeAttribute('data-pipboy-frameloop');},[surface,frameloop]);
  
  return (
    <div className={`${styles.shell} relative isolate grid h-[100dvh] w-full grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden`}>
      {/* Loader con progreso - fuera del Canvas para evitar conflictos */}
      <PipBoyLoaderOverlay />
      
      {/* Capas de fondo con transición suave */}
      <BackgroundLayers displayIndex={displayIndex} />
      
      {/* Overlay de lluvia */}
      <RainOverlay rainIntensity={rainIntensity} />
      
      <header className={`relative z-20 ${styles.toolbar}`} aria-label={locale==='es'?'Controles del dispositivo':'Device controls'}>
        <div role="group" aria-label={locale==='es'?'Vista del dispositivo':'Device view'} className={styles.viewGroup}>
          <div className={styles.groupTitle}>{locale==='es'?'VISTA DEL DISPOSITIVO':'DEVICE VIEW'}</div>
          <div className={styles.viewButtons}>
            <BackButton/>
            <button type="button" aria-label={locale==='es'?'Recentrar dispositivo':'Reset view'} onClick={()=>{setScreenFocused(false);setResetView(value=>value+1);}} className={styles.instrumentButton}>{locale==='es'?'CENTRAR':'CENTER'}</button>
            <button type="button" aria-pressed={screenFocused} aria-label={locale==='es'?'Pantalla: enfocar':'Screen: focus'} onClick={()=>setScreenFocused(value=>!value)} className={styles.instrumentButton}><span className={styles.screenFull}>{locale==='es'?'PANTALLA':'SCREEN'}</span><span className={styles.screenShort} aria-hidden="true">{locale==='es'?'PANT.':'SCREEN'}</span></button>
            <DisplayControl settings={displaySettings} onChange={setDisplaySettings}/>
          </div>
        </div>
        <TimeControl timeIndex={timeIndex} onTimeChange={setTimeIndex} rainControl={<RainControl isRaining={isRaining} onToggle={()=>setIsRaining(prev=>!prev)}/>}/>
      </header>
      <div className="relative z-10 min-h-0 min-w-0" data-pipboy-stage>
      {/* The visible CRT has the same deliberate action. A keyboard focusable
          native same-origin link provides semantic access without extra layout. */}
      {labVisit&&<a href={labVisit} className="sr-only focus:not-sr-only focus:absolute focus:z-30 focus:left-3 focus:top-3 focus:bg-black focus:p-3 focus:text-white">{locale==='es'?'Visitar proyecto del laboratorio':'Visit laboratory project'}</a>}
      {/* Canvas 3D a pantalla completa */}
      <Canvas
        className="absolute inset-0"
        camera={{ position: [0, 0, 6], fov: 45 }}
        frameloop={frameloop}
        onCreated={state=>setSurface(state.gl.domElement)}
        style={{ background: 'transparent' }}
        shadows
      >
        <Suspense fallback={<PipBoyLoader />}>
          <Scene3DContent scenicBackground scenicComposer={scenicComposer} displaySettings={displaySettings} timeIndex={timeIndex} rainIntensity={rainIntensity} resetView={resetView} reducedMotion={reducedMotion} screenFocused={screenFocused} screenLabel={locale==='es'?(screenFocused?'Terminal 3D interactiva. Q/E, W/S y Enter para navegar.':'Terminal 3D interactiva. Controles derechos: selector de pestaña, siguiente elemento, abrir o volver. Q/E, W/S y Enter para navegar.'):(screenFocused?'Interactive 3D terminal. Q/E, W/S and Enter to navigate.':'Interactive 3D terminal. Right controls: mode selector, next item, open/back. Q/E, W/S and Enter to navigate.')} />
          
          {/* Post-processing effects - Sutiles para no afectar mucho el dispositivo */}
          <EffectComposer ref={scenicComposer}>
            {/* Glitch - Efecto de interferencia durante el boot */}
            <GlitchEffect ref={reducedMotion ? undefined : glitchRef} enabled={frameloop!=='demand'} duration={80} intensity={0.1} />
            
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
