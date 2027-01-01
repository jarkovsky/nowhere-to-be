import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { VEHICLES } from '../src/core/journal.js';
import { MOST, createRefuel, guided, holding, inBay, stepRefuel } from '../src/core/refuel.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createTrailerState, stepTrailer, swingClear } from '../src/core/trailer.js';
import { loaded } from '../src/core/hitch.js';
import { createCar } from '../src/vehicles/car.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import {
  FOOTHILLS,
  FOOT_TOWN,
  FORECOURTS,
  OUTER_ROAD,
  PLACES,
  PUMPS,
  TOWN_ROW,
  TRACKS,
  inFoothills,
  onForecourt,
} from '../src/world/layout.js';
import { createPath, headingOf } from '../src/world/path.js';
import { bayOf } from '../src/world/pumps.js';
import { buildScenery } from '../src/world/scenery.js';
import { drivingHeight } from '../src/world/terrain.js';
import { createModel } from '../src/world/trailers.js';
import { between, distanceTo, trapsBetween } from './footgaps.js';
import { steerTowards } from './helpers.js';

// The whole world, with everything solid in it.
const scene = new THREE.Scene();
const scenery = buildScenery(scene);
const obstacles = [...scenery.obstacles];
const landmarks = buildLandmarks(scene, obstacles);
const solid = createObstacleIndex(obstacles);

const STEP = 1 / 60;
const NAMES = ['foothouses', 'footsquare', 'footgarage', 'footchateau'];
/** What each of the village's landmarks made solid. */
const mine = NAMES.flatMap(name => landmarks.places[name].group.userData.obstacles);
const mineSet = new Set(mine);
const { road, street, loop, square, chateau, garage, tracks } = FOOTHILLS;
const model = createCar();

/** A point in a frame (x, z, rotation, as the sites are) in the world. */
const frameOf = ({ x, z, rotation }) => {
  const [cos, sin] = [Math.cos(rotation), Math.sin(rotation)];
  return (lx, lz) => [x + lx * cos + lz * sin, z - lx * sin + lz * cos];
};
/** The chateau's courtyard frame: its middle is 5 m in from the end of the track, as the chateau is built. */
const courtyard = (() => {
  const [x, z] = frameOf(chateau)(0, FOOT_TOWN.chateau.centre);
  return { x, z, rotation: chateau.rotation };
})();
const inCourtyard = frameOf(courtyard);

// --- Where everything stands ------------------------------------------------------------------

test('the village is two rows of houses wall to wall, a church and a pub, the square with its furniture, the garage and the chateau, all solid', () => {
  // Four houses on the church's side of the street and three across from them, their fronts as far from its middle as
  // each other and each row without a gap, from the square on.
  const { rows, houses: plots } = FOOTHILLS.village;
  assert.deepEqual(
    rows.map(row => row.houses.length),
    [4, 3],
  );
  assert.equal(plots.length, 7);
  for (const row of rows) {
    let at = row.from;
    for (const { x, z, kind } of row.houses) {
      const { s } = street.nearest(x, z);
      // The street bends a little here and a row does not, which is half a metre by the back of a house.
      assert.ok(Math.abs(s - at - TOWN_ROW.width[kind] / 2) < 0.6, `a ${kind} ${s.toFixed(1)} m along the street`);
      assert.ok(
        Math.abs(Math.hypot(x - street.at(s).x, z - street.at(s).z) - TOWN_ROW.front - TOWN_ROW.depth / 2) < 0.1,
      );
      at += TOWN_ROW.width[kind];
    }
  }
  for (const name of NAMES) assert.ok(landmarks.places[name], name);
  // The houses and church and pub: one box each (a house, a churchyard), but two for the pub, which has a
  // wing, and the pub's two trees with their tables. And for each row the wall with its gate, the yard behind that
  // and the garden.
  const [houses] = [landmarks.places.foothouses.group.userData.obstacles];
  assert.equal(houses.length, 7 + 1 + 2 + 2 + 2 * 3);
  const near = (spot, radius) => houses.filter(o => Math.hypot(o.x - spot.x, o.z - spot.z) < radius);
  for (const house of FOOTHILLS.village.houses) assert.ok(near(house, 7).length >= 1);
  assert.ok(near(FOOTHILLS.village.church, 4).length >= 1);
  // The pub in its two boxes, and a chestnut with its table off each end of it.
  assert.equal(near(FOOTHILLS.village.pub, 16).length, 4);
  // The square: a market, a pump, a board, a tree, a maypole, a signpost and the people.
  const [furniture] = [landmarks.places.footsquare.group.userData.obstacles];
  assert.ok(furniture.length >= 9, `${furniture.length} solids in the square`);
});

test('every solid thing is 3 m from the middle of a track, 4.5 m from the middle of a road, dry and off the railway and the fields', () => {
  const ways = [
    ...[road, street, loop, OUTER_ROAD].map(path => ({ path, room: 4.5 })),
    ...TRACKS.map(track => ({ path: track.path, room: 3 })),
    { path: FOOTHILLS.oldLine, room: 3 },
  ];
  for (const { path, room } of ways) {
    for (const p of path.samples) {
      if (Math.hypot(p.x - FOOTHILLS.x, p.z - FOOTHILLS.z) > FOOTHILLS.radius + 60) continue;
      for (const o of solid.near(p.x, p.z, room + 6)) {
        if (!mineSet.has(o)) continue;
        assert.ok(
          distanceTo(o, p.x, p.z) >= room - 1e-6,
          `a solid at ${o.x ?? o.ax}, ${o.z ?? o.az} is ${distanceTo(o, p.x, p.z).toFixed(1)} m from a way at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`,
        );
      }
    }
  }
  for (const o of mine) {
    const [x, z] = 'ax' in o ? [(o.ax + o.bx) / 2, (o.az + o.bz) / 2] : [o.x, o.z];
    const where = `${x.toFixed(0)}, ${z.toFixed(0)}`;
    assert.ok(inFoothills(x, z, 20), `${where} is in the land`);
    assert.ok(FOOTHILLS.wet(x, z) > 3, `${where} is wet`);
    assert.ok(
      !FOOTHILLS.ponds.some(pond => FOOTHILLS.ovalOut(...Object.values(FOOTHILLS.local(x, z)), pond) < 4),
      `${where} is by a pond`,
    );
    assert.ok(!FOOTHILLS.railway.isNear(x, z, 8), `${where} is by the railway`);
    assert.equal(FOOTHILLS.plotAt(x, z, 4), null, `${where} is in a field`);
  }
});

test('no gap of 1 to 5.7 m is left between two solid things that a car could drive into, but inside the chateau, which no car can reach', () => {
  const { wall } = FOOT_TOWN.chateau;
  const inside = o => {
    const [x, z] = 'ax' in o ? [(o.ax + o.bx) / 2, (o.az + o.bz) / 2] : [o.x, o.z];
    const [cos, sin] = [Math.cos(courtyard.rotation), Math.sin(courtyard.rotation)];
    const [dx, dz] = [x - courtyard.x, z - courtyard.z];
    const [lx, lz] = [dx * cos - dz * sin, dx * sin + dz * cos];
    return Math.abs(lx) < wall.x + 1 && lz < wall.front + 1 && lz > wall.back - 1;
  };
  const faults = [];
  for (const o of mine) {
    const reach =
      'ax' in o ? Math.hypot(o.bx - o.ax, o.bz - o.az) / 2 : 'halfX' in o ? Math.hypot(o.halfX, o.halfZ) : o.radius;
    const [x, z] = 'ax' in o ? [(o.ax + o.bx) / 2, (o.az + o.bz) / 2] : [o.x, o.z];
    const near = [...solid.near(x, z, reach + 14)];
    for (const other of near) {
      if (other === o || (inside(o) && inside(other))) continue;
      if (
        trapsBetween(
          o,
          other,
          near.filter(c => c !== o && c !== other),
        )
      )
        faults.push(`a gap of ${between(o, other).gap.toFixed(1)} m at ${x.toFixed(0)}, ${z.toFixed(0)}`);
    }
  }
  assert.deepEqual([...new Set(faults)], []);
});

test("the square's middle is clear to eleven metres and every way through it is open nine metres wide", () => {
  for (const o of mine) {
    for (let k = 0; k < 90; k++) {
      const a = (k / 90) * Math.PI * 2;
      assert.ok(
        distanceTo(o, square.x + Math.cos(a) * 11, square.z + Math.sin(a) * 11) > 1.4,
        'a solid on the clear circle',
      );
    }
  }
  for (const [name, path, from] of [
    ['the road', road, road.length - 50],
    ['the street', street, 0],
    ['the loop', loop, loop.length - 50],
    ['the chateau track', tracks.chateau, 0],
  ]) {
    for (let s = from; s < from + 50; s += 2) {
      const p = path.at(Math.min(s, path.length));
      for (const o of solid.near(p.x, p.z, 8))
        assert.ok(distanceTo(o, p.x, p.z) > 4.4, `${name} is narrowed at ${s.toFixed(0)}`);
    }
  }
});

test('the chateau is shut in by its balustrade but for the gateway: from the track a car comes to the courtyard and nowhere else inside, and the ring round the fountain is 9 m wide', () => {
  const { fountain, gate, court, wall } = FOOT_TOWN.chateau;
  // Which cells of the knoll's top a car 2.2 m across could reach from the track, a metre at a time.
  const to = (lx, lz) => inCourtyard(lx, lz);
  const near = new Map();
  const free = (lx, lz) => {
    const [x, z] = to(lx, lz);
    return ![...solid.near(x, z, 6)].some(o => distanceTo(o, x, z) < 1.2);
  };
  const seen = new Set();
  const queue = [[0, 40]];
  while (queue.length) {
    const [lx, lz] = queue.pop();
    const key = `${lx},${lz}`;
    if (seen.has(key) || Math.abs(lx) > 60 || lz > 60 || lz < -60 || !free(lx, lz)) continue;
    seen.add(key);
    near.set(key, [lx, lz]);
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      queue.push([lx + dx, lz + dz]);
  }
  const reached = (lx, lz) => seen.has(`${lx},${lz}`);
  for (const [lx, lz] of [
    [0, 14],
    [0, 6.2 + 0],
    [6, 0],
    [-6, 0],
    [8, 8],
    [-8, -8],
    [0, -6],
  ])
    assert.ok(reached(Math.round(lx), Math.round(lz)), `the courtyard at ${lx}, ${lz}`);
  for (const [lx, lz, what] of [
    [20, 0, 'the lawn beside the house'],
    [-20, 0, 'the lawn on the other side'],
    [0, -22, 'the garden'],
    [0, -13, 'the rear range'],
    [12.5, 3, 'a wing'],
  ])
    assert.ok(!reached(lx, lz), `a car gets to ${what}`);
  // Nothing at all of the garden or the lawns is reached: the whole of what is inside the wall is the courtyard.
  const { front } = FOOT_TOWN.chateau;
  const strays = [...near.values()].filter(([lx, lz]) => {
    const inside = Math.abs(lx) < wall.x && lz < wall.front && lz > wall.back;
    const inCourt = Math.abs(lx) <= court && Math.abs(lz) <= court;
    const inGate = Math.abs(lx) <= gate && lz > court && lz <= court + front;
    return inside && !inCourt && !inGate;
  });
  assert.deepEqual(strays, [], 'a car reaches somewhere in the house');
  // The ring: a circle 6.2 m out from the fountain's middle has 4.5 m clear either side of it.
  for (let k = 0; k < 90; k++) {
    const a = (k / 90) * Math.PI * 2;
    const [x, z] = to(Math.cos(a) * (fountain + 4.5), Math.sin(a) * (fountain + 4.5));
    for (const o of solid.near(x, z, 8))
      assert.ok(distanceTo(o, x, z) >= 4.4, `the ring is narrowed at ${(a * 57.3).toFixed(0)} degrees`);
  }
  // The gateway is 6 m wide and 4.5 m high, with a solid pier either side.
  const [left, right] = [to(-gate - 0.3, court + 2.2), to(gate + 0.3, court + 2.2)];
  for (const [x, z] of [left, right])
    assert.ok(
      [...solid.near(x, z, 2)].some(o => distanceTo(o, x, z) < 0.5),
      'a pier',
    );
  const [mx, mz] = to(0, court + 2.2);
  assert.ok(![...solid.near(mx, mz, 4)].some(o => distanceTo(o, mx, mz) < gate - 0.2), 'the gateway is open');
});

// --- Driving -------------------------------------------------------------------------------------

/** A vehicle from the garage, in the world and driven through a path on cruise with the game's own step. */
function driver(name, at) {
  model.customize('orange', [], name);
  const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
  const ride = fitRide(createRide(at), name, wheels, { ...model.size });
  const car = ride.state;
  const world = createDrivingWorld(car, { obstacles: solid, cropAt: landmarks.cropAt });
  car.y = drivingHeight(car.x, car.z, Infinity);
  stepRide(ride, {}, STEP, world, { held: true });
  return { ride, car, world, held: {} };
}

/** The nearest point of `path` a little behind or ahead of `from` metres along it. */
function follow(path, x, z, from) {
  const { samples, spacing } = path;
  let best = null;
  const [first, last] = [
    Math.max(0, Math.floor((from - 20) / spacing)),
    Math.min(samples.length - 1, Math.ceil((from + 40) / spacing)),
  ];
  for (let i = first; i <= last; i++) {
    const d = (samples[i].x - x) ** 2 + (samples[i].z - z) ** 2;
    if (!best || d < best.d) best = { d, s: samples[i].s };
  }
  return { s: best.s, distance: Math.sqrt(best.d) };
}

/**
 * Drives `name` along `path` at cruise, `bias` metres to one side and swinging `zigzag` metres either way. The lorry
 * pulls its trailer. Reports how far it got, the longest it stood still and how far the trailer went into anything.
 */
function drive(path, { name = 'offroader', bias = 0, zigzag = 0, seconds = 600, tow = null } = {}) {
  const start = path.at(2);
  const { ride, car, world, held } = driver(name, { x: start.x, z: start.z, heading: headingOf(start.dx, start.dz) });
  const hitched = model.spec.trailer;
  const trailer = hitched ? createTrailerState() : null;
  const length = path.length - 5;
  let [reached, still, stopped, scraped, along, impact] = [2, 0, 0, 0, 2, 0];
  const towed = tow ? { state: createTrailerState(), spec: createModel(tow).spec } : null;
  if (towed) car.handling = loaded(car.handling);
  for (let i = 0; i < 60 * seconds && reached < length; i++) {
    const near = follow(path, car.x, car.z, along);
    along = near.s;
    if (near.distance > 7) {
      const spot = `${(car.x - square.x).toFixed(0)}, ${(car.z - square.z).toFixed(0)} from the square`;
      return { problem: `left the way ${reached.toFixed(0)} m along at ${spot}`, reached, stopped, scraped };
    }
    reached = Math.max(reached, near.s);
    console.log(
      i,
      near.s.toFixed(0),
      (car.x - square.x).toFixed(1),
      (car.z - square.z).toFixed(1),
      car.speed.toFixed(1),
      near.distance.toFixed(1),
    );
    const aim = bias + zigzag * Math.sin((i / 60) * ((2 * Math.PI) / 6));
    const ahead = path.offset(near.s + 7, aim);
    const desired = Math.atan2(-(ahead.x - car.x), -(ahead.z - car.z));
    stepRide(ride, { cruise: true, steer: steerTowards(car, desired, held) }, STEP, world);
    impact = Math.max(impact, car.impact ?? 0);
    if (trailer) {
      const [, , behind] = hitched.hitch;
      const hitch = { x: car.x + Math.sin(car.heading) * behind, z: car.z + Math.cos(car.heading) * behind };
      stepTrailer(trailer, hitch, car.heading, hitched.axle);
      swingClear(trailer, car.heading, solid, car.y, car.handling.climb);
      for (const at of [2.6, 4.25, 5.9, 7.55]) {
        const [x, z] = [trailer.x + Math.sin(trailer.heading) * at, trailer.z + Math.cos(trailer.heading) * at];
        for (const obstacle of solid.near(x, z, 3.5, car.y)) {
          if (obstacle.climb !== undefined && obstacle.climb <= car.handling.climb) continue;
          scraped = Math.max(scraped, penetration(x, z, 1.25, obstacle)?.depth ?? 0);
        }
      }
    }
    if (towed) {
      const back = model.mounts.hitch[2];
      const hitch = { x: car.x + Math.sin(car.heading) * back, z: car.z + Math.cos(car.heading) * back };
      stepTrailer(towed.state, hitch, car.heading, towed.spec.axle);
      swingClear(towed.state, car.heading, solid, car.y, car.handling.climb, towed.spec.sides);
      for (const along of towed.spec.sides.along) {
        const [x, z] = [
          towed.state.x + Math.sin(towed.state.heading) * along,
          towed.state.z + Math.cos(towed.state.heading) * along,
        ];
        for (const obstacle of solid.near(x, z, towed.spec.sides.radius + 2)) {
          if (obstacle.climb !== undefined) continue;
          scraped = Math.max(scraped, penetration(x, z, towed.spec.sides.radius, obstacle)?.depth ?? 0);
        }
      }
    }
    still = i > 180 && Math.abs(car.speed) < 0.3 ? still + 1 : 0;
    stopped = Math.max(stopped, still / 60);
    if (stopped > 8) {
      const spot = `${(car.x - square.x).toFixed(0)}, ${(car.z - square.z).toFixed(0)} from the square`;
      return { problem: `held up ${reached.toFixed(0)} m along at ${spot}`, reached, stopped, scraped };
    }
  }
  return {
    problem: reached < length ? `only got ${reached.toFixed(0)} of ${length.toFixed(0)} m` : null,
    reached,
    stopped,
    scraped,
    impact,
  };
}

const back = path => createPath(path.samples.map(p => [p.x, p.z]).reverse());

/** Cuts a smooth curve from `from` (heading along it) to `to` (heading along it): a Hermite curve of 16 steps. */
function curve(p0, p1, reach = 30) {
  const [t0, t1] = [
    { x: p0.dx * reach, z: p0.dz * reach },
    { x: p1.dx * reach, z: p1.dz * reach },
  ];
  const out = [];
  for (let k = 1; k < 16; k++) {
    const t = k / 16;
    const [h00, h10, h01, h11] = [
      2 * t ** 3 - 3 * t ** 2 + 1,
      t ** 3 - 2 * t ** 2 + t,
      -2 * t ** 3 + 3 * t ** 2,
      t ** 3 - t ** 2,
    ];
    out.push([h00 * p0.x + h10 * t0.x + h01 * p1.x + h11 * t1.x, h00 * p0.z + h10 * t0.z + h01 * p1.z + h11 * t1.z]);
  }
  return out;
}

/**
 * A way in along `from`, which ends at the square, and out along `to`, which starts there, turning in a smooth curve
 * between them 14 m out from the middle, inside the clear circle that the square keeps.
 */
function through(from, to, out = 70) {
  const [p0, p1] = [from.at(from.length - 14), to.at(14)];
  const list = [];
  for (let s = Math.max(0, from.length - 130); s < from.length - 14; s += 4) list.push([from.at(s).x, from.at(s).z]);
  list.push([p0.x, p0.z], ...curve(p0, p1, 16), [p1.x, p1.z]);
  for (let s = 18; s < out; s += 4) list.push([to.at(s).x, to.at(s).z]);
  return createPath(list);
}

test('the lorry with its trailer drives the road in, round the square, along the street and back, and out by the loop', () => {
  const runs = [
    ['the road in and out by the street', through(road, street)],
    ['the street back and out by the loop', through(back(street), back(loop))],
    ['the loop and out by the street', through(loop, street)],
    ['the loop back and out by the road', through(loop, back(road))],
  ];
  for (const [name, route] of runs) {
    const run = drive(route, { name: 'lorry', seconds: 400 });
    assert.equal(run.problem, null, `${name}: ${run.problem}`);
    assert.ok(run.scraped < 0.3, `${name}: the trailer goes ${run.scraped.toFixed(2)} m into something`);
  }
});

/** The way up to the chateau and down again: the track to the gateway, a lap round the fountain, and out by the same way. */
function chateauRoute() {
  const list = [];
  for (let s = 0; s < tracks.chateau.length - 20; s += 4) list.push([tracks.chateau.at(s).x, tracks.chateau.at(s).z]);
  const { fountain } = FOOT_TOWN.chateau;
  const ring = fountain + 4.5;
  // In by the gateway, off the axis to the ring, nearly all the way round it, and back to the axis and out.
  const at = a => inCourtyard(Math.sin(a) * ring, Math.cos(a) * ring);
  list.push(inCourtyard(0, 25), inCourtyard(0, 17), inCourtyard(0, 12));
  for (let a = 0.6; a < 2 * Math.PI - 0.55; a += 0.15) list.push(at(a));
  list.push(at(2 * Math.PI - 0.6), inCourtyard(0, 12), inCourtyard(0, 17), inCourtyard(0, 25));
  for (let s = tracks.chateau.length - 20; s > 0; s -= 4) list.push([tracks.chateau.at(s).x, tracks.chateau.at(s).z]);
  return createPath(list);
}

test('the off-roader and the camper van on cruise, careless, drive up to the chateau, through the gateway, round the fountain and out and down', () => {
  for (const name of ['offroader', 'van']) {
    for (const options of [{}, { bias: 1.2 }, { bias: -1.2 }, { zigzag: 1.2 }]) {
      const run = drive(chateauRoute(), { name, seconds: 500, ...options });
      assert.equal(run.problem, null, `the ${name} ${JSON.stringify(options)}: ${run.problem}`);
    }
  }
});

/** Runs `name` at the solid at (x, z) from `distance` m off, flat out, and says where it stands after `seconds` and how high it went. */
function slam(name, [x, z], heading, { distance = 36, seconds = 9.5 } = {}) {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  const { ride, car, world } = driver(name, { x: x + sin * distance, z: z + cos * distance, heading });
  let highest = 0;
  for (let i = 0; i < 60 * seconds; i++) {
    stepRide(ride, { forward: true }, STEP, world);
    highest = Math.max(highest, car.y - drivingHeight(car.x, car.z, car.y));
  }
  return { car, highest, toward: -(car.x - x) * sin - (car.z - z) * cos };
}

test('driven flat out at the gateway piers, the balustrade and the fountain, a car is stopped and not thrown', () => {
  const { gate, court, wall } = FOOT_TOWN.chateau;
  const facing = (from, to) => Math.atan2(-(to[0] - from[0]), -(to[1] - from[1]));
  const cases = [
    ['the left pier', inCourtyard(-gate - 2.5, court + 2.2), inCourtyard(-gate - 2.5, court + 40)],
    ['the right pier', inCourtyard(gate + 2.5, court + 2.2), inCourtyard(gate + 2.5, court + 40)],
    ['the balustrade at the side', inCourtyard(wall.x, -5), inCourtyard(wall.x + 36, -5)],
    ['the balustrade at the back', inCourtyard(0, wall.back), inCourtyard(0, wall.back - 36)],
    ['the fountain', inCourtyard(0, 0), inCourtyard(0, 9)],
  ];
  for (const name of ['offroader', 'van']) {
    for (const [what, target, start] of cases) {
      const heading = facing(start, target);
      const dist = Math.hypot(start[0] - target[0], start[1] - target[1]);
      const run = slam(name, target, heading, { distance: dist });
      assert.ok(run.highest < 0.6, `the ${name} was thrown ${run.highest.toFixed(1)} m high at ${what}`);
      assert.ok(Math.abs(run.car.speed) < 1.5, `the ${name} was still going at ${what}`);
      assert.ok(run.toward < 0.5, `the ${name} went through ${what}`);
    }
  }
});

// --- Refuelling at the garage ------------------------------------------------------------------

const entry = PUMPS.find(({ id }) => id === 'foothills garage');
const bay = bayOf(entry);
const local = frameOf(garage);

test('the garage has a pump and a forecourt on the way in, and the pump is laid out as the desert station is', () => {
  assert.ok(entry);
  assert.equal(entry.frame, garage);
  assert.equal(entry.pump.side, Math.sign(entry.bay.z - entry.pump.z));
  assert.ok(entry.bay.z + entry.bay.halfWidth < entry.pump.z - 0.75, 'its ring stops short of the island');
  assert.ok(FORECOURTS.some(court => court.id === 'foothills garage'));
  assert.ok(onForecourt(...local(0, 5)));
  assert.ok(PLACES.some(place => place.id === 'foothills'));
  // The ring is clear of every solid, and so is the way round the island.
  for (let k = 0; k < 72; k++) {
    const a = (k / 72) * Math.PI * 2;
    const [x, z] = local(
      entry.bay.x + Math.cos(a) * entry.bay.halfLength,
      entry.bay.z + Math.sin(a) * entry.bay.halfWidth,
    );
    assert.ok(
      ![...solid.near(x, z, 4)].some(o => distanceTo(o, x, z) < 0.3),
      `something on the ring at ${(a * 57.3).toFixed(0)} degrees`,
    );
  }
});

/** A route in the garage's frame along the road in `way` (+1 along it, -1 the other way), into the bay and out. */
function pumpRoute(way) {
  const [x0, z0] = [garage.x, garage.z];
  const [cos, sin] = [Math.cos(garage.rotation), Math.sin(garage.rotation)];
  const frame = point => ({
    x: (point.x - x0) * cos - (point.z - z0) * sin,
    z: (point.x - x0) * sin + (point.z - z0) * cos,
  });
  const side = [];
  for (let s = 0; s < road.length; s += 4) {
    const p = frame(road.at(s));
    side.push([s, p.x, p.z]);
  }
  const into = side.filter(([, lx]) => lx > 22).pop();
  const out = side.find(([s, lx]) => lx < -22 && s > into[0]);
  const westIn = [
    ...side.filter(([s]) => s >= into[0] - 90 && s <= into[0]).map(([, lx, lz]) => [lx, lz]),
    [16, 11],
    [10.5, 6.5],
    [8.6, 2.6],
    [6, -0.3],
    [-2, -0.3],
    [-8, -0.3],
    [-12, 4],
    [-12.5, 11],
    [-16.5, 16.5],
  ];
  const westOut = side.filter(([s]) => s >= out[0] && s <= out[0] + 90).map(([, lx, lz]) => [lx, lz]);
  const west = [...westIn, ...westOut];
  const list = way > 0 ? west : [...west].reverse();
  // The way back is driven the other way round the island: in from the west, out to the east.
  if (way > 0) return list;
  const eastIn = [...side.filter(([s]) => s >= out[0] && s <= out[0] + 90).map(([, lx, lz]) => [lx, lz])].reverse();
  const eastOut = side
    .filter(([s]) => s >= into[0] - 90 && s <= into[0])
    .map(([, lx, lz]) => [lx, lz])
    .reverse();
  return [
    ...eastIn,
    [-17, 15.5],
    [-11, 9],
    [-9, 3],
    [-6, -0.3],
    [2, -0.3],
    [8, -0.3],
    [8.5, 4],
    [9, 10],
    [11.5, 15.5],
    [16, 15.5],
    ...eastOut,
  ];
}

/**
 * Drives `name` on cruise along `route` (in the garage's frame) as a careful driver steers it, with the pump in charge
 * of its pedals, and reports what happened; `tow` is a trailer it pulls.
 */
function fill(name, route, tow = null) {
  model.customize('orange', [], name);
  const path = createPath(route.map(([lx, lz]) => local(lx, lz)));
  const start = path.at(0);
  const { ride, car, world, held } = driver(name, { x: start.x, z: start.z, heading: headingOf(start.dx, start.dz) });
  Object.assign(car, { speed: 6, vx: -Math.sin(car.heading) * 6, vz: -Math.cos(car.heading) * 6 });
  const refuel = createRefuel();
  const result = { heldAt: null, letGoAt: null, stoppedAt: null, impact: 0, still: 0, reached: false, scraped: 0 };
  const hitched = model.spec.trailer;
  const trailer = hitched ? createTrailerState() : null;
  const towed = tow ? { state: createTrailerState(), spec: createModel(tow).spec } : null;
  if (towed) car.handling = loaded(car.handling);
  let [still, along] = [0, 0];
  for (let step = 0; step < 60 * 120; step++) {
    const time = step * STEP;
    const near = follow(path, car.x, car.z, along);
    along = near.s;
    if (near.distance > 6) {
      result.left = near.s;
      break;
    }
    const ahead = path.offset(near.s + 7, 0);
    const desired = Math.atan2(-(ahead.x - car.x), -(ahead.z - car.z));
    const input = guided(refuel, { cruise: true, cruiseSpeed: 6, steer: steerTowards(car, desired, held) }, car, bay);
    stepRide(ride, input, STEP, world);
    stepRefuel(refuel, STEP, { car, bay });
    result.impact = Math.max(result.impact, car.impact ?? 0);
    if (trailer) {
      const [, , behind] = hitched.hitch;
      const hitch = { x: car.x + Math.sin(car.heading) * behind, z: car.z + Math.cos(car.heading) * behind };
      stepTrailer(trailer, hitch, car.heading, hitched.axle);
      swingClear(trailer, car.heading, solid, car.y, car.handling.climb);
      for (const at of [2.6, 4.25, 5.9, 7.55]) {
        const [x, z] = [trailer.x + Math.sin(trailer.heading) * at, trailer.z + Math.cos(trailer.heading) * at];
        for (const obstacle of solid.near(x, z, 3.5, car.y))
          result.scraped = Math.max(result.scraped, penetration(x, z, 1.25, obstacle)?.depth ?? 0);
      }
    }
    if (towed) {
      const behind = model.mounts.hitch[2];
      const hitch = { x: car.x + Math.sin(car.heading) * behind, z: car.z + Math.cos(car.heading) * behind };
      stepTrailer(towed.state, hitch, car.heading, towed.spec.axle);
      swingClear(towed.state, car.heading, solid, car.y, car.handling.climb, towed.spec.sides);
      for (const at of towed.spec.sides.along) {
        const [x, z] = [
          towed.state.x + Math.sin(towed.state.heading) * at,
          towed.state.z + Math.cos(towed.state.heading) * at,
        ];
        for (const obstacle of solid.near(x, z, towed.spec.sides.radius + 2)) {
          if (obstacle.climb !== undefined) continue;
          result.scraped = Math.max(result.scraped, penetration(x, z, towed.spec.sides.radius, obstacle)?.depth ?? 0);
        }
      }
    }
    if (result.heldAt === null && holding(refuel)) {
      result.heldAt = time;
      result.stoppedAt = { speed: car.speed, inBay: inBay(bay, car.x, car.z) };
    }
    if (result.heldAt !== null && result.letGoAt === null && !holding(refuel)) result.letGoAt = time;
    if (!inBay(bay, car.x, car.z) && !holding(refuel) && result.letGoAt !== null) {
      still = Math.abs(car.speed) < 0.3 ? still + STEP : 0;
      result.still = Math.max(result.still, still);
    }
    if (near.s > path.length - 8) {
      result.reached = true;
      break;
    }
  }
  return result;
}

for (const way of [1, -1]) {
  test(`every vehicle, and the off-roader with a trailer on, driven on cruise along the road ${way > 0 ? 'westward' : 'eastward'} into the garage's ring stops in it, is held, is let go within ten seconds and drives out forwards`, () => {
    const route = pumpRoute(way);
    for (const [name, tow] of [...VEHICLES.map(name => [name, null]), ['offroader', 'logs']]) {
      const run = fill(name, route, tow);
      const label = `${name}${tow ? ' with a trailer' : ''} ${way > 0 ? 'westward' : 'eastward'}`;
      assert.equal(run.left, undefined, `${label} left the way at s=${run.left}`);
      assert.ok(run.heldAt !== null, `${label} was never held`);
      assert.ok(run.stoppedAt.inBay && Math.abs(run.stoppedAt.speed) < 1, `${label} stopped in the ring`);
      assert.ok(run.letGoAt - run.heldAt < MOST, `${label} held ${(run.letGoAt - run.heldAt).toFixed(1)} s`);
      assert.ok(run.scraped < 0.4, `${label}'s trailer went ${run.scraped.toFixed(2)} m into something`);
      assert.ok(run.impact < 2.5, `${label} hit something (${run.impact.toFixed(1)})`);
      assert.ok(run.reached, `${label} did not get out to the road`);
      assert.ok(run.still < 2, `${label} stood still for ${run.still.toFixed(1)} s on the way out`);
    }
  });
}

// --- The look ------------------------------------------------------------------------------------

test('the village, the garage and the chateau together are a few draw calls and few triangles, and drop out of sight with distance', () => {
  let [calls, triangles] = [0, 0];
  for (const name of NAMES) {
    const place = landmarks.places[name];
    assert.ok(
      Number.isFinite(place.sphere.radius) && place.sphere.radius < 260,
      `${name} reaches ${place.sphere.radius}`,
    );
    assert.ok(place.sight >= 500 && place.sight <= 1200, `${name} is drawn from ${place.sight} m`);
    place.group.traverse(o => {
      if (!o.isMesh) return;
      calls++;
      // What is drawn from near: the far shapes at the end of a mesh are drawn in its place, never with it.
      const { index, attributes, drawRange } = o.geometry;
      const per = Math.min(index ? index.count : attributes.position.count, drawRange.count) / 3;
      triangles += per * (o.isInstancedMesh ? o.count : 1);
    });
  }
  // The lit windows are part of the mesh of the houses and of the chateau's.
  assert.ok(calls <= 15, `${calls} meshes`);
  // Two closed rows of seven town houses with their pavement, gates and fenced gardens are 48,000 of them, with the
  // church and the inn, and are drawn as their plain far shapes from where the change cannot be seen. The five people on
  // the square are 2,600 more.
  assert.ok(triangles < 92500, `${Math.round(triangles)} triangles`);
});
