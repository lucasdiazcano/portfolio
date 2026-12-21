'use client';

import { OrbitControls, Environment } from '@react-three/drei';

import { DynamicLighting, Rain } from '../effects';
import PipBoyTerminal from './PipBoyTerminal';
import { TIME_PRESETS } from '../config';

interface Scene3DContentProps {
  timeIndex: number;
  rainIntensity: number;
}

/**
 * Contenido de la escena 3D
 * Combina iluminación, ambiente, lluvia y el terminal PipBoy
 */
export default function Scene3DContent({ timeIndex, rainIntensity }: Scene3DContentProps) {
  const currentPreset = TIME_PRESETS[timeIndex];
  
  // Ajustar intensidad del environment según hora
  const envIntensity = timeIndex === 3 ? 0.3 : timeIndex === 0 ? 0.6 : timeIndex === 2 ? 0.5 : 0.8;
  
  return (
    <>
      <DynamicLighting timeIndex={timeIndex} />
      
      {/* Environment de Drei para reflejos y iluminación basada en imagen HDR */}
      <Environment 
        preset={currentPreset.preset} 
        background={false}
        environmentIntensity={envIntensity}
      />
    
      {/* Sistema de lluvia */}
      <Rain intensity={rainIntensity} />
      
      {/* Pip-Boy con un único movimiento suave (sin doble Float) */}
      <PipBoyTerminal rainIntensity={rainIntensity} timeIndex={timeIndex} />
      
      <OrbitControls 
        enableZoom={true} 
        enablePan={false}
        minDistance={3}
        maxDistance={8}
      />
    </>
  );
}
