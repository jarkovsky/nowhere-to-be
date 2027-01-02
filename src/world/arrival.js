// Where the car stands when it is taken to a place from the map: on the road or track beside the
// place, a little way back along it, facing the way on towards the place. A place that needs a
// different spot says so itself, with an `arrive` of { x, z, heading } in `PLACES`.
import {
  FAR_LANDS,
  GRAVEL,
  LOFOTEN,
  MUD_HOLE,
  OUTER_ROAD,
  PAVED,
  RING_ROAD,
  ROAD,
  TRACKS,
  surfaceAt,
} from './layout.js';
import { headingOf } from './path.js';
import { drivingHeight, onDeck, waterDepth } from './terrain.js';

/** How far back along the way from the place the car stands, in metres. */
const SET_BACK = 22;
/** The furthest back it is put to find gentle ground, in metres. */
const FURTHEST = 60;
/** The least it stands back, where the way is too short for more. */
const LEAST = 8;

/** Every road and track a car can be put on. */
const WAYS = [
  ...new Set([
    ROAD,
    RING_ROAD,
    OUTER_ROAD,
    ...GRAVEL,
    ...PAVED,
    ...TRACKS.map(track => track.path),
    ...Object.values(LOFOTEN.roads),
    ...FAR_LANDS.flatMap(land => land.ways.map(way => way.path)),
  ]),
];

/** The way nearest a point, with where on it and how far off. */
export function nearestWay(x, z) {
  let best = null;
  for (const path of WAYS) {
    const near = path.nearest(x, z);
    if (!best || near.distance < best.distance - 0.5) best = { path, ...near };
  }
  return best;
}

/** Whether the way `path` joins another where it ends (or, with `end` false, where it begins), so that it goes on there. */
const joining = new Map();
export function joins(path, end) {
  if (path.closed) return true;
  if (!joining.has(path)) {
    const meets = ({ x, z }) => WAYS.some(other => other !== path && other.nearest(x, z).distance < 6);
    joining.set(path, { begin: meets(path.at(0)), end: meets(path.at(path.length)) });
  }
  return joining.get(path)[end ? 'end' : 'begin'];
}

/** The steepest ground, as rise over run, a car is put on. */
const GENTLE = 0.25;

const gradient = (x, z) =>
  Math.hypot(
    (drivingHeight(x + 1, z) - drivingHeight(x - 1, z)) / 2,
    (drivingHeight(x, z + 1) - drivingHeight(x, z - 1)) / 2,
  );

/**
 * Whether the ground along the way, from 12 m behind `s` to `ahead` m before it, is dry and
 * gentle, and not mud where the car stands.
 */
function gentle(path, s, direction, ahead = 20) {
  for (let along = -12; along <= ahead; along += 2) {
    const p = path.at(s + direction * along);
    if (gradient(p.x, p.z) >= GENTLE || (waterDepth(p.x, p.z) > 0.1 && !onDeck(p.x, p.z))) return false;
    if (along > 9) continue;
    if (surfaceAt(p.x, p.z) === 'mud' || Math.hypot(p.x - MUD_HOLE.x, p.z - MUD_HOLE.z) < MUD_HOLE.radius + 6)
      return false;
  }
  return true;
}

/**
 * The pose the car is put in to go to `place`: its own `arrive` if it has one, otherwise on the
 * nearest road or track, `SET_BACK` metres before the point nearest the place, or further back
 * where the ground there is steep or wet, and facing along it, whichever way brings it closer.
 * At a place with a `ring` beside the way to stop in, such as a fire, it stands there turned towards that.
 */
export function arrivalAt(place) {
  if (place.arrive) return { x: place.arrive.x, z: place.arrive.z, heading: place.arrive.heading };
  if (place.ring) {
    const { ring } = place;
    const { x, z } = arrivalAt({ x: ring.x, z: ring.z });
    return { x, z, heading: headingOf(ring.x - x, ring.z - z) };
  }
  const { path, s } = nearestWay(place.x, place.z);
  let best = null;
  for (const direction of [1, -1]) {
    // Closed, there is always room; open, only as much as lies behind it.
    const room = path.closed ? Infinity : direction > 0 ? s : path.length - s;
    // The usual distance back first, then further back, then nearer.
    const tries = [SET_BACK];
    for (let back = SET_BACK + 4; back <= FURTHEST; back += 4) tries.push(back);
    for (let back = SET_BACK - 4; back >= LEAST; back -= 4) tries.push(back);
    // Or as far back as the way goes, where it starts close by.
    if (room > 0 && room < SET_BACK) tries.push(room);
    const fits = tries.filter(back => back <= room);
    // Where the road ahead is gentle too, or else where the car's own ground is.
    const back =
      fits.find(distance => gentle(path, s - direction * distance, direction)) ??
      fits.find(distance => gentle(path, s - direction * distance, direction, 3)) ??
      Math.min(SET_BACK, Math.max(room, 0));
    const at = path.at(s - direction * back);
    const ahead = { x: at.x + at.dx * direction * 10, z: at.z + at.dz * direction * 10 };
    const score =
      Math.hypot(ahead.x - place.x, ahead.z - place.z) +
      (back < LEAST ? 1000 : 0) +
      (gentle(path, s - direction * back, direction, 3) ? 0 : 500);
    if (!best || score < best.score - 0.5) {
      best = { score, pose: { x: at.x, z: at.z, heading: headingOf(at.dx * direction, at.dz * direction) } };
    }
  }
  return best.pose;
}
