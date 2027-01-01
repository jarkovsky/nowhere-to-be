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

const RED = '#c8402f';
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
 * The garage from its models (models/footgarage.py, garageyard.py and fuelpump.py), with the simple
 * shape of one of the cars on its lift.
 */
function* standGarage({ at, rotation }, parts, glow) {
  const [workshop, yard, small, car] = ['footgarage', 'garageyard', 'fuelpump', ON_LIFT.file].map(fileOf);
  yield 'garage';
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

  yield* standGarage(frame, parts, glow);
  yield 'footgarage';
  obstacles.push(...solidsOf(frame));

  group.add(yield* parts.meshSlices());
  const lit = lampMaterial({ emissive: '#ffcf7a' });
  group.add(lampMesh(glow, lit));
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
