// Setting a modelled thing down where it lies rather than stands: tilted with the ground under it, and stretched
// where a place wants it longer or bigger. What stands upright and whole goes down with a building's own `add`
// (see homes.js).
import * as THREE from 'three';
import { clamp } from '../../core/math.js';
import { terrainHeight } from '../terrain.js';

const HALF_TURN = new THREE.Matrix4().makeRotationY(Math.PI);
const tilt = new THREE.Euler();

/**
 * The frame of a thing that lies on the ground at (x, z) with its front towards `ry`: a matrix that takes metres
 * to its right, up and to its front to the map. It tilts as the ground does between the points `halfX` to each
 * side of it and `halfZ` before and behind it (with neither it stands upright) but by `most` at the most, so
 * that a rock beside it does not tip it over, and is `lift` over the ground.
 */
export function lying(x, z, ry, { halfX = 0, halfZ = 0, lift = 0, most = 0.3 } = {}) {
  const [sin, cos] = [Math.sin(ry), Math.cos(ry)];
  const ground = (lx, lz) => terrainHeight(x + lx * cos + lz * sin, z - lx * sin + lz * cos);
  const [left, right, back, front] = [ground(-halfX, 0), ground(halfX, 0), ground(0, -halfZ), ground(0, halfZ)];
  const slope = (rise, run) => (run ? clamp(Math.atan2(rise, 2 * run), -most, most) : 0);
  tilt.set(-slope(front - back, halfZ), ry, slope(right - left, halfX), 'YXZ');
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, (left + right + back + front) / 4 + lift, z),
    new THREE.Quaternion().setFromEuler(tilt),
    new THREE.Vector3(1, 1, 1),
  );
}

/** The frame of a thing that stands upright at a place ({ x, y, z, ry }), its front towards `ry`. */
export const standing = ({ x, y, z, ry = 0 }) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);

/** The matrix that makes a thing `x`, `y` and `z` times as big to its right, upwards and to its front. */
export const stretched = (x, y = x, z = x) => new THREE.Matrix4().makeScale(x, y, z);

/** The matrix that moves a thing `x` to its right, `y` up and `z` to its front. */
export const moved = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);

/**
 * Adds the nodes of `model` (a building, see homes.js) called `names`, or all of them, to `parts` in the frame
 * `matrix`, with its front along the frame's +Z. `paint` colours the white nodes it names, as a building's own
 * `add` does.
 */
export function setDown(parts, model, matrix, names = model.file.parts.map(node => node.name), paint = {}) {
  for (const name of names) {
    const placed = matrix.clone().multiply(HALF_TURN).multiply(model.file.node(name).modelMatrix);
    parts.add(model.shape(name), paint[name] ?? null, placed);
  }
}
