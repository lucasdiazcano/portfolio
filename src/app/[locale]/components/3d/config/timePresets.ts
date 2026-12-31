import * as THREE from 'three';

/**
 * Configuración de presets de tiempo para el ciclo día/noche
 */

export interface TimePresetConfig {
  name: string;
  preset: 'dawn' | 'warehouse' | 'sunset' | 'night';
  skyColor: THREE.Color;
  ambientIntensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
}

export const TIME_PRESETS: readonly TimePresetConfig[] = [
  { 
    name: 'DAWN', 
    preset: 'dawn', 
    skyColor: new THREE.Color('#ff9966'), 
    ambientIntensity: 0.6, 
    sunColor: new THREE.Color('#ffcc99'), 
    sunIntensity: 1 
  },
  { 
    name: 'DAY', 
    preset: 'warehouse', 
    skyColor: new THREE.Color('#87ceeb'), 
    ambientIntensity: 1.2, 
    sunColor: new THREE.Color('#ffffff'), 
    sunIntensity: 2 
  },
  { 
    name: 'SUNSET', 
    preset: 'sunset', 
    skyColor: new THREE.Color('#ff6b35'), 
    ambientIntensity: 0.8, 
    sunColor: new THREE.Color('#ff8866'), 
    sunIntensity: 1 
  },
  { 
    name: 'NIGHT', 
    preset: 'night', 
    skyColor: new THREE.Color('#1a1a2e'), 
    ambientIntensity: 0.3, 
    sunColor: new THREE.Color('#aabbff'), 
    sunIntensity: 0.5 
  },
] as const;

// Artistic color grades of one original static environment panorama.
// Time presets retain the actual existing device lights; these gradients are
// optical staging, not a relit 3D landscape or a physical atmosphere solver.
export const BACKGROUND_GRADIENTS = {
  0: 'linear-gradient(180deg, rgba(74,49,55,.24), rgba(42,29,27,.30)), radial-gradient(ellipse at 50% 53%, rgba(19,19,24,.22), rgba(11,13,20,.44))',
  1: 'linear-gradient(180deg, transparent 40%, rgba(0,0,0,.12) 65%, rgba(0,0,0,.16) 80%), linear-gradient(rgba(20,30,40,.02),rgba(20,30,40,.02)), linear-gradient(180deg, rgba(27,32,35,.06), rgba(29,23,17,.15)), radial-gradient(ellipse at 50% 53%, rgba(15,20,22,.18), rgba(9,15,19,.23))',
  2: 'linear-gradient(180deg, rgba(82,36,20,.25), rgba(50,28,34,.42)), radial-gradient(ellipse at 46% 55%, rgba(27,18,23,.22), rgba(12,12,25,.45))',
  3: 'linear-gradient(180deg, rgba(80,104,142,.55), rgba(72,94,132,.55)), radial-gradient(ellipse at 50% 53%, rgba(13,23,41,.03), rgba(7,14,31,.18))',
} as const;
