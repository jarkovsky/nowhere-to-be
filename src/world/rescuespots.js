// Where the travellers who need help are found, besides the muddy ditches (STRANDED_SPOTS in
// layout.js): a car in a snowdrift, a car in a ford, a fallen tree across a track, and a car
// broken down by the road. Each is found by its blinking lights and its picture on the map.
// Every spot is kept clear of the way a car drives, so that nothing it stands on or lies across
// can stop a car going past.
import {
  CONNECTORS,
  CROSSINGS,
  DEPOT,
  DESERT,
  LOFOTEN,
  OUTER_ROAD,
  RING_ROAD,
  STUCK_LORRIES,
  TRACKS,
} from './layout.js';
import { localFrame } from './build.js';
import { headingOf } from './path.js';
import { poseOn, wayOut } from '../core/stucklorry.js';

/** The ways a traveller can need help, in the order they take turns from the ditch. */
export const RESCUE_KINDS = ['ditch', 'snow', 'ford', 'tree', 'breakdown'];

/**
 * Where a vehicle lying `aside` metres to one side of `path` at `s` stands, turned `yaw` radians
 * from lying along it, tail towards it and nose away from it: `side` is 1 to the right of the way
 * the path runs. Returns { x, z, heading }.
 */
export function besidePath(path, s, side, aside, yaw) {
  const p = path.offset(s, side * aside);
  const { dx, dz } = path.at(s);
  const out = { x: -dz * side, z: dx * side };
  const fx = -dx * Math.cos(yaw) + out.x * Math.sin(yaw);
  const fz = -dz * Math.cos(yaw) + out.z * Math.sin(yaw);
  return { x: p.x, z: p.z, heading: headingOf(fx, fz) };
}

/** The roads and tracks the spots are on, by name. */
const WAYS = {
  outer: OUTER_ROAD,
  ring: RING_ROAD,
  north: CONNECTORS.find(connector => connector.id === 'north').path,
  loop: LOFOTEN.roads.loop,
  lighthouse: LOFOTEN.roads.lighthouse,
  ...Object.fromEntries(TRACKS.map(track => [track.id, track.path])),
};
/** The road or track a spot is beside. */
export const wayOf = spot => WAYS[spot.way ?? spot.track];

/**
 * A car nose first in a drift of snow beside a road in the snowy parts: the winter in the
 * north-east and the Lofoten coast. `aside` is how far from the middle of the road its middle
 * stands, `radius` the ground kept clear round it.
 */
export const SNOW = { aside: 6.6, yaw: 0.35, radius: 8 };
export const SNOW_SPOTS = [
  { way: 'outer', s: 4560, side: 1 },
  { way: 'loop', s: 490, side: -1 },
  { way: 'loop', s: 551, side: 1 },
  { way: 'loop', s: 610, side: -1 },
].map((spot, index) => ({
  ...spot,
  kind: 'snow',
  index,
  radius: SNOW.radius,
  ...besidePath(WAYS[spot.way], spot.s, spot.side, SNOW.aside, SNOW.yaw),
}));

/**
 * A small car standing in a ford, in the shallows off to one side of the way across, which it
 * stays clear of as a ditched car does. `reach` is how far from the middle of the ford, along the
 * way, the water reaches: drawn out past it, the car is out of the water. The fords of the outer
 * road, the road in the north and the side tracks are here; `ds` is how far along the way from
 * the middle of the crossing the car stands, where the water is deepest under it.
 */
export const FORD_CAR = { aside: 6.6, yaw: 0.35, radius: 8 };
const FORD_PLAN = [
  { id: 'outer', river: 'river', side: 1, ds: 3 },
  { id: 'outer', river: 'east', side: 1, ds: 3 },
  { id: 'north', river: 'winter', side: 1, ds: -4 },
  { id: 'winter-log', river: 'winter', side: -1, ds: 4 },
  { id: 'east-ford', river: 'east', side: 1, ds: 1 },
];
export const FORD_SPOTS = FORD_PLAN.map(({ id, river, side, ds }, index) => {
  const crossing = CROSSINGS.find(c => c.id === id && c.river.id === river && !c.style);
  const onTrack = TRACKS.some(track => track.id === id);
  return {
    kind: 'ford',
    index,
    ...(onTrack ? { track: id } : { way: id }),
    s: crossing.s + ds,
    side,
    crossS: crossing.s,
    reach: crossing.river.halfWidth(crossing.riverS),
    radius: FORD_CAR.radius,
    ...besidePath(WAYS[id], crossing.s + ds, side, FORD_CAR.aside, FORD_CAR.yaw),
  };
});

/** Every spot of every kind a traveller can wait at, but the ditches', by kind. */
/**
 * A spruce that has come down at the side of a side track, with a pickup waiting on the other
 * side for it to be moved, after a forester's. In metres along the track (`u`) and across it (`v`,
 * measured towards the `side` the pickup is on, so the tree is on negative `v`): the top of the
 * tree lies at `top` and its butt, where the rope hooks on, at `butt`, reaching in towards the
 * track from the verge on a slant. Its butt end stops more than 5 m from the middle of the track,
 * so that a car steered a good way off line is never held by it, as a car stuck in a ditch is
 * clear of the way; and the track's other side is open, with the pickup standing 6 m or more from
 * the track's middle. Dragged round it lies along the verge, `rest` across, its butt drawn `haul` metres along, butt towards the
 * way the car that drags it is going.
 */
export const TREE = {
  top: [-3.2, -13.45],
  butt: [3.2, -5.75],
  rest: -6,
  haul: 7,
  pickup: 7.4,
  radius: 0.75,
  /** The ground kept clear of trees and rocks: centred across the track by `clear[0]`, this far round. */
  clear: [-4, 17],
};
const TREE_LENGTH = Math.hypot(TREE.butt[0] - TREE.top[0], TREE.butt[1] - TREE.top[1]);
const TREE_PLAN = [
  { track: 'farm-horses', s: 28, side: 1 },
  { track: 'winter-log', s: 28, side: 1 },
  { track: 'fishing', s: 24, side: 1 },
  { track: 'fields', s: 22, side: 1 },
];

/** Where a point `u` along and `v` across (towards the spot's side) is in the world. */
export function treeAt(spot, u, v) {
  const { frame } = spot;
  return {
    x: frame.x + frame.dx * u - frame.dz * frame.side * v,
    z: frame.z + frame.dz * u + frame.dx * frame.side * v,
  };
}

/**
 * The tree's pose, { x, z, heading }, when it has been dragged by a car going `sign` (1 along the
 * track, -1 back) and is `p` (0 to 1) of the way done: the butt follows the car along the verge,
 * and the tree swings round behind it to lie along the verge, its butt the way the car goes.
 */
export function treePose(spot, sign, p) {
  const [bu, bv] = TREE.butt;
  const phi0 = Math.atan2(TREE.top[1] - bv, TREE.top[0] - bu);
  const dphi = Math.atan2(Math.sin((sign > 0 ? Math.PI : 0) - phi0), Math.cos((sign > 0 ? Math.PI : 0) - phi0));
  const phi = phi0 + dphi * p;
  const u = bu + sign * TREE.haul * p + (Math.cos(phi) * spot.length) / 2;
  const v = bv + (TREE.rest - bv) * p + (Math.sin(phi) * spot.length) / 2;
  const { x, z } = treeAt(spot, u, v);
  const f = treeAt(spot, u + Math.cos(phi), v + Math.sin(phi));
  return { x, z, heading: headingOf(f.x - x, f.z - z) };
}
export const TREE_SPOTS = TREE_PLAN.map(({ track, s, side }, index) => {
  const path = WAYS[track];
  const here = path.at(s);
  const spot = { frame: { x: here.x, z: here.z, dx: here.dx, dz: here.dz, side } };
  const top = treeAt(spot, ...TREE.top);
  const butt = treeAt(spot, ...TREE.butt);
  const centre = { x: (top.x + butt.x) / 2, z: (top.z + butt.z) / 2 };
  const toStart = s < path.length - s;
  const way = toStart ? -1 : 1;
  const parked = treeAt(spot, 0, TREE.pickup);
  const clear = treeAt(spot, 0, TREE.clear[0]);
  return {
    kind: 'tree',
    index,
    track,
    s,
    side,
    frame: spot.frame,
    length: TREE_LENGTH,
    x: centre.x,
    z: centre.z,
    // Facing from the butt, which the rope hooks on, to the top.
    heading: headingOf(top.x - butt.x, top.z - butt.z),
    pickup: { x: parked.x, z: parked.z, heading: headingOf(here.dx * way, here.dz * way) },
    clear: { x: clear.x, z: clear.z },
    radius: TREE.clear[1],
  };
});

/**
 * A car broken down on the verge of the upland road or the outer road, with its bonnet up and a
 * red warning triangle on the verge behind it. It stands nose along the road, `aside` metres from its
 * middle, nearly square to it.
 */
export const BREAKDOWN = { aside: 6.4, yaw: 0.12, radius: 9 };
export const BREAKDOWN_SPOTS = [
  { way: 'ring', s: 90, side: 1 },
  { way: 'ring', s: 540, side: -1 },
  { way: 'ring', s: 870, side: 1 },
  { way: 'ring', s: 1290, side: -1 },
  { way: 'ring', s: 1650, side: 1 },
  { way: 'outer', s: 1182, side: 1 },
  { way: 'outer', s: 2322, side: -1 },
  { way: 'outer', s: 3774, side: -1 },
].map((spot, index) => {
  const path = WAYS[spot.way];
  const car = besidePath(path, spot.s, spot.side, BREAKDOWN.aside, BREAKDOWN.yaw);
  // Facing along the road, the way it runs for the right of it and the other way for the left, as traffic drives.
  const way = spot.side;
  const here = path.at(spot.s);
  const heading = headingOf(here.dx * way, here.dz * way);
  // The triangle stands on the verge behind it, in the road's line.
  const behind = path.offset(spot.s - way * 7, spot.side * (BREAKDOWN.aside - 0.5));
  return {
    ...spot,
    kind: 'breakdown',
    index,
    radius: BREAKDOWN.radius,
    x: car.x,
    z: car.z,
    heading,
    triangle: { x: behind.x, z: behind.z },
  };
});

/**
 * The workshops a broken-down car is towed to: a bay at the left-hand end of the depot's yard, out
 * of the way of the friends' bays and the apron, and one at the far end of the petrol station's
 * forecourt from its pumps. Each stands lying along the front of its building, `heading` the way
 * the car faces in it.
 */
export const WORKSHOPS = [
  { id: 'depot', frame: DEPOT, lx: -17, lz: 6 },
  { id: 'station', frame: DESERT.station, lx: -10.5, lz: 6.5 },
].map(({ id, frame, lx, lz }) => {
  const at = localFrame(frame.x, frame.z, frame.rotation);
  const here = at(lx, lz);
  const along = at(lx + 1, lz);
  return { id, x: here.x, z: here.z, heading: headingOf(along.x - here.x, along.z - here.z), radius: 7 };
});

export const RESCUE_SPOTS = { snow: SNOW_SPOTS, ford: FORD_SPOTS, tree: TREE_SPOTS, breakdown: BREAKDOWN_SPOTS };

/** The ground kept clear of trees, rocks and grass round every one: { x, z, r }. */
export const RESCUE_CLEARINGS = [...Object.values(RESCUE_SPOTS).flat(), ...WORKSHOPS].map(
  ({ x, z, radius, clear = { x, z } }) => ({ x: clear.x, z: clear.z, r: radius }),
);

// Round each lorry stuck in the snow, its drift and its driver, and along the ways it is pulled out.
for (const spot of STUCK_LORRIES) {
  RESCUE_CLEARINGS.push({ x: spot.x, z: spot.z, r: 13 });
  for (const sign of [1, -1]) {
    const way = wayOut(spot, spot.path, sign);
    for (const p of [0.5, 1]) {
      const { x, z } = poseOn(way, p);
      RESCUE_CLEARINGS.push({ x, z, r: 7 });
    }
  }
}

/** The clearings in a grid of squares this big, so that asking about a point is quick. */
const CELL = 32;
const cleared = new Map();
for (const clearing of RESCUE_CLEARINGS) {
  for (
    let cx = Math.floor((clearing.x - clearing.r) / CELL);
    cx <= Math.floor((clearing.x + clearing.r) / CELL);
    cx++
  ) {
    for (
      let cz = Math.floor((clearing.z - clearing.r) / CELL);
      cz <= Math.floor((clearing.z + clearing.r) / CELL);
      cz++
    ) {
      const key = cx * 65536 + cz;
      if (!cleared.has(key)) cleared.set(key, []);
      cleared.get(key).push(clearing);
    }
  }
}

/**
 * True on the ground kept clear round a place where someone waits for help. What the valley would
 * grow there is still tried, from the same run of random numbers as ever, and then left out.
 */
export function rescueTakes(x, z) {
  const near = cleared.get(Math.floor(x / CELL) * 65536 + Math.floor(z / CELL));
  return near !== undefined && near.some(c => (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r);
}
