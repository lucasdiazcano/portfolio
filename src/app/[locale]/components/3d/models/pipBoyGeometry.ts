import { CylinderGeometry, Matrix4, Quaternion, Vector3, Euler, BufferAttribute, type BufferGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type PanelSpec = {
  size: readonly [number, number, number];
  at: readonly [number, number, number];
  radius: number;
  rotation?: readonly [number, number, number];
};

/** Original V2 authored parts, grouped only where material and shadow flags match.
 * All mesh transforms remain in device-local coordinates, no geometry approximation.
 */
export const PIPBOY_PANEL_BATCHES = {
  paint: [
    { size:[4.2,2.8,.48], at:[0,0,-.15], radius:.14 },
    { size:[4.0,2.64,.16], at:[0,0,.045], radius:.07 },
  ],
  trim: [
    { size:[4.0,.15,.49], at:[0,-1.475,-.05], radius:.06 },
    { size:[4.0,.15,.49], at:[0,1.475,-.05], radius:.06 },
    { size:[.30,2.5,.50], at:[-2.3,0,0], radius:.075 },
    { size:[.30,2.5,.50], at:[2.3,0,0], radius:.075 },
  ],
  rubber: [
    { size:[4.02,2.58,.18], at:[0,0,-.40], radius:.085 },
    { size:[3.72,.12,.12], at:[0,-1.155,.147], radius:.035 },
    { size:[.11,2.30,.12], at:[-1.805,0,.147], radius:.035 },
    { size:[3.72,.12,.12], at:[0,1.155,.147], radius:.035 },
    { size:[.11,2.30,.12], at:[1.805,0,.147], radius:.035 },
  ],
  lips: [
    { size:[3.72,.032,.042], at:[0,-1.23,.200], radius:.009 },
    { size:[.032,2.46,.042], at:[-1.88,0,.200], radius:.009 },
    { size:[3.72,.032,.042], at:[0,1.23,.200], radius:.009 },
    { size:[.032,2.46,.042], at:[1.88,0,.200], radius:.009 },
  ],
  straps: [
    { size:[3.5,.40,.16], at:[0,-1.70,-.20], radius:.075, rotation:[-.2,0,0] },
    { size:[3.5,.40,.16], at:[0,1.70,-.20], radius:.075, rotation:[.2,0,0] },
  ],
} as const satisfies Record<string, readonly PanelSpec[]>;

export const WEAR_ATTRIBUTE='aPipWear';
/** Convexity/contact proxy only, not a measured wear rate. Planar face normals
 * are exactly zero; this value is computed before panel transforms at mesh creation. */
export function wearExposure(normal:readonly [number,number,number],strength:number){
  const [x,y,z]=normal,l=Math.hypot(x,y,z);if(!(l>0)||!Number.isFinite(strength))return 0;
  const curved=Math.max(0,1-Math.max(Math.abs(x),Math.abs(y),Math.abs(z))/l);
  const t=Math.max(0,Math.min(1,(curved-.025)/(.24-.025)));
  return t*t*(3-2*t)*Math.max(0,Math.min(1,strength));
}
export function panelWearStrength(batch:'paint'|'trim'|undefined,at:readonly [number,number,number]){
  if(batch==='paint')return .62;
  if(batch==='trim')return Math.abs(at[0])>2?.96:.8;
  return 0;
}
export function setWearAttribute<T extends BufferGeometry>(geometry:T,strength=0):T{
  const normals=geometry.attributes.normal,weights=new Float32Array(normals.count);
  if(strength>0)for(let i=0;i<normals.count;i++)weights[i]=wearExposure([normals.getX(i),normals.getY(i),normals.getZ(i)],strength);
  geometry.setAttribute(WEAR_ATTRIBUTE,new BufferAttribute(weights,1));return geometry;
}

export function createPanelBatchGeometry(specs: readonly PanelSpec[],wear?:'paint'|'trim') {
  if (specs.length === 0) throw new Error('Empty panel batch');
  const inputs = specs.map(spec => {
    const g = createRoundedPanelGeometry(spec.size, spec.radius);
    if(wear)setWearAttribute(g,panelWearStrength(wear,spec.at));
    const [rx, ry, rz] = spec.rotation ?? [0,0,0];
    const q = new Quaternion().setFromEuler(new Euler(rx,ry,rz));
    const m = new Matrix4().compose(new Vector3(...spec.at), q, new Vector3(1,1,1));
    return g.applyMatrix4(m);
  });
  try {
    const batch = mergeGeometries(inputs, false);
    if (!batch) throw new Error('Incompatible rounded panel geometry');
    batch.computeBoundingBox();
    batch.computeBoundingSphere();
    return batch;
  } finally {
    for (const g of inputs) g.dispose();
  }
}

export function createRoundedPanelGeometry(size: readonly [number, number, number], radius: number) {
  if (!size.every(x => Number.isFinite(x) && x > 0) || !Number.isFinite(radius) || radius <= 0 || radius > Math.min(...size) / 2) {
    throw new Error('Invalid rounded panel dimensions');
  }
  // Small trim/louver radii project to only a few pixels in the fitted view.
  // Keep the larger enclosure at two bevel subdivisions; small details need one.
  return new RoundedBoxGeometry(size[0], size[1], size[2], radius <= .025 ? 1 : 2, radius);
}

/** Alternating real radial ridges, one shared mesh for the tactile controls. */
export function createKnurlGeometry() {
  const geometry = new CylinderGeometry(.126, .13, .13, 32, 1);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    if (Math.hypot(x, z) < 1e-6) continue;
    const sector = Math.round(Math.atan2(x, z) * 32 / (2 * Math.PI));
    const scale = Math.abs(sector % 2) === 1 ? .88 : 1;
    p.setX(i, x * scale); p.setZ(i, z * scale);
  }
  p.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}
