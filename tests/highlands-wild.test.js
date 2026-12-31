import './dom.js';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { runToEnd } from '../src/core/slices.js';
import { HIGHLANDS, HIGHLANDS_LIE } from '../src/world/highlands.js';
import { terrainHeight, waterDepth } from '../src/world/terrain.js';
import { buildBergs, buildTurfhut, perchesAlong } from '../src/world/landmarks/highlands-finds.js';
import {
  buildFox,
  buildHorses,
  buildOwl,
  buildPlovers,
  buildRaven,
  buildReindeer,
  buildSheep,
  buildTerns,
  buildWhoopers,
} from '../src/world/landmarks/highlands-wild.js';
import { reachSlices } from '../src/world/landmarks/index.js';
import { createShadowMaps } from '../src/world/shadows.js';
import { buildLand } from './farland.js';
import { testsOf } from './openland.js';

const test = testsOf(HIGHLANDS);

const { path } = HIGHLANDS.ways.find(({ id }) => id === 'highlands-loop');
/** What is built by `build`, which may be a generator, in a group and with a list of its own. */
function built(build) {
  const group = new THREE.Group();
  const obstacles = [];
  let result = build(group, obstacles);
  if (result?.next) {
    let step;
    do step = result.next();
    while (!step.done);
    result = step.value;
  }
  return Object.defineProperties({ group, obstacles }, Object.getOwnPropertyDescriptors(result ?? {}));
}
/** A car at (x, z), going (vx, vz). */
const carAt = (x, z, vx = 0, vz = 0) => ({ x, z, vx, vz, speed: Math.hypot(vx, vz) });
const [FAR, STEP] = [carAt(0, 0), 1 / 20];

test('the horses go over the river in a string when a car comes, and stay on the other side', () => {
  const { herd, update, getState } = built(buildHorses);
  update(STEP, 0, FAR);
  const start = herd.map(({ at }) => at.z);
  const [x, z] = HIGHLANDS_LIE.place([200, 14]);
  const near = carAt(x, z);
  let wet = 0;
  let deepest = 0;
  let going = false;
  for (let t = 0; t < 200; t += STEP) {
    update(STEP, 0, near);
    going ||= getState().going;
    const depths = herd.map(({ at }) => waterDepth(at.x, at.z));
    wet = Math.max(wet, depths.filter(depth => depth > 0.05).length);
    deepest = Math.max(deepest, ...depths);
    // None walks into the one before it.
    herd.forEach(({ at }, i) => {
      if (i) assert.ok(Math.hypot(at.x - herd[i - 1].at.x, at.z - herd[i - 1].at.z) > 1.1, `${i} at ${t.toFixed(1)} s`);
    });
  }
  assert.ok(going);
  assert.ok(wet >= 2, `${wet} were in the water at once`);
  assert.ok(deepest < 0.75, `${deepest.toFixed(2)} m of water`);
  assert.ok(herd.every(({ at }, i) => at.z < start[i] - 60 && waterDepth(at.x, at.z) < 0.01));
});

test('horses, sheep and reindeer lift their heads at a horn and turn them to it, and none of them runs', () => {
  for (const build of [buildHorses, buildSheep, buildReindeer]) {
    const { update, hearHorn, beasts, herd } = built(build);
    const all = beasts ?? herd;
    for (let k = 0; k < 200; k++) update(STEP, 0, FAR);
    const before = all.map(({ at }) => ({ ...at }));
    const { x, z } = all[0].at;
    hearHorn(x + 40, z + 10);
    for (let k = 0; k < 40; k++) update(STEP, 0, FAR);
    all.forEach(({ at }, i) => {
      assert.ok(at.nod < 0.15, 'its head is up');
      assert.ok(Math.hypot(at.x - before[i].x, at.z - before[i].z) < 1.5, 'it stays where it is');
    });
    assert.ok(all.some(({ at }) => Math.abs(at.look) > 0.2));
  }
});

test('the raven keeps ahead of a car, either way round, and is never far off', () => {
  const perches = perchesAlong();
  assert.ok(perches.length > 10);
  for (const p of perches)
    assert.ok(HIGHLANDS.wayAt(p.x, p.z, 0) === null || !HIGHLANDS.wayAt(p.x, p.z, 0), `${p.s} is beside the way`);
  for (const way of [1, -1]) {
    const { bird, update, getState } = built(group => buildRaven(group, perches));
    const sat = new Set();
    let least = Infinity;
    let most = 0;
    for (let s = 20; s < path.length; s += 9 * STEP) {
      const p = path.at(way > 0 ? s : path.length - s);
      update(STEP, 0, carAt(p.x, p.z, p.dx * 9 * way, p.dz * 9 * way));
      const { on, flies } = getState();
      if (!flies) sat.add(on);
      const off = Math.hypot(bird.x - p.x, bird.z - p.z);
      if (s > 260) most = Math.max(most, off);
      least = Math.min(least, off + (bird.y - terrainHeight(p.x, p.z)));
      assert.ok(bird.y > terrainHeight(bird.x, bird.z) - 0.4, 'over the ground');
    }
    assert.ok(sat.size > 6, `it sat on ${sat.size} of them`);
    assert.ok(most < 240, `${most.toFixed(0)} m off`);
    assert.ok(least > 2.5, `${least.toFixed(1)} m from the car`);
  }
});

test('the land knows where each kind of animal is before it is first drawn, or it never would be', () => {
  const builders = [
    buildFox,
    buildHorses,
    buildOwl,
    buildPlovers,
    buildReindeer,
    buildSheep,
    buildTerns,
    buildWhoopers,
  ];
  const perches = perchesAlong();
  for (const build of [...builders, group => buildRaven(group, perches)]) {
    const { center, radius } = runToEnd(reachSlices(built(build).group));
    // One whose reach can't be told counts as being everywhere.
    if (radius === Infinity) continue;
    assert.ok(HIGHLANDS.outside(center.x, center.z) < 0, `${build.name || 'raven'}: ${center.x}, ${center.z}`);
  }
});

/** Drives round the loop from `from` metres on in the land as it is drawn, and says what must be drawn of `name` within `reach` metres of the car all that way. */
function thereFor(name, reach, from = 0) {
  const { scene, lands } = buildLand(HIGHLANDS);
  const { maps } = createShadowMaps(new THREE.DirectionalLight());
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 3000);
  for (let s = from; s < path.length; s += 1.2) {
    const { x, z, dx, dz } = path.at(s);
    camera.position.set(x - dx * 14, terrainHeight(x, z) + 6, z - dz * 14);
    camera.lookAt(x, terrainHeight(x, z), z);
    lands.update(0.1, camera, maps, { player: carAt(x, z, dx * 12, dz * 12) });
    const animal = scene.getObjectByName(name);
    // The parts it doesn't show, folded wings or spread ones, are put away far off.
    const near = animal.children.filter(
      ({ instanceMatrix }) =>
        instanceMatrix && Math.hypot(instanceMatrix.array[12] - x, instanceMatrix.array[14] - z) < reach,
    );
    assert.ok(animal.visible && near.length > 1, `no ${name} ${Math.round(s)} m on`);
  }
}

test('the raven is there for a car all the way round the loop', () => thereFor('raven', 240));

test('the owl is on her stones for a car that comes by on the loop', () => thereFor('owl', 190, 1580));

test('the owl flies to another of her stones when a car comes close, and sits still for one that keeps off', () => {
  const { bird, update, getState } = built(buildOwl);
  const { x, z } = bird;
  for (let k = 0; k < 60; k++) update(STEP, 0, carAt(x + 22, z));
  assert.deepEqual([getState().flies, bird.x], [false, x]);
  for (let k = 0; k < 400; k++) {
    update(STEP, 0, carAt(x + 6, z));
    assert.ok(bird.y > terrainHeight(bird.x, bird.z), 'over the ground');
  }
  assert.equal(getState().flies, false);
  assert.ok(Math.hypot(bird.x - x, bird.z - z) > 15);
});

test('the terns stay in the air over the lagoon, and dive to the water and no further', () => {
  const { birds, update } = built(buildTerns);
  let low = Infinity;
  for (let t = 0; t < 60; t += STEP) {
    update(STEP);
    for (const { x, z, y } of birds) {
      assert.ok(Number.isFinite(x + y + z));
      low = Math.min(low, y - HIGHLANDS_LIE.lagoon.level);
    }
  }
  assert.ok(low > 0 && low < 0.6, `${low.toFixed(2)} m over the water`);
});

test('the small ones keep to dry ground and out of the ways', () => {
  for (const build of [buildFox, buildPlovers, buildSheep]) {
    const { beasts, update } = built(build);
    for (let t = 0; t < 90; t += STEP) {
      update(STEP, 0, FAR);
      for (const { at } of beasts) assert.ok(waterDepth(at.x, at.z) <= 0);
    }
  }
  built(buildWhoopers).update(STEP);
});

test('the seals lie on their ice, and none hangs over it or is sunk in it', () => {
  const group = new THREE.Group();
  const bergs = buildBergs(group);
  bergs.update(STEP, 0, bergs.pieces[2]);
  group.updateMatrixWorld(true);
  // Their bodies come first of what each lot of them is drawn with.
  const lying = group.getObjectsByProperty('isInstancedMesh', true).filter(mesh => mesh === mesh.parent.children[0]);
  assert.equal(lying.length, 2);
  for (const mesh of lying) {
    const [ice] = mesh.parent.parent.children;
    for (let i = 0; i < mesh.count; i++) {
      const at = new THREE.Vector3().setFromMatrixPosition(
        new THREE.Matrix4().fromArray(mesh.instanceMatrix.array, i * 16).premultiply(mesh.matrixWorld),
      );
      const ray = new THREE.Raycaster(new THREE.Vector3(at.x, at.y + 20, at.z), new THREE.Vector3(0, -1, 0));
      const over = at.y - ray.intersectObject(ice)[0].point.y;
      assert.ok(over < 0 && over > -0.16, `${over.toFixed(2)} m over it`);
    }
  }
});

test('a berg turns over by itself, rocks and lies still again, with the seals on the flat ones', () => {
  const bergs = built(buildBergs);
  assert.ok(bergs.group.getObjectsByProperty('isInstancedMesh', true).length >= 6, 'the seals are there');
  const [x, z] = HIGHLANDS_LIE.place([-190, -150]);
  const rolls = bergs.pieces.find(piece => piece.rolls);
  bergs.next = 1;
  let quickest = 0;
  for (let t = 0; t < 60; t += STEP) {
    bergs.update(STEP, 0, carAt(x, z));
    quickest = Math.max(quickest, Math.abs(rolls.spin));
  }
  assert.ok(Math.abs(rolls.roll - rolls.goal) < 0.05 && rolls.goal > 1, `it lies at ${rolls.roll.toFixed(2)}`);
  assert.ok(quickest > 0.2 && quickest < 1.6, `${quickest.toFixed(2)} radians a second`);
});

test("the turf hut's lamps are lit for whoever stops by it, and go out once they have gone", () => {
  const hut = built(buildTurfhut);
  const [stop] = hut.stops;
  assert.ok(path.nearest(stop.x, stop.z).distance < 1);
  for (let k = 0; k < 60; k++) hut.update(STEP, 0, carAt(stop.x, stop.z, 6, 0));
  assert.equal(hut.getState().lit, 0, 'one that goes by lights nothing');
  for (let k = 0; k < 60; k++) hut.update(STEP, 0, carAt(stop.x, stop.z));
  assert.equal(hut.getState().lit, 1);
  for (let k = 0; k < 80; k++) hut.update(STEP, 0, FAR);
  assert.equal(hut.getState().lit, 0);
});
