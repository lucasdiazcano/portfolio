import { Box3, Vector3 } from 'three';

/** Minimum perspective distance for every AABB corner, including its depth.
 * Direction points from the subject center to the camera. Fill is the allowed
 * fraction of each NDC half-axis, so 0.88 leaves 6% margin on each edge.
 */
export function fitPipBoyDistance(
  bounds: Box3, direction: Vector3, up: Vector3, aspect: number, fov: number, fill = 0.88,
) {
  if (bounds.isEmpty() || !(aspect > 0) || !(fov > 0 && fov < 180) || !(fill > 0 && fill <= 1)) {
    throw new Error('Invalid Pip-Boy camera fit');
  }
  const backward = direction.clone().normalize();
  const right = new Vector3().crossVectors(up, backward).normalize();
  if (right.lengthSq() === 0) right.set(1, 0, 0);
  const vertical = new Vector3().crossVectors(backward, right).normalize();
  const center = bounds.getCenter(new Vector3());
  const tangent = Math.tan(fov * Math.PI / 360) * fill;
  let distance = 0;
  for (const x of [bounds.min.x, bounds.max.x]) {
    for (const y of [bounds.min.y, bounds.max.y]) {
      for (const z of [bounds.min.z, bounds.max.z]) {
        const offset = new Vector3(x, y, z).sub(center);
        distance = Math.max(distance, offset.dot(backward) + Math.max(
          Math.abs(offset.dot(right)) / (tangent * aspect),
          Math.abs(offset.dot(vertical)) / tangent,
        ));
      }
    }
  }
  return distance;
}
