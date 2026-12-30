'use client';

import { useRef, useState, useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { RenderTexture, OrthographicCamera } from '@react-three/drei';
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';

import PipBoyDevice from '../models/PipBoyDevice';
import TerminalContent from '../ui/TerminalContent';
import { ScreenDroplets } from '../effects';
import { crtViewWidth, CRT_VIEW_HEIGHT, CRT_SCANLINE_DEPTH, CRT_SCANLINE_CYCLES, CRT_FLICKER, CRT_VIGNETTE } from './pipBoyScreen';
import { SCREEN_CONFIG } from '../config';
import { PIPBOY_COLORS } from '../types';

interface PipBoyTerminalProps {
  rainIntensity?: number;
  reducedMotion?: boolean;
  timeIndex?: number; // Para ajustar intensidad según hora del día
}

/**
 * Componente principal del terminal PipBoy
 * Incluye el dispositivo, pantalla con RenderTexture, luz emisiva y efectos de lluvia
 */
export default function PipBoyTerminal({ rainIntensity = 0, timeIndex = 1, reducedMotion = false }: PipBoyTerminalProps) {
  const viewWidth = crtViewWidth(SCREEN_CONFIG.width, SCREEN_CONFIG.height);
  const groupRef = useRef<THREE.Group>(null);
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
  }), []);
  
  // Inicializar RectAreaLight helpers (necesario para que funcione correctamente)
  useEffect(() => {
    RectAreaLightUniformsLib.init();
  }, []);
  
  // Intensidad de la luz de la pantalla según hora del día
  // Más brillante de noche, más tenue de día
  const screenLightIntensity = timeIndex === 3 ? 2.2 : timeIndex === 0 ? 1.1 : timeIndex === 2 ? 1.4 : 0.8;

  useFrame((state) => {
    if (groupRef.current) {
      // Movimiento flotante suave
      groupRef.current.position.y = reducedMotion ? 0 : Math.sin(state.clock.elapsedTime * 0.5) * 0.05;
      groupRef.current.rotation.y = reducedMotion ? 0 : Math.sin(state.clock.elapsedTime * 0.3) * 0.03;
      groupRef.current.rotation.x = reducedMotion ? 0 : Math.sin(state.clock.elapsedTime * 0.2) * 0.02;
    }
    
    // Efecto de parpadeo sutil en la luz de la pantalla
    if (screenLightRef.current) {
      const flicker = reducedMotion ? 1 : 1 + Math.sin(state.clock.elapsedTime * 30) * 0.02;
      screenLightRef.current.intensity = screenLightIntensity * flicker;
    }
    if (crtMatRef.current) {
      crtMatRef.current.uniforms.uTime.value = reducedMotion ? 0 : state.clock.elapsedTime;
    }
  });

  return (
    <group 
      ref={groupRef}
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
      scale={1.5}
      rotation={[0.05, 0, 0]}
    >
      <PipBoyDevice hovered={hovered} timeIndex={timeIndex}>
        {/* Luz emitida por la pantalla - ilumina el entorno */}
        <rectAreaLight
          ref={screenLightRef}
          position={[0, 0, 0.2]}
          width={SCREEN_CONFIG.width * 0.9}
          height={SCREEN_CONFIG.height * 0.9}
          color={PIPBOY_COLORS.screenText}
          intensity={screenLightIntensity}
        />
        
        {/* Pantalla con contenido renderizado y shader CRT real */}
        <mesh position={[0, 0, 0.15]}>
          <planeGeometry args={[SCREEN_CONFIG.width, SCREEN_CONFIG.height]} />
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
                gl_FragColor = vec4(color, 1.0);
                #include <colorspace_fragment>
              }
            `}
          >
            <RenderTexture
              attach="uniforms-uTexture-value"
              anisotropy={16}
              width={SCREEN_CONFIG.resolution[0]}
              height={SCREEN_CONFIG.resolution[1]}
            >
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
              <TerminalContent hovered={hovered} reducedMotion={reducedMotion} />
            </RenderTexture>
          </shaderMaterial>
        </mesh>
        
        {/* Gotas de lluvia en la pantalla */}
        <ScreenDroplets intensity={rainIntensity} />
      </PipBoyDevice>
    </group>
  );
}
