// The village garage by the road in, as such places were in the 1950s: one round-topped pump on its
// island under a small flat canopy on two posts, a workshop behind with its door open on a car on
// a lift, a stack of tyres, oil drums, an air hose on a stand, and by the road a round sign on a
// tall post. It stands as the petrol station in the desert does, with the car stopping in a ring on
// the far side of the island from the road (see PUMPS in layout.js, world/pumps.js and
// core/refuel.js, which fill the car and light the pump's lamps). The lamps and windows light at night.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { smoothstep } from '../../core/math.js';
import { FOOTHILLS, PUMPS } from '../layout.js';
import { PartsBuilder } from '../build.js';
import { createPath } from '../path.js';
import { roofOverBox } from '../roofs.js';
import { ribbonMesh, ribbonSlices } from '../scenery.js';
import { fileOf } from '../../vehicles/modelled.js';
import { standPump } from '../pumps.js';
import { framer } from './frame.js';
import { lampMaterial, lampMesh, raise } from './raised.js';
import { STONE, TRIM, WOOD, createGlowMaterial, halfHipRoof, window } from './footkit.js';

const RED = '#c8402f';
const CREAM = '#e9e1cc';
const IRON = '#2f3331';
const ROOF = '#7d8782';
const BLUE = '#2f5f86';

/** Where the pump stands, and the posts of the canopy over it. */
const { x: PUMP_X, z: PUMP_Z } = PUMPS.find(({ id }) => id === 'foothills garage').pump;
const POSTS = [PUMP_X - 2.6, PUMP_X + 2.8];
/** The workshop: its middle, how wide and deep it is, and its door. */
const SHOP = { x: -1.2, z: -8, width: 9.4, depth: 5 };
const DOOR = { x: -1.6, width: 3.6, height: 2.8 };
/** What stands about: the tyres, the drums in their colours, the air for tyres, and the sign across the road. */
const TYRES = [5.2, -5.4];
const DRUMS = [BLUE, RED, '#d9a73a'];
const drumAt = k => [-7.1 + (k % 2) * 0.66, -6.5 + k * 0.55];
const AIR = [-5.1, -4.7];
const SIGN = [-3, 25.5];
/** How high the lift holds its car, and the car. */
const LIFT = 1.12;
const ON_LIFT = { file: 'shorty', paint: '#5a8fb0' };

/**
 * The garage as it is where its models are there (models/footgarage.py, garageyard.py and
 * fuelpump.py), with the simple shape of one of the cars on its lift. False where they are not, and
 * the garage is built in code.
 */
function* modelledGarage({ at, rotation }, parts, glow) {
  const [workshop, yard, small, car] = ['footgarage', 'garageyard', 'fuelpump', ON_LIFT.file].map(fileOf);
  yield 'garage';
  if (!workshop || !yard || !small || !car) return false;
  const into = { parts, glow };
  // The back of the room shines less than its lamps, so what stands before it shows, and the windows a little less.
  const bright = name => (name === 'glow.back' ? 0.45 : name.startsWith('glow.pane') ? 0.8 : 1);
  raise(workshop, into, at(SHOP.x, 0, SHOP.z), { bright });
  yield 'garage';
  raise(yard, into, at(PUMP_X + 0.1, 0, PUMP_Z), { only: ['canopy', 'post', 'lamp', 'glow.lamp'] });
  raise(yard, into, at(SIGN[0], 0, SIGN[1]), { only: ['sign', 'face'] });
  raise(yard, into, at(TYRES[0], 0.02, TYRES[1]), { only: ['tyre'] });
  standPump(parts, at(PUMP_X, 0, PUMP_Z));
  yield 'garage';
  raise(small, into, at(PUMP_X - 1.2, 0.19, PUMP_Z), { only: ['bin'] });
  raise(small, into, at(AIR[0], 0, AIR[1]), { only: ['air'] });
  DRUMS.forEach((tint, k) => {
    const [x, z] = drumAt(k);
    raise(small, into, at(x, 0.02, z), { only: ['drum'], tint });
  });
  // The car, nose out.
  yield 'garage';
  const { x, y, z } = at(DOOR.x, LIFT, SHOP.z - 0.1);
  const place = new THREE.Matrix4().makeRotationY(rotation + Math.PI).setPosition(x, y, z);
  for (const node of car.nodes.values()) {
    if (!node.isFar) continue;
    const tint = node.name === 'far.painted' ? ON_LIFT.paint : null;
    parts.add(node.geometry, tint, place.clone().multiply(node.modelMatrix));
  }
  return true;
}

/** The pump built in code: a red body with a cream band under a rounded top and a glass globe, on its island. */
function pump(parts, glow, at) {
  const [x, z] = [PUMP_X, PUMP_Z];
  // The island: a low kerb, with the pump and the posts of the canopy on it.
  parts.box(6.4, 0.2, 1.3, '#cfcabb', at(x + 0.1, 0.1, z));
  parts.box(0.8, 1.35, 0.5, RED, at(x, 0.88, z));
  parts.box(0.84, 0.16, 0.54, CREAM, at(x, 1.2, z));
  parts.add(new THREE.CylinderGeometry(0.4, 0.4, 0.5, 10).rotateX(Math.PI / 2), RED, at(x, 1.55, z));
  parts.box(0.1, 0.18, 0.1, IRON, at(x, 1.95, z));
  parts.add(new THREE.SphereGeometry(0.2, 8, 6), '#f4efdc', at(x, 2.2, z));
  glow.box(0.16, 0.16, 0.16, '#ffffff', at(x, 2.2, z));
  // The face away from the bay: a window and a hose hanging in its holster.
  parts.box(0.48, 0.24, 0.04, '#2c3a3f', at(x, 1.38, z + 0.27));
  parts.beam(at(x + 0.42, 1.5, z + 0.1), at(x + 0.5, 0.9, z + 0.18), 0.05, IRON);
  parts.box(0.1, 0.3, 0.12, IRON, at(x + 0.46, 0.8, z + 0.2));
  // The canopy: flat, on two posts, with a red fascia and two lamps under it.
  for (const px of POSTS) parts.box(0.2, 3.4, 0.2, CREAM, at(px, 1.7, z));
  parts.box(6.4, 0.3, 4.2, CREAM, at(x + 0.1, 3.5, z));
  parts.box(6.5, 0.36, 4.3, RED, at(x + 0.1, 3.51, z));
  for (const lx of [x - 1, x + 1.2]) glow.box(0.9, 0.05, 0.3, '#ffffff', at(lx, 3.3, z));
}

/** A small car, blocky, standing on y = 0 with its nose along +Z: the one on the lift. */
function carOnLift(parts, at, x, z, lift) {
  const body = '#5a8fb0';
  parts.box(1.7, 0.55, 3.7, body, at(x, lift + 0.55, z));
  parts.box(1.5, 0.5, 1.8, '#cfe3ee', at(x, lift + 1.05, z - 0.2));
  parts.box(1.52, 0.05, 1.82, body, at(x, lift + 1.33, z - 0.2));
  parts.box(1.2, 0.08, 0.3, '#e9e1cc', at(x, lift + 0.5, z + 1.9));
  for (const [wx, wz] of [
    [-0.85, 1.2],
    [0.85, 1.2],
    [-0.85, -1.2],
    [0.85, -1.2],
  ]) {
    parts.add(
      new THREE.CylinderGeometry(0.34, 0.34, 0.24, 10).rotateZ(Math.PI / 2),
      '#2b2b2b',
      at(x + wx, lift + 0.34, z + wz),
    );
  }
}

/** The workshop built in code. */
function workshop(parts, glow, frame) {
  const { at, local, rotation } = frame;
  const [eave, ridge] = [3.4, 4.7];
  const { x: cx, z: cz, width, depth } = SHOP;
  const front = cz + depth / 2;
  const door = DOOR;
  // The walls: the back and two ends whole, the front either side of the door and above it.
  parts.box(width + 0.3, 0.4, depth + 0.3, STONE, at(cx, 0.05, cz));
  parts.box(width, eave, 0.2, CREAM, at(cx, eave / 2, cz - depth / 2 + 0.1));
  for (const side of [-1, 1]) parts.box(0.2, eave, depth, CREAM, at(cx + side * (width / 2 - 0.1), eave / 2, cz));
  const left = door.x - door.width / 2 - (cx - width / 2);
  const right = cx + width / 2 - (door.x + door.width / 2);
  parts.box(left, eave, 0.2, CREAM, at(cx - width / 2 + left / 2, eave / 2, front - 0.1));
  parts.box(right, eave, 0.2, CREAM, at(cx + width / 2 - right / 2, eave / 2, front - 0.1));
  parts.box(door.width, eave - door.height, 0.2, CREAM, at(door.x, (eave + door.height) / 2, front - 0.1));
  parts.box(width + 0.04, 0.3, 0.06, RED, at(cx, door.height + 0.05, front + 0.02));
  // The roof, with its ridge along the front, and the floor inside.
  const { roof, ends } = halfHipRoof(depth, width, eave, ridge, 0.5, 0.9);
  const turn = at(cx, 0, cz, { ry: rotation + Math.PI / 2 });
  parts.add(roof, ROOF, turn);
  parts.add(ends, CREAM, turn);
  parts.box(width - 0.4, 0.06, depth - 0.4, '#8c8a82', at(cx, 0.3, cz));
  // The door, slid open to the side on a rail, and a window beside it.
  parts.box(
    door.width - 0.2,
    door.height - 0.1,
    0.08,
    BLUE,
    at(door.x + door.width / 2 + 1.5, door.height / 2, front + 0.14),
  );
  parts.box(door.width + 3.4, 0.08, 0.08, IRON, at(door.x + 1.4, door.height + 0.25, front + 0.14));
  window(parts, glow, at(cx + 3.4, 1.7, front), rotation, { width: 1.1, height: 1.0, shutters: null });
  // Inside, lit: a lamp on the ceiling and the car on a lift, two posts with arms under it.
  glow.box(1.4, 0.06, 0.4, '#ffffff', at(cx - 1.2, eave - 0.2, cz));
  for (const sx of [-1.25, 1.25]) {
    parts.box(0.18, 2.4, 0.18, IRON, at(door.x + sx, 1.2, cz));
    parts.box(0.5, 0.1, 3.2, IRON, at(door.x + sx * 0.84, 1.2, cz));
  }
  carOnLift(parts, at, door.x, cz, 1.25);
  // A bench with tools along the back wall, and a chimney stack with a cap.
  parts.box(2.6, 0.9, 0.6, WOOD, at(cx + 2.8, 0.75, cz - 1.9));
  parts.box(0.5, 0.2, 0.3, RED, at(cx + 2.4, 1.3, cz - 1.9));
  const stack = local(cx + 3, cz - 1);
  parts.box(0.7, 2.0, 0.7, '#a29e92', { x: stack.x, y: at(0, ridge + 0.2, 0).y, z: stack.z, ry: rotation });
}

/** What stands about, built in code: a stack of five tyres in a tilting column, a set of oil drums, an air hose on a stand and the sign. */
function yard(parts, { at }) {
  const tyres = TYRES;
  for (let k = 0; k < 5; k++) {
    parts.add(
      new THREE.TorusGeometry(0.34, 0.14, 6, 12).rotateX(Math.PI / 2),
      '#2b2b2b',
      at(tyres[0] + (k % 2) * 0.05, 0.14 + k * 0.28, tyres[1], { ry: k * 0.9 }),
    );
  }
  DRUMS.forEach((paint, k) => {
    const [x, z] = drumAt(k);
    parts.add(new THREE.CylinderGeometry(0.3, 0.3, 0.92, 10), paint, at(x, 0.46, z));
  });
  // The air stand: a post with a dial and a hose looped on a hook, by the workshop wall.
  const [sx, sz] = AIR;
  parts.box(0.14, 1.2, 0.14, IRON, at(sx, 0.6, sz));
  parts.box(0.3, 0.3, 0.12, RED, at(sx, 1.3, sz));
  parts.add(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 8).rotateX(Math.PI / 2), '#f4efdc', at(sx, 1.3, sz + 0.09));
  parts.beam(at(sx + 0.15, 1.2, sz), at(sx + 0.5, 0.8, sz + 0.1), 0.04, IRON);
  parts.beam(at(sx + 0.5, 0.8, sz + 0.1), at(sx + 0.25, 0.5, sz + 0.1), 0.04, IRON);
  // The sign by the road, on its far side, on a tall post: a round board with a pump on it in white on red, facing both ways along the road.
  const [gx, gz] = SIGN;
  parts.add(new THREE.CylinderGeometry(0.1, 0.12, 7, 8), '#7d7f79', at(gx, 3, gz));
  parts.add(new THREE.CylinderGeometry(0.85, 0.85, 0.1, 16).rotateZ(Math.PI / 2), RED, at(gx, 6.2, gz));
  parts.add(new THREE.CylinderGeometry(0.95, 0.95, 0.06, 16).rotateZ(Math.PI / 2), TRIM, at(gx, 6.2, gz));
  for (const side of [-1, 1]) {
    const paint = (lz, ly, w, h, color) => parts.box(0.03, h, w, color, at(gx + side * 0.09, 6.2 + ly, gz + lz));
    paint(0, -0.3, 0.5, 0.18, TRIM);
    paint(0, 0.0, 0.34, 0.6, TRIM);
    paint(0, 0.22, 0.2, 0.14, RED);
    paint(0.26, 0.05, 0.1, 0.5, TRIM);
  }
}

/** What of the garage a car runs into. */
function solidsOf({ local, rotation }) {
  const [a, b] = POSTS.map(x => local(x, PUMP_Z));
  return [
    { ...local(SHOP.x, SHOP.z), halfX: SHOP.width / 2 + 0.3, halfZ: SHOP.depth / 2 + 0.3, rotation, radius: 0 },
    { ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.7 },
    { ...local(...TYRES), radius: 0.6 },
    { ...local(-6.8, -5.95), radius: 0.95 },
    { ...local(...AIR), radius: 0.35 },
    { ...local(...SIGN), radius: 0.3 },
  ];
}

export const buildFootGarage = (group, obstacles) => runToEnd(footGarageSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* footGarageSlices(group, obstacles) {
  const { garage } = FOOTHILLS;
  const frame = framer(garage);
  const { at, local } = frame;
  const parts = new PartsBuilder();
  const glow = new PartsBuilder();

  // The concrete of the forecourt out to the road's edge, as the desert station's.
  const { forecourt: f } = garage;
  const middle = (f.z0 + f.z1) / 2;
  const across = createPath([local(f.x0, middle), local(f.x1, middle)].map(p => [p.x, p.z]));
  group.add(ribbonMesh(yield* ribbonSlices(across, (f.z1 - f.z0) / 2, '#cdc8ba', { lift: 0.035, across: 20 })));

  const modelled = yield* modelledGarage(frame, parts, glow);
  yield 'footgarage';
  if (!modelled) {
    workshop(parts, glow, frame);
    pump(parts, glow, at);
    yard(parts, frame);
  }
  obstacles.push(...solidsOf(frame));

  group.add(yield* parts.meshSlices());
  const lit = modelled ? lampMaterial({ emissive: '#ffcf7a' }) : createGlowMaterial();
  group.add(modelled ? lampMesh(glow, lit) : glow.mesh({ material: lit, castShadow: false }));
  // The canopy over the pump, which keeps the rain off the island and the car beside it (see world/roofs.js).
  const floor = at(0, 0, 0).y;
  const canopy = roofOverBox({
    ...local(PUMP_X + 0.1, PUMP_Z),
    halfX: 3.25,
    halfZ: 2.15,
    rotation: frame.rotation,
    floor,
    height: () => floor + 3.33,
  });
  return {
    shelters: [canopy],
    update(night) {
      lit.emissiveIntensity = smoothstep(night, 0.3, 0.7) * 1.6;
    },
  };
}
