// Scalar, monochromatic Fraunhofer diffraction by equal rectangular slits.
// Angles are radians; wavelength in nm, slit dimensions in µm, screen z in m.
// Output I is angular intensity relative to the first slit alone at theta=0.
// This 1-D cross-section assumes a uniform, coherent incident plane wave.
export type DiffractionParameters = Readonly<{
  wavelengthNm: number;
  slitWidthUm: number;
  separationUm: number;
  screenDistanceM: number;
  secondAmplitude: number;
}>;

export const BASE_PARAMETERS: DiffractionParameters = Object.freeze({
  wavelengthNm: 550, slitWidthUm: 45, separationUm: 180,
  screenDistanceM: 2, secondAmplitude: 0,
});

export function validateParameters(p: DiffractionParameters): void {
  if (!p || Object.values(p).some(v => !Number.isFinite(v))
      || !Number.isFinite(p.wavelengthNm) || !Number.isFinite(p.slitWidthUm)
      || !Number.isFinite(p.separationUm) || !Number.isFinite(p.screenDistanceM)
      || !Number.isFinite(p.secondAmplitude)
      || p.wavelengthNm < 1 || p.wavelengthNm > 1e6
      || p.slitWidthUm < 1e-3 || p.slitWidthUm > 1e6
      || p.separationUm < p.slitWidthUm || p.separationUm > 1e6
      || p.screenDistanceM < 1e-6 || p.screenDistanceM > 1e6
      || p.secondAmplitude < 0 || p.secondAmplitude > 1) {
    throw new RangeError('Invalid or overlapping slit parameters');
  }
}

/** Unnormalized sinc sin(x)/x; Taylor at removable singularity. */
export function sinc(x: number): number {
  if (!Number.isFinite(x)) throw new RangeError('Nonfinite sinc argument');
  if (Math.abs(x) < 1e-4) {
    const x2 = x*x;
    return 1 - x2/6 + x2*x2/120;
  }
  return Math.sin(x)/x;
}
function validAngle(theta: number): void {
  if (!Number.isFinite(theta) || Math.abs(theta) > Math.PI/2) {
    throw new RangeError('Angle must belong to the forward hemisphere');
  }
}

export function angularIntensity(theta: number, p: DiffractionParameters): number {
  validateParameters(p); validAngle(theta);
  const s = Math.sin(theta), l = p.wavelengthNm / 1000;
  const a = Math.PI * p.slitWidthUm * s / l;
  const b = Math.PI * p.separationUm * s / l;
  const r = p.secondAmplitude;
  // Stable nonnegative form of 1+r²+2r cos(2b), exact dark minima for r=1.
  return sinc(a)**2 * ((1-r)**2 + 4*r*Math.cos(b)**2);
}

export function angularIntensityNormalized(theta: number, p: DiffractionParameters): number {
  return angularIntensity(theta,p)/(1+p.secondAmplitude)**2;
}

/** Screen coordinate mapped to a direction, not calibrated flat-screen irradiance. */
export function screenIntensity(xM: number, p: DiffractionParameters): number {
  if (!Number.isFinite(xM)) throw new RangeError('Screen coordinate must be finite');
  validateParameters(p);
  return angularIntensity(Math.atan2(xM,p.screenDistanceM),p);
}

function orderAngle(order: number, pitchUm: number, p: DiffractionParameters): number | null {
  validateParameters(p);
  if (!Number.isInteger(order)) throw new RangeError('Order must be an integer');
  const s = order*p.wavelengthNm/(1000*pitchUm);
  return Math.abs(s) <= 1 ? Math.asin(s) : null;
}

/** Fraunhofer envelope zero, n nonzero integer (n=0 is the center peak). */
export function envelopeZeroAngle(n: number, p: DiffractionParameters): number | null {
  if (n === 0) throw new RangeError('The center is not an envelope zero');
  return orderAngle(n,p.slitWidthUm,p);
}

/** Equal-path phase order; maxima of interference factor, not necessarily full pattern. */
export function constructiveAngle(m: number, p: DiffractionParameters): number | null {
  return orderAngle(m,p.separationUm,p);
}

/** Destructive phase order only completely dark for equal field amplitudes. */
export function destructiveAngle(m: number,p: DiffractionParameters): number | null {
  validateParameters(p);
  if (!Number.isInteger(m)) throw new RangeError('Order must be an integer');
  const s=(m+0.5)*p.wavelengthNm/(1000*p.separationUm);
  return Math.abs(s)<=1?Math.asin(s):null;
}

export function screenCoordinateM(theta: number,p: DiffractionParameters): number {
  validateParameters(p);validAngle(theta);
  if (Math.abs(theta)===Math.PI/2) throw new RangeError('Grazing ray never intersects the screen');
  return p.screenDistanceM*Math.tan(theta);
}

export function fringeSpacingNearAxisM(p: DiffractionParameters): number {
  validateParameters(p);
  return p.screenDistanceM * p.wavelengthNm / (1000*p.separationUm);
}

export function envelopeWidthNearAxisM(p: DiffractionParameters): number {
  validateParameters(p);
  return 2*p.screenDistanceM*p.wavelengthNm/(1000*p.slitWidthUm);
}

/** Maximum illuminated half-width squared divided by λ L. Small N_F is needed. */
export function fresnelNumber(p: DiffractionParameters): number {
  validateParameters(p);
  const halfWidthM = (p.slitWidthUm + (p.secondAmplitude>0?p.separationUm:0))*0.5e-6;
  return halfWidthM**2 / (p.wavelengthNm*1e-9*p.screenDistanceM);
}

/** Pedagogical phase animation only: v and ω are not physical light speed/frequency. */
export function illustrativeWavePhase(distanceUnits: number, tSeconds: number, spacingUnits: number): number {
  if (![distanceUnits,tSeconds,spacingUnits].every(Number.isFinite) || spacingUnits<=0)
    throw new RangeError('Invalid illustrative phase');
  return 2*Math.PI*(distanceUnits/spacingUnits - tSeconds*0.7);
}

export const FILM_DURATION = 60;
export const BEATS = Object.freeze([
  { start:0, end:10, title:'A narrow opening', text:'Coherent light passes through a narrow slit. The angular pattern spreads beyond the geometrical shadow.'},
  { start:10, end:20, title:'Width controls diffraction', text:'Make the opening narrower and the central diffraction lobe grows wider. The first dark direction obeys a sin θ = λ.'},
  { start:20, end:30, title:'Open a second slit', text:'A second opening transmits the same coherent wave. The two fields add before their intensity is measured.'},
  { start:30, end:40, title:'Bright and dark fringes', text:'Increasing the slit separation moves adjacent phase orders closer together. The slit width still controls their broad envelope.'},
  { start:40, end:50, title:'Wavelength changes the pattern', text:'A longer wavelength spreads both the interference orders and the diffraction envelope.'},
  { start:50, end:60, title:'One pattern, two scales', text:'Slit width sets the broad envelope; slit separation sets the finer phase orders. These curves describe the far field, not a photograph of light traveling through air.'},
] as const);

function smooth(x: number): number { const t=Math.max(0,Math.min(1,x)); return t*t*(3-2*t); }
function mix(a:number,b:number,t:number):number{return a+(b-a)*t;}

export function frameAt(tSeconds: number): { beat: typeof BEATS[number], parameters: DiffractionParameters } {
  if (!Number.isFinite(tSeconds)) throw new RangeError('Time must be finite');
  const t=Math.max(0,Math.min(FILM_DURATION,tSeconds));
  const beat=BEATS[Math.min(BEATS.length-1,Math.floor(t/10))];
  const slitWidthUm=mix(70,35,smooth((t-10)/8));
  const secondAmplitude=smooth((t-20)/8);
  const separationUm=mix(150,210,smooth((t-30)/8));
  const wavelengthNm=mix(500,650,smooth((t-40)/8));
  return {beat, parameters: { wavelengthNm, slitWidthUm, separationUm, screenDistanceM:2, secondAmplitude }};
}
