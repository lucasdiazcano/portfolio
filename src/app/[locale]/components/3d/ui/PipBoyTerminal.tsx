'use client';

import { useRef, useState, useEffect, useMemo, useLayoutEffect, type RefObject } from 'react';
import { useLocale } from 'next-intl';
import { useFrame, useThree } from '@react-three/fiber';
import { RenderTexture, OrthographicCamera } from '@react-three/drei';
import CrtRenderTexture from '../render/CrtRenderTexture';
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';

import PipBoyDevice from '../models/PipBoyMkIVDevice';
import { MKIV_LAYOUT } from '../models/mkIVLayout';
import { createMkIVScreen } from '../models/mkIVGeometry';
import TerminalContent from '../ui/TerminalContent';
import { ScreenDroplets } from '../effects';
import { crtViewWidth, CRT_VIEW_HEIGHT, CRT_SCANLINE_DEPTH, CRT_SCANLINE_CYCLES, CRT_FLICKER, CRT_VIGNETTE } from './pipBoyScreen';
import { SCREEN_CONFIG } from '../config';
import { PIPBOY_TABS, usePipBoyStore, type PortfolioProject, type PortfolioSkill } from '../store';
import {skillSelectionFromUv} from './pipBoySkillLayout';
import {statsSelectionFromUv} from './pipBoyStatsLayout';
import {dataSelectionFromUv} from './pipBoyDataLayout';
import {projectActionFromUv} from './pipBoyProjectLayout';
import {careerBoundary,labCase,visitSelectedLab} from './pipBoyLabDirectory';
import { focusedTabFromUv } from './pipBoyScreenFocus';
import { compactFocused, compactItems, compactActionFromUv, stepCompact, compactCursorKey, compactCursorPage, withCompactCursor, type CompactCursors } from './pipBoyCompact';
import { useDataTabContent, useProfileData } from '../hooks/usePortfolioData';
import CompactTerminal from './CompactTerminal';
import { pickKnob, activateKnob, gestureDistance, KNOB_GESTURE_PX, type KnobId } from '../models/pipBoyKnobs';

import {DEFAULT_DISPLAY,PHOSPHORS,linearPhosphor,type DisplaySettings} from '../display/phosphor';

const EMPTY_PROJECTS:PortfolioProject[]=[],EMPTY_SKILLS:PortfolioSkill[]=[];

interface PipBoyTerminalProps {
  displaySettings?:DisplaySettings;
  rainIntensity?: number;
  reducedMotion?: boolean;
  screenFocused?: boolean;
  screenRef?: RefObject<THREE.Mesh|null>;
  timeIndex?: number; // Para ajustar intensidad según hora del día
}

/**
 * Componente principal del terminal PipBoy
 * Incluye el dispositivo, pantalla con RenderTexture, luz emisiva y efectos de lluvia
 */
export default function PipBoyTerminal({ displaySettings=DEFAULT_DISPLAY,rainIntensity = 0, timeIndex = 1, reducedMotion = false, screenFocused = false, screenRef }: PipBoyTerminalProps) {
  const groupRef=useRef<THREE.Group>(null);
  const localScreenRef=useRef<THREE.Mesh>(null);
  const actualScreenRef=screenRef??localScreenRef;
  const [passMode]=useState(()=>typeof window==='undefined'?null:new URLSearchParams(window.location.search).get('crtPass'));
  const dreiReference=passMode==='drei',cached=passMode!=='continuous';
  const screenGeometry=useMemo(()=>createMkIVScreen(MKIV_LAYOUT.screen.width,MKIV_LAYOUT.screen.height,MKIV_LAYOUT.screen.radius),[]);
  useEffect(()=>()=>screenGeometry.dispose(),[screenGeometry]);
  const viewWidth = crtViewWidth(SCREEN_CONFIG.width, SCREEN_CONFIG.height);
  const canvas=useThree(state=>state.gl.domElement),camera=useThree(state=>state.camera),invalidate=useThree(state=>state.invalidate);
  const {width,height}=useThree(state=>state.size);
  const compact=compactFocused(screenFocused,width,height,SCREEN_CONFIG.width/SCREEN_CONFIG.height);
  const locale=useLocale(),es=locale==='es',profile=useProfileData(),data=useDataTabContent();
  const tab=usePipBoyStore(state=>compact?state.currentTab:'STATS'),selected=usePipBoyStore(state=>compact?state.selectedItemIndex:0),detail=usePipBoyStore(state=>compact&&state.isViewingDetail);
  const projects=usePipBoyStore(state=>compact?state.projects:EMPTY_PROJECTS),skills=usePipBoyStore(state=>compact?state.skills:EMPTY_SKILLS);
  const items=compact?compactItems(tab,detail,{profile,data,projects,skills},es):[];
  const visit=compact&&detail&&tab==='PROJECTS'&&!!labCase(projects[selected]);
  const [cursors,setCursors]=useState<CompactCursors>({});
  const item=items[selected]??null,page=compactCursorPage(cursors,compactCursorKey(tab,detail,selected),item?.pages.length??0);
  const step=(direction:-1|1)=>{
    const next=stepCompact(items,selected,page,direction,detail);
    if(next.index!==selected)usePipBoyStore.getState().selectItem(next.index);
    setCursors(previous=>withCompactCursor(previous,compactCursorKey(tab,detail,next.index),next.page,items[next.index]?.pages.length??0));
  };
  // The native listeners must retain the same pointer-down state across a React
  // render; only their most recent navigation action changes.
  const stepRef=useRef(step);
  useLayoutEffect(()=>{stepRef.current=step;});
  useLayoutEffect(()=>{
    canvas.setAttribute('data-terminal-layout',compact?'compact':'standard');
    if(compact){canvas.setAttribute('data-compact-page',String(page));canvas.setAttribute('data-compact-pages',String(item?.pages.length??0));}
    else{canvas.removeAttribute('data-compact-page');canvas.removeAttribute('data-compact-pages');}
    return()=>{canvas.removeAttribute('data-terminal-layout');canvas.removeAttribute('data-compact-page');canvas.removeAttribute('data-compact-pages');};
  },[canvas,compact,page,item?.pages.length]);
  useEffect(()=>{
    if(!compact)return;
    const key=(event:KeyboardEvent)=>{
      const target=event.target as HTMLElement|null;
      if(event.altKey||event.ctrlKey||event.metaKey||event.defaultPrevented||target?.closest?.('button,a,input,textarea,select,[contenteditable="true"],[role="button"]'))return;
      const direction=['w','W','ArrowUp'].includes(event.key)?-1:['s','S','ArrowDown'].includes(event.key)?1:0;
      if(direction){event.preventDefault();event.stopPropagation();stepRef.current(direction);}
    };
    // Keep the existing body/canvas keyboard scope, but consume W/S before the
    // legacy item handler so a compact content page is never skipped.
    window.addEventListener('keydown',key,{capture:true});
    return()=>window.removeEventListener('keydown',key,{capture:true});
  },[compact]);
  // Portal event priority can depend on which content currently occupies the texture.
  // Capture only a matched focused tab from the actual physical CRT mesh, before
  // any virtual-scene handlers get a chance to consume the same click.
  useEffect(()=>{
    if(!screenFocused || !screenRef)return;
    const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
    let down: {x:number;y:number}|null=null;
    type VisitGesture={pointerId:number;origin:{x:number;y:number};max:number;released:boolean;projectId:string};
    let visitGesture:VisitGesture|null=null;
    function hitUv(x:number,y:number){
      if(!screenRef?.current)return null;
      const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return null;
      pointer.set((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2);ray.setFromCamera(pointer,camera);
      return ray.intersectObject(screenRef.current,false)[0]?.uv??null;
    }
    function isVisitHit(x:number,y:number){
      const state=usePipBoyStore.getState();
      if(state.currentTab!=='PROJECTS'||!state.isViewingDetail||!labCase(state.getCurrentProject()))return false;
      const uv=hitUv(x,y);if(!uv)return false;
      return (compact?compactActionFromUv(uv.x,uv.y,viewWidth,CRT_VIEW_HEIGHT,true,true,true):projectActionFromUv(uv.x,uv.y,viewWidth,CRT_VIEW_HEIGHT,state.selectedItemIndex,state.projects.length,true,careerBoundary(state.projects),true))?.kind==='visit';
    }
    function pointerDown(event:PointerEvent){
      down=event.isPrimary&&event.button===0?{x:event.clientX,y:event.clientY}:null;visitGesture=null;
      if(down&&isVisitHit(down.x,down.y)){const project=usePipBoyStore.getState().getCurrentProject();if(project)visitGesture={pointerId:event.pointerId,origin:down,max:0,released:false,projectId:project.id};}
    }
    function pointerCancel(){down=null;visitGesture=null;}
    const additional=(event:PointerEvent)=>{if(visitGesture&&event.pointerId!==visitGesture.pointerId)visitGesture=null;};
    const move=(event:PointerEvent)=>{if(!visitGesture||visitGesture.released||event.pointerId!==visitGesture.pointerId)return;
      const points=[...(event.getCoalescedEvents?.()??[]),event].map(p=>({x:p.clientX,y:p.clientY}));visitGesture.max=Math.max(visitGesture.max,gestureDistance(visitGesture.origin,points));
    };
    const up=(event:PointerEvent)=>{if(visitGesture?.pointerId===event.pointerId){move(event);if(visitGesture){if(isVisitHit(event.clientX,event.clientY)&&visitGesture.projectId===usePipBoyStore.getState().getCurrentProject()?.id)visitGesture.released=true;else visitGesture=null;}}};
    const cancelVisit=()=>{visitGesture=null;};
    function click(event:MouseEvent){
      const origin=down,gesture=visitGesture;down=null;visitGesture=null;
      if(!origin||Math.hypot(event.clientX-origin.x,event.clientY-origin.y)>8||event.button!==0 || !screenRef?.current)return;
      const uv=hitUv(event.clientX,event.clientY);if(!uv)return;
      const state=usePipBoyStore.getState();
      const deliberate=!!gesture?.released&&gesture.projectId===state.getCurrentProject()?.id&&gesture.max<=KNOB_GESTURE_PX&&gestureDistance(gesture.origin,[{x:event.clientX,y:event.clientY}])<=KNOB_GESTURE_PX;
      if(compact){
        const action=compactActionFromUv(uv.x,uv.y,viewWidth,CRT_VIEW_HEIGHT,state.isViewingDetail,state.currentTab==='PROJECTS'&&!!state.getCurrentProject(),!!labCase(state.getCurrentProject()));
        if(!action)return;
        event.stopImmediatePropagation();
        if(action.kind==='tab')state.setTab(PIPBOY_TABS[action.index]);
        else if(action.kind==='detail')state.toggleDetail();
        else if(action.kind==='visit'){if(deliberate)visitSelectedLab(locale);}
        else stepRef.current(action.direction);
        return;
      }
      if(state.currentTab==='PROJECTS'){
        const action=projectActionFromUv(uv.x,uv.y,viewWidth,CRT_VIEW_HEIGHT,state.selectedItemIndex,state.projects.length,state.isViewingDetail,careerBoundary(state.projects),!!labCase(state.getCurrentProject()));
        if(action){event.stopImmediatePropagation();if(action.kind==='select')state.selectItem(action.index);else if(action.kind==='open')state.openDetail();else if(action.kind==='visit'){if(deliberate)visitSelectedLab(locale);}else state.closeDetail();return;}
      }
      if(state.currentTab==='SKILLS'&&!state.isViewingDetail){
        const selected=skillSelectionFromUv(uv.x,uv.y,viewWidth,CRT_VIEW_HEIGHT,state.selectedItemIndex,state.skills.length);
        if(selected!==null){event.stopImmediatePropagation();state.selectItem(selected);return;}
      }
      if(state.currentTab==='STATS'&&!state.isViewingDetail){
        const selected=statsSelectionFromUv(uv.x,uv.y,viewWidth,CRT_VIEW_HEIGHT);
        if(selected!==null){event.stopImmediatePropagation();state.selectItem(selected);return;}
      }
      if(state.currentTab==='DATA'&&!state.isViewingDetail){
        const selected=dataSelectionFromUv(uv.x,uv.y,viewWidth,CRT_VIEW_HEIGHT);
        if(selected!==null){event.stopImmediatePropagation();state.selectItem(selected);return;}
      }
      if(state.isViewingDetail)return;
      const index=focusedTabFromUv(uv.x,uv.y,viewWidth,CRT_VIEW_HEIGHT);
      if(index!==null){event.stopImmediatePropagation();usePipBoyStore.getState().setTab(PIPBOY_TABS[index]);}
    }
    canvas.addEventListener('pointerdown',pointerDown,{capture:true});
    canvas.addEventListener('pointercancel',pointerCancel,{capture:true});
    canvas.addEventListener('click',click,{capture:true});
    window.addEventListener('pointerdown',additional,{capture:true});window.addEventListener('pointermove',move,{capture:true});window.addEventListener('pointerup',up,{capture:true});window.addEventListener('pointercancel',cancelVisit,{capture:true});window.addEventListener('blur',cancelVisit);
    return()=>{canvas.removeEventListener('pointerdown',pointerDown,{capture:true});canvas.removeEventListener('pointercancel',pointerCancel,{capture:true});canvas.removeEventListener('click',click,{capture:true});window.removeEventListener('pointerdown',additional,{capture:true});window.removeEventListener('pointermove',move,{capture:true});window.removeEventListener('pointerup',up,{capture:true});window.removeEventListener('pointercancel',cancelVisit,{capture:true});window.removeEventListener('blur',cancelVisit);};
  },[screenFocused,screenRef,canvas,camera,viewWidth,compact,locale]);
  // Device controls are real visible geometry, never a second overlay. Keep
  // OrbitControls' normal pointer flow: only a completed small tap is consumed.
  useEffect(()=>{
    if(screenFocused)return;
    type Gesture={id:KnobId;pointerId:number;origin:{x:number;y:number};max:number;released:boolean};
    let gesture:Gesture|null=null;
    const hit=(x:number,y:number)=>groupRef.current?pickKnob(groupRef.current,camera,canvas.getBoundingClientRect(),x,y,MKIV_LAYOUT.controls):null;
    const down=(event:PointerEvent)=>{
      gesture=null;if(!event.isPrimary||event.button!==0)return;
      const id=hit(event.clientX,event.clientY);
      if(id)gesture={id,pointerId:event.pointerId,origin:{x:event.clientX,y:event.clientY},max:0,released:false};
    };
    const additional=(event:PointerEvent)=>{if(gesture&&event.pointerId!==gesture.pointerId)gesture=null;};
    const move=(event:PointerEvent)=>{
      if(!gesture||gesture.released||event.pointerId!==gesture.pointerId)return;
      const points=[...(event.getCoalescedEvents?.()??[]),event].map(p=>({x:p.clientX,y:p.clientY}));
      gesture.max=Math.max(gesture.max,gestureDistance(gesture.origin,points));
    };
    const up=(event:PointerEvent)=>{if(gesture?.pointerId===event.pointerId){move(event);if(gesture)gesture.released=true;}};
    const cancel=()=>{gesture=null;};
    const click=(event:MouseEvent)=>{
      const candidate=gesture;gesture=null;
      if(!candidate?.released||event.button!==0||candidate.max>KNOB_GESTURE_PX||gestureDistance(candidate.origin,[{x:event.clientX,y:event.clientY}])>KNOB_GESTURE_PX)return;
      if(hit(event.clientX,event.clientY)!==candidate.id)return;
      event.stopImmediatePropagation();activateKnob(usePipBoyStore.getState(),candidate.id,event.shiftKey);
    };
    canvas.addEventListener('pointerdown',down,{capture:true});canvas.addEventListener('click',click,{capture:true});
    window.addEventListener('pointerdown',additional,{capture:true});window.addEventListener('pointermove',move,{capture:true});window.addEventListener('pointerup',up,{capture:true});window.addEventListener('pointercancel',cancel,{capture:true});window.addEventListener('blur',cancel);
    return()=>{canvas.removeEventListener('pointerdown',down,{capture:true});canvas.removeEventListener('click',click,{capture:true});window.removeEventListener('pointerdown',additional,{capture:true});window.removeEventListener('pointermove',move,{capture:true});window.removeEventListener('pointerup',up,{capture:true});window.removeEventListener('pointercancel',cancel,{capture:true});window.removeEventListener('blur',cancel);};
  },[screenFocused,canvas,camera]);
  const screenLightRef = useRef<THREE.RectAreaLight>(null);
  const crtMatRef = useRef<THREE.ShaderMaterial>(null);
  const [hovered, setHovered] = useState(false);

  const crtUniforms = useMemo(() => ({
    uTexture: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uScanlineIntensity: { value: CRT_SCANLINE_DEPTH },
    uScanlineCycles: { value: CRT_SCANLINE_CYCLES },
    uFlickerIntensity: { value: CRT_FLICKER },
    uVignetteIntensity: { value: CRT_VIGNETTE },
    uTint: { value: new THREE.Vector3(0.96, 1.0, 0.98) },
    uAlternatePhosphor: {value: false},
    uPhosphor: {value:new THREE.Vector3(1,1,1)},
    uBrightness: {value:1},
  }), []);
  
  useLayoutEffect(()=>{
    crtUniforms.uAlternatePhosphor.value=displaySettings.phosphor!=='green';
    crtUniforms.uPhosphor.value.set(...linearPhosphor(displaySettings.phosphor));
    crtUniforms.uBrightness.value=displaySettings.brightness;
    canvas.setAttribute('data-phosphor',displaySettings.phosphor);
    canvas.setAttribute('data-phosphor-brightness',String(displaySettings.brightness));invalidate();
  },[canvas,crtUniforms,displaySettings,invalidate]);

  // Inicializar RectAreaLight helpers (necesario para que funcione correctamente)
  useEffect(() => {
    RectAreaLightUniformsLib.init();
  }, []);
  
  // Intensidad de la luz de la pantalla según hora del día
  // Más brillante de noche, más tenue de día
  const screenLightIntensity = timeIndex === 3 ? 2.2 : timeIndex === 0 ? 1.1 : timeIndex === 2 ? 1.4 : 0.8;

  const stationary = reducedMotion || screenFocused;
  // Child layout effect fixes the actual plane before the parent derives camera fit.
  useLayoutEffect(() => {
    if (!stationary || !groupRef.current) return;
    groupRef.current.position.y = 0;
    groupRef.current.rotation.set(0,0,0);
    groupRef.current.updateWorldMatrix(true,true);invalidate();
  }, [stationary,invalidate]);
  useLayoutEffect(()=>{invalidate();},[invalidate,hovered,timeIndex,rainIntensity,screenFocused,reducedMotion]);
  useFrame((state) => {
    if (groupRef.current) {
      // Movimiento flotante suave
      groupRef.current.position.y = stationary ? 0 : Math.sin(state.clock.elapsedTime * 0.5) * 0.05;
      groupRef.current.rotation.y = stationary ? 0 : Math.sin(state.clock.elapsedTime * 0.3) * 0.03;
      groupRef.current.rotation.x = stationary ? 0 : Math.sin(state.clock.elapsedTime * 0.2) * 0.02;
    }
    
    // Efecto de parpadeo sutil en la luz de la pantalla
    if (screenLightRef.current) {
      const flicker = stationary ? 1 : 1 + Math.sin(state.clock.elapsedTime * 30) * 0.02;
      screenLightRef.current.intensity = screenLightIntensity * flicker * displaySettings.brightness;
    }
    if (crtMatRef.current) {
      crtMatRef.current.uniforms.uTime.value = stationary ? 0 : state.clock.elapsedTime;
    }
  });

  const terminalScene=<>
              <OrthographicCamera
                makeDefault
                manual
                left={-viewWidth / 2}
                right={viewWidth / 2}
                top={CRT_VIEW_HEIGHT / 2}
                bottom={-CRT_VIEW_HEIGHT / 2}
                near={0.1}
                far={100}
                position={[0, 0, 5]}
              />
              <TerminalContent hovered={hovered} reducedMotion={reducedMotion} screenFocused={screenFocused} compactRevision={compact?JSON.stringify([tab,detail,selected,page,item?.label,item?.pages[page],item?.pages.length,items.length,es,visit]):''} compact={compact?<CompactTerminal es={es} tabIndex={PIPBOY_TABS.indexOf(tab)} detail={detail} project={tab==='PROJECTS'} visit={visit} item={item} index={selected} count={items.length} page={page}/>:null} />
  </>;
  const textureProps={attach:'uniforms-uTexture-value',anisotropy:16,width:SCREEN_CONFIG.resolution[0],height:SCREEN_CONFIG.resolution[1]};
  return (
    <group 
      ref={groupRef}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
      scale={MKIV_LAYOUT.scale}
      rotation={[0.05, 0, 0]}
    >
      <PipBoyDevice hovered={hovered} timeIndex={timeIndex} interactiveKnobs={!screenFocused} reducedMotion={reducedMotion}>
        {/* Luz emitida por la pantalla - ilumina el entorno */}
        <rectAreaLight
          ref={screenLightRef}
          position={[MKIV_LAYOUT.screen.center[0],MKIV_LAYOUT.screen.center[1],MKIV_LAYOUT.screen.center[2]+.045]}
          width={SCREEN_CONFIG.width * 0.9}
          height={SCREEN_CONFIG.height * 0.9}
          color={PHOSPHORS[displaySettings.phosphor]}
          intensity={screenLightIntensity * displaySettings.brightness}
        />
        
        {/* Pantalla con contenido renderizado y shader CRT real */}
        <mesh ref={actualScreenRef} position={MKIV_LAYOUT.screen.center} geometry={screenGeometry}>
          <shaderMaterial
            ref={crtMatRef}
            uniforms={crtUniforms}
            toneMapped={false}
            vertexShader={`
              varying vec2 vUv;
              void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
              }
            `}
            fragmentShader={`
              uniform sampler2D uTexture;
              uniform float uTime;
              uniform float uScanlineIntensity;
              uniform float uScanlineCycles;
              uniform float uFlickerIntensity;
              uniform float uVignetteIntensity;
              uniform vec3 uTint;
              uniform bool uAlternatePhosphor;
              uniform vec3 uPhosphor;
              uniform float uBrightness;
              varying vec2 vUv;
              void main() {
                // Undistorted coordinates are also the original interactive UVs.
                vec4 sampleColor = texture2D(uTexture, vUv);
                float phase = vUv.y * uScanlineCycles;
                float visibility = 1.0 - smoothstep(0.35, 1.0, fwidth(phase));
                // Multiplicative, bounded transmission: never invent alternating light
                // in black pixels; keep the same mean at every projected scale.
                float mask = 1.0 - 0.5 * uScanlineIntensity *
                  (1.0 + visibility * cos(6.28318530718 * phase));
                vec2 centered = vUv - 0.5;
                float vignette = 1.0 - uVignetteIntensity * 2.0 * dot(centered, centered);
                float flicker = 1.0 + sin(uTime * 12.0) * uFlickerIntensity;
                vec3 color = max(sampleColor.rgb, vec3(0.0)) * mask * vignette * flicker * uTint;
                // Default green at 100% follows the exact legacy path.
                if (uAlternatePhosphor || uBrightness != 1.0) {
                  if (uAlternatePhosphor) {
                    float Y = dot(color, vec3(.2126,.7152,.0722));
                    color = Y * uPhosphor;
                  }
                  color *= uBrightness;
                  // Uniform radiance compression preserves hue at high intensity.
                  color /= max(1.0,max(color.r,max(color.g,color.b)));
                }
                gl_FragColor = vec4(color, 1.0);
                #include <colorspace_fragment>
              }
            `}
          >
            {dreiReference
              ? <RenderTexture {...textureProps}>{terminalScene}</RenderTexture>
              : <CrtRenderTexture {...textureProps} screenRef={actualScreenRef} cached={cached}>{terminalScene}</CrtRenderTexture>}
          </shaderMaterial>
        </mesh>
        
        {/* Gotas de lluvia en la pantalla */}
        <ScreenDroplets intensity={rainIntensity} screenCenter={MKIV_LAYOUT.screen.center} screenWidth={SCREEN_CONFIG.width} screenHeight={SCREEN_CONFIG.height} />
      </PipBoyDevice>
    </group>
  );
}
