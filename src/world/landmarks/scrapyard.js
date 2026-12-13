// The scrapyard off the outer road on the way to the foothills, where the tow truck brings the
// wrecks (see world/towspots.js and core/wheellift.js): a stack of old car bodies, flattened and
// laid one on another, a pile of worn tyres and a few oil drums on a patch of trodden earth, and a
// battered sign post with a hubcap on it. A wreck is set down in the ring in front of the stack.
import * as THREE from 'three';
import { createRandom } from '../../core/math.js';
import { PartsBuilder } from '../build.js';
import { SCRAPYARD } from '../towspots.js';
import { ribbonGeometry, ribbonMesh } from '../scenery.js';
import { createPath } from '../path.js';
import { framer } from './frame.js';

const BODIES = ['#7e5a44', '#8a6a52', '#6f6a5c', '#8b8f86', '#94705a', '#6c7a74'];
const RUST = '#8a5a3c';
const GLASS = '#3e4f50';
const TYRE = '#2e302e';
const EARTH = '#8f8169';

/** One flattened car body, `length` long, lying at (x, y, z) in the yard's frame turned by `yaw`. */
function body(parts, frame, x, y, z, yaw, color, length) {
  const turn = { ry: frame.rotation + yaw };
  parts.box(1.8, 0.42, length, color, frame.at(x, y + 0.21, z, turn));
  // What is left of the cabin, squashed down, and a dark band where the windows were.
  parts.box(1.5, 0.2, length * 0.45, color, frame.at(x, y + 0.5, z + length * 0.05, turn));
  parts.box(1.52, 0.08, length * 0.4, GLASS, frame.at(x, y + 0.45, z + length * 0.05, turn));
  parts.box(1.82, 0.06, length * 0.98, RUST, frame.at(x, y + 0.03, z, turn));
}

export function buildScrapyard(group, obstacles) {
  const frame = framer(SCRAPYARD);
  const { at, local } = frame;
  const parts = new PartsBuilder({ bevel: 0.05 });
  const random = createRandom(7311);

  // The trodden earth the yard stands on, from behind the stack to in front of the ring.
  const across = createPath([local(-11, -2.5), local(11, -2.5)].map(p => [p.x, p.z]));
  group.add(ribbonMesh(ribbonGeometry(across, 10, EARTH, { lift: 0.02, across: 10 })));

  // The stack: five bodies on top of one another, each turned a little, behind the ring.
  const stack = { x: 0, z: -7.2 };
  let y = 0;
  for (let k = 0; k < 5; k++) {
    const yaw = Math.PI / 2 + (random() - 0.5) * 0.3;
    const length = 3.9 + random() * 0.5;
    body(parts, frame, stack.x + (random() - 0.5) * 0.4, y, stack.z + (random() - 0.5) * 0.3, yaw, BODIES[k], length);
    y += 0.62;
  }
  // A second, lower stack close beside it, the tyres and the drums close in at either end, so there
  // is no gap between them a car could get caught in.
  y = 0;
  for (let k = 0; k < 2; k++) {
    const yaw = (random() - 0.5) * 0.2;
    body(parts, frame, 3.9 + (random() - 0.5) * 0.2, y, -7.4, yaw, BODIES[(k + 3) % BODIES.length], 4);
    y += 0.62;
  }

  // Worn tyres in a heap, and four stacked upright behind it.
  const tyre = new THREE.CylinderGeometry(0.38, 0.38, 0.26, 12);
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4;
    const r = k < 4 ? 0.5 : 0.25;
    parts.add(tyre, TYRE, at(-3.6 + Math.cos(a) * r, 0.14 + (k < 4 ? 0 : 0.27), -6.6 + Math.sin(a) * r, { rx: 0.15 }));
  }
  for (let k = 0; k < 4; k++) parts.add(tyre, TYRE, at(-3.4, 0.14 + k * 0.27, -8.3));
  // Oil drums, faded, at the end of the second stack.
  for (const [dx, dz, color] of [
    [5.4, -5, '#6e7f78'],
    [6, -5.3, '#8a5a3c'],
    [5.7, -4.7, '#7d7a68'],
  ]) {
    parts.add(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 10), color, at(dx, 0.45, dz));
  }
  // A post with a hubcap nailed to it, by the way in.
  parts.box(0.16, 1.8, 0.16, '#6b5a43', at(-9, 0.9, 1.5));
  parts.add(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 12).rotateX(Math.PI / 2), '#b8bcb5', at(-9, 1.45, 1.6));

  const mesh = parts.mesh();
  group.add(mesh);

  const box = (lx, lz, halfX, halfZ) => ({ ...local(lx, lz), halfX, halfZ, rotation: SCRAPYARD.rotation, radius: 0 });
  obstacles.push(
    box(stack.x, stack.z, 2.6, 1.3),
    box(3.9, -7.4, 1.1, 2.3),
    { ...local(-3.6, -6.6), radius: 1 },
    { ...local(-3.4, -8.3), radius: 0.45 },
    { ...local(5.7, -5), radius: 0.8 },
    { ...local(-9, 1.5), radius: 0.2 },
  );
  return {};
}
