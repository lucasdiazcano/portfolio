/**
 * Visible emission lines from the NIST Basic Atomic Spectroscopic Data
 * handbook, "Strong Lines" tables (air wavelengths converted from Å to nm).
 * https://physics.nist.gov/PhysRefData/Handbook/periodictable.htm
 *
 * The two relative-power columns are authored presets that vary the line
 * balance smoothly, not universal NIST intensities, predicted temperatures,
 * inferred abundances, or a collisional-radiative/ionization solve. Close
 * fine-structure multiplets use one representative line at this resolution.
 * Argon intentionally includes visible neutral and singly ionized lines.
 */
export const ATOMIC_SPECIES = ['H', 'Na', 'Ne', 'Hg', 'He', 'Ar'] as const;
export type AtomicSpecies = (typeof ATOMIC_SPECIES)[number];
export type EmissionRgb = readonly [r: number, g: number, b: number];

type EmissionLine = readonly [
  airNm: number, lowPower: number, highPower: number, ionStage: 'I' | 'II',
];

export const ATOMIC_LINES = {
  H: [ // https://physics.nist.gov/PhysRefData/Handbook/Tables/hydrogentable2.htm
    [410.174, .14, .38, 'I'], [434.0462, .24, .61, 'I'],
    [486.13615, .43, .94, 'I'], [656.28518, 1.55, 2.28, 'I'],
  ],
  Na: [ // https://physics.nist.gov/PhysRefData/Handbook/Tables/sodiumtable2.htm
    [568.2633, .014, .085, 'I'], [568.8205, .023, .125, 'I'],
    [588.995, 1, 1.45, 'I'], [589.5924, .50, .73, 'I'],
    [615.4225, .015, .064, 'I'], [616.0747, .018, .081, 'I'],
  ],
  Ne: [ // https://physics.nist.gov/PhysRefData/Handbook/Tables/neontable2.htm
    [585.24879, .38, .61, 'I'], [602.99969, .47, .65, 'I'],
    [614.30626, .38, .57, 'I'], [621.72812, .64, .96, 'I'],
    [633.44278, .73, .98, 'I'], [640.2248, .91, 1.22, 'I'],
    [650.65281, .60, .96, 'I'], [692.94673, 1, 1.35, 'I'],
  ],
  Hg: [ // https://physics.nist.gov/PhysRefData/Handbook/Tables/mercurytable2.htm
    [404.6563, .20, .48, 'I'], [435.8328, .72, 1, 'I'],
    [546.0735, .49, .96, 'I'], [576.9598, .052, .11, 'I'],
    [579.0663, .063, .14, 'I'],
  ],
  He: [ // https://physics.nist.gov/PhysRefData/Handbook/Tables/heliumtable2.htm
    [447.1479, .51, .95, 'I'], [471.3146, .044, .15, 'I'],
    [492.1931, .039, .13, 'I'], [501.5678, .15, .26, 'I'],
    [587.56148, .64, .95, 'I'], [667.81517, .39, .57, 'I'],
    [706.51771, .45, .88, 'I'],
  ],
  Ar: [ // https://physics.nist.gov/PhysRefData/Handbook/Tables/argontable2.htm
    [415.859, .48, .32, 'I'], [420.0674, .43, .30, 'I'],
    [427.7528, .18, .82, 'II'], [434.8064, .24, 1, 'II'],
    [442.6001, .14, .59, 'II'], [480.602, .12, .53, 'II'],
    [696.5431, 1, 1.1, 'I'], [706.7218, .91, .73, 'I'],
  ],
} as const satisfies Record<AtomicSpecies, readonly EmissionLine[]>;

const step = .25;
const sigma = .65; // Display broadening in nm, not a measured line width.
const gaussianScale = 1 / (sigma * Math.sqrt(2 * Math.PI));

function fitTerm(nm: number, center: number, sigmaLeft: number, sigmaRight: number): number {
  const z = (nm - center) * (nm < center ? sigmaLeft : sigmaRight);
  return Math.exp(-.5 * z * z);
}

function cie1931(nm: number): EmissionRgb {
  // Wyman, Sloan and Shirley, JCGT 2(2), eq. 4:
  // https://jcgt.org/published/0002/02/01/
  return [
    .362 * fitTerm(nm, 442, .0624, .0374)
      + 1.056 * fitTerm(nm, 599.8, .0264, .0323)
      - .065 * fitTerm(nm, 501.1, .049, .0382),
    .821 * fitTerm(nm, 568.8, .0213, .0247)
      + .286 * fitTerm(nm, 530.9, .0613, .0322),
    1.217 * fitTerm(nm, 437, .0845, .0278)
      + .681 * fitTerm(nm, 459, .0385, .0725),
  ];
}

function linearRgb(x: number, y: number, z: number): EmissionRgb {
  const r = 3.2406 * x - 1.5372 * y - .4986 * z;
  const g = -.9689 * x + 1.8758 * y + .0415 * z;
  const b = .0557 * x - .2040 * y + 1.0570 * z;
  // Desaturate out-of-gamut spectral mixtures toward a neutral gray
  // at equal approximate luminance rather than clipping channels blindly.
  const min = Math.min(r, g, b);
  if (min >= 0) return [r, g, b];
  const m = y / Math.max(1e-9, y - min);
  return [r, g, b].map(c => Math.max(0, y + m * (c - y))) as [number, number, number];
}

function integrate(lines: readonly EmissionLine[], high: boolean): EmissionRgb {
  let x = 0, y = 0, z = 0;
  for (const [center, lowPower, highPower] of lines) {
    const power = high ? highPower : lowPower;
    // A line-centered quadrature of j(λ)×XYZ over ±5σ. The truncated
    // tails have area < 6e-7 of the full Gaussian.
    for (let offset = -5 * sigma + step / 2; offset < 5 * sigma; offset += step) {
      const g = power * gaussianScale * Math.exp(-.5 * (offset / sigma) ** 2) * step;
      const [a, b, c] = cie1931(center + offset);
      x += a * g; y += b * g; z += c * g;
    }
  }
  return linearRgb(x, y, z);
}

const palettes = ATOMIC_SPECIES.map(symbol => {
  const low = integrate(ATOMIC_LINES[symbol], false);
  const high = integrate(ATOMIC_LINES[symbol], true);
  // Relative exposure is matched per species for the portfolio only, with
  // one normalization shared by its two endpoints. There is no claim that
  // two different gases are equally bright under identical conditions.
  const inv = 1 / Math.max(...low, ...high, 1e-9);
  const normalize = ([r, g, b]: EmissionRgb): EmissionRgb => [r * inv, g * inv, b * inv];
  return {low: normalize(low), high: normalize(high)};
});

/** Conversion runs once at module load; materials can mix two RGB uniforms. */
export const ATOMIC_EMISSION_RGB: readonly EmissionRgb[] = palettes.map(p => p.low);
export const ATOMIC_EMISSION_RGB_EXCITED: readonly EmissionRgb[] = palettes.map(p => p.high);
