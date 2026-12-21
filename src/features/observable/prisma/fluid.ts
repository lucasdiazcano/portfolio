import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';

const TAU = 2 * Math.PI;
const Z = new Vector3(0, 0, 1);
type Center = (t: number) => Vector3;
type Section = (t: number) => { width: number; depth: number; guide?: Vector3; roll?: number };

/**
 * A solid, bevel-like elliptical sweep, not a double-sided thin plane.
 * Tube frames use the given sculpture direction rather than the camera.
 * No zero-width poles are needed; the little tips still have filled caps.
 */
export function sweptRibbon(center: Center, section: Section, n: number, sides: number, closed = false, halfTwist = false): BufferGeometry {
  const vertices: number[] = [];
  const uv: number[] = [];
  const ids: number[] = [];
  const rowCount = closed ? n : n + 1;
  for (let i = 0; i < rowCount; i++) {
    const t = i / n;
    const point = center(t);
    const after = closed ? t + .0005 : Math.min(1, t + .0005);
    const before = closed ? t - .0005 : Math.max(0, t - .0005);
    const along = center(after).sub(center(before)).normalize();
    const { width, depth, guide, roll } = section(t);
    const across = (guide ?? Z).clone();
    across.addScaledVector(along, -across.dot(along));
    if (across.lengthSq() < 1e-6) {
      across.set(1, 0, 0).addScaledVector(along, -along.x);
      if (across.lengthSq() < 1e-6) across.set(0, 1, 0).addScaledVector(along, -along.y);
    }
    across.normalize();
    if (roll) across.applyAxisAngle(along, roll);
    const normal = new Vector3().crossVectors(along, across).normalize();
    for (let j = 0; j < sides; j++) {
      const a = j / sides * TAU;
      const p = point.clone().addScaledVector(across, width * Math.cos(a))
        .addScaledVector(normal, depth * Math.sin(a));
      vertices.push(p.x, p.y, p.z);
      uv.push(t, j / sides);
    }
  }
  for (let i = 0; i < (closed ? rowCount : rowCount - 1); i++) {
    for (let j = 0; j < sides; j++) {
      const next = (j + 1) % sides;
      const a = i * sides + j, b = i * sides + next;
      const offset = halfTwist && i + 1 === rowCount ? sides / 2 : 0;
      const c = ((i + 1) % rowCount) * sides + (j + offset) % sides;
      const d = ((i + 1) % rowCount) * sides + (next + offset) % sides;
      ids.push(a, b, c, b, d, c);
    }
  }
  if (!closed) {
    const first = vertices.length / 3;
    const a = center(0), b = center(1);
    vertices.push(a.x, a.y, a.z, b.x, b.y, b.z);
    uv.push(0, .5, 1, .5);
    for (let j = 0; j < sides; j++) {
      const next = (j + 1) % sides, tail = (rowCount - 1) * sides;
      ids.push(first, next, j, first + 1, tail + j, tail + next);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(ids);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

const sculpturalDepth = (t: number) => Math.max(0, Math.sin(Math.PI * t));

export function fluid(index: number, q: number): BufferGeometry[] {
  const state = index >= 12 ? index - 12 : index;
  const n = q < .5 ? 58 : 96;
  const sides = q < .5 ? 8 : 12;
  if (state === 0) {
    // Counterbalanced double helicoid around a clear axial passage.
    return [0, Math.PI].map((phase, i) => sweptRibbon(
      (t) => {
        const radius = .11 + .45 * sculpturalDepth(t) ** .67;
        const angle = phase + (t - .5) * TAU * 1.25;
        return new Vector3(radius * Math.cos(angle) + .12 * (2 * t - 1), 2.68 * t - 1.34,
          radius * Math.sin(angle) * .78);
      },
      (t) => {
        const angle = phase + (t - .5) * TAU * 1.25;
        const u = sculpturalDepth(t);
        return { width: .018 + (.22 - .039 * i) * u ** .72, depth: .018 + .035 * u,
          guide: new Vector3(Math.cos(angle), .15, Math.sin(angle)), roll: .32 * Math.sin(t * TAU) };
      }, n, sides,
    ));
  }
  if (state === 1) {
    // Solidified Möbius surface: the end closes with both section axes
    // reversed, so the shape has thickness but follows a one-sided mid-sheet.
    return [sweptRibbon((t)=>{
      const a=t*TAU;
      return new Vector3(.61*Math.cos(a),1.11*Math.sin(a),-.12*Math.sin(a));
    },(t)=>{
      const a=t*TAU;
      return {width:.142+.053*Math.cos(2*a),depth:.033,
        guide:new Vector3(Math.cos(a),Math.sin(a),0),roll:Math.PI*t};
    },n*2,sides,true,true)];
  }
  if (state === 2) {
    // Tall trefoil: crossings are physically over/under, not composited lines.
    return [sweptRibbon(
      (t) => {
        const a = t * TAU, r = .53 + .18 * Math.cos(3 * a);
        return new Vector3(r * Math.cos(2 * a) + .13 * Math.sin(2 * a), 1.26 * Math.sin(2 * a),
          .33 * Math.sin(3 * a) - .12 * Math.sin(2 * a));
      },
      (t) => {
        const a = t * TAU;
        return { width: .083 + .07 * (.5 + .5 * Math.cos(3 * a)) ** 2, depth: .04,
          guide: new Vector3(Math.cos(2 * a), .41 * Math.sin(2 * a), .28), roll: .54 * Math.sin(3 * a) };
      }, n * 2, sides, true,
    )];
  }
  // A pair of Scherk-style saddles with a central negative seam.
  // Thickness and rounded rims remain visible as the camera orbits.
  return [-1,1].map((side)=>sweptRibbon(
    (t)=>{
      const y=2.62*t-1.31;
      const u=sculpturalDepth(t);
      return new Vector3(side*(.055+.35*u),y,
        side*.28*Math.log(Math.cos(.62*y))+.075*Math.sin(t*TAU));
    },
    (t)=>{
      const u=sculpturalDepth(t);
      return {width:.022+.25*u**.76,depth:.018+.038*u,guide:new Vector3(1,0,0),
        roll:side*.94*(2*t-1)};
    },n*2,sides,
  ));
}
