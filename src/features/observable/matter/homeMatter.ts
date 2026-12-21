import { smoothMatter } from './cycle';

export type InkLook = {
  roseLow: string; roseHigh: string; roseScale: number;
  cyanLow: string; cyanHigh: string; cyanScale: number;
  lean: number; lift: number;
};

// Pairs are ordered to take the warm/cool split through highly contrasting
// complements and quieter accents. They are colour stops, not separate clouds.
export const INK_LOOKS: readonly InkLook[] = [
  {roseLow:'#8c1d50',roseHigh:'#ff99bb',roseScale:1,cyanLow:'#073a82',cyanHigh:'#61d9ff',cyanScale:1,lean:0,lift:0},
  {roseLow:'#431194',roseHigh:'#c58cff',roseScale:1.08,cyanLow:'#77360f',cyanHigh:'#ffc874',cyanScale:.90,lean:-.12,lift:.04},
  {roseLow:'#8f2817',roseHigh:'#ffad83',roseScale:.94,cyanLow:'#10237f',cyanHigh:'#8bb7ff',cyanScale:1.20,lean:.13,lift:-.09},
  {roseLow:'#2631a4',roseHigh:'#a5b5ff',roseScale:1.06,cyanLow:'#7d1643',cyanHigh:'#ffa4d1',cyanScale:.92,lean:-.16,lift:.09},
  {roseLow:'#5b1a79',roseHigh:'#f5b5fb',roseScale:.88,cyanLow:'#045658',cyanHigh:'#60f2d4',cyanScale:1.22,lean:.15,lift:.07},
  {roseLow:'#94233c',roseHigh:'#ff897d',roseScale:1.17,cyanLow:'#123b7b',cyanHigh:'#a3f0fe',cyanScale:.87,lean:-.10,lift:-.05},
  {roseLow:'#5c3815',roseHigh:'#ffdf92',roseScale:1.10,cyanLow:'#251583',cyanHigh:'#aa80ff',cyanScale:1.16,lean:.08,lift:.10},
  {roseLow:'#812063',roseHigh:'#f689e1',roseScale:.94,cyanLow:'#0c4d72',cyanHigh:'#76ebef',cyanScale:1.04,lean:-.06,lift:-.09},
  {roseLow:'#662817',roseHigh:'#f4b89f',roseScale:1.10,cyanLow:'#164034',cyanHigh:'#83e9c7',cyanScale:.94,lean:.14,lift:.05},
  {roseLow:'#512486',roseHigh:'#d2acff',roseScale:.95,cyanLow:'#8f214e',cyanHigh:'#ff86bf',cyanScale:1.11,lean:-.08,lift:-.02},
];
export const HOME_MATTER_DURATION = 42;
export const INK_LOOK_SECONDS = 2.45;
const ease = (x: number, a: number, b: number) => smoothMatter((x - a) / (b - a));
export function homeMatterAt(seconds: number) {
  const t = Number.isFinite(seconds)
    ? ((seconds % HOME_MATTER_DURATION) + HOME_MATTER_DURATION) % HOME_MATTER_DURATION
    : 0;
  const returning = t >= 40;
  const intent = returning ? 0 : Math.min(9, Math.floor(t / INK_LOOK_SECONDS));
  const blend = intent < 9 && !returning ? ease(t - intent * INK_LOOK_SECONDS, 1.42, INK_LOOK_SECONDS) : 0;

  // Continuous liquid <-> gas phase wave (0 = cohesive liquid, 1 = billowy cloud/gas).
  // Two gentle cycles per 42s loop give repeated boiling & condensation transitions.
  const theta = (t / HOME_MATTER_DURATION) * Math.PI * 2;
  const rawPhase = 0.5 - 0.44 * Math.cos(theta * 2.0 + 0.55) + 0.08 * Math.sin(theta * 3.0);
  const phase = Math.max(0, Math.min(1, rawPhase));

  // Keep the 3D Navier-Stokes liquid/gas hybrid active as the hero from t=0,
  // handing off gracefully during the optional short splash window near the end.
  const splashMix = ease(t, 34.5, 35.6) * (1 - ease(t, 39.4, 40.9));
  const diffusion = (0.76 + 0.22 * (1 - phase * 0.4)) * (1 - splashMix * 0.85);
  const splash = splashMix * (1 - ease(t, 40.2, 41.8));
  const veil = Math.min(1, diffusion + splash * 0.5);

  // Clouds/ink breath in harmony with the gaseous phase so the hero reads as
  // a single unified substance oscillating between cloud and living liquid.
  const ink = (0.20 + 0.56 * phase) * (1 - splashMix * 0.72);

  return {
    t,
    intent,
    blend,
    phase,
    veil,
    diffusion,
    splash,
    ink,
    inkTime: returning ? Math.max(0, t - 41.2) : t + 0.8,
    veilTime: t,
    splashTime: Math.max(0, t - 34.5),
  };
}
