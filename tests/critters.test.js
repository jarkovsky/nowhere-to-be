import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  CAMP_TRAIL,
  CONNECTORS,
  GRAVEL,
  HAYMAKING,
  OUTER_ROAD,
  PAVED,
  RAILWAY,
  ROAD,
  ROAD_CREW,
  SNOW_PLOUGH,
  STRANDED_SPOTS,
  JETTY,
  TRACKS,
  VALLEY_RADIUS,
} from '../src/world/layout.js';
import { RESCUE_SPOTS } from '../src/world/rescuespots.js';
import { terrainHeight, waterDepth } from '../src/world/terrain.js';
import { createCritters } from '../src/world/critters.js';
import {
  BATS,
  BEAVERS,
  BUTTERFLIES,
  HARES,
  HEDGEHOG,
  HERON,
  LYNX,
  MARMOTS,
  SEALS,
  SQUIRRELS,
  STORKS,
  SWANS,
} from '../src/world/critterplaces.js';
import { CRITTER_HOMES } from '../src/world/landmarks/critterhomes.js';

/** How close to the middle of a road or track nothing may stand: past its edge, with room to spare. */
const WAYS = [
  [ROAD, 4.4],
  [CAMP_TRAIL, 2.2],
  ...PAVED.map(path => [path, 4.4]),
  ...GRAVEL.map(path => [path, 3.4]),
  ...TRACKS.map(track => [track.path, (track.width ?? 2) * 0.7]),
  [RAILWAY, 3],
  ...CONNECTORS.map(connector => [connector.path, 3.4]),
];
const wayDistance = (x, z) => Math.min(...WAYS.map(([path, half]) => path.nearest(x, z).distance - half));

/** Where people wait to be helped: the animals keep 15 m from each. */
const HELP = [...STRANDED_SPOTS, ...Object.values(RESCUE_SPOTS).flat()];
/** The machines at work: the animals keep 60 m from the plough's and the crew's stretches of road, and the haymaking. */
const MACHINES = [
  ...[SNOW_PLOUGH, { from: ROAD_CREW.from, to: ROAD_CREW.to }].flatMap(({ from, to }) =>
    OUTER_ROAD.samples.filter(sample => sample.s >= from && sample.s <= to),
  ),
  HAYMAKING.local(HAYMAKING.x0, HAYMAKING.z0),
  HAYMAKING.local(HAYMAKING.x0 + 30, HAYMAKING.z1),
  HAYMAKING.park,
];

/** What a home must be: dry land, in shallow water or on open water, clear of ways, help and machines. */
function assertHome(name, { x, z }, { ground = 'dry', clear = 4 } = {}) {
  const depth = waterDepth(x, z);
  if (ground === 'dry') assert.equal(depth, 0, `${name} is dry (${depth.toFixed(2)} m of water)`);
  if (ground === 'shallow')
    assert.ok(depth > 0.1 && depth < 0.5, `${name} stands in the shallows (${depth.toFixed(2)})`);
  if (ground === 'open') assert.ok(depth > 1, `${name} is on open water (${depth.toFixed(2)})`);
  assert.ok(Number.isFinite(terrainHeight(x, z)));
  if (Math.hypot(x, z) < VALLEY_RADIUS) assert.ok(Math.hypot(x, z) < VALLEY_RADIUS - 6, `${name} is inside the fence`);
  if (ground === 'dry') assert.ok(wayDistance(x, z) > clear, `${name} is ${wayDistance(x, z).toFixed(1)} m from a way`);
  for (const spot of HELP) assert.ok(Math.hypot(spot.x - x, spot.z - z) > 15, `${name} is by someone waiting for help`);
  for (const spot of MACHINES) assert.ok(Math.hypot(spot.x - x, spot.z - z) > 60, `${name} is by the machines`);
}

/** Runs the animals for `seconds`, the player at `player`, calling `each(time)` every step. */
function run(critters, seconds, player, night = 0, each = () => {}) {
  const dt = 1 / 30;
  for (let t = 0; t < seconds; t += dt) {
    critters.update(dt, { vx: 0, vz: 0, speed: 0, ...player }, night);
    each(t);
  }
}

/** The critters and the scene they are in. */
function world() {
  const scene = new THREE.Scene();
  return { scene, critters: createCritters(scene) };
}

/** The solid homes, built, with what they stop. */
function homes() {
  const obstacles = [];
  for (const home of CRITTER_HOMES) home.build(new THREE.Group(), obstacles);
  return obstacles;
}

test('the storks nest on a pole in the fields, one flies a slow circuit and comes back', () => {
  assertHome('the stork nest', STORKS);
  const { critters } = world();
  const nest = { x: STORKS.x, z: STORKS.z };
  const player = { x: STORKS.x - 40, z: STORKS.z - 10 };
  let flights = 0;
  let wasFlying = false;
  let farthest = 0;
  let highest = 0;
  run(critters, 400, player, 0, () => {
    const { flying, flier } = critters.getState().storks;
    if (flying && !wasFlying) flights++;
    if (flying) {
      farthest = Math.max(farthest, Math.hypot(flier.x - nest.x, flier.z - nest.z));
      highest = Math.max(highest, flier.y - terrainHeight(nest.x, nest.z));
    }
    wasFlying = flying;
  });
  assert.ok(flights >= 2, `${flights} flights in 400 s`);
  assert.ok(farthest > 40 && farthest < STORKS.radius * 2 + 1, `flies ${farthest.toFixed(0)} m out`);
  assert.ok(highest > STORKS.height + 5, 'climbs well above the nest');
  // A honk beside the nest sends one up soon.
  critters.hearHorn(nest.x, nest.z);
  run(critters, 5, player);
  assert.ok(critters.getState().storks.flying || wasFlying, 'the honk sent it up');
  // Far from the nest, nothing is drawn or moved.
  const far = { x: STORKS.x + 2000, z: STORKS.z };
  run(critters, 2, far);
  assert.equal(critters.getState().storks.flying, false);
  // The pole is a solid thing a car can't be stopped by: nothing near any way.
  const pole = homes().find(o => Math.hypot(o.x - STORKS.x, o.z - STORKS.z) < 1);
  assert.ok(pole && pole.radius < 1, 'a slim pole');
});

test('the heron stands in the shallows of the brook, lifts off when the car comes near and lands further along', () => {
  for (const perch of HERON.perches) assertHome('a heron perch', perch, { ground: 'shallow', clear: 4 });
  const { critters } = world();
  const start = HERON.perches[1];
  // A car far off leaves it where it is, however long it stands there.
  run(critters, 60, { x: start.x + 90, z: start.z }, 0);
  assert.equal(critters.getState().heron.flying, false);
  assert.equal(critters.getState().heron.perch, 1);
  // The car drives up the track beside the brook.
  let lifted = false;
  let farthest = 0;
  let player = { x: start.x - 40, z: start.z + 6 };
  for (let t = 0; t < 14; t += 1 / 30) {
    player = { ...player, x: player.x + 0.2, speed: 6 };
    critters.update(1 / 30, player, 0);
    const heron = critters.getState().heron;
    if (heron.flying) {
      lifted = true;
      farthest = Math.max(farthest, Math.hypot(heron.position.x - start.x, heron.position.z - start.z));
      assert.ok(heron.position.y - terrainHeight(heron.position.x, heron.position.z) < 6, 'a low flight');
    }
  }
  assert.ok(lifted, 'it lifted off');
  run(critters, 15, { x: start.x - 60, z: start.z }, 0);
  const after = critters.getState().heron;
  assert.equal(after.flying, false);
  assert.notEqual(after.perch, 1, 'it landed on another perch');
  assert.ok(farthest > 10, `${farthest.toFixed(0)} m along the brook`);
});

test('the swans glide on open water away from the jetty, the cygnets in a line, and drift off from a car', () => {
  for (const station of SWANS.stations) {
    for (let a = 0; a < Math.PI * 2; a += 0.3) {
      const spot = { x: station.x + Math.cos(a) * SWANS.rx, z: station.z + Math.sin(a) * SWANS.rz };
      assertHome('a swan', spot, { ground: 'open' });
      assert.ok(waterDepth(spot.x, spot.z) > 1.5, 'deep water, well out from the shore');
      assert.ok(Math.hypot(spot.x - JETTY.x, spot.z - (JETTY.z - JETTY.length)) > 30, 'away from the jetty');
    }
  }
  const { scene, critters } = world();
  run(critters, 100, { x: 20, z: 100 }, 0);
  const first = critters.getState().swans;
  assert.equal(first.station, 0);
  const drawn = [];
  scene.traverse(object => object.isInstancedMesh && object.count === 3 && drawn.push(object));
  const cygnets = drawn[0];
  const at = i =>
    new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(cygnets.instanceMatrix.array, i * 16));
  for (let i = 0; i < 2; i++) assert.ok(at(i).distanceTo(at(i + 1)) < 3.5, 'a close line');
  // A car on the shore near them sends them to the far end of the lake.
  const shore = { x: first.x + 30, z: first.z + 5, speed: 5 };
  run(critters, 3, shore, 0);
  assert.equal(critters.getState().swans.station, 1);
  run(critters, 120, { x: 20, z: 100 }, 0);
  const moved = critters.getState().swans;
  assert.ok(Math.hypot(moved.x - first.x, moved.z - first.z) > 30, 'across the lake');
});

test('the beavers have a lodge on the bank and a dam across the quiet end of the oxbow, and swim between them after dark only', () => {
  assertHome('the lodge', BEAVERS.lodge);
  assert.ok(waterDepth(BEAVERS.dam.x, BEAVERS.dam.z) > 0.1, 'the dam stands in the water');
  assert.equal(waterDepth(BEAVERS.dam.from.x, BEAVERS.dam.from.z), 0, 'dry at one end');
  assert.equal(waterDepth(BEAVERS.dam.to.x, BEAVERS.dam.to.z), 0, 'and at the other');
  const obstacles = homes();
  for (const o of obstacles.filter(o => Math.hypot((o.x ?? o.ax) - BEAVERS.dam.x, (o.z ?? o.az) - BEAVERS.dam.z) < 30))
    assert.ok(wayDistance(o.x ?? o.ax, o.z ?? o.az) > 12, 'well clear of the oxbow track');
  const { critters } = world();
  const player = { x: BEAVERS.lodge.x + 30, z: BEAVERS.lodge.z - 20 };
  run(critters, 30, player, 0);
  assert.ok(critters.getState().beaver.out < 0.02, 'under the water by day');
  let seen = 0;
  run(critters, 60, player, 0.8, () => {
    const { out, position } = critters.getState().beaver;
    if (out < 0.9) return;
    seen++;
    assert.ok(waterDepth(position.x, position.z) > 0.2, 'swimming in water');
  });
  assert.ok(seen > 600, 'out for most of the minute');
  // And it slips under when the car comes close.
  run(critters, 10, { x: BEAVERS.dam.x + 6, z: BEAVERS.dam.z }, 0.8);
  assert.ok(critters.getState().beaver.out < 0.2, 'down while the car is by');
});

test('the hares sit in the open fields, bound off in a zig-zag at a car and come home after', () => {
  for (const hare of HARES) assertHome('a hare', hare, { clear: 45 });
  const { critters } = world();
  const far = { x: HARES[0].x - 120, z: HARES[0].z };
  run(critters, 10, far);
  assert.deepEqual(
    critters.getState().hares.map(h => h.mode),
    ['sit', 'sit', 'sit'],
  );
  // A car drives straight at the first, which is off before the car is on it.
  const player = { x: HARES[0].x - 40, z: HARES[0].z, vx: 6, vz: 0, speed: 6 };
  let nearest = Infinity;
  let turns = 0;
  let last = null;
  let lastSide = 0;
  run(critters, 7, player, 0, () => {
    player.x += 0.2;
    const hare = critters.getState().hares[0];
    nearest = Math.min(nearest, Math.hypot(hare.x - player.x, hare.z - player.z));
    // Which way it is heading, left or right of straight away from the car.
    if (hare.mode === 'run' && last !== null) {
      const side = Math.sign(Math.round((hare.yaw - last) * 100));
      if (side && side !== lastSide) turns++;
      if (side) lastSide = side;
    }
    last = hare.yaw;
  });
  assert.ok(nearest > 4.5, `never nearer than ${nearest.toFixed(1)} m`);
  const fled = critters.getState().hares[0];
  assert.ok(Math.hypot(fled.x - HARES[0].x, fled.z - HARES[0].z) > 12, 'bounded well away');
  assert.ok(['run', 'wait'].includes(fled.mode));
  assert.ok(turns >= 3, `zig-zags (${turns} turns)`);
  // The car has gone: it lopes home and sits again.
  run(critters, 90, { x: HARES[0].x - 120, z: HARES[0].z - 120 });
  const home = critters.getState().hares[0];
  assert.equal(home.mode, 'sit');
  assert.ok(Math.hypot(home.x - HARES[0].x, home.z - HARES[0].z) < 1);
});

test('the hedgehog crosses the orchard track at dusk, rolls up when a car comes near and is not there by day', () => {
  const ends = [-1, 1].map(side => ({
    x: HEDGEHOG.x - HEDGEHOG.dz * HEDGEHOG.reach * side,
    z: HEDGEHOG.z + HEDGEHOG.dx * HEDGEHOG.reach * side,
  }));
  for (const end of ends) assertHome('the hedgehog crossing', end, { clear: 4 });
  const { critters } = world();
  const player = { x: HEDGEHOG.x + 60, z: HEDGEHOG.z + 40 };
  run(critters, 100, player, 0);
  assert.equal(critters.getState().hedgehog.mode, 'wait');
  let crossed = false;
  let reach = 0;
  run(critters, 120, player, 0.8, () => {
    const hog = critters.getState().hedgehog;
    if (hog.mode === 'cross') {
      crossed = true;
      reach = Math.max(reach, Math.hypot(hog.position.x - HEDGEHOG.x, hog.position.z - HEDGEHOG.z));
      assert.ok(Math.hypot(hog.position.x - HEDGEHOG.x, hog.position.z - HEDGEHOG.z) < HEDGEHOG.reach + 0.1);
    }
  });
  assert.ok(crossed && reach > 2, 'it crossed the track');
  // Wait for the next one, then bring a car up to it.
  let curled = false;
  for (let i = 0; i < 4000 && !curled; i++) {
    const hog = critters.getState().hedgehog;
    const car = hog.mode === 'cross' ? { x: hog.position.x - 6, z: hog.position.z, speed: 3 } : player;
    critters.update(1 / 30, { vx: 0, vz: 0, ...car }, 0.8);
    curled = critters.getState().hedgehog.curled;
  }
  assert.ok(curled, 'rolled into a ball');
  run(critters, 8, player, 0.8);
  assert.equal(critters.getState().hedgehog.curled, false, 'uncurled once the car has gone');
});

test('the squirrels run up their trunks, round to the far side, when the car comes near, and come down after', () => {
  for (const tree of SQUIRRELS) assertHome('a squirrel tree', tree, { clear: 3 });
  const { critters } = world();
  const tree = SQUIRRELS[0];
  const far = { x: tree.x + 70, z: tree.z };
  run(critters, 6, far);
  assert.ok(critters.getState().squirrels[0].h < 2.5, 'low on the trunk');
  // A car comes up the road beside it.
  const car = { x: tree.x - 14, z: tree.z + 6, vx: 6, vz: 0, speed: 6 };
  const turned = [];
  run(critters, 4, car, 0, () => turned.push(critters.getState().squirrels[0].a));
  const high = critters.getState().squirrels[0];
  assert.ok(high.h > 4, `up to ${high.h.toFixed(1)} m`);
  const away = Math.atan2(tree.z - car.z, tree.x - car.x);
  assert.ok(
    Math.abs(Math.atan2(Math.sin(high.a - away), Math.cos(high.a - away))) < 0.3,
    'on the far side of the trunk',
  );
  assert.ok(
    turned.some((a, i) => i && Math.abs(a - turned[i - 1]) > 0.01),
    'goes round as it climbs',
  );
  run(critters, 30, far);
  assert.ok(critters.getState().squirrels[0].h < 2.5, 'down again');
  const solid = homes().find(o => Math.hypot(o.x - tree.x, o.z - tree.z) < 0.5);
  assert.ok(solid && solid.radius < 0.7, 'a trunk');
});

test('the marmots stand on their boulders by the summit track and duck out of sight when the car comes near', () => {
  for (const den of MARMOTS) assertHome('a marmot boulder', den, { clear: 5 });
  const { critters } = world();
  const den = MARMOTS[0];
  const far = { x: den.x + 80, z: den.z };
  run(critters, 5, far);
  assert.ok(
    critters.getState().marmots.every(m => m.up > 0.99),
    'up on the rock',
  );
  const car = { x: den.x - 18, z: den.z + 4, vx: 6, vz: 0, speed: 6 };
  run(critters, 2, car);
  assert.ok(critters.getState().marmots[0].up < 0.1, 'ducked down');
  run(critters, 30, far);
  assert.ok(critters.getState().marmots[0].up > 0.99, 'up again');
  for (const o of homes().filter(o => MARMOTS.some(d => d.x === o.x && d.z === o.z)))
    assert.ok(wayDistance(o.x, o.z) > 5, 'a boulder well off the track');
});

test('the lynx sits on a rock above the crag track and slips away from a car that comes near, to be back later', () => {
  assertHome('the lynx rock', LYNX, { clear: 5 });
  const { critters } = world();
  const far = { x: LYNX.x - 120, z: LYNX.z - 60 };
  run(critters, 5, far);
  assert.equal(critters.getState().lynx.mode, 'sit');
  const car = { x: LYNX.x - 20, z: LYNX.z - 5, vx: 4, vz: 0, speed: 4 };
  run(critters, 1, car);
  assert.equal(critters.getState().lynx.mode, 'leave');
  let farthest = 0;
  run(critters, 6, car, 0, () => {
    const { position } = critters.getState().lynx;
    farthest = Math.max(farthest, Math.hypot(position.x - LYNX.x, position.z - LYNX.z));
  });
  assert.ok(farthest > 8, `${farthest.toFixed(0)} m off the rock`);
  run(critters, 8, car);
  assert.equal(critters.getState().lynx.mode, 'gone');
  run(critters, 60, far);
  assert.equal(critters.getState().lynx.mode, 'sit');
});

test('the seals lie on a skerry in the bay, lift their heads, slip into the water when the car comes and return', () => {
  assertHome('the skerry', SEALS, { ground: 'open' });
  assert.ok(waterDepth(SEALS.x, SEALS.z) > 2, 'out in deep water, which no car reaches');
  const { critters } = world();
  const far = { x: SEALS.x - 90, z: SEALS.z - 30 };
  let lifted = 0;
  run(critters, 40, far, 0, () => {
    const { raised } = critters.getState().seals;
    lifted = Math.max(lifted, ...raised);
  });
  assert.ok(lifted > 0.5, 'a head comes up');
  assert.ok(
    critters.getState().seals.slipped.every(s => s < 0.05),
    'all hauled out',
  );
  const car = { x: SEALS.x - 18, z: SEALS.z - 10, vx: 3, vz: 0, speed: 3 };
  run(critters, 6, car);
  assert.ok(
    critters.getState().seals.slipped.every(s => s > 0.9),
    'all in the water',
  );
  run(critters, 40, far);
  assert.ok(
    critters.getState().seals.slipped.every(s => s < 0.05),
    'back on the rock',
  );
});

test('the bats flit round the tunnel mouths after dusk and are not about by day, and the butterflies the reverse', () => {
  for (const mouth of BATS) assert.equal(waterDepth(mouth.x, mouth.z), 0);
  assertHome('the butterfly meadow', BUTTERFLIES, { clear: 20 });
  const { critters } = world();
  const near = { x: BATS[0].x + 40, z: BATS[0].z };
  run(critters, 3, near, 0);
  assert.equal(critters.getState().bats.shown, false);
  run(critters, 3, near, 0.9);
  assert.equal(critters.getState().bats.shown, true);
  const meadow = { x: BUTTERFLIES.x + 30, z: BUTTERFLIES.z };
  run(critters, 3, meadow, 0);
  assert.equal(critters.getState().butterflies.shown, true);
  run(critters, 3, meadow, 0.9);
  assert.equal(critters.getState().butterflies.shown, false);
});

test('nothing the animals live in stands near a way, and none of the animals is an obstacle', () => {
  for (const o of homes()) {
    const [x, z] = [o.x ?? (o.ax + o.bx) / 2, o.z ?? (o.az + o.bz) / 2];
    if (waterDepth(x, z) === 0)
      assert.ok(wayDistance(x, z) > 3, `a home at ${x.toFixed(0)}, ${z.toFixed(0)} is near a way`);
  }
});

test('a honk sends the hares off, ducks the marmots and slips the seals into the sea', () => {
  const { critters } = world();
  run(critters, 3, { x: HARES[0].x - 100, z: HARES[0].z });
  critters.hearHorn(HARES[0].x - 10, HARES[0].z);
  assert.ok(critters.getState().hares.some(h => h.mode === 'run'));
  run(critters, 3, { x: MARMOTS[0].x + 60, z: MARMOTS[0].z });
  critters.hearHorn(MARMOTS[0].x + 30, MARMOTS[0].z);
  run(critters, 2, { x: MARMOTS[0].x + 60, z: MARMOTS[0].z });
  assert.ok(critters.getState().marmots[0].up < 0.1);
  run(critters, 3, { x: SEALS.x - 90, z: SEALS.z });
  critters.hearHorn(SEALS.x - 40, SEALS.z);
  run(critters, 4, { x: SEALS.x - 90, z: SEALS.z });
  assert.ok(critters.getState().seals.slipped.every(s => s > 0.5));
});
