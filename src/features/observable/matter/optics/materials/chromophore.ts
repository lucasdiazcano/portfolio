/**
 * Continuous Optical-Logic Chromophore Engine (OKLCH -> scene-linear Rec.709).
 *
 * Derives one shared chemical chromophore seed per cycle directly from the
 * 16D Weyl genome axes so Gas, Natural Liquid, Soap Thin-Film, Crystal and
 * Sublimation Grains evolve cohesively without ever repeating a palette or
 * violating physical energy conservation on #04080f.
 */

export type Vec3Tuple = readonly [number, number, number];
export type Vec4Tuple = readonly [number, number, number, number];

export interface MatterChromophore {
  readonly gasBody: Vec3Tuple;
  readonly gasStream: Vec3Tuple;
  readonly gasRim: Vec3Tuple;
  readonly sublTint: Vec3Tuple;
  readonly grainHot: Vec3Tuple;
  readonly grainCold: Vec3Tuple;
  /** Positive Beer-Lambert absorption sigma for natural refractive liquid. */
  readonly liquidSigma: Vec3Tuple;
  /** Positive Beer-Lambert absorption sigma for concentrated mineral crystal. */
  readonly crystalSigma: Vec3Tuple;
  /** Secondary chromophore sigma for natural bi-colored liquid/mineral zoning. */
  readonly chemSigma: Vec3Tuple;
  /** Coherent internal caustic / cleavage / rim tint derived from the chromophore. */
  readonly crystalAccent: Vec3Tuple;
  /** Thin-film physical parameters: [dMinNm, dMaxNm, nf, sweepFreq]. */
  readonly filmParams: Vec4Tuple;
}

export interface StudioLights {
  readonly key: Vec3Tuple;
  readonly rim: Vec3Tuple;
  readonly fill: Vec3Tuple;
}

const TAU = Math.PI * 2;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function oklabToLinearSrgb(L: number, a: number, b: number): [number, number, number] {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  return [
    +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ];
}

/**
 * Converts perceptual OKLCH (L in [0,1], C >= 0, H in radians) to scene-linear
 * Rec.709 RGB with smooth chroma bisection so hue H is strictly preserved.
 */
export function oklchToLinear(L: number, C: number, H: number, gain = 1): Vec3Tuple {
  const cosH = Math.cos(H);
  const sinH = Math.sin(H);
  let rgb = oklabToLinearSrgb(L, C * cosH, C * sinH);
  if (rgb[0] < 0 || rgb[1] < 0 || rgb[2] < 0 || rgb[0] > 1 || rgb[1] > 1 || rgb[2] > 1) {
    let lo = 0;
    let hi = C;
    for (let i = 0; i < 10; i++) {
      const mid = 0.5 * (lo + hi);
      const test = oklabToLinearSrgb(L, mid * cosH, mid * sinH);
      if (test[0] >= 0 && test[1] >= 0 && test[2] >= 0 && test[0] <= 1 && test[1] <= 1 && test[2] <= 1) {
        lo = mid;
        rgb = test;
      } else {
        hi = mid;
      }
    }
    rgb = oklabToLinearSrgb(L, lo * cosH, lo * sinH);
  }
  return [
    Math.max(0.002, rgb[0]) * gain,
    Math.max(0.002, rgb[1]) * gain,
    Math.max(0.002, rgb[2]) * gain,
  ];
}

/**
 * Bounded gas art direction: broad cool ink, warm curls, and nearly neutral
 * crests. The genome varies the hues within each family, without rotating
 * cyan and rose into yellow-green. Surface absorption is kept independent.
 */
export function cloudPigments(axes: readonly number[], mode: number) {
  const a = axes[12] ?? .5, b = axes[15] ?? .5;
  const ink = (l: number, c: number, h: number, gain = 1) =>
    oklchToLinear(l, c, h * TAU / 360, gain);
  // Keep rose/cyan on the round cumulus and gold/blue across the ring.
  const pairs = [[246, 349], [258, 200], [216, 325], [253, 63], [277, 50]] as const;
  const [cool, warm] = pairs[mode] ?? pairs[0];
  return {
    body: ink(.61 + .045 * b, .154, cool + 15 * (a - .5), 1.45),
    stream: ink(.70 + .06 * a, mode === 3 ? .16 : .145, warm + 19 * (b - .5), 1.55),
    rim: ink(.91, .026 + .018 * a, mode === 3 ? 75 : 248, 1.35),
  };
}

/**
 * Converts a target transmission color (scene-linear) into strictly positive
 * Beer-Lambert spectral absorption coefficients sigma = -ln(T_ref) * density.
 */
function transmissionToSigma(rgb: Vec3Tuple, density: number): Vec3Tuple {
  return [
    Math.max(0.08, -Math.log(clamp(rgb[0], 0.04, 0.94)) * density),
    Math.max(0.08, -Math.log(clamp(rgb[1], 0.04, 0.94)) * density),
    Math.max(0.08, -Math.log(clamp(rgb[2], 0.04, 0.94)) * density),
  ];
}

/**
 * Computes a complete, physically coherent MatterChromophore from the 16D Weyl
 * genome axes. One shared chemical chromophore (base hue H0, thermal polarity,
 * optical density, and secondary split) drives Gas -> Liquid -> Crystal.
 */
export function chromophoreFromAxes(axes: readonly number[]): MatterChromophore {
  const a0 = axes[12] ?? 0.35; // Base chromophore hue H0
  const a1 = axes[13] ?? 0.50; // Thermal polarity & harmony family
  const a2 = axes[14] ?? 0.50; // Optical density & Newton order band
  const a3 = axes[15] ?? 0.50; // Secondary chemical split
  const a4 = axes[8] ?? 0.50;  // Fine chroma modulation

  const h0 = a0 * TAU;
  const sign = a1 < 0.5 ? 1 : -1;

  // Choose among 3 curated natural optical-logic harmonies in OKLCH:
  // 0: Bi-chromatic split-complementary (e.g. emerald-teal + warm amber-gold)
  // 1: Thermal luminous core + dark mineral charcoal dust
  // 2: Analogous atmospheric / bioluminescent mist
  const harmony = a1 < 0.44 ? 0 : a1 < 0.72 ? 1 : 2;

  let h2: number;
  let gasBody: Vec3Tuple;
  let gasStream: Vec3Tuple;

  if (harmony === 0) {
    // Split-complementary: 135..175 deg separation with luminance contrast
    const delta = ((135 + a3 * 40) * Math.PI) / 180;
    h2 = h0 + sign * delta;
    const l1 = 0.60 + a4 * 0.12;
    const l2 = clamp(l1 + (a2 > 0.5 ? 0.09 : -0.09), 0.54, 0.76);
    gasBody = oklchToLinear(l1, 0.16 + a2 * 0.07, h0, 1.05);
    gasStream = oklchToLinear(l2, 0.15 + a3 * 0.07, h2, 1.04);
  } else if (harmony === 1) {
    // Luminous mineral vapor + dark charcoal dust (strict L_dust <= 0.14)
    const delta = ((165 + (a3 - 0.5) * 40) * Math.PI) / 180;
    h2 = h0 + sign * delta;
    gasBody = oklchToLinear(0.66 + a4 * 0.10, 0.15 + a2 * 0.06, h0, 1.12);
    gasStream = oklchToLinear(0.11 + a3 * 0.03, 0.02 + a4 * 0.022, h2, 1.0);
  } else {
    // Deep luminous atmospheric / aquatic mist (38..68 deg analogous shift)
    const delta = ((38 + a3 * 30) * Math.PI) / 180;
    h2 = h0 + sign * delta;
    gasBody = oklchToLinear(0.42 + a4 * 0.10, 0.17 + a2 * 0.07, h0, 1.06);
    gasStream = oklchToLinear(0.66 + a3 * 0.10, 0.18 + a4 * 0.06, h2, 1.14);
  }

  // Natural highlight rim & sublimation vapor tint derived from H0/H2
  const gasRim = oklchToLinear(0.84, 0.055 + a4 * 0.03, h0 + sign * 0.25, 1.05);
  const sublTint = oklchToLinear(0.76, 0.11 + a2 * 0.04, h2, 1.02);

  // Grains stay harmonized with gas: brighter hot sparks, deeper cool dust
  const grainHot = oklchToLinear(0.74 + a4 * 0.08, 0.18 + a2 * 0.06, h0, 1.15);
  const grainCold = oklchToLinear(harmony === 1 ? 0.40 : 0.56, harmony === 1 ? 0.04 : 0.14, h2, 0.96);

  // Shared chemical Beer-Lambert absorption for Liquid (dilute) -> Crystal (concentrated)
  const liqTrans = oklchToLinear(0.68 + a4 * 0.09, 0.13 + a2 * 0.06, h0, 1.0);
  const cryTrans = oklchToLinear(0.56 + a4 * 0.10, 0.15 + a3 * 0.07, h0 + sign * 0.14, 1.0);
  const secTrans = oklchToLinear(0.64 + a2 * 0.08, 0.14 + a4 * 0.06, h2, 1.0);

  const liqDensity = 0.55 + a2 * 0.45;
  const cryDensity = 0.85 + a2 * 0.70;
  const liquidSigma = transmissionToSigma(liqTrans, liqDensity);
  const crystalSigma = transmissionToSigma(cryTrans, cryDensity);
  const chemSigma = transmissionToSigma(secTrans, 0.72 + a3 * 0.52);

  // Coherent internal caustic / cleavage accent (replaces fixed glacial blue)
  const crystalAccent = oklchToLinear(0.78, 0.10 + a2 * 0.05, h0 + sign * 0.22, 1.0);

  // Thin-film soap parameters: physical Newton thickness windows inside [100..1400 nm]
  // Order 1 (180-420nm silver/gold), Order 2 (360-780nm vivid Newton), Order 3 (720-1280nm pearl)
  let dMin = 340;
  let dMax = 780;
  if (a2 < 0.34) {
    dMin = 180 + a3 * 55;
    dMax = 410 + a4 * 90;
  } else if (a2 < 0.70) {
    dMin = 350 + a3 * 80;
    dMax = 740 + a4 * 140;
  } else {
    dMin = 680 + a3 * 120;
    dMax = 1140 + a4 * 160;
  }
  const nf = 1.33 + a3 * 0.14;
  const sweepFreq = 5.4 + a4 * 3.8;

  return {
    gasBody,
    gasStream,
    gasRim,
    sublTint,
    grainHot,
    grainCold,
    liquidSigma,
    crystalSigma,
    chemSigma,
    crystalAccent,
    filmParams: [dMin, dMax, nf, sweepFreq],
  };
}

/**
 * Derives physically balanced HDR studio panel temperatures (key / rim / fill)
 * from the 16D Weyl genome axes so every cycle shifts the lighting mood subtly
 * between crisp daylight, warm tungsten, champagne/bronze, and twilight cyan/indigo.
 */
export function studioLightsFromAxes(axes: readonly number[]): StudioLights {
  const k = axes[6] ?? 0.5;   // Key temperature: warm tungsten <-> cool starlight
  const r = axes[7] ?? 0.5;   // Rim hue shift: amber/brass <-> rose/silver <-> glacial
  const f = axes[10] ?? 0.5;  // Fill hue shift: ice-cyan <-> deep sapphire/teal

  // Key: balanced near-white HDR (~8.0) swinging warmly or coolly
  const key = oklchToLinear(0.95, 0.02 + Math.abs(k - 0.5) * 0.07, k < 0.5 ? 1.25 : 4.25, 8.2);
  // Rim: energetic accent (~6.4) along curated editorial temperatures
  const rimHue = (35 + r * 60 + (r > 0.72 ? 150 : 0)) * (Math.PI / 180);
  const rim = oklchToLinear(0.86, 0.08 + (r * 0.05), rimHue, 6.8);
  // Fill: cool atmospheric counter-light (~6.0)
  const fillHue = (210 + (f - 0.5) * 65) * (Math.PI / 180);
  const fill = oklchToLinear(0.76, 0.11 + (f * 0.05), fillHue, 6.2);

  return { key, rim, fill };
}

