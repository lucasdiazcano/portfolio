import { seededMatter, smoothMatter } from './cycle';
import { HERO_HANDOFF_END, HERO_HANDOFF_START, HERO_HANDOFF_SWAP, HERO_LOOP_SECONDS } from './homeMatter';

const DIMENSIONS = 16;
const WEYL_BASE = 1.0453567932525329;
const MIN_CONTRAST = .42;
const TAU = Math.PI * 2;
const REGIME_COUNT = 125;
const OMEGA = [1, Math.SQRT2, 1.6180339887, Math.PI / Math.E].map(v => .112 * v);
const ALPHA = Array.from({length: DIMENSIONS}, (_, i) => WEYL_BASE ** -(i + 1));
const fract = (value: number) => value - Math.floor(value);

export type MatterRegime = readonly [gas: number, liquid: number, crystal: number];
export type MatterDrift = readonly [number, number, number, number];
export type MatterGenome = Readonly<{
  axes: readonly number[];
  regime: MatterRegime;
  preset: number;
  id: string;
  species: string;
}>;
export type MatterGenomeFrame = Readonly<{
  cycle: number;
  current: MatterGenome;
  next: MatterGenome;
  active: MatterGenome;
  cloudBlend: number;
  drift: MatterDrift;
}>;

const GAS = ['cumulus', 'stuart-cat-eye', 'lenticular', 'widnall-ring', '4f-orbital'] as const;
const LIQUID = ['organic-drop', 'capillary-neck', 'beltrami', 'minimal-surface', 'harmonic-knot'] as const;
const CRYSTAL = ['trigonal-quartz', 'octahedral-spinel', 'rhombic-garnet', 'hopper-bismuth', 'monoclinic-twin'] as const;

function visitSeed() {
  const random = new Uint32Array(1);
  globalThis.crypto.getRandomValues(random);
  const now = Date.now();
  return (random[0] ^ now ^ Math.floor(now / 4294967296)) >>> 0;
}

export function genomeDistance(a: MatterGenome, b: MatterGenome) {
  return Math.hypot(...a.axes.map((v, i) => {
    const d = Math.abs(v - b.axes[i]);
    return Math.min(d, 1 - d);
  }));
}

// The torus contrast depends on the increment, not on the starting offset.
// Choose an admissible stride once, preserving O(1) deterministic random access
// and preventing different seek orders from generating different cycled forms.
let stride = 1;
while (Math.hypot(...ALPHA.map(v => {
  const d = fract(v * stride);
  return Math.min(d, 1 - d);
})) < MIN_CONTRAST) stride++;

// A sheared base-5 bijection: over 125 successive indices, every triple appears
// once. Each higher digit advances by its quotient plus at most one carry.
// Shear that digit by the low digit with a coefficient that excludes both
// zero differences, so even secondary/tertiary regimes differ adjacently.
const REGIME_STRIDES = [1, 27, 53, 79, 101, 123] as const;
export function createMatterGenome(seed = visitSeed()) {
  seed = seed >>> 0;
  const prng = seededMatter(seed);
  const offsets = ALPHA.map(() => prng());
  const regimeOffset = Math.floor(prng() * REGIME_COUNT);
  const regimeStride = REGIME_STRIDES[Math.floor(prng() * REGIME_STRIDES.length)];
  const lowStep = regimeStride % 5;
  // The opening silhouette is always a full cumulus, not a thin study or
  // orbital. Rotate gas labels as a permutation: the seed still drives its
  // shape, color, material pairing, and all subsequent regime choices.
  const openingGas = regimeOffset % 5;
  const carrySafeShear = (place: number) => {
    const q = Math.floor(regimeStride / place);
    return [1, 2, 3, 4].find(n => (q + n * lowStep) % 5 !== 0 && (q + 1 + n * lowStep) % 5 !== 0)!;
  };
  const liquidShear = carrySafeShear(5), crystalShear = carrySafeShear(25);
  const sessionLabel = Math.floor(prng() * 0x100000000).toString(16).padStart(8, '0');
  const at = (cycle: number): MatterGenome => {
    const index = (regimeOffset + ((cycle % REGIME_COUNT) * regimeStride) % REGIME_COUNT) % REGIME_COUNT;
    const a = index % 5, b = Math.floor(index / 5) % 5, c = Math.floor(index / 25);
    const regime: MatterRegime = [(a + 5 - openingGas) % 5, (b + liquidShear * a) % 5, (c + crystalShear * a) % 5];
    return {
      axes: offsets.map((offset, i) => fract(offset + (cycle + 1) * stride * ALPHA[i])),
      regime,
      preset: [1,0,2,3,4][regime[1]],
      id: `c${cycle.toString().padStart(2, '0')}-${sessionLabel}`,
      species: `${GAS[regime[0]]} · ${LIQUID[regime[1]]} · ${CRYSTAL[regime[2]]}`,
    };
  };
  let previousCycle = -1;
  let current = at(0), next = at(1);
  return (seconds: number): MatterGenomeFrame => {
    const time = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
    const cycle = Math.floor(time / HERO_LOOP_SECONDS);
    const local = time - cycle * HERO_LOOP_SECONDS;
    if (cycle !== previousCycle) {
      if (previousCycle >= 0) {
        current = cycle === previousCycle + 1 ? next : at(cycle);
        next = at(cycle + 1);
      } else if (cycle !== 0) {
        current = at(cycle);
        next = at(cycle + 1);
      }
      previousCycle = cycle;
    }
    // Float64 reduction precedes upload, so Float32 uniforms store only angles
    // in [0, 2π), not an ever-growing absolute elapsed time.
    const angle = (i: number) => (time % (TAU / OMEGA[i])) * OMEGA[i];
    return {
      cycle, current, next,
      active: local + 1e-12 >= HERO_HANDOFF_SWAP ? next : current,
      cloudBlend: smoothMatter((local - HERO_HANDOFF_START) / (HERO_HANDOFF_END - HERO_HANDOFF_START)),
      drift: [angle(0), angle(1), angle(2), angle(3)],
    };
  };
}
