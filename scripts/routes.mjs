// The drives the measuring scripts take (`npm run bench`, `npm run popin`), and the driver who takes
// them: one hand at the wheel for both, and for the tests in Node, so that a route is the same drive
// wherever it is measured. The functions here are sent to the page as their source, so each of them
// stands on its own: it uses nothing from outside itself but what it is given.
import { OPEN } from '../src/world/farlands.js';

/**
 * The routes: each gives the legs it is made of, from the world's plan `L` (src/world/layout.js), as
 * `{ path, from, to, side }`: the road or track, the distances along it the leg starts and ends at
 * (`to` smaller than `from` is driven backwards along it, and past the length of a closed one is
 * round again), and how far to the right of its middle the car keeps, in metres. The driver rounds
 * off the corners where one leg meets the next. `first` is the first minute of a visit, down the road
 * from where the game starts: nothing is moved, and the places far off are still being built.
 */
export const ROUTES = {
  // These two stop short of the level crossing, where a train would keep the car waiting.
  first: L => [
    {
      path: L.ROAD,
      from: L.ROAD.nearest(L.SPAWN.x, L.SPAWN.z).s,
      to: L.LEVEL_CROSSING.roadS + L.ROAD.length - 14,
      side: 2.3,
    },
  ],
  valley: L => [
    { path: L.ROAD, from: L.LEVEL_CROSSING.roadS + 20, to: L.LEVEL_CROSSING.roadS + L.ROAD.length - 14, side: 2.3 },
  ],
  ring: L => [{ path: L.RING_ROAD, from: 1200, to: 2700, side: 2.3 }],
  outer: L => [{ path: L.OUTER_ROAD, from: 300, to: 1290, side: 2 }],
  desert: L => [{ path: L.OUTER_ROAD, from: 1180, to: 2300, side: 2 }],
  winter: L => [{ path: L.OUTER_ROAD, from: 4180, to: 5180, side: 2 }],
  forest: L => [
    { path: L.FOREST.road, from: 40, to: L.FOREST.road.length - 14, side: 1.5 },
    { path: L.FOREST.tracks.trail, from: 14, to: 1100, side: 0 },
  ],
  gorge: L => [{ path: L.FOREST.tracks.gorge, from: 60, to: L.FOREST.tracks.gorge.length - 6, side: 0 }],
  // The village in the foothills: up the road, down its street and out through the farms.
  foothills: L => [
    { path: L.FOOTHILLS.road, from: 40, to: L.FOOTHILLS.road.length, side: 2 },
    { path: L.FOOTHILLS.street, from: 0, to: L.FOOTHILLS.street.length, side: 2 },
    { path: L.FOOTHILLS.loop, from: 0, to: 700, side: 2 },
  ],
  // The track up to the foothills' lookout, from the village street.
  lookout: L => [
    { path: L.FOOTHILLS.road, from: 40, to: L.FOOTHILLS.road.length, side: 2 },
    {
      path: L.FOOTHILLS.street,
      from: 0,
      to: L.FOOTHILLS.street.nearest(L.FOOTHILLS.tracks.view.at(0).x, L.FOOTHILLS.tracks.view.at(0).z).s - 8,
      side: 2,
    },
    { path: L.FOOTHILLS.tracks.view, from: 8, to: L.FOOTHILLS.tracks.view.length - 14, side: 0 },
  ],
  // The road up to the new town, round its roundabout and out and back by its streets.
  newtown: L => [
    { path: L.NEWTOWN.road, from: 20, to: L.NEWTOWN.road.length - 12, side: 2 },
    // Round the roundabout the way it goes, by its southern side.
    ...[150, 110, 70, 30].map(angle => {
      const a = (angle * Math.PI) / 180;
      const x = 1022 + 13 * Math.cos(a);
      const z = 545 + 13 * Math.sin(a);
      return { path: L.NEWTOWN.ring, from: L.NEWTOWN.ring.nearest(x, z).s, to: null, side: 0 };
    }),
    { path: L.NEWTOWN.streets.avenue, from: 12, to: L.NEWTOWN.streets.avenue.length - 6, side: 2 },
    { path: L.NEWTOWN.streets.loop, from: 316, to: L.NEWTOWN.streets.loop.length - 4, side: 2 },
    { path: L.NEWTOWN.streets.loopSouth, from: L.NEWTOWN.streets.loopSouth.length - 4, to: 20, side: 2 },
  ],
  harbour: L => [{ path: L.HARBOUR.road, from: 30, to: L.HARBOUR.road.length - 16, side: 2 }],
  rocktown: L => [{ path: L.ROCKTOWN.paths.loop, from: 480, to: 1680, side: 0 }],
  beach: L => [
    { path: L.BEACH.road, from: 20, to: L.BEACH.road.length - 6, side: 2 },
    { path: L.BEACH.tracks.dunes, from: 8, to: L.BEACH.tracks.dunes.length - 10, side: 0 },
  ],
  mountains: L => [{ path: L.MOUNTAINS.road, from: 60, to: L.MOUNTAINS.road.length - 20, side: 2 }],
  rainforest: L => [
    { path: L.RAINFOREST.road, from: L.RAINFOREST.entry - 250, to: L.RAINFOREST.road.length - 4, side: 2 },
    { path: L.RAINFOREST.ways[1].path, from: 967, to: 1850, side: 1 },
  ],
  swamp: L => [
    { path: L.SWAMP.road, from: L.SWAMP.entry - 250, to: L.SWAMP.road.length - 4, side: 2 },
    { path: L.SWAMP.ways[1].path, from: 4, to: 900, side: 1 },
  ],
  northwoods: L => [
    { path: L.NORTHWOODS.road, from: L.NORTHWOODS.entry - 250, to: L.NORTHWOODS.road.length - 6, side: 2 },
    { path: L.NORTHWOODS.ways[1].path, from: 1722, to: 2600, side: 1 },
  ],
  // Out onto the canyon's rim and down the shelf road to its floor.
  canyonlands: L => [
    { path: L.CANYONLANDS.road, from: L.CANYONLANDS.entry - 250, to: L.CANYONLANDS.road.length - 4, side: 2 },
    { path: L.CANYONLANDS.ways[2].path, from: 8, to: L.CANYONLANDS.ways[2].path.length, side: 1 },
  ],
  savanna: L => [
    { path: L.SAVANNA.road, from: L.SAVANNA.entry - 250, to: L.SAVANNA.road.length - 4, side: 2 },
    { path: L.SAVANNA.ways[1].path, from: 4, to: 900, side: 1 },
  ],
  // Over the snowy shoulder, behind the waterfall, through the river and along the lagoon.
  highlands: L => [
    { path: L.HIGHLANDS.road, from: L.HIGHLANDS.entry - 250, to: L.HIGHLANDS.road.length - 4, side: 2 },
    { path: L.HIGHLANDS.ways[1].path, from: 4, to: 246, side: 0 },
    { path: L.HIGHLANDS.ways[3].path, from: 6, to: L.HIGHLANDS.ways[3].path.length - 6, side: 0 },
    { path: L.HIGHLANDS.ways[1].path, from: 362, to: 934, side: 0 },
    { path: L.HIGHLANDS.ways[5].path, from: 6, to: L.HIGHLANDS.ways[5].path.length - 6, side: 0 },
  ],
  // On the way to each far land: from before any of it is built, and to the northwoods from before its pack is sent
  // for as well, to where all of it is there.
  torainforest: L => [
    { path: L.FOOTHILLS.road, from: 4, to: L.FOOTHILLS.road.length, side: 2 },
    { path: L.FOOTHILLS.street, from: 0, to: L.FOOTHILLS.street.length, side: 2 },
  ],
  toswamp: L => {
    const { s } = L.OUTER_ROAD.nearest(L.LAKELAND.road.at(0).x, L.LAKELAND.road.at(0).z);
    return [
      { path: L.OUTER_ROAD, from: s - 170, to: s - 6, side: 2 },
      { path: L.LAKELAND.road, from: 6, to: L.LAKELAND.road.length - 10, side: 2 },
    ];
  },
  tonorthwoods: L => [
    { path: L.ROCKTOWN.road, from: 40, to: L.ROCKTOWN.road.length - 6, side: 2 },
    { path: L.TRACKS.find(track => track.id === 'rock-top').path, from: 20, to: 200, side: 0 },
  ],
  tocanyonlands: L => [{ path: L.CANYONLANDS.road, from: 8, to: L.CANYONLANDS.entry - 250, side: 2 }],
  tosavanna: L => [{ path: L.SAVANNA.road, from: 8, to: L.SAVANNA.entry - 250, side: 2 }],
  tohighlands: L => [{ path: L.HIGHLANDS.road, from: 8, to: L.HIGHLANDS.entry - 250, side: 2 }],
};
// There is no way to a closed land, nor through it.
for (const id in OPEN)
  if (!OPEN[id]) {
    delete ROUTES[id];
    delete ROUTES[`to${id}`];
  }

/**
 * The line a route is driven along: points a metre apart, `{ x, z, heading }`, down its legs, the
 * corners where they meet rounded off.
 */
export function lineOf(legs) {
  const rough = [];
  for (const { path, from, to, side } of legs) {
    // A leg with no end is a single point to pass.
    const end = to ?? from;
    const way = end < from ? -1 : 1;
    const count = Math.max(1, Math.ceil(Math.abs(end - from)));
    for (let i = 0; i <= (to === null ? 0 : count); i++)
      rough.push(path.offset(from + ((end - from) * i) / count, side * way));
  }
  // Even steps, so that a gap between two legs is filled in and rounding counts it as the rest.
  const even = [{ x: rough[0].x, z: rough[0].z }];
  for (const p of rough) {
    for (;;) {
      const last = even.at(-1);
      const gap = Math.hypot(p.x - last.x, p.z - last.z);
      if (gap < 1) break;
      even.push({ x: last.x + (p.x - last.x) / gap, z: last.z + (p.z - last.z) / gap });
    }
  }
  const ROUND = 4;
  const smooth = even.map((_, i) => {
    const k = Math.min(ROUND, i, even.length - 1 - i);
    let x = 0;
    let z = 0;
    for (let j = i - k; j <= i + k; j++) {
      x += even[j].x;
      z += even[j].z;
    }
    return { x: x / (2 * k + 1), z: z / (2 * k + 1), heading: 0 };
  });
  smooth.forEach((p, i) => {
    const a = smooth[Math.max(0, i - 1)];
    const b = smooth[Math.min(smooth.length - 1, i + 1)];
    p.heading = Math.atan2(-(b.x - a.x), -(b.z - a.z));
  });
  return smooth;
}

/**
 * A driver for the line `line` (see lineOf). `drive(car, dt, others)` gives what they do with the
 * wheel and the pedals now, as the game's input: `car` is the driving's state, and `others` what else
 * moves on the road ({ x, z }, or { ax, az, bx, bz }), which they keep behind. They slow in good time
 * for each bend, look further ahead the faster they go, and steer as far as the bend asks for. `most`
 * is the fastest they go, in m/s: anything over what the car can do is the pedal held down. `at` is
 * how far along the line they have got, in metres, and `done` whether they are at its end.
 */
export function createDriver(line, { most = 60 } = {}) {
  /** How hard they corner and brake, in m/s², how far from the end they stop and how far behind another they keep, in metres. */
  const CORNERING = 3.2;
  const BRAKING = 2.6;
  const END = 10;
  const BEHIND = 9;
  const turned = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  // How fast each metre may be taken: by how it bends over some metres either side of it, and by what comes after it.
  const allowed = line.map((_, i) => {
    const a = Math.max(0, i - 4);
    const b = Math.min(line.length - 1, i + 4);
    const bend = Math.abs(turned(line[a].heading, line[b].heading)) / Math.max(1, b - a);
    return Math.min(most, Math.sqrt(CORNERING / Math.max(bend, 1e-4)));
  });
  for (let i = allowed.length - 2; i >= 0; i--)
    allowed[i] = Math.min(allowed[i], Math.sqrt(allowed[i + 1] ** 2 + 2 * BRAKING));

  const driver = {
    at: 0,
    /** How far aside of the line the car is, in metres. */
    aside: 0,
    /** How long the car has got nowhere, in seconds, though it was driven. */
    stuck: 0,
    done: false,
    speed: 0,
    drive(car, dt, others = []) {
      // The nearest metre of the line a little way on from the last, so a line that crosses itself is followed the right way.
      let nearest = Infinity;
      const from = Math.max(0, Math.floor(driver.at) - 5);
      for (let i = from; i < Math.min(line.length, from + 40); i++) {
        const d = Math.hypot(line[i].x - car.x, line[i].z - car.z);
        if (d < nearest) {
          nearest = d;
          driver.at = i;
        }
      }
      driver.aside = nearest;
      driver.done = driver.at >= line.length - 1 - END;
      const speed = Math.abs(car.speed);
      let want = allowed[Math.min(line.length - 1, driver.at + Math.round(speed * 0.3))];
      // Behind whatever goes along the road ahead, or stands on it.
      for (const other of others) {
        if (other.off) continue;
        const x = other.x ?? (other.ax + other.bx) / 2;
        const z = other.z ?? (other.az + other.bz) / 2;
        if (Math.abs(x - car.x) > 45 || Math.abs(z - car.z) > 45) continue;
        for (let i = driver.at + 3; i < Math.min(line.length, driver.at + 45); i++) {
          if (Math.hypot(line[i].x - x, line[i].z - z) > 1.9) continue;
          want = Math.min(want, Math.max(0, (i - driver.at - BEHIND) * 0.7));
          break;
        }
      }
      driver.speed = want;
      driver.stuck = speed < 0.4 && want > 1 ? driver.stuck + dt : 0;
      const reach = Math.min(line.length - 1, driver.at + Math.round(4.5 + speed * 0.55));
      const aim = line[reach];
      const far = Math.max(3, Math.hypot(aim.x - car.x, aim.z - car.z));
      // By the way the car is going rather than the way it points, once it slides a little.
      const going = speed > 2 ? Math.atan2(-car.vx, -car.vz) : car.heading;
      const off = turned(going, Math.atan2(-(aim.x - car.x), -(aim.z - car.z)));
      // The arc from here through that point, and how far the wheels must turn for it: they turn less far the faster it goes.
      const arc = (2 * Math.sin(Math.max(-1.5, Math.min(1.5, off)))) / far;
      const lock = 0.58 * (1 - 0.62 * Math.min(1, speed / 14));
      const steer = Math.max(-1, Math.min(1, (1.15 * Math.atan(2.6 * arc)) / lock));
      return {
        // The pedal down with room to go faster, and otherwise the speed held as cruise control holds it.
        forward: speed < want - 1 && most > 12,
        cruise: want > 0.3,
        cruiseSpeed: want,
        brake: speed > want + 1.5 || want <= 0.3,
        backward: false,
        left: false,
        right: false,
        steer,
      };
    },
  };
  return driver;
}
