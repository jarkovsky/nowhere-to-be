// A spruce that has come down across a side track: a long blocky trunk with a pale cut face at
// its butt, where the rope hooks on, a few stumps of roots, and boughs along it. It lies with its
// butt towards +Z and its top towards -Z, as a vehicle has its tail and its nose, so that it is
// placed and turned the way a vehicle is.
import { PartsBuilder } from './build.js';
import { terrainHeight } from './terrain.js';

const BARK = ['#5d4632', '#68503a', '#563f2d'];
const CUT = '#d8b87c';
const NEEDLES = ['#2f5d3b', '#386a43'];

/** How wide the trunk is at its butt and at its top. */
const BUTT = 0.56;
const TOP = 0.3;
/** How far apart the circles that stand for the trunk are, and how big. */
const SPACING = 1.25;
export const LOG_RADIUS = 0.75;

/** The tree as one mesh, `length` long. */
export function buildLog(length) {
  const parts = new PartsBuilder({ bevel: 0.07 });
  const pieces = 6;
  const piece = length / pieces;
  for (let k = 0; k < pieces; k++) {
    const t = (k + 0.5) / pieces;
    const radius = BUTT + (TOP - BUTT) * t;
    const z = length / 2 - piece * (k + 0.5);
    parts.box(radius * 2, radius * 2, piece + 0.04, BARK[k % BARK.length], { y: radius, z });
  }
  // The cut face and the stumps of the roots at the butt end.
  parts.box(BUTT * 2 - 0.05, BUTT * 2 - 0.05, 0.05, CUT, { y: BUTT, z: length / 2 + 0.03 });
  for (const [x, rz] of [
    [-0.55, 0.5],
    [0.55, -0.45],
    [0.1, 0.9],
  ]) {
    parts.beam(
      { x: Math.sign(x) * 0.2, y: 0.5, z: length / 2 - 0.1 },
      { x: x * 1.7, y: 0.15, z: length / 2 + 0.25 + rz * 0.6 },
      0.17,
      BARK[2],
    );
  }
  // Boughs along the top half, hanging down to the ground each side.
  for (let k = 0; k < 7; k++) {
    const t = 0.35 + k * 0.1;
    const z = length / 2 - length * t;
    const radius = BUTT + (TOP - BUTT) * t;
    for (const side of [-1, 1]) {
      const reach = 1.5 - t * 0.7;
      parts.beam(
        { x: side * radius * 0.6, y: radius * 1.5, z },
        { x: side * (radius + reach), y: 0.28, z: z - 0.5 },
        0.1,
        BARK[0],
      );
      parts.box(0.55, 0.5, 0.8, NEEDLES[(k + (side > 0 ? 1 : 0)) % 2], {
        x: side * (radius + reach),
        y: 0.32,
        z: z - 0.5,
        ry: side * 0.4,
      });
    }
  }
  return parts.mesh();
}

/** The circles for bumping into it, along its middle from its butt to its top. */
export function logCircles(x, z, heading, length) {
  const circles = [];
  const steps = Math.ceil(length / SPACING);
  for (let k = 0; k <= steps; k++) {
    const along = (k / steps - 0.5) * length;
    circles.push({ x: x - Math.sin(heading) * along, z: z - Math.cos(heading) * along, radius: LOG_RADIUS });
  }
  return circles;
}

/**
 * Lays the tree on the ground at (x, z) facing `heading` (towards its top): its height, and how
 * far it is tipped to follow the ground from its butt to its top, and across.
 */
export function layLog(root, x, z, heading, length) {
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  const half = length / 2;
  const top = terrainHeight(x - sin * half, z - cos * half);
  const butt = terrainHeight(x + sin * half, z + cos * half);
  const middle = terrainHeight(x, z);
  const lowest = Math.min(top, butt, middle);
  root.position.set(x, (top + butt + 2 * middle) / 4 - 0.12 + (lowest - (top + butt + 2 * middle) / 4) * 0.4, z);
  root.rotation.set(Math.atan2(top - butt, length), heading, 0, 'YXZ');
}
