import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sweptRibbon } from './fluid';

const TAU = 2 * Math.PI;
const CUBE = [[0,0,0],[1,0,0],[0,1,0],[0,0,1],[1,1,0],[1,0,1],[0,1,1],[1,1,1]] as const;
// Six Freudenthal simplices: neighboring cells split their shared faces identically.
const TETS = [[0,1,4,7],[0,1,5,7],[0,2,4,7],[0,2,6,7],[0,3,5,7],[0,3,6,7]] as const;
const implicitCache = new Map<string, BufferGeometry>();

const blendMax=(a:number,b:number,k:number)=>{
  const t=Math.max(0,k-Math.abs(a-b))/k;
  return Math.max(a,b)+.25*k*t*t;
};

function field(x: number, y: number, z: number, schwarz: boolean): number {
  const pitch = schwarz ? -.17 : .19;
  x -= pitch * y;
  z += .14 * y;
  const env = (Math.abs(x) / (schwarz ? .80 : .77)) ** 1.34 + (Math.abs(y) / 1.39) ** 1.43 + (z / .57) ** 2 - 1;
  const through = ((x - .035 * Math.sin(3 * y)) / .23) ** 2 + ((y - .015) / .48) ** 2 - 1;
  const scale = schwarz ? 3.72 : 4.05;
  const a=scale*x+.40,b=scale*y-.27,c=scale*z+.62;
  const v = schwarz ? Math.cos(a) + Math.cos(b) + Math.cos(c)
    : Math.sin(a) * Math.cos(b) + Math.sin(b) * Math.cos(c) + Math.sin(c) * Math.cos(a);
  // Thick nodal approximations, not exact minimal surfaces. The bore is
  // subtracted from the solid geometry and always open down the local Z axis.
  return blendMax(blendMax(env,-through,.16), Math.abs(v)-(schwarz?.75:.61),.21);
}

function extract(nx: number, schwarz: boolean, cap: number): BufferGeometry | undefined {
  const ny = Math.round(nx * 1.46), nz = Math.round(nx * .85), total = nx * ny * nz;
  const xs = Float64Array.from({ length: nx }, (_, i) => -1.12 + 2.24 * i / (nx - 1) + .002);
  const ys = Float64Array.from({ length: ny }, (_, i) => -1.55 + 3.10 * i / (ny - 1) + .002);
  const zs = Float64Array.from({ length: nz }, (_, i) => -.86 + 1.72 * i / (nz - 1) + .002);
  const at = (i: number, j: number, k: number) => (i * ny + j) * nz + k;
  const values = new Float64Array(total);
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      for (let k = 0; k < nz; k++) values[at(i,j,k)] = field(xs[i], ys[j], zs[k], schwarz);
    }
  }
  const vertices: number[] = [], faces: number[] = [];
  const welded = new Map<number, number>();
  const offsets = CUBE.map(([a,b,c]) => at(a,b,c));
  for (let i = 0; i < nx - 1; i++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let k = 0; k < nz - 1; k++) {
        const base = at(i,j,k);
        const firstInside = values[base] < 0;
        let mixed = false;
        for (let t = 1; t < 8 && !mixed; t++) mixed = (values[base+offsets[t]] < 0) !== firstInside;
        if (!mixed) continue;
        const ids = offsets.map((offset) => base + offset);
        const v = ids.map((id) => values[id]);
        const points = CUBE.map(([a,b,c]) => [xs[i + a], ys[j + b], zs[k + c]]);
        const vertexOf = (a: number, b: number) => {
          const lo = Math.min(ids[a], ids[b]), hi = Math.max(ids[a], ids[b]);
          const key = lo * total + hi;
          const known = welded.get(key);
          if (known !== undefined) return known;
          const t = Math.max(.0005,Math.min(.9995,v[a] / (v[a] - v[b]))), p = points[a], q = points[b];
          const index = vertices.length / 3;
          for (let d = 0; d < 3; d++) vertices.push(p[d] + (q[d] - p[d]) * t);
          welded.set(key, index);
          return index;
        };
        for (const tet of TETS) {
          const inside = tet.filter((t) => v[t] < 0), outside = tet.filter((t) => v[t] >= 0);
          if (!inside.length || !outside.length) continue;
          const a = points[inside[0]], b = points[outside[0]];
          const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
          const tri = (i0: number, i1: number, i2: number) => {
            const p = i0*3, q = i1*3, r = i2*3;
            const ux = vertices[q] - vertices[p], uy = vertices[q+1] - vertices[p+1], uz = vertices[q+2] - vertices[p+2];
            const vx = vertices[r] - vertices[p], vy = vertices[r+1] - vertices[p+1], vz = vertices[r+2] - vertices[p+2];
            if ((uy*vz-uz*vy)*dx + (uz*vx-ux*vz)*dy + (ux*vy-uy*vx)*dz > 0) faces.push(i0,i1,i2);
            else faces.push(i0,i2,i1);
          };
          if (inside.length === 1) tri(vertexOf(inside[0], outside[0]), vertexOf(inside[0], outside[1]), vertexOf(inside[0], outside[2]));
          else if (outside.length === 1) tri(vertexOf(inside[0], outside[0]), vertexOf(inside[1], outside[0]), vertexOf(inside[2], outside[0]));
          else {
            const a = vertexOf(inside[0], outside[0]), b = vertexOf(inside[0], outside[1]);
            const c = vertexOf(inside[1], outside[0]), d = vertexOf(inside[1], outside[1]);
            tri(a,b,d); tri(a,d,c);
          }
          // Never truncate at the budget: that would leave a missing surface.
          if (faces.length > cap * 3) return undefined;
        }
      }
    }
  }
  if (!faces.length) return undefined;

  // The small disconnected fragments near the envelope rim read as dust,
  // not architecture. Keep the largest connected mesh and its complete faces.
  const size = new Int32Array(vertices.length / 3).fill(1);
  const root = Int32Array.from(size, (_, i) => i);
  const find = (i: number) => {
    while (root[i] !== i) { root[i] = root[root[i]]; i = root[i]; }
    return i;
  };
  const union = (a: number, b: number) => {
    a = find(a); b = find(b);
    if (a === b) return;
    if (size[a] < size[b]) { const swap = a; a = b; b = swap; }
    root[b] = a;
    size[a] += size[b];
  };
  for (let i = 0; i < faces.length; i += 3) { union(faces[i],faces[i+1]); union(faces[i],faces[i+2]); }
  let biggest = 0;
  for (let i = 1; i < root.length; i++) if (root[i] === i && size[i] > size[biggest]) biggest = i;
  const lookup = new Map<number, number>();
  const points: number[] = [], uv: number[] = [], ids: number[] = [];
  for (let i = 0; i < faces.length; i += 3) {
    if (find(faces[i]) !== biggest) continue;
    for (let j = 0; j < 3; j++) {
      const o = faces[i+j];
      let ix = lookup.get(o);
      if (ix === undefined) {
        ix = points.length / 3;
        points.push(vertices[3*o], vertices[3*o+1], vertices[3*o+2]);
        uv.push(.5 + vertices[3*o] * .45, .5 + vertices[3*o+1] / 2.9);
        lookup.set(o, ix);
      }
      ids.push(ix);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(points, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(ids);
  const normal:number[]=[];
  // Use the central-difference gradient of the implicit field, rather
  // than face-weighting tetrahedra of very unequal areas near the rim.
  const step = .004;
  for(let i=0;i<points.length;i+=3){
    const [x,y,z]=[points[i],points[i+1],points[i+2]];
    const sx=field(x+step,y,z,schwarz)-field(x-step,y,z,schwarz);
    const sy=field(x,y+step,z,schwarz)-field(x,y-step,z,schwarz);
    const sz=field(x,y,z+step,schwarz)-field(x,y,z-step,schwarz);
    const l=Math.hypot(sx,sy,sz);
    if(l>1e-9)normal.push(sx/l,sy/l,sz/l);
    else normal.push(0,1,0);
  }
  g.setAttribute('normal',new Float32BufferAttribute(normal,3));
  g.computeBoundingSphere();
  return g;
}

function implicit(schwarz: boolean, q: number): BufferGeometry | undefined {
  const mobile = q < .5;
  const key = `${schwarz}/${mobile}`;
  const cached = implicitCache.get(key);
  if (cached) return cached.clone();
  const cap = mobile ? 14_000 : 24_000;
  for (const n of mobile ? [24, 21, 18] : [33, 28, 23]) {
    const body = extract(n, schwarz, cap);
    if (body) {
      // CPU-only cache. Only clones are passed to a renderer or disposed by it.
      implicitCache.set(key, body);
      return body.clone();
    }
  }
  return undefined;
}

function contour(q: number, pitch: number, xScale: number, yScale: number, depth: number, thickness: number): BufferGeometry {
  return sweptRibbon((t) => {
    const a = TAU * t, x = Math.cos(a), y = Math.sin(a);
    const r = (Math.abs(x/xScale)**1.18 + Math.abs(y/yScale)**1.18) ** (-1/1.18);
    return new Vector3(x*r + pitch*y*r, y*r, depth - .105*y*r + .045*Math.cos(2*a));
  }, (t) => {
    const a = TAU*t;
    return { width: thickness, depth: thickness * .72, guide: new Vector3(Math.cos(a),Math.sin(a),.15) };
  }, q < .5 ? 64 : 88, q < .5 ? 6 : 9, true);
}

type Pt = readonly [x: number,y: number];
const OUTLINE: Pt[] = [[0,-1.36],[.34,-.82],[.75,0],[.44,.70],[0,1.37],[-.50,.74],[-.77,.04],[-.38,-.76]];

/** Clip one convex polygon to an exact planar half-space. */
function clip(poly: Pt[], a: number, b: number, c: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i+1)%poly.length];
    const u = a*p[0] + b*p[1] - c, v = a*q[0] + b*q[1] - c;
    if (u <= 0) out.push(p);
    if ((u <= 0) !== (v <= 0)) {
      const f = u / (u - v);
      out.push([p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f]);
    }
  }
  return out;
}

function notch(p: Pt, q: Pt): [Pt, Pt][] {
  const dx = (q[0] - p[0]) / .255, dy = (q[1] - p[1]) / .50;
  const x = p[0] / .255, y = p[1] / .50;
  const a = dx*dx + dy*dy, b = 2*(x*dx+y*dy), c = x*x + y*y - 1;
  if (a < .00001) return [];
  const disc = b*b - 4*a*c;
  if (disc <= 0) return [[p,q]];
  const lo = (-b - Math.sqrt(disc))/(2*a), hi = (-b + Math.sqrt(disc))/(2*a);
  if (lo > 1 || hi < 0) return [[p,q]];
  const at = (t: number): Pt => [p[0] + (q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
  const result: [Pt, Pt][] = [];
  if (lo > .02) result.push([p,at(lo)]);
  if (hi < .98) result.push([at(hi),q]);
  return result;
}

function cage(q: number, dense: boolean): BufferGeometry | undefined {
  const pitch = dense ? .12 : -.16;
  const points: Pt[] = [];
  for (let i = 0; i < (dense ? 16 : 11); i++) {
    const y = -1.10 + 2.19 * ((i + .5) / (dense ? 16 : 11));
    const width = .63 * (1 - .66*Math.abs(y));
    points.push([width*(i%2 === 0 ? -1 : 1)*(.52+.42*Math.abs(Math.sin(i*6.34))), y]);
    if (i % 3 === 1) points.push([-width*.46*Math.sign(points[points.length - 1][0]), y + .08]);
  }
  const passed = new Set<string>();
  const rods: BufferGeometry[] = [];
  const position = (p: Pt, side: number) => {
    const depth = .08 + .235 * Math.max(0,1-(p[0]/.82)**2-(p[1]/1.43)**2);
    return new Vector3(p[0]+pitch*p[1], p[1], side*depth - .13*p[1]);
  };
  const add = (a: Vector3,b: Vector3, r: number) => {
    if (a.distanceToSquared(b) < .008) return;
    const direction = b.clone().sub(a).normalize();
    const guide = Math.abs(direction.z) > .85 ? new Vector3(1,0,0) : new Vector3(0,0,1);
    rods.push(sweptRibbon((t) => a.clone().lerp(b,t), () => ({ width:r, depth:r, guide }), 1, q < .5 ? 5 : 8));
  };
  const key = (p: Pt) => `${Math.round(10000*p[0])}/${Math.round(10000*p[1])}`;
  for (let i = 0; i < points.length; i++) {
    let cell = OUTLINE;
    const p = points[i];
    for (let j = 0; j < points.length && cell.length; j++) {
      if (j === i) continue;
      const z = points[j];
      cell = clip(cell, 2*(z[0]-p[0]), 2*(z[1]-p[1]), z[0]**2+z[1]**2-p[0]**2-p[1]**2);
    }
    for (let v = 0; v < cell.length; v++) {
      const a = cell[v],b = cell[(v+1)%cell.length];
      const k = [key(a),key(b)].sort().join('-');
      if (passed.has(k)) continue;
      passed.add(k);
      for (const [x,y] of notch(a,b)) {
        for (const side of [-1,1]) add(position(x,side),position(y,side),dense ? .021 : .030);
      }
      if (v === i % cell.length && (a[0]/.255)**2+(a[1]/.50)**2 > 1.12) add(position(a,-1),position(a,1),dense ? .026 : .036);
    }
  }
  if (!rods.length) return undefined;
  const g = mergeGeometries(rods);
  rods.forEach((rod) => rod.dispose());
  g.computeBoundingSphere();
  return g;
}

export function topology(index: number, q: number): BufferGeometry[] {
  const state = index >= 8 ? index - 8 : index;
  if (state <= 1) {
    const schwarz = state === 1;
    const g = implicit(schwarz,q);
    const pitch = schwarz ? -.17 : .19;
    const rim = contour(q, pitch, .269, .518, .19, .029);
    const frame = contour(q, pitch, schwarz ? .77 : .735, 1.37, -.035, .032);
    return g ? [g,rim,frame] : [frame,rim];
  }
  const dense = state === 3;
  const pitch = dense ? .12 : -.16;
  const g = cage(q,dense);
  const outer = contour(q,pitch,.75,1.36,0,dense ? .028 : .043);
  const apertureFront = contour(q,pitch,.263,.508,.265,dense ? .029 : .036);
  const apertureRear = contour(q,pitch,.263,.508,-.265,.024);
  return g ? [g,outer,apertureFront,apertureRear] : [outer,apertureFront,apertureRear];
}
