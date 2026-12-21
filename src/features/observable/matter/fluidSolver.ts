/**
 * 3D MAC Staggered-Grid Incompressible Navier-Stokes Fluid Solver
 *
 * Solves the incompressible Boussinesq Navier-Stokes equations on the domain
 * Ω = [-1, 1]³ with uniform cell spacing h = 2 / n:
 *
 *   ∂u/∂t + (u · ∇)u = -∇p + ν ∇²u + f_buoy + f_contain + f_swirl + f_vc + f_jets
 *   ∇ · u = 0
 *   ∂c/∂t + (u · ∇)c = κ_c ∇²c - γ_c c + S_c
 *   ∂T/∂t + (u · ∇)T = κ_T ∇²T - γ_T T + S_T
 *
 * Numerical discretization:
 *   - Marker-and-Cell (MAC) staggered grid:
 *       u on ((n + 1) × n × n) x-faces
 *       v on (n × (n + 1) × n) y-faces
 *       w on (n × n × (n + 1)) z-faces
 *       scalars (c, T, p, div, ω, strain) on (n × n × n) cell centers
 *   - Semi-Lagrangian RK2 (midpoint) advection for velocity with CFL clamp
 *   - Clamped MacCormack (BFECC) advection for pigment c and temperature T
 *   - Explicit 6-neighbor Laplacian diffusion with stability clamp
 *   - Vorticity confinement f_vc = ε h (N × ω), N = ∇|ω| / (|∇|ω|| + 1e-5)
 *   - Helmholtz-Hodge projection via Red-Black Gauss-Seidel SOR (Neumann BCs)
 *
 * Strictly zero heap allocations inside step(), packField(), packVelocity(),
 * velocityAt(), sampleAt(), and computeFluidMetrics().
 */

export interface FluidSolverConfig {
  n?: number;
  pressureIterations?: number;
  viscosity?: number;
  diffusivityC?: number;
  diffusivityT?: number;
  decayC?: number;
  decayT?: number;
  buoyancyT?: number;
  buoyancyC?: number;
  referenceC?: number;
  vorticityEpsilon?: number;
  sorOmega?: number;
  uScale?: number;
  vorticityScale?: number;
  strainScale?: number;
  warmupSteps?: number;
  macCormack?: boolean;
}

export interface FluidMetrics {
  maxDivergence: number;
  meanDivergence: number;
  kineticEnergy: number;
  enstrophy: number;
  maxSpeed: number;
  meanConcentration: number;
  simTime: number;
}

export interface FluidSolver {
  readonly n: number;
  readonly uScale: number;
  readonly vorticityScale: number;
  readonly simTime: number;
  reset(warmupSteps?: number): void;
  step(dt?: number): void;
  packField(out: Uint8Array): void;    // RGBA per voxel: R=c, G=|ω|/vorticityScale, B=0.5+0.5*clamp(T,-1,1), A=|u|/uScale
  packVelocity(out: Uint8Array): void; // RGBA per voxel: R/G/B=0.5+0.5*u/uScale, A=strain/strainScale
  velocityAt(x: number, y: number, z: number, out: [number, number, number]): [number, number, number];
  sampleAt(x: number, y: number, z: number, out: [number, number, number, number]): [number, number, number, number];
  computeFluidMetrics(out?: FluidMetrics): FluidMetrics;
}

const FIXED_DT = 1 / 30;
const FALLBACK_DT = 1 / 60;
const MAX_SUBSTEPS = 2;
const MAX_VALID_DT = 0.25;
const MAX_DIFFUSION_ALPHA = 0.14; // Below 3D explicit FTCS stability limit (1/6)
const CFL_FACTOR = 0.85;
const CONTAINMENT_RADIUS = 0.72;
const CONTAINMENT_STRENGTH = 2.6;
const BOUNDARY_DAMP_RADIUS = 0.86;
const SWIRL_STRENGTH = 0.72;
const VORTICITY_EPS_DENOM = 1e-5;

// Incommensurable angular frequencies (rad/s) for the 3 dipole/jet sources
const JET_FREQ_0 = 0.31;
const JET_FREQ_1 = 0.47;
const JET_FREQ_2 = 0.73;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function clampInt(v: number, min: number, max: number): number {
  const r = Math.round(v);
  return r < min ? min : r > max ? max : r;
}

function toByte(v: number): number {
  if (v <= 0) return 0;
  if (v >= 1) return 255;
  return (v * 255 + 0.5) | 0;
}

export function createFluidSolver(config: FluidSolverConfig = {}): FluidSolver {
  const n = clampInt(config.n ?? 18, 8, 24);
  const n1 = n + 1;
  const n2 = n * n;
  const cellCount = n * n * n;
  const uCount = n1 * n * n;
  const vCount = n * n1 * n;
  const wCount = n * n * n1;

  const h = 2 / n;
  const invH = n * 0.5;
  const inv2H = 0.5 * invH;
  const cellVolume = h * h * h;

  const pressureIterations = Math.max(1, Math.round(config.pressureIterations ?? 14));
  const viscosity = Math.max(0, config.viscosity ?? 0.0028);
  const diffusivityC = Math.max(0, config.diffusivityC ?? 0.0014);
  const diffusivityT = Math.max(0, config.diffusivityT ?? 0.0022);
  const decayC = Math.max(0, config.decayC ?? 0.14);
  const decayT = Math.max(0, config.decayT ?? 0.28);
  const buoyancyT = config.buoyancyT ?? 0.85;
  const buoyancyC = config.buoyancyC ?? 0.22;
  const referenceC = config.referenceC ?? 0.18;
  const vorticityEpsilon = config.vorticityEpsilon ?? 2.6;
  const sorOmega = clamp(config.sorOmega ?? 1.65, 1.0, 1.92);
  const uScale = config.uScale ?? 2.5;
  const vorticityScale = config.vorticityScale ?? 6.0;
  const strainScale = config.strainScale ?? 4.5;
  const defaultWarmupSteps = Math.max(0, Math.round(config.warmupSteps ?? 24));
  const useMacCormack = config.macCormack ?? true;

  const invUScale = 1 / Math.max(1e-5, uScale);
  const invVortScale = 1 / Math.max(1e-5, vorticityScale);
  const invStrainScale = 1 / Math.max(1e-5, strainScale);

  // Staggered face velocities and scratch buffers
  let u = new Float32Array(uCount);
  let v = new Float32Array(vCount);
  let w = new Float32Array(wCount);
  let uTmp = new Float32Array(uCount);
  let vTmp = new Float32Array(vCount);
  let wTmp = new Float32Array(wCount);

  // Cell-centered scalar fields
  let c = new Float32Array(cellCount);
  let T = new Float32Array(cellCount);
  const p = new Float32Array(cellCount);
  const div = new Float32Array(cellCount);

  // Derived diagnostic & rendering fields
  const wx = new Float32Array(cellCount);
  const wy = new Float32Array(cellCount);
  const wz = new Float32Array(cellCount);
  const wMag = new Float32Array(cellCount);
  const speed = new Float32Array(cellCount);
  const strain = new Float32Array(cellCount);

  // Scratch buffers for advection, diffusion, and vorticity confinement forces
  let sTmp = new Float32Array(cellCount);
  const sFwd = new Float32Array(cellCount);
  const sBwd = new Float32Array(cellCount);

  // Pre-allocated metrics object to guarantee zero allocations when `out` is omitted
  const metricsCache: FluidMetrics = {
    maxDivergence: 0,
    meanDivergence: 0,
    kineticEnergy: 0,
    enstrophy: 0,
    maxSpeed: 0,
    meanConcentration: 0,
    simTime: 0,
  };

  // Pre-allocated jet state (3 asymmetric rotating dipole/jet emitters inside r < 0.55)
  // Layout per jet: px, py, pz, dx, dy, dz, sigma, inv2Sigma2, forceAmp, concAmp, tempAmp
  const jetPx = new Float32Array(3);
  const jetPy = new Float32Array(3);
  const jetPz = new Float32Array(3);
  const jetDx = new Float32Array(3);
  const jetDy = new Float32Array(3);
  const jetDz = new Float32Array(3);
  const jetInv2Sig2 = new Float32Array(3);
  const jetForce = new Float32Array(3);
  const jetConc = new Float32Array(3);
  const jetTemp = new Float32Array(3);

  // Scalar temporaries for zero-allocation trilinear sampling & velocity lookups
  let sampMin = 0;
  let sampMax = 0;
  let velX = 0;
  let velY = 0;
  let velZ = 0;
  let simTime = 0;

  // Tilted swirl axis updated once per substep
  let swirlAx = 0;
  let swirlAy = 1;
  let swirlAz = 0;

  // Index helpers (z-major, y-middle, x-minor for direct WebGL2 Data3DTexture upload)
  function cIdx(i: number, j: number, k: number): number {
    return (k * n + j) * n + i;
  }

  function uIdx(i: number, j: number, k: number): number {
    return (k * n + j) * n1 + i;
  }

  function vIdx(i: number, j: number, k: number): number {
    return (k * n1 + j) * n + i;
  }

  function wIdx(i: number, j: number, k: number): number {
    return (k * n + j) * n + i;
  }

  function sampleU(field: Float32Array, x: number, y: number, z: number): number {
    let gx = (x + 1) * invH;
    let gy = (y + 1) * invH - 0.5;
    let gz = (z + 1) * invH - 0.5;

    if (gx < 0) gx = 0;
    else if (gx > n) gx = n;
    if (gy < 0) gy = 0;
    else if (gy > n - 1) gy = n - 1;
    if (gz < 0) gz = 0;
    else if (gz > n - 1) gz = n - 1;

    const i0 = gx >= n - 1 ? n - 1 : gx | 0;
    const j0 = gy >= n - 2 ? n - 2 : gy | 0;
    const k0 = gz >= n - 2 ? n - 2 : gz | 0;
    const fx = gx - i0;
    const fy = gy - j0;
    const fz = gz - k0;

    const base00 = (k0 * n + j0) * n1 + i0;
    const base10 = base00 + n1;
    const slice = n1 * n;
    const base01 = base00 + slice;
    const base11 = base10 + slice;

    const x00 = field[base00] + (field[base00 + 1] - field[base00]) * fx;
    const x10 = field[base10] + (field[base10 + 1] - field[base10]) * fx;
    const x01 = field[base01] + (field[base01 + 1] - field[base01]) * fx;
    const x11 = field[base11] + (field[base11 + 1] - field[base11]) * fx;

    const y0 = x00 + (x10 - x00) * fy;
    const y1 = x01 + (x11 - x01) * fy;
    return y0 + (y1 - y0) * fz;
  }

  function sampleV(field: Float32Array, x: number, y: number, z: number): number {
    let gx = (x + 1) * invH - 0.5;
    let gy = (y + 1) * invH;
    let gz = (z + 1) * invH - 0.5;

    if (gx < 0) gx = 0;
    else if (gx > n - 1) gx = n - 1;
    if (gy < 0) gy = 0;
    else if (gy > n) gy = n;
    if (gz < 0) gz = 0;
    else if (gz > n - 1) gz = n - 1;

    const i0 = gx >= n - 2 ? n - 2 : gx | 0;
    const j0 = gy >= n - 1 ? n - 1 : gy | 0;
    const k0 = gz >= n - 2 ? n - 2 : gz | 0;
    const fx = gx - i0;
    const fy = gy - j0;
    const fz = gz - k0;

    const slice = n * n1;
    const base00 = (k0 * n1 + j0) * n + i0;
    const base10 = base00 + n;
    const base01 = base00 + slice;
    const base11 = base10 + slice;

    const x00 = field[base00] + (field[base00 + 1] - field[base00]) * fx;
    const x10 = field[base10] + (field[base10 + 1] - field[base10]) * fx;
    const x01 = field[base01] + (field[base01 + 1] - field[base01]) * fx;
    const x11 = field[base11] + (field[base11 + 1] - field[base11]) * fx;

    const y0 = x00 + (x10 - x00) * fy;
    const y1 = x01 + (x11 - x01) * fy;
    return y0 + (y1 - y0) * fz;
  }

  function sampleW(field: Float32Array, x: number, y: number, z: number): number {
    let gx = (x + 1) * invH - 0.5;
    let gy = (y + 1) * invH - 0.5;
    let gz = (z + 1) * invH;

    if (gx < 0) gx = 0;
    else if (gx > n - 1) gx = n - 1;
    if (gy < 0) gy = 0;
    else if (gy > n - 1) gy = n - 1;
    if (gz < 0) gz = 0;
    else if (gz > n) gz = n;

    const i0 = gx >= n - 2 ? n - 2 : gx | 0;
    const j0 = gy >= n - 2 ? n - 2 : gy | 0;
    const k0 = gz >= n - 1 ? n - 1 : gz | 0;
    const fx = gx - i0;
    const fy = gy - j0;
    const fz = gz - k0;

    const base00 = (k0 * n + j0) * n + i0;
    const base10 = base00 + n;
    const base01 = base00 + n2;
    const base11 = base10 + n2;

    const x00 = field[base00] + (field[base00 + 1] - field[base00]) * fx;
    const x10 = field[base10] + (field[base10 + 1] - field[base10]) * fx;
    const x01 = field[base01] + (field[base01 + 1] - field[base01]) * fx;
    const x11 = field[base11] + (field[base11 + 1] - field[base11]) * fx;

    const y0 = x00 + (x10 - x00) * fy;
    const y1 = x01 + (x11 - x01) * fy;
    return y0 + (y1 - y0) * fz;
  }

  function sampleCell(field: Float32Array, x: number, y: number, z: number): number {
    let gx = (x + 1) * invH - 0.5;
    let gy = (y + 1) * invH - 0.5;
    let gz = (z + 1) * invH - 0.5;

    if (gx < 0) gx = 0;
    else if (gx > n - 1) gx = n - 1;
    if (gy < 0) gy = 0;
    else if (gy > n - 1) gy = n - 1;
    if (gz < 0) gz = 0;
    else if (gz > n - 1) gz = n - 1;

    const i0 = gx >= n - 2 ? n - 2 : gx | 0;
    const j0 = gy >= n - 2 ? n - 2 : gy | 0;
    const k0 = gz >= n - 2 ? n - 2 : gz | 0;
    const fx = gx - i0;
    const fy = gy - j0;
    const fz = gz - k0;

    const base00 = (k0 * n + j0) * n + i0;
    const base10 = base00 + n;
    const base01 = base00 + n2;
    const base11 = base10 + n2;

    const v000 = field[base00];
    const v100 = field[base00 + 1];
    const v010 = field[base10];
    const v110 = field[base10 + 1];
    const v001 = field[base01];
    const v101 = field[base01 + 1];
    const v011 = field[base11];
    const v111 = field[base11 + 1];

    const x00 = v000 + (v100 - v000) * fx;
    const x10 = v010 + (v110 - v010) * fx;
    const x01 = v001 + (v101 - v001) * fx;
    const x11 = v011 + (v111 - v011) * fx;

    const y0 = x00 + (x10 - x00) * fy;
    const y1 = x01 + (x11 - x01) * fy;
    return y0 + (y1 - y0) * fz;
  }

  function sampleCellWithBounds(field: Float32Array, x: number, y: number, z: number): number {
    let gx = (x + 1) * invH - 0.5;
    let gy = (y + 1) * invH - 0.5;
    let gz = (z + 1) * invH - 0.5;

    if (gx < 0) gx = 0;
    else if (gx > n - 1) gx = n - 1;
    if (gy < 0) gy = 0;
    else if (gy > n - 1) gy = n - 1;
    if (gz < 0) gz = 0;
    else if (gz > n - 1) gz = n - 1;

    const i0 = gx >= n - 2 ? n - 2 : gx | 0;
    const j0 = gy >= n - 2 ? n - 2 : gy | 0;
    const k0 = gz >= n - 2 ? n - 2 : gz | 0;
    const fx = gx - i0;
    const fy = gy - j0;
    const fz = gz - k0;

    const base00 = (k0 * n + j0) * n + i0;
    const base10 = base00 + n;
    const base01 = base00 + n2;
    const base11 = base10 + n2;

    const v000 = field[base00];
    const v100 = field[base00 + 1];
    const v010 = field[base10];
    const v110 = field[base10 + 1];
    const v001 = field[base01];
    const v101 = field[base01 + 1];
    const v011 = field[base11];
    const v111 = field[base11 + 1];

    let mn = v000;
    let mx = v000;
    if (v100 < mn) mn = v100; else if (v100 > mx) mx = v100;
    if (v010 < mn) mn = v010; else if (v010 > mx) mx = v010;
    if (v110 < mn) mn = v110; else if (v110 > mx) mx = v110;
    if (v001 < mn) mn = v001; else if (v001 > mx) mx = v001;
    if (v101 < mn) mn = v101; else if (v101 > mx) mx = v101;
    if (v011 < mn) mn = v011; else if (v011 > mx) mx = v011;
    if (v111 < mn) mn = v111; else if (v111 > mx) mx = v111;
    sampMin = mn;
    sampMax = mx;

    const x00 = v000 + (v100 - v000) * fx;
    const x10 = v010 + (v110 - v010) * fx;
    const x01 = v001 + (v101 - v001) * fx;
    const x11 = v011 + (v111 - v011) * fx;

    const y0 = x00 + (x10 - x00) * fy;
    const y1 = x01 + (x11 - x01) * fy;
    return y0 + (y1 - y0) * fz;
  }

  function sampleVel(x: number, y: number, z: number): void {
    velX = sampleU(u, x, y, z);
    velY = sampleV(v, x, y, z);
    velZ = sampleW(w, x, y, z);
  }

  function updateJetsAndSwirlAxis(t: number): void {
    // Evolving tilted swirl axis for gentle 3D sculptural rotation
    const ax = 0.34 * Math.sin(0.19 * t + 0.5);
    const ay = 1.0;
    const az = 0.34 * Math.cos(0.13 * t - 0.3);
    const aLen = Math.hypot(ax, ay, az);
    swirlAx = ax / aLen;
    swirlAy = ay / aLen;
    swirlAz = az / aLen;

    // Jet 0: primary warm rising dipole jet (ω = 0.31 rad/s, r < 0.55)
    {
      const a = JET_FREQ_0 * t;
      const r = 0.32 + 0.06 * Math.sin(JET_FREQ_1 * t);
      const px = r * Math.cos(a);
      const py = 0.22 * Math.sin(a * 1.15 + 0.4);
      const pz = r * Math.sin(a);
      // Tangential + slight upward & inward curl
      let dx = -Math.sin(a) * 0.85 - px * 0.7;
      let dy = 0.65 + 0.25 * Math.cos(a * 1.3);
      let dz = Math.cos(a) * 0.85 - pz * 0.7;
      const dLen = Math.hypot(dx, dy, dz) || 1;
      dx /= dLen; dy /= dLen; dz /= dLen;
      const sig = 0.22;
      jetPx[0] = px; jetPy[0] = py; jetPz[0] = pz;
      jetDx[0] = dx; jetDy[0] = dy; jetDz[0] = dz;
      jetInv2Sig2[0] = 0.5 / (sig * sig);
      jetForce[0] = 5.4;
      jetConc[0] = 1.35;
      jetTemp[0] = 1.6;
    }

    // Jet 1: counter-rotating cool sinking/cross dipole jet (ω = 0.47 rad/s, r < 0.55)
    {
      const a = -JET_FREQ_1 * t + 2.094;
      const r = 0.38 + 0.07 * Math.cos(JET_FREQ_0 * t + 0.8);
      const px = r * Math.cos(a);
      const py = -0.24 * Math.cos(a * 0.9 - 0.6);
      const pz = r * Math.sin(a);
      let dx = Math.sin(a) * 0.82 - px * 0.65;
      let dy = -0.52 + 0.3 * Math.sin(JET_FREQ_2 * t);
      let dz = -Math.cos(a) * 0.82 - pz * 0.65;
      const dLen = Math.hypot(dx, dy, dz) || 1;
      dx /= dLen; dy /= dLen; dz /= dLen;
      const sig = 0.21;
      jetPx[1] = px; jetPy[1] = py; jetPz[1] = pz;
      jetDx[1] = dx; jetDy[1] = dy; jetDz[1] = dz;
      jetInv2Sig2[1] = 0.5 / (sig * sig);
      jetForce[1] = 4.9;
      jetConc[1] = 1.2;
      jetTemp[1] = -1.45;
    }

    // Jet 2: fast inner precessing ribbon jet (ω = 0.73 rad/s, r < 0.55)
    {
      const a = JET_FREQ_2 * t + 4.189;
      const r = 0.24 + 0.05 * Math.sin(JET_FREQ_0 * t * 1.6 + 1.2);
      const px = r * Math.sin(a);
      const py = 0.16 * Math.cos(a * 0.75) - 0.08 * Math.sin(JET_FREQ_1 * t);
      const pz = r * Math.cos(a);
      let dx = Math.cos(a) * 0.9 - px * 0.5;
      let dy = 0.45 * Math.sin(a * 1.1 + 0.5);
      let dz = -Math.sin(a) * 0.9 - pz * 0.5;
      const dLen = Math.hypot(dx, dy, dz) || 1;
      dx /= dLen; dy /= dLen; dz /= dLen;
      const sig = 0.19;
      jetPx[2] = px; jetPy[2] = py; jetPz[2] = pz;
      jetDx[2] = dx; jetDy[2] = dy; jetDz[2] = dz;
      jetInv2Sig2[2] = 0.5 / (sig * sig);
      jetForce[2] = 4.4;
      jetConc[2] = 1.05;
      jetTemp[2] = 1.1 * Math.sin(JET_FREQ_0 * t * 1.7 + 0.3);
    }
  }

  function applyExternalForces(dt: number): void {
    updateJetsAndSwirlAxis(simTime);

    const containScale = 1 / (1 - CONTAINMENT_RADIUS);
    const dampScale = 1 / (1 - BOUNDARY_DAMP_RADIUS);

    // 1. Scalar injection from the 3 rotating dipole/jet sources
    for (let k = 0; k < n; k++) {
      const z = -1 + (k + 0.5) * h;
      for (let j = 0; j < n; j++) {
        const y = -1 + (j + 0.5) * h;
        const rowBase = (k * n + j) * n;
        for (let i = 0; i < n; i++) {
          const x = -1 + (i + 0.5) * h;
          const idx = rowBase + i;
          let dc = 0;
          let dT = 0;
          for (let s = 0; s < 3; s++) {
            const dx = x - jetPx[s];
            const dy = y - jetPy[s];
            const dz = z - jetPz[s];
            const d2 = dx * dx + dy * dy + dz * dz;
            const g = Math.exp(-d2 * jetInv2Sig2[s]);
            if (g > 1e-4) {
              dc += g * jetConc[s];
              dT += g * jetTemp[s];
            }
          }
          if (dc !== 0) c[idx] = Math.min(1.5, c[idx] + dt * dc);
          if (dT !== 0) T[idx] = clamp(T[idx] + dt * dT, -1.5, 1.5);
        }
      }
    }

    // 2. Momentum forces on interior u-faces
    for (let k = 0; k < n; k++) {
      const z = -1 + (k + 0.5) * h;
      for (let j = 0; j < n; j++) {
        const y = -1 + (j + 0.5) * h;
        const rowBase = (k * n + j) * n1;
        for (let i = 1; i < n; i++) {
          const x = -1 + i * h;
          const idx = rowBase + i;
          const r = Math.hypot(x, y, z);

          // Azimuthal swirl torque around evolving tilted axis: a × p
          let fx = SWIRL_STRENGTH * (swirlAy * z - swirlAz * y);

          // Gentle radial centripetal containment outside r > 0.72
          if (r > CONTAINMENT_RADIUS) {
            const excess = (r - CONTAINMENT_RADIUS) * containScale;
            fx -= CONTAINMENT_STRENGTH * excess * (x / r);
          }

          // Jet momentum injection
          for (let s = 0; s < 3; s++) {
            const dx = x - jetPx[s];
            const dy = y - jetPy[s];
            const dz = z - jetPz[s];
            const g = Math.exp(-(dx * dx + dy * dy + dz * dz) * jetInv2Sig2[s]);
            fx += g * jetForce[s] * jetDx[s];
          }

          let val = u[idx] + dt * fx;
          if (r > BOUNDARY_DAMP_RADIUS) {
            const damp = 1 - Math.min(0.45, (r - BOUNDARY_DAMP_RADIUS) * dampScale * dt * 3.5);
            val *= damp;
          }
          u[idx] = val;
        }
      }
    }

    // 3. Momentum forces + Boussinesq buoyancy on interior v-faces
    for (let k = 0; k < n; k++) {
      const z = -1 + (k + 0.5) * h;
      for (let j = 1; j < n; j++) {
        const y = -1 + j * h;
        const vRow = (k * n1 + j) * n;
        const cRow0 = (k * n + (j - 1)) * n;
        const cRow1 = cRow0 + n;
        for (let i = 0; i < n; i++) {
          const x = -1 + (i + 0.5) * h;
          const idx = vRow + i;
          const r = Math.hypot(x, y, z);

          // Boussinesq buoyancy: f_buoy = (β_T * T + β_c * (c - c_0)) * yHat
          const tAvg = 0.5 * (T[cRow0 + i] + T[cRow1 + i]);
          const cAvg = 0.5 * (c[cRow0 + i] + c[cRow1 + i]);
          let fy = buoyancyT * tAvg + buoyancyC * (cAvg - referenceC);

          // Azimuthal swirl torque around evolving tilted axis: a × p
          fy += SWIRL_STRENGTH * (swirlAz * x - swirlAx * z);

          // Gentle radial centripetal containment outside r > 0.72
          if (r > CONTAINMENT_RADIUS) {
            const excess = (r - CONTAINMENT_RADIUS) * containScale;
            fy -= CONTAINMENT_STRENGTH * excess * (y / r);
          }

          // Jet momentum injection
          for (let s = 0; s < 3; s++) {
            const dx = x - jetPx[s];
            const dy = y - jetPy[s];
            const dz = z - jetPz[s];
            const g = Math.exp(-(dx * dx + dy * dy + dz * dz) * jetInv2Sig2[s]);
            fy += g * jetForce[s] * jetDy[s];
          }

          let val = v[idx] + dt * fy;
          if (r > BOUNDARY_DAMP_RADIUS) {
            const damp = 1 - Math.min(0.45, (r - BOUNDARY_DAMP_RADIUS) * dampScale * dt * 3.5);
            val *= damp;
          }
          v[idx] = val;
        }
      }
    }

    // 4. Momentum forces on interior w-faces
    for (let k = 1; k < n; k++) {
      const z = -1 + k * h;
      for (let j = 0; j < n; j++) {
        const y = -1 + (j + 0.5) * h;
        const rowBase = (k * n + j) * n;
        for (let i = 0; i < n; i++) {
          const x = -1 + (i + 0.5) * h;
          const idx = rowBase + i;
          const r = Math.hypot(x, y, z);

          // Azimuthal swirl torque around evolving tilted axis: a × p
          let fz = SWIRL_STRENGTH * (swirlAx * y - swirlAy * x);

          // Gentle radial centripetal containment outside r > 0.72
          if (r > CONTAINMENT_RADIUS) {
            const excess = (r - CONTAINMENT_RADIUS) * containScale;
            fz -= CONTAINMENT_STRENGTH * excess * (z / r);
          }

          // Jet momentum injection
          for (let s = 0; s < 3; s++) {
            const dx = x - jetPx[s];
            const dy = y - jetPy[s];
            const dz = z - jetPz[s];
            const g = Math.exp(-(dx * dx + dy * dy + dz * dz) * jetInv2Sig2[s]);
            fz += g * jetForce[s] * jetDz[s];
          }

          let val = w[idx] + dt * fz;
          if (r > BOUNDARY_DAMP_RADIUS) {
            const damp = 1 - Math.min(0.45, (r - BOUNDARY_DAMP_RADIUS) * dampScale * dt * 3.5);
            val *= damp;
          }
          w[idx] = val;
        }
      }
    }
  }

  function cellVelU(i: number, j: number, k: number): number {
    const ci = i < 0 ? 0 : i >= n ? n - 1 : i;
    const cj = j < 0 ? 0 : j >= n ? n - 1 : j;
    const ck = k < 0 ? 0 : k >= n ? n - 1 : k;
    const base = (ck * n + cj) * n1 + ci;
    return 0.5 * (u[base] + u[base + 1]);
  }

  function cellVelV(i: number, j: number, k: number): number {
    const ci = i < 0 ? 0 : i >= n ? n - 1 : i;
    const cj = j < 0 ? 0 : j >= n ? n - 1 : j;
    const ck = k < 0 ? 0 : k >= n ? n - 1 : k;
    const base = (ck * n1 + cj) * n + ci;
    return 0.5 * (v[base] + v[base + n]);
  }

  function cellVelW(i: number, j: number, k: number): number {
    const ci = i < 0 ? 0 : i >= n ? n - 1 : i;
    const cj = j < 0 ? 0 : j >= n ? n - 1 : j;
    const ck = k < 0 ? 0 : k >= n ? n - 1 : k;
    const base = (ck * n + cj) * n + ci;
    return 0.5 * (w[base] + w[base + n2]);
  }

  function computeVorticityAndStrain(): void {
    for (let k = 0; k < n; k++) {
      const km = k > 0 ? k - 1 : 0;
      const kp = k < n - 1 ? k + 1 : n - 1;
      const dzScale = k > 0 && k < n - 1 ? inv2H : invH;

      for (let j = 0; j < n; j++) {
        const jm = j > 0 ? j - 1 : 0;
        const jp = j < n - 1 ? j + 1 : n - 1;
        const dyScale = j > 0 && j < n - 1 ? inv2H : invH;

        for (let i = 0; i < n; i++) {
          const im = i > 0 ? i - 1 : 0;
          const ip = i < n - 1 ? i + 1 : n - 1;
          const dxScale = i > 0 && i < n - 1 ? inv2H : invH;

          const idx = cIdx(i, j, k);

          // Exact cell-centered diagonal velocity gradients from staggered faces
          const ub = uIdx(i, j, k);
          const vb = vIdx(i, j, k);
          const wb = wIdx(i, j, k);
          const uc = 0.5 * (u[ub] + u[ub + 1]);
          const vc = 0.5 * (v[vb] + v[vb + n]);
          const wc = 0.5 * (w[wb] + w[wb + n2]);
          speed[idx] = Math.hypot(uc, vc, wc);

          const du_dx = (u[ub + 1] - u[ub]) * invH;
          const dv_dy = (v[vb + n] - v[vb]) * invH;
          const dw_dz = (w[wb + n2] - w[wb]) * invH;

          // Off-diagonal velocity gradients via central differences
          const du_dy = (cellVelU(i, jp, k) - cellVelU(i, jm, k)) * dyScale;
          const du_dz = (cellVelU(i, j, kp) - cellVelU(i, j, km)) * dzScale;
          const dv_dx = (cellVelV(ip, j, k) - cellVelV(im, j, k)) * dxScale;
          const dv_dz = (cellVelV(i, j, kp) - cellVelV(i, j, km)) * dzScale;
          const dw_dx = (cellVelW(ip, j, k) - cellVelW(im, j, k)) * dxScale;
          const dw_dy = (cellVelW(i, jp, k) - cellVelW(i, jm, k)) * dyScale;

          // Vorticity ω = ∇ × u
          const ox = dw_dy - dv_dz;
          const oy = du_dz - dw_dx;
          const oz = dv_dx - du_dy;
          wx[idx] = ox;
          wy[idx] = oy;
          wz[idx] = oz;
          wMag[idx] = Math.hypot(ox, oy, oz);

          // Strain rate tensor S_ij = 0.5 * (∂u_i/∂x_j + ∂u_j/∂x_i), |S| = sqrt(2 * S:S)
          const sxy = 0.5 * (du_dy + dv_dx);
          const sxz = 0.5 * (du_dz + dw_dx);
          const syz = 0.5 * (dv_dz + dw_dy);
          strain[idx] = Math.sqrt(
            2 * (du_dx * du_dx + dv_dy * dv_dy + dw_dz * dw_dz + 2 * (sxy * sxy + sxz * sxz + syz * syz))
          );
        }
      }
    }
  }

  function applyVorticityConfinement(dt: number): void {
    if (vorticityEpsilon === 0) return;

    // Store cell-centered confinement force f_vc = ε h (N × ω) in scratch buffers sTmp, sFwd, sBwd
    const coef = vorticityEpsilon * h;
    for (let k = 0; k < n; k++) {
      const km = k > 0 ? k - 1 : 0;
      const kp = k < n - 1 ? k + 1 : n - 1;
      const dzScale = k > 0 && k < n - 1 ? inv2H : invH;

      for (let j = 0; j < n; j++) {
        const jm = j > 0 ? j - 1 : 0;
        const jp = j < n - 1 ? j + 1 : n - 1;
        const dyScale = j > 0 && j < n - 1 ? inv2H : invH;

        for (let i = 0; i < n; i++) {
          const im = i > 0 ? i - 1 : 0;
          const ip = i < n - 1 ? i + 1 : n - 1;
          const dxScale = i > 0 && i < n - 1 ? inv2H : invH;

          const idx = cIdx(i, j, k);
          const gx = (wMag[cIdx(ip, j, k)] - wMag[cIdx(im, j, k)]) * dxScale;
          const gy = (wMag[cIdx(i, jp, k)] - wMag[cIdx(i, jm, k)]) * dyScale;
          const gz = (wMag[cIdx(i, j, kp)] - wMag[cIdx(i, j, km)]) * dzScale;
          const gLen = Math.hypot(gx, gy, gz) + VORTICITY_EPS_DENOM;

          const nx = gx / gLen;
          const ny = gy / gLen;
          const nz = gz / gLen;

          const ox = wx[idx];
          const oy = wy[idx];
          const oz = wz[idx];

          // N × ω
          sTmp[idx] = coef * (ny * oz - nz * oy);
          sFwd[idx] = coef * (nz * ox - nx * oz);
          sBwd[idx] = coef * (nx * oy - ny * ox);
        }
      }
    }

    // Transfer cell-centered confinement forces to interior staggered faces
    for (let k = 0; k < n; k++) {
      for (let j = 0; j < n; j++) {
        const uRow = (k * n + j) * n1;
        const cRow = (k * n + j) * n;
        for (let i = 1; i < n; i++) {
          u[uRow + i] += dt * 0.5 * (sTmp[cRow + i - 1] + sTmp[cRow + i]);
        }
      }
    }

    for (let k = 0; k < n; k++) {
      for (let j = 1; j < n; j++) {
        const vRow = (k * n1 + j) * n;
        const cRow0 = (k * n + (j - 1)) * n;
        const cRow1 = cRow0 + n;
        for (let i = 0; i < n; i++) {
          v[vRow + i] += dt * 0.5 * (sFwd[cRow0 + i] + sFwd[cRow1 + i]);
        }
      }
    }

    for (let k = 1; k < n; k++) {
      for (let j = 0; j < n; j++) {
        const wRow = (k * n + j) * n;
        const cRow0 = ((k - 1) * n + j) * n;
        const cRow1 = cRow0 + n2;
        for (let i = 0; i < n; i++) {
          w[wRow + i] += dt * 0.5 * (sBwd[cRow0 + i] + sBwd[cRow1 + i]);
        }
      }
    }
  }

  function diffuseVelocity(dt: number): void {
    const alpha = Math.min(MAX_DIFFUSION_ALPHA, viscosity * dt * invH * invH);
    if (alpha <= 0) return;
    const center = 1 - 6 * alpha;

    // Diffuse u
    uTmp.fill(0);
    for (let k = 0; k < n; k++) {
      const km = k > 0 ? k - 1 : 0;
      const kp = k < n - 1 ? k + 1 : n - 1;
      for (let j = 0; j < n; j++) {
        const jm = j > 0 ? j - 1 : 0;
        const jp = j < n - 1 ? j + 1 : n - 1;
        for (let i = 1; i < n; i++) {
          const idx = uIdx(i, j, k);
          const sum =
            u[uIdx(i - 1, j, k)] +
            u[uIdx(i + 1, j, k)] +
            u[uIdx(i, jm, k)] +
            u[uIdx(i, jp, k)] +
            u[uIdx(i, j, km)] +
            u[uIdx(i, j, kp)];
          uTmp[idx] = center * u[idx] + alpha * sum;
        }
      }
    }

    // Diffuse v
    vTmp.fill(0);
    for (let k = 0; k < n; k++) {
      const km = k > 0 ? k - 1 : 0;
      const kp = k < n - 1 ? k + 1 : n - 1;
      for (let j = 1; j < n; j++) {
        for (let i = 0; i < n; i++) {
          const im = i > 0 ? i - 1 : 0;
          const ip = i < n - 1 ? i + 1 : n - 1;
          const idx = vIdx(i, j, k);
          const sum =
            v[vIdx(im, j, k)] +
            v[vIdx(ip, j, k)] +
            v[vIdx(i, j - 1, k)] +
            v[vIdx(i, j + 1, k)] +
            v[vIdx(i, j, km)] +
            v[vIdx(i, j, kp)];
          vTmp[idx] = center * v[idx] + alpha * sum;
        }
      }
    }

    // Diffuse w
    wTmp.fill(0);
    for (let k = 1; k < n; k++) {
      for (let j = 0; j < n; j++) {
        const jm = j > 0 ? j - 1 : 0;
        const jp = j < n - 1 ? j + 1 : n - 1;
        for (let i = 0; i < n; i++) {
          const im = i > 0 ? i - 1 : 0;
          const ip = i < n - 1 ? i + 1 : n - 1;
          const idx = wIdx(i, j, k);
          const sum =
            w[wIdx(im, j, k)] +
            w[wIdx(ip, j, k)] +
            w[wIdx(i, jm, k)] +
            w[wIdx(i, jp, k)] +
            w[wIdx(i, j, k - 1)] +
            w[wIdx(i, j, k + 1)];
          wTmp[idx] = center * w[idx] + alpha * sum;
        }
      }
    }

    let swap = u; u = uTmp; uTmp = swap;
    swap = v; v = vTmp; vTmp = swap;
    swap = w; w = wTmp; wTmp = swap;
  }

  function enforceBoundaries(): void {
    // Wall-normal velocities = 0 on all 6 faces of [-1, 1]³
    for (let k = 0; k < n; k++) {
      for (let j = 0; j < n; j++) {
        const row = (k * n + j) * n1;
        u[row] = 0;
        u[row + n] = 0;
      }
    }

    for (let k = 0; k < n; k++) {
      const slice = k * n1 * n;
      const top = slice + n * n;
      for (let i = 0; i < n; i++) {
        v[slice + i] = 0;
        v[top + i] = 0;
      }
    }

    const backSlice = n * n2;
    for (let i = 0; i < n2; i++) {
      w[i] = 0;
      w[backSlice + i] = 0;
    }
  }

  function clampVelocityCFL(dt: number): void {
    const maxV = CFL_FACTOR * h / dt;
    const minV = -maxV;
    for (let i = 0; i < uCount; i++) {
      const val = u[i];
      if (val > maxV) u[i] = maxV;
      else if (val < minV) u[i] = minV;
    }
    for (let i = 0; i < vCount; i++) {
      const val = v[i];
      if (val > maxV) v[i] = maxV;
      else if (val < minV) v[i] = minV;
    }
    for (let i = 0; i < wCount; i++) {
      const val = w[i];
      if (val > maxV) w[i] = maxV;
      else if (val < minV) w[i] = minV;
    }
  }

  function advectVelocityRK2(dt: number): void {
    const halfDt = 0.5 * dt;

    // Advect u on interior faces
    uTmp.fill(0);
    for (let k = 0; k < n; k++) {
      const z = -1 + (k + 0.5) * h;
      for (let j = 0; j < n; j++) {
        const y = -1 + (j + 0.5) * h;
        const row = (k * n + j) * n1;
        for (let i = 1; i < n; i++) {
          const x = -1 + i * h;
          sampleVel(x, y, z);
          const mx = clamp(x - halfDt * velX, -1, 1);
          const my = clamp(y - halfDt * velY, -1, 1);
          const mz = clamp(z - halfDt * velZ, -1, 1);
          sampleVel(mx, my, mz);
          const bx = clamp(x - dt * velX, -1, 1);
          const by = clamp(y - dt * velY, -1, 1);
          const bz = clamp(z - dt * velZ, -1, 1);
          uTmp[row + i] = sampleU(u, bx, by, bz);
        }
      }
    }

    // Advect v on interior faces
    vTmp.fill(0);
    for (let k = 0; k < n; k++) {
      const z = -1 + (k + 0.5) * h;
      for (let j = 1; j < n; j++) {
        const y = -1 + j * h;
        const row = (k * n1 + j) * n;
        for (let i = 0; i < n; i++) {
          const x = -1 + (i + 0.5) * h;
          sampleVel(x, y, z);
          const mx = clamp(x - halfDt * velX, -1, 1);
          const my = clamp(y - halfDt * velY, -1, 1);
          const mz = clamp(z - halfDt * velZ, -1, 1);
          sampleVel(mx, my, mz);
          const bx = clamp(x - dt * velX, -1, 1);
          const by = clamp(y - dt * velY, -1, 1);
          const bz = clamp(z - dt * velZ, -1, 1);
          vTmp[row + i] = sampleV(v, bx, by, bz);
        }
      }
    }

    // Advect w on interior faces
    wTmp.fill(0);
    for (let k = 1; k < n; k++) {
      const z = -1 + k * h;
      for (let j = 0; j < n; j++) {
        const y = -1 + (j + 0.5) * h;
        const row = (k * n + j) * n;
        for (let i = 0; i < n; i++) {
          const x = -1 + (i + 0.5) * h;
          sampleVel(x, y, z);
          const mx = clamp(x - halfDt * velX, -1, 1);
          const my = clamp(y - halfDt * velY, -1, 1);
          const mz = clamp(z - halfDt * velZ, -1, 1);
          sampleVel(mx, my, mz);
          const bx = clamp(x - dt * velX, -1, 1);
          const by = clamp(y - dt * velY, -1, 1);
          const bz = clamp(z - dt * velZ, -1, 1);
          wTmp[row + i] = sampleW(w, bx, by, bz);
        }
      }
    }

    let swap = u; u = uTmp; uTmp = swap;
    swap = v; v = vTmp; vTmp = swap;
    swap = w; w = wTmp; wTmp = swap;

    enforceBoundaries();
    clampVelocityCFL(dt);
  }

  function computeDivergence(): void {
    for (let k = 0; k < n; k++) {
      for (let j = 0; j < n; j++) {
        const cRow = (k * n + j) * n;
        const uRow = (k * n + j) * n1;
        const vRow = (k * n1 + j) * n;
        const wRow = cRow;
        for (let i = 0; i < n; i++) {
          const du = u[uRow + i + 1] - u[uRow + i];
          const dv = v[vRow + n + i] - v[vRow + i];
          const dw = w[wRow + n2 + i] - w[wRow + i];
          div[cRow + i] = (du + dv + dw) * invH;
        }
      }
    }
  }

  function projectPressure(dt: number): void {
    enforceBoundaries();
    computeDivergence();

    // Solve ∇²p = div / dt with Neumann BCs (clamped neighbors) using Red-Black SOR
    const rhsScale = (h * h) / dt;
    const oneMinusOmega = 1 - sorOmega;
    const inv6 = 1 / 6;

    for (let iter = 0; iter < pressureIterations; iter++) {
      for (let color = 0; color < 2; color++) {
        for (let k = 0; k < n; k++) {
          const km = k > 0 ? k - 1 : 0;
          const kp = k < n - 1 ? k + 1 : n - 1;
          for (let j = 0; j < n; j++) {
            const jm = j > 0 ? j - 1 : 0;
            const jp = j < n - 1 ? j + 1 : n - 1;
            const iStart = (k + j + color) & 1;
            for (let i = iStart; i < n; i += 2) {
              const im = i > 0 ? i - 1 : 0;
              const ip = i < n - 1 ? i + 1 : n - 1;
              const idx = cIdx(i, j, k);
              const neighborSum =
                p[cIdx(im, j, k)] +
                p[cIdx(ip, j, k)] +
                p[cIdx(i, jm, k)] +
                p[cIdx(i, jp, k)] +
                p[cIdx(i, j, km)] +
                p[cIdx(i, j, kp)];
              const pGs = (neighborSum - rhsScale * div[idx]) * inv6;
              p[idx] = oneMinusOmega * p[idx] + sorOmega * pGs;
            }
          }
        }
      }
    }

    // Remove constant nullspace drift from warm-started pressure field
    let pSum = 0;
    for (let i = 0; i < cellCount; i++) pSum += p[i];
    const pMean = pSum / cellCount;
    for (let i = 0; i < cellCount; i++) p[i] -= pMean;

    // Subtract pressure gradient: u -= (dt / h) * ∇p
    const gradScale = dt * invH;
    for (let k = 0; k < n; k++) {
      for (let j = 0; j < n; j++) {
        const uRow = (k * n + j) * n1;
        const cRow = (k * n + j) * n;
        for (let i = 1; i < n; i++) {
          u[uRow + i] -= gradScale * (p[cRow + i] - p[cRow + i - 1]);
        }
      }
    }

    for (let k = 0; k < n; k++) {
      for (let j = 1; j < n; j++) {
        const vRow = (k * n1 + j) * n;
        const cRow0 = (k * n + (j - 1)) * n;
        const cRow1 = cRow0 + n;
        for (let i = 0; i < n; i++) {
          v[vRow + i] -= gradScale * (p[cRow1 + i] - p[cRow0 + i]);
        }
      }
    }

    for (let k = 1; k < n; k++) {
      for (let j = 0; j < n; j++) {
        const wRow = (k * n + j) * n;
        const cRow0 = ((k - 1) * n + j) * n;
        const cRow1 = cRow0 + n2;
        for (let i = 0; i < n; i++) {
          w[wRow + i] -= gradScale * (p[cRow1 + i] - p[cRow0 + i]);
        }
      }
    }

    enforceBoundaries();
    computeDivergence();
  }

  function advectScalar(
    field: Float32Array<ArrayBuffer>,
    dt: number,
    minClamp: number,
    maxClamp: number
  ): Float32Array<ArrayBuffer> {
    const halfDt = 0.5 * dt;

    if (!useMacCormack) {
      // Standard RK2 semi-Lagrangian fallback
      for (let k = 0; k < n; k++) {
        const z = -1 + (k + 0.5) * h;
        for (let j = 0; j < n; j++) {
          const y = -1 + (j + 0.5) * h;
          const row = (k * n + j) * n;
          for (let i = 0; i < n; i++) {
            const x = -1 + (i + 0.5) * h;
            sampleVel(x, y, z);
            const mx = clamp(x - halfDt * velX, -1, 1);
            const my = clamp(y - halfDt * velY, -1, 1);
            const mz = clamp(z - halfDt * velZ, -1, 1);
            sampleVel(mx, my, mz);
            const bx = clamp(x - dt * velX, -1, 1);
            const by = clamp(y - dt * velY, -1, 1);
            const bz = clamp(z - dt * velZ, -1, 1);
            sTmp[row + i] = clamp(sampleCell(field, bx, by, bz), minClamp, maxClamp);
          }
        }
      }
      const next = sTmp;
      sTmp = field;
      return next;
    }

    // 1. Forward semi-Lagrangian RK2 pass: field -> sFwd
    for (let k = 0; k < n; k++) {
      const z = -1 + (k + 0.5) * h;
      for (let j = 0; j < n; j++) {
        const y = -1 + (j + 0.5) * h;
        const row = (k * n + j) * n;
        for (let i = 0; i < n; i++) {
          const x = -1 + (i + 0.5) * h;
          sampleVel(x, y, z);
          const mx = clamp(x - halfDt * velX, -1, 1);
          const my = clamp(y - halfDt * velY, -1, 1);
          const mz = clamp(z - halfDt * velZ, -1, 1);
          sampleVel(mx, my, mz);
          const bx = clamp(x - dt * velX, -1, 1);
          const by = clamp(y - dt * velY, -1, 1);
          const bz = clamp(z - dt * velZ, -1, 1);
          sFwd[row + i] = sampleCell(field, bx, by, bz);
        }
      }
    }

    // 2. Backward semi-Lagrangian RK2 pass: sFwd -> sBwd
    for (let k = 0; k < n; k++) {
      const z = -1 + (k + 0.5) * h;
      for (let j = 0; j < n; j++) {
        const y = -1 + (j + 0.5) * h;
        const row = (k * n + j) * n;
        for (let i = 0; i < n; i++) {
          const x = -1 + (i + 0.5) * h;
          sampleVel(x, y, z);
          const mx = clamp(x + halfDt * velX, -1, 1);
          const my = clamp(y + halfDt * velY, -1, 1);
          const mz = clamp(z + halfDt * velZ, -1, 1);
          sampleVel(mx, my, mz);
          const fx = clamp(x + dt * velX, -1, 1);
          const fy = clamp(y + dt * velY, -1, 1);
          const fz = clamp(z + dt * velZ, -1, 1);
          sBwd[row + i] = sampleCell(sFwd, fx, fy, fz);
        }
      }
    }

    // 3. MacCormack error correction clamped to min/max of 8 source trilinear neighbors
    for (let k = 0; k < n; k++) {
      const z = -1 + (k + 0.5) * h;
      for (let j = 0; j < n; j++) {
        const y = -1 + (j + 0.5) * h;
        const row = (k * n + j) * n;
        for (let i = 0; i < n; i++) {
          const x = -1 + (i + 0.5) * h;
          const idx = row + i;

          sampleVel(x, y, z);
          const mx = clamp(x - halfDt * velX, -1, 1);
          const my = clamp(y - halfDt * velY, -1, 1);
          const mz = clamp(z - halfDt * velZ, -1, 1);
          sampleVel(mx, my, mz);
          const bx = clamp(x - dt * velX, -1, 1);
          const by = clamp(y - dt * velY, -1, 1);
          const bz = clamp(z - dt * velZ, -1, 1);

          // Populate sampMin / sampMax from the 8 source neighbors at departure point
          sampleCellWithBounds(field, bx, by, bz);

          const corrected = sFwd[idx] + 0.5 * (field[idx] - sBwd[idx]);
          sTmp[idx] = clamp(clamp(corrected, sampMin, sampMax), minClamp, maxClamp);
        }
      }
    }

    const next = sTmp;
    sTmp = field;
    return next;
  }

  function diffuseAndDecayScalar(
    field: Float32Array<ArrayBuffer>,
    kappa: number,
    decay: number,
    dt: number,
    minClamp: number,
    maxClamp: number
  ): Float32Array<ArrayBuffer> {
    const alpha = Math.min(MAX_DIFFUSION_ALPHA, kappa * dt * invH * invH);
    const center = 1 - 6 * alpha;
    const decayFactor = Math.exp(-decay * dt);

    for (let k = 0; k < n; k++) {
      const km = k > 0 ? k - 1 : 0;
      const kp = k < n - 1 ? k + 1 : n - 1;
      for (let j = 0; j < n; j++) {
        const jm = j > 0 ? j - 1 : 0;
        const jp = j < n - 1 ? j + 1 : n - 1;
        for (let i = 0; i < n; i++) {
          const im = i > 0 ? i - 1 : 0;
          const ip = i < n - 1 ? i + 1 : n - 1;
          const idx = cIdx(i, j, k);
          const sum =
            field[cIdx(im, j, k)] +
            field[cIdx(ip, j, k)] +
            field[cIdx(i, jm, k)] +
            field[cIdx(i, jp, k)] +
            field[cIdx(i, j, km)] +
            field[cIdx(i, j, kp)];
          const val = (center * field[idx] + alpha * sum) * decayFactor;
          sTmp[idx] = clamp(val, minClamp, maxClamp);
        }
      }
    }

    const next = sTmp;
    sTmp = field;
    return next;
  }

  function stepSub(dt: number): void {
    // 1. External forces: Boussinesq buoyancy, radial containment, swirl torque, rotating jets
    applyExternalForces(dt);

    // 2. Vorticity confinement to preserve crisp 3D vortex filaments
    computeVorticityAndStrain();
    applyVorticityConfinement(dt);

    // 3. Viscous diffusion
    diffuseVelocity(dt);
    enforceBoundaries();

    // 4. Semi-Lagrangian RK2 velocity advection + CFL clamp
    advectVelocityRK2(dt);

    // 5. Helmholtz-Hodge pressure projection (∇ · u = 0)
    projectPressure(dt);

    // 6. Clamped MacCormack scalar advection + diffusion & cooling/decay
    c = advectScalar(c, dt, 0, 1.5);
    c = diffuseAndDecayScalar(c, diffusivityC, decayC, dt, 0, 1.5);

    T = advectScalar(T, dt, -1.5, 1.5);
    T = diffuseAndDecayScalar(T, diffusivityT, decayT, dt, -1.5, 1.5);

    // 7. Advance simulation clock and refresh derived render fields
    simTime += dt;
    computeVorticityAndStrain();
  }

  function seedInitialState(): void {
    for (let k = 0; k < n; k++) {
      const z = -1 + (k + 0.5) * h;
      for (let j = 0; j < n; j++) {
        const y = -1 + (j + 0.5) * h;
        const row = (k * n + j) * n;
        for (let i = 0; i < n; i++) {
          const x = -1 + (i + 0.5) * h;
          const r2 = x * x + y * y + z * z;
          const envelope = Math.exp(-r2 * 4.2);
          const idx = row + i;
          c[idx] = 0.55 * envelope;
          T[idx] = 0.45 * envelope * Math.sin(2.8 * x - 1.6 * y + 1.9 * z);
        }
      }
    }
  }

  function reset(warmupSteps = defaultWarmupSteps): void {
    u.fill(0);
    v.fill(0);
    w.fill(0);
    uTmp.fill(0);
    vTmp.fill(0);
    wTmp.fill(0);
    c.fill(0);
    T.fill(0);
    p.fill(0);
    div.fill(0);
    wx.fill(0);
    wy.fill(0);
    wz.fill(0);
    wMag.fill(0);
    speed.fill(0);
    strain.fill(0);
    sTmp.fill(0);
    sFwd.fill(0);
    sBwd.fill(0);
    simTime = 0;

    seedInitialState();

    const steps = Math.max(0, Math.round(warmupSteps));
    for (let i = 0; i < steps; i++) {
      stepSub(FIXED_DT);
    }
    if (steps === 0) {
      computeDivergence();
      computeVorticityAndStrain();
    }
  }

  function step(dt = FALLBACK_DT): void {
    // Resilient time clamping: never reset to black on loop wrap or tab suspension
    let remaining = !Number.isFinite(dt) || dt <= 0 || dt > MAX_VALID_DT ? FALLBACK_DT : dt;
    let count = 0;
    while (remaining > 1e-6 && count < MAX_SUBSTEPS) {
      const subDt = remaining > FIXED_DT ? FIXED_DT : remaining;
      stepSub(subDt);
      remaining -= subDt;
      count += 1;
    }
  }

  function packField(out: Uint8Array): void {
    // z-major, y-middle, x-minor order: idx = (k * n + j) * n + i, offset = idx * 4
    // R = c, G = |ω| / vorticityScale, B = 0.5 + 0.5 * clamp(T, -1, 1), A = |u| / uScale
    for (let idx = 0; idx < cellCount; idx++) {
      const o = idx * 4;
      const tClamped = T[idx] < -1 ? -1 : T[idx] > 1 ? 1 : T[idx];
      out[o] = toByte(c[idx]);
      out[o + 1] = toByte(wMag[idx] * invVortScale);
      out[o + 2] = toByte(0.5 + 0.5 * tClamped);
      out[o + 3] = toByte(speed[idx] * invUScale);
    }
  }

  function packVelocity(out: Uint8Array): void {
    // z-major, y-middle, x-minor order: idx = (k * n + j) * n + i, offset = idx * 4
    // R/G/B = 0.5 + 0.5 * u / uScale, A = strain / strainScale
    const halfInvU = 0.5 * invUScale;
    for (let k = 0; k < n; k++) {
      for (let j = 0; j < n; j++) {
        const cRow = (k * n + j) * n;
        const uRow = (k * n + j) * n1;
        const vRow = (k * n1 + j) * n;
        const wRow = cRow;
        for (let i = 0; i < n; i++) {
          const idx = cRow + i;
          const o = idx * 4;
          const ux = 0.5 * (u[uRow + i] + u[uRow + i + 1]);
          const uy = 0.5 * (v[vRow + i] + v[vRow + n + i]);
          const uz = 0.5 * (w[wRow + i] + w[wRow + n2 + i]);
          out[o] = toByte(0.5 + ux * halfInvU);
          out[o + 1] = toByte(0.5 + uy * halfInvU);
          out[o + 2] = toByte(0.5 + uz * halfInvU);
          out[o + 3] = toByte(strain[idx] * invStrainScale);
        }
      }
    }
  }

  function velocityAt(
    x: number,
    y: number,
    z: number,
    out: [number, number, number]
  ): [number, number, number] {
    out[0] = sampleU(u, x, y, z);
    out[1] = sampleV(v, x, y, z);
    out[2] = sampleW(w, x, y, z);
    return out;
  }

  function sampleAt(
    x: number,
    y: number,
    z: number,
    out: [number, number, number, number]
  ): [number, number, number, number] {
    out[0] = sampleCell(c, x, y, z);
    out[1] = sampleCell(wMag, x, y, z);
    out[2] = sampleCell(T, x, y, z);
    out[3] = sampleCell(speed, x, y, z);
    return out;
  }

  function computeFluidMetrics(out?: FluidMetrics): FluidMetrics {
    const target = out ?? metricsCache;
    let maxDiv = 0;
    let sumDiv = 0;
    let keSum = 0;
    let ensSum = 0;
    let maxSpd = 0;
    let sumC = 0;

    for (let i = 0; i < cellCount; i++) {
      const ad = div[i] < 0 ? -div[i] : div[i];
      if (ad > maxDiv) maxDiv = ad;
      sumDiv += ad;

      const s = speed[i];
      if (s > maxSpd) maxSpd = s;
      keSum += s * s;

      const om = wMag[i];
      ensSum += om * om;

      sumC += c[i];
    }

    target.maxDivergence = maxDiv;
    target.meanDivergence = sumDiv / cellCount;
    target.kineticEnergy = 0.5 * keSum * cellVolume;
    target.enstrophy = 0.5 * ensSum * cellVolume;
    target.maxSpeed = maxSpd;
    target.meanConcentration = sumC / cellCount;
    target.simTime = simTime;
    return target;
  }

  // Warm up immediately so the first rendered frame is already a living 3D fluid
  reset(defaultWarmupSteps);

  return {
    n,
    uScale,
    vorticityScale,
    get simTime() {
      return simTime;
    },
    reset,
    step,
    packField,
    packVelocity,
    velocityAt,
    sampleAt,
    computeFluidMetrics,
  };
}
