import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  Sphere,
  Vector2,
  Vector3,
} from 'three';
import { ease, mix } from './choreography';

export type CelestialMonument = {
  scene: Scene;
  camera: PerspectiveCamera;
  root: Group;
  update: (params: {
    tSec: number;
    dtSec?: number;
    w: number;
    h: number;
    dpr?: number;
    quality?: number;
    scrollProgress: number;
    filteredX: number;
    filteredY: number;
    url: string;
  }) => void;
  dispose: () => void;
};

const TAU = Math.PI * 2;
const PHI = 0.618033988749895;
const fract = (x: number) => x - Math.floor(x);
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const damp = (current: number, target: number, lambda: number, dtSec: number) =>
  current + (target - current) * (1 - Math.exp(-lambda * dtSec));
const easeInOutQuint = (t: number) =>
  t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;

const MAX_DUST = 7200;
const MOBILE_DUST = 2200;
const SHAPE_COUNT = 5;
const DWELL_SEC = 7.2;
const MORPH_SEC = 3.2;
const STEP_SEC = DWELL_SEC + MORPH_SEC;
const MAX_STARS = 210;
const MOBILE_STARS = 110;

/**
 * Generates one of 5 iconic, clean sculptural point clouds sharing the exact
 * same canonical low-discrepancy (u, v, w) indexing so neighbors travel as
 * coherent silk ribbons during GPU morph transitions instead of random confetti.
 *
 * 0: Logarithmic Spiral Nebula Vortex (3 arms + luminous bulb)
 * 1: Torus Knot (3, 2) (sculptural trefoil with negative space)
 * 2: Dust Armillary Sphere (double-edge equator + 2 meridians + Fibonacci shell)
 * 3: Galactic Double Helix Ribbon (tapered strands + delicate rungs)
 * 4: Gravitational Horizon Sheet (saddle + damped ripple + central well)
 */
function fillFormation(out: Float32Array, index: number, count: number) {
  for (let i = 0; i < count; i++) {
    // Low-discrepancy permutation keeps setDrawRange(0, mobileCount) uniform
    const u = fract(i * 0.7548776662466927 + 0.03);
    const v = fract(i * PHI + 0.17);
    const w = fract(i * 0.5698402909980532 + 0.41);
    const isHalo = w > 0.86;
    const o = i * 3;
    let x = 0;
    let y = 0;
    let z = 0;

    if (index === 0) {
      // 0. Logarithmic Spiral Nebula Vortex
      const arms = 3;
      const arm = i % arms;
      const r = 0.28 + 4.95 * Math.pow(u, 0.72);
      const swirl = 2.65 * Math.log(1 + r * 0.85);
      const theta = (arm / arms) * TAU + swirl + (v - 0.5) * (isHalo ? 1.15 : 0.40);
      const thickness = (0.16 + 0.54 * Math.exp(-r * 0.42)) * (isHalo ? 1.8 : 1.0);
      x = Math.cos(theta) * r;
      y = (w - 0.5) * 2.0 * thickness + Math.sin(theta * 2.0) * 0.14;
      z = Math.sin(theta) * r;
      const ty = y * 0.82 - z * 0.57;
      const tz = y * 0.57 + z * 0.82;
      y = ty;
      z = tz;
    } else if (index === 1) {
      // 1. Torus Knot (3, 2)
      const p = 3;
      const q = 2;
      const t = u * TAU;
      const R = 2.88;
      const a = 1.24;
      const rc = R + a * Math.cos(q * t);
      const cx = rc * Math.cos(p * t);
      const cy = a * Math.sin(q * t) * 1.18;
      const cz = rc * Math.sin(p * t);
      const len = Math.hypot(cx, cy, cz) || 1;
      const nx = cx / len;
      const ny = cy / len;
      const nz = cz / len;
      const tubeR = (isHalo ? 0.62 : 0.28) * (0.55 + 0.45 * Math.sqrt(w));
      const phi = v * TAU;
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);
      x = cx + nx * cp * tubeR;
      y = cy + (ny * cp + sp * 0.76) * tubeR;
      z = cz + (nz * cp - sp * 0.36) * tubeR;
    } else if (index === 2) {
      // 2. Dust Armillary Sphere (whispered homage to the observatory motif)
      const R = 3.85;
      if (w < 0.34) {
        const ang = u * TAU;
        const r = R * (1.0 + (v - 0.5) * 0.085);
        x = Math.cos(ang) * r;
        y = (w - 0.17) * 0.88;
        z = Math.sin(ang) * r;
      } else if (w < 0.66) {
        const ang = u * TAU;
        const tilt = i % 2 === 0 ? 0.62 : -0.88;
        const r = R * (0.94 + (v - 0.5) * 0.055);
        const lx = Math.cos(ang) * r;
        const ly = Math.sin(ang) * r;
        const lz = (v - 0.5) * 0.16;
        x = lx;
        y = ly * Math.cos(tilt) - lz * Math.sin(tilt);
        z = ly * Math.sin(tilt) + lz * Math.cos(tilt);
      } else {
        const y0 = 1.0 - 2.0 * u;
        const rr = Math.sqrt(Math.max(0, 1 - y0 * y0));
        const th = i * TAU * PHI;
        const shellR = R * (isHalo ? 1.06 + (w - 0.86) * 2.1 : 0.97);
        x = Math.cos(th) * rr * shellR;
        y = y0 * shellR;
        z = Math.sin(th) * rr * shellR;
      }
    } else if (index === 3) {
      // 3. Galactic Double Helix Ribbon
      const turns = 2.15;
      const s = (u - 0.5) * 2.0;
      const h = s * 4.5;
      const taper = 0.72 + 0.38 * (1.0 - s * s);
      const R = 2.12 * taper;
      const isBridge = w > 0.74 && w <= 0.87;
      if (isBridge) {
        const rungIdx = Math.floor(u * 22);
        const rs = (rungIdx / 22 - 0.5) * 2.0;
        const th = rs * turns * Math.PI;
        const lerp = (v - 0.5) * 2.0;
        x = Math.cos(th) * R * lerp;
        y = rs * 4.5;
        z = Math.sin(th) * R * lerp;
      } else {
        const strand = i % 2 === 0 ? 0 : Math.PI;
        const th = s * turns * Math.PI + strand;
        const ribbon = (v - 0.5) * (isHalo ? 0.88 : 0.32);
        x = Math.cos(th) * (R + ribbon);
        y = h + (w - 0.5) * 0.22;
        z = Math.sin(th) * (R + ribbon);
      }
      const rx = x * 0.88 - y * 0.47;
      const ry = x * 0.47 + y * 0.88;
      x = rx;
      y = ry;
    } else {
      // 4. Gravitational Horizon Sheet (saddle + damped ripple + central well)
      const r = 0.35 + 4.9 * Math.sqrt(u);
      const th = v * TAU;
      const px = Math.cos(th) * r;
      const pz = Math.sin(th) * r;
      const saddle = 0.082 * (px * px - pz * pz);
      const ripple = Math.sin(r * 2.15) * Math.exp(-r * 0.32) * 1.12;
      const well = -1.62 * Math.exp(-r * r * 0.52);
      x = px;
      y = saddle + ripple + well + (isHalo ? (w - 0.86) * 2.4 : (w - 0.5) * 0.13);
      z = pz;
      const ty = y * 0.78 - z * 0.62;
      const tz = y * 0.62 + z * 0.78;
      y = ty;
      z = tz;
    }

    out[o] = x;
    out[o + 1] = y;
    out[o + 2] = z;
  }
}

const NEBULA_VERT = `
  precision highp float;
  varying vec2 vUv;
  void main() {
    vUv = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const NEBULA_FRAG = `
  precision mediump float;

  uniform float uTime;
  uniform float uFade;
  uniform float uBurst;
  uniform float uLayer;
  uniform float uTextBias;
  uniform vec3 uCyan;
  uniform vec3 uPaleCyan;
  uniform vec3 uBrass;

  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  const mat2 OCT_ROT = mat2(0.80, -0.60, 0.60, 0.80);

  float fbm4(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = OCT_ROT * p * 2.03 + vec2(17.1, 31.7);
      a *= 0.5;
    }
    return v;
  }

  float ign(vec2 px) {
    return fract(52.9829189 * fract(dot(px, vec2(0.06711056, 0.00583715))));
  }

  void main() {
    vec2 p = vUv * vec2(1.08, 1.24);
    float r = length(p);
    if (r > 1.0) discard;

    float t = uTime * 0.045 + uLayer * 11.3;
    vec2 q = vec2(
      fbm4(p * 1.45 + vec2(t, -t * 0.6)),
      fbm4(p * 1.45 + vec2(-t * 0.7, t * 0.8) + 4.2)
    );
    float cloud = fbm4(p * 1.85 + q * 0.95 + vec2(t * 0.35, 0.0));
    float filament = smoothstep(0.32, 0.86, cloud);

    float radialFalloff = pow(1.0 - smoothstep(0.08, 0.98, r), 1.85);
    float innerGlow = exp(-r * r * (4.6 + uLayer * 2.4)) * (0.28 + uBurst * 0.14);

    float sideMask = mix(1.0, smoothstep(-0.85, 0.45, vUv.x * uTextBias), abs(uTextBias) * 0.55);

    vec3 cool = mix(uCyan * 0.55, uPaleCyan, smoothstep(0.45, 0.92, q.x));
    vec3 col = mix(cool, uBrass * 0.78, smoothstep(0.58, 0.95, q.y) * 0.32);

    float layerGain = mix(0.115, 0.075, uLayer);
    float alpha = (filament * layerGain + innerGlow * 0.08) * radialFalloff * sideMask * uFade;
    alpha += (ign(gl_FragCoord.xy) - 0.5) * 0.0035;
    alpha = clamp(alpha, 0.0, 0.22);
    if (alpha < 0.002) discard;

    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

const DUST_VERT = `
  precision highp float;

  attribute vec3 aPosB;
  attribute vec4 aSeed; // x: delay/order, y: sizeMul, z: colorBias, w: phase
  attribute vec2 aMeta; // x: structureWeight (0=dust, 1=core), y: turbScale

  uniform float uTime;
  uniform float uMorph;
  uniform float uBurst;
  uniform vec3 uWaveDir;
  uniform vec2 uPointer;
  uniform float uPointerStrength;
  uniform float uPixelRatio;
  uniform float uViewportH;
  uniform float uFocusDist;
  uniform float uFocusRange;
  uniform float uSpread;

  varying float vAlpha;
  varying float vColorBias;
  varying float vMorphEnv;
  varying float vCoc;
  varying float vStructure;
  varying float vShimmer;

  const float PI = 3.14159265359;

  vec3 trigCurl(vec3 p, float t) {
    float x = sin(p.y * 0.72 + t * 0.65) + cos(p.z * 0.61 - t * 0.43);
    float y = sin(p.z * 0.68 + t * 0.51) + cos(p.x * 0.74 + t * 0.39);
    float z = sin(p.x * 0.65 - t * 0.57) + cos(p.y * 0.70 + t * 0.47);
    vec3 c2 = vec3(
      sin(p.z * 1.45 - p.x * 0.8 + t * 0.9),
      cos(p.x * 1.38 - p.y * 0.9 - t * 0.82),
      sin(p.y * 1.42 - p.z * 0.75 + t * 0.74)
    );
    return normalize(vec3(x, y, z) + c2 * 0.35 + 1e-4);
  }

  void main() {
    // Organic silk-wave morph delay per particle
    vec3 dirA = normalize(position + vec3(0.0, 1e-4, 0.0));
    float spatialWave = dot(dirA, uWaveDir) * 0.5 + 0.5;
    float span = 0.44;
    float delay = clamp(mix(aSeed.x, spatialWave, 0.62) * (1.0 - span), 0.0, 1.0 - span);
    float morphLocal = smoothstep(delay, delay + span, uMorph);

    vec3 pos = mix(position, aPosB, morphLocal);

    // Laminar swirl + curl-like breathing expansion at morph midpoint
    float env = sin(morphLocal * PI);
    float envPow = env * env;
    float swirlAngle = env * (0.36 + aSeed.x * 0.28);
    float cs = cos(swirlAngle);
    float sn = sin(swirlAngle);
    pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;

    vec3 curlDir = trigCurl(pos * 0.52 + aSeed.w * 0.15, uTime);
    vec3 radial = normalize(pos + vec3(0.0, 1e-4, 0.0));
    float scatterAmp = (0.82 + (1.0 - aMeta.x) * 1.32) * aMeta.y;
    pos += (curlDir * 0.76 + radial * 0.46) * envPow * scatterAmp;

    // Gentle breathing drift at rest + scroll atmospheric spread
    float breath = sin(uTime * 0.42 + aSeed.w) * 0.036;
    pos += curlDir * (0.042 + 0.035 * (1.0 - aMeta.x)) * (0.65 + 0.35 * sin(uTime * 0.55 + aSeed.w));
    pos *= (1.0 + breath * (0.4 + 0.6 * (1.0 - aMeta.x))) * uSpread;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);

    // Soft cursor push + tangential swirl in view space
    vec2 ptrView = uPointer * vec2(7.2, 4.6);
    vec2 toCursor = mv.xy - ptrView;
    float dist2 = dot(toCursor, toCursor);
    float influence = exp(-dist2 * 0.11) * uPointerStrength;
    vec2 pushDir = normalize(toCursor + vec2(1e-4, 0.0));
    vec2 swirlDir = vec2(-pushDir.y, pushDir.x);
    float ptrWeight = 0.42 + 0.58 * (1.0 - aMeta.x);
    mv.xy += (pushDir * 0.30 + swirlDir * 0.22) * influence * ptrWeight;
    mv.z -= influence * 0.16 * ptrWeight;

    // Optical depth of field (bokeh) + HiDPI-clamped point size
    float dist = max(1.5, -mv.z);
    float coc = clamp(abs(dist - uFocusDist) / max(0.01, uFocusRange), 0.0, 1.0);
    float nearFade = smoothstep(2.8, 7.2, dist);
    float farFade = smoothstep(32.0, 18.0, dist);
    float shimmer = 0.80 + 0.20 * sin(uTime * (0.85 + aSeed.x * 1.15) + aSeed.w * 2.1);

    float viewScale = (uViewportH / 900.0) * uPixelRatio;
    float basePx = (1.55 + aSeed.y * 2.25 + aMeta.x * 0.60) * (17.1 / dist);
    float morphSize = 1.0 + env * 0.22;
    float bokehSize = 1.0 + coc * 1.55;
    gl_PointSize = clamp(basePx * viewScale * morphSize * bokehSize, 1.2 * uPixelRatio, 24.0 * uPixelRatio);

    float bokehEnergy = 1.0 / (1.0 + coc * coc * 2.1);

    vCoc = coc;
    vMorphEnv = env;
    vColorBias = aSeed.z;
    vStructure = aMeta.x;
    vShimmer = shimmer;
    vAlpha = nearFade * farFade * bokehEnergy * shimmer;

    gl_Position = projectionMatrix * mv;
  }
`;

const DUST_FRAG = `
  precision mediump float;

  uniform float uFade;
  uniform float uBurst;
  uniform float uDensityComp;
  uniform vec3 uCyan;
  uniform vec3 uPaleCyan;
  uniform vec3 uBrass;
  uniform vec3 uStarWhite;

  varying float vAlpha;
  varying float vColorBias;
  varying float vMorphEnv;
  varying float vCoc;
  varying float vStructure;
  varying float vShimmer;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float r2 = dot(uv, uv);
    if (r2 > 0.25) discard;

    float d = sqrt(r2);
    float edgeMask = 1.0 - smoothstep(0.32, 0.50, d);

    float core = exp(-r2 * 24.0);
    float halo = exp(-r2 * 6.4);
    float bokehDisc = 1.0 - smoothstep(0.18, 0.49, d);
    float bokehRing = exp(-pow((d - 0.34) / 0.085, 2.0)) * 0.24;
    float focusedShape = core * 0.88 + halo * 0.50;
    float bokehShape = bokehDisc * 0.36 + bokehRing;
    float shape = mix(focusedShape, bokehShape, smoothstep(0.15, 0.95, vCoc)) * edgeMask;

    // 70% cool cyan/starlight, ~30% warm champagne brass accents
    vec3 coolMix = mix(uCyan, uPaleCyan, smoothstep(0.10, 0.65, vColorBias));
    float brassMask = smoothstep(0.68, 0.96, vColorBias);
    vec3 baseCol = mix(coolMix, uBrass, brassMask * (0.65 + 0.35 * vStructure));

    float heat = clamp(vMorphEnv * 0.52 + uBurst * 0.18, 0.0, 0.72);
    vec3 col = mix(baseCol, uStarWhite, heat * 0.42 + core * (1.0 - vCoc) * 0.32);

    // Anti-burnout soft-knee alpha calibrated for 7200 additive dust particles
    float baseGain = mix(0.10, 0.24, vStructure);
    float morphBoost = 1.0 + vMorphEnv * 0.26 + uBurst * 0.10;
    float rawAlpha = shape * vAlpha * baseGain * morphBoost * uDensityComp * uFade;
    float alpha = rawAlpha / (1.0 + rawAlpha * 1.15);
    if (alpha < 0.002) discard;

    gl_FragColor = vec4(col * (0.88 + 0.16 * vShimmer), alpha);
    #include <colorspace_fragment>
  }
`;

export function createCelestialMonument(): CelestialMonument {
  const scene = new Scene();
  const camera = new PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 0, 15.5);

  const root = new Group();
  scene.add(root);

  const disposables: { dispose: () => void }[] = [];

  // Precompute all 5 sculptural formations once on CPU (~432 KB total)
  const shapes: Float32Array[] = [];
  for (let s = 0; s < SHAPE_COUNT; s++) {
    const arr = new Float32Array(MAX_DUST * 3);
    fillFormation(arr, s, MAX_DUST);
    shapes.push(arr);
  }

  // ---------------------------------------------------------------------------
  // Layer 1 & 2 — Volumetric Deep Nebula & Inner Breathing Halo (2 draw calls)
  // ---------------------------------------------------------------------------
  const nebulaColorCyan = new Color('#87dbff');
  const nebulaColorPale = new Color('#b6ebff');
  const nebulaColorBrass = new Color('#e8c48b');

  const deepNebulaGeo = new PlaneGeometry(24, 18);
  const deepNebulaMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uFade: { value: 1 },
      uBurst: { value: 0 },
      uLayer: { value: 0.0 },
      uTextBias: { value: 1.0 },
      uCyan: { value: nebulaColorCyan },
      uPaleCyan: { value: nebulaColorPale },
      uBrass: { value: nebulaColorBrass },
    },
    vertexShader: NEBULA_VERT,
    fragmentShader: NEBULA_FRAG,
  });
  const deepNebula = new Mesh(deepNebulaGeo, deepNebulaMat);
  deepNebula.position.set(0, 0, -2.1);
  deepNebula.renderOrder = 0;
  root.add(deepNebula);
  disposables.push(deepNebulaGeo, deepNebulaMat);

  const innerHaloGeo = new PlaneGeometry(14.5, 14.5);
  const innerHaloMat = deepNebulaMat.clone();
  innerHaloMat.uniforms = {
    uTime: { value: 0 },
    uFade: { value: 1 },
    uBurst: { value: 0 },
    uLayer: { value: 1.0 },
    uTextBias: { value: 1.0 },
    uCyan: { value: nebulaColorCyan },
    uPaleCyan: { value: nebulaColorPale },
    uBrass: { value: nebulaColorBrass },
  };
  const innerHalo = new Mesh(innerHaloGeo, innerHaloMat);
  innerHalo.position.set(0, 0, 0.35);
  innerHalo.renderOrder = 1;
  root.add(innerHalo);
  disposables.push(innerHaloGeo, innerHaloMat);

  // ---------------------------------------------------------------------------
  // Layer 3 — Distant Twinkling Starfield (1 draw call)
  // ---------------------------------------------------------------------------
  const starPositions = new Float32Array(MAX_STARS * 3);
  const starScales = new Float32Array(MAX_STARS);
  const starPhases = new Float32Array(MAX_STARS);
  for (let i = 0; i < MAX_STARS; i++) {
    const u = fract(i * PHI);
    const v = fract(i * 0.38196601125 + 0.13);
    const theta = u * TAU;
    const phi = Math.acos(2 * v - 1);
    const radius = 6.4 + (i % 13) * 0.9;
    starPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta) * 0.72;
    starPositions[i * 3 + 2] = radius * Math.cos(phi) - 2.0;
    starScales[i] = 0.6 + ((i * 19) % 10) * 0.12;
    starPhases[i] = fract(i * 0.7548776662467) * TAU;
  }
  const starGeo = new BufferGeometry();
  starGeo.setAttribute('position', new BufferAttribute(starPositions, 3));
  starGeo.setAttribute('aScale', new BufferAttribute(starScales, 1));
  starGeo.setAttribute('aPhase', new BufferAttribute(starPhases, 1));
  const starMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uFade: { value: 1 },
      uPixelRatio: { value: 1 },
      uCyan: { value: nebulaColorPale },
      uGold: { value: nebulaColorBrass },
    },
    vertexShader: `
      precision highp float;
      attribute float aScale;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vTwinkle;
      varying float vTint;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float dist = max(1.0, -mv.z);
        vTwinkle = 0.55 + 0.45 * sin(uTime * (0.9 + fract(aPhase) * 1.1) + aPhase * 3.0);
        vTint = fract(aPhase * 1.73);
        gl_PointSize = clamp(aScale * uPixelRatio * (46.0 / dist), 1.2, 8.5);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      precision mediump float;
      uniform float uFade;
      uniform vec3 uCyan;
      uniform vec3 uGold;
      varying float vTwinkle;
      varying float vTint;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d2 = dot(uv, uv) * 4.0;
        if (d2 > 1.0) discard;
        float disc = exp(-d2 * 4.5);
        vec3 col = mix(uCyan, uGold, smoothstep(0.62, 0.96, vTint));
        float alpha = disc * (0.24 + 0.44 * vTwinkle) * 0.55 * uFade;
        if (alpha < 0.003) discard;
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }
    `,
  });
  const starfield = new Points(starGeo, starMat);
  starfield.renderOrder = 2;
  scene.add(starfield);
  disposables.push(starGeo, starMat);

  // ---------------------------------------------------------------------------
  // Layer 4 — Morphing 3D Dust Nebula Sculpture (1 draw call, ping-pong buffers)
  // ---------------------------------------------------------------------------
  const posAttrA = new BufferAttribute(new Float32Array(shapes[0]), 3);
  const posAttrB = new BufferAttribute(new Float32Array(shapes[1]), 3);
  const seedArray = new Float32Array(MAX_DUST * 4);
  const metaArray = new Float32Array(MAX_DUST * 2);

  for (let i = 0; i < MAX_DUST; i++) {
    const s0 = fract(i * 0.7548776662466927 + 0.11);
    const s1 = fract(i * PHI + 0.37);
    const s2 = fract(i * 0.5698402909980532 + 0.63);
    const s3 = fract(i * 0.276393202250021 + 0.29);

    seedArray[i * 4] = s0; // organic morph delay
    seedArray[i * 4 + 1] = 0.45 + Math.pow(s1, 1.4) * 1.25; // size variance
    seedArray[i * 4 + 2] = s2; // color bias (cyan -> pale -> champagne)
    seedArray[i * 4 + 3] = s3 * TAU; // temporal phase

    const structure = s1 > 0.22 ? 0.55 + 0.45 * fract(i * 0.314159265) : s1 * 2.2;
    metaArray[i * 2] = clamp(structure, 0, 1);
    metaArray[i * 2 + 1] = 0.45 + s3 * 0.95; // turbulence scale
  }

  const dustGeo = new BufferGeometry();
  dustGeo.setAttribute('position', posAttrA);
  dustGeo.setAttribute('aPosB', posAttrB);
  dustGeo.setAttribute('aSeed', new BufferAttribute(seedArray, 4));
  dustGeo.setAttribute('aMeta', new BufferAttribute(metaArray, 2));
  dustGeo.boundingSphere = new Sphere(new Vector3(0, 0, 0), 12.0);

  const waveDir = new Vector3(0.85, 0.42, 0.31).normalize();
  const pointerVec = new Vector2(0, 0);

  const dustMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uMorph: { value: 0 },
      uBurst: { value: 0 },
      uWaveDir: { value: waveDir },
      uPointer: { value: pointerVec },
      uPointerStrength: { value: 1.0 },
      uPixelRatio: { value: 1.0 },
      uViewportH: { value: 900.0 },
      uFade: { value: 1.0 },
      uDensityComp: { value: 1.0 },
      uFocusDist: { value: 17.1 },
      uFocusRange: { value: 6.2 },
      uSpread: { value: 1.0 },
      uCyan: { value: nebulaColorCyan },
      uPaleCyan: { value: nebulaColorPale },
      uBrass: { value: nebulaColorBrass },
      uStarWhite: { value: new Color('#eef7ff') },
    },
    vertexShader: DUST_VERT,
    fragmentShader: DUST_FRAG,
  });

  const dustCloud = new Points(dustGeo, dustMat);
  dustCloud.frustumCulled = false;
  dustCloud.renderOrder = 3;
  root.add(dustCloud);
  disposables.push(dustGeo, dustMat);

  // Smooth stateful choreography variables
  let bgX = 2.4;
  let bgY = 0.0;
  let bgScale = 1.05;
  let bgFade = 1.0;
  let lastAspect = -1;
  let currentPairIdx = 0;

  function update({
    tSec,
    dtSec = 1 / 60,
    w,
    h,
    dpr: inputDpr,
    quality = 1,
    scrollProgress,
    filteredX,
    filteredY,
    url,
  }: Parameters<CelestialMonument['update']>[0]) {
    const safeDt = clamp(dtSec, 0.001, 0.064);
    const wrappedTime = tSec % 3600;
    const isMobile = w < 680;
    const isProjects = url.includes('/projects');
    const isProfile = url.includes('/profile');
    const isBlog = url.includes('/blog');

    // Route-aware spatial composition (never collides with reading column)
    const targetBgX = isMobile ? 0 : isProjects ? -2.35 : isProfile ? 2.15 : isBlog ? -1.45 : 2.4;
    const targetBgY = (scrollProgress - 0.35) * -1.55 + Math.sin(wrappedTime * 0.32) * 0.16;
    const targetBgScale = (isMobile ? 0.80 : 1.06) + Math.sin(wrappedTime * 0.38) * 0.018 - scrollProgress * 0.10;
    const scrollT = scrollProgress <= 0.06 ? 0 : ease((scrollProgress - 0.06) / 0.22);
    const targetBgFade = mix(isMobile ? 0.72 : 1.0, 0.24, scrollT);

    bgX = damp(bgX, targetBgX + filteredX * 0.52, 2.76, safeDt);
    bgY = damp(bgY, targetBgY - filteredY * 0.32, 2.76, safeDt);
    bgScale = damp(bgScale, targetBgScale, 2.76, safeDt);
    bgFade = damp(bgFade, targetBgFade, 5.0, safeDt);

    const nextAspect = w / Math.max(1, h);
    if (Math.abs(lastAspect - nextAspect) > 1e-4) {
      lastAspect = nextAspect;
      camera.aspect = nextAspect;
      camera.updateProjectionMatrix();
    }

    const rootZ = -1.6 - scrollProgress * 1.6;
    root.position.set(bgX, bgY, rootZ);
    root.scale.setScalar(bgScale);
    root.rotation.set(
      0.14 + Math.sin(wrappedTime * 0.18) * 0.06 + filteredY * 0.15 + scrollProgress * 0.38,
      wrappedTime * 0.055 + filteredX * 0.20 + scrollProgress * 1.05,
      Math.cos(wrappedTime * 0.14) * 0.04,
    );

    // Cycle morph between the 5 sculptural formations (zero per-frame uploads)
    const pairIdx = Math.floor(tSec / STEP_SEC) % SHAPE_COUNT;
    if (pairIdx !== currentPairIdx) {
      currentPairIdx = pairIdx;
      const nextIdx = (pairIdx + 1) % SHAPE_COUNT;
      posAttrA.copyArray(shapes[pairIdx]);
      posAttrA.needsUpdate = true;
      posAttrB.copyArray(shapes[nextIdx]);
      posAttrB.needsUpdate = true;
      // Rotate silk-wave direction subtly per transition
      waveDir
        .set(
          Math.cos(pairIdx * 1.7 + 0.4),
          Math.sin(pairIdx * 2.3 + 0.6) * 0.75,
          Math.sin(pairIdx * 1.1 + 0.9),
        )
        .normalize();
    }
    const localT = tSec % STEP_SEC;
    const rawMorph = localT < DWELL_SEC ? 0 : clamp((localT - DWELL_SEC) / MORPH_SEC, 0, 1);
    const uMorph = easeInOutQuint(rawMorph);
    const uBurst = Math.sin(uMorph * Math.PI);

    // Adaptive particle budget with uniform low-discrepancy draw range
    const qScale = clamp(quality, 0.56, 1.0);
    const baseDust = isMobile ? MOBILE_DUST : MAX_DUST;
    const activeDust = Math.max(1200, Math.round(baseDust * qScale));
    dustGeo.setDrawRange(0, activeDust);

    const activeStars = Math.round((isMobile ? MOBILE_STARS : MAX_STARS) * qScale);
    starGeo.setDrawRange(0, activeStars);

    const dpr =
      inputDpr ??
      Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, isMobile ? 1.15 : 1.65);

    // Update dust sculpture uniforms
    pointerVec.set(filteredX, filteredY);
    dustMat.uniforms.uTime.value = wrappedTime;
    dustMat.uniforms.uMorph.value = uMorph;
    dustMat.uniforms.uBurst.value = uBurst;
    dustMat.uniforms.uPointerStrength.value = isMobile ? 0.0 : mix(1.0, 0.35, scrollT);
    dustMat.uniforms.uPixelRatio.value = dpr;
    dustMat.uniforms.uViewportH.value = Math.max(1, h);
    dustMat.uniforms.uFade.value = bgFade;
    dustMat.uniforms.uDensityComp.value = isMobile ? 1.48 : mix(1.0, 1.25, 1.0 - qScale);
    dustMat.uniforms.uFocusDist.value = camera.position.z - rootZ;
    dustMat.uniforms.uSpread.value = 1.0 + scrollT * 0.16;

    // Update volumetric nebula backdrop & inner breathing halo
    const textBias = isMobile ? 0.0 : isProjects || isBlog ? -1.0 : 1.0;
    deepNebulaMat.uniforms.uTime.value = wrappedTime;
    deepNebulaMat.uniforms.uFade.value = bgFade;
    deepNebulaMat.uniforms.uBurst.value = uBurst;
    deepNebulaMat.uniforms.uTextBias.value = textBias;

    innerHaloMat.uniforms.uTime.value = wrappedTime;
    innerHaloMat.uniforms.uFade.value = bgFade;
    innerHaloMat.uniforms.uBurst.value = uBurst;
    innerHaloMat.uniforms.uTextBias.value = textBias;

    // Distant starfield parallax
    starfield.position.set(
      -filteredX * 0.55,
      scrollProgress * 2.4 + filteredY * 0.38,
      -scrollProgress * 1.2,
    );
    starfield.rotation.set(
      wrappedTime * 0.01 + scrollProgress * 0.14,
      -wrappedTime * 0.016 + filteredX * 0.04,
      0,
    );
    starMat.uniforms.uTime.value = wrappedTime;
    starMat.uniforms.uFade.value = mix(0.55, 0.92, bgFade);
    starMat.uniforms.uPixelRatio.value = dpr;
  }

  function dispose() {
    for (const item of disposables) {
      item.dispose();
    }
    disposables.length = 0;
    shapes.length = 0;
  }

  return { scene, camera, root, update, dispose };
}
