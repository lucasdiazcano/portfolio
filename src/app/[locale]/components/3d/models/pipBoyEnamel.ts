import {
  DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace,
  RGBAFormat, RepeatWrapping, SRGBColorSpace, UnsignedByteType,
} from 'three';

export const ENAMEL_SIZE = 256;
function hash(x: number, y: number, seed: number) {
  let h = Math.imul((x ^ seed) | 0, 0x85ebca6b) ^ Math.imul(y | 0, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x: number, y: number, period: number, seed: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const tx = x - ix, ty = y - iy;
  const u = tx * tx * (3 - 2 * tx), v = ty * ty * (3 - 2 * ty);
  const p = (n: number) => (n % period + period) % period;
  const a = hash(p(ix), p(iy), seed), b = hash(p(ix + 1), p(iy), seed);
  const c = hash(p(ix), p(iy + 1), seed), d = hash(p(ix + 1), p(iy + 1), seed);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}
const byte = (x: number) => Math.round(Math.min(255, Math.max(0, x)));

/** Authored illustrative coating, not a photograph or a measured material.
 * Periodic low/mid/high frequency pigment variations are independent of lighting.
 * Surface R stores height, G stores roughness; both are linear data.
 */
export function enamelPixels(size = ENAMEL_SIZE, seed = 0x4f31) {
  if (!Number.isInteger(size) || size < 16 || size > 1024 || !Number.isInteger(seed)) throw new Error('Invalid enamel texture parameters');
  const albedo = new Uint8Array(size * size * 4);
  const surface = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + .5) / size, v = (y + .5) / size;
    const broad = noise(u * 5, v * 5, 5, seed) - .5;
    const medium = noise(u * 23, v * 23, 23, seed + 7) - .5;
    const grain = noise(u * 83, v * 83, 83, seed + 17) - .5;
    const pore = hash(x, y, seed + 37) < .012 ? -1 : 0;
    const pigment = 13 * broad + 8 * medium + 5 * grain + 3 * pore;
    const i = 4 * (y * size + x);
    albedo.set([byte(119 + pigment), byte(128 + pigment), byte(105 + .9 * pigment), 255], i);
    const height = 128 + 34 * grain + 11 * medium + 9 * pore;
    const roughness = 142 + 24 * broad + 19 * medium + 8 * grain;
    surface.set([byte(height), byte(roughness), 0, 255], i);
  }
  return { albedo, surface };
}
export function createEnamelTextures(size = ENAMEL_SIZE, seed = 0x4f31) {
  const pixels = enamelPixels(size, seed);
  const make = (bytes: Uint8Array, colorSpace: string) => {
    const tex = new DataTexture(bytes, size, size, RGBAFormat, UnsignedByteType);
    tex.colorSpace = colorSpace;
    tex.wrapS = tex.wrapT = RepeatWrapping;
    tex.minFilter = LinearMipmapLinearFilter;
    tex.magFilter = LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  };
  const map = make(pixels.albedo, SRGBColorSpace);
  const surface = make(pixels.surface, NoColorSpace);
  return { map, surface, dispose: () => { map.dispose(); surface.dispose(); } };
}
