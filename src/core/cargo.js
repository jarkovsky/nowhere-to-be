// Loads: what an open bed or a trailer carries (hay, logs, stone, planks, sacks of gravel, crates of
// apples, the flatbed's digger, and loose sand, gravel, rocks, snow and earth), put down anywhere
// and picked up again. Pure logic, independent of rendering so it can be unit tested; world/cargo.js
// draws it.
//
// A load is a number of pieces of one kind, laid in a carrier (the car's bed or a trailer's deck) a
// layer at a time from the front. A loose load is heaped instead, a shovelful at a time, and only in
// a carrier with sides to hold it. Asked to put its load down (a button, a tap on the load, or `L`),
// the car is eased to a stop and held while the pieces hop off beside it into a pile on the ground,
// laid as they were in the bed. Places where a load can be had (a site: a farm's stack of hay, a
// quarry's blocks, a sawmill's planks, a sand pit's heap) and the piles left about the map both
// have a ring on the ground beside them for a car with room for that kind: a car that stops in the
// ring, or comes into it slowly, is held while the pieces hop on, as many as it has room for. Where
// a site has a machine, an excavator by its heap, the machine loads the car instead, a bucketful at
// a time. A site never runs out; a pile gives what it has and goes once it is empty. A car heading
// for a ring is eased down and drawn into it, as for a trailer's (see stops.js). Nothing is counted.
import { nearest } from './hitch.js';
import { angleDelta, clamp } from './math.js';

/**
 * The kinds of load, by the size of one piece (across, up, along, in metres), how many layers of
 * them a carrier takes at the most and the gap left between them. Logs lie across and sit in the
 * dips of the layer below; the digger is one piece, too big for anything but the flatbed. A loose
 * load (`bulk`) is heaped a shovelful (`UNIT`) at a time, and its `size` is the clump a shovelful
 * flies as.
 */
export const KINDS = {
  hay: { size: [0.88, 0.46, 0.7], layers: 3, gap: 0.02 },
  logs: { size: [1.7, 0.38, 0.38], layers: 3, gap: 0.01, pyramid: true },
  stone: { size: [0.7, 0.45, 0.6], layers: 2, gap: 0.12 },
  planks: { size: [0.56, 0.28, 1.8], layers: 3, gap: 0.04 },
  sacks: { size: [0.84, 0.78, 0.84], layers: 1, gap: 0.05 },
  apples: { size: [0.6, 0.4, 0.5], layers: 2, gap: 0.05 },
  digger: { size: [2.2, 2.25, 4.2], layers: 1, gap: 0, single: true },
  sand: { size: [0.6, 0.32, 0.6], bulk: true },
  gravel: { size: [0.6, 0.32, 0.6], bulk: true },
  rocks: { size: [0.72, 0.44, 0.72], bulk: true },
  snow: { size: [0.62, 0.34, 0.62], bulk: true },
  earth: { size: [0.6, 0.32, 0.6], bulk: true },
};

/** A shovelful of a loose load, in cubic metres. */
export const UNIT = 0.25;
/** How far a loose load is heaped above the sides that hold it, at the most, in metres. */
export const CROWN = 0.3;
/**
 * The excavator that loads a car at a site with a machine: it reaches from where it rests into the
 * heap in `reach` seconds, then for each bucketful swings over the carrier, tips at `tip` of the way
 * round its `cycle`, and goes back into the heap. A bucket holds `bucket` cubic metres, and the
 * shovelfuls of one bucketful leave it `trickle` seconds apart.
 */
export const MACHINE = { reach: 2.8, cycle: 6, tip: 0.48, bucket: 1.4, trickle: 0.05, drop: 0.5 };
/** The most bucketfuls a machine puts on one carrier, so the car isn't held long: a big one has fuller buckets. */
const SCOOPS = 3;
/** How far off the car is when a ring first shows, and the ring's radius, in metres. */
export const SEEN = 30;
export const RING = 4.2;
/** How far from a ring the car begins to be eased down, and the least speed it is eased to. */
export const EASE_REACH = 9;
export const EASE_LEAST = 1.5;
/** The fastest the car goes into a ring and still takes a load, in metres a second. */
export const LOAD_SPEED = 3.2;
/** The speed the car is eased down to before a load is put down, or one tapped on is taken. */
export const SETTLE_SPEED = 0.8;
/** How near a pile or a site the car must be for a tap on it to take a load from it, in metres. */
export const TAP_REACH = 10;
/** How long a piece takes to hop from one place to the other, the digger's lift, and the longest a load takes to move. */
export const HOP = 0.55;
export const LIFT = 1.8;
const SPREAD = 2.2;
/** How far the car must go from a ring's middle, once it has loaded or unloaded there, before it is used again. */
const CLEAR = RING + 2;
/** How many piles lie about the map at the most: past that the oldest (but never the digger) is taken away. */
export const MAX_PILES = 14;
/** How far a pile is from the side of what it came off, in metres. */
const SIDE_GAP = 0.45;
/** How much further out than that a pile may go, when there is no room closer. */
const FURTHER = [0, 1.2, 2.4];

/** A little deterministic wobble for slot `i`, from -1 to 1. */
const wobble = (i, seed) => Math.sin(i * 12.9898 + seed * 78.233) * 0.5 + Math.sin(i * 3.7 + seed) * 0.5;

/**
 * Where the pieces of a load of `kind` go in an `area` ({ width, length, height }: across, along
 * and how high it may be piled, from the middle of its floor), in the order they are laid: the
 * bottom layer first, from the front (-z) back. Each is { x, y, z, ry }, its bottom in the middle.
 */
export function arrange(kind, { width, length, height, sides }) {
  const { size, layers, gap, pyramid, single, bulk } = KINDS[kind];
  if (bulk) return heap(size, { width, length, sides });
  const [sx, sy, sz] = size;
  const nx = Math.floor((width + gap + 1e-6) / (sx + gap));
  const nz = Math.floor((length + gap + 1e-6) / (sz + gap));
  if (nx < 1 || nz < 1) return [];
  if (single) return [{ x: 0, y: 0, z: 0, ry: 0 }];
  const ny = Math.min(layers, Math.max(1, Math.floor((height + 1e-6) / sy)));
  const slots = [];
  for (let layer = 0; layer < ny; layer++) {
    // Logs nest in the dips of the layer below, a log fewer each layer up.
    const rows = pyramid ? nz - layer : nz;
    if (rows < 1) break;
    const y = pyramid ? layer * sy * 0.86 : layer * sy;
    for (let row = 0; row < rows; row++) {
      const z = (row - (rows - 1) / 2) * (sz + gap);
      for (let column = 0; column < nx; column++) {
        const x = (column - (nx - 1) / 2) * (sx + gap);
        const i = slots.length;
        const turn = kind === 'stone' ? 0.16 : kind === 'logs' ? 0.025 : 0.035;
        // Every other log lies the other way round, so that no two beside each other show the same bark.
        const about = pyramid && i % 2 ? Math.PI : 0;
        slots.push({ x, y, z, ry: about + wobble(i, sx) * turn });
      }
    }
  }
  return slots;
}

/** The fractional part of `v`. */
const fract = v => v - Math.floor(v);

/**
 * Where the shovelfuls of a loose load go in an area with `sides` as high as given: scattered over
 * its floor, each a little higher than the last, as the heap rises to its crown. None without sides.
 */
function heap([, sy], { width, length, sides }) {
  if (!(sides > 0) || !(width > 0) || !(length > 0)) return [];
  const crown = Math.min(CROWN, width * 0.15);
  const top = sides + crown;
  const count = Math.floor((width * length * (sides + crown / 2)) / UNIT + 1e-6);
  const slots = [];
  for (let i = 0; i < count; i++) {
    // A scattering that never bunches (the plastic number's sequence).
    const u = fract(0.31 + i * 0.7548776662);
    const v = fract(0.57 + i * 0.569840291);
    const y = Math.max(0, ((i + 1) / count) * top * 0.9 - sy / 2);
    slots.push({ x: (u - 0.5) * width * 0.72, y, z: (v - 0.5) * length * 0.72, ry: wobble(i, 5) * Math.PI });
  }
  return slots;
}

/** Whether `kind` is a loose load, heaped rather than laid. */
export const loose = kind => Boolean(KINDS[kind]?.bulk);

/** How many pieces of `kind` an area takes. */
export const capacity = (kind, area) => (area ? arrange(kind, area).length : 0);

/** The places a load can be had and the piles about the map, as one list. */
export const sources = cargo => [...cargo.sites, ...cargo.piles];

/**
 * The loads' state: `sites` lists where a load can be had ({ id, kind, stop: { x, z } where the
 * car's middle stands, stock: { x, z, heading } where the stack is, and for a loose load the
 * `machine` that loads it, { x, z, heading }, where it stands }). Piles are added as loads are
 * put down. A carrier is { load, area, place }: what it carries ({ kind, count } or null), the room
 * it has ({ width, length, height }) and, while it is on the car, where its middle is and which way
 * it faces ({ x, z, heading, half }: `half` is half the width of what it is on).
 */
export function createCargo(sites = []) {
  return {
    sites: sites.map(site => ({ ...site, type: 'site', blocked: false })),
    piles: [],
    /** The load moving just now: { type: 'load' | 'unload', kind, carrier, source, count, from, time, hop, stagger, duration }. */
    transfer: null,
    /** Whether the car is to put a load down as soon as it is down to a crawl: true for the first it has, or the carrier asked for. */
    unloading: false,
    /** A pile or site tapped on, to take a load from once the car is down to a crawl. */
    wanted: null,
    /** The ring to show, and how fast the car may go just now, for it to be eased down into it. */
    cue: null,
    cap: Infinity,
    /** The ring the car was near last step, and how far it was from its middle. */
    near: { ring: null, distance: Infinity },
    /** What happened in the last step: { type: 'loaded' | 'unloaded' | 'settled' | 'blocked', ... }. */
    events: [],
    made: 0,
    clock: 0,
  };
}

/** The first of `carriers` with room for a load of `kind`: empty, and big enough for one piece. */
export const roomFor = (carriers, kind) => carriers.find(carrier => !carrier.load && capacity(kind, carrier.area) > 0);

/** The carrier whose load is put down next: the first with one. */
export const unloadable = carriers => carriers.find(carrier => carrier.load && carrier.place);

/**
 * How long `count` pieces of `kind` take to move: each hops in `hop` seconds, one after the other.
 * Put on by a `machine`, they go a bucketful at a time instead, `per` to a bucket, `scoops` of
 * them, one each `cycle` seconds after it has reached into the heap.
 */
export function timing(kind, count, { machine = false } = {}) {
  if (machine) {
    const per = Math.ceil(count / clamp(Math.ceil((count * UNIT) / MACHINE.bucket), 1, SCOOPS));
    const scoops = Math.ceil(count / per);
    const { reach, cycle, tip, trickle, drop } = MACHINE;
    const last = reach + (scoops - 1) * cycle + cycle * tip + (per - 1) * trickle;
    return { hop: drop, stagger: 0, cycle, per, scoops, duration: last + drop };
  }
  const hop = KINDS[kind].single ? LIFT : HOP;
  const stagger = count > 1 ? Math.min(0.14, SPREAD / (count - 1)) : 0;
  return { hop, stagger, duration: hop + stagger * (count - 1) };
}

/** When piece `k` of a moving load sets off, in seconds from when it began to move. */
export function departs({ stagger, cycle, per }, k) {
  if (!cycle) return k * stagger;
  return MACHINE.reach + Math.floor(k / per) * cycle + cycle * MACHINE.tip + (k % per) * MACHINE.trickle;
}

/** How many of a moving load's pieces have set off, and how many have landed, `time` seconds in. */
export function progress(transfer, time) {
  let started = 0;
  let landed = 0;
  for (let k = 0; k < transfer.count; k++) {
    const leaves = departs(transfer, k);
    if (time < leaves) break;
    started++;
    if (time >= leaves + transfer.hop) landed++;
  }
  return { started, landed };
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Takes a load from `source` (a site or a pile) onto `carrier`: as much as it has room for. */
function startLoad(cargo, source, carrier) {
  const room = capacity(source.kind, carrier.area);
  const count = source.type === 'pile' ? Math.min(room, source.count) : room;
  const from = source.type === 'pile' ? source.count : 0;
  carrier.load = { kind: source.kind, count };
  if (source.type === 'pile') {
    source.count -= count;
    if (source.count <= 0) cargo.piles = cargo.piles.filter(pile => pile !== source);
  }
  cargo.transfer = {
    type: 'load',
    kind: source.kind,
    carrier,
    source,
    count,
    from,
    time: 0,
    /** The site whose machine puts it on, if one does. */
    machine: source.machine ? source : null,
    ...timing(source.kind, count, { machine: Boolean(source.machine) }),
  };
  cargo.wanted = null;
  cargo.events.push({ type: 'loaded', carrier, source });
}

/**
 * Puts `carrier`'s load down in a new pile at `spot`. Its ring is where the car's middle stands
 * (`stop`), wherever on the car the carrier is, so that the car is in it as it drives off.
 */
function startUnload(cargo, carrier, spot) {
  const { kind, count } = carrier.load;
  const pile = {
    type: 'pile',
    id: `pile-${cargo.made++}`,
    kind,
    count,
    ...spot,
    area: { ...carrier.area },
    blocked: true,
    born: cargo.clock,
  };
  carrier.load = null;
  cargo.piles.push(pile);
  // Too many about the map: the oldest goes, a far one if there is one, and never the digger.
  if (cargo.piles.length > MAX_PILES) {
    const spare = cargo.piles.filter(other => other !== pile && other.kind !== 'digger');
    const gone = spare.find(other => distance(other, spot.stop) > 120) ?? spare[0];
    if (gone) cargo.piles = cargo.piles.filter(other => other !== gone);
  }
  cargo.transfer = {
    type: 'unload',
    kind,
    carrier,
    source: pile,
    count,
    from: 0,
    time: 0,
    machine: null,
    ...timing(kind, count),
  };
  cargo.events.push({ type: 'unloaded', carrier, source: pile });
}

/**
 * Where a load put down from `carrier` goes: beside it on the right, or else on the left, wherever
 * `clear(x, z, radius)` says there is room. Null if neither side has room.
 */
export function spotFor(carrier, clear) {
  const { x, z, heading, half } = carrier.place;
  const { width, length } = carrier.area;
  const right = { x: Math.cos(heading), z: -Math.sin(heading) };
  const back = { x: Math.sin(heading), z: Math.cos(heading) };
  const out = half + SIDE_GAP + width / 2;
  // Circles down the pile's length, as wide as it is, or one round it all where it is short.
  const radius = (length < width ? width : Math.min(width, length)) / 2 + 0.1;
  const reach = Math.max(0, length / 2 - radius);
  const steps = Math.ceil(reach / Math.max(0.5, radius * 0.8));
  // Close beside it first, on either side, then a little further off: off the road onto the verge.
  for (const further of FURTHER) {
    for (const side of [1, -1]) {
      const centre = { x: x + right.x * side * (out + further), z: z + right.z * side * (out + further) };
      let room = true;
      for (let k = -steps; k <= steps && room; k++) {
        const along = steps ? (k / steps) * reach : 0;
        room = clear(centre.x + back.x * along, centre.z + back.z * along, radius);
      }
      if (room) return { x: centre.x, z: centre.z, heading };
    }
  }
  return null;
}

/** The most speed allowed `d` from the middle of a ring, for the car to be eased down into it. */
const allowed = d => EASE_LEAST + 0.9 * Math.max(0, d - RING);

/** Whether the car at `car` is going towards `point`, forwards or backwards. */
function towards(car, point) {
  const way = car.speed < -0.1 ? car.heading + Math.PI : car.heading;
  const bearing = Math.atan2(-(point.x - car.x), -(point.z - car.z));
  return Math.abs(angleDelta(way, bearing)) < 0.9;
}

/** Every site and pile whose ring the car is in, or near, waits until it has driven out. */
function block(cargo, car) {
  for (const source of sources(cargo)) if (distance(car, source.stop) < CLEAR) source.blocked = true;
}

/**
 * Moves the loads on `dt` seconds with the car at `car` ({ x, z, heading, speed }) carrying
 * `carriers` (its bed, then its trailer's deck, each with `place` set). `active` is false while the
 * car isn't being driven, and `clear(x, z, radius)` says whether a pile could lie there. What
 * happened is in `cargo.events`, cleared at the start of each step. `eased` is false where the car is
 * eased into the rings by stops.js, as in the game.
 */
export function stepCargo(cargo, dt, car, carriers, { active = true, clear = () => true, eased = true } = {}) {
  cargo.events.length = 0;
  cargo.clock += dt;
  cargo.cap = Infinity;
  cargo.cue = null;

  const moving = cargo.transfer;
  if (moving) {
    moving.time += dt;
    if (moving.time < moving.duration) return cargo;
    cargo.transfer = null;
    cargo.events.push({ type: 'settled', transfer: moving });
    // Loaded from a site or a pile with more on it, and another carrier has room: that is filled next.
    const next = moving.type === 'load' && active && roomFor(carriers, moving.kind);
    const more = moving.source.type === 'site' || cargo.piles.includes(moving.source);
    if (next && more) {
      startLoad(cargo, moving.source, next);
      return cargo;
    }
    block(cargo, car);
  }
  for (const source of sources(cargo)) if (source.blocked) source.blocked = distance(car, source.stop) < CLEAR;
  if (!active) {
    cargo.unloading = false;
    cargo.wanted = null;
    return cargo;
  }

  // Asked to put a load down: down to a crawl, and it hops off beside the car.
  if (cargo.unloading) {
    const asked = cargo.unloading;
    const carrier = asked === true ? unloadable(carriers) : carriers.includes(asked) && asked.load ? asked : null;
    if (!carrier) cargo.unloading = false;
    else if (Math.abs(car.speed) > SETTLE_SPEED + 0.05) {
      cargo.cap = SETTLE_SPEED;
      return cargo;
    } else {
      cargo.unloading = false;
      const spot = spotFor(carrier, clear);
      if (spot) startUnload(cargo, carrier, { ...spot, stop: { x: car.x, z: car.z } });
      else cargo.events.push({ type: 'blocked', carrier });
      return cargo;
    }
  }

  // A pile or site tapped on: down to a crawl, and the load hops on.
  const wanted = cargo.wanted;
  if (wanted) {
    const carrier = roomFor(carriers, wanted.kind);
    const there = wanted.type === 'site' || cargo.piles.includes(wanted);
    if (!carrier || !there || distance(car, wanted.stop) > TAP_REACH + 6) cargo.wanted = null;
    else if (Math.abs(car.speed) > SETTLE_SPEED + 0.05) {
      cargo.cap = SETTLE_SPEED;
      return cargo;
    } else {
      startLoad(cargo, wanted, carrier);
      return cargo;
    }
  }

  // The nearest site or pile within sight that the car has room for.
  let best = null;
  for (const source of sources(cargo)) {
    if (source.blocked || !roomFor(carriers, source.kind)) continue;
    const d = distance(car, source.stop);
    if (d < SEEN && (!best || d < best.d)) best = { source, d };
  }
  if (!best) return cargo;
  const { source, d } = best;
  const strength = 1 - clamp((d - (SEEN - 8)) / 8, 0, 1);
  cargo.cue = { source, x: source.stop.x, z: source.stop.z, radius: RING, strength };
  if (eased && d < EASE_REACH + RING && (d < RING || towards(car, source.stop))) cargo.cap = allowed(d);
  if (nearest(cargo.near, source, d, car.speed) && d < RING && Math.abs(car.speed) < LOAD_SPEED)
    startLoad(cargo, source, roomFor(carriers, source.kind));
  return cargo;
}

/**
 * Asks for a load on the car to be put down: `which` carrier's, or else the first that has one.
 * True if there is one to put down.
 */
export function requestUnload(cargo, carriers, which = null) {
  const carrier = which ?? unloadable(carriers);
  if (cargo.transfer || !carrier?.load || !carrier.place || !carriers.includes(carrier)) return false;
  cargo.unloading = which ? carrier : true;
  cargo.wanted = null;
  return true;
}

/**
 * A tap on a site or a pile: taken from if the car is within reach of it and has room for it.
 * True if it will be.
 */
export function tapSource(cargo, source, car, carriers) {
  if (cargo.transfer || !roomFor(carriers, source.kind)) return false;
  const near = Math.min(distance(car, source.stop), distance(car, source.stock ?? source)) < TAP_REACH;
  if (!near) return false;
  cargo.wanted = source;
  cargo.unloading = false;
  return true;
}

/** Ends whatever is moving at once, as before the car is moved somewhere new or becomes another vehicle. */
export function settle(cargo) {
  cargo.transfer = null;
  cargo.unloading = false;
  cargo.wanted = null;
}

/** Whether the car is held still while a load moves. */
export const holding = cargo => Boolean(cargo.transfer);

/**
 * What the car is driven with while a load moves: held, the brake on and the pedals doing
 * nothing, as at a petrol pump.
 */
export function guided(cargo, input) {
  if (!holding(cargo)) return input;
  return { ...input, forward: false, backward: false, cruise: false, brake: true };
}
