// A land more must cost nothing where it isn't. The same stretch of the valley is driven with the far
// lands never built, with each of them built and left again, and with nine more of them laid out past the
// border, and what the game's own code does in those frames is counted: how often each of its functions
// runs, by the JavaScript engine's own count, which is the same on every machine, unlike times.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Session } from 'node:inspector/promises';
import * as THREE from 'three';
import './dom.js';
import { ROUTES, lineOf } from '../scripts/routes.mjs';
import { createFarLands } from '../src/world/farbuild.js';
import { FAR_LANDS } from '../src/world/farlands.js';
import { buildLandmarks, landmarkCensus } from '../src/world/landmarks/index.js';
import { createLater } from '../src/world/later.js';
import * as LAYOUT from '../src/world/layout.js';
import { updateShown } from '../src/world/matrices.js';
import { buildScenery } from '../src/world/scenery.js';
import { hideLostInHaze, lookThroughHaze, showAgain } from '../src/world/sight.js';
import { drivingHeight } from '../src/world/terrain.js';

const FRAME = 1 / 60;
const FRAMES = 200;
/** What a land that is laid out but never visited may add to a frame, in runs of the game's functions. */
const EACH = 13;
/** What a land that was built and left again may keep of its shapes and of where its things stand, in MB. */
const KEPT = 32;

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
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 420 });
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
    scenery.update(FRAME, camera, sun);
    landmarks.show(camera);
    lands.step(car.x, car.z, 2);
    lands.near(car.x, car.z);
    lands.update(FRAME, camera, sun, { player });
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

  await t.test('and it keeps no more than it may', () => {
    for (const [k, root] of roots.entries()) {
      const arrays = new Set();
      root.traverse(({ geometry, instanceMatrix, instanceColor }) => {
        if (!geometry) return;
        for (const attribute of [...Object.values(geometry.attributes), geometry.index, instanceMatrix, instanceColor])
          if (attribute) arrays.add((attribute.data ?? attribute).array);
      });
      const kept = [...arrays].reduce((sum, array) => sum + (array?.byteLength ?? 0), 0) / 1e6;
      assert.ok(kept <= KEPT, `${FAR_LANDS[k].id} keeps ${kept.toFixed(1)} MB`);
    }
  });
});
