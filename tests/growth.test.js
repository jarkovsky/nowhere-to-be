// A land more must cost nothing where it isn't. The same stretch of the valley is driven with the far
// lands never built, with each of them built and left again, and with nine more of them laid out past the
// border, and what the game's own code does in those frames is counted: how often each of its functions
// runs, by the JavaScript engine's own count, which is the same on every machine, unlike times. And of a
// land that was left next to nothing may stay in memory, however often it is visited.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Session } from 'node:inspector/promises';
import { getHeapSpaceStatistics, setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import * as THREE from 'three';
import './dom.js';
import { keptModels } from '../scripts/modelpack.mjs';
import { ROUTES, lineOf } from '../scripts/routes.mjs';
import { createFarLands } from '../src/world/farbuild.js';
import { farField } from '../src/world/farfields.js';
import { FAR_LANDS } from '../src/world/farlands.js';
import { buildLandmarks, landmarkCensus } from '../src/world/landmarks/index.js';
import { createLater } from '../src/world/later.js';
import * as LAYOUT from '../src/world/layout.js';
import { updateShown } from '../src/world/matrices.js';
import { letGoOfModels, takeModels } from '../src/world/models.js';
import { buildScenery } from '../src/world/scenery.js';
import { createShadowMaps } from '../src/world/shadows.js';
import { hideLostInHaze, lookThroughHaze, showAgain } from '../src/world/sight.js';
import { drivingHeight } from '../src/world/terrain.js';

const FRAME = 1 / 60;
const FRAMES = 200;
/** What a land that is laid out but never visited may add to a frame, in runs of the game's functions. */
const EACH = 13;
/** What a land that was built and left again may keep of the numbers it is made of, in MB: only shapes that others share, and none of its pack. */
const KEPT = 1;
/** What visiting all of them twice more may add to that, in MB, and to everything else in memory but compiled code, of which the engine makes more the more often it runs. */
const [AGAIN, NOTES] = [0.1, 1.5];

setFlagsFromString('--expose-gc');
const collect = runInNewContext('gc');
/** What is in memory once all that nothing holds on to is gone, in MB: the arrays of numbers, and everything else but compiled code. */
async function held() {
  for (let k = 0; k < 4; k++) {
    collect();
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  const spaces = getHeapSpaceStatistics().filter(({ space_name: name }) => !/code|trusted/.test(name));
  const rest = spaces.reduce((sum, space) => sum + space.space_used_size, 0);
  return { arrays: process.memoryUsage().arrayBuffers / 1e6, rest: rest / 1e6 };
}

const scene = new THREE.Scene();
const scenery = buildScenery(scene, createLater());
const landmarks = buildLandmarks(scene, [...scenery.obstacles], createLater(), landmarkCensus());

/**
 * Drives down the valley past everything there and gives how often the game's functions run in a frame, by
 * file. The machines and trains stand still: where they are in their rounds changes what a frame does, and they
 * know nothing of the lands.
 */
async function drive(lands) {
  const line = lineOf(ROUTES.valley(LAYOUT));
  const camera = new THREE.PerspectiveCamera(50, 1.55, 0.5, 1900);
  const sun = new THREE.DirectionalLight();
  const shadows = createShadowMaps(sun);
  const ahead = new THREE.Vector3();
  const hidden = [];
  const go = k => {
    const car = line[Math.floor(k * 14 * FRAME)];
    const [dx, dz] = [-Math.sin(car.heading), -Math.cos(car.heading)];
    const ground = drivingHeight(car.x, car.z);
    camera.position.set(car.x - dx * 9, ground + 4, car.z - dz * 9);
    camera.lookAt(car.x + dx * 8, ground + 1.2, car.z + dz * 8);
    camera.updateMatrixWorld();
    sun.target.position.set(car.x, ground, car.z);
    sun.position.set(car.x + 90, ground + 140, car.z + 60);
    const player = { x: car.x, z: car.z, speed: 14, heading: car.heading };
    lookThroughHaze(0.0016, camera);
    shadows.follow(camera.getWorldDirection(ahead), FRAME);
    scenery.update(FRAME, camera, shadows.maps);
    landmarks.show(camera);
    lands.step(car.x, car.z, 2);
    lands.near(car.x, car.z);
    lands.update(FRAME, camera, shadows.maps, { player });
    updateShown(scene);
    hideLostInHaze(scene.children, landmarks, hidden);
    showAgain(hidden);
  };
  const session = new Session();
  session.connect();
  // Some work goes by the clock, as much as there is time for: here there is always time.
  const { now } = performance;
  performance.now = () => 0;
  try {
    // Once to fill in what is round the way, so that each drive starts from the same place.
    for (let k = 0; k < FRAMES; k++) go(k);
    for (let k = 0; k < 60; k++) go(k);
    await session.post('Profiler.enable');
    await session.post('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
    for (let k = 60; k < FRAMES; k++) go(k);
    const { result } = await session.post('Profiler.takePreciseCoverage');
    const files = {};
    for (const { url, functions } of result) {
      const file = url.split('/src/')[1];
      if (!file) continue;
      const runs = functions.reduce((sum, { ranges }) => sum + ranges[0].count, 0);
      if (runs) files[file] = runs / (FRAMES - 60);
    }
    return files;
  } finally {
    performance.now = now;
    await session.post('Profiler.stopPreciseCoverage');
    session.disconnect();
  }
}

/** Packs that are always there (see world/landpacks.js), and which lands' were sent for. */
const sentFor = new Set();
const packs = {
  ready: () => true,
  want: land => sentFor.add(land.id),
  send: async land => Boolean(sentFor.add(land.id)),
  letGo() {},
};
/** The same before any has come. */
const unfetched = { ...packs, ready: () => false };

const total = files => Object.values(files).reduce((sum, runs) => sum + runs, 0);
/** Where the work of two drives differs, for whoever has to find out why. */
const dearer = (before, after) =>
  Object.keys({ ...before, ...after })
    .map(file => [file, (after[file] ?? 0) - (before[file] ?? 0)])
    .filter(([, more]) => Math.abs(more) > 0.5)
    .map(([file, more]) => `${file} ${more.toFixed(1)}`)
    .join(', ');

test('a land more costs a drive elsewhere nothing', async t => {
  const roots = [];
  const lands = createFarLands(scene, { built: root => roots.push(root), packs });
  const before = await drive(lands);
  assert.ok(total(before) > 1000, 'the drive is counted');
  await t.test('nothing of one that was left is kept, however often it is visited', async () => {
    const seen = [];
    // A land's ground and its own models come in its pack, and go with it.
    const { lands: models } = await keptModels();
    const letGo = land => {
      farField(land).letGo();
      takeModels(land.id, models[land.id]);
      letGoOfModels(land.id);
    };
    const own = createFarLands(new THREE.Scene(), {
      built: root => seen.push(new WeakRef(root)),
      packs: { ...packs, letGo },
    });
    const camera = new THREE.PerspectiveCamera(50, 1.55, 0.5, 1900);
    const shadows = createShadowMaps(new THREE.DirectionalLight());
    const look = ({ x, z }) => {
      own.near(x, z);
      camera.position.set(x, 60, z);
      camera.updateMatrixWorld();
      // A land that is left is taken off the graphics card a little every frame, and is all gone after the last of them.
      do own.update(FRAME, camera, shadows.maps);
      while (own.leaving());
    };
    /** Visits every land, and gives what each of them left in memory. */
    const round = async () => {
      const left = [];
      let before = await held();
      for (const land of FAR_LANDS) {
        look(land);
        look({ x: 0, z: 0 });
        const after = await held();
        left.push(after.arrays - before.arrays);
        before = after;
      }
      return { left, now: before };
    };
    for (const land of FAR_LANDS) farField(land).letGo();
    const first = await round();
    first.left.forEach((kept, k) => assert.ok(kept <= KEPT, `${FAR_LANDS[k].id} keeps ${kept.toFixed(2)} MB`));
    const again = [await round(), await round()];
    assert.equal(seen.length, 3 * FAR_LANDS.length);
    assert.deepEqual(
      seen.map(root => root.deref()?.uuid),
      seen.map(() => undefined),
      'something still holds on to a land that was left',
    );
    const [arrays, rest] = ['arrays', 'rest'].map(kind => again[1].now[kind] - first.now[kind]);
    t.diagnostic(
      `kept ${first.left.map(kept => kept.toFixed(2)).join(', ')} MB; two rounds more add ${arrays.toFixed(2)} and ${rest.toFixed(2)} MB`,
    );
    assert.ok(arrays <= AGAIN, `${arrays.toFixed(2)} MB more arrays after two rounds more`);
    assert.ok(rest <= NOTES, `${rest.toFixed(2)} MB more of the rest after two rounds more`);
  });

  const { children } = scene;
  const standing = children.length;

  await t.test('once it has been visited and left', async () => {
    for (const { x, z } of FAR_LANDS) lands.near(x, z);
    assert.equal(roots.length, FAR_LANDS.length);
    const after = await drive(lands);
    assert.deepEqual(
      Object.values(lands.getState()),
      FAR_LANDS.map(() => 'asleep'),
    );
    assert.equal(children.length, standing);
    assert.ok(Math.abs(total(after) - total(before)) < 1, `the work of a frame changed: ${dearer(before, after)}`);
  });

  await t.test('nor do nine more of them that nobody has been to', async () => {
    const own = FAR_LANDS.length;
    const more = Array.from({ length: 9 }, (_, k) => ({ ...FAR_LANDS[k % own], id: `more ${k}` }));
    try {
      FAR_LANDS.push(...more);
      const after = await drive(createFarLands(scene, { packs: unfetched }));
      assert.deepEqual([...sentFor], [], 'nothing of a land is fetched for a drive elsewhere');
      const each = (total(after) - total(before)) / more.length;
      assert.ok(each <= EACH, `${each.toFixed(1)} more a frame for each: ${dearer(before, after)}`);
    } finally {
      FAR_LANDS.length = own;
    }
  });
});
