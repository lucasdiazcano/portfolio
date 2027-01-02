'use client';

import Text from './PipBoyText';
import {useLocale} from 'next-intl';
import { useRef, useState, useEffect, useCallback, useLayoutEffect, type ReactNode } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import gsap from 'gsap';
import {useCrtInvalidation} from '../render/crtInvalidationContext';
import {CRT_TYPE} from './pipBoyTypography';
import { PIPBOY_COLORS } from '../types';
import { usePipBoyStore, PIPBOY_TABS, selectCurrentTab, selectIsViewingDetail, type PipBoyStore, type PipBoyTab } from '../store';
import { StatsView, ProjectListView, ProjectDetailView, SkillsView, DataView } from './views';

/**
 * Overlay de encendido con efecto flicker
 */
function PowerOnOverlay({ onComplete }: { onComplete: () => void }) {
  const overlayRef = useRef<THREE.Mesh>(null);
  const [bootText, setBootText] = useState('');
  const revisions=useCrtInvalidation();
  
  useEffect(() => {
    if (!overlayRef.current) return;
    const release=revisions?.beginAnimation();
    let finalTween:gsap.core.Tween|undefined;
    
    const bootSequence = [
      'INITIALIZING...',
      'LOADING KUKINO OS...',
      'CALIBRATING DISPLAY...',
      'SYSTEMS ONLINE',
    ];
    
    const tl = gsap.timeline({
      onComplete: () => {
        // Fade out final
        finalTween=gsap.to(overlayRef.current!, {
          visible: false,
          duration: 0,
          delay: 0.3,
          onComplete:()=>{onComplete();release?.()},
        });
      }
    });
    
    // Flicker inicial - pantalla que se enciende
    const material = overlayRef.current.material as THREE.MeshBasicMaterial;
    
    tl.set(material, { opacity: 1 })
      .to(material, { opacity: 0.3, duration: 0.05 })
      .to(material, { opacity: 0.9, duration: 0.03 })
      .to(material, { opacity: 0.1, duration: 0.08 })
      .to(material, { opacity: 0.8, duration: 0.04 })
      .to(material, { opacity: 0.2, duration: 0.06 })
      .to(material, { opacity: 0.95, duration: 0.05 })
      .to(material, { opacity: 0.4, duration: 0.03 })
      .to(material, { opacity: 1, duration: 0.1 });
    
    // Boot text sequence
    bootSequence.forEach((text, i) => {
      tl.call(() => setBootText(text), [], i * 0.3 + 0.5);
    });
    
    // Fade out overlay
    tl.to(material, { 
      opacity: 0, 
      duration: 0.4, 
      ease: 'power2.inOut',
      delay: 0.2 
    });
    
    return () => {
      tl.kill();finalTween?.kill();release?.();
    };
  }, [onComplete,revisions]);
  
  return (
    <group position={[0, 0, 0.1]}>
      <mesh ref={overlayRef}>
        <planeGeometry args={[6, 4]} />
        <meshBasicMaterial color="#001a00" transparent opacity={1} />
      </mesh>
      <Text
        position={[0, 0, 0.01]}
        fontSize={0.15}
        color={PIPBOY_COLORS.screenText}
        anchorX="center"
      >
        {bootText}
      </Text>
    </group>
  );
}

interface TerminalContentProps {
  hovered: boolean;
  reducedMotion?: boolean;
  screenFocused?: boolean;
  compact?: ReactNode;
  compactRevision?: string;
}

/**
 * Header con tabs navegables estilo Fallout
 */
function TabHeader({screenFocused=false}:{screenFocused?:boolean}) {
  const es=useLocale()==='es';
  const currentTabIndex = usePipBoyStore((state: PipBoyStore) => state.currentTabIndex);
  const setTab = usePipBoyStore((state: PipBoyStore) => state.setTab);
  const isViewingDetail = usePipBoyStore(selectIsViewingDetail);
  
  // No mostrar tabs cuando estamos en vista de detalle
  if (isViewingDetail) return null;
  
  return (
    <group position={[0, 1.5, 0]}>
      {PIPBOY_TABS.map((tab: PipBoyTab, i: number) => {
        const isActive = currentTabIndex === i;
        const spacing = 0.95;
        const xPos = (i - (PIPBOY_TABS.length - 1) / 2) * spacing;
        
        return (
          <group key={tab} position={[xPos, 0, 0]}>
            {/* Fondo activo */}
            {isActive && (
              <mesh position={[0, -.16, -0.01]}>
                <planeGeometry args={[0.85, 0.024]} />
                <meshBasicMaterial color={PIPBOY_COLORS.screenText} />
              </mesh>
            )}
            
            <Text
              fontSize={0.18}
              color={isActive ? PIPBOY_COLORS.screenText : PIPBOY_COLORS.screenTextMuted}
              anchorX="center"
              onClick={screenFocused ? undefined : () => setTab(tab)}
            >
              {es?['PERFIL','PROY.','HAB.','DATOS'][i]:tab}
            </Text>
          </group>
        );
      })}
      
      {/* Indicadores de navegación Q/E */}
      <Text
        position={[-2, 0, 0]}
        fontSize={0.15}
        color={PIPBOY_COLORS.screenAccent}
        anchorX="center"
      >
        {'[Q]'}
      </Text>
      <Text
        position={[2, 0, 0]}
        fontSize={0.15}
        color={PIPBOY_COLORS.screenAccent}
        anchorX="center"
      >
        {'[E]'}
      </Text>
    </group>
  );
}

/**
 * Contenido dinámico según el tab seleccionado
 * Con efecto de transición animada
 */
function DynamicContent({ reducedMotion = false,screenFocused=false }: { reducedMotion?: boolean;screenFocused?:boolean }) {
  const currentTab = usePipBoyStore(selectCurrentTab);
  const isViewingDetail = usePipBoyStore(selectIsViewingDetail);
  const contentRef = useRef<THREE.Group>(null);
  const [displayTab, setDisplayTab] = useState(currentTab);
  const revisions=useCrtInvalidation();
  
  // Animación de transición entre tabs; detail never waits for decoration.
  useEffect(() => {
    if (!contentRef.current) return;
    if (reducedMotion) {
      // A focused screen displays the currently selected store values immediately.
      // Keep the animation state synchronized for the next non-focused transition.
      let live=true;
      const group=contentRef.current;
      group.position.x=0;group.scale.set(1,1,1);group.visible=true;
      queueMicrotask(()=>{if(live){setDisplayTab(currentTab)}});
      return()=>{live=false};
    }
    
    // Only tabs transition. Detail is real store state and appears immediately.
    if (displayTab !== currentTab) {
      const group=contentRef.current;
      const release=revisions?.beginAnimation();
      const tl = gsap.timeline({onComplete:()=>release?.()});
      
      // Fade out + glitch
      tl.to(contentRef.current.position, {
        x: -0.05,
        duration: 0.05,
        ease: 'power2.in',
      })
      .to(contentRef.current.position, {
        x: 0.08,
        duration: 0.03,
      })
      .to(contentRef.current.position, {
        x: 0,
        duration: 0.05,
      })
      .to(contentRef.current, {
        visible: false,
        duration: 0,
        onComplete: () => {
          setDisplayTab(currentTab);
        }
      })
      // Fade in
      .to(contentRef.current, {
        visible: true,
        duration: 0,
      })
      .from(contentRef.current.scale, {
        x: 1.02,
        y: 0.98,
        duration: 0.1,
        ease: 'power2.out',
      });
      return()=>{tl.kill();group.position.x=0;group.scale.set(1,1,1);group.visible=true;release?.()};
    }
  }, [reducedMotion, currentTab, displayTab,revisions]);
  
  // Si estamos viendo detalle de proyecto
  const visibleTab=reducedMotion?currentTab:displayTab,visibleDetail=isViewingDetail;
  if (visibleDetail && visibleTab === 'PROJECTS') {
    return (
      <group ref={contentRef}>
        <ProjectDetailView screenFocused={screenFocused}/>
      </group>
    );
  }
  
  // Renderizar vista según tab
  const renderView = () => {
    switch (visibleTab) {
      case 'STATS':
        return <StatsView />;
      case 'PROJECTS':
        return <ProjectListView />;
      case 'SKILLS':
        return <SkillsView />;
      case 'DATA':
        return <DataView />;
      default:
        return <StatsView />;
    }
  };
  
  return (
    <group ref={contentRef}>
      {renderView()}
    </group>
  );
}

/**
 * Contenido de la terminal que se renderiza dentro del RenderTexture
 * Ahora conectado al store de Zustand para navegación real
 */
export default function TerminalContent({ hovered, reducedMotion = false, screenFocused = false, compact = null,compactRevision='' }: TerminalContentProps) {
  const es=useLocale()==='es';
  const [isPoweredOn, setIsPoweredOn] = useState(false);
  const poweredOn = useCallback(() => setIsPoweredOn(true), []);
  // GSAP's frame-based clock can lag substantially on a CPU-rendered/mobile GPU.
  // The decorative intro must not gate access to actual terminal content.
  useEffect(() => {
    if (isPoweredOn || reducedMotion) return;
    const deadline = window.setTimeout(poweredOn, 3000);
    return () => window.clearTimeout(deadline);
  }, [isPoweredOn, reducedMotion, poweredOn]);
  const canvas = useThree(state => state.gl.domElement);
  const tab = usePipBoyStore(selectCurrentTab);
  const selected = usePipBoyStore(state => state.selectedItemIndex);
  const detail = usePipBoyStore(selectIsViewingDetail);
  const projectCount=usePipBoyStore(s=>s.projects.length),projectId=usePipBoyStore(s=>s.currentTab==='PROJECTS'?s.projects[s.selectedItemIndex]?.id??'':'');
  const revisions=useCrtInvalidation();
  useLayoutEffect(()=>{revisions?.mark()},[revisions,hovered,reducedMotion,screenFocused,isPoweredOn,es,tab,selected,detail,compactRevision,projectCount,projectId]);
  useEffect(() => {
    canvas.setAttribute('data-screen-ready',String(isPoweredOn || reducedMotion));
    canvas.setAttribute('data-terminal-tab',tab);
    canvas.setAttribute('data-terminal-index',String(selected));
    canvas.setAttribute('data-terminal-detail',String(detail));
    canvas.setAttribute('data-terminal-project-count',String(projectCount));
    if(projectId)canvas.setAttribute('data-terminal-project-id',projectId);else canvas.removeAttribute('data-terminal-project-id');
    return () => {
      canvas.removeAttribute('data-screen-ready');
      canvas.removeAttribute('data-terminal-tab');
      canvas.removeAttribute('data-terminal-index');
      canvas.removeAttribute('data-terminal-detail');
      canvas.removeAttribute('data-terminal-project-count');canvas.removeAttribute('data-terminal-project-id');
    };
  }, [canvas, isPoweredOn, reducedMotion, tab, selected, detail,projectCount,projectId]);
  
  return (
    <>
      {/* Fondo de la pantalla - verde oscuro */}
      <color attach="background" args={[PIPBOY_COLORS.screenBackground]} />
      
      {/* Luz para la escena interna */}
      <ambientLight intensity={2} />
      
      {/* Overlay de encendido con flicker */}
      {!isPoweredOn && !reducedMotion && (
        <PowerOnOverlay onComplete={poweredOn} />
      )}
      
      {/* Contenido principal - solo visible después del boot */}
      {(isPoweredOn || reducedMotion) && (compact ?? (
        <>
          {/* Header con tabs */}
          <TabHeader screenFocused={screenFocused} />

          {/* Línea divisoria */}
          {!detail&&<mesh position={[0, 1.15, 0]}>
            <planeGeometry args={[5.52, 0.012]} />
            <meshBasicMaterial color={PIPBOY_COLORS.screenAccent} />
          </mesh>}

          {/* Contenido dinámico según tab */}
          <DynamicContent reducedMotion={reducedMotion || screenFocused} screenFocused={screenFocused}/>

          {/* Footer */}
          <Text 
            position={[0, CRT_TYPE.statusY, 0]}
            fontSize={CRT_TYPE.statusSize}
            color={PIPBOY_COLORS.screenAccent} 
            anchorX="center"
          >
            {`// PIP-BOY 3000 MARK IV // ${es?'ESTADO':'STATUS'}: ${es?(hovered?'ACTIVO':'ESPERA'):(hovered?'ACTIVE':'STANDBY')}`}
          </Text>
        </>
      ))}
    </>
  );
}
