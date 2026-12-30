'use client';

import { useRef, useState, useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { RenderTexture, PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';

import PipBoyDevice from '../models/PipBoyDevice';
import TerminalContent from '../ui/TerminalContent';
import { ScreenDroplets } from '../effects';
import { DEFAULT_CRT_UNIFORMS } from '../shaders/CRTShader';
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
  const groupRef = useRef<THREE.Group>(null);
  const screenLightRef = useRef<THREE.RectAreaLight>(null);
  const crtMatRef = useRef<THREE.ShaderMaterial>(null);
  const [hovered, setHovered] = useState(false);

  const crtUniforms = useMemo(() => ({
    uTexture: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uScanlineIntensity: { value: DEFAULT_CRT_UNIFORMS.uScanlineIntensity },
    uFlickerIntensity: { value: 0.015 },
    uDistortion: { value: 0.04 },
    uVignetteIntensity: { value: 0.55 },
    uTint: { value: new THREE.Vector3(0.82, 1.0, 0.88) },
  }), []);
  
  // Inicializar RectAreaLight helpers (necesario para que funcione correctamente)
  useEffect(() => {
    RectAreaLightUniformsLib.init();
  }, []);
  
  // Intensidad de la luz de la pantalla según hora del día
  // Más brillante de noche, más tenue de día
  const screenLightIntensity = timeIndex === 3 ? 8 : timeIndex === 0 ? 4 : timeIndex === 2 ? 5 : 2;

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
              uniform float uFlickerIntensity;
              uniform float uDistortion;
              uniform float uVignetteIntensity;
              uniform vec3 uTint;
              varying vec2 vUv;
              void main() {
                vec2 center = vUv - 0.5;
                float dist = length(center);
                vec2 uv = vUv + center * dist * dist * uDistortion;
                if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
                  gl_FragColor = vec4(0.01, 0.03, 0.015, 1.0);
                  return;
                }
                vec4 color = texture2D(uTexture, uv);
                float scanline = sin(uv.y * 420.0) * uScanlineIntensity;
                color.rgb -= scanline * 0.35;
                color.rgb += sin(uTime * 12.0) * uFlickerIntensity * 0.5;
                color.rgb *= max(0.35, 1.0 - dist * uVignetteIntensity);
                color.rgb *= uTint;
                gl_FragColor = color;
              }
            `}
          >
            <RenderTexture
              attach="uniforms-uTexture-value"
              anisotropy={16}
              width={SCREEN_CONFIG.resolution[0]}
              height={SCREEN_CONFIG.resolution[1]}
            >
              <PerspectiveCamera
                makeDefault
                manual
                aspect={SCREEN_CONFIG.width / SCREEN_CONFIG.height}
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
