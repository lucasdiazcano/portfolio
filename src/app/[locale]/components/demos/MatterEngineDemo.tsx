'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import styles from './EngineDemos.module.css';

type PhaseMode = 'cloud' | 'liquid' | 'crystal' | 'cycle';

const TAU = Math.PI * 2;
const DEG = TAU / 360;

// Echoes the real regime & atmospheric anchor concepts in matterGenome.ts & chromophore.ts
const GAS_NAMES = ['cumulus', 'stuart-cat-eye', 'lenticular', 'widnall-ring', '4f-orbital'] as const;
const LIQUID_NAMES = ['organic-drop', 'capillary-neck', 'beltrami', 'minimal-surface', 'harmonic-knot'] as const;
const CRYSTAL_NAMES = ['trigonal-quartz', 'octahedral-spinel', 'rhombic-garnet', 'hopper-bismuth', 'monoclinic-twin'] as const;

const ATMOSPHERIC_ANCHORS = [
  { body: [0.625, 0.092, 52], stream: [0.735, 0.084, 95] }, // pearl / champagne
  { body: [0.61, 0.132, 145], stream: [0.723, 0.143, 65] }, // emerald / bronze
  { body: [0.61, 0.135, 194], stream: [0.735, 0.145, 170] }, // petroleum / turquoise
  { body: [0.645, 0.14, 247], stream: [0.748, 0.07, 307] }, // Rayleigh blue / silver-violet
  { body: [0.62, 0.136, 274], stream: [0.755, 0.155, 65] }, // Mie indigo / amber
  { body: [0.625, 0.128, 315], stream: [0.728, 0.16, 25] }, // volcanic mauve / coral
] as const;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

function lerpAngle(a: number, b: number, t: number): number {
  const delta = (((b - a + Math.PI) % TAU) + TAU) % TAU - Math.PI;
  return a + delta * t;
}

function oklabToSrgb(L: number, C: number, H: number): [number, number, number] {
  const a = C * Math.cos(H);
  const b = C * Math.sin(H);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  const lin = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const encode = (c: number) => {
    const x = clamp(c, 0, 1);
    return x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
  };
  return [
    Math.round(encode(lin[0]) * 255),
    Math.round(encode(lin[1]) * 255),
    Math.round(encode(lin[2]) * 255),
  ];
}

function rgba(rgb: readonly [number, number, number], alpha: number): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${clamp(alpha, 0, 1).toFixed(4)})`;
}

type SpecimenGenome = {
  seed: number;
  hex: string;
  species: string;
  bodyRgb: [number, number, number];
  streamRgb: [number, number, number];
  rimRgb: [number, number, number];
  facets: number;
  lobes: number;
  puffs: { ang: number; rad: number; scale: number; phase: number; depth: number }[];
  grains: { ang: number; dist: number; size: number; speed: number; warm: boolean }[];
};

function deriveGenome(seed: number): SpecimenGenome {
  const rng = mulberry32(seed);
  const pos = rng() * ATMOSPHERIC_ANCHORS.length;
  const idx = Math.floor(pos);
  const u = smoothstep(pos - idx);
  const a = ATMOSPHERIC_ANCHORS[idx];
  const b = ATMOSPHERIC_ANCHORS[(idx + 1) % ATMOSPHERIC_ANCHORS.length];

  const bodyHue = lerpAngle(a.body[2] * DEG, b.body[2] * DEG, u);
  const streamHue = lerpAngle(a.stream[2] * DEG, b.stream[2] * DEG, u);
  const rimHue = lerpAngle(streamHue, bodyHue, 0.2);

  const bodyRgb = oklabToSrgb(lerp(a.body[0], b.body[0], u), lerp(a.body[1], b.body[1], u), bodyHue);
  const streamRgb = oklabToSrgb(lerp(a.stream[0], b.stream[0], u), lerp(a.stream[1], b.stream[1], u), streamHue);
  const rimRgb = oklabToSrgb(0.9, 0.055, rimHue);

  const g = Math.floor(rng() * GAS_NAMES.length);
  const li = Math.floor(rng() * LIQUID_NAMES.length);
  const cr = Math.floor(rng() * CRYSTAL_NAMES.length);

  const puffs = Array.from({ length: 14 }, (_, i) => ({
    ang: (i / 14) * TAU + (rng() - 0.5) * 0.42,
    rad: i < 4 ? 0.14 + rng() * 0.14 : 0.3 + rng() * 0.32,
    scale: i < 4 ? 0.5 + rng() * 0.16 : 0.28 + rng() * 0.22,
    phase: rng() * TAU,
    depth: i / 14,
  }));

  const grains = Array.from({ length: 34 }, () => ({
    ang: rng() * TAU,
    dist: 0.72 + rng() * 0.56,
    size: 0.75 + rng() * 1.65,
    speed: 0.08 + rng() * 0.18,
    warm: rng() > 0.45,
  }));

  return {
    seed: seed >>> 0,
    hex: '0x' + (seed >>> 0).toString(16).toUpperCase().padStart(8, '0'),
    species: `${GAS_NAMES[g]} · ${LIQUID_NAMES[li]} · ${CRYSTAL_NAMES[cr]}`,
    bodyRgb,
    streamRgb,
    rimRgb,
    facets: 5 + Math.floor(rng() * 4),
    lobes: 3 + Math.floor(rng() * 3),
    puffs,
    grains,
  };
}

function drawCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  t: number,
  g: SpecimenGenome,
  lx: number,
  ly: number,
  turb: number,
  disp: number,
  density: number,
  alpha: number,
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  // Atmospheric back halo
  const halo = ctx.createRadialGradient(
    cx + lx * r * 0.28,
    cy + ly * r * 0.28,
    r * 0.15,
    cx,
    cy,
    r * 1.55,
  );
  halo.addColorStop(0, rgba(g.streamRgb, 0.22 * density));
  halo.addColorStop(0.55, rgba(g.bodyRgb, 0.08 * density));
  halo.addColorStop(1, 'rgba(4, 8, 15, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.55, 0, TAU);
  ctx.fill();

  // Layered volumetric billows
  for (const puff of g.puffs) {
    const drift = Math.sin(t * (0.28 + turb * 0.55) + puff.phase) * r * (0.04 + turb * 0.11);
    const orbit = puff.ang + Math.sin(t * 0.16 + puff.phase) * 0.14 * (0.4 + turb);
    const px = cx + Math.cos(orbit) * puff.rad * r + drift;
    const py = cy + Math.sin(orbit) * puff.rad * r * 0.78 - Math.cos(t * 0.22 + puff.phase) * r * 0.035;
    const pr = puff.scale * r * (0.85 + density * 0.26);

    const litX = px + lx * pr * 0.34;
    const litY = py + ly * pr * 0.34;
    const grad = ctx.createRadialGradient(litX, litY, pr * 0.04, px, py, pr);
    const tint = puff.depth > 0.55 ? g.streamRgb : g.bodyRgb;

    grad.addColorStop(0, rgba(g.rimRgb, (0.28 + puff.depth * 0.16) * density));
    grad.addColorStop(0.42, rgba(tint, (0.22 + disp * 0.1) * density));
    grad.addColorStop(0.78, rgba(g.bodyRgb, 0.09 * density));
    grad.addColorStop(1, 'rgba(4, 8, 15, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, TAU);
    ctx.fill();
  }

  // Subtle sublimation grains
  for (const gr of g.grains) {
    const a = gr.ang + t * gr.speed * (0.45 + turb * 0.9);
    const dist = r * (gr.dist + Math.sin(t * 0.4 + gr.ang * 3) * 0.06 * turb);
    const gx = cx + Math.cos(a) * dist;
    const gy = cy + Math.sin(a) * dist * 0.82;
    ctx.fillStyle = rgba(gr.warm ? g.rimRgb : g.streamRgb, 0.42 * density);
    ctx.fillRect(gx, gy, gr.size, gr.size);
  }

  ctx.restore();
}

function drawLiquid(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  t: number,
  g: SpecimenGenome,
  lx: number,
  ly: number,
  turb: number,
  disp: number,
  density: number,
  alpha: number,
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  // Caustic glow cast below droplet
  const caustic = ctx.createRadialGradient(
    cx - lx * r * 0.3,
    cy + r * 0.95,
    r * 0.06,
    cx - lx * r * 0.3,
    cy + r * 0.95,
    r * 0.95,
  );
  caustic.addColorStop(0, rgba(g.streamRgb, 0.24 * density));
  caustic.addColorStop(0.5, rgba(g.rimRgb, 0.09 * density));
  caustic.addColorStop(1, 'rgba(4, 8, 15, 0)');
  ctx.fillStyle = caustic;
  ctx.beginPath();
  ctx.ellipse(cx - lx * r * 0.3, cy + r * 0.95, r * 0.95, r * 0.24, 0, 0, TAU);
  ctx.fill();

  const buildDropPath = (scale = 1, phaseOffset = 0) => {
    ctx.beginPath();
    const steps = 96;
    for (let i = 0; i <= steps; i++) {
      const ang = (i / steps) * TAU;
      const wave =
        Math.sin(ang * g.lobes + t * (0.85 + turb * 1.1) + phaseOffset) * (0.045 + turb * 0.065) +
        Math.cos(ang * (g.lobes + 2) - t * 0.65) * (0.025 + turb * 0.04);
      const rad = r * scale * (0.86 + wave);
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad * 0.92;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  // Chromatic dispersion fringe layers
  if (disp > 0.08) {
    const spread = disp * 4.5;
    ctx.save();
    ctx.translate(-lx * spread, -ly * spread * 0.6);
    buildDropPath(1.01, 0.08);
    ctx.strokeStyle = rgba([135, 219, 255], 0.28 * disp);
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(lx * spread, ly * spread * 0.6);
    buildDropPath(1.01, -0.08);
    ctx.strokeStyle = rgba([232, 196, 139], 0.28 * disp);
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  // Beer-Lambert refractive body fill
  buildDropPath(1, 0);
  const bodyGrad = ctx.createRadialGradient(
    cx + lx * r * 0.32,
    cy + ly * r * 0.32,
    r * 0.05,
    cx - lx * r * 0.14,
    cy - ly * r * 0.14,
    r * 1.1,
  );
  bodyGrad.addColorStop(0, rgba(g.rimRgb, 0.72));
  bodyGrad.addColorStop(0.28, rgba(g.streamRgb, clamp(0.45 + density * 0.22, 0, 0.9)));
  bodyGrad.addColorStop(0.68, rgba(g.bodyRgb, clamp(0.48 + density * 0.32, 0, 0.95)));
  bodyGrad.addColorStop(1, 'rgba(6, 12, 22, 0.92)');
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Fresnel rim sheen
  ctx.strokeStyle = rgba(g.rimRgb, 0.56);
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Internal clipped thin-film highlight bands
  ctx.save();
  buildDropPath(0.97, 0);
  ctx.clip();

  const innerSheen = ctx.createLinearGradient(
    cx - r,
    cy - r * 0.6,
    cx + r,
    cy + r * 0.8,
  );
  innerSheen.addColorStop(0, rgba([135, 219, 255], 0.22 * disp));
  innerSheen.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
  innerSheen.addColorStop(0.75, rgba(g.streamRgb, 0.22 * density));
  innerSheen.addColorStop(1, rgba([232, 196, 139], 0.26 * disp));
  ctx.fillStyle = innerSheen;
  ctx.fillRect(cx - r * 1.2, cy - r * 1.2, r * 2.4, r * 2.4);

  // Specular caustic crescent
  const specX = cx + lx * r * 0.36;
  const specY = cy + ly * r * 0.34;
  const specGrad = ctx.createRadialGradient(specX, specY, 2, specX, specY, r * 0.34);
  specGrad.addColorStop(0, 'rgba(241, 247, 254, 0.88)');
  specGrad.addColorStop(0.45, rgba(g.rimRgb, 0.28));
  specGrad.addColorStop(1, 'rgba(241, 247, 254, 0)');
  ctx.fillStyle = specGrad;
  ctx.beginPath();
  ctx.ellipse(specX, specY, r * 0.34, r * 0.2, Math.atan2(ly, lx) + Math.PI * 0.35, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawCrystal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  t: number,
  g: SpecimenGenome,
  lx: number,
  ly: number,
  turb: number,
  disp: number,
  density: number,
  alpha: number,
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const rot = t * (0.12 + turb * 0.24);
  const sides = g.facets;
  const outerPts: [number, number][] = [];
  const innerPts: [number, number][] = [];

  for (let i = 0; i < sides; i++) {
    const ang = rot + (i / sides) * TAU;
    const elong = 1 + 0.14 * Math.cos(ang * 2 + g.seed);
    outerPts.push([cx + Math.cos(ang) * r * 0.94 * elong, cy + Math.sin(ang) * r * 0.94 * elong]);
    const innerAng = ang + Math.PI / sides;
    innerPts.push([
      cx + Math.cos(innerAng) * r * 0.44 + lx * r * 0.08,
      cy + Math.sin(innerAng) * r * 0.44 + ly * r * 0.08,
    ]);
  }

  // Prismatic aura rays
  if (disp > 0.1) {
    const aura = ctx.createRadialGradient(cx, cy, r * 0.25, cx, cy, r * 1.45);
    aura.addColorStop(0, rgba(g.streamRgb, 0.2 * disp));
    aura.addColorStop(0.5, rgba(g.bodyRgb, 0.08 * density));
    aura.addColorStop(1, 'rgba(4, 8, 15, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.45, 0, TAU);
    ctx.fill();
  }

  // Outer mineral facets with directional Beer-Lambert shading
  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    const p1 = outerPts[i];
    const p2 = outerPts[next];
    const mid = innerPts[i];
    const nx = (p1[0] + p2[0]) / 2 - cx;
    const ny = (p1[1] + p2[1]) / 2 - cy;
    const len = Math.hypot(nx, ny) || 1;
    const ndl = clamp((nx / len) * lx + (ny / len) * ly, -1, 1);
    const sheen = clamp(0.4 + ndl * 0.45, 0.08, 0.95);

    ctx.beginPath();
    ctx.moveTo(p1[0], p1[1]);
    ctx.lineTo(p2[0], p2[1]);
    ctx.lineTo(mid[0], mid[1]);
    ctx.closePath();

    const mixColor = i % 2 === 0 ? g.bodyRgb : g.streamRgb;
    ctx.fillStyle = rgba(mixColor, clamp(0.24 + sheen * 0.46 * density, 0.12, 0.88));
    ctx.fill();
    ctx.strokeStyle = rgba(g.rimRgb, 0.28 + sheen * 0.35);
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Inner cleavage table
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const p = innerPts[i];
    if (i === 0) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  }
  ctx.closePath();
  const tableGrad = ctx.createLinearGradient(
    cx - lx * r * 0.5,
    cy - ly * r * 0.5,
    cx + lx * r * 0.5,
    cy + ly * r * 0.5,
  );
  tableGrad.addColorStop(0, rgba(g.bodyRgb, 0.52 * density));
  tableGrad.addColorStop(0.55, rgba(g.streamRgb, 0.38 * density));
  tableGrad.addColorStop(1, rgba(g.rimRgb, 0.72));
  ctx.fillStyle = tableGrad;
  ctx.fill();
  ctx.strokeStyle = rgba([241, 247, 254], 0.52);
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Subtle internal dispersion edges
  if (disp > 0.15) {
    for (let i = 0; i < sides; i += 2) {
      ctx.beginPath();
      ctx.moveTo(outerPts[i][0], outerPts[i][1]);
      ctx.lineTo(cx, cy);
      ctx.strokeStyle = rgba(i % 4 === 0 ? [135, 219, 255] : [232, 196, 139], 0.3 * disp);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function MatterEngineDemo({ locale }: { locale: 'es' | 'en' }) {
  const es = locale === 'es';
  const [phase, setPhase] = useState<PhaseMode>('cycle');
  const [turbulence, setTurbulence] = useState(0.42);
  const [dispersion, setDispersion] = useState(0.58);
  const [density, setDensity] = useState(0.78);
  const [seed, setSeed] = useState(0x4f91c2a7);
  const [frameMs, setFrameMs] = useState('0.0');

  const genome = useMemo(() => deriveGenome(seed), [seed]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const paramsRef = useRef({ phase, turbulence, dispersion, density, genome });
  paramsRef.current = { phase, turbulence, dispersion, density, genome };

  const lightRef = useRef({ tx: 0.48, ty: -0.42, x: 0.48, y: -0.42 });
  const visibleRef = useRef(true);
  const lastReportRef = useRef(0);

  const reseed = useCallback(() => {
    const next = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    setSeed(next);
  }, [seed]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    lightRef.current.tx = clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    lightRef.current.ty = clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let disposed = false;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    const renderFrame = (timeSec: number) => {
      const t0 = performance.now();
      const w = canvas.width;
      const h = canvas.height;
      const { phase: pMode, turbulence: turb, dispersion: disp, density: dens, genome: g } = paramsRef.current;

      // Damped virtual light source
      lightRef.current.x += (lightRef.current.tx - lightRef.current.x) * 0.08;
      lightRef.current.y += (lightRef.current.ty - lightRef.current.y) * 0.08;
      const lx = lightRef.current.x;
      const ly = lightRef.current.y;

      // Deep observatory obsidian void
      ctx.fillStyle = '#04080f';
      ctx.fillRect(0, 0, w, h);

      // Subtle architectural reticle grid
      ctx.save();
      ctx.strokeStyle = 'rgba(241, 247, 254, 0.045)';
      ctx.lineWidth = 1;
      const step = Math.max(36, Math.round(Math.min(w, h) / 9));
      for (let x = step; x < w; x += step) {
        ctx.beginPath();
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, h);
        ctx.stroke();
      }
      for (let y = step; y < h; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(w, y + 0.5);
        ctx.stroke();
      }
      ctx.restore();

      const cx = w * 0.5;
      const cy = h * 0.5;
      const r = Math.min(w, h) * 0.31;

      // Optical phase blend weights
      let wCloud = 0;
      let wLiquid = 0;
      let wCrystal = 0;

      if (pMode === 'cloud') wCloud = 1;
      else if (pMode === 'liquid') wLiquid = 1;
      else if (pMode === 'crystal') wCrystal = 1;
      else {
        const cyclePos = (timeSec * 0.14) % 3;
        const idx = Math.floor(cyclePos);
        const f = smoothstep(cyclePos - idx);
        if (idx === 0) {
          wCloud = 1 - f;
          wLiquid = f;
        } else if (idx === 1) {
          wLiquid = 1 - f;
          wCrystal = f;
        } else {
          wCrystal = 1 - f;
          wCloud = f;
        }
      }

      drawCloud(ctx, cx, cy, r, timeSec, g, lx, ly, turb, disp, dens, wCloud);
      drawLiquid(ctx, cx, cy, r, timeSec, g, lx, ly, turb, disp, dens, wLiquid);
      drawCrystal(ctx, cx, cy, r, timeSec, g, lx, ly, turb, disp, dens, wCrystal);

      // Subtle crosshair at virtual light position
      const px = cx + lx * w * 0.36;
      const py = cy + ly * h * 0.36;
      ctx.strokeStyle = 'rgba(232, 196, 139, 0.38)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px - 6, py);
      ctx.lineTo(px + 6, py);
      ctx.moveTo(px, py - 6);
      ctx.lineTo(px, py + 6);
      ctx.stroke();

      const elapsed = performance.now() - t0;
      const now = performance.now();
      if (now - lastReportRef.current > 450) {
        lastReportRef.current = now;
        setFrameMs(elapsed.toFixed(2));
      }
    };

    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(wrap);

    if (reduced) {
      renderFrame(1.4);
      return () => {
        ro?.disconnect();
      };
    }

    const startMs = performance.now();
    const loop = (now: number) => {
      if (disposed) return;
      if (visibleRef.current && !document.hidden) {
        renderFrame((now - startMs) * 0.001);
      }
      rafId = window.requestAnimationFrame(loop);
    };

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              visibleRef.current = entries.some((entry) => entry.isIntersecting);
            },
            { threshold: 0.05 },
          )
        : null;
    io?.observe(wrap);

    rafId = window.requestAnimationFrame(loop);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      io?.disconnect();
      ro?.disconnect();
    };
  }, []);

  // Re-render single frame immediately if reduced-motion user changes controls
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function' ||
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#04080f';
    ctx.fillRect(0, 0, w, h);
    const cx = w * 0.5;
    const cy = h * 0.5;
    const r = Math.min(w, h) * 0.31;
    if (phase === 'liquid') drawLiquid(ctx, cx, cy, r, 1.4, genome, 0.48, -0.42, turbulence, dispersion, density, 1);
    else if (phase === 'crystal') drawCrystal(ctx, cx, cy, r, 1.4, genome, 0.48, -0.42, turbulence, dispersion, density, 1);
    else drawCloud(ctx, cx, cy, r, 1.4, genome, 0.48, -0.42, turbulence, dispersion, density, 1);
  }, [phase, turbulence, dispersion, density, genome]);

  const iorEstimate = (1.31 + dispersion * 0.24 + (phase === 'crystal' ? 0.14 : 0)).toFixed(2);
  const extinction = (0.28 + density * 0.92).toFixed(2);

  const phases: { id: PhaseMode; label: string }[] = [
    { id: 'cloud', label: es ? 'Nube' : 'Cloud' },
    { id: 'liquid', label: es ? 'Líquido' : 'Liquid' },
    { id: 'crystal', label: es ? 'Cristal' : 'Crystal' },
    { id: 'cycle', label: es ? 'Ciclo' : 'Cycle' },
  ];

  return (
    <div className={styles.shell} role="region" aria-label={es ? 'Estudio óptico procedural Matter Engine' : 'Matter Engine procedural optical canvas'}>
      <div className={styles.topBar}>
        <div className={styles.titleBlock}>
          <p className={styles.eyebrow}>03 / Matter Engine · Prisma</p>
          <h3>{es ? 'Especimen Óptico Procedural' : 'Procedural Optical Specimen'}</h3>
        </div>
        <button type="button" className={`${styles.actionBtn} ${styles.actionPrimary}`} onClick={reseed}>
          {es ? 'Nueva semilla genética' : 'New Genome Seed'}
        </button>
      </div>

      <dl className={styles.telemetryRow}>
        <div>
          <dt>Seed</dt>
          <dd>{genome.hex}</dd>
        </div>
        <div>
          <dt>{es ? 'Fase' : 'Phase'}</dt>
          <dd>{phase.toUpperCase()}</dd>
        </div>
        <div>
          <dt>IOR / Extinction</dt>
          <dd>
            n={iorEstimate} · σ={extinction}
          </dd>
        </div>
        <div>
          <dt>{es ? 'Presupuesto' : 'Frame budget'}</dt>
          <dd>{frameMs} ms</dd>
        </div>
      </dl>

      <div className={styles.matterLayout}>
        <div className={styles.canvasStage} ref={wrapRef}>
          <canvas
            ref={canvasRef}
            className={styles.opticalCanvas}
            onPointerMove={handlePointerMove}
            aria-label={es ? 'Canvas óptico interactivo: mové el puntero para desplazar la luz virtual' : 'Interactive optical canvas: move pointer to steer the virtual light source'}
          />
          <div className={styles.canvasOverlayTop}>
            <span>{genome.hex}</span>
            <span>DPR ≤ 1.5</span>
          </div>
          <div className={styles.canvasOverlayBottom}>
            <span>{genome.species}</span>
            <span>{es ? 'MOVER PUNTERO · LUZ' : 'STEER POINTER · LIGHT'}</span>
          </div>
        </div>

        <div className={styles.controlsPanel}>
          <div>
            <span className={styles.controlGroupLabel}>{es ? 'Régimen de fase' : 'Phase regime'}</span>
            <div className={styles.phaseGrid} role="group" aria-label={es ? 'Selector de fase' : 'Phase switcher'}>
              {phases.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={styles.stageBtn}
                  aria-pressed={phase === item.id}
                  onClick={() => setPhase(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.sliderList}>
            <div className={styles.sliderRow}>
              <div className={styles.sliderHeader}>
                <label htmlFor="matter-turbulence">{es ? 'Turbulencia' : 'Turbulence'}</label>
                <output>{turbulence.toFixed(2)}</output>
              </div>
              <input
                id="matter-turbulence"
                type="range"
                min="0"
                max="1"
                step="0.02"
                value={turbulence}
                onChange={(e) => setTurbulence(Number(e.target.value))}
                className={styles.rangeInput}
              />
            </div>

            <div className={styles.sliderRow}>
              <div className={styles.sliderHeader}>
                <label htmlFor="matter-dispersion">{es ? 'Dispersión' : 'Dispersion'}</label>
                <output>{dispersion.toFixed(2)}</output>
              </div>
              <input
                id="matter-dispersion"
                type="range"
                min="0"
                max="1"
                step="0.02"
                value={dispersion}
                onChange={(e) => setDispersion(Number(e.target.value))}
                className={styles.rangeInput}
              />
            </div>

            <div className={styles.sliderRow}>
              <div className={styles.sliderHeader}>
                <label htmlFor="matter-density">{es ? 'Densidad óptica' : 'Optical Density'}</label>
                <output>{density.toFixed(2)}</output>
              </div>
              <input
                id="matter-density"
                type="range"
                min="0.2"
                max="1.2"
                step="0.02"
                value={density}
                onChange={(e) => setDensity(Number(e.target.value))}
                className={styles.rangeInput}
              />
            </div>
          </div>

          <div>
            <div className={styles.swatchRow}>
              <span className={styles.swatch} style={{ background: rgba(genome.bodyRgb, 1) }} aria-hidden="true" />
              <span className={styles.swatch} style={{ background: rgba(genome.streamRgb, 1) }} aria-hidden="true" />
              <span className={styles.swatch} style={{ background: rgba(genome.rimRgb, 1) }} aria-hidden="true" />
              <span>OKLCH Chromophore</span>
            </div>
            <p className={styles.noteText} style={{ marginTop: '0.55rem' }}>
              {es
                ? 'Inspirado en los ejes Weyl 16D y anclajes OKLCH de Prisma. Se pausa automáticamente fuera de pantalla y respeta prefers-reduced-motion.'
                : 'Inspired by Prisma’s 16D Weyl axes and OKLCH anchors. Auto-pauses off-screen and honors prefers-reduced-motion.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
