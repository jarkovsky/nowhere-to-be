// The car ferries, and the cars they bring: one on the fjord, between the quay at the head of the
// fjord and the one on the Lofoten coast at its far end, and one from the harbour's quay over to
// the island's. When a ferry ties up at the mainland end the cars it brought drive off and away up
// the road, and the ferry waits with its ramp down and an arrow over its deck. Drive aboard and
// stop, and once any friends coming along are aboard too it takes them all across. What a ferry
// does is worked out in core/ferry.js; this builds each one and its cars, and moves them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  GORGE_HULL,
  HULL,
  ICE_HULL,
  ISLAND_HULL,
  LANES,
  RAMP,
  RAMP_UP,
  allAboard,
  anyOn,
  carry,
  createFerry as createFerryState,
  deckHeight,
  headEnd,
  isCarrying,
  moor,
  onCarDeck,
  quayEnd,
  stepFerry,
  toLocal,
  toWorld,
  walls,
} from '../core/ferry.js';
import { createRandom, damp, smoothstep } from '../core/math.js';
import { createRest } from '../core/resting.js';
import { turnWheel } from '../core/standing.js';
import { steer } from '../core/steering.js';
import { chassisPose } from '../core/suspension.js';
import { canoeCamper, convertible } from '../vehicles/outings.js';
import {
  JOINED,
  camperVan,
  createVehicle,
  deliveryVan,
  finished,
  offRoader,
  pickup,
  saloon,
  vehicleSlices,
} from '../vehicles/traffic.js';
import { PartsBuilder } from './build.js';
import { canvasTexture } from './landmarks/signs.js';
import { onceHere } from './latecomers.js';
import * as layout from './layout.js';
import { createPath, headingOf } from './path.js';
import { addFloatingDeck, drivingHeight } from './terrain.js';
import { islandFerryModel } from './islandferry.js';
import { chainFerryModel } from './chainferry.js';
import { icebreakerModel } from './icebreaker.js';
import { roofOverBox } from './roofs.js';
import { laneMarks, modelledShip, railing } from './ships.js';

const {
  FERRY_QUAY,
  FJORD,
  FROZENSEA,
  GORGE,
  HARBOUR,
  HARBOUR_LANE,
  HARBOUR_QUAY,
  ISLAND_QUAY,
  LOFOTEN_QUAY,
  OUTER_ROAD,
  SEA,
  TRACKS,
} = layout;

const WHITE = '#f2efe6';
const HULL_PAINT = '#2b3a46';
const RED = '#b8352a';
const GLASS = '#3f5559';
const DECK = '#767a76';
const STEEL = '#5e676b';
const YELLOW = '#d8b23c';
/** How far from the middle of the outer road the cars that go on along it drive. */
const LANE = 2.3;
/** How far from the middle of the road up from the quay the cars keep, to its right. */
const KEEP_RIGHT = 1.2;
/** How fast the cars drive off the ferry and over the quay, and then up the road. */
const SLOW = 3;
const CRUISE = 6.5;
/** How far along its way a car leaving the ferry is clear of the quay, roughly. */
const CLEAR_OF_QUAY = 34;
/** Further than this from the player, a car that has driven away is gone. */
const GONE = 160;
/** Further than this from the player, a ferry and its cars are lost in the haze or too small to be seen moving. */
const WATCHED = 1000;
/** How far round the middles of the circles along a friend's outline the friend reaches, near enough. */
export const OUTLINE = 1.2;
/** How far a bow visor turns up to open, in radians. */
const VISOR_UP = 1.45;

/** The cars that come over on the ferry, a few at a time. */
const PASSENGERS = [
  convertible,
  offRoader('#3f6e9c', 'kayaks'),
  canoeCamper,
  deliveryVan,
  pickup,
  offRoader('#c9a13e', 'cans'),
];
/** The cars that come over from the island. */
const ISLANDERS = [offRoader('#5d7a52', 'cans'), pickup, saloon, camperVan];
/** Where the cars it brings stand on the deck, in its own frame from the end at the head of the fjord: across, and in from that end. */
const SLOTS = [
  { x: LANES[0], in: 3.4 },
  { x: LANES[2], in: 3.6 },
  { x: LANES[1], in: 4 },
];
/**
 * The ferry: a hull with a ramp at each end, casings along both sides, the wheelhouse on one and the
 * funnel on the other. Its `blocks` are boxes round its sides and upperworks for the camera to keep
 * out of (see core/camera.js), in its own frame: { x, z, halfX, halfZ } and how high they reach
 * over the water (`top`), each ramp's (`ramp`, its index in `ramps`) only while it is up.
 * `work`, where it has one, lights its windows at night.
 */
export function ferryModel() {
  const { halfLength: L, halfBeam: B, lanes, deck } = HULL;
  const side = (lanes + B) / 2;
  const wide = B - lanes;
  const casing = 2 * L - 8;
  const { root, ramps, work } = modelledFerry() ?? codeBuiltFerry();
  // A Norwegian flag on the mast, flying out from it.
  const flag = new THREE.Group();
  flag.position.set(lanes + 1.36, deck + 6.05, 0);
  const cloth = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.6),
    new THREE.MeshLambertMaterial({ map: flagTexture(), side: THREE.DoubleSide }),
  );
  cloth.position.x = 0.45;
  flag.add(cloth);
  root.add(flag);
  const blocks = [
    ...[-1, 1].flatMap(sx => [
      { x: sx * side, z: 0, halfX: wide / 2, halfZ: L, top: deck + 1 },
      { x: sx * side, z: 0, halfX: wide / 2, halfZ: casing / 2, top: deck + 3.45 },
    ]),
    { x: lanes + 1.1, z: 0, halfX: 1.25, halfZ: 3.4, top: deck + 4.4 },
    { x: -side, z: 0, halfX: 0.6, halfZ: 1.15, top: deck + 4.4 },
    ...[-1, 1].map((end, ramp) => ({ x: 0, z: end * (L + 0.4), halfX: lanes, halfZ: 0.45, top: deck + 2.5, ramp })),
  ];
  return { root, ramps, flag, blocks, work };
}

/** The ferry from its model (see models/fjordferry.py), with its railings and the marks on its deck, or null if there is none. */
function modelledFerry() {
  const { halfLength: L, halfBeam: B, lanes, deck } = HULL;
  const ship = modelledShip('fjordferry', parts => {
    laneMarks(parts, [(LANES[0] + LANES[1]) / 2, (LANES[1] + LANES[2]) / 2], L, deck);
    // Round the top of each casing, open where the wheelhouse stands and where the rescue boat swings out.
    const y = deck + 2.4;
    const [inner, outer] = [lanes + 0.1, B - 0.13];
    for (const end of [-1, 1]) {
      const at = (x, z) => ({ x, y, z: end * z });
      railing(parts, [at(inner, 3.2), at(inner, 17), at(outer, 17), at(outer, 3.2)]);
      const boat = end > 0 ? 9.4 : 0;
      railing(parts, [at(-inner, 0), at(-inner, 17), at(-outer, 17), at(-outer, boat)]);
    }
    railing(
      parts,
      [-4.6, 0].map(z => ({ x: -outer, y, z: -z })),
    );
  });
  if (!ship) return null;
  const ramps = [-1, 1].map(end => {
    const pivot = new THREE.Group();
    pivot.position.set(0, deck, end * L);
    const plate = ship.part('ramp');
    if (end > 0) plate.rotation.y = Math.PI;
    pivot.add(plate);
    ship.root.add(pivot);
    return pivot;
  });
  return { root: ship.root, ramps, work: (ferry, rest, night) => ship.light(night) };
}

/** The same built from boxes, for when the file of models could not be had. */
function codeBuiltFerry() {
  const root = new THREE.Group();
  const parts = new PartsBuilder();
  const { halfLength: L, halfBeam: B, lanes, deck } = HULL;
  parts.box(2 * B, 1.45, 2 * L, HULL_PAINT, { y: -0.3 });
  parts.box(2 * B, 0.35, 2 * L, WHITE, { y: 0.6 });
  parts.box(2 * B + 0.04, 0.12, 2 * L + 0.04, RED, { y: 0.83 });
  parts.box(2 * lanes, 0.06, 2 * L, DECK, { y: deck - 0.03 });
  // Dashed lines between the three lanes.
  for (const x of [(LANES[0] + LANES[1]) / 2, (LANES[1] + LANES[2]) / 2]) {
    for (let z = -L + 1.5; z < L - 1; z += 3) parts.box(0.14, 0.02, 1.6, WHITE, { x, y: deck + 0.005, z });
  }
  const side = (lanes + B) / 2;
  const wide = B - lanes;
  const casing = 2 * L - 8;
  for (const sx of [-1, 1]) {
    // A casing along each side, with windows out and in, and a low wall on to each end.
    parts.box(wide, 2.4, casing, WHITE, { x: sx * side, y: deck + 1.2 });
    parts.box(0.04, 0.6, casing - 3, GLASS, { x: sx * (B + 0.01), y: deck + 1.55 });
    for (const z of [-9, 9]) parts.box(0.04, 0.5, 7, GLASS, { x: sx * (lanes - 0.01), y: deck + 1.6, z });
    parts.box(0.04, 1.9, 0.9, '#8a8f8a', { x: sx * (lanes - 0.01), y: deck + 0.95, z: 2 }); // door
    for (const ez of [-1, 1]) parts.box(wide, 1, 4, WHITE, { x: sx * side, y: deck + 0.5, z: ez * (L - 2) });
    // A rail round the top of the casing.
    for (const x of [lanes + 0.05, B - 0.05]) parts.box(0.06, 0.06, casing, WHITE, { x: sx * x, y: deck + 3.4 });
    for (let z = -casing / 2 + 1.5; z <= casing / 2 - 1.5; z += 3) {
      for (const x of [lanes + 0.05, B - 0.05]) parts.box(0.06, 1, 0.06, WHITE, { x: sx * x, y: deck + 2.9, z });
    }
    // Lifebuoys on the outside.
    for (const z of [-12, 0, 12]) {
      parts.add(new THREE.TorusGeometry(0.32, 0.09, 6, 12), '#e2632e', {
        x: sx * (B + 0.1),
        y: deck + 0.7,
        z,
        ry: Math.PI / 2,
      });
    }
  }
  // The wheelhouse on one casing, its wings out over the side, and a mast on its roof.
  parts.box(2.2, 1.8, 6.4, WHITE, { x: lanes + 1.1, y: deck + 3.3 });
  parts.box(2.24, 0.7, 6.44, GLASS, { x: lanes + 1.1, y: deck + 3.55 });
  parts.box(2.5, 0.16, 6.8, RED, { x: lanes + 1.1, y: deck + 4.28 });
  parts.box(0.12, 2, 0.12, WHITE, { x: lanes + 1.3, y: deck + 5.36 });
  parts.box(0.8, 0.08, 0.08, WHITE, { x: lanes + 1.3, y: deck + 5.9 });
  // The funnel on the other, with a lifeboat canister either side of it.
  parts.box(1.1, 1.9, 2.2, RED, { x: -side, y: deck + 3.35 });
  parts.box(1.14, 0.3, 2.24, '#24282a', { x: -side, y: deck + 4.2 });
  for (const z of [-6, 6]) {
    parts.add(new THREE.CylinderGeometry(0.4, 0.4, 1.3, 10), WHITE, { x: -side, y: deck + 2.8, z, rx: Math.PI / 2 });
  }
  const hull = parts.mesh();
  root.add(hull);

  // The ramps: a steel plate with yellow edges, hinged on the end of the deck.
  const ramps = [-1, 1].map(end => {
    const plate = new PartsBuilder();
    plate.box(2 * lanes, 0.22, RAMP, STEEL, { y: -0.11, z: (end * RAMP) / 2 });
    for (const x of [-lanes + 0.1, lanes - 0.1])
      plate.box(0.2, 0.24, RAMP, YELLOW, { x, y: -0.1, z: (end * RAMP) / 2 });
    for (let k = 1; k < 5; k++) plate.box(2 * lanes - 0.4, 0.04, 0.08, '#4f575b', { y: 0.01, z: (end * RAMP * k) / 5 });
    const pivot = new THREE.Group();
    pivot.position.set(0, deck, end * L);
    pivot.add(plate.mesh());
    root.add(pivot);
    return pivot;
  });
  return { root, ramps };
}

/** The Norwegian flag: a red field with a blue cross edged in white. */
function flagTexture() {
  return canvasTexture(66, 48, ctx => {
    ctx.fillStyle = '#ba0c2f';
    ctx.fillRect(0, 0, 66, 48);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(18, 0, 12, 48);
    ctx.fillRect(0, 18, 66, 12);
    ctx.fillStyle = '#00205b';
    ctx.fillRect(21, 0, 6, 48);
    ctx.fillRect(0, 21, 66, 6);
  });
}

/**
 * The way the ferry sails, from the dock at the head of the fjord to the one on the Lofoten
 * coast: FERRY_LANE, laid out with the coast. Without it, straight out from the dock, down the
 * middle of the fjord and straight in to the far dock.
 */
function ferryRoute() {
  if (layout.FERRY_LANE) return layout.FERRY_LANE;
  const [head, far] = [FERRY_QUAY.dock, LOFOTEN_QUAY.dock];
  const out = h => ({ x: -Math.sin(h), z: -Math.cos(h) });
  const [a, b] = [out(head.heading), out(far.heading)];
  const points = [
    [head.x, head.z],
    [head.x + a.x * 20, head.z + a.z * 20],
  ];
  for (let s = 50; s <= FJORD.path.length - 20; s += 10) {
    const p = FJORD.path.at(s);
    points.push([p.x, p.z]);
  }
  points.push([far.x + b.x * 40, far.z + b.z * 40], [far.x, far.z]);
  return createPath(points);
}

/**
 * Where a ferry with `hull` lies tied up at a quay laid out for the fjord's (see ferryQuay in
 * layout.js): as far out as its own ramp, down, rests on the end of the quay's.
 */
function dockFor(quay, hull) {
  const back = HULL.halfLength - hull.halfLength;
  const { dock } = quay;
  return {
    x: dock.x + Math.sin(dock.heading) * back,
    z: dock.z + Math.cos(dock.heading) * back,
    heading: dock.heading,
  };
}

/**
 * A way `lane` lengthened by `extra` metres straight on at each end, for a ferry shorter than the
 * one it was laid out for, whose middle lies that much nearer each quay.
 */
function lengthened(lane, extra) {
  const length = lane.length + 2 * extra;
  return {
    length,
    at(s) {
      if (s < extra) {
        const p = lane.at(0);
        return { ...p, x: p.x - p.dx * (extra - s), z: p.z - p.dz * (extra - s), s };
      }
      if (s > extra + lane.length) {
        const p = lane.at(lane.length);
        const on = s - extra - lane.length;
        return { ...p, x: p.x + p.dx * on, z: p.z + p.dz * on, s };
      }
      return { ...lane.at(s - extra), s };
    },
  };
}

/** How the camera looks down over the icebreaker's bow while it sails (see `frame` in core/camera.js). */
const OVER_BOW = { zoom: 2, pitch: 0.33, toward: 0.28, turn: 1.2, ease: 0.6 };

/**
 * The ferries' routes: the fjord's, the island's from the harbour, each with its own boat and
 * cars, the gorge's chain ferry across the west arm of its reservoir, which brings nobody, and the
 * icebreaker's across the frozen sea, which sails only with the car.
 */
export function ferryRoutes() {
  const shorter = HULL.halfLength - ISLAND_HULL.halfLength;
  return [
    {
      base: 0,
      seed: 5501,
      docks: [
        { dock: FERRY_QUAY.dock, quay: FERRY_QUAY },
        { dock: LOFOTEN_QUAY.dock, quay: LOFOTEN_QUAY },
      ],
      route: ferryRoute(),
      level: FJORD.level,
      hull: HULL,
      model: ferryModel,
      road: TRACKS.find(track => track.id === 'fjord').path,
      cars: PASSENGERS,
    },
    {
      base: 2,
      seed: 5502,
      docks: [
        { dock: dockFor(HARBOUR_QUAY, ISLAND_HULL), quay: HARBOUR_QUAY },
        { dock: dockFor(ISLAND_QUAY, ISLAND_HULL), quay: ISLAND_QUAY },
      ],
      route: lengthened(HARBOUR_LANE, shorter),
      level: SEA.level,
      hull: ISLAND_HULL,
      model: islandFerryModel,
      road: HARBOUR.road,
      cars: ISLANDERS,
    },
    {
      base: 4,
      seed: 5503,
      docks: GORGE.ferry.quays.map(quay => ({ dock: quay.dock, quay })),
      route: GORGE.ferry.route,
      level: GORGE.level,
      hull: GORGE_HULL,
      model: chainFerryModel,
      road: GORGE.tracks.ferry,
      cars: [],
    },
    {
      base: 6,
      seed: 5504,
      docks: [FROZENSEA.south.quay, FROZENSEA.north.quay].map(quay => ({ dock: quay.dock, quay })),
      route: FROZENSEA.lane,
      level: SEA.level,
      hull: ICE_HULL,
      speed: 8,
      bowFirst: true,
      // Out on the open deck before its upperworks, with a view over the bow, a trailer behind and all.
      stand: -20,
      model: icebreakerModel,
      road: FROZENSEA.south.road,
      cars: [],
    },
  ];
}

/**
 * One ferry and the cars it brings, on `spec` (see routes): `base` is the index of its first dock
 * among FERRY_QUAYS, `road` the road up from its first quay, ending at the quay.
 */
function createRoute(scene, spec, onHorn) {
  const { hull, road, base, speed, bowFirst } = spec;
  const head = spec.docks[0].quay;
  const random = createRandom(spec.seed);
  const ferry = createFerryState({ docks: spec.docks, route: spec.route, level: spec.level, hull, speed, bowFirst });
  addFloatingDeck({ height: (x, z) => deckHeight(ferry, x, z) });
  const model = spec.model();
  scene.add(model.root);

  // --- The cars it brings ------------------------------------------------------------------

  const top = OUTER_ROAD.nearest(road.at(0).x, road.at(0).z).s;
  // Each is among them once its model is here (see latecomers.js): the ferry brings those that are.
  const passengers = [];
  for (const model of spec.cars) {
    onceHere(
      () => finished(createVehicle(model())),
      vehicle => {
        vehicle.root.visible = false;
        scene.add(vehicle.root);
        passengers.push({
          ...vehicle,
          mode: 'gone',
          slot: null,
          way: null,
          s: 0,
          speed: 0,
          wait: 0,
          x: 0,
          z: 0,
          heading: 0,
        });
      },
      () => vehicleSlices(model),
    );
  }

  /** Puts two or three of the cars not out on the road aboard, in their places on the deck. */
  function load() {
    const free = passengers.filter(p => p.mode === 'gone');
    const count = Math.min(free.length, random() < 0.5 ? 2 : 3);
    for (let i = 0; i < count; i++) {
      const p = free.splice(Math.floor(random() * free.length), 1)[0];
      Object.assign(p, { mode: 'aboard', slot: SLOTS[i], speed: 0 });
      p.root.visible = true;
      p.steering.heading = null;
    }
  }

  /**
   * The way off for a car aboard, through world points: along its lane and off the end of the
   * ferry, over the quay's ramp, round onto the road and up it, then along the outer road one way
   * or the other.
   */
  function wayOff(p) {
    const end = quayEnd(ferry);
    const points = [];
    // To the land end of the quay's ramp.
    const ashore = head.to + RAMP - 0.4 + hull.halfLength - head.from;
    for (let lz = hull.halfLength - p.slot.in - p.length / 2; lz < ashore; lz += 3) {
      const q = toWorld(ferry, p.slot.x, end * lz);
      points.push([q.x, q.z]);
    }
    const shore = toWorld(ferry, p.slot.x, end * ashore);
    points.push([shore.x, shore.z]);
    // Round onto the road, from the end of the quay's ramp.
    const { x, z, rotation } = head;
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    const last = points.at(-1);
    const lx = (last[0] - x) * cos - (last[1] - z) * sin;
    const quay = (qx, qz) => [x + qx * cos + qz * sin, z - qx * sin + qz * cos];
    points.push(quay(lx + 1, -0.6), quay(lx + 3.2, -2));
    for (let s = road.length; s >= 0; s -= 4) {
      const q = road.offset(s, -KEEP_RIGHT);
      if (s < road.length - 30 || quayAcross(q) > lx + 5) points.push([q.x, q.z]);
    }
    const direction = random() < 0.5 ? 1 : -1;
    for (let k = 1; k <= 45; k++) {
      const q = OUTER_ROAD.offset(top + k * 4 * direction, direction * LANE);
      points.push([q.x, q.z]);
    }
    return createPath(points);
  }

  /** How far across the quay's frame a point is. */
  function quayAcross({ x, z }) {
    const cos = Math.cos(head.rotation);
    const sin = Math.sin(head.rotation);
    return (x - head.x) * cos - (z - head.z) * sin;
  }

  /** Sends the cars aboard off, one after another. */
  function unload() {
    passengers
      .filter(p => p.mode === 'aboard')
      .sort((a, b) => a.slot.in - b.slot.in)
      .forEach((p, i) => Object.assign(p, { mode: 'leaving', way: wayOff(p), s: 0, speed: 0, wait: 0.6 + i * 1.6 }));
  }

  /** Places a car and turns and spins its wheels. */
  function place(p, x, z, heading, dt) {
    const pose = chassisPose(x, z, heading, drivingHeight);
    p.root.position.set(x, pose.height + 0.06, z);
    p.root.rotation.set(pose.pitch, heading, pose.roll, 'YXZ');
    const angle = steer(p.steering, heading, p.speed, dt);
    for (const wheel of p.wheels) {
      if (wheel.front) wheel.pivot.rotation.y = angle;
      turnWheel(wheel.spin, p.speed * dt, p.radius);
    }
    Object.assign(p, { x, z, heading });
  }

  /** How far ahead along the way a car has before it must stop: for the player, the others and anything else in the way. */
  function room(p, blockers) {
    const fx = -Math.sin(p.heading);
    const fz = -Math.cos(p.heading);
    let gap = Infinity;
    const check = (x, z, size) => {
      const ahead = (x - p.x) * fx + (z - p.z) * fz;
      const across = Math.abs((x - p.x) * fz - (z - p.z) * fx);
      if (ahead > 0 && ahead < 30 && across < 2.2) gap = Math.min(gap, ahead - size);
    };
    for (const b of blockers) check(b.x, b.z, b.size ?? 2.5);
    for (const other of passengers)
      if (other !== p && other.mode === 'leaving') check(other.x, other.z, other.length / 2);
    return gap;
  }

  function drive(p, dt, player, blockers) {
    if ((p.wait -= dt) > 0) return;
    const cruise = p.s < CLEAR_OF_QUAY ? SLOW : CRUISE;
    const gap = room(p, blockers);
    const target = Math.min(cruise, Math.max(0, (gap - p.length / 2 - 3.5) * 0.7));
    p.speed = damp(p.speed, target, target < p.speed ? 4 : 0.9, dt);
    p.s = Math.min(p.way.length, p.s + p.speed * dt);
    const q = p.way.at(p.s);
    place(p, q.x, q.z, headingOf(q.dx, q.dz), dt);
    // Away up the road and out of sight, or at the end of its way, it is gone.
    const far = !player || Math.hypot(p.x - player.x, p.z - player.z) > GONE;
    if (p.s >= p.way.length || (p.s > CLEAR_OF_QUAY + 60 && far)) {
      p.mode = 'gone';
      p.root.visible = false;
    }
  }

  // --- The arrow over the deck ---------------------------------------------------------------

  const arrow = new THREE.Mesh(
    mergeGeometries([
      new THREE.ConeGeometry(0.62, 0.85, 4).rotateX(Math.PI).translate(0, 0.42, 0).toNonIndexed(),
      new THREE.BoxGeometry(0.42, 0.7, 0.42).translate(0, 1.15, 0).toNonIndexed(),
    ]),
    new THREE.MeshBasicMaterial({ color: '#f08a3c' }),
  );
  const rippleMaterial = new THREE.MeshBasicMaterial({
    color: '#ffd37a',
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  });
  const ripple = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48).rotateX(-Math.PI / 2), rippleMaterial);
  scene.add(arrow, ripple);
  let cue = 0;

  // --- Every frame -----------------------------------------------------------------------------

  const colliders = [];
  const blocks = [];
  const lids = [];
  const points = [];
  let answerAt = null;
  let time = 0;
  let boarding = false;
  let aboard = false;
  let crowded = false;
  const partlyOn = circles => anyOn(ferry, circles, OUTLINE, false) && !allAboard(ferry, circles, OUTLINE);

  /**
   * Moves the ferry and the cars on by `dt` seconds. `player` is the driving state while
   * someone is driving, or null; `corners` the corners of its outline, `others` the outlines of
   * friends that come along, and `blockers` points the cars leaving must not run into.
   */
  function update(dt, { player = null, corners = [], others = [], ready = true, blockers = [], listener, night = 0 }) {
    time += dt;
    const busy = passengers.some(p => p.mode === 'aboard' || (p.mode === 'leaving' && anyOn(ferry, [p], p.length / 2)));
    stepFerry(ferry, dt, { car: player, corners, others, ready, busy });
    boarding = player !== null && anyOn(ferry, corners);
    aboard = player !== null && allAboard(ferry, corners);
    crowded = ferry.phase === 'docked' && aboard && Math.abs(player.speed) < 0.3;
    const distance = Math.hypot(ferry.x - listener.x, ferry.z - listener.z);
    for (const event of ferry.events) {
      if (event === 'toot') onHorn(distance, 1, ferry.x, ferry.z);
      if (event === 'loading') load();
      if (event === 'arrived') unload();
    }
    // Answering a honk, it toots twice.
    if (answerAt !== null && (answerAt -= dt) <= 0) {
      answerAt = null;
      onHorn(distance, 2, ferry.x, ferry.z);
    }

    model.root.visible = ferry.shown;
    model.root.position.set(ferry.x, ferry.y, ferry.z);
    model.root.rotation.set(ferry.pitch, ferry.heading, ferry.roll, 'YXZ');
    // Down, a ramp rests on the end of the quay's.
    const rest = Math.atan2(hull.deck + ferry.y - ferry.quay.high, RAMP);
    if (model.work) model.work(ferry, rest, night, dt);
    model.ramps?.forEach((pivot, i) => {
      const end = i === 0 ? -1 : 1;
      const angle = -rest + (RAMP_UP + rest) * ferry.ramps[i];
      pivot.rotation.x = -end * angle;
    });
    // A bow visor, if it has one, lifts clear of the front ramp before it comes down.
    if (model.visor) model.visor.rotation.x = smoothstep(1 - ferry.ramps[0], 0, 0.25) * VISOR_UP;
    model.flag.rotation.y = Math.sin(time * 2.3) * 0.2;

    for (const p of passengers) {
      // Brought back to the far side after all, the cars aboard are gone again.
      if (p.mode === 'aboard' && ferry.at === 1 && ferry.phase === 'docked') {
        p.mode = 'gone';
        p.root.visible = false;
      }
      if (p.mode === 'aboard') {
        // They face the end that ties up at the head of the fjord, to drive straight off there.
        const end = headEnd(ferry);
        const q = toWorld(ferry, p.slot.x, end * (hull.halfLength - p.slot.in - p.length / 2));
        p.root.visible = ferry.shown;
        place(p, q.x, q.z, ferry.heading + (end > 0 ? Math.PI : 0), 0);
      } else if (p.mode === 'leaving') {
        drive(p, dt, player, player ? [player, ...blockers] : blockers);
      }
      if (p.root.visible) p.join(Math.hypot(p.x - listener.x, p.z - listener.z) > JOINED);
    }

    // The arrow over the deck while the ferry waits for a car.
    const waiting = ferry.phase === 'docked' && !busy && !isCarrying(ferry);
    const near = player && Math.hypot(player.x - ferry.quay.x, player.z - ferry.quay.z) < 70;
    const askable = waiting && near && !allAboard(ferry, corners);
    cue = damp(cue, askable ? 1 : 0, 4, dt);
    arrow.visible = ripple.visible = cue > 0.02;
    if (arrow.visible) {
      const deck = ferry.y + hull.deck;
      // Well in along the deck, where the car leaves room behind it for any friends coming along.
      const spot = toWorld(ferry, 0, -quayEnd(ferry) * (hull.halfLength - 9));
      arrow.position.set(spot.x, deck + 3.6 + Math.sin(time * 2.6) * 0.3, spot.z);
      arrow.rotation.y = time * 1.1;
      arrow.scale.setScalar(1.6 * cue);
      const spread = 1 + ((time / 2.2) % 1) * 0.3;
      ripple.position.set(spot.x, deck + 0.04, spot.z);
      ripple.rotation.y = ferry.heading;
      ripple.scale.set(2.6 * spread * cue, 1, 5 * spread * cue);
      rippleMaterial.opacity = 0.7 * (1 - ((time / 2.2) % 1)) ** 1.5;
    }

    colliders.length = 0;
    colliders.push(...walls(ferry));
    points.length = 0;
    for (const p of passengers) {
      if (p.mode === 'gone' || !p.root.visible) continue;
      const sin = Math.sin(p.heading);
      const cos = Math.cos(p.heading);
      for (const offset of p.along) colliders.push({ x: p.x - sin * offset, z: p.z - cos * offset, radius: 1.15 });
      if (p.mode === 'leaving') points.push({ x: p.x, z: p.z });
    }
  }

  return {
    update,
    /** The ferry's walls and the cars it brought, for the car to bump into. */
    colliders,
    /** The cars driving away from it, for the traffic and the train to wait for. */
    points,
    /** True while the ferry has the car: it goes where it is taken and the controls do nothing. */
    holding: () => isCarrying(ferry),
    /** Moves something on the deck ({ x, z, heading }) the way the ferry moved this frame. */
    carry: thing => carry(ferry, thing),
    /** Whether the car is on the ferry or the quay's ramp. */
    boarding: () => boarding,
    /** Whether all of the car is on the ferry's deck. */
    aboard: () => aboard,
    /**
     * While the car stands aboard, ready to go: whether an outline (circles) is partly on the
     * ferry, with no room for the rest of it. Otherwise null.
     */
    crowded: () => (crowded ? partlyOn : null),
    /**
     * Whether a point is on the car deck, `margin` in from its edges, where the deck was before
     * it moved this frame, as is whatever has not been moved along with it yet.
     */
    onDeck: (x, z, margin = 0) => onCarDeck(ferry.last, x, z, margin),
    /**
     * Where the camera looks past the car while it is on the ferry: from further back and higher
     * up, over any friends behind it, and once the ferry sails, round to one side, so the ferry
     * and the fjord are in view.
     */
    watch(state) {
      if (!boarding && !isCarrying(ferry)) return null;
      const fx = -Math.sin(state.heading);
      const fz = -Math.cos(state.heading);
      const side = isCarrying(ferry) ? 28 : 0;
      // Aboard the icebreaker, from high up, down over one side of the bow at the ice breaking under it.
      if (bowFirst && side) {
        return { x: state.x + fx * 32 - fz * 19, z: state.z + fz * 32 + fx * 19, ...OVER_BOW };
      }
      return {
        x: state.x + fx * 40 - fz * side,
        z: state.z + fz * 40 + fx * side,
        zoom: 1.7,
        pitch: 0.06,
        toward: 0.1,
        turn: 1.2,
        ease: 0.6,
      };
    },
    /**
     * The boxes round the ferry's sides and upperworks where it is now, for the camera to keep out
     * of (see core/camera.js), while (x, z) is near it; the ends closed by a ramp that is up, or by
     * the bow visor while it is shut.
     */
    blocks(x, z) {
      blocks.length = 0;
      if (!ferry.shown || Math.hypot(x - ferry.x, z - ferry.z) > 100) return blocks;
      for (const box of model.blocks) {
        if (box.under !== undefined) continue;
        if (box.ramp !== undefined && ferry.ramps[box.ramp] < 0.3) continue;
        if (box.visor && ferry.ramps[0] < 0.9) continue;
        const { x: bx, z: bz } = toWorld(ferry, box.x, box.z);
        const { halfX, halfZ } = box;
        blocks.push({
          x: bx,
          z: bz,
          halfX,
          halfZ,
          rotation: ferry.heading,
          base: ferry.y - 1.5,
          top: ferry.y + box.top,
        });
      }
      return blocks;
    },
    /**
     * The bow visor once it is lifted, as a roof over the bow for the camera to come in under as a
     * car drives out beneath it (see core/camera.js), and the icebreaker's upperworks over its deck,
     * while (x, z) is near the ferry.
     */
    lids(x, z) {
      lids.length = 0;
      if (!ferry.shown || Math.hypot(x - ferry.x, z - ferry.z) > 100) return lids;
      for (const box of model.blocks) {
        if (box.under === undefined || (!box.always && ferry.ramps[0] > 0.75)) continue;
        const { x: bx, z: bz } = toWorld(ferry, box.x, box.z);
        const [floor, height] = [ferry.y + hull.deck, ferry.y + box.under];
        const { halfX, halfZ } = box;
        lids.push(roofOverBox({ x: bx, z: bz, halfX, halfZ, rotation: ferry.heading, floor, height: () => height }));
      }
      return lids;
    },
    /**
     * How far the headlamps of a car on the deck (`state`, the lamps about two metres ahead of its
     * middle) may reach while the end it faces is closed, by its ramp up or the bow visor shut: to
     * that end and a little beyond, so that their light stops there rather than going on over the
     * water past it, and further as the end opens. Infinity off the deck or facing an open end.
     */
    lampReach(state) {
      if (!ferry.shown || model.open || !onCarDeck(ferry, state.x, state.z)) return Infinity;
      const facing = Math.cos(state.heading - ferry.heading);
      const front = facing > 0;
      const ramp = ferry.ramps[front ? 0 : 1];
      const closed = front && model.visor ? smoothstep(ramp, 0.75, 1) : ramp;
      if (closed <= 0.01) return Infinity;
      const { z } = toLocal(ferry, state.x, state.z);
      const ahead = hull.halfLength + (front ? z : -z);
      const reach = Math.max(0, ahead / Math.max(Math.abs(facing), 0.3) - 2) + 2;
      return reach / (closed * closed);
    },
    /** It answers a honk nearby. */
    hearHorn(x, z) {
      if (ferry.shown && answerAt === null && Math.hypot(x - ferry.x, z - ferry.z) < 120) answerAt = 0.7;
    },
    /**
     * The deck while the ferry is tied up with its ramp down, for the friends coming aboard and
     * driving off: where it is ({ x, z, heading }), which `end` is at the quay, which dock it is
     * at, and whether the car stands aboard, waiting to go (`loading`). Otherwise null. Where the
     * car had best stop somewhere other than just inside that end, `stand` is how far from the
     * hull's middle towards it that is, less than 0 beyond the middle.
     */
    deck() {
      if (ferry.phase !== 'docked') return null;
      return {
        x: ferry.x,
        z: ferry.z,
        heading: ferry.heading,
        end: quayEnd(ferry),
        at: base + ferry.at,
        hull,
        aboard,
        loading: aboard && ferry.settled > 0.3,
        ...(spec.stand !== undefined && { stand: spec.stand }),
      };
    },
    /**
     * The dock the ferry is leaving or has left, while it carries the car, as its index among
     * FERRY_QUAYS: 0 at the head of the fjord, 1 on the Lofoten coast, 2 at the harbour, 3 on
     * the island, 4 and 5 the gorge's landings, and 6 and 7 the ice harbour and the northern
     * shore. Lowering its ramp, it is already tied up at the other one.
     */
    from: () => base + (ferry.phase === 'lowering' ? 1 - ferry.at : ferry.at),
    /** How far the ferry is from a point. */
    distance: (x, z) => Math.hypot(x - ferry.x, z - ferry.z),
    /** Whether it, or a car driving away from it, is near enough to (x, z) for its moves to be seen. */
    watchedFrom: (x, z) =>
      Math.hypot(x - ferry.x, z - ferry.z) < WATCHED ||
      passengers.some(p => p.mode === 'leaving' && Math.hypot(x - p.x, z - p.z) < WATCHED),
    getState: () => ({
      phase: ferry.phase,
      at: ferry.at,
      to: ferry.to,
      x: ferry.x,
      z: ferry.z,
      heading: ferry.heading,
      ramps: [...ferry.ramps],
      shown: ferry.shown,
      carrying: isCarrying(ferry),
      quayEnd: quayEnd(ferry),
      cue,
      passengers: passengers.map(({ mode, x, z, heading, speed }) => ({ mode, x, z, heading, speed })),
    }),
    /** For tests and screenshots: ties the ferry up at a dock at once (0 the head of the fjord, 1 the far one), empty, with its ramp down. */
    dock(at = 0) {
      for (const p of passengers) Object.assign(p, { mode: 'gone' }).root.visible = false;
      moor(ferry, at, at === 0 || bowFirst ? 1 : -1);
    },
    /** Where the hull is and how it is going, for the ice it breaks (see seaice.js). */
    pose: ferry,
    /** For tests and screenshots: sends the ferry over from the far side now, with cars aboard. */
    callIn() {
      this.dock(1);
      ferry.time = 1e3;
    },
  };
}

/**
 * The ferries, the fjord's, the island's, the gorge's and the icebreaker, as one: everything the car and its
 * friends ask of a ferry is asked of the one nearest the car, and what they bump into and wait for
 * is all the ferries'.
 */
export function createFerry(scene, { onHorn }) {
  const ferries = ferryRoutes().map(spec => createRoute(scene, spec, onHorn));
  const [fjord, island, gorge, icebreaker] = ferries;
  const rests = ferries.map(() => createRest());
  const colliders = [];
  const points = [];
  let nearest = fjord;

  return {
    /** Moves both ferries and their cars on by `dt` seconds (see createRoute's update). */
    update(dt, options) {
      const { player = null, listener } = options;
      ferries.forEach((ferry, i) => {
        // Far off, a ferry sails on a few times a second (see core/resting.js).
        const near = ferry.watchedFrom(listener.x, listener.z) || (player && ferry.watchedFrom(player.x, player.z));
        const step = rests[i](dt, near);
        if (step !== null) ferry.update(step, options);
      });
      if (player) {
        for (const ferry of ferries)
          if (ferry.distance(player.x, player.z) < nearest.distance(player.x, player.z)) nearest = ferry;
      }
      colliders.length = 0;
      points.length = 0;
      for (const ferry of ferries) {
        colliders.push(...ferry.colliders);
        points.push(...ferry.points);
      }
    },
    colliders,
    points,
    holding: () => nearest.holding(),
    carry: thing => nearest.carry(thing),
    boarding: () => nearest.boarding(),
    aboard: () => nearest.aboard(),
    crowded: () => nearest.crowded(),
    onDeck: (x, z, margin) => nearest.onDeck(x, z, margin),
    watch: state => nearest.watch(state),
    blocks: (x, z) => nearest.blocks(x, z),
    lids: (x, z) => nearest.lids(x, z),
    lampReach: state => nearest.lampReach(state),
    hearHorn(x, z) {
      for (const ferry of ferries) ferry.hearHorn(x, z);
    },
    deck: () => nearest.deck(),
    from: () => nearest.from(),
    /** The icebreaker's hull, for the ice (see seaice.js). */
    icebreaker: icebreaker.pose,
    /** The fjord's ferry's state, the island's as `island`, the gorge's as `gorge` and the icebreaker's as `icebreaker`. */
    getState: () => ({
      ...fjord.getState(),
      island: island.getState(),
      gorge: gorge.getState(),
      icebreaker: icebreaker.getState(),
    }),
    /**
     * For tests and screenshots: ties a ferry up at a dock at once, empty, with its ramp down: `at`
     * is the dock's index among FERRY_QUAYS (0 the head of the fjord, 1 the Lofoten coast, 2 the
     * harbour, 3 the island, 4 the gorge's north landing, 5 its south one, 6 the ice harbour and 7
     * the northern shore).
     */
    dock(at = 0) {
      if (at >= 6) icebreaker.dock(at - 6);
      else if (at >= 4) gorge.dock(at - 4);
      else if (at >= 2) island.dock(at - 2);
      else fjord.dock(at);
    },
    /**
     * For tests and screenshots: sends a ferry over from its far side now, with any cars aboard (0
     * the fjord's, 1 the island's, 2 the gorge's, 3 the icebreaker, which comes only for the car).
     */
    callIn(route = 0) {
      ferries[route].callIn();
    },
  };
}
