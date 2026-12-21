import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";

export const TAU = 2 * Math.PI;
export const detail = (q: number, low: number, high: number) =>
  Math.round(low + (high - low) * Math.max(0, Math.min(1, q)));
export const polar = (r: number, y: number, a: number) =>
  new Vector3(r * Math.cos(a), y, r * Math.sin(a));
export const envelope = (u: number, tip = 0.10, power = 0.72) =>
  tip + (1 - tip) * Math.pow(Math.max(0, Math.sin(Math.PI * u)), power);

type Section = { p: Vector3; w: Vector3; half: number; depth: number };

/**
 * Closed sweep with broad flat shoulders and specular bevels. Direction w
 * defines the width, depth is the half-thickness, and each end is capped.
 * The width vector is projected out of the tangent so it remains an optical
 * cross-section even through tightly curved paths.
 */
export function swept(sections: Section[], round = false): BufferGeometry {
  const count = 8;
  const profile = round
    ? Array.from({ length: count }, (_, j) => [Math.cos(j * TAU / count), Math.sin(j * TAU / count)])
    : [[.94, -.65], [.94, .65], [.76, 1], [-.76, 1], [-.94, .65], [-.94, -.65], [-.76, -1], [.76, -1]];
  const vertices: number[] = [];
  const indices: number[] = [];
  sections.forEach(({ p, w, half, depth }, i) => {
    const tangent = sections[Math.min(i + 1, sections.length - 1)].p.clone()
      .sub(sections[Math.max(i - 1, 0)].p).normalize();
    const width = w.clone().addScaledVector(tangent, -w.dot(tangent));
    if (width.lengthSq() < 1e-8) {
      width.set(Math.abs(tangent.x) < .8 ? 1 : 0, 0, Math.abs(tangent.x) < .8 ? 0 : 1);
      width.addScaledVector(tangent, -width.dot(tangent));
    }
    width.normalize();
    const normal = tangent.clone().cross(width).normalize();
    profile.forEach(([x, y]) => {
      const v = p.clone().addScaledVector(width, x * half).addScaledVector(normal, y * depth);
      vertices.push(v.x, v.y, v.z);
    });
    if (i > 0) {
      const a = (i - 1) * count, b = i * count;
      for (let j = 0; j < count; j++) {
        const k = (j + 1) % count;
        indices.push(a + j, a + k, b + k, a + j, b + k, b + j);
      }
    }
  });
  const top = (sections.length - 1) * count;
  for (let j = 1; j < count - 1; j++) {
    indices.push(0, j + 1, j, top, top + j, top + j + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

const helical = (q: number) => Array.from({ length: 5 }, (_, lane) => {
  const seg = detail(q, 25, 49);
  return swept(Array.from({ length: seg + 1 }, (_, i) => {
    const u = i / seg, f = envelope(u, .04, .74);
    const a = lane * TAU / 5 + 2.65 * (u - .5) + .25 * Math.sin(TAU * u);
    const p = polar(.64 * f, 2.77 * (u - .5), a);
    const w = polar(1, -.30 * Math.cos(Math.PI * u), a + .89);
    return { p, w, half: .16 * f + .008, depth: .018 + .010 * f };
  }));
});

const turbine = (q: number) => Array.from({ length: 6 }, (_, lane) => {
  const seg = detail(q, 22, 44);
  return swept(Array.from({ length: seg + 1 }, (_, i) => {
    const u = i / seg, f = envelope(u, .035, .89);
    const beta = Math.sin(Math.PI * u);
    const a = lane * TAU / 6 - .77 * Math.cos(Math.PI * u) - .21;
    const p = polar(.71 * f, 2.78 * (u - .5), a);
    const w = polar(1, -.36 * Math.sin(2 * Math.PI * u), a + .31 + .6 * beta);
    return { p, w, half: .15 * beta ** 2 + .008, depth: .020 + .006 * beta };
  }));
});

const fibonacci = (q: number) => Array.from({ length: 13 }, (_, lane) => {
  const center = (lane + .5) / 13;
  const seg = detail(q, 15, 28);
  const golden = Math.PI * (3 - Math.sqrt(5));
  return swept(Array.from({ length: seg + 1 }, (_, i) => {
    const u = i / seg;
    const y = Math.max(-1.40, Math.min(1.40, (center - .5) * 2.88 + (u - .5) * .48));
    const f = envelope(y / 2.8 + .5, .035, 1.15);
    const a = lane * golden + .98 * (u - .5);
    const c = Math.sin(Math.PI * u);
    const p = polar(f * (.34 + .44 * Math.pow(c, .87)), y, a);
    const w = polar(1, -.31 * Math.sin(TAU * u), a + Math.PI / 2);
    return { p, w, half: f * (.125 * c + .008), depth: .013 + .006 * c };
  }));
});

const origami = (q: number) => Array.from({ length: 4 }, (_, lane) => {
  const sign = lane % 2 ? -1 : 1;
  const dense = detail(q, 1, 2);
  // Nearly adjacent samples around each crease preserve a crisp glint without a zero-width edge.
  const landmarks = [0, .12, .255, .272, .438, .455, .579, .600, .746, .763, .88, 1];
  const steps = landmarks.flatMap((t, i) => i && dense > 1 ? [(landmarks[i - 1] + t) / 2, t] : [t]);
  const bends = [.07, .31, .65, .72, .62, .50, .82, .78, .68, .61, .29, .08];
  const folds = [0, -.02, -.21, -.225, .38, .44, -.29, -.27, .27, .28, .13, .02];
  return swept(steps.map((u) => {
    const upper = Math.max(1, landmarks.findIndex((v) => v >= u));
    const lo = upper - 1, mix = (u - landmarks[lo]) / (landmarks[upper] - landmarks[lo]);
    const rad = .93 * (bends[lo] + mix * (bends[upper] - bends[lo]));
    const a = lane * TAU / 4 + sign * (folds[lo] + mix * (folds[upper] - folds[lo]));
    const p = polar(rad, 2.79 * (u - .5), a);
    const w = polar(1, 0, a + Math.PI * .51);
    return { p, w, half: .23 * envelope(u, .026, .65), depth: .017 };
  }));
});

/** Global catalog indices: helical laminations, turbine, phyllotaxis, origami. */
export function parametric(index: number, q: number): BufferGeometry[] {
  return [helical, turbine, fibonacci, origami][index - 4]?.(q) ?? [];
}
