/**
 * Two passive tracers in a closed unit box, with prescribed (not Navier-Stokes)
 * flow. Edge potentials -> face fluxes via a discrete curl. Minmod MUSCL with
 * paired fluxes + SSP-RK2, no global dye normalization; bounded source injection
 * is applied separately. The fixed tick is independent of RAF.
 * Method references: https://doi.org/10.1017/CBO9780511791253
 * and https://doi.org/10.1137/S003614450036757X (no external code).
 */
export const INK_DT = 1 / 24;

type Dyes = [number, number];

export interface InkTransport {
  n: number;
  reset(): void;
  step(inject?: boolean): void;
  pack(data: Uint8Array): void;
  mass(): Dyes;
  /** Interpolated render-tracer velocity; not used by the conservative grid update. */
  velocityAt(x: number, y: number, z: number, out: Float32Array | number[]): void;
  maxDivergence: number;
  readonly tick: number;
}

export function createInkTransport(n: number, replenished=false): InkTransport {
  if (!Number.isInteger(n) || n < 8 || n > 48) throw new RangeError('Ink grid must be 8–48 cells per axis');
  const cells = n * n * n, h = 2 / n, m = n + 1;
  const count = cells * 2;
  const edge = (x: number, y: number, z: number) => x + m * (y + m * z);
  const voxel = (x: number, y: number, z: number) => x + n * (y + n * z);
  const ax = new Float64Array(m ** 3), ay = ax.slice(), az = ax.slice();
  type XYZ = readonly [number, number, number];
  const potential = (x: number, y: number, z: number, d: number) => {
    const local = (cx: number, cy: number, cz: number, r: number, v: XYZ, spin: XYZ) => {
      const X = x - cx, Y = y - cy, Z = z - cz;
      const g = Math.exp(-(X * X + Y * Y + Z * Z) / (r * r));
      const cross = d === 0 ? v[1] * Z - v[2] * Y : d === 1 ? v[2] * X - v[0] * Z : v[0] * Y - v[1] * X;
      return g * (0.5 * cross + spin[d]);
    };
    // This mask weights the potential, never the velocity. It vanishes exactly
    // on the box walls so their face-normal fluxes are zero.
    const w = (1 - x * x) * (1 - y * y) * (1 - z * z);
    type Ring = readonly [number, number, number, number, number];
    const ring = (cx: number, cy: number, cz: number, axis: XYZ, cfg: Ring) => {
      const [r2, radialWidth, axialWidth, force, azimuth] = cfg;
      const X = x - cx, Y = y - cy, Z = z - cz;
      const length = Math.hypot(...axis);
      const nx = axis[0] / length, ny = axis[1] / length, nz = axis[2] / length;
      const axial = X * nx + Y * ny + Z * nz;
      const radial2 = Math.max(0, X * X + Y * Y + Z * Z - axial * axial);
      const field = Math.exp(-(((radial2-r2)/radialWidth)**2)/2 - (axial/axialWidth)**2/2);
      const component = d === 0 ? ny * Z - nz * Y : d === 1 ? nz * X - nx * Z : nx * Y - ny * X;
      return field * (force * component + azimuth * (d === 0 ? nx : d === 1 ? ny : nz));
    };
    return w * (
      local(-.25, .26, -.11, .72, [.19, -1.03, .15], [.08, .03, -.16]) +
      local(.23, .17, .21, .69, [-.22, -.59, -.14], [-.10, -.03, .11]) +
      ring(-.13, .16, -.09, [.23, -.71, .48], [.122, .098, .23, .55, .11]) +
      ring(.11, -.22, .12, [-.47, -.78, -.22], [.076, .078, .24, .36, -.098]) +
      ring(-.29, -.31, -.20, [.31, -.44, .72], [.057, .066, .18, .23, .059]) +
      local(.05, -.62, -.14, .46, [.17, -.09, .24], [.095, .005, .038])
    );
  };
  for (let z = 0; z < m; z++) for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) {
    const i = edge(x, y, z);
    // Make exact wall zeros immune to the floating-point evaluation of 2/n.
    const coord = (u: number) => u === n ? 1 : -1 + u * h;
    const a = coord(x), b = coord(y), c = coord(z);
    if (x < n) ax[i] = potential(a + h / 2, b, c, 0);
    if (y < n) ay[i] = potential(a, b + h / 2, c, 1);
    if (z < n) az[i] = potential(a, b, c + h / 2, 2);
  }
  const curl = (d: number, i: number) => d === 0
    ? (az[i + m] - az[i] - ay[i + m * m] + ay[i]) / h
    : d === 1
      ? (ax[i + m * m] - ax[i] - az[i + 1] + az[i]) / h
      : (ay[i + 1] - ay[i] - ax[i + m] + ax[i]) / h;

  const up = new Int32Array(cells * 3), down = up.slice(), before = up.slice();
  const amount = new Float32Array(cells * 3), axis = new Uint8Array(cells * 3);
  const div = new Float64Array(cells), outward = div.slice();
  let faces = 0;
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = voxel(x, y, z);
    for (let d = 0; d < 3; d++) {
      const p = d === 0 ? x : d === 1 ? y : z;
      if (p === n - 1) continue;
      const stride = d === 0 ? 1 : d === 1 ? n : n * n;
      const j = i + stride;
      const f = curl(d, edge(x + (d === 0 ? 1 : 0), y + (d === 1 ? 1 : 0), z + (d === 2 ? 1 : 0)));
      const l = f >= 0 ? i : j, r = f >= 0 ? j : i;
      const k = f >= 0 ? p : p + 1, sign = f >= 0 ? 1 : -1;
      up[faces] = l * 2; down[faces] = r * 2;
      before[faces] = k - sign >= 0 && k - sign < n ? 2 * (l - sign * stride) : 2 * l;
      const lambda = Math.abs(f) * INK_DT / h;
      axis[faces] = d; amount[faces++] = lambda;
      outward[l] += lambda;
    }
  }
  let cfl = 0;
  for (const v of outward) cfl = Math.max(cfl, v);
  // A monotone slope reconstructs outflow face density <= 1.5 cell density.
  // Limit the total outgoing fraction per Euler stage; keep a margin for f32.
  const scale = Math.min(1, 0.55 / (cfl || 1));
  const velocity = new Float32Array(cells * 3);
  for (let k = 0; k < faces; k++) {
    amount[k] *= scale;
    const i = up[k] / 2, j = down[k] / 2, f = amount[k] * h / INK_DT;
    div[i] += f; div[j] -= f;
    const halfSigned = i < j ? .5 * f : -.5 * f;
    velocity[3 * i + axis[k]] += halfSigned;
    velocity[3 * j + axis[k]] += halfSigned;
  }
  let maxDivergence = 0;
  for (const v of div) maxDivergence = Math.max(maxDivergence, Math.abs(v) / h);

  const iSource: number[] = [], aSource: number[] = [], bSource: number[] = [];
  const initial = new Float32Array(count);
  const g = (v: number) => Math.exp(-v * v);
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const X = -1 + (x + .5) * h, Y = -1 + (y + .5) * h, Z = -1 + (z + .5) * h;
    const i = 2 * voxel(x, y, z);
    // Three uneven warm sheets seed one dominant scalloped downstroke.
    // The cold tracer begins later, wraps from the right behind the warm
    // front and feeds two narrow oblique depth layers, not a parallel jet.
    const r0=X+.27-.12*Math.sin(6.8*Z+5.3*Y)-.075*Math.sin(12*Z-4*Y);
    const w0=.68*g(r0/.13)*g((Y-.47-.14*Math.cos(5.8*Z))/.22)*g((Z+.06)/.43);
    const w1=.56*g((X+.43-.16*Math.sin(6*Z-4*Y))/.104)
      *g((Y-.28+.18*Math.sin(5*Z))/.205)*g((Z+.23)/.31);
    const w2=.51*g((X+.06+.17*Math.cos(7*Z+6*Y))/.098)
      *g((Y-.36+.12*Math.cos(5*Z+.8))/.205)*g((Z-.17)/.34);
    const a=1-(1-w0)*(1-w1)*(1-w2);
    const b1=.78*g((X-.27-.18*Math.sin(6*Z+5*Y))/.093)
      *g((Y-.31+.23*Math.sin(4.4*Z+1))/.231)*g((Z-.34)/.38);
    const b2=.60*g((X+.02+.17*Math.cos(6.7*Z-7.1*Y))/.078)
      *g((Y-.51+.29*Math.sin(4*Z+1))/.20)*g((Z+.37)/.34);
    const b=1-(1-b1)*(1-b2);
    const cut = Math.max(0, Math.min(1, (Math.min(1 - Math.abs(X), 1 - Math.abs(Y), 1 - Math.abs(Z))) * 7));
    const smooth = cut * cut * (3 - 2 * cut);
    initial[i] = .96 * a * smooth;
    initial[i + 1] = .19 * b * smooth;
    if (Math.max(a, b) * smooth > .006) {
      iSource.push(i); aSource.push(a * smooth); bSource.push(b * smooth);
    }
  }

  const stage = new Float32Array(count);
  let state = initial.slice(), next = new Float32Array(count), tick = 0;
  const euler = (src: Float32Array, dst: Float32Array) => {
    dst.set(src);
    for (let k = 0; k < faces; k++) {
      const i = up[k], j = down[k], p = before[k], coeff = amount[k];
      for (let c = 0; c < 2; c++) {
        const u = src[i + c], s = u - src[p + c], t = src[j + c] - u;
        const slope = s > 0 && t > 0 ? Math.min(s,t) : s < 0 && t < 0 ? Math.max(s,t) : 0;
        const flux = coeff * (u + .5 * slope);
        dst[i + c] -= flux; dst[j + c] += flux;
      }
    }
  };
  return {
    n, maxDivergence,
    get tick() { return tick; },
    reset() { state.set(initial); tick = 0; },
    velocityAt(x, y, z, out) {
      out[0] = 0; out[1] = 0; out[2] = 0;
      if (!Number.isFinite(x + y + z) || Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) > 1) return;
      const u = Math.max(0, Math.min(n - 1, (x + 1) / h - .5));
      const v = Math.max(0, Math.min(n - 1, (y + 1) / h - .5));
      const w = Math.max(0, Math.min(n - 1, (z + 1) / h - .5));
      const X = Math.floor(u), Y = Math.floor(v), Z = Math.floor(w);
      const fx = u - X, fy = v - Y, fz = w - Z;
      for (let dz = 0; dz < 2; dz++) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
        const p = (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy) * (dz ? fz : 1 - fz);
        if (p === 0) continue;
        const j = voxel(X + dx, Y + dy, Z + dz) * 3;
        out[0] += p * velocity[j]; out[1] += p * velocity[j + 1]; out[2] += p * velocity[j + 2];
      }
      // Enforce exact zero normal speed at a wall during tracer interpolation.
      out[0] *= Math.min(1, (1 - Math.abs(x)) * 2 / h);
      out[1] *= Math.min(1, (1 - Math.abs(y)) * 2 / h);
      out[2] *= Math.min(1, (1 - Math.abs(z)) * 2 / h);
    },
    step(inject = true) {
      euler(state, stage); euler(stage, next);
      for (let i = 0; i < count; i++) next[i] = .5 * (state[i] + next[i]);
      tick++;
      const time = tick * INK_DT;
      const sourceTime=replenished?time%6:time;
      const pulse = (center: number, span: number) => {
        const u = Math.max(0, 1 - Math.abs(sourceTime - center) / span);
        return u * u * (3 - 2 * u);
      };
      const slowA = 2.1 * pulse(.37,.60) + 1.55 * pulse(2.09,.43) + 1.4 * pulse(4.58,.55);
      const slowB = 2.6 * pulse(1.20,.75) + 2.25 * pulse(3.00,.64) + 1.75 * pulse(5.01,.63);
      for (let k = 0; inject && k < iSource.length; k++) {
        const i = iSource[k], a = next[i], b = next[i + 1];
        next[i] += INK_DT * slowA * aSource[k] * Math.max(0, 1 - a);
        next[i + 1] += INK_DT * slowB * bSource[k] * Math.max(0, 1 - b);
      }
      // An explicit sink belongs only to the continuously replenished
      // installation profile; closed tests retain exact mass conservation.
      if(replenished&&inject){
        const remaining=Math.exp(-INK_DT*.26);
        for(let i=0;i<count;i++)next[i]*=remaining;
      }
      const old = state; state = next; next = old;
    },
    pack(data) {
      if (data.length !== cells * 4) throw new RangeError('RGBA volume length mismatch');
      for (let i = 0; i < cells; i++) {
        data[i * 4] = Math.round(Math.min(1, Math.max(0, state[i * 2])) * 255);
        data[i * 4 + 1] = Math.round(Math.min(1, Math.max(0, state[i * 2 + 1])) * 255);
        data[i * 4 + 2] = 0; data[i * 4 + 3] = 255;
      }
    },
    mass() {
      let a = 0, b = 0;
      for (let i = 0; i < count; i += 2) { a += state[i]; b += state[i + 1]; }
      return [a * h ** 3, b * h ** 3];
    },
  };
}
