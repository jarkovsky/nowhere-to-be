// A spruce that has come down across a side track: a long tapering trunk with a pale cut face at
// its butt, where the rope hooks on, stubs of broken branches, and its crown of boughs still on it. It lies with its
// butt towards +Z and its top towards -Z, as a vehicle has its tail and its nose, so that it is
// placed and turned the way a vehicle is.
import * as THREE from 'three';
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
  const half = length / 2;
  // Lying along Z, a cylinder's top end is the tree's: the trunk tapers from its butt to its top.
  const lying = { rx: -Math.PI / 2 };
  parts.add(new THREE.CylinderGeometry(TOP, BUTT, length, 7), BARK[0], { ...lying, y: BUTT * 0.96 });
  // The pale cut face at the butt, with a darker ring of bark round it.
  parts.add(new THREE.CylinderGeometry(BUTT - 0.07, BUTT - 0.07, 0.06, 7), CUT, {
    ...lying,
    y: BUTT * 0.96,
    z: half + 0.02,
  });
  // Stubs of broken branches along the bare length of it.
  for (const [t, x, y] of [
    [0.1, 0.5, 0.45],
    [0.19, -0.45, 0.6],
    [0.27, 0.2, 0.75],
  ]) {
    const z = half - length * t;
    parts.beam({ x: x * 0.5, y: BUTT, z }, { x: x * 1.7, y: BUTT + y, z: z - 0.25 }, 0.13, BARK[2]);
  }
  // The crown over the rest: tiers of boughs as on a standing spruce, each pointing to the top,
  // smaller towards the top, with the underside of each pressed into the ground it lies on.
  const tiers = 6;
  for (let k = 0; k < tiers; k++) {
    const t = 0.42 + (k / (tiers - 1)) * 0.5;
    const radius = 1.7 - (k / (tiers - 1)) * 1.05;
    parts.add(new THREE.ConeGeometry(radius, radius * 1.3 + 0.7, 6), NEEDLES[k % 2], {
      ...lying,
      sz: 0.72,
      y: BUTT * 0.96,
      z: half - length * t,
    });
  }
  // The leader at the very top.
  parts.add(new THREE.ConeGeometry(0.42, 1.5, 5), NEEDLES[0], { ...lying, y: BUTT * 0.9, z: -half - 0.3 });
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
