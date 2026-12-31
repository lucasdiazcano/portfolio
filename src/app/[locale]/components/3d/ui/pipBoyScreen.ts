/** The original UI Extents are approximately x∈[-2.8,2.4], y∈[-1.94,1.65].
 * A 4.18-high orthographic view preserves all content and enlarges it compared
 * with the former 5-unit, 50° perspective view (4.663 high at the UI plane).
 */
export const CRT_VIEW_HEIGHT = 4.18;
export function crtViewWidth(physicalWidth: number, physicalHeight: number) {
  if (!(physicalWidth > 0 && physicalHeight > 0)) throw new Error('Invalid CRT dimensions');
  return CRT_VIEW_HEIGHT * physicalWidth / physicalHeight;
}
export const CRT_SCANLINE_DEPTH = .08;
export const CRT_SCANLINE_CYCLES = 320;
export const CRT_FLICKER = .004;
export const CRT_VIGNETTE = .12;

function smoothstep(a: number, b: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
/** Independent CPU counterpart of the GLSL transmission; never adds light.
 * Low-pass transition maintains the mean transmission as lines become unresolvable.
 */
export function crtTransmission(phase: number, footprint: number, depth = CRT_SCANLINE_DEPTH) {
  const visibility = 1 - smoothstep(.35, 1, Math.max(0, footprint));
  return 1 - .5 * depth * (1 + visibility * Math.cos(phase * 2 * Math.PI));
}
