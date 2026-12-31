/**
 * Configuración de la pantalla del PipBoy
 */

import { MKIV_LAYOUT } from '../models/mkIVLayout';

export const SCREEN_CONFIG = {
  width: MKIV_LAYOUT.screen.width,
  height: MKIV_LAYOUT.screen.height,
  resolution: MKIV_LAYOUT.screen.resolution,
} as const;

export const RAIN_CONFIG = {
  count: 1500,
  area: { x: 15, y: 12, z: 10 },
  velocityMin: 8,
  velocityMax: 15,
  size: 0.05,
  color: '#aaccff',
  maxOpacity: 0.6,
} as const;
