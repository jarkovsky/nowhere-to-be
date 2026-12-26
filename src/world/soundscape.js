// What can be heard working or passing near the car: the travellers on the roads, the railbus and
// the steam train, the machines in the fields, the road crew, the snow plough, and the machines
// that stand at work in one place. `near(x, z, night)` gives them to the sound (see core/placed.js), which plays the
// nearest few.
import { FOOTHILLS, FOOTWORK, ROADWORKS } from './layout.js';

/** Further off than this nothing is passed on: a little over how far anything is heard. */
const EARSHOT = 135;

/**
 * The machines that stand at work: the excavator at the roadworks, and the foothills' sawmill and
 * the digger in their quarry, which work `byDay` and stand still at night.
 */
const STANDING = [
  { id: 'roadworks', kind: 'machine', x: ROADWORKS.site.x, z: ROADWORKS.site.z, byDay: false },
  { id: 'sawmill', kind: 'saw', x: FOOTHILLS.sawmill.x, z: FOOTHILLS.sawmill.z, byDay: true },
  { id: 'quarry', kind: 'machine', x: FOOTWORK.quarry.digger.x, z: FOOTWORK.quarry.digger.z, byDay: true },
];

/** The kinds of circle in the fields that are a machine with its engine running. */
const WORKING = ['tractor', 'plough', 'mower', 'combine', 'baler'];

/**
 * `roads` are the traffic of each road (their `places`, and the `visitor` that is out, if any), `trains` the railbus and the steam train
 * as { kind, train } (their `colliders`), each of `fields` gives the circles round the machines in
 * some fields, each circle with its `kind`, and each of `crews` the circles round a machine or a
 * gang of them at work on a road, which are none while nobody is near.
 */
export function createSoundscape({ roads = [], trains = [], fields = [], crews = [] } = {}) {
  const heard = [];
  // The same few objects every frame, moved to where each thing is.
  const pool = [];
  let used = 0;
  function add(id, kind, x, z) {
    const emitter = (pool[used] ??= { id: '', kind: '', x: 0, z: 0 });
    used++;
    emitter.id = id;
    emitter.kind = kind;
    emitter.x = x;
    emitter.z = z;
    heard.push(emitter);
  }

  return {
    /**
     * Everything within earshot of (x, z), as [{ id, kind, x, z }]: the same array each time.
     * `night` is 0 by day and 1 at night.
     */
    near(x, z, night = 0) {
      heard.length = 0;
      used = 0;
      const close = p => Math.abs(p.x - x) < EARSHOT && Math.abs(p.z - z) < EARSHOT;
      for (const thing of STANDING) if (close(thing) && !(thing.byDay && night > 0.5)) heard.push(thing);
      roads.forEach((road, r) => {
        road.places.forEach((place, i) => {
          if (close(place)) add(r * 1000 + i, 'car', place.x, place.z);
        });
        const visitor = road.visitor?.();
        if (visitor && close(visitor)) add(r * 1000 + 999, 'car', visitor.x, visitor.z);
      });
      for (const { kind, train } of trains) {
        // The part of the train that is nearest.
        let nearest = null;
        let best = EARSHOT;
        for (const part of train.colliders) {
          const distance = Math.hypot(part.x - x, part.z - z);
          if (distance < best) [nearest, best] = [part, distance];
        }
        if (nearest) add(kind, kind, nearest.x, nearest.z);
      }
      // One machine in the fields at a time, the nearest: each is several circles.
      let working = null;
      let closest = EARSHOT;
      for (const circles of fields) {
        for (const machine of circles()) {
          if (!WORKING.includes(machine.kind)) continue;
          const distance = Math.hypot(machine.x - x, machine.z - z);
          if (distance < closest) [working, closest] = [machine, distance];
        }
      }
      if (working) add('field', 'tractor', working.x, working.z);
      // And one of each road crew's machines, the nearest.
      crews.forEach((circles, i) => {
        let machine = null;
        let best = EARSHOT;
        for (const circle of circles()) {
          const distance = Math.hypot(circle.x - x, circle.z - z);
          if (distance < best) [machine, best] = [circle, distance];
        }
        if (machine) add(`crew${i}`, 'machine', machine.x, machine.z);
      });
      return heard;
    },
  };
}
