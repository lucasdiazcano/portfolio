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

const DEG=TAU/360;
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const fract=(v:number)=>v-Math.floor(v);
function atmosphericChroma(c:number,h:number){
  // Perceptual soft compression of yellow-green and pure magenta, with no
  // discontinuity or banned sector. Hue remains unchanged.
  const hueDistance=(target:number)=>Math.abs(lerpAngle(target,h,1)-target);
  const green=Math.exp(-((hueDistance(125*DEG)/(32*DEG))**2));
  const magenta=Math.exp(-((hueDistance(335*DEG)/(26*DEG))**2));
  return clamp(c*(1-.36*green-.18*magenta),.06,.165);
}
/** Signed shortest angular interpolation, safe across the 0/2π seam. */
export function lerpAngle(a:number,b:number,t:number) {
  const delta=((b-a+Math.PI)%TAU+TAU)%TAU-Math.PI;
  return a+delta*t;
}
export interface SpectralDrift {readonly hue:number;readonly chroma:number}
const STILL:SpectralDrift={hue:0,chroma:0};
export function spectralDrift(seconds:number):SpectralDrift {
  const t=Number.isFinite(seconds)?seconds:0;
  const a=Math.sin((t%(TAU/.09))*.09),b=Math.cos((t%(TAU/.06))*.06);
  return {hue:(13*a+5*b)*DEG,chroma:.016*a+.009*b};
}
// Six connected atmospheric palettes around the whole OKLCH hue circle.
// Each tuple is body L,C,h; stream L,C,h (degrees). Curated optical moods,
// not wavelength-resolved simulations of actual atmospheres.
export const ATMOSPHERIC_ANCHORS=[
  [.625,.092,52,.735,.084,95], // pearl / champagne
  [.610,.132,145,.723,.143,65], // emerald / bronze
  [.610,.135,194,.735,.145,170], // petroleum / turquoise
  [.645,.140,247,.748,.070,307], // Rayleigh blue / silver-violet
  [.620,.136,274,.755,.155,65], // Mie indigo / amber
  [.625,.128,315,.728,.160,25], // volcanic mauve / coral
] as const;
export function atmosphericPalette(axes:readonly number[],mode:number,drift:SpectralDrift=STILL) {
  const pos=fract((axes[12]??.35)+.05)*ATMOSPHERIC_ANCHORS.length;
  const i=Math.floor(pos),u=pos-i,t=u*u*(3-2*u);
  const a=ATMOSPHERIC_ANCHORS[i],b=ATMOSPHERIC_ANCHORS[(i+1)%ATMOSPHERIC_ANCHORS.length];
  const bias=clamp(mode-2,-2,2)*6*DEG;
  const variation=(axes[15]??.5)-.5;
  const bodyHue=lerpAngle(a[2]*DEG,b[2]*DEG,t)+bias+drift.hue+variation*8*DEG;
  const streamHue=lerpAngle(a[5]*DEG,b[5]*DEG,t)-bias*.65+drift.hue+variation*10*DEG;
  const bodyL=clamp(mix(a[0],b[0],t)+variation*.026+(mode-2)*.005,.60,.66);
  const streamL=clamp(mix(a[3],b[3],t)-variation*.027,.70,.77);
  const bodyC=atmosphericChroma(mix(a[1],b[1],t)+drift.chroma,bodyHue);
  const streamC=atmosphericChroma(mix(a[4],b[4],t)+drift.chroma,streamHue);
  const rimHue=lerpAngle(streamHue,bodyHue,.18);
  const rimC=clamp(.052+(.5-variation)*.021+drift.chroma*.24,.04,.085);
  return {bodyHue,streamHue,bodyL,streamL,bodyC,streamC,rimHue,rimC};
}
function gasFromPalette(p:ReturnType<typeof atmosphericPalette>) {
  return {
    body:oklchToLinear(p.bodyL,p.bodyC,p.bodyHue,1.45),
    stream:oklchToLinear(p.streamL,p.streamC,p.streamHue,1.55),
    rim:oklchToLinear(.91,p.rimC,p.rimHue,1.35),
  };
}
export function cloudPigments(axes:readonly number[],mode:number,drift:SpectralDrift=STILL) {
  return gasFromPalette(atmosphericPalette(axes,mode,drift));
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
export function chromophoreFromAxes(axes:readonly number[],mode=0,drift:SpectralDrift=STILL):MatterChromophore {
  const a1=axes[13]??.5,a2=axes[14]??.5,a3=axes[15]??.5,a4=axes[8]??.5;
  const p=atmosphericPalette(axes,mode,drift),gas=gasFromPalette(p);
  const {bodyHue:h0,streamHue:h2,bodyC,streamC}=p;
  const sublTint=oklchToLinear(.76,clamp(streamC,.06,.165),h2,1.02);
  // Continuous charcoal preference, never an invisible near-black grain.
  const dark=Math.max(0,1-Math.abs(a1-.58)/.18);
  const grainHot=oklchToLinear(.74+a4*.08,clamp(streamC*1.18,.07,.19),h2,1.15);
  const grainCold=oklchToLinear(mix(.59,.43,dark),clamp(bodyC*.88,.06,.15),h0,.96);
  const liqChroma=clamp(bodyC*(1.15+.15*a2),.07,.215);
  const cryChroma=clamp(bodyC*(1.25+.20*a3),.08,.235);
  const liqTrans=oklchToLinear(.68+a4*.09,liqChroma,h0,1.);
  const cryTrans=oklchToLinear(.56+a4*.10,cryChroma,lerpAngle(h0,h2,.12),1.);
  const secTrans=oklchToLinear(.64+a2*.08,clamp(streamC*1.24,.075,.22),h2,1.);
  const liquidSigma=transmissionToSigma(liqTrans,.55+a2*.45);
  const crystalSigma=transmissionToSigma(cryTrans,.85+a2*.70);
  const chemSigma=transmissionToSigma(secTrans,.72+a3*.52);
  const crystalAccent=oklchToLinear(.78,clamp(streamC*1.15,.07,.18),lerpAngle(h2,h0,.18),1.);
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
    gasBody:gas.body,
    gasStream:gas.stream,
    gasRim:gas.rim,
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
export function studioLightsFromAxes(axes:readonly number[],mode=0,drift:SpectralDrift=STILL):StudioLights {
  const k=axes[6]??.5,r=axes[7]??.5,f=axes[10]??.5;
  const p=atmosphericPalette(axes,mode,drift);
  // Continuous near-white key with no warm/cold threshold. Rim and fill
  // respond to the palette but fill stays an atmospheric counter-light.
  const keyHue=lerpAngle(72*DEG,242*DEG,k)+drift.hue*.30;
  const rimHue=lerpAngle(p.rimHue,p.bodyHue,r*.48);
  const fillHue=lerpAngle(205*DEG,265*DEG,f)+drift.hue*.28;
  const key=oklchToLinear(.95,.022+Math.abs(k-.5)*.07,keyHue,8.2);
  const rim=oklchToLinear(.86,.08+r*.035,rimHue,6.8);
  const fill=oklchToLinear(.76,.10+f*.045,fillHue,6.2);
  return {key,rim,fill};
}
