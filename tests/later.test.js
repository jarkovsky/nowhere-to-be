import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { runInSlices, runToEnd } from '../src/core/slices.js';
import {
  BEHIND_HILLS,
  ONLY_NEAR,
  buildLandmarks,
  fromStart,
  landmarkCensus,
  waitsForPlay,
} from '../src/world/landmarks/index.js';
import { FAR, NEAR, SOON, createLater } from '../src/world/later.js';
import {
  CAMP,
  FOOTHILLS,
  FOREST,
  GORGE,
  LAKELAND,
  LOFOTEN,
  MOUNTAINS,
  NEWTOWN,
  BEACH,
  polygonDistance,
  ROCKTOWN,
  SPAWN,
} from '../src/world/layout.js';
import { buildScenery } from '../src/world/scenery.js';
import { terrainHeight } from '../src/world/terrain.js';

/** The obstacles as a list that two builds of the same things give alike, whatever order they were built in. */
const described = obstacles =>
  obstacles
    .map(obstacle =>
      Object.entries(obstacle)
        .filter(([, value]) => typeof value === 'number')
        .map(([key, value]) => `${key}${value.toFixed(2)}`)
        .join(' '),
    )
    .sort();

test('slices run to the end at once, or with a wait between each', async () => {
  function* build() {
    const made = [];
    made.push(1);
    yield 'one';
    made.push(2);
    yield 'two';
    made.push(3);
    return made;
  }
  assert.deepEqual(runToEnd(build()), [1, 2, 3]);
  const waits = [];
  const made = await runInSlices(build(), async name => {
    await Promise.resolve();
    waits.push(name);
  });
  assert.deepEqual(made, [1, 2, 3]);
  assert.deepEqual(waits, ['one', 'two']);
});

let built = null;
/** Every landmark built at once, `whole`, with its obstacles, `everything`: made when first asked for, as it takes a while. */
function atOnce() {
  if (!built) {
    const everything = [];
    built = { everything, whole: buildLandmarks(new THREE.Scene(), everything) };
  }
  return built;
}

/** A place to build later that notes when it is built, with an obstacle of its own. */
const place = (name, x, z, radius, built) => ({
  name,
  x,
  z,
  radius,
  near: 300,
  build: () => {
    built.push(name);
    return { root: name, obstacles: [{ x, z, r: 1 }] };
  },
});

test('the places left for later are built nearest first, and all of them before a jump across the map', () => {
  const built = [];
  const handed = [];
  const later = createLater((root, obstacles) => handed.push([root, obstacles.length]));
  later.add(place('far', 2000, 0, 50, built));
  later.add(place('near', 600, 0, 50, built));
  later.add(place('wide', 0, 1500, 900, built));
  later.add(place('middle', 0, -1000, 50, built));
  // By the edge of each, not its middle: the wide one reaches nearest.
  assert.deepEqual(later.order(0, 0), ['near', 'wide', 'middle', 'far']);
  assert.equal(later.next(0, 0), true);
  assert.deepEqual(built, ['near']);
  assert.deepEqual(handed, [['near', 1]]);
  // Nothing is near enough to be wanted yet; then the car is driven up to the far one.
  later.near(0, 0);
  assert.equal(later.count(), 3);
  later.near(1700, 0);
  assert.deepEqual(built, ['near', 'far']);
  // A jump across the map builds whatever is left, nearest to where the car lands first.
  later.all(0, -1000);
  assert.deepEqual(built, ['near', 'far', 'middle', 'wide']);
  assert.equal(later.count(), 0);
  assert.equal(later.next(0, 0), false);
});

test('a place built in slices is built a few slices a frame, hidden meanwhile, and at once when it is wanted', () => {
  let time = 0;
  const clock = () => time;
  const built = [];
  const handed = [];
  const later = createLater(root => handed.push(root));
  /** A place whose building takes `count` slices of a millisecond each. */
  function* slices(name, count) {
    for (let i = 0; i < count; i++) {
      time += 1;
      yield name;
    }
    built.push(name);
    return { root: name, obstacles: [] };
  }
  const sliced = (name, x, count) => ({ name, x, z: 0, radius: 10, near: 300, build: () => slices(name, count) });
  later.add(sliced('first', 1000, 10));
  later.add(sliced('second', 3000, 4));
  later.add({
    name: 'whole',
    x: 2000,
    z: 0,
    radius: 10,
    near: 300,
    build: () => {
      time += 20;
      built.push('whole');
      return { root: 'whole' };
    },
  });
  // Each step works for about its budget, a slice at a time, on the nearest place.
  assert.equal(later.step(0, 0, 3, clock), true);
  assert.equal(time, 3);
  assert.deepEqual(built, []);
  assert.equal(later.count(), 3, 'a place half built is still waiting');
  later.step(0, 0, 3, clock);
  assert.equal(time, 6);
  // Wanted at once, it is finished at once.
  later.near(1000, 200);
  assert.deepEqual(built, ['first']);
  assert.equal(time, 10);
  // A place built whole is built whole, however long it takes, and only one is started a step.
  later.step(0, 0, 3, clock);
  assert.deepEqual(built, ['first', 'whole']);
  assert.equal(time, 30);
  later.step(0, 0, 3, clock);
  assert.equal(time, 33);
  // Taken anywhere by the map, the one half built is finished first, then the rest.
  later.all(0, 0);
  assert.deepEqual(built, ['first', 'whole', 'second']);
  assert.deepEqual(handed, ['first', 'whole', 'second']);
  assert.equal(later.count(), 0);
  assert.equal(later.step(0, 0, 3, clock), false);
});

test('it is known how long a place can wait, and one not there in time is only built at once when the camera is upon it', () => {
  const built = [];
  let away = null;
  const later = createLater((root, obstacles, from) => {
    away = from;
  });
  assert.equal(later.room(0, 0), Infinity);
  later.add(place('ahead', 1000, 0, 50, built));
  later.add(place('behind', -2000, 0, 50, built));
  assert.equal(later.room(0, 0), 650);
  assert.equal(later.room(700, 0), -50);
  // It should be there by now, but may still be built a slice at a time until the camera is within 120 m of it.
  later.near(700, 0, 120);
  assert.deepEqual(built, []);
  later.near(840, 0, 120);
  assert.deepEqual(built, ['ahead']);
  // Whoever puts it in the game is told how far off it is from anywhere.
  assert.equal(away(0, 0), 950);
  assert.equal(later.room(840, 0), 2490);
});

test('the place that must be there soonest is built first, though another lies nearer', () => {
  const built = [];
  const later = createLater();
  later.add({ ...place('near', 400, 0, 50, built), near: 100 });
  later.add({ ...place('wanted', 600, 0, 50, built), near: 700 });
  assert.equal(later.room(0, 0), -150);
  later.step(0, 0, 0);
  assert.deepEqual(built, ['wanted']);
});

test('the places that wait are not all looked at again in every frame', () => {
  let asked = 0;
  const later = createLater();
  for (let i = 0; i < 500; i++) {
    later.add({ ...place(`${i}`, 5000 + i, 0, 50, []), beyond: x => (asked++, 5000 + i - x) });
  }
  const FRAMES = 400;
  for (let frame = 0; frame < FRAMES; frame++) {
    // As the game asks: about the car, and about where it is going.
    const x = frame * 0.5;
    for (const at of [x, x + 150]) assert.ok(later.room(at, 0) <= 4700 - at && later.room(at, 0) > 4690 - at);
    later.near(x, 0, 120);
  }
  assert.ok(asked / FRAMES < 500 / 4, `${asked / FRAMES} of the 500 a frame`);
});

test('a place that cannot be built is told of and left out, and the rest are built', () => {
  const [built, lost] = [[], []];
  const later = createLater(undefined, (name, error) => lost.push(`${name}: ${error.message}`));
  function* breaks() {
    yield;
    throw new Error('no stone');
  }
  later.add({ ...place('broken', 400, 0, 50, built), build: breaks });
  later.add({
    ...place('whole', 500, 0, 50, built),
    build() {
      throw new Error('no wood');
    },
  });
  later.add(place('good', 600, 0, 50, built));
  for (let i = 0; i < 6; i++) later.step(0, 0, 0);
  assert.deepEqual(lost, ['broken: no stone', 'whole: no wood']);
  assert.deepEqual(built, ['good']);
  assert.equal(later.room(0, 0), Infinity);
});

test('a place that is not ready is passed over, however near, until it is looked at again and is', () => {
  const built = [];
  const later = createLater();
  let here = false;
  later.add({ ...place('needy', 300, 0, 50, built), needs: ['a pack'], ready: () => here });
  later.add(place('plain', 900, 0, 50, built));
  assert.deepEqual(
    later.unready(0, 0).map(one => one.name),
    ['needy'],
  );
  assert.deepEqual(later.unready(-100, 0, { near: true }), [], 'the camera is not yet too near to be without it');
  assert.equal(later.unready(250 - 300 - SOON + 1, 0, { soon: true }).length, 1, 'but very nearly');
  assert.equal(later.unready(250 - 300 - SOON - 1, 0, { soon: true }).length, 0);
  assert.deepEqual(
    later.unready(280, 0, { near: true }).map(one => one.needs),
    [['a pack']],
  );
  // Whatever is ready is built, the nearer one being as if it were not there.
  assert.ok(later.buildable(0, 0));
  assert.equal(later.room(0, 0), 900 - 50 - 300);
  later.near(300, 0);
  assert.deepEqual(built, []);
  later.step(0, 0, 0);
  assert.deepEqual(built, ['plain']);
  assert.equal(later.count(), 1);
  assert.ok(!later.buildable(300, 0));
  assert.equal(later.room(300, 0), Infinity);
  assert.equal(later.next(300, 0), false);
  later.all(300, 0);
  assert.equal(later.step(300, 0, 5), true, 'it still waits');
  assert.deepEqual(built, ['plain']);
  // What it was waiting for has come: until the places are looked at again, where they were last looked at from knows nothing of it.
  here = true;
  assert.ok(!later.buildable(300, 0));
  later.look();
  assert.ok(later.buildable(300, 0));
  assert.ok(later.room(300, 0) < 0);
  assert.deepEqual(later.unready(300, 0), []);
  later.near(300, 0);
  assert.deepEqual(built, ['plain', 'needy']);
  assert.equal(later.count(), 0);
});

/** The census as it is first taken here, before anything in this file has built a landmark. */
let taken = null;
const firstCensus = () => (taken ??= landmarkCensus());

test('the far landmarks are left for later, work without them meanwhile and are all there once built', () => {
  const census = firstCensus();
  const { everything, whole } = atOnce();
  const scene = new THREE.Scene();
  const obstacles = [];
  const added = [];
  const later = createLater((root, more) => added.push(...more));
  const landmarks = buildLandmarks(scene, obstacles, later, census);
  const before = obstacles.length;

  const waiting = Object.keys(landmarks.places).filter(name => !landmarks.places[name].group);
  assert.equal(waiting.length, later.count());
  assert.ok(waiting.length > 40, `${waiting.length} left for later`);
  for (const name of waiting)
    assert.ok(
      fromStart(census[name]) >= FAR || BEHIND_HILLS.has(name) || ONLY_NEAR.has(name),
      `${name} is near the start`,
    );
  for (const name of [...BEHIND_HILLS, ...ONLY_NEAR]) assert.ok(waiting.includes(name), `${name} waits`);
  // And those drawn only from near by are not drawn from the start, nor from a good way round it.
  for (const name of ONLY_NEAR) {
    const [off, { sight }] = [fromStart(census[name]), landmarks.places[name]];
    assert.ok(off > sight + 200, `${name} is drawn from ${sight} m, and the start is ${off.toFixed(0)} m off`);
  }
  // From the start or the camp, the camera is never near enough to one that it must be built.
  for (const start of [SPAWN, CAMP]) {
    later.near(start.x, start.z);
    assert.equal(later.count(), waiting.length);
  }

  // The game goes on round the start with them still waiting.
  const camera = new THREE.PerspectiveCamera(50, 1.5, 0.5, 3000);
  camera.position.set(SPAWN.x + 60, 30, SPAWN.z + 60);
  camera.lookAt(SPAWN.x, 0, SPAWN.z);
  landmarks.show(camera);
  for (let i = 0; i < 20; i++) landmarks.update(0.1, 0.3, { player: { x: SPAWN.x, z: SPAWN.z } });
  for (const [x, z] of [
    [SPAWN.x, SPAWN.z],
    [FOOTHILLS.x, FOOTHILLS.z],
    [ROCKTOWN.x, ROCKTOWN.z],
  ]) {
    landmarks.hearHorn(x, z);
    landmarks.cropAt(x, z);
  }
  landmarks.footline.colliders();
  landmarks.footFields.getState();

  // Some are built a slice at a time, as the game does while it is played: one half built is out of
  // the picture until it is all there.
  let slices = 0;
  while (later.count() > waiting.length - 3) {
    later.step(FOOTHILLS.x, FOOTHILLS.z, 0);
    slices++;
    for (const group of scene.children.filter(child => !child.visible)) {
      assert.equal(landmarks.places[group.name].group, null, `${group.name} is half built`);
    }
  }
  assert.ok(slices > 30, `three places in ${slices} slices`);
  // Built for a jump to the foothills, every one of them is there as it would have been from the start.
  later.all(FOOTHILLS.x, FOOTHILLS.z);
  assert.equal(later.count(), 0);
  assert.ok(Object.values(landmarks.places).every(place => place.group));
  assert.equal(Object.keys(landmarks.places).length, Object.keys(whole.places).length);
  assert.equal(added.length, obstacles.length - before);
  assert.deepEqual(described(obstacles), described(everything));
  assert.equal(landmarks.occluders.length, whole.occluders.length);
  // And so are the porches and shelters that keep off the rain and snow.
  assert.ok(whole.shelters.length >= 11, `${whole.shelters.length} shelters`);
  assert.equal(landmarks.shelters.length, whole.shelters.length);
  for (const [name, { sphere }] of Object.entries(landmarks.places)) {
    const known = census[name];
    if (!known) continue;
    assert.ok(Math.abs(sphere.center.x - known.x) < 0.1 && Math.abs(sphere.radius - known.radius) < 0.1, name);
  }
  // And the game goes on there with them.
  camera.position.set(FOOTHILLS.x, 60, FOOTHILLS.z + 80);
  camera.lookAt(FOOTHILLS.x, 0, FOOTHILLS.z);
  landmarks.show(camera);
  for (let i = 0; i < 20; i++) landmarks.update(0.1, 0.3, { player: { x: FOOTHILLS.x, z: FOOTHILLS.z } });
  assert.ok(landmarks.footFields.getState().workers.length > 0);
});

test('the lands beyond the valley are left for later, and their obstacles join the rest when built', () => {
  // The mountains, the forest, the harbour, the gorge, the new town and the beach aren't round, so they say how far off they are by their own outlines (see later.js).
  const mountains = {
    beyond: (x, z) => {
      const { a, c } = MOUNTAINS.local(x, z);
      return MOUNTAINS.outside(a, c);
    },
  };
  const forest = { beyond: FOREST.outside };
  // The harbour's pines are scattered over a box on the coast.
  const harbour = { beyond: (x, z) => Math.hypot(Math.max(960 - x, 0, x - 1330), Math.max(-470 - z, 0, z - 480)) };
  const gorge = { beyond: GORGE.outside };
  const newtown = { beyond: NEWTOWN.outside };
  const beach = { beyond: (x, z) => polygonDistance(BEACH.outline, x, z) };
  const LANDS = [LAKELAND, ROCKTOWN, FOOTHILLS, LOFOTEN, mountains, forest, harbour, gorge, newtown, beach];
  const added = [];
  const scene = new THREE.Scene();
  const handed = [];
  const later = createLater((root, more) => {
    handed.push(root);
    added.push(...more);
  });
  const scenery = buildScenery(scene, later);
  const parts = scene.getObjectByName('scenery').children.length;
  // The scenery of the lands that can't be made out from the start, and the grass of the seven with grass of their own.
  assert.equal(later.count(), 16, later.order(SPAWN.x, SPAWN.z).join());
  for (const land of LANDS) {
    const away = start =>
      land.beyond ? land.beyond(start.x, start.z) : Math.hypot(land.x - start.x, land.z - start.z) - land.radius;
    const edge = Math.min(...[SPAWN, CAMP].map(away));
    assert.ok(edge > NEAR + 100, `a land is ${Math.round(edge)} m from the start`);
  }
  // Half built, a land's scenery is in no picture: its shaders would be compiled while the frame waits.
  const half = () => scene.getObjectByName('scenery').children.slice(parts);
  for (let slices = 0; slices < 200 && !handed.length; slices++) {
    later.step(SPAWN.x, SPAWN.z, 0);
    if (!handed.length) assert.ok(half().every(root => root.isGroup && !root.visible));
  }
  later.all(SPAWN.x, SPAWN.z);
  // What each is made of is handed over whole, so that its shaders are compiled before it is drawn.
  assert.deepEqual(scene.getObjectByName('scenery').children.slice(parts), handed);
  assert.ok(handed.every(root => root.children.length > 0));
  // The lands' scenery is placed with random numbers of its own, so it comes out the same wherever it is
  // built; the valley's draws on numbers shared through the module, so a second build of it differs.
  const whole = buildScenery(new THREE.Scene());
  const all = new Map();
  for (const key of described(whole.obstacles)) all.set(key, (all.get(key) ?? 0) + 1);
  assert.ok(added.length > 100);
  for (const key of described(added)) {
    assert.ok(all.get(key) > 0, `${key} is not in the scenery built all at once`);
    all.set(key, all.get(key) - 1);
  }
  assert.equal(scenery.grass.getState().length, whole.grass.getState().length);
});

test('a landmark is heard asking for its models every time it is built, not only the first time one is', () => {
  // Which pack a model comes in goes by who was heard asking for it (see modelsThatWait). Whatever remembers
  // what it made of a model must ask for the model all the same, or a second place with the same animal is
  // never heard and is built without it: so building them all again, with everything remembered, hears the same.
  const first = firstCensus();
  const again = landmarkCensus();
  assert.ok(Object.values(first).filter(({ models }) => models).length > 30, 'few places were heard at all');
  for (const [name, { models = [] }] of Object.entries(first))
    assert.deepEqual(again[name].models ?? [], models, `${name} was heard asking for other models the second time`);
});

test("the rock town's sandstone is asked for by no place that is there from the start", () => {
  const asking = Object.entries(firstCensus()).filter(([, { models = [] }]) =>
    models.some(name => name === 'rocktowers' || name === 'rockwalls'),
  );
  assert.ok(asking.length >= 10, `only ${asking.length} places ask for it`);
  for (const [name, known] of asking)
    assert.ok(
      waitsForPlay(name, known),
      `${name} is ${fromStart(known).toFixed(0)} m from the start, and does not wait`,
    );
});

test('the biggest of the places left for later are built a slice at a time', () => {
  const later = createLater();
  buildScenery(new THREE.Group(), later);
  buildLandmarks(new THREE.Scene(), [], later, firstCensus());
  const slices = new Map();
  while (later.count()) {
    const name = later.order(SPAWN.x, SPAWN.z)[0];
    later.step(SPAWN.x, SPAWN.z, 0);
    slices.set(name, (slices.get(name) ?? 0) + 1);
  }
  const big = ['coast', 'lakeland', 'mountains', 'harbour', 'rocktunnel', 'rocks-town', 'rocks-scarp1', 'mtnwalls'];
  big.push('mtnice', 'castle', 'footchateau', 'footponds', 'port', 'quarry', 'mtnlift', 'mtnmine', 'island');
  for (const name of big) assert.ok(slices.get(name) >= 5, `${name} is built in ${slices.get(name) ?? 0} slices`);
});

test('the places that wait though they lie nearer are behind the hills from the start and the camp, and from all round both', () => {
  // The ground between, on a grid of 8 m: from it up to a place, every 8 m of the way is looked at.
  const CELL = 8;
  const heights = new Map();
  const ground = (x, z) => {
    const [i, k] = [Math.round(x / CELL), Math.round(z / CELL)];
    const key = i * 100000 + k;
    if (!heights.has(key)) heights.set(key, terrainHeight(i * CELL, k * CELL));
    return heights.get(key);
  };
  // The camera, as high as it stands over the car and a good deal higher, up to a few seconds' drive off.
  const eyes = [];
  for (const start of [SPAWN, CAMP])
    for (const away of [0, 50, 100])
      for (let k = 0; k < (away ? 8 : 1); k++) {
        const [x, z] = [start.x + Math.cos(k) * away, start.z + Math.sin(k) * away];
        for (const up of [4, 12]) eyes.push(new THREE.Vector3(x, terrainHeight(x, z) + up, z));
      }
  const seen = (eye, point) => {
    const steps = Math.ceil(Math.hypot(point.x - eye.x, point.z - eye.z) / CELL);
    for (let k = 1; k < steps; k++) {
      const t = k / steps;
      const height = eye.y + (point.y - eye.y) * t;
      // A little room, as the grid is coarse.
      if (ground(eye.x + (point.x - eye.x) * t, eye.z + (point.z - eye.z) * t) > height + 0.5) return false;
    }
    return true;
  };
  const corner = new THREE.Vector3();
  const [at, one] = [new THREE.Matrix4(), new THREE.Matrix4()];
  for (const name of BEHIND_HILLS) {
    const { group } = atOnce().whole.places[name];
    group.updateWorldMatrix(true, true);
    // The highest point of it over each few metres of ground.
    const tops = new Map();
    group.traverse(mesh => {
      if (!mesh.isMesh) return;
      const { position } = mesh.geometry.attributes;
      for (let n = 0; n < (mesh.isInstancedMesh ? mesh.count : 1); n++) {
        at.copy(mesh.matrixWorld);
        if (mesh.isInstancedMesh) {
          mesh.getMatrixAt(n, one);
          at.multiply(one);
        }
        for (let v = 0; v < position.count; v++) {
          corner.fromBufferAttribute(position, v).applyMatrix4(at);
          // What moves about is still where it was made, at the middle of the world.
          if (Math.hypot(corner.x, corner.z) < 4) continue;
          const key = `${Math.round(corner.x / CELL)},${Math.round(corner.z / CELL)}`;
          if (!(tops.get(key)?.y >= corner.y)) tops.set(key, corner.clone());
        }
      }
    });
    assert.ok(tops.size > 5, `${name} is there`);
    for (const top of tops.values()) {
      const eye = eyes.find(from => seen(from, top));
      assert.ok(!eye, `${name} is seen at ${top.toArray().map(Math.round)} from ${eye?.toArray().map(Math.round)}`);
    }
  }
});
