import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCarState, stepDriving } from '../src/core/driving.js';
import { clamp } from '../src/core/math.js';
import { handlingOf } from '../src/core/handling.js';
import { createRescue, pickSpot, stepRescue } from '../src/core/rescue.js';
import { logCircles } from '../src/world/fallentree.js';
import { OUTER_ROAD, RING_ROAD, ROAD, TRACKS, winterness } from '../src/world/layout.js';
import { headingOf } from '../src/world/path.js';
import { FORD_CAR, RESCUE_KINDS, RESCUE_SPOTS, SNOW, TREE, treeAt, treePose, wayOf } from '../src/world/rescuespots.js';
import { terrainHeight, waterDepth } from '../src/world/terrain.js';
import { camperVan, createVehicle, pickup, saloon } from '../src/vehicles/traffic.js';
import { circlesOf, lateralOf, nextSpot, routeOff } from '../src/world/stranded.js';
import { flatWorld, steerTowards } from './helpers.js';

const MODELS = [camperVan, saloon, pickup].map(model => createVehicle(model()));
const ROADS = [ROAD, RING_ROAD, OUTER_ROAD];

// --- In the snow ------------------------------------------------------------------------------

test('there are five kinds of help, and the snow ones are in the snow, beside a road or track, on dry ground', () => {
  assert.deepEqual(RESCUE_KINDS, ['ditch', 'snow', 'ford', 'tree', 'breakdown']);
  assert.ok(RESCUE_SPOTS.snow.length >= 4);
  assert.ok(
    RESCUE_SPOTS.snow.some(spot => spot.way === 'loop' || spot.way === 'lighthouse'),
    'on the Lofoten coast',
  );
  assert.ok(
    RESCUE_SPOTS.snow.some(spot => spot.way === 'outer'),
    'in the winter',
  );
  for (const spot of RESCUE_SPOTS.snow) {
    const path = wayOf(spot);
    const near = path.nearest(spot.x, spot.z);
    assert.ok(Math.abs(near.distance - SNOW.aside) < 0.3, `${spot.way} ${spot.s}`);
    assert.ok(winterness(spot.x, spot.z) > 0.9, `${spot.way} ${spot.s} is in the snow`);
    assert.equal(waterDepth(spot.x, spot.z), 0);
    for (const road of ROADS.filter(road => road !== path)) {
      assert.ok(!road.isNear(spot.x, spot.z, 14), `${spot.way} ${spot.s} is near a road`);
    }
    for (const track of TRACKS.filter(track => track.path !== path)) {
      assert.ok(!track.path.isNear(spot.x, spot.z, 14), `${spot.way} ${spot.s} is near ${track.id}`);
    }
    for (const other of RESCUE_SPOTS.snow) {
      if (other !== spot) assert.ok(Math.hypot(spot.x - other.x, spot.z - other.z) > 60);
    }
  }
});

test('in the snow, whichever vehicle it is, its obstacle stays more than 4.5 m from the middle of the road', () => {
  for (const spot of RESCUE_SPOTS.snow) {
    for (const vehicle of MODELS) {
      for (const c of circlesOf(spot.x, spot.z, spot.heading, vehicle.along)) {
        const edge = wayOf(spot).nearest(c.x, c.z).distance - c.radius;
        assert.ok(edge > 4.5, `${spot.way} ${spot.s}: ${edge.toFixed(1)} m`);
      }
    }
  }
});

/**
 * Drives a car along the way past the spot at cruise, aiming `bias` metres to one side of its
 * middle and swinging that `zigzag` metres either way every 6 s, with the traveller's body (the
 * circles `circles` gives, plus any `extra`) in the way as the game has it. Returns how far along it got and how long it
 * stood still.
 */
export function passBy(spot, direction, { bias = 0, zigzag = 0, circles, surface = 'road' } = {}) {
  const path = wayOf(spot);
  const from = clamp(spot.s - direction * 45, 0, path.length);
  const goal = clamp(spot.s + direction * 45, 0, path.length);
  const start = path.at(from);
  const dir = { x: start.dx * direction, z: start.dz * direction };
  const car = createCarState({ x: start.x, z: start.z, heading: headingOf(dir.x, dir.z) });
  Object.assign(car, { speed: 6, vx: dir.x * 6, vz: dir.z * 6 });
  const model = MODELS[spot.index % MODELS.length];
  const world = {
    ...flatWorld({ surface }),
    dynamic: circles ?? circlesOf(spot.x, spot.z, spot.heading, model.along),
  };
  const held = {};
  let reached = false;
  let still = 0;
  let longest = 0;
  for (let step = 0; step < 60 * 40 && !reached; step++) {
    const near = path.nearest(car.x, car.z);
    reached = Math.abs(near.s - goal) < 4;
    const aim = bias + zigzag * Math.sin((step / 60) * ((2 * Math.PI) / 6));
    const ahead = path.offset(near.s + direction * 7, aim);
    const desired = Math.atan2(-(ahead.x - car.x), -(ahead.z - car.z));
    stepDriving(car, { cruise: true, steer: steerTowards(car, desired, held) }, 1 / 60, world);
    still = step > 120 && Math.abs(car.speed) < 0.3 ? still + 1 : 0;
    longest = Math.max(longest, still / 60);
  }
  return { reached, longest };
}

const CARELESS = [{}, { bias: -3 }, { bias: 3 }, { bias: 2 }, { bias: -2 }, { zigzag: 2.5 }];

test('a careless driver drives past every snowdrift in either direction without being held up', () => {
  for (const spot of RESCUE_SPOTS.snow) {
    for (const direction of [1, -1]) {
      for (const options of CARELESS) {
        const label = `${spot.way} ${spot.s} ${direction > 0 ? 'out' : 'back'} ${JSON.stringify(options)}`;
        const { reached, longest } = passBy(spot, direction, options);
        assert.ok(reached, `${label}: did not get past`);
        assert.ok(longest < 1, `${label}: stood still ${longest.toFixed(1)} s`);
      }
    }
  }
});

test('a vehicle pulled out beside a road drives off along it, the way it faces, in its lane', () => {
  for (const spot of RESCUE_SPOTS.snow) {
    const path = wayOf(spot);
    const rescue = createRescue({ spot, length: 4.6, lateral: () => 0, aside: SNOW.aside });
    for (const way of [1, -1]) {
      // On the road, facing along it one way or the other.
      const at = path.at(spot.s);
      Object.assign(rescue, { x: at.x, z: at.z, heading: headingOf(at.dx * way, at.dz * way) });
      const route = routeOff(spot, rescue);
      const start = route.nearest(rescue.x, rescue.z).s;
      assert.ok(route.length - start > 60, `${spot.way} ${spot.s} ${way}: ${route.length - start} m to go`);
      const end = route.at(route.length);
      assert.ok(path.isNear(end.x, end.z, 4), 'and it stays on the road');
      // Its heading is the way it goes, unless the road ends too soon that way.
      const ahead = route.at(start + 10);
      if (!path.closed && (way > 0 ? path.length - spot.s : spot.s) < 80) continue;
      assert.ok((ahead.x - at.x) * at.dx * way + (ahead.z - at.z) * at.dz * way > 5, 'on in the way it faces');
    }
  }
});

test('the spots of a kind are in view only from far off: pickSpot never picks one in the player’s view', () => {
  const player = { x: 0, z: 0, heading: 0 };
  for (let k = 0; k < 40; k++) {
    const spot = pickSpot(
      RESCUE_SPOTS.snow.map(s => ({ ...s, x: s.x * 0.1, z: s.z * 0.1 })),
      player,
      {
        random: () => (k * 0.137) % 1,
      },
    );
    if (!spot) continue;
    const distance = Math.hypot(spot.x, spot.z);
    assert.ok(distance > 150);
    assert.ok(-spot.z / distance < 0.5 || distance > 380);
  }
  assert.ok(terrainHeight(0, 0) !== undefined);
});

/**
 * Drives a real car on cruise along the way past the spot, steering at the middle of it, with the
 * rescue stepped as the game does it: held to the crawl while the rope is tight, the traveller's body
 * wherever it is in the way. Returns what happened.
 */
export function pullThrough(spot, direction, { vehicle = 'offroader', seconds = 90, bias = 0 } = {}) {
  const path = wayOf(spot);
  const tree = spot.kind === 'tree';
  const model = MODELS[tree ? 2 : spot.kind === 'ford' ? 1 : spot.index % MODELS.length];
  const handling = handlingOf(vehicle);
  const from = clamp(spot.s - direction * 40, 0, path.length);
  const start = path.at(from);
  const dir = { x: start.dx * direction, z: start.dz * direction };
  const car = createCarState({ x: start.x, z: start.z, heading: headingOf(dir.x, dir.z) });
  car.handling = handling;
  Object.assign(car, { speed: 6, vx: dir.x * 6, vz: dir.z * 6 });
  const rescue = createRescue({
    spot,
    length: tree ? spot.length : model.length,
    lateral: tree ? () => 99 : lateralOf(spot),
    route: () => routeOff(spot, rescue),
    aside: spot.kind === 'snow' ? SNOW.aside : FORD_CAR.aside,
    limit: spot.kind === 'ford' ? 26 : undefined,
    drag: tree ? (sign, p) => treePose(spot, sign, p) : null,
  });
  const world = { ...flatWorld({ surface: tree ? 'track' : 'road' }), dynamic: [] };
  const held = {};
  const result = { hooked: false, out: null, still: 0, slowest: Infinity, hit: false };
  let still = 0;
  for (let step = 0; step < 60 * seconds && rescue.phase !== 'leaving' && rescue.phase !== 'out'; step++) {
    const near = path.nearest(car.x, car.z);
    const aim = path.offset(near.s + direction * 7, bias);
    const desired = Math.atan2(-(aim.x - car.x), -(aim.z - car.z));
    world.dynamic = tree ? treeBody(spot, rescue) : circlesOf(rescue.x, rescue.z, rescue.heading, model.along);
    stepDriving(car, { cruise: true, steer: steerTowards(car, desired, held) }, 1 / 60, world);
    const back = { x: car.x - Math.sin(car.heading) * -2.1, z: car.z - Math.cos(car.heading) * -2.1 };
    stepRescue(rescue, car, back, 1 / 60, { handling });
    if (rescue.cap !== null && Math.abs(car.speed) > rescue.cap) {
      const k = rescue.cap / Math.abs(car.speed);
      car.speed *= k;
      car.vx *= k;
      car.vz *= k;
    }
    if (rescue.phase === 'hooked') result.hooked = true;
    if (rescue.phase === 'hooked' && rescue.taut > 1) result.slowest = Math.min(result.slowest, Math.abs(car.speed));
    if (rescue.phase === 'out' && result.out === null) result.out = step / 60;
    still = step > 120 && Math.abs(car.speed) < 0.3 ? still + 1 : 0;
    result.still = Math.max(result.still, still / 60);
  }
  return { ...result, phase: rescue.phase, rescue };
}

test('driving through on cruise, the rope hooks on by itself and pulls the car out of the snow and the ford, without stalling', () => {
  for (const kind of ['snow', 'ford']) {
    for (const spot of RESCUE_SPOTS[kind]) {
      for (const direction of [1, -1]) {
        const label = `${kind} ${spot.way ?? spot.track} ${spot.s | 0} ${direction}`;
        const done = pullThrough(spot, direction);
        assert.ok(done.hooked, `${label}: not hooked`);
        assert.ok(done.out !== null, `${label}: not pulled out (${done.phase})`);
        assert.ok(done.slowest >= 1.2, `${label}: held to ${done.slowest.toFixed(2)} m/s`);
        assert.ok(done.still < 1, `${label}: stood still ${done.still.toFixed(1)} s`);
      }
    }
  }
});

test('the racing car and the lorry can pull a car out of a ford, the lorry more slowly', () => {
  const spot = RESCUE_SPOTS.ford[0];
  const quick = pullThrough(spot, 1, { vehicle: 'mercedes' });
  const slow = pullThrough(spot, 1, { vehicle: 'lorry' });
  assert.ok(quick.out !== null && slow.out !== null);
  assert.ok(slow.out >= quick.out - 0.5);
});

// --- In a ford ---------------------------------------------------------------------------------

test('every ford spot has the water over its wheels, is clear of the way across and has its crossing near', () => {
  assert.ok(RESCUE_SPOTS.ford.length >= 4);
  for (const spot of RESCUE_SPOTS.ford) {
    const path = wayOf(spot);
    const label = `${spot.way ?? spot.track} ${spot.s | 0}`;
    assert.ok(Math.abs(path.nearest(spot.x, spot.z).distance - FORD_CAR.aside) < 0.3, label);
    assert.ok(Math.abs(spot.s - spot.crossS) < 6, `${label}: stands off its crossing`);
    for (const c of circlesOf(spot.x, spot.z, spot.heading, MODELS[1].along)) {
      assert.ok(waterDepth(c.x, c.z) > 0.1, `${label}: ${waterDepth(c.x, c.z).toFixed(2)} m of water`);
      assert.ok(path.nearest(c.x, c.z).distance - c.radius > 4.5, `${label}: in the way`);
    }
    // Only a ford: the road is not under water for long where it runs, and it is shallow.
    assert.ok(waterDepth(...Object.values(path.at(spot.crossS)).slice(0, 2)) < 0.5, label);
    for (const other of RESCUE_SPOTS.ford) {
      if (other !== spot) assert.ok(Math.hypot(spot.x - other.x, spot.z - other.z) > 60);
    }
  }
});

test('a careless driver drives past every car in a ford in either direction without being held up', () => {
  for (const spot of RESCUE_SPOTS.ford) {
    for (const direction of [1, -1]) {
      for (const options of CARELESS) {
        const label = `${spot.way ?? spot.track} ${spot.s | 0} ${direction > 0 ? 'out' : 'back'} ${JSON.stringify(options)}`;
        const { reached, longest } = passBy(spot, direction, {
          ...options,
          circles: circlesOf(spot.x, spot.z, spot.heading, MODELS[1].along),
        });
        assert.ok(reached, `${label}: did not get past`);
        assert.ok(longest < 1, `${label}: stood still ${longest.toFixed(1)} s`);
      }
    }
  }
});

test('a car drawn out of a ford is out of the water along the way, and then drives off', () => {
  const spot = RESCUE_SPOTS.ford[1];
  const lateral = lateralOf(spot);
  const path = wayOf(spot);
  const at = (ds, aside) => {
    const p = path.offset(spot.crossS + ds, aside);
    return lateral(p.x, p.z);
  };
  assert.ok(at(0, 0) >= 3.6, 'in the middle of the ford it is not out');
  assert.ok(at(spot.reach + 1, 0) < 3.6, 'past the water it is');
  assert.ok(at(spot.reach + 1, 6.6) >= 3.6, 'and not if it is still off to the side');
  const done = pullThrough(spot, -1);
  assert.equal(done.phase, 'out');
});

// --- A tree across a track --------------------------------------------------------------------

const PICKUP = MODELS[2];
/** Everything solid at a tree spot, with the tree where `pose` puts it. */
const treeBody = (spot, pose = spot) => [
  ...logCircles(pose.x, pose.z, pose.heading, spot.length),
  ...circlesOf(spot.pickup.x, spot.pickup.z, spot.pickup.heading, PICKUP.along),
];

test('the fallen trees lie beside side tracks, apart, and are clear of every road', () => {
  assert.ok(RESCUE_SPOTS.tree.length >= 4);
  for (const spot of RESCUE_SPOTS.tree) {
    const path = wayOf(spot);
    const label = `${spot.track} ${spot.s}`;
    assert.ok(TRACKS.some(track => track.id === spot.track));
    for (const road of ROADS) assert.ok(!road.isNear(spot.x, spot.z, 14), `${label} is near a road`);
    for (const other of TRACKS.filter(track => track.path !== path)) {
      assert.ok(!other.path.isNear(spot.x, spot.z, 18), `${label} is near ${other.id}`);
    }
    for (const other of RESCUE_SPOTS.tree) {
      if (other !== spot) assert.ok(Math.hypot(spot.x - other.x, spot.z - other.z) > 60);
    }
    // It lies at the side of the track, reaching in towards it.
    const near = path.nearest(...Object.values(treeAt(spot, ...TREE.butt)));
    assert.ok(near.distance > 4.6 && near.distance < 8, label);
    // The track is not on a bend that would put it in the tree's way for long.
    const a = path.at(spot.s - 14);
    const b = path.at(spot.s + 14);
    assert.ok(Math.abs(Math.atan2(a.dx * b.dz - a.dz * b.dx, a.dx * b.dx + a.dz * b.dz)) < 0.4, label);
  }
});

test('the tree stands clear of the way a car is steered along, and the pickup is clear of it, with more than 6 m between them', () => {
  for (const spot of RESCUE_SPOTS.tree) {
    const path = wayOf(spot);
    const label = `${spot.track} ${spot.s}`;
    for (const c of logCircles(spot.x, spot.z, spot.heading, spot.length)) {
      assert.ok(
        path.nearest(c.x, c.z).distance - c.radius > 4.6,
        `${label}: the tree is ${path.nearest(c.x, c.z).distance - c.radius} m from the middle`,
      );
    }
    for (const c of circlesOf(spot.pickup.x, spot.pickup.z, spot.pickup.heading, PICKUP.along)) {
      assert.ok(path.nearest(c.x, c.z).distance - c.radius > 4.6, `${label}: the pickup is too near`);
    }
    // Between the near end of the tree and the pickup the way is wide.
    const from = path.nearest(...Object.values(treeAt(spot, ...TREE.butt)));
    const gap =
      Math.min(
        ...circlesOf(spot.pickup.x, spot.pickup.z, spot.pickup.heading, PICKUP.along).map(
          c => path.nearest(c.x, c.z).distance - c.radius,
        ),
      ) +
      from.distance -
      TREE.radius;
    assert.ok(gap > 6, `${label}: ${gap.toFixed(1)} m`);
  }
});

test('a careless driver drives past every fallen tree in either direction without being held up', () => {
  for (const spot of RESCUE_SPOTS.tree) {
    for (const direction of [1, -1]) {
      for (const options of [...CARELESS, { bias: -1 }, { bias: 1 }, { bias: -4 }, { zigzag: 4 }]) {
        const label = `${spot.track} ${spot.s} ${direction > 0 ? 'out' : 'back'} ${JSON.stringify(options)}`;
        const { reached, longest } = passBy(spot, direction, { ...options, circles: treeBody(spot), surface: 'track' });
        assert.ok(reached, `${label}: did not get past`);
        assert.ok(longest < 1, `${label}: stood still ${longest.toFixed(1)} s`);
      }
    }
  }
});

test('dragged out of the way the tree lies along the verge, more than 3 m from the middle of the track, whichever way it is pulled', () => {
  for (const spot of RESCUE_SPOTS.tree) {
    const path = wayOf(spot);
    for (const sign of [1, -1]) {
      const end = treePose(spot, sign, 1);
      for (const c of logCircles(end.x, end.z, end.heading, spot.length)) {
        assert.ok(path.nearest(c.x, c.z).distance - c.radius > 3.5, `${spot.track} ${spot.s}`);
      }
      const start = treePose(spot, sign, 0);
      assert.ok(Math.hypot(start.x - spot.x, start.z - spot.z) < 1e-6);
      assert.ok(
        Math.abs(Math.atan2(Math.sin(start.heading - spot.heading), Math.cos(start.heading - spot.heading))) < 1e-6,
      );
    }
  }
  assert.ok(TREE.rest < -4);
});

test('while it is being dragged round the tree is never in the band a car is steered along, either way', () => {
  for (const spot of RESCUE_SPOTS.tree) {
    const path = wayOf(spot);
    for (const sign of [1, -1]) {
      for (let p = 0; p <= 1; p += 0.05) {
        const pose = treePose(spot, sign, p);
        for (const c of logCircles(pose.x, pose.z, pose.heading, spot.length)) {
          const edge = path.nearest(c.x, c.z).distance - c.radius;
          assert.ok(
            edge > 3.5,
            `${spot.track} ${spot.s} ${sign} at ${p.toFixed(2)}: ${edge.toFixed(1)} m from the middle`,
          );
        }
      }
    }
  }
});

test('driving through on cruise, the rope hooks onto the tree and drags it clear without stalling, whichever way the car goes', () => {
  for (const spot of RESCUE_SPOTS.tree) {
    for (const direction of [1, -1]) {
      const label = `${spot.track} ${spot.s} ${direction}`;
      const done = pullThrough(spot, direction);
      assert.ok(done.hooked, `${label}: not hooked`);
      assert.ok(done.out !== null, `${label}: not dragged clear (${done.phase}, ${done.rescue.p.toFixed(2)})`);
      assert.ok(done.slowest >= 1.2, `${label}: held to ${done.slowest.toFixed(2)} m/s`);
      assert.ok(done.still < 1, `${label}: stood still ${done.still.toFixed(1)} s`);
    }
  }
});

// --- Taking turns ------------------------------------------------------------------------------

test('the next kind is never the same as the last, and every kind comes up; the spot is never in the player’s view', () => {
  let state = 7;
  const random = () => (state = (state * 1103515245 + 12345) % 2147483648) / 2147483648;
  const seen = new Set();
  let lastKind = null;
  const lastSpot = {};
  for (let k = 0; k < 400; k++) {
    const player = { x: (random() - 0.5) * 2400, z: (random() - 0.5) * 2400, heading: random() * Math.PI * 2 };
    const spot = nextSpot(player, { lastKind, lastSpot, random });
    if (!spot) continue;
    assert.notEqual(spot.kind, lastKind, 'the same kind twice running');
    assert.notEqual(spot.index, lastSpot[spot.kind], 'the same spot twice running');
    const dx = spot.x - player.x;
    const dz = spot.z - player.z;
    const distance = Math.hypot(dx, dz);
    assert.ok(distance > 150, `${spot.kind} ${spot.index} is ${distance.toFixed(0)} m away`);
    // Not within 60 degrees of straight ahead, unless it is a long way off.
    const ahead = (dx * -Math.sin(player.heading) + dz * -Math.cos(player.heading)) / distance;
    assert.ok(ahead < 0.5 || distance > 380, `${spot.kind} ${spot.index} is in view`);
    seen.add(spot.kind);
    lastKind = spot.kind;
    lastSpot[spot.kind] = spot.index;
  }
  assert.deepEqual([...seen].sort(), [...RESCUE_KINDS].sort());
});

test('the racing car and the lorry can pull a car out of the snow and drag a tree clear, the lorry more slowly', () => {
  for (const [kind, index] of [
    ['snow', 0],
    ['tree', 0],
  ]) {
    const spot = RESCUE_SPOTS[kind][index];
    const quick = pullThrough(spot, 1, { vehicle: 'mercedes' });
    const slow = pullThrough(spot, 1, { vehicle: 'lorry' });
    assert.ok(quick.out !== null && slow.out !== null, kind);
    assert.ok(slow.out >= quick.out - 0.5, kind);
  }
});
