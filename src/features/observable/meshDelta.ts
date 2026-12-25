/** Difference of two aligned, decoded 8-bit sRGB frames. This is a display-code
 * comparison, not a geometry distance, perceptual metric, or invariant surface error. */
export type MeshDelta = { values: Uint8Array; histogram: Uint32Array; total: number; mean: number };
export const MESH_DELTA_THRESHOLDS = [8, 24, 48] as const;
export type MeshDeltaThreshold = typeof MESH_DELTA_THRESHOLDS[number];
export function measureMeshDelta(master: Uint8ClampedArray, candidate: Uint8ClampedArray): MeshDelta {
  if (!master.length || master.length !== candidate.length || master.length % 4 !== 0) throw new RangeError('Aligned non-empty RGBA frames required');
  const total = master.length / 4;
  const values = new Uint8Array(total);
  const histogram = new Uint32Array(256);
  let sum = 0;
  for (let p = 0, i = 0; p < total; p++, i += 4) {
    if (master[i+3] !== 255 || candidate[i+3] !== 255) throw new RangeError('Opaque frames required');
    const d = Math.max(Math.abs(master[i]-candidate[i]), Math.abs(master[i+1]-candidate[i+1]), Math.abs(master[i+2]-candidate[i+2]));
    values[p] = d; histogram[d]++; sum += d;
  }
  return { values, histogram, total, mean: sum / total };
}
export function countMeshDelta(delta: MeshDelta, threshold: MeshDeltaThreshold): number {
  let count = 0;
  for (let i = threshold; i < 256; i++) count += delta.histogram[i];
  return count;
}
export function paintMeshDelta(delta: MeshDelta, threshold: MeshDeltaThreshold): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(delta.total * 4);
  for (let p=0, i=0; p<delta.total; p++,i+=4) {
    const d=delta.values[p];
    if (d<threshold) continue;
    rgba[i]=d>=24?255:102;rgba[i+1]=d>=48?151:d>=24?224:220;rgba[i+2]=d>=48?83:d>=24?153:234;rgba[i+3]=Math.round(132+Math.min(1,(d-threshold)/96)*106);
  }
  return rgba;
}
