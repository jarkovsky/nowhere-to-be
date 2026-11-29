// Ground made to stop a car until it winches itself on (see STALL_ZONES in layout.js): wet slabs
// of rock too steep and slippery to climb, and deep bog. A zone is a stretch of one track's
// path and the width either side of it, so the lookup, asked every step of the driving, first
// tries the circle round the whole stretch.
import { STALL_ZONES, TRACKS } from './layout.js';

/** How far apart along a zone its bounding circle is taken from, in metres. */
const SAMPLE = 3;

const prepared = new WeakMap();

/** A zone with the path it lies on and the circle that holds it. */
function prepare(zone) {
  const path = zone.path ?? TRACKS.find(track => track.id === zone.track)?.path;
  if (!path) return { zone, path: null, x: 0, z: 0, radius: -1 };
  const points = [];
  for (let s = zone.from; s < zone.to + SAMPLE; s += SAMPLE) points.push(path.at(Math.min(s, zone.to)));
  const x = points.reduce((sum, p) => sum + p.x, 0) / points.length;
  const z = points.reduce((sum, p) => sum + p.z, 0) / points.length;
  const reach = Math.max(...points.map(p => Math.hypot(p.x - x, p.z - z)));
  return { zone, path, x, z, radius: reach + zone.half + 1 };
}

/** The zone (see STALL_ZONES) the point (x, z) is in, or null: with `margin`, a zone that much wider and longer. */
export function stallZoneAt(x, z, margin = 0, zones = STALL_ZONES) {
  for (const zone of zones) {
    let entry = prepared.get(zone);
    if (!entry) prepared.set(zone, (entry = prepare(zone)));
    const reach = entry.radius + margin;
    if (!entry.path || Math.abs(x - entry.x) > reach || Math.abs(z - entry.z) > reach) continue;
    if ((x - entry.x) ** 2 + (z - entry.z) ** 2 > reach ** 2) continue;
    const near = entry.path.nearest(x, z);
    if (near.s >= zone.from - margin && near.s <= zone.to + margin && near.distance <= zone.half + margin) return zone;
  }
  return null;
}

/** The path a zone lies along. */
export function pathOf(zone) {
  let entry = prepared.get(zone);
  if (!entry) prepared.set(zone, (entry = prepare(zone)));
  return entry.path;
}

/** 'slab' or 'bog' where the point is in a stall zone, otherwise null. */
export const stallKindAt = (x, z) => stallZoneAt(x, z)?.kind ?? null;

/** Adds a zone to the map (for the development hooks and the tests). */
export function addStallZone(zone) {
  STALL_ZONES.push(zone);
  return zone;
}
