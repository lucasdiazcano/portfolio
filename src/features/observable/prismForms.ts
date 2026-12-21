import {
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Sphere,
  Vector3,
} from 'three';

const SECTORS = 24;
const LEVELS = [-0.86, -0.67, -0.46, -0.26, 0, 0.26, 0.46, 0.67, 0.86] as const;
const TAU = Math.PI * 2;
const BASE_ROW = LEVELS.length * SECTORS;
const TOP = BASE_ROW + 1;

type Profile = readonly [number, number, number, number, number, number, number, number, number];
type Form = {
  name: string;
  radius: Profile;
  height: number;
  facets: number;
  twist?: number;
  /** Distinct lobes/ridges, with positive scale even at the deepest notch. */
  flutes?: readonly [count: number, depth: number];
  aspect?: number;
  bend?: number;
  shear?: number;
  shoulder?: number;
  /** Apex-to-apex tilt inside the constant envelope, not a camera effect. */
  lean?: number;
};

const FORMS = [
  { name: 'Antiprism', radius: [.13, .29, .50, .72, .68, .72, .50, .29, .13], height: 1.32, facets: 6, twist: -.88 },
  { name: 'Lancet', radius: [.23, .34, .37, .35, .30, .23, .17, .105, .055], height: 1.41, facets: 3, aspect: .81, lean: .19 },
  { name: 'Octahedral', radius: [.14, .33, .55, .76, 1.02, .76, .55, .33, .14], height: .97, facets: 4 },
  { name: 'Helical', radius: [.39, .54, .55, .52, .50, .53, .57, .56, .37], height: 1.25, facets: 4, twist: 1.48, aspect: .76 },
  { name: 'Hourglass', radius: [.44, .77, .74, .48, .27, .46, .69, .72, .40], height: 1.11, facets: 8, twist: .37 },
  { name: 'Lenticular', radius: [.28, .49, .74, .97, 1.09, .97, .74, .49, .28], height: .69, facets: 12, aspect: .92 },
  { name: 'Geode', radius: [.48, .65, .73, .87, .88, .82, .74, .53, .38], height: .92, facets: 7, bend: .16, shoulder: .17, flutes: [3, .11], aspect: .86 },
  { name: 'Obelisk', radius: [.51, .54, .50, .47, .43, .39, .36, .33, .30], height: 1.35, facets: 4, shear: .12, lean: -.13 },
  { name: 'Corolla', radius: [.23, .51, .76, .97, 1.03, .91, .68, .49, .37], height: 1.03, facets: 12, flutes: [6, .28], twist: -.24, shoulder: .14 },
  { name: 'Cushion', radius: [.50, .75, .80, .82, .83, .82, .80, .75, .50], height: .79, facets: 8, aspect: 1.02 },
  { name: 'Cleaved Blade', radius: [.32, .66, .85, .91, .91, .87, .69, .54, .40], height: 1.19, facets: 4, aspect: .30, lean: -.26, shoulder: .19 },
  { name: 'Terraces', radius: [.54, .87, .87, .64, .63, .45, .44, .29, .28], height: 1.24, facets: 8, twist: .33 },
  { name: 'Wedge', radius: [.30, .55, .80, .90, .81, .66, .44, .31, .21], height: 1.10, facets: 3, bend: -.14, aspect: .89, lean: .34, shoulder: .19 },
  { name: 'Turbine', radius: [.39, .60, .77, .92, .95, .88, .68, .50, .37], height: 1.07, facets: 24, flutes: [8, .21], twist: 1.24, aspect: .95 },
  { name: 'Binary', radius: [.38, .72, .76, .40, .21, .40, .76, .72, .38], height: 1.33, facets: 12, bend: .10, aspect: .91 },
  { name: 'Crown', radius: [.22, .36, .47, .58, .64, .70, .84, .91, .77], height: 1.05, facets: 8, flutes: [4, .19], shoulder: .22 },
  { name: 'Curved Seed', radius: [.18, .39, .60, .76, .79, .71, .54, .34, .16], height: 1.19, facets: 24, bend: .30, lean: -.42, aspect: .76, shear: .15 },
  { name: 'Cogwheel', radius: [.56, .76, .84, .91, .92, .91, .84, .76, .56], height: .65, facets: 24, flutes: [6, .28] },
  { name: 'Ovoid', radius: [.33, .63, .77, .85, .84, .75, .62, .45, .28], height: 1.15, facets: 24, aspect: .96 },
  { name: 'Twin Peak', radius: [.23, .66, .92, .77, .43, .68, .84, .60, .22], height: 1.20, facets: 5, twist: -.57, shear: -.26, shoulder: .14 },
] as const satisfies readonly Form[];

export const PRISM_FORM_COUNT = FORMS.length;
export const PRISM_FORM_NAMES: readonly string[] = FORMS.map(({ name }) => name);

function profileCoordinates(form: Form): Float32Array {
  const vertices = new Float32Array((TOP + 1) * 3);
  for (let ring = 0; ring < LEVELS.length; ring++) {
    const level = LEVELS[ring];
    const stretch = 1 - level * level;
    for (let sector = 0; sector < SECTORS; sector++) {
      const theta = (sector / SECTORS) * TAU;
      const side = TAU / form.facets;
      const sectorAngle = ((theta % side) + side) % side;
      const polygon = Math.cos(side / 2) / Math.cos(sectorAngle - side / 2);
      const [fluteCount, fluteDepth] = form.flutes ?? [0, 0];
      const ridges = 1 + fluteDepth * Math.cos(fluteCount * theta) * (.46 + .54 * stretch);
      const r = form.radius[ring] * polygon * ridges;
      const phase = theta + (form.twist ?? 0) * level * .5;
      const i = (ring * SECTORS + sector) * 3;
      vertices[i] = r * Math.cos(phase) + (form.bend ?? 0) * stretch + (form.lean ?? 0) * level;
      // Keep every horizontal contour ordered for all morphs, including shoulders.
      vertices[i + 1] = level * form.height
        + (form.shoulder ?? 0) * (.09 + .12 * stretch) * Math.cos(3 * theta);
      vertices[i + 2] = r * Math.sin(phase) * (form.aspect ?? 1) + (form.shear ?? 0) * level;
    }
  }
  vertices.set([-(form.lean ?? 0), -form.height, -(form.shear ?? 0)], BASE_ROW * 3);
  vertices.set([form.lean ?? 0, form.height, form.shear ?? 0], TOP * 3);
  return vertices;
}

const profiles = FORMS.map(profileCoordinates);

export function createPrismForms(): {
  geometry: BufferGeometry;
  update: (from: number, to: number, mix: number) => void;
} {
  const geometry = new BufferGeometry();
  const corners: number[] = [];
  const uvs: number[] = [];
  const facetSeeds: number[] = [];
  const emit = (a: number, b: number, c: number, sector: number) => {
    corners.push(a, b, c);
    const seed = ((corners.length / 3 * 2654435761) >>> 0) / 4294967296;
    facetSeeds.push(seed, seed, seed);
    for (const i of [a, b, c]) {
      const col = i % SECTORS;
      const u = i >= BASE_ROW ? (sector + .5) / SECTORS
        : (col === 0 && sector === SECTORS - 1 ? 1 : col / SECTORS);
      const v = i === TOP ? 1 : i === BASE_ROW ? 0 : (LEVELS[Math.floor(i / SECTORS)] + 1) * .5;
      uvs.push(u, v);
    }
  };
  for (let sector = 0; sector < SECTORS; sector++) {
    const next = (sector + 1) % SECTORS;
    emit(BASE_ROW, sector, next, sector);
    for (let ring = 0; ring < LEVELS.length - 1; ring++) {
      const row = ring * SECTORS;
      const nextRow = row + SECTORS;
      emit(row + sector, nextRow + sector, row + next, sector);
      emit(row + next, nextRow + sector, nextRow + next, sector);
    }
    const last = (LEVELS.length - 1) * SECTORS;
    emit(TOP, last + next, last + sector, sector);
  }

  const positions = new Float32Array(corners.length * 3);
  const position = new BufferAttribute(positions, 3).setUsage(DynamicDrawUsage);
  const normal = new BufferAttribute(new Float32Array(positions.length), 3).setUsage(DynamicDrawUsage);
  const cornerOffsets = Uint16Array.from(corners, (index) => index * 3);
  geometry.setAttribute('position', position);
  geometry.setAttribute('normal', normal);
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('aFacetSeed', new Float32BufferAttribute(facetSeeds, 1));

  // Convexity of the conservative bounding sphere covers every interpolation, too.
  let radius = 0;
  for (const profile of profiles) {
    for (let i = 0; i < profile.length; i += 3) {
      radius = Math.max(radius, Math.hypot(profile[i], profile[i + 1], profile[i + 2]));
    }
  }
  geometry.boundingSphere = new Sphere(new Vector3(), radius + .001);
  let prevFrom = -1, prevTo = -1, prevMix = -1;
  const update = (from: number, to: number, mix: number) => {
    if (!profiles[from] || !profiles[to] || !Number.isFinite(mix)) return;
    const t = Math.min(1, Math.max(0, mix));
    // Optimize both long holds, including states A→B or B→C at the same endpoint.
    const fromIndex = t === 1 ? to : from;
    const toIndex = t === 0 ? from : to;
    const progress = fromIndex === toIndex ? 0 : t;
    if (prevFrom === fromIndex && prevTo === toIndex && prevMix === progress) return;
    prevFrom = fromIndex; prevTo = toIndex; prevMix = progress;
    const source = profiles[fromIndex];
    const target = profiles[toIndex];
    for (let i = 0; i < cornerOffsets.length; i++) {
      const offset = cornerOffsets[i];
      const j = i * 3;
      positions[j] = source[offset] + (target[offset] - source[offset]) * progress;
      positions[j + 1] = source[offset + 1] + (target[offset + 1] - source[offset + 1]) * progress;
      positions[j + 2] = source[offset + 2] + (target[offset + 2] - source[offset + 2]) * progress;
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  };
  update(0, 0, 0);
  return { geometry, update };
}
