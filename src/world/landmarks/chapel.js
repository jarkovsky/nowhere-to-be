// A little white chapel on the eastern hill, the kind that stands by roads and
// on hilltops all over the Orlické hory: whitewashed walls, a rounded apse, a
// shingle roof and a small bell turret with a cross.
import * as THREE from 'three';
import { CHAPEL } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, localFrame } from '../build.js';
import {
  WINDOWS,
  addBench,
  addDoor,
  addRoundWindow,
  addWindow,
  blockGeometry,
  gabledHouse,
  shadeByHeight,
  wallsOf,
} from './house.js';

const WHITE = '#f1ede2';
const ROOF = '#5d4a3e';
/** The grey stone round the door and the windows. */
const SURROUND = '#b9b4a6';

export function buildChapel(scene, obstacles) {
  const parts = new PartsBuilder();
  const { x, z, rotation } = CHAPEL;
  const y = terrainHeight(x, z);
  const local = localFrame(x, z, rotation);
  // Local +Z is the front, with the door, facing down into the valley.
  const at = (lx, ly, lz, extra = {}) => ({ ...local(lx, lz), y: y + ly, ry: rotation, ...extra });
  const width = 3.2;
  const length = 4.4;
  const eave = 3.2;
  const ridge = 5.6;

  const frame = { at, local, rotation };
  const walls = gabledHouse(parts, frame, {
    width,
    depth: length,
    base: 0.1,
    eave: eave - 0.1,
    ridge: ridge + 0.05,
    overhang: 0.3,
    walls: WHITE,
    roof: ROOF,
    footing: { height: 0.3, out: 0.2, color: '#a39f92' },
  });
  // The rounded apse at the back, under a half cone: darker towards the ground and under its roof.
  const tall = eave - 0.2;
  const apse = shadeByHeight(new THREE.CylinderGeometry(1.5, 1.5, tall, 10, 1, false, Math.PI / 2, Math.PI), [
    [-tall / 2, 0.76],
    [-tall / 2 + 0.75, 1],
    [tall / 2 - 0.6, 1],
    [tall / 2, 0.6],
  ]);
  parts.add(apse, WHITE, at(0, 0.1 + tall / 2, -length / 2));
  const halfCone = shadeByHeight(new THREE.ConeGeometry(1.8, 1.5, 10, 1, false, Math.PI / 2, Math.PI), [
    [-0.75, 0.8],
    [0.75, 1.06],
  ]);
  parts.add(halfCone, ROOF, at(0, eave + 0.7, -length / 2));
  // The bell turret over the front gable, with a spire and a cross.
  parts.add(
    blockGeometry(0.8, 0.8, ridge - 0.3, ridge + 1.1, { ground: false, under: 0.35 }),
    WHITE,
    at(0, 0, length / 2 - 0.6),
  );
  for (const [lx, lz] of [
    [0, 0.41],
    [0, -0.41],
    [0.41, 0],
    [-0.41, 0],
  ]) {
    parts.box(lz ? 0.3 : 0.04, 0.45, lz ? 0.04 : 0.3, '#3a3a34', at(lx, ridge + 0.6, length / 2 - 0.6 + lz));
  }
  const spire = shadeByHeight(new THREE.ConeGeometry(0.62, 1.6, 4), [
    [-0.8, 0.8],
    [0.8, 1.06],
  ]);
  parts.add(spire, ROOF, at(0, ridge + 1.9, length / 2 - 0.6, { ry: rotation + Math.PI / 4 }));
  parts.box(0.06, 0.7, 0.06, '#6b6a5f', at(0, ridge + 3, length / 2 - 0.6));
  parts.box(0.36, 0.06, 0.06, '#6b6a5f', at(0, ridge + 3.15, length / 2 - 0.6));
  // The door, up two steps, a round window over it, and two tall windows down each side.
  const on = wallsOf(frame, { width, depth: length });
  addDoor(parts, on.front(0, 0.3), { width: 1.1, height: 2.1, color: '#5a3e2b', frame: SURROUND, rise: 0.3 });
  addRoundWindow(parts, on.front(0, 3.9), { radius: 0.3, frame: SURROUND });
  const tallWindow = { width: 0.5, height: 1.35, style: { ...WINDOWS.shed, frame: SURROUND, bars: [0, 2] } };
  for (const side of ['left', 'right']) {
    for (const lz of [-1, 1]) addWindow(parts, on[side](lz, 1.95), tallWindow);
  }
  // A bench in front, looking down the valley.
  addBench(parts, at(0, 0, length / 2 + 2), { width: 1.8 });
  scene.add(parts.mesh());

  // The walls, the rounded apse at the back and the bench.
  obstacles.push(walls, { ...local(0, -length / 2), radius: 1.8 });
  obstacles.push({ ...local(0, length / 2 + 2.2), radius: 0.9 });
}
