// How a vehicle's body is drawn from above, for what it bumps into (see core/footprint.js).
import * as THREE from 'three';

/** The body is read in slices this long, in metres, from its nose to its tail. */
const SLICE = 0.1;
/** Only what is drawn between these heights counts, in metres: its bumpers and sides, not its roof. */
const BAND = [0.25, 1.5];
/** Something wider than the body for less than this of its length, in metres, sticks out of it: a mirror, a step. */
const SOLID = 0.3;

const a = new THREE.Vector3();
const b = new THREE.Vector3();
const c = new THREE.Vector3();
const at = new THREE.Vector3();

/**
 * How the body `shell` (as built, facing -Z) and the `wheels` ({ x, z, radius, width } each) of a
 * vehicle reaching `front` ahead of its middle and `back` behind it are drawn from above: `half`
 * its width without what sticks out of its sides, and `corner`, the radius its corners are rounded
 * to, taken from how far out it reaches on the slant at its nose and at its tail.
 */
export function planOf(shell, wheels, { front, back }) {
  const first = Math.floor(-front / SLICE);
  const count = Math.ceil(back / SLICE) - first + 1;
  const widths = new Float32Array(count);
  const widen = (x, z) => {
    const i = Math.round(z / SLICE) - first;
    if (i >= 0 && i < count) widths[i] = Math.max(widths[i], Math.abs(x));
  };
  /** Along the edge from `p` to `q`, where it is between the heights that count. */
  const edge = (p, q) => {
    const steps = Math.max(1, Math.ceil(p.distanceTo(q) / (SLICE / 2)));
    for (let k = 0; k <= steps; k++) {
      at.lerpVectors(p, q, k / steps);
      if (at.y > BAND[0] && at.y < BAND[1]) widen(at.x, at.z);
    }
  };
  shell.updateMatrixWorld(true);
  shell.traverseVisible(mesh => {
    if (!mesh.isMesh) return;
    const { position } = mesh.geometry.attributes;
    const { index } = mesh.geometry;
    const corners = index ? index.count : position.count;
    for (let i = 0; i + 2 < corners; i += 3) {
      a.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
      b.fromBufferAttribute(position, index ? index.getX(i + 1) : i + 1).applyMatrix4(mesh.matrixWorld);
      c.fromBufferAttribute(position, index ? index.getX(i + 2) : i + 2).applyMatrix4(mesh.matrixWorld);
      if (Math.max(a.y, b.y, c.y) < BAND[0] || Math.min(a.y, b.y, c.y) > BAND[1]) continue;
      edge(a, b);
      edge(b, c);
      edge(c, a);
    }
  });
  for (const { x, z, radius, width = 0.4 } of wheels) {
    for (let along = z - radius * 0.8; along <= z + radius * 0.8; along += SLICE) widen(Math.abs(x) + width / 2, along);
  }
  // As wide as it stays for a good length of itself.
  const run = Math.round(SOLID / SLICE);
  let half = 0;
  for (let i = 0; i + run <= count; i++) {
    let least = Infinity;
    for (let k = 0; k < run; k++) least = Math.min(least, widths[i + k]);
    half = Math.max(half, least);
  }
  // How far out it reaches on the slant, towards each of its corners: a box with square corners
  // would reach as far ahead as its nose and as far out as its side together, a rounded one less.
  let ahead = 0;
  let behind = 0;
  for (let i = 0; i < count; i++) {
    const wide = Math.min(widths[i], half);
    if (wide === 0) continue;
    const z = (i + first) * SLICE;
    ahead = Math.max(ahead, -z + wide);
    behind = Math.max(behind, z + wide);
  }
  const round = (end, reach) => (end + half - reach) / (2 - Math.SQRT2);
  // The squarer of its two ends says how round its corners are.
  const corner = Math.min(round(front, ahead), round(back, behind));
  return { half, corner: Math.max(0, corner) };
}
