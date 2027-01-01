import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SWAMP, WATER } from '../src/world/swamp.js';
import { runToEnd } from '../src/core/slices.js';
import { AIRBOAT, GIANT, addAirboat, cabinSlices } from '../src/world/landmarks/swampsites.js';
import {
  PANTHER,
  addCircling,
  addFlock,
  addGator,
  addOtter,
  addPanther,
  addTurtles,
  bankNear,
} from '../src/world/landmarks/swampwild.js';
import { isDriveable, terrainHeight, waterDepth } from '../src/world/terrain.js';
import { buildLand, checkGround, everyVehicleDrives, stretch } from './farland.js';

const built = buildLand(SWAMP);
const way = id => SWAMP.ways.find(one => one.id === `swamp-${id}`);
const FORD = way('ford');
const STEP = 1 / 30;

/** How far (x, z) is from the edge of an obstacle, whatever its shape. */
function gapTo(o, x, z) {
  if (o.halfX !== undefined) {
    const [c, s] = [Math.cos(o.rotation ?? 0), Math.sin(o.rotation ?? 0)];
    const [dx, dz] = [x - o.x, z - o.z];
    const [lx, lz] = [Math.abs(dx * c - dz * s) - o.halfX, Math.abs(dx * s + dz * c) - o.halfZ];
    return Math.hypot(Math.max(lx, 0), Math.max(lz, 0)) - (o.radius ?? 0);
  }
  if (o.x !== undefined) return Math.hypot(x - o.x, z - o.z) - o.radius;
  const [ux, uz] = [o.bx - o.ax, o.bz - o.az];
  const t = Math.min(1, Math.max(0, ((x - o.ax) * ux + (z - o.az) * uz) / (ux * ux + uz * uz || 1)));
  return Math.hypot(x - o.ax - ux * t, z - o.az - uz * t) - o.radius;
}

test('the dry ways of the swamp are gentle, dry and clear, and its fence holds', () => {
  // The track through the water has a test of its own, and under a bridge the ground is a slough's bed.
  const ways = SWAMP.ways
    .filter(one => one !== FORD)
    .map(one => {
      const spans = SWAMP.spans.filter(span => span.way === one.id);
      const samples = one.path.samples.filter(p => !spans.some(span => p.s > span.from - 10 && p.s < span.to + 6));
      return { ...one, path: { ...one.path, samples } };
    });
  assert.equal(SWAMP.spans.length, 2);
  checkGround(
    { ...SWAMP, ways, road: SWAMP.road, outline: SWAMP.outline.bind(SWAMP), has: SWAMP.has.bind(SWAMP) },
    built,
  );
});

test('the track through the cypresses is hub deep and level all the way, and clear of them', () => {
  const { path } = FORD;
  let wet = 0;
  for (const p of path.samples) {
    for (const side of [-1.8, 0, 1.8]) {
      const q = path.offset(p.s, side);
      assert.ok(
        waterDepth(q.x, q.z) < 0.6,
        `${p.s.toFixed(0)} m along it is ${waterDepth(q.x, q.z).toFixed(2)} m deep`,
      );
      assert.ok(isDriveable(q.x, q.z));
    }
    if (waterDepth(p.x, p.z) > 0.25) wet += path.spacing;
    for (const o of built.solid.near(p.x, p.z, 9))
      assert.ok(gapTo(o, p.x, p.z) > 3, `something solid ${p.s.toFixed(0)} m along`);
  }
  assert.ok(wet > 400, `${wet.toFixed(0)} m through water`);
});

test('nothing in the swamp leaves a gap that a car could wedge itself into', () => {
  // Between round things: either they stand as one, or any car goes between them.
  const round = built.obstacles.filter(o => o.x !== undefined && o.halfX === undefined);
  assert.ok(round.length > 300);
  const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) - a.radius - b.radius;
  // Those that touch, like the mangroves of one clump, are one thing to a car.
  const clump = round.map((_, k) => k);
  const first = k => (clump[k] === k ? k : first(clump[k]));
  round.forEach((a, k) => {
    for (let j = 0; j < k; j++) if (gap(a, round[j]) <= 1) clump[first(k)] = first(j);
  });
  round.forEach((a, k) => {
    for (let j = 0; j < k; j++) {
      const between = gap(a, round[j]);
      if (between >= 5.5 || first(k) === first(j)) continue;
      assert.fail(`${between.toFixed(1)} m between things at ${a.x.toFixed(0)}, ${a.z.toFixed(0)}`);
    }
  });
});

test('every vehicle drives round the swamp on cruise, over its mound, through its palms and through its water', () => {
  const loop = way('loop').path;
  everyVehicleDrives(stretch(loop, 0, loop.length + 10), built.solid, 'the loop');
  for (const id of ['hammock', 'mound', 'ford']) everyVehicleDrives(way(id).path, built.solid, id);
});

test('an alligator goes into the water in good time, calmly, and is back on its bank when the car has gone', () => {
  const bank = bankNear(1052, 2470);
  assert.ok(bank);
  const gator = addGator(new THREE.Group(), bank);
  gator.update(STEP, 0, { x: bank.x + 60, z: bank.z });
  assert.equal(gator.getState().along, 0, 'it sleeps on while the car is far off');
  const player = { x: bank.x - bank.dx * 9, z: bank.z - bank.dz * 9 };
  let last = gator.getState();
  for (let t = 0; t < 40; t += STEP) {
    gator.update(STEP, 0, player);
    const now = gator.getState();
    assert.ok(Math.hypot(now.x - last.x, now.z - last.z) < 5 * STEP, 'it never darts');
    for (const { path } of SWAMP.ways) assert.ok(path.nearest(now.x, now.z).distance > 5, 'it keeps off the ways');
    last = now;
  }
  assert.ok(waterDepth(last.x, last.z) > 0.2 && last.speed < 0.05, 'it lies still in the water');
  for (let t = 0; t < 2; t += STEP) gator.update(STEP, 0, { x: bank.x + 200, z: bank.z });
  assert.equal(gator.getState().along, 0);
});

test('birds fly from one shallow to the other, and turtles slip off their log and come back', () => {
  const roosts = [
    [
      { x: 0, z: 0, y: 5 },
      { x: 3, z: 0, y: 5 },
    ],
    [
      { x: 60, z: 0, y: 5 },
      { x: 63, z: 0, y: 5 },
    ],
  ];
  const flock = addFlock(new THREE.Group(), { kind: 'egret', roosts });
  flock.update(STEP, 0, { x: 0, z: 90 });
  assert.deepEqual(flock.getState(), { at: 0, away: false });
  for (let t = 0; t < 12; t += STEP) flock.update(STEP, 0, { x: 0, z: 20 });
  assert.deepEqual(flock.getState(), { at: 1, away: false });

  const turtles = addTurtles(new THREE.Group(), { x: 0, z: 0, yaw: 0, obstacles: [] });
  for (let t = 0; t < 6; t += STEP) turtles.update(STEP, 0, { x: 0, z: 10 });
  assert.ok(turtles.getState().gone.every(gone => gone === 1));
  for (let t = 0; t < 30; t += STEP) turtles.update(STEP, 0, { x: 0, z: 100 });
  assert.ok(turtles.getState().gone.every(gone => gone === 0));
});

test('the animals of the swamp move in one piece, and no further than they are looked for', () => {
  const roosts = [[{ x: 700, z: 2700 }], [{ x: 730, z: 2700 }]];
  const cast = {
    alligator: group => addGator(group, bankNear(1052, 2470)),
    otter: group => addOtter(group, { x: 700, z: 2700, radius: 5 }),
    turtles: group => addTurtles(group, { x: 700, z: 2700, yaw: 0, obstacles: [] }),
    kite: group =>
      addCircling(group, { kind: 'kite', x: 700, z: 2700, rx: 30, rz: 40, high: 20, lap: 30, soars: true }),
  };
  for (const kind of ['heron', 'egret', 'spoonbill', 'pelican'])
    cast[kind] = group => addFlock(group, { kind, roosts, mirrored: kind !== 'pelican' });
  for (const [name, make] of Object.entries(cast)) {
    const group = new THREE.Group();
    const animal = make(group);
    let mesh = null;
    group.traverse(object => {
      if (!mesh && object.userData.joints) mesh = object;
    });
    assert.ok(mesh, `there is no ${name}`);
    const standing = () => mesh.userData.asItStands().attributes.position.array;
    const before = standing();
    let array = before;
    const middle = mesh.getWorldPosition(new THREE.Vector3());
    let most = 0;
    for (let t = 0; t < 14; t += STEP) {
      animal.update(STEP, 0, { x: middle.x + 12, z: middle.z + 6 });
      array = standing();
      for (let i = 0; i < array.length; i += 31) most = Math.max(most, Math.abs(array[i] - before[i]));
    }
    assert.ok(array.every(Number.isFinite), `the ${name} has come apart`);
    assert.ok(most > 0.05, `the ${name} never moves`);
    const { center, radius } = mesh.geometry.boundingSphere;
    for (let i = 0; i < array.length; i += 3) {
      const out = Math.hypot(array[i] - center.x, array[i + 1] - center.y, array[i + 2] - center.z);
      assert.ok(out < radius + 0.5, `the ${name} has wandered off by ${out.toFixed(1)}`);
    }
  }
});

test('the panther crosses its clearing once a visit, and never beside the car', () => {
  const { from, to } = PANTHER;
  for (let t = 0; t <= 1; t += 0.05) {
    const [x, z] = [from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t];
    assert.ok(terrainHeight(x, z) > WATER - 0.35, 'it walks on ground, or no more than wets its feet');
    for (const { path } of SWAMP.ways) assert.ok(path.nearest(x, z).distance > 15);
  }
  const panther = addPanther(new THREE.Group());
  const player = { x: 956, z: 2344 };
  const run = seconds => {
    let longest = -1;
    for (let t = 0; t < seconds; t += STEP) {
      panther.update(STEP, 0, player);
      longest = Math.max(longest, panther.getState().along);
    }
    return longest;
  };
  assert.ok(run(90) > 40);
  assert.equal(panther.getState().along, -1, 'it has gone');
  assert.equal(run(60), -1, 'and does not come again');
  Object.assign(player, { x: 700, z: 2700 });
  run(1);
  Object.assign(player, { x: 956, z: 2344 });
  assert.ok(run(90) > 40, 'until the car has been well away');
});

test('the airboat goes once round the island on open water, clear of everything, and comes to rest', () => {
  const boat = runToEnd(addAirboat(new THREE.Group()));
  const start = boat.getState();
  let fastest = 0;
  for (let t = 0; t < AIRBOAT.first + 110; t += STEP) {
    boat.update(STEP);
    const { x, z, speed } = boat.getState();
    fastest = Math.max(fastest, speed);
    assert.ok(waterDepth(x, z) > 0.3, `aground at ${x.toFixed(0)}, ${z.toFixed(0)}`);
    for (const o of built.solid.near(x, z, 12))
      assert.ok(gapTo(o, x, z) > 3, `close to something at ${x.toFixed(0)}, ${z.toFixed(0)}`);
  }
  const { x, z, speed } = boat.getState();
  assert.ok(fastest > 6);
  assert.equal(speed, 0);
  assert.ok(Math.hypot(x - start.x, z - start.z) < 1);
});

test('the giant cypress stands in sight of the track and out of its way', () => {
  const { distance } = FORD.path.nearest(GIANT.x, GIANT.z);
  assert.ok(distance > 10 && distance < 30);
});

test('everything on the cabin’s site is built in one piece with its image, and whole', () => {
  const cabin = new THREE.Group();
  const building = cabinSlices(cabin, []);
  while (!building.next().done);
  const shapes = new Set();
  cabin.traverse(object => {
    const { position, color } = object.geometry?.attributes ?? {};
    if (!position) return;
    shapes.add(object.geometry);
    assert.ok(position.array.every(Number.isFinite), 'a corner is nowhere');
    if (color)
      assert.ok(
        color.array.every(value => value >= 0 && value < 1.6),
        'a colour is out of all bounds',
      );
  });
  const triangles = [...shapes].reduce(
    (sum, { index, attributes }) => sum + (index ?? attributes.position).count / 3,
    0,
  );
  assert.ok(triangles < 24_000, `the cabin, its jetty and its boat take ${triangles} triangles`);
});

test('the swamp costs little to draw', () => {
  let triangles = 0;
  built.scene.traverse(object => {
    assert.ok(
      !object.isPointLight && !object.isSpotLight,
      'its lamps are painted lit, as real ones would slow every material down',
    );
    if (object.isMesh) triangles += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3;
  });
  assert.ok(triangles < 400_000, `${triangles} triangles before anything is drawn many times over`);
});

test('the mountains beyond the border are never seen from behind over the land’s own', () => {
  const { box } = SWAMP;
  for (const way of SWAMP.ways.filter(one => one.id !== 'swamp-road')) {
    for (let s = 0; s < way.path.length; s += 80) {
      const from = way.path.at(s);
      const y = terrainHeight(from.x, from.z) + 4;
      for (let turn = -1.5; turn <= 1.5; turn += 0.1) {
        // Over the land's own ground as far as its west or east side, and then on past the border.
        let own = -1;
        let side = false;
        for (let d = 40; d < 2400; d += 30) {
          const [x, z] = [from.x + Math.sin(turn) * d, from.z - Math.cos(turn) * d];
          if (z < 1500 || (z <= 1800 && !side)) break;
          const within = x > box.x0 && x < box.x1;
          if (z > 1800 && !within) side = true;
          if (z > 1800 && !within) continue;
          const up = (terrainHeight(x, z) - y) / d;
          if (z > 1800) own = Math.max(own, up);
          else assert.ok(up < own + 0.02, `from ${way.id} ${s}, over ${x.toFixed(0)}, ${z.toFixed(0)}`);
        }
      }
    }
  }
});
