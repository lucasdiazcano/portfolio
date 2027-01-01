'use client';

import { useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Stars } from '@react-three/drei';
import { AmbientLight, DirectionalLight } from 'three';
import { TIME_PRESETS } from '../config';

interface DynamicLightingProps {
  showStars?:boolean;
  timeIndex: number;
  reducedMotion?: boolean;
}

/** Fixed studio directions and user-selected daylight tint/intensity, not
 * continuously moving arbitrary light sources. The screen has its own area light.
 */
export default function DynamicLighting({ timeIndex, reducedMotion = false,showStars=true }: DynamicLightingProps) {
  const preset = TIME_PRESETS[timeIndex];
  const ambient = useRef<AmbientLight>(null);
  const key = useRef<DirectionalLight>(null);
  const fill = useRef<DirectionalLight>(null);
  const rim = useRef<DirectionalLight>(null);
  const canvas = useThree(state => state.gl.domElement),invalidate=useThree(state=>state.invalidate);
  const pendingShadow = useRef(0);
  // With reduced motion the device's transform is stationary; the key's position
  // and direction never change. Its color/intensity and the view camera do not
  // invalidate a directional shadow map. Normal animated mode stays dynamic.
  useLayoutEffect(() => {
    const shadow = key.current?.shadow;
    if (!shadow || !reducedMotion) return;
    const previous = shadow.autoUpdate;
    const refresh = () => { shadow.needsUpdate = true; pendingShadow.current = 2; invalidate(); };
    shadow.autoUpdate = false;
    refresh();
    canvas.addEventListener('webglcontextrestored', refresh);
    return () => {
      canvas.removeEventListener('webglcontextrestored', refresh);
      shadow.autoUpdate = previous;
      shadow.needsUpdate = true;
      pendingShadow.current = 0;
    };
  }, [canvas, reducedMotion,invalidate]);
  const targetAmbient = timeIndex === 3 ? .15 : .30;
  const targetKey = timeIndex === 3 ? .65 : 1.05 + .55 * preset.sunIntensity;
  const targetFill = timeIndex === 3 ? .30 : .78;
  const targetRim = timeIndex === 3 ? .55 : .75;
  useFrame((_, delta) => {
    if (reducedMotion && pendingShadow.current > 0 && key.current) {
      key.current.shadow.needsUpdate = true;
      pendingShadow.current--;if(pendingShadow.current>0)invalidate();
    }
    const a = reducedMotion ? 1 : 1 - Math.exp(-2.8 * delta);
    if (ambient.current) ambient.current.intensity += a * (targetAmbient - ambient.current.intensity);
    if (key.current) {
      key.current.intensity += a * (targetKey - key.current.intensity);
      key.current.color.lerp(preset.sunColor, a);
    }
    if (fill.current) fill.current.intensity += a * (targetFill - fill.current.intensity);
    if (rim.current) rim.current.intensity += a * (targetRim - rim.current.intensity);
  });
  return (
    <>
      <ambientLight ref={ambient} intensity={targetAmbient} />
      <directionalLight ref={key} position={[-4, 5, 6]} intensity={targetKey} color={preset.sunColor}
        castShadow shadow-mapSize={[1024, 1024]} shadow-normalBias={.015} />
      <directionalLight ref={fill} position={[5, 1, 4]} intensity={targetFill} color="#eef4ff" />
      <directionalLight ref={rim} position={[0, 4, -5]} intensity={targetRim} color="#e7eaf1" />
      {showStars && timeIndex === 3 && <Stars radius={100} depth={50} count={2000} factor={4} saturation={0} fade
        speed={reducedMotion ? 0 : 1} />}
    </>
  );
}
