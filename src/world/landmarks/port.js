// The container quay at work (see HARBOUR.berths and HARBOUR.containers in layout.js): a big
// container ship tied up at the northern berth, stacked high with containers, a bulk carrier at
// the southern one, and three gantry cranes on their rails along the quay's edge, two of them over
// the container ship with their booms out, each slowly lifting a container off it, carrying it in
// and setting it down on one waiting on the apron between its legs, then taking it back, and the
// third with its boom raised over the bulk carrier. The ships' hulls lie in the water off the
// kerbs; what stands on the quay (the cranes' feet, the bollards, the waiting containers) is solid.
// The hull and the helpers for placing parts in a frame of their own are used by the shipyard and
// the port town too.
import * as THREE from 'three';
import { createRandom, smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { HARBOUR, SEA } from '../layout.js';
import { PartsBuilder } from '../build.js';
import { fileOf } from '../../vehicles/modelled.js';
import { BOX, CONTAINERS, container, containerBlockSlices, containerGeometry, hideInner } from './containers.js';
import { drawCraft, lightsOf, pointOf } from './craft.js';
import { raise } from './raised.js';

export const WHITE = '#e9e5da';
export const CRANE = '#c8952f';
export const ROPE = '#d8cfb4';
const GLASS = '#3c4a52';

const turn = new THREE.Quaternion();
const spin = new THREE.Euler();
const up = new THREE.Vector3(0, 1, 0);

/**
 * Parts placed in a frame of their own: at (x, y, z) turned by `rotation` about Y, with local +Z
 * its front. Gives `box`, `add` and `beam` as PartsBuilder's, in the frame.
 */
export function inFrame(parts, x, y, z, rotation) {
  const base = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromAxisAngle(up, rotation),
    new THREE.Vector3(1, 1, 1),
  );
  const at = ({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}) =>
    base
      .clone()
      .multiply(
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          turn.setFromEuler(spin.set(rx, ry, rz, 'YXZ')),
          new THREE.Vector3(sx, sy, sz),
        ),
      );
  const point = p => new THREE.Vector3(p.x, p.y, p.z).applyMatrix4(base);
  return {
    box: (w, h, d, color, t) => parts.box(w, h, d, color, at(t)),
    add: (geometry, color, t) => parts.add(geometry, color, at(t)),
    beam: (from, to, thickness, color, height) => parts.beam(point(from), point(to), thickness, color, height),
    /** Where a point of the frame lies in the world. */
    world: (lx, ly, lz) => point({ x: lx, y: ly, z: lz }),
  };
}

/** A mooring bollard on the quay at (x, z), solid. */
export function bollard(parts, obstacles, x, z) {
  parts.add(new THREE.CylinderGeometry(0.28, 0.32, 0.7, 8), '#3b3f42', { x, y: SEA.quay + 0.35, z });
  parts.add(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 8), '#3b3f42', { x, y: SEA.quay + 0.72, z });
  obstacles.push({ x, z, radius: 0.35 });
}

/** A mooring line from `from` to `to`, sagging a little on its way: two straight pieces with a bend low in the middle. */
export function rope(parts, from, to) {
  const middle = {
    x: (from.x + to.x) / 2,
    y: Math.min(from.y, to.y) + Math.abs(to.y - from.y) * 0.25 - 0.4,
    z: (from.z + to.z) / 2,
  };
  parts.beam(from, middle, 0.12, ROPE);
  parts.beam(middle, to, 0.12, ROPE);
}

/** The container ship's numbers: where it lies, its frame's turn (its bow to the north) and its size. */
const SHIP = (() => {
  const berth = HARBOUR.berths[0];
  return { x: berth.x, z: berth.z, rotation: Math.PI, length: 146, beam: 26, draught: 8, freeboard: 9 };
})();

/** The bays of containers along the container ship, each the middle of one 40-foot box along it. */
const BAYS = Array.from({ length: 8 }, (_, k) => -42 + k * 12.8);

/** Where a point along the container ship (its own z) lies in the world's z. */
const shipZ = lz => SHIP.z - lz;

/** The working cranes, each over a bay of the container ship, and the parked one over the bulk carrier. */
const CRANES = [
  { bay: 2, phase: 0 },
  { bay: 6, phase: 41 },
].map(({ bay, phase }) => ({ z: shipZ(BAYS[bay]), bay, phase, working: true }));
CRANES.push({ z: HARBOUR.berths[1].z + 6, working: false });

/** The rails' x, the seaward one first. */
const [SEA_RAIL, LAND_RAIL] = HARBOUR.containers.rails.map(rail => rail.from.x);
/** How far either side of the crane's middle its legs stand along the rails, and how high its boom is. */
const LEG = 9;
const BOOM = SEA.quay + 38;
/** Where a working crane sets its container down: on one waiting on the apron between its legs. */
const LANDING_X = (SEA_RAIL + LAND_RAIL) / 2 + 2;

/** Which container on the ship each working crane lifts: across the bay, and the tier it sits on. */
const SLOT = { across: 3, tier: 3 };

/** The colour of the container ship's hull and of the bulk carrier's. */
const SHIP_BLUE = '#41689c';
const CARRIER_GREEN = '#4c6b55';
/** Further from the camera than this, in metres, a ship, a crane and a block of containers on deck are drawn plainer. */
const SHIP_FAR = 220;
const CRANE_FAR = 160;
const BLOCK_FAR = 60;

/**
 * One of the big ships as the model `found` (see models/boxship.py): its bow towards +Z of a frame at (x, z) turned
 * by `rotation`, its hull painted `color`, and `size` as [across, up, along] times as large as the file has it.
 */
function bigShip(group, lit, found, { x, z, rotation, color, size = [1, 1, 1], leave }) {
  const ship = drawCraft(found, {
    paint: ({ name }) => (/painted|rib/.test(name) ? color : null),
    leave,
    far: SHIP_FAR,
  });
  ship.position.set(x, SEA.level, z);
  ship.rotation.y = rotation + Math.PI;
  ship.scale.set(...size);
  group.add(ship);
  lightsOf(found, ship, lit);
  return ship;
}

/** The container ship: hull, bridge house and funnel at the stern, containers on deck, lines to the quay. */
function* containerShip(group, parts, lit, lines) {
  const { x, z, rotation, length, beam, freeboard: deckY } = SHIP;
  const frame = inFrame(parts, x, SEA.level, z, rotation);
  const found = fileOf('boxship');
  yield 'hull';
  const ship = bigShip(group, lit, found, { x, z, rotation, color: SHIP_BLUE });
  yield 'hull';
  // The containers: ten across in each bay, two to six high.
  const random = createRandom(5150);
  const across = 10;
  const boxes = BAYS.map((bz, b) => {
    const working = CRANES.find(crane => crane.working && crane.bay === b);
    const bay = [];
    for (let i = 0; i < across; i++) {
      const tiers = working ? (i === SLOT.across ? SLOT.tier : 3 + (i % 2)) : 2 + Math.floor(random() * 5);
      for (let t = 0; t < tiers; t++) {
        const color = CONTAINERS[Math.floor(random() * CONTAINERS.length)];
        // The foremost bay is two narrower, for there the hull draws in to the bow.
        if (b === BAYS.length - 1 && (i === 0 || i === across - 1)) continue;
        // The ship's frame is turned half round: its own x and z run backwards in the world.
        bay.push({
          x: x - (i - (across - 1) / 2) * BOX.width,
          y: SEA.level + deckY + 0.4 + BOX.height * (t + 0.5),
          z: z - bz,
          color,
          doors: i % 2 ? 1 : -1,
          key: [-i, -b, t],
        });
      }
    }
    return bay;
  });
  // Two bays to a block, so that those further along the ship are drawn plainer.
  hideInner(boxes.flat(), box => box.key);
  yield 'hull';
  for (let b = 0; b < BAYS.length; b += 2) {
    group.add(yield* containerBlockSlices([...boxes[b], ...boxes[b + 1]], BLOCK_FAR));
    yield 'containers';
  }
  // A gangway down to the quay amidships, and the pilot ladder on the side to the sea. The ship's
  // frame is turned half round, so the quay lies along its own +x.
  const quaySide = beam / 2;
  const edge = pointOf(found, ship, 'gangway').y - SEA.level + 0.2;
  gangway(parts, frame, quaySide, edge, -30);
  pilotLadder(frame, -quaySide, edge, 6);
  // Lines from the bow and stern, and two springs, to bollards along the quay.
  for (const [k, lz] of [length / 2 - 6, length / 2 - 34, -length / 2 + 30, -length / 2 + 5].entries()) {
    const out = lz > 0 ? 14 : -10;
    lines.push({ z: shipZ(lz + out), to: pointOf(found, ship, MOORINGS[k]) });
  }
}

/** Where the lines leave a big ship, from the bow aft: the names of the points in its file. */
const MOORINGS = ['moor.a', 'moor.b', 'moor.c', 'moor.d'];

/** A gangway from the deck down to the coping at the quay's edge, `side` the hull's side to the quay in the ship's frame. */
function gangway(parts, frame, side, deckY, lz) {
  const out = Math.sign(side);
  const foot = frame.world(side + out * 4.5, SEA.quay - SEA.level + 0.25, lz);
  const head = frame.world(side - out * 0.6, deckY - 0.2, lz + 6);
  parts.beam(foot, head, 1.1, '#8b8f8e', 0.14);
  // The treads across it, and a handrail on posts along each side.
  const along = head.clone().sub(foot);
  const across = new THREE.Vector3(along.z, 0, -along.x).setLength(0.54);
  const [rail, step] = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0.1, 0)];
  for (let k = 1; k < 12; k++) {
    const at = foot
      .clone()
      .addScaledVector(along, k / 12)
      .add(step);
    parts.beam(at.clone().sub(across), at.clone().add(across), 0.12, '#6d7271', 0.06);
  }
  for (const s of [-1, 1]) {
    const side = across.clone().multiplyScalar(s);
    parts.beam(foot.clone().add(side), head.clone().add(side), 0.08, WHITE, 0.26);
    parts.beam(foot.clone().add(side).add(rail), head.clone().add(side).add(rail), 0.07, WHITE);
    for (const t of [0.02, 0.34, 0.66, 0.98]) {
      const post = foot.clone().addScaledVector(along, t).add(side);
      parts.beam(post, post.clone().add(rail), 0.06, WHITE);
    }
  }
}

/** A rope ladder hanging down the hull's side at `side` (in the ship's frame), for the pilot. */
function pilotLadder(frame, side, deckY, lz) {
  const x = side + Math.sign(side) * 0.15;
  for (let k = 0; k < 9; k++) frame.box(0.3, 0.08, 0.9, '#b48a52', { x, y: deckY - 0.8 - k, z: lz });
  frame.box(0.05, 9, 0.05, ROPE, { x, y: deckY - 4.8, z: lz - 0.4 });
  frame.box(0.05, 9, 0.05, ROPE, { x, y: deckY - 4.8, z: lz + 0.4 });
}

/** The bulk carrier at the southern berth: a long hull with seven hatches, deck cranes and its bridge at the stern. */
function bulkCarrier(group, parts, lit, lines) {
  const berth = HARBOUR.berths[1];
  const [length, beam, draught, freeboard] = [132, 24, 9, 6.5];
  const frame = inFrame(parts, berth.x, SEA.level, berth.z, 0);
  const found = fileOf('boxship');
  // A shorter, lower sister of the container ship, without what that has on deck for its boxes.
  const ship = bigShip(group, lit, found, {
    ...berth,
    rotation: 0,
    color: CARRIER_GREEN,
    size: [beam / SHIP.beam, 0.86, length / SHIP.length],
    leave: ({ name }) => name.startsWith('boxes'),
  });
  // The hatches, each a raised coaming with a cover across it.
  for (let k = 0; k < 7; k++) {
    const hz = -length / 2 + 32 + k * 13;
    frame.box(beam - 7, 2.4, 9.6, '#7d4f3e', { y: freeboard + 0.4, z: hz });
    // Two leaves that meet over the middle, a little proud of the coaming, with ribs across them.
    for (const side of [-1, 1]) {
      frame.box((beam - 6.8) / 2 - 0.08, 0.55, 9.9, '#5f7f68', {
        x: (side * (beam - 6.8)) / 4,
        y: freeboard + 1.85,
        z: hz,
      });
      for (const dz of [-3, 0, 3]) {
        frame.box((beam - 7.6) / 2, 0.16, 0.3, '#4f6a55', {
          x: (side * (beam - 7)) / 4,
          y: freeboard + 2.18,
          z: hz + dz,
        });
      }
    }
    // A deck crane between every other pair of hatches.
    if (k % 2 === 0 && k < 6) deckCrane(frame, freeboard - 0.8, hz + 6.5);
  }
  const quaySide = -beam / 2;
  const edge = pointOf(found, ship, 'gangway').y - SEA.level + 0.2;
  gangway(parts, frame, quaySide, edge, -20);
  for (const [k, lz] of [length / 2 - 5, length / 2 - 30, -length / 2 + 28, -length / 2 + 4].entries()) {
    const out = lz > 0 ? 12 : -12;
    lines.push({ z: berth.z + lz + out, to: pointOf(found, ship, MOORINGS[k], true) });
  }
}

/** A deck crane at `z` along the ship: a post with a turning house on it, a cab, and its jib laid up over the next hatch. */
function deckCrane(frame, deck, z) {
  const [head, tip] = [deck + 10.4, { x: 2.4, y: deck + 20.5, z: z + 12 }];
  frame.box(2.1, 8.4, 2.1, WHITE, { y: deck + 4.2, z });
  frame.box(3, 3, 3.4, WHITE, { y: deck + 9.7, z });
  frame.box(1.3, 1.5, 1.3, GLASS, { x: 1.75, y: deck + 9.6, z: z + 1.3 });
  for (const x of [-0.85, 0.85])
    frame.beam({ x, y: deck + 9.2, z: z + 1.6 }, { ...tip, x: tip.x + x * 0.5 }, 0.45, CRANE, 0.8);
  for (const t of [0.35, 0.7]) {
    frame.box(1.5, 0.3, 0.3, CRANE, { x: tip.x * t, y: deck + 9.2 + (tip.y - deck - 9.2) * t, z: z + 1.6 + 10.4 * t });
  }
  // The ropes that hold it up, from the top of the house, and the hook's.
  for (const x of [-0.5, 0.5])
    frame.beam({ x, y: head + 0.7, z: z - 0.8 }, { ...tip, x: tip.x + x * 0.4 }, 0.09, '#3b3f42');
  frame.box(1.5, 0.7, 0.7, CRANE, tip);
  frame.box(0.09, 5, 0.09, '#3b3f42', { ...tip, y: tip.y - 2.6 });
  frame.box(0.5, 0.9, 0.5, CRANE, { ...tip, y: tip.y - 5.4 });
}

/** How far the boom of the crane at rest is turned up, in degrees, as models/portcrane.py has its stays. */
const RAISED = 76;

/** The gantry cranes as models (see models/portcrane.py): a function that makes one, its boom out or raised. */
function craneModels(group, lit) {
  const found = fileOf('portcrane');
  const hinge = found.node('boom').modelMatrix;
  // The boom and what hangs from it, turned up about its hinge. The far one is in the file as it lies out.
  const lifted = hinge
    .clone()
    .multiply(new THREE.Matrix4().makeRotationX(THREE.MathUtils.degToRad(RAISED)))
    .multiply(hinge.clone().invert());
  const poses = [true, false].map(working => ({
    leave: ({ name }) => /^(trolley|spreader|glow\.cab)$/.test(name) || name === (working ? 'stay.up' : 'stay.down'),
    place: ({ name, modelMatrix }) =>
      !working && /boom/.test(name) ? lifted.clone().multiply(modelMatrix) : modelMatrix,
    far: CRANE_FAR,
  }));
  const made = [null, null];
  return ({ z, working }) => {
    const pose = working ? 0 : 1;
    // Cranes that stand alike share their shapes.
    const crane = made[pose] ? made[pose].clone() : drawCraft(found, poses[pose]);
    made[pose] = crane;
    crane.position.set((SEA_RAIL + LAND_RAIL) / 2, SEA.quay, z);
    crane.rotation.y = -Math.PI / 2;
    group.add(crane);
    lightsOf(found, crane, lit, poses[pose]);
  };
}

/** What is solid of a gantry crane at `z`: its feet. The seaward ones reach the kerb, so no slot is left between. */
function craneFeet(obstacles, { z }) {
  for (const side of [-1, 1]) {
    obstacles.push({ x: SEA_RAIL + 0.35, z: z + side * LEG, halfX: 1.55, halfZ: 3, rotation: 0, radius: 0.05 });
    obstacles.push({ x: LAND_RAIL, z: z + side * LEG, halfX: 1.2, halfZ: 3, rotation: 0, radius: 0.05 });
  }
}

/** The trolley with its cab, and the spreader, of a crane. */
function trolleyModels() {
  const found = fileOf('portcrane');
  return [['trolley', 'glow.cab'], ['spreader']].map(only => {
    const parts = new PartsBuilder();
    raise(found, { parts }, { x: 0, y: 0, z: 0, ry: Math.PI / 2 }, { only });
    return parts.mesh();
  });
}

/** The parts of a working crane that move: the trolley on the boom, its ropes, the spreader and the container it carries. */
function craneMovers(group, crane) {
  const [trolley, spreader] = trolleyModels();
  const ropes = new PartsBuilder();
  for (const [dx, dz] of [
    [-1, -2.5],
    [1, -2.5],
    [-1, 2.5],
    [1, 2.5],
  ]) {
    ropes.box(0.08, 1, 0.08, '#2e3133', { x: dx, y: -0.5, z: dz });
  }
  const rope = ropes.mesh({ castShadow: false });
  const carried = container({ x: 0, y: -BOX.height / 2, z: 0, color: CONTAINERS[crane.bay % CONTAINERS.length] });
  for (const mesh of [trolley, rope, spreader, carried]) group.add(mesh);
  return { trolley, rope, spreader, carried };
}

/** Where a working crane's container stands on the ship, and where it is set down on the apron, as the top of each. */
function craneSpots(crane) {
  const across = (SLOT.across - 4.5) * BOX.width;
  // The ship's frame is turned half round: its own x runs west in the world.
  const shipX = SHIP.x - across;
  const shipTop = SEA.level + SHIP.freeboard + 0.4 + BOX.height * (SLOT.tier + 1);
  const apronTop = SEA.quay + BOX.height * 2;
  return { shipX, shipTop, apronX: LANDING_X, apronTop, z: crane.z };
}

/**
 * The crane's round, as [seconds, where the trolley is from 0 (over the apron) to 1 (over the
 * ship), how far down the spreader hangs from 0 (high) to 1 (on the box), and whether it carries the box].
 */
const ROUND = [
  [0, 1, 0, false],
  [9, 1, 1, false],
  [12, 1, 1, true],
  [21, 1, 0, true],
  [37, 0, 0, true],
  [46, 0, 1, true],
  [49, 0, 1, false],
  [58, 0, 0, false],
  [66, 0, 0, false],
  [75, 0, 1, false],
  [78, 0, 1, true],
  [87, 0, 0, true],
  [103, 1, 0, true],
  [112, 1, 1, true],
  [115, 1, 1, false],
  [124, 1, 0, false],
  [132, 1, 0, false],
];
const ROUND_LENGTH = ROUND[ROUND.length - 1][0];

/** Where the round is `time` seconds in: { along, down, carried, onShip } (see ROUND). */
export function craneAt(time) {
  const t = ((time % ROUND_LENGTH) + ROUND_LENGTH) % ROUND_LENGTH;
  let k = 0;
  while (k < ROUND.length - 2 && ROUND[k + 1][0] <= t) k++;
  const [t0, a0, d0, c0] = ROUND[k];
  const [t1, a1, d1] = ROUND[k + 1];
  const f = smoothstep((t - t0) / (t1 - t0), 0, 1);
  // The box rests on the ship from the end of the round until it is lifted, and again after it is brought back.
  const onShip = t < 12 || t >= 115;
  return { along: a0 + (a1 - a0) * f, down: d0 + (d1 - d0) * f, carried: c0, onShip };
}

/** Builds it all at once (see portSlices). */
export const buildPort = (group, obstacles) => runToEnd(portSlices(group, obstacles));

/**
 * Everything of the container quay's ships and cranes (see the top of this file), into `group`, with its solid parts added to `obstacles`.
 * It yields between its parts, so the game can build it a slice at a time (see core/slices.js).
 */
export function* portSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.05 });
  const lit = new PartsBuilder();
  const lines = [];
  yield* containerShip(group, parts, lit, lines);
  yield 'ship';
  bulkCarrier(group, parts, lit, lines);
  yield 'carrier';
  // The bollards the lines are made fast to, one shared by lines that come ashore close together.
  const posts = [];
  for (const line of lines.sort((a, b) => a.z - b.z)) {
    const near = posts.find(z => Math.abs(z - line.z) < 7);
    const z = near ?? line.z;
    if (near === undefined) {
      posts.push(z);
      bollard(parts, obstacles, HARBOUR.front - 1.05, z);
    }
    rope(parts, { x: HARBOUR.front - 1.05, y: SEA.quay + 0.6, z }, line.to);
  }
  yield 'moorings';
  const stand = craneModels(group, lit);
  yield 'moorings';
  for (const crane of CRANES) {
    stand(crane);
    craneFeet(obstacles, crane);
    yield 'cranes';
  }
  // The container waiting on the apron under each working crane, which the crane's own is set down on.
  for (const crane of CRANES.filter(c => c.working)) {
    const color = CONTAINERS[(crane.bay + 3) % CONTAINERS.length];
    const waiting = { x: LANDING_X, y: SEA.quay + BOX.height / 2, z: crane.z, color, hidden: ['bottom'] };
    parts.add(containerGeometry([waiting]), null);
    obstacles.push({
      x: LANDING_X,
      z: crane.z,
      halfX: BOX.width / 2,
      halfZ: BOX.length / 2,
      rotation: 0,
      radius: 0.05,
    });
  }
  yield 'cranes';
  group.add(parts.mesh());
  yield 'meshes';
  const lamps = new THREE.MeshLambertMaterial({ color: '#4a5660', emissive: '#ffd890', emissiveIntensity: 0 });
  group.add(lit.mesh({ material: lamps, castShadow: false }));
  const working = CRANES.filter(c => c.working).map(crane => ({
    crane,
    spots: craneSpots(crane),
    ...craneMovers(group, crane),
  }));
  let time = 0;
  const place = ({ crane, spots, trolley, rope, spreader, carried }) => {
    const at = craneAt(time + crane.phase);
    const x = spots.apronX + (spots.shipX - spots.apronX) * at.along;
    const low = at.along > 0.5 ? spots.shipTop : spots.apronTop;
    const high = BOOM - 6;
    const bottom = high + (low - high) * at.down;
    trolley.position.set(x, BOOM + 2.4, crane.z);
    // From the sheaves of the trolley down to those of the spreader.
    rope.position.set(x, BOOM + 1.9, crane.z);
    rope.scale.y = BOOM + 1.9 - (bottom + 1.1);
    spreader.position.set(x, bottom, crane.z);
    if (at.carried) carried.position.set(x, bottom, crane.z);
    else if (at.onShip) carried.position.set(spots.shipX, spots.shipTop, crane.z);
    else carried.position.set(spots.apronX, spots.apronTop, crane.z);
  };
  working.forEach(place);
  return {
    update(dt, night = 0) {
      time += dt;
      working.forEach(place);
      lamps.emissiveIntensity = night * 1.4;
    },
  };
}

export { BOOM, CRANES, SHIP, LANDING_X };
