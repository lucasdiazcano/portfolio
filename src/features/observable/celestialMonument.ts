import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  LineSegments,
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
    heroQuiet?: number;
    headerMatter?: boolean;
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
const MAX_SILK_SEGS = 1150;
const MOBILE_SILK_SEGS = 380;
const FAMILY_COUNT = 7;
const DWELL_SEC = 7.2;
const MORPH_SEC = 3.2;
const STEP_SEC = DWELL_SEC + MORPH_SEC;
const MAX_STARS = 210;
const MOBILE_STARS = 110;

// Curated coprime prime stride close to MAX_DUST * PHI so attractors stay
// uniformly distributed under any setDrawRange(0, activeDust) prefix.
const PERM_STRIDE = 4451;

const COPRIME_KNOTS: readonly [number, number][] = [
  [2, 3], [3, 2], [3, 5], [5, 3], [3, 4], [4, 3], [4, 5], [2, 5], [5, 2], [3, 7],
];

const LISSAJOUS_FREQS: readonly [number, number, number][] = [
  [1, 2, 3], [2, 3, 1], [3, 2, 4], [2, 3, 5], [1, 3, 2],
];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const range = (rng: () => number, lo: number, hi: number) => lo + rng() * (hi - lo);

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

function knotCenter(t: number, p: number, q: number, R: number, a: number, yStretch: number): [number, number, number] {
  const rc = R + a * Math.cos(q * t);
  return [rc * Math.cos(p * t), a * Math.sin(q * t) * yStretch, rc * Math.sin(p * t)];
}

/**
 * Generates an endlessly varied, bounded 3D sculpture directly into `out`
 * across 7 curated mathematical families with zero heap allocations per point.
 *
 * Uses the EXACT same `s1 = fract(i * PHI + 0.37) <= 0.22` halo classification
 * as `aMeta.x` so the 22% diffused outer dust always maps to lower opacity and
 * softer turbulence on the GPU.
 *
 * Families:
 * 0: 3D Superformula / Spherical Harmonics (Gielis)
 * 1: Coprime Torus Knot (p, q) with true TNB cross-section frame
 * 2: Bounded Strange Attractor (Aizawa RK2 / Thomas RK2 / Clifford-3D)
 * 3: Minimal Surface (Gyroid Ribbon via damped Newton / bounded Enneper)
 * 4: Multi-Arm Logarithmic Spiral Galaxy with disc warp
 * 5: Double / Triple Lissajous Helix with harmonic rungs
 * 6: Gravitational Interference Field (2-3 damped wells + saddle)
 */
function generateProceduralFormation(
  out: Float32Array,
  seed: number,
  count: number,
  familyHint?: number,
): number {
  const rng = mulberry32(seed);
  const family =
    familyHint !== undefined
      ? ((familyHint % FAMILY_COUNT) + FAMILY_COUNT) % FAMILY_COUNT
      : Math.floor(rng() * FAMILY_COUNT);

  const uOff = rng();
  const vOff = rng();
  const wOff = rng();
  const targetR = range(rng, 4.0, 5.05);

  // Curated sculptural 3D orientation (avoids flat edge-on silhouettes)
  const yaw = range(rng, 0, TAU);
  const pitch = range(rng, -0.58, 0.58);
  const roll = range(rng, -0.42, 0.42);
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);

  // Family-specific precomputed parameters
  const m1 = 3 + Math.floor(rng() * 6);
  const m2 = 2 + Math.floor(rng() * 5);
  const n1a = range(rng, 0.65, 2.15);
  const n2a = range(rng, 0.55, 1.95);
  const n3a = range(rng, 0.55, 1.95);
  const n1b = range(rng, 0.65, 2.15);
  const n2b = range(rng, 0.55, 1.95);
  const n3b = range(rng, 0.55, 1.95);
  const sfPhase = range(rng, 0, TAU);

  const [knotP, knotQ] = COPRIME_KNOTS[Math.floor(rng() * COPRIME_KNOTS.length)];
  const knotR = range(rng, 2.5, 3.1);
  const knotA = range(rng, 0.95, 1.42);
  const knotY = range(rng, 1.0, 1.32);
  const knotPh = range(rng, 0, TAU);

  const attrSub = Math.floor(rng() * 3); // 0=Aizawa, 1=Thomas, 2=Clifford-3D
  const azA = 0.95 + range(rng, -0.025, 0.025);
  const azB = 0.70 + range(rng, -0.025, 0.025);
  const azC = 0.60 + range(rng, -0.025, 0.025);
  const azD = 3.50 + range(rng, -0.22, 0.22);
  const azE = 0.25 + range(rng, -0.025, 0.025);
  const azF = 0.10 + range(rng, -0.015, 0.015);
  const thB = range(rng, 0.188, 0.212);
  const clA = range(rng, 1.35, 1.88);
  const clB = range(rng, 1.35, 1.88);
  const clE = range(rng, 1.35, 1.88);
  const clC = range(rng, 0.75, 1.25);
  const clD = range(rng, 0.75, 1.25);
  const clF = range(rng, 0.75, 1.25);

  const minSub = Math.floor(rng() * 2); // 0=Gyroid, 1=Enneper
  const gyroK = range(rng, 1.08, 1.52);
  const gyroIso = range(rng, -0.16, 0.16);
  const gyroL = range(rng, 4.2, 5.6);

  const galArms = 2 + Math.floor(rng() * 4);
  const galTwist = range(rng, 1.9, 3.5);
  const galWarpAmp = range(rng, 0.20, 0.62);
  const galWarpFreq = range(rng, 0.45, 0.95);

  const helixStrands = rng() < 0.55 ? 2 : 3;
  const [fx, fy, fz] = LISSAJOUS_FREQS[Math.floor(rng() * LISSAJOUS_FREQS.length)];
  const hPx = range(rng, 0, TAU);
  const hPy = range(rng, 0, TAU);
  const hPz = range(rng, 0, TAU);
  const hRungs = 14 + Math.floor(rng() * 14);

  const wellCount = rng() < 0.5 ? 2 : 3;
  const saddleAmt = range(rng, -0.072, 0.072);
  const wellsX = [0, 0, 0];
  const wellsZ = [0, 0, 0];
  const wellsA = [0, 0, 0];
  const wellsF = [0, 0, 0];
  const wellsD = [0, 0, 0];
  const wellsP = [0, 0, 0];
  for (let k = 0; k < wellCount; k++) {
    const wa = (k / wellCount) * TAU + range(rng, -0.35, 0.35);
    const wr = range(rng, 1.15, 2.35);
    wellsX[k] = Math.cos(wa) * wr;
    wellsZ[k] = Math.sin(wa) * wr;
    wellsA[k] = k === 0 ? -range(rng, 1.1, 1.65) : range(rng, 0.85, 1.45) * (k % 2 ? 1 : -1);
    wellsF[k] = range(rng, 1.45, 2.75);
    wellsD[k] = range(rng, 0.24, 0.42);
    wellsP[k] = range(rng, 0, TAU);
  }

  let sx = 0, sySum = 0, sz = 0, s2 = 0;

  if (family === 2) {
    // Attractor state with burn-in and safety reset
    let ax = 0.1, ay = 0.0, az = 0.0;
    const permOff = Math.floor(rng() * count);
    const stride = gcd(PERM_STRIDE, count) === 1 ? PERM_STRIDE : 1;

    const stepAttr = () => {
      if (attrSub === 0) {
        // Aizawa RK2
        const dt = 0.011;
        const dx1 = (az - azB) * ax - azD * ay;
        const dy1 = azD * ax + (az - azB) * ay;
        const dz1 = azC + azA * az - (az * az * az) / 3 - (ax * ax + ay * ay) * (1 + azE * az) + azF * az * ax * ax * ax;
        const mx = ax + dx1 * dt * 0.5;
        const my = ay + dy1 * dt * 0.5;
        const mz = az + dz1 * dt * 0.5;
        const dx2 = (mz - azB) * mx - azD * my;
        const dy2 = azD * mx + (mz - azB) * my;
        const dz2 = azC + azA * mz - (mz * mz * mz) / 3 - (mx * mx + my * my) * (1 + azE * mz) + azF * mz * mx * mx * mx;
        ax += dx2 * dt;
        ay += dy2 * dt;
        az += dz2 * dt;
      } else if (attrSub === 1) {
        // Thomas cyclically symmetric RK2
        const dt = 0.15;
        const dx1 = Math.sin(ay) - thB * ax;
        const dy1 = Math.sin(az) - thB * ay;
        const dz1 = Math.sin(ax) - thB * az;
        const mx = ax + dx1 * dt * 0.5;
        const my = ay + dy1 * dt * 0.5;
        const mz = az + dz1 * dt * 0.5;
        ax += (Math.sin(my) - thB * mx) * dt;
        ay += (Math.sin(mz) - thB * my) * dt;
        az += (Math.sin(mx) - thB * mz) * dt;
      } else {
        // Clifford-3D bounded trig map (impossible to diverge)
        const nx = Math.sin(clA * ay) + clC * Math.cos(clA * ax);
        const ny = Math.sin(clB * az) + clD * Math.cos(clB * ay);
        const nz = Math.sin(clE * ax) + clF * Math.cos(clE * az);
        ax = nx;
        ay = ny;
        az = nz;
      }
      if (!Number.isFinite(ax) || !Number.isFinite(ay) || !Number.isFinite(az) || Math.abs(ax) > 40 || Math.abs(ay) > 40 || Math.abs(az) > 40) {
        ax = 0.12;
        ay = 0.08;
        az = 0.05;
      }
    };

    const burnIn = attrSub === 2 ? 80 : attrSub === 1 ? 260 : 400;
    for (let b = 0; b < burnIn; b++) stepAttr();

    for (let i = 0; i < count; i++) {
      stepAttr();
      if (attrSub !== 2 && (i & 1) === 0) stepAttr();
      const dstIdx = (i * stride + permOff) % count;
      const s1 = fract(dstIdx * PHI + 0.37);
      const isHalo = s1 <= 0.22;
      const w = fract(dstIdx * 0.5698402909980532 + wOff);
      const jitter = isHalo ? (w - 0.5) * 0.26 : 0;

      const rx0 = ax + jitter;
      const ry0 = ay + (fract(w * 3.17) - 0.5) * (isHalo ? 0.26 : 0);
      const rz0 = az + (fract(w * 7.31) - 0.5) * (isHalo ? 0.26 : 0);

      // Rotate Y -> X -> Z
      const x1 = rx0 * cy + rz0 * sy;
      const z1 = -rx0 * sy + rz0 * cy;
      const y2 = ry0 * cp - z1 * sp;
      const z2 = ry0 * sp + z1 * cp;
      const x3 = x1 * cr - y2 * sr;
      const y3 = x1 * sr + y2 * cr;

      const o = dstIdx * 3;
      out[o] = x3;
      out[o + 1] = y3;
      out[o + 2] = z2;
      sx += x3;
      sySum += y3;
      sz += z2;
      s2 += x3 * x3 + y3 * y3 + z2 * z2;
    }
  } else {
    for (let i = 0; i < count; i++) {
      const s1 = fract(i * PHI + 0.37);
      const isHalo = s1 <= 0.22;
      const u = fract(i * 0.7548776662466927 + uOff);
      const v = fract(i * PHI + vOff);
      const w = fract(i * 0.5698402909980532 + wOff);
      let x = 0, y = 0, z = 0;

      if (family === 0) {
        // 0. 3D Superformula / Spherical Harmonics (equal-area sampling)
        const theta = u * TAU;
        const phi = Math.asin(2 * v - 1);
        const t1 = Math.pow(Math.abs(Math.cos(m1 * theta * 0.25)), n2a) + Math.pow(Math.abs(Math.sin(m1 * theta * 0.25)), n3a);
        const r1 = t1 > 1e-4 ? Math.pow(t1, -1 / n1a) : 1.0;
        const t2 = Math.pow(Math.abs(Math.cos(m2 * phi * 0.25)), n2b) + Math.pow(Math.abs(Math.sin(m2 * phi * 0.25)), n3b);
        const r2 = t2 > 1e-4 ? Math.pow(t2, -1 / n1b) : 1.0;
        const harmonic = 1.0 + 0.085 * Math.sin(m1 * theta + sfPhase) * Math.cos(m2 * phi);
        const shellScale = isHalo ? 1.08 + w * 0.24 : 1.0 + (w - 0.5) * 0.06;
        const rr1 = clamp(r1, 0.25, 2.2);
        const rr2 = clamp(r2, 0.25, 2.2) * harmonic * shellScale;
        const cphi = Math.cos(phi);
        x = rr1 * Math.cos(theta) * rr2 * cphi;
        y = rr2 * Math.sin(phi);
        z = rr1 * Math.sin(theta) * rr2 * cphi;
      } else if (family === 1) {
        // 1. Coprime Torus Knot (p, q) with real TNB frame
        const t = u * TAU;
        const eps = 0.012;
        const [cx0, cy0, cz0] = knotCenter(t, knotP, knotQ, knotR, knotA, knotY);
        const [cxp, cyp, czp] = knotCenter(t + eps, knotP, knotQ, knotR, knotA, knotY);
        const [cxm, cym, czm] = knotCenter(t - eps, knotP, knotQ, knotR, knotA, knotY);
        let tx = cxp - cxm, ty = cyp - cym, tz = czp - czm;
        const tLen = Math.hypot(tx, ty, tz) || 1;
        tx /= tLen; ty /= tLen; tz /= tLen;
        // N = normalize(T × up)
        const upX = Math.abs(ty) > 0.92 ? 1 : 0;
        const upY = Math.abs(ty) > 0.92 ? 0 : 1;
        let nx = ty * 0 - tz * upY;
        let ny = tz * upX - tx * 0;
        let nz = tx * upY - ty * upX;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        nx /= nLen; ny /= nLen; nz /= nLen;
        // B = T × N
        const bx = ty * nz - tz * ny;
        const by = tz * nx - tx * nz;
        const bz = tx * ny - ty * nx;
        const tubeR = (isHalo ? 0.56 : 0.22) * (1 + 0.26 * Math.cos(knotQ * t + knotPh)) * (0.45 + 0.55 * Math.sqrt(w));
        const ang = v * TAU;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        x = cx0 + (nx * ca + bx * sa) * tubeR;
        y = cy0 + (ny * ca + by * sa) * tubeR;
        z = cz0 + (nz * ca + bz * sa) * tubeR;
      } else if (family === 3) {
        // 3. Minimal Surface: Gyroid Ribbon (3 damped Newton steps) or bounded Enneper
        if (minSub === 0) {
          const theta = u * TAU;
          const phi = Math.acos(2 * v - 1);
          const rad = gyroL * Math.cbrt(w);
          let px = rad * Math.sin(phi) * Math.cos(theta);
          let py = rad * Math.sin(phi) * Math.sin(theta);
          let pz = rad * Math.cos(phi);
          const steps = isHalo ? 1 : 3;
          for (let st = 0; st < steps; st++) {
            const sxk = Math.sin(gyroK * px), cxk = Math.cos(gyroK * px);
            const syk = Math.sin(gyroK * py), cyk = Math.cos(gyroK * py);
            const szk = Math.sin(gyroK * pz), czk = Math.cos(gyroK * pz);
            const f = sxk * cyk + syk * czk + szk * cxk - gyroIso;
            const gx = gyroK * (cxk * cyk - szk * sxk);
            const gy = gyroK * (-sxk * syk + cyk * czk);
            const gz = gyroK * (-syk * szk + czk * cxk);
            const g2 = gx * gx + gy * gy + gz * gz + 0.12;
            const step = clamp(f / g2, -0.6, 0.6);
            px -= step * gx;
            py -= step * gy;
            pz -= step * gz;
          }
          x = px;
          y = py;
          z = pz;
        } else {
          const r = Math.sqrt(u) * 1.38;
          const t = v * TAU;
          const eu = r * Math.cos(t);
          const ev = r * Math.sin(t);
          const wave = 0.14 * Math.sin(3 * t) * r;
          x = eu - (eu * eu * eu) / 3 + eu * ev * ev;
          y = ev - (ev * ev * ev) / 3 + ev * eu * eu;
          z = eu * eu - ev * ev + wave + (isHalo ? (w - 0.5) * 0.65 : (w - 0.5) * 0.12);
        }
      } else if (family === 4) {
        // 4. Multi-Arm Logarithmic Spiral Galaxy with disc warp
        const arm = i % galArms;
        const isBulge = !isHalo && w > 0.87;
        if (isBulge) {
          const br = Math.pow(u, 0.6) * 0.95;
          const bth = v * TAU;
          const bph = Math.acos(2 * fract(w * 5.3) - 1);
          x = br * Math.sin(bph) * Math.cos(bth);
          y = br * Math.cos(bph) * 0.68;
          z = br * Math.sin(bph) * Math.sin(bth);
        } else {
          const r = 0.22 + 4.8 * Math.pow(u, 0.78);
          const theta = (arm / galArms) * TAU + galTwist * Math.log(1 + r * 0.85) + (v - 0.5) * (isHalo ? 1.05 : 0.30);
          const warp = galWarpAmp * Math.sin(galArms * theta * 0.5 + r * galWarpFreq) * (r / 5.0) * (r / 5.0);
          const thickness = (0.14 + 0.48 * Math.exp(-r * 0.42)) * (isHalo ? 1.9 : 1.0);
          x = Math.cos(theta) * r;
          y = warp + (w - 0.5) * 2.0 * thickness;
          z = Math.sin(theta) * r;
        }
      } else if (family === 5) {
        // 5. Double / Triple Lissajous Helix with harmonic rungs
        const isBridge = !isHalo && w > 0.78 && w <= 0.90;
        const strand = i % helixStrands;
        const sOff = (strand / helixStrands) * TAU;
        if (isBridge) {
          const rungIdx = Math.floor(u * hRungs);
          const t = (rungIdx / hRungs) * TAU;
          const lerp = v;
          const sNext = ((strand + 1) / helixStrands) * TAU;
          const x0 = 3.2 * Math.sin(fx * t + hPx + sOff);
          const y0 = 3.2 * Math.sin(fy * t + hPy + sOff * 0.5);
          const z0 = 3.2 * Math.sin(fz * t + hPz + sOff);
          const x1 = 3.2 * Math.sin(fx * t + hPx + sNext);
          const y1 = 3.2 * Math.sin(fy * t + hPy + sNext * 0.5);
          const z1 = 3.2 * Math.sin(fz * t + hPz + sNext);
          x = x0 + (x1 - x0) * lerp;
          y = y0 + (y1 - y0) * lerp;
          z = z0 + (z1 - z0) * lerp;
        } else {
          const t = u * TAU;
          const spread = isHalo ? 0.46 : 0.14;
          const ph = v * TAU;
          x = 3.2 * Math.sin(fx * t + hPx + sOff) + Math.cos(ph) * spread * w;
          y = 3.2 * Math.sin(fy * t + hPy + sOff * 0.5) + Math.sin(ph) * spread * w;
          z = 3.2 * Math.sin(fz * t + hPz + sOff) + Math.cos(ph * 1.7) * spread * w;
        }
      } else {
        // 6. Gravitational Interference Field (2-3 damped wells + saddle)
        const r = 0.32 + 4.9 * Math.sqrt(u);
        const th = v * TAU;
        const px = Math.cos(th) * r;
        const pz = Math.sin(th) * r;
        let py = saddleAmt * (px * px - pz * pz);
        for (let k = 0; k < wellCount; k++) {
          const rk = Math.hypot(px - wellsX[k], pz - wellsZ[k]);
          py += wellsA[k] * Math.sin(rk * wellsF[k] + wellsP[k]) * Math.exp(-rk * wellsD[k]);
        }
        x = px;
        y = py + (isHalo ? (w - 0.5) * 1.45 : (w - 0.5) * 0.12);
        z = pz;
      }

      // Apply curated 3D rotation Y -> X -> Z
      const x1 = x * cy + z * sy;
      const z1 = -x * sy + z * cy;
      const y2 = y * cp - z1 * sp;
      const z2 = y * sp + z1 * cp;
      const x3 = x1 * cr - y2 * sr;
      const y3 = x1 * sr + y2 * cr;

      const o = i * 3;
      out[o] = x3;
      out[o + 1] = y3;
      out[o + 2] = z2;
      sx += x3;
      sySum += y3;
      sz += z2;
      s2 += x3 * x3 + y3 * y3 + z2 * z2;
    }
  }

  // Pass 2: center + exact RMS/rMax normalization + soft cap (zero allocations)
  const cx = sx / count;
  const cyMean = sySum / count;
  const cz = sz / count;
  const variance = Math.max(1e-6, s2 / count - (cx * cx + cyMean * cyMean + cz * cz));
  const rms = Math.sqrt(variance);
  let rMax = 0.001;
  for (let i = 0; i < count; i++) {
    const o = i * 3;
    const dx = out[o] - cx;
    const dy = out[o + 1] - cyMean;
    const dz = out[o + 2] - cz;
    const d = Math.hypot(dx, dy, dz);
    if (d > rMax) rMax = d;
  }
  const effR = Math.max(rms * 1.65, rMax * 0.72);
  const scale = targetR / effR;
  const cap = targetR * 1.08;
  for (let i = 0; i < count; i++) {
    const o = i * 3;
    let dx = (out[o] - cx) * scale;
    let dy = (out[o + 1] - cyMean) * scale;
    let dz = (out[o + 2] - cz) * scale;
    const d = Math.hypot(dx, dy, dz);
    if (d > cap) {
      const compressed = cap + (d - cap) / (1 + (d - cap) * 0.85);
      const k = compressed / d;
      dx *= k;
      dy *= k;
      dz *= k;
    }
    out[o] = dx;
    out[o + 1] = dy;
    out[o + 2] = dz;
  }

  return family;
}

/** Shared GPU morph evaluation so Dust and Silk Filaments never desync. */
const MORPH_COMMON_GLSL = `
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

  void evalMorphed(
    vec3 pA,
    vec3 pB,
    vec4 seed,
    vec2 meta,
    float uTime,
    float uMorph,
    vec3 uWaveDir,
    float uSpread,
    float isAnchor,
    out vec3 outPos,
    out float outEnv
  ) {
    vec3 dirA = normalize(pA + vec3(0.0, 1e-4, 0.0));
    float spatialWave = dot(dirA, uWaveDir) * 0.5 + 0.5;
    float span = 0.44;
    float delay = clamp(mix(seed.x, spatialWave, 0.62) * (1.0 - span), 0.0, 1.0 - span);
    float morphLocal = smoothstep(delay, delay + span, uMorph);

    vec3 pos = mix(pA, pB, morphLocal);

    float env = sin(morphLocal * PI);
    float envPow = env * env;
    float swirlAngle = env * (0.36 + seed.x * 0.28);
    float cs = cos(swirlAngle);
    float sn = sin(swirlAngle);
    pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;

    vec3 curlDir = trigCurl(pos * 0.52 + seed.w * 0.15, uTime);
    vec3 radial = normalize(pos + vec3(0.0, 1e-4, 0.0));
    float scatterAmp = (0.82 + (1.0 - meta.x) * 1.32) * meta.y * mix(1.0, 0.45, isAnchor);
    pos += (curlDir * 0.76 + radial * 0.46) * envPow * scatterAmp;

    float breath = sin(uTime * 0.42 + seed.w) * 0.036;
    pos += curlDir * (0.042 + 0.035 * (1.0 - meta.x)) * (0.65 + 0.35 * sin(uTime * 0.55 + seed.w));
    pos *= (1.0 + breath * (0.4 + 0.6 * (1.0 - meta.x))) * uSpread;

    outPos = pos;
    outEnv = env;
  }
`;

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
    // Subtle FBM crest rim highlight (zero extra octaves)
    float rim = exp(-pow((cloud - 0.56) / 0.085, 2.0)) * radialFalloff;
    // Bimodal cyan / champagne core depth glow
    vec2 offA = p - vec2(0.16, -0.09);
    vec2 offB = p + vec2(0.20, 0.12);
    float glowA = exp(-dot(offA, offA) * (5.2 + uLayer * 2.2));
    float glowB = exp(-dot(offB, offB) * (6.8 + uLayer * 2.6));
    float innerGlow = (glowA * 0.65 + glowB * 0.45) * (0.26 + uBurst * 0.12);

    float sideMask = mix(1.0, smoothstep(-0.85, 0.45, vUv.x * uTextBias), abs(uTextBias) * 0.55);

    vec3 cool = mix(uCyan * 0.55, uPaleCyan, smoothstep(0.45, 0.92, q.x));
    float brassAmt = clamp(smoothstep(0.58, 0.95, q.y) * 0.30 + glowB * 0.35, 0.0, 0.62);
    vec3 col = mix(cool, uBrass * 0.78, brassAmt);

    float layerGain = mix(0.10, 0.062, uLayer);
    float alpha = (filament * layerGain + rim * 0.032 + innerGlow * 0.072) * radialFalloff * sideMask * uFade;
    alpha += (ign(gl_FragCoord.xy) - 0.5) * 0.0035;
    alpha = clamp(alpha, 0.0, 0.19);
    if (alpha < 0.002) discard;

    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

const DUST_VERT = `
  precision highp float;

  attribute vec3 aPosB;
  attribute vec4 aSeed;
  attribute vec2 aMeta;

  uniform float uTime;
  uniform float uMorph;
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
  varying float vIsAnchor;
  varying float vRadialGain;

  ${MORPH_COMMON_GLSL}

  void main() {
    float isAnchor = smoothstep(1.56, 1.68, aSeed.y);
    vec3 pos;
    float env;
    evalMorphed(position, aPosB, aSeed, aMeta, uTime, uMorph, uWaveDir, uSpread, isAnchor, pos, env);

    // Anti-hotspot radial modulation so dense centers never wash out to white
    float radialGain = mix(0.68, 1.0, smoothstep(0.35, 1.95, length(pos)));

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);

    vec2 ptrView = uPointer * vec2(7.2, 4.6);
    vec2 toCursor = mv.xy - ptrView;
    float dist2 = dot(toCursor, toCursor);
    float influence = exp(-dist2 * 0.11) * uPointerStrength;
    vec2 pushDir = normalize(toCursor + vec2(1e-4, 0.0));
    vec2 swirlDir = vec2(-pushDir.y, pushDir.x);
    float ptrWeight = 0.42 + 0.58 * (1.0 - aMeta.x);
    mv.xy += (pushDir * 0.30 + swirlDir * 0.22) * influence * ptrWeight;
    mv.z -= influence * 0.16 * ptrWeight;

    float dist = max(1.5, -mv.z);
    float coc = clamp(abs(dist - uFocusDist) / max(0.01, uFocusRange), 0.0, 1.0);
    float nearFade = smoothstep(2.8, 7.2, dist);
    float farFade = smoothstep(32.0, 18.0, dist);
    float shimmer = 0.80 + 0.20 * sin(uTime * (0.85 + aSeed.x * 1.15) + aSeed.w * 2.1);

    float viewScale = (uViewportH / 900.0) * uPixelRatio;
    float basePx = (1.55 + aSeed.y * 2.25 + aMeta.x * 0.60 + isAnchor * 1.35) * (17.1 / dist);
    float morphSize = 1.0 + env * 0.22;
    float bokehSize = 1.0 + coc * 1.55;
    gl_PointSize = clamp(basePx * viewScale * morphSize * bokehSize, 1.2 * uPixelRatio, 26.0 * uPixelRatio);

    float bokehEnergy = 1.0 / (1.0 + coc * coc * 2.1);

    vCoc = coc;
    vMorphEnv = env;
    vColorBias = aSeed.z;
    vStructure = aMeta.x;
    vShimmer = shimmer;
    vIsAnchor = isAnchor;
    vRadialGain = radialGain;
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
  varying float vIsAnchor;
  varying float vRadialGain;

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
    // Delicate telescope diffraction spike on ~5% anchor nodes when in focus
    float spike = (exp(-abs(uv.y) * 34.0) * exp(-abs(uv.x) * 6.0)
                 + exp(-abs(uv.x) * 34.0) * exp(-abs(uv.y) * 6.0)) * 0.30;
    float shape = mix(focusedShape, bokehShape, smoothstep(0.15, 0.95, vCoc)) * edgeMask
                + spike * vIsAnchor * (1.0 - vCoc) * edgeMask;

    vec3 coolMix = mix(uCyan, uPaleCyan, smoothstep(0.10, 0.65, vColorBias));
    float brassMask = smoothstep(0.68, 0.96, vColorBias);
    vec3 baseCol = mix(coolMix, uBrass, brassMask * (0.65 + 0.35 * vStructure));

    float heat = clamp(vMorphEnv * 0.50 + uBurst * 0.16, 0.0, 0.72);
    vec3 col = mix(baseCol, uStarWhite, heat * 0.40 + core * (1.0 - vCoc) * 0.30);

    float baseGain = mix(0.085, 0.205, vStructure);
    float morphBoost = 1.0 + vMorphEnv * 0.24 + uBurst * 0.10;
    float rawAlpha = shape * vAlpha * baseGain * morphBoost * vRadialGain * uDensityComp * uFade;
    float alpha = rawAlpha / (1.0 + rawAlpha * 1.45);
    if (alpha < 0.002) discard;

    gl_FragColor = vec4(col * (0.88 + 0.16 * vShimmer), alpha);
    #include <colorspace_fragment>
  }
`;

const SILK_VERT = `
  precision highp float;

  attribute vec3 aPosB;
  attribute vec3 aOtherA;
  attribute vec3 aOtherB;
  attribute vec4 aSeed;
  attribute vec2 aMeta;
  attribute vec4 aOtherSeed;
  attribute vec2 aOtherMeta;
  attribute float aEnd;

  uniform float uTime;
  uniform float uMorph;
  uniform vec3 uWaveDir;
  uniform float uSpread;
  uniform float uTextBias;

  varying float vSegLen;
  varying float vEnd;
  varying float vMorphEnv;
  varying float vColorBias;
  varying float vSideMask;
  varying float vDepthFade;

  ${MORPH_COMMON_GLSL}

  void main() {
    vec3 pSelf;
    float envSelf;
    evalMorphed(position, aPosB, aSeed, aMeta, uTime, uMorph, uWaveDir, uSpread, 0.0, pSelf, envSelf);

    vec3 pOther;
    float envOther;
    evalMorphed(aOtherA, aOtherB, aOtherSeed, aOtherMeta, uTime, uMorph, uWaveDir, uSpread, 0.0, pOther, envOther);

    vec4 mv = modelViewMatrix * vec4(pSelf, 1.0);
    vec4 clipPos = projectionMatrix * mv;
    float dist = max(1.5, -mv.z);

    vSegLen = length(pSelf - pOther);
    vEnd = aEnd;
    vMorphEnv = max(envSelf, envOther);
    vColorBias = aSeed.z;
    vDepthFade = smoothstep(32.0, 16.0, dist);
    float ndcX = clipPos.x / max(0.01, clipPos.w);
    vSideMask = mix(1.0, smoothstep(-0.75, 0.50, ndcX * uTextBias), abs(uTextBias) * 0.45);

    gl_Position = clipPos;
  }
`;

const SILK_FRAG = `
  precision mediump float;

  uniform float uFade;
  uniform float uDensityComp;
  uniform vec3 uCyan;
  uniform vec3 uBrass;

  varying float vSegLen;
  varying float vEnd;
  varying float vMorphEnv;
  varying float vColorBias;
  varying float vSideMask;
  varying float vDepthFade;

  void main() {
    // Only gossamer local filaments survive — stretched cross-void lines vanish
    float lenMask = smoothstep(0.08, 0.30, vSegLen) * (1.0 - smoothstep(0.75, 2.25, vSegLen));
    // Fade softly during peak morph turbulence, crystallize in dwell
    float morphQuiet = 1.0 - smoothstep(0.14, 0.72, vMorphEnv) * 0.78;
    // Delicate telescope thread profile (dim center, crisp node ends)
    float wireProfile = mix(0.28, 1.0, pow(abs(vEnd * 2.0 - 1.0), 1.55));

    vec3 col = mix(uCyan, uBrass, smoothstep(0.66, 0.96, vColorBias) * 0.80);
    float rawAlpha = lenMask * morphQuiet * wireProfile * vSideMask * vDepthFade * 0.068 * uDensityComp * uFade;
    float alpha = clamp(rawAlpha / (1.0 + rawAlpha * 1.8), 0.0, 0.072);
    if (alpha < 0.002) discard;

    gl_FragColor = vec4(col, alpha);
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

  // Bag-shuffle scheduler across all 7 procedural families (never repeats back-to-back)
  const sessionSeed = 20261221;
  const bagRng = mulberry32(sessionSeed ^ 0x9e3779b9);
  const familyBag = [0, 1, 2, 3, 4, 5, 6];
  let bagCursor = FAMILY_COUNT;
  let lastFamily = -1;

  const nextFamily = () => {
    if (bagCursor >= FAMILY_COUNT) {
      for (let i = FAMILY_COUNT - 1; i > 0; i--) {
        const j = Math.floor(bagRng() * (i + 1));
        const tmp = familyBag[i];
        familyBag[i] = familyBag[j];
        familyBag[j] = tmp;
      }
      if (familyBag[0] === lastFamily) {
        const swap = familyBag[0];
        familyBag[0] = familyBag[1];
        familyBag[1] = swap;
      }
      bagCursor = 0;
    }
    lastFamily = familyBag[bagCursor++];
    return lastFamily;
  };

  // Seed & meta arrays shared between Dust and Silk Filaments
  const seedArray = new Float32Array(MAX_DUST * 4);
  const metaArray = new Float32Array(MAX_DUST * 2);
  for (let i = 0; i < MAX_DUST; i++) {
    const s0 = fract(i * 0.7548776662466927 + 0.11);
    const s1 = fract(i * PHI + 0.37);
    const s2 = fract(i * 0.5698402909980532 + 0.63);
    const s3 = fract(i * 0.276393202250021 + 0.29);

    seedArray[i * 4] = s0;
    seedArray[i * 4 + 1] = 0.45 + Math.pow(s1, 1.4) * 1.25;
    seedArray[i * 4 + 2] = s2;
    seedArray[i * 4 + 3] = s3 * TAU;

    // Unified halo classification: matches generateProceduralFormation (s1 <= 0.22)
    const structure = s1 > 0.22 ? 0.55 + 0.45 * fract(i * 0.314159265) : s1 * 2.2;
    metaArray[i * 2] = clamp(structure, 0, 1);
    metaArray[i * 2 + 1] = 0.45 + s3 * 0.95;
  }

  // Two live ping-pong GPU buffers (zero shapes[] retention)
  const bufA = new Float32Array(MAX_DUST * 3);
  const bufB = new Float32Array(MAX_DUST * 3);
  generateProceduralFormation(bufA, sessionSeed + 1, MAX_DUST, nextFamily());
  generateProceduralFormation(bufB, sessionSeed + 101, MAX_DUST, nextFamily());

  let posAttrA = new BufferAttribute(bufA, 3);
  let posAttrB = new BufferAttribute(bufB, 3);

  // Curated silk pair indices (structural particles sharing sub-family mod 6)
  const silkPairs = new Uint16Array(MAX_SILK_SEGS * 2);
  let pairCount = 0;
  for (let i = 0; i < MAX_DUST && pairCount < MAX_SILK_SEGS; i++) {
    const s1 = fract(i * PHI + 0.37);
    if (s1 <= 0.22) continue;
    const j = (i + 6 * (1 + (i % 7))) % MAX_DUST;
    const sj = fract(j * PHI + 0.37);
    if (sj <= 0.22 || i === j) continue;
    silkPairs[pairCount * 2] = i;
    silkPairs[pairCount * 2 + 1] = j;
    pairCount++;
  }
  const activePairCount = pairCount;
  const silkVertCount = activePairCount * 2;
  const silkA = new Float32Array(silkVertCount * 3);
  const silkB = new Float32Array(silkVertCount * 3);
  const silkOtherA = new Float32Array(silkVertCount * 3);
  const silkOtherB = new Float32Array(silkVertCount * 3);
  const silkSeed = new Float32Array(silkVertCount * 4);
  const silkMeta = new Float32Array(silkVertCount * 2);
  const silkOtherSeed = new Float32Array(silkVertCount * 4);
  const silkOtherMeta = new Float32Array(silkVertCount * 2);
  const silkEnd = new Float32Array(silkVertCount);

  for (let k = 0; k < activePairCount; k++) {
    const ia = silkPairs[k * 2];
    const ib = silkPairs[k * 2 + 1];
    const v0 = k * 2;
    const v1 = v0 + 1;
    // Seed / meta / end are static across all transitions
    for (let c = 0; c < 4; c++) {
      silkSeed[v0 * 4 + c] = seedArray[ia * 4 + c];
      silkOtherSeed[v0 * 4 + c] = seedArray[ib * 4 + c];
      silkSeed[v1 * 4 + c] = seedArray[ib * 4 + c];
      silkOtherSeed[v1 * 4 + c] = seedArray[ia * 4 + c];
    }
    for (let c = 0; c < 2; c++) {
      silkMeta[v0 * 2 + c] = metaArray[ia * 2 + c];
      silkOtherMeta[v0 * 2 + c] = metaArray[ib * 2 + c];
      silkMeta[v1 * 2 + c] = metaArray[ib * 2 + c];
      silkOtherMeta[v1 * 2 + c] = metaArray[ia * 2 + c];
    }
    silkEnd[v0] = 0.0;
    silkEnd[v1] = 1.0;
  }

  const syncSilkBuffer = (
    src: Float32Array,
    dstSelf: Float32Array,
    dstOther: Float32Array,
  ) => {
    for (let k = 0; k < activePairCount; k++) {
      const ia = silkPairs[k * 2] * 3;
      const ib = silkPairs[k * 2 + 1] * 3;
      const o0 = k * 6;
      const o1 = o0 + 3;
      dstSelf[o0] = src[ia];
      dstSelf[o0 + 1] = src[ia + 1];
      dstSelf[o0 + 2] = src[ia + 2];
      dstOther[o0] = src[ib];
      dstOther[o0 + 1] = src[ib + 1];
      dstOther[o0 + 2] = src[ib + 2];

      dstSelf[o1] = src[ib];
      dstSelf[o1 + 1] = src[ib + 1];
      dstSelf[o1 + 2] = src[ib + 2];
      dstOther[o1] = src[ia];
      dstOther[o1 + 1] = src[ia + 1];
      dstOther[o1 + 2] = src[ia + 2];
    }
  };

  syncSilkBuffer(bufA, silkA, silkOtherA);
  syncSilkBuffer(bufB, silkB, silkOtherB);

  let silkAttrA = new BufferAttribute(silkA, 3);
  let silkAttrB = new BufferAttribute(silkB, 3);
  let silkOtherAttrA = new BufferAttribute(silkOtherA, 3);
  let silkOtherAttrB = new BufferAttribute(silkOtherB, 3);

  // Shared palette colors
  const nebulaColorCyan = new Color('#87dbff');
  const nebulaColorPale = new Color('#b6ebff');
  const nebulaColorBrass = new Color('#e8c48b');

  // ---------------------------------------------------------------------------
  // Layer 1 & 2 — Volumetric Deep Nebula & Inner Breathing Halo (2 draw calls)
  // ---------------------------------------------------------------------------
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
  // Layer 4 — Whisper-Thin Morphing Silk Filaments (1 draw call, GPU-synced)
  // ---------------------------------------------------------------------------
  const waveDir = new Vector3(0.85, 0.42, 0.31).normalize();
  const pointerVec = new Vector2(0, 0);

  const silkGeo = new BufferGeometry();
  silkGeo.setAttribute('position', silkAttrA);
  silkGeo.setAttribute('aPosB', silkAttrB);
  silkGeo.setAttribute('aOtherA', silkOtherAttrA);
  silkGeo.setAttribute('aOtherB', silkOtherAttrB);
  silkGeo.setAttribute('aSeed', new BufferAttribute(silkSeed, 4));
  silkGeo.setAttribute('aMeta', new BufferAttribute(silkMeta, 2));
  silkGeo.setAttribute('aOtherSeed', new BufferAttribute(silkOtherSeed, 4));
  silkGeo.setAttribute('aOtherMeta', new BufferAttribute(silkOtherMeta, 2));
  silkGeo.setAttribute('aEnd', new BufferAttribute(silkEnd, 1));
  silkGeo.boundingSphere = new Sphere(new Vector3(0, 0, 0), 12.0);

  const silkMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uMorph: { value: 0 },
      uWaveDir: { value: waveDir },
      uSpread: { value: 1.0 },
      uTextBias: { value: 1.0 },
      uFade: { value: 1.0 },
      uDensityComp: { value: 1.0 },
      uCyan: { value: nebulaColorCyan },
      uBrass: { value: nebulaColorBrass },
    },
    vertexShader: SILK_VERT,
    fragmentShader: SILK_FRAG,
  });

  const silkLines = new LineSegments(silkGeo, silkMat);
  silkLines.frustumCulled = false;
  silkLines.renderOrder = 3;
  root.add(silkLines);
  disposables.push(silkGeo, silkMat);

  // ---------------------------------------------------------------------------
  // Layer 5 — Procedural Morphing 3D Dust Sculpture (1 draw call, ping-pong)
  // ---------------------------------------------------------------------------
  const dustGeo = new BufferGeometry();
  dustGeo.setAttribute('position', posAttrA);
  dustGeo.setAttribute('aPosB', posAttrB);
  dustGeo.setAttribute('aSeed', new BufferAttribute(seedArray, 4));
  dustGeo.setAttribute('aMeta', new BufferAttribute(metaArray, 2));
  dustGeo.boundingSphere = new Sphere(new Vector3(0, 0, 0), 12.0);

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
  dustCloud.renderOrder = 4;
  root.add(dustCloud);
  disposables.push(dustGeo, dustMat);

  // Stateful choreography
  let bgX = 2.4;
  let bgY = 0.0;
  let bgScale = 1.05;
  let bgFade = 1.0;
  let lastAspect = -1;
  let lastStepIdx = 0;

  function update({
    tSec,
    dtSec = 1 / 60,
    w,
    h,
    dpr: inputDpr,
    quality = 1,
    heroQuiet = 0,
    headerMatter = false,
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

    // The home headline has its own orbitable Matter composition. Do not
    // place the older screen-space halos and abstract point formations behind it.
    dustCloud.visible=!headerMatter;
    silkLines.visible=!headerMatter;
    deepNebula.visible=!headerMatter;
    innerHalo.visible=!headerMatter;
    // Monotonic procedural evolution: true ping-pong buffer swap (1 GPU upload per cycle)
    const stepIdx = Math.floor(tSec / STEP_SEC);
    if (!headerMatter && stepIdx !== lastStepIdx) {
      const nextSeed = sessionSeed + (stepIdx + 1) * 97 + 13;
      if (stepIdx === lastStepIdx + 1) {
        // Swap outgoing/incoming references (zero CPU copies for outgoing form)
        const tmpPos = posAttrA;
        posAttrA = posAttrB;
        posAttrB = tmpPos;
        dustGeo.setAttribute('position', posAttrA);
        dustGeo.setAttribute('aPosB', posAttrB);

        const tmpSA = silkAttrA;
        silkAttrA = silkAttrB;
        silkAttrB = tmpSA;
        const tmpSOA = silkOtherAttrA;
        silkOtherAttrA = silkOtherAttrB;
        silkOtherAttrB = tmpSOA;
        silkGeo.setAttribute('position', silkAttrA);
        silkGeo.setAttribute('aPosB', silkAttrB);
        silkGeo.setAttribute('aOtherA', silkOtherAttrA);
        silkGeo.setAttribute('aOtherB', silkOtherAttrB);

        generateProceduralFormation(posAttrB.array as Float32Array, nextSeed, MAX_DUST, nextFamily());
        posAttrB.needsUpdate = true;
        syncSilkBuffer(posAttrB.array as Float32Array, silkAttrB.array as Float32Array, silkOtherAttrB.array as Float32Array);
        silkAttrB.needsUpdate = true;
        silkOtherAttrB.needsUpdate = true;
      } else {
        // Tab resumed after long jump: cleanly synthesize both endpoints
        generateProceduralFormation(posAttrA.array as Float32Array, nextSeed - 97, MAX_DUST, nextFamily());
        generateProceduralFormation(posAttrB.array as Float32Array, nextSeed, MAX_DUST, nextFamily());
        posAttrA.needsUpdate = true;
        posAttrB.needsUpdate = true;
        syncSilkBuffer(posAttrA.array as Float32Array, silkAttrA.array as Float32Array, silkOtherAttrA.array as Float32Array);
        syncSilkBuffer(posAttrB.array as Float32Array, silkAttrB.array as Float32Array, silkOtherAttrB.array as Float32Array);
        silkAttrA.needsUpdate = true;
        silkAttrB.needsUpdate = true;
        silkOtherAttrA.needsUpdate = true;
        silkOtherAttrB.needsUpdate = true;
      }
      lastStepIdx = stepIdx;
      waveDir
        .set(
          Math.cos(nextSeed * 0.17),
          Math.sin(nextSeed * 0.23) * 0.78,
          Math.sin(nextSeed * 0.11 + 0.9),
        )
        .normalize();
    }

    const localT = tSec % STEP_SEC;
    const rawMorph = localT < DWELL_SEC ? 0 : clamp((localT - DWELL_SEC) / MORPH_SEC, 0, 1);
    const uMorph = easeInOutQuint(rawMorph);
    const uBurst = Math.sin(uMorph * Math.PI);

    // Adaptive particle & silk budgets
    const qScale = clamp(quality, 0.56, 1.0);
    const activeDust = Math.max(1200, Math.round((isMobile ? MOBILE_DUST : MAX_DUST) * qScale));
    dustGeo.setDrawRange(0, activeDust);

    const activeSilkSegs = Math.min(activePairCount, Math.round((isMobile ? MOBILE_SILK_SEGS : activePairCount) * qScale));
    silkGeo.setDrawRange(0, activeSilkSegs * 2);

    const activeStars = Math.round((isMobile ? MOBILE_STARS : MAX_STARS) * qScale);
    starGeo.setDrawRange(0, activeStars);

    const dpr =
      inputDpr ??
      Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, isMobile ? 1.15 : 1.65);

    const textBias = isMobile ? 0.0 : isProjects || isBlog ? -1.0 : 1.0;

    pointerVec.set(filteredX, filteredY);
    dustMat.uniforms.uTime.value = wrappedTime;
    dustMat.uniforms.uMorph.value = uMorph;
    dustMat.uniforms.uBurst.value = uBurst;
    dustMat.uniforms.uPointerStrength.value = isMobile ? 0.0 : mix(1.0, 0.35, scrollT);
    dustMat.uniforms.uPixelRatio.value = dpr;
    dustMat.uniforms.uViewportH.value = Math.max(1, h);
    dustMat.uniforms.uFade.value = bgFade * (1 - .84 * heroQuiet);
    dustMat.uniforms.uDensityComp.value = isMobile ? 1.45 : mix(1.0, 1.24, 1.0 - qScale);
    dustMat.uniforms.uFocusDist.value = camera.position.z - rootZ;
    dustMat.uniforms.uSpread.value = 1.0 + scrollT * 0.16;

    silkMat.uniforms.uTime.value = wrappedTime;
    silkMat.uniforms.uMorph.value = uMorph;
    silkMat.uniforms.uSpread.value = 1.0 + scrollT * 0.16;
    silkMat.uniforms.uTextBias.value = textBias;
    silkMat.uniforms.uFade.value = bgFade * (1 - .84 * heroQuiet);
    silkMat.uniforms.uDensityComp.value = isMobile ? 0.85 : 1.0;

    deepNebulaMat.uniforms.uTime.value = wrappedTime;
    deepNebulaMat.uniforms.uFade.value = bgFade;
    deepNebulaMat.uniforms.uBurst.value = uBurst;
    deepNebulaMat.uniforms.uTextBias.value = textBias;

    innerHaloMat.uniforms.uTime.value = wrappedTime;
    innerHaloMat.uniforms.uFade.value = bgFade;
    innerHaloMat.uniforms.uBurst.value = uBurst;
    innerHaloMat.uniforms.uTextBias.value = textBias;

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
  }

  return { scene, camera, root, update, dispose };
}
