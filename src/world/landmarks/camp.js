// The lakeside campsite and the cabin by the trailhead.
// All three stand on flattened pads (see PADS in layout.js), so nothing floats.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { CAMP, CABIN } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { campfireFlames } from '../flames.js';
import { addHearths } from '../hearths.js';
import { PartsBuilder, localFrame as frame, createSmoke } from '../build.js';
import { addFireRing, addLogSeat, addTent } from './campkit.js';
import { framer } from './frame.js';
import { building } from './homes.js';
import {
  Faces,
  WINDOWS,
  addBench,
  addChimney,
  addDoor,
  addFooting,
  addGableRoof,
  addLogStack,
  addWallLamp,
  addWindow,
  atticGeometry,
  wallsOf,
} from './house.js';
import { sweep } from './timber.js';

/** The pale boards of the cabin: its fascias, its frames and its sills. */
const BOARD = '#e2d1a9';

export function* addCampfire(scene, parts, x, z) {
  const y = terrainHeight(x, z);
  yield* addFireRing(parts, x, z, { radius: 1.25, size: 0.72, logs: 1.7 });
  yield 'camp';
  // Two log benches facing the fire.
  for (const [a, length] of [
    [Math.PI * 0.8, 2.8],
    [Math.PI * 1.35, 2.4],
  ])
    addLogSeat(parts, x + Math.cos(a) * 3.4, z + Math.sin(a) * 3.4, a + Math.PI / 2, length, 0.33);

  const flames = campfireFlames(x, y + 0.12, z);
  scene.add(flames.mesh);

  // What it lights up round it after dark.
  addHearths(scene, [{ at: [x, y + 1.3, z], bright: 1 }]);

  const sparks = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.05, 0.05, 0.05),
    new THREE.MeshBasicMaterial({ color: '#ffe08a' }),
    10,
  );
  // Everywhere the sparks rise to, so they aren't drawn while the fire is out of view.
  sparks.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y + 2.75, z), 2.5);
  scene.add(sparks);
  const dummy = new THREE.Object3D();

  return {
    update(time, night) {
      flames.update(time);
      sparks.visible = night > 0.3;
      if (!sparks.visible) return;
      for (let i = 0; i < sparks.count; i++) {
        const offset = i / sparks.count;
        const t = (time * 0.5 + offset) % 1;
        const a = offset * 40;
        dummy.position.set(x + Math.sin(a + t * 3) * 0.4 * t, y + 1 + t * 3.5, z + Math.cos(a + t * 2) * 0.4 * t);
        dummy.updateMatrix();
        sparks.setMatrixAt(i, dummy.matrix);
      }
      sparks.instanceMatrix.needsUpdate = true;
    },
  };
}

function* buildCamp(scene, obstacles) {
  const parts = new PartsBuilder();
  const local = frame(CAMP.x, CAMP.z, CAMP.heading);
  const tent = local(-7, -4);
  yield* addTent(parts, tent.x, tent.z, CAMP.heading + 0.9);
  yield 'camp';
  const fireSpot = local(-4.5, -9);
  const fire = yield* addCampfire(scene, parts, fireSpot.x, fireSpot.z);

  yield 'camp';
  // Firewood stack and a lantern on a post.
  const wood = local(-11, -1);
  const [wx, wy] = [Math.sin(CAMP.heading), Math.cos(CAMP.heading)];
  for (const [row, count] of [4, 3, 2].entries()) {
    for (let i = 0; i < count; i++) {
      const [out, up] = [(i - (count - 1) / 2) * 0.33, terrainHeight(wood.x, wood.z) + 0.15 + row * 0.28];
      const [lx, lz] = [wood.x + wy * out, wood.z - wx * out];
      const half = 0.66 + 0.07 * Math.sin(i * 5 + row * 3);
      parts.add(
        sweep(
          [
            [lx - wx * half, up, lz - wy * half],
            [lx + wx * half, up, lz + wy * half],
          ],
          {
            radius: [0.17, 0.155],
            sides: 8,
            color: ['#8d6a48', '#7d5e41', '#9b7852'][(i + row) % 3],
            end: '#d6b27a',
            worn: 0.2,
            seed: i + row * 4,
          },
        ),
      );
    }
  }
  // A lantern on a post with an arm, under a little cap.
  const post = local(-4, 1.5);
  const lanternSpot = local(-3.68, 1.5);
  const ly = terrainHeight(post.x, post.z);
  const along = t => [post.x + (lanternSpot.x - post.x) * t, post.z + (lanternSpot.z - post.z) * t];
  const upright = [-0.4, 1, 2.28].map(up => [post.x, ly + up, post.z]);
  parts.add(sweep(upright, { radius: [0.085, 0.075, 0.065], sides: 8, color: '#6d543b', end: '#c9a877', worn: 0.2 }));
  const [[bx, bz], [ex, ez], [mx, mz]] = [along(-0.35), along(1.2), along(0.55)];
  parts.add(
    sweep(
      [
        [bx, ly + 2.12, bz],
        [ex, ly + 2.16, ez],
      ],
      { radius: 0.045, sides: 6, color: '#6d543b', end: '#c9a877' },
    ),
  );
  parts.add(
    sweep(
      [
        [post.x, ly + 1.7, post.z],
        [mx, ly + 2.12, mz],
      ],
      { radius: 0.03, sides: 5, color: '#5e4a36' },
    ),
  );
  const above = up => ({ x: lanternSpot.x, y: ly + up, z: lanternSpot.z });
  parts.add(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 5), '#3a3d3b', above(2.08));
  parts.add(new THREE.ConeGeometry(0.23, 0.14, 10), '#3a3d3b', above(1.98));
  parts.add(new THREE.CylinderGeometry(0.18, 0.2, 0.07, 10), '#3a3d3b', above(1.56));
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + 0.4;
    parts.add(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 4), '#3a3d3b', {
      x: lanternSpot.x + Math.cos(a) * 0.17,
      y: ly + 1.75,
      z: lanternSpot.z + Math.sin(a) * 0.17,
    });
  }
  const lantern = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.13, 0.32, 10),
    new THREE.MeshBasicMaterial({ color: '#ffd68a' }),
  );
  lantern.position.set(lanternSpot.x, ly + 1.75, lanternSpot.z);
  scene.add(lantern);
  yield 'camp';

  scene.add(parts.mesh());
  obstacles.push(
    { x: tent.x, z: tent.z, halfX: 1.8, halfZ: 2.2, rotation: CAMP.heading + 0.9, radius: 0.1 },
    { x: fireSpot.x, z: fireSpot.z, radius: 1.6 },
    { x: wood.x, z: wood.z, radius: 0.9 },
    { x: post.x, z: post.z, radius: 0.2 },
  );
  return fire;
}

/** How high the cabin's ridge is. */
const RIDGE = 7.2;

function buildCabin(scene, obstacles) {
  const parts = new PartsBuilder();
  const { x, z } = CABIN;
  const y = terrainHeight(x, z);
  const frame = framer(CABIN, y);
  const { at, local } = frame;
  const cabin = building('cabin');
  if (cabin) {
    cabin.add(parts, at(0, 0, 0));
    // The footing goes down into the ground and takes its colour there.
    addFooting(parts, frame, { width: 9.1, depth: 8.9, height: 0.05 });
    // Under the front of the roof: a bench by the tall window and the firewood by the door.
    const on = wallsOf(frame, { width: 8, depth: 6.5 });
    addBench(parts, on.front(1.05, 0.49), { width: 1.5 });
    addLogStack(parts, on.front(-2.35, 0.49), { width: 1.1, rows: 3 });
  } else cabinInCode(parts, frame, y);
  scene.add(parts.mesh());
  obstacles.push(
    { ...local(0, 0), halfX: 4.8, halfZ: 4.8, rotation: CABIN.rotation, radius: 0 },
    // For the camera, the cabin is only as tall as its ridge along the middle of it.
    { ...local(0, 0), halfX: 0.8, halfZ: 4.4, rotation: CABIN.rotation, radius: 0, tall: RIDGE },
    { ...local(0, 5.8), halfX: 3.6, halfZ: 1.2, rotation: CABIN.rotation, radius: 0 },
  );

  // Wood smoke drifting from the chimney.
  return createSmoke(scene, at(1.7, 7.4, -1.6), { count: 7, rate: 0.12, rise: 9, size: 0.6 });
}

/** The cabin as it is built where its model can't be had. */
function cabinInCode(parts, frame, y) {
  const { at, local } = frame;

  // A classic A-frame: the roof comes right down to the stone footing.
  const eave = 4.4;
  const roofTop = h => 0.35 + (1 - Math.abs(h) / eave) * (RIDGE - 0.35);
  addFooting(parts, frame, { width: 9, depth: 8.4, height: 0.4 });
  addGableRoof(parts, at(0, 0, 0), {
    width: eave * 2,
    depth: 9.2,
    eave: 0.35,
    ridge: RIDGE,
    overhang: 0,
    roof: '#6e7b6e',
    trim: BOARD,
  });
  // Front and back walls sit just inside the roofline, and up to it: the gables and the loft
  // between them, under the roof from where it meets the footing.
  const foot = eave * (1 - 0.05 / (RIDGE - 0.35));
  parts.add(atticGeometry(foot * 2, 8, 0.4, RIDGE), '#b4855b', at(0, 0, 0));
  // Fascia boards along the roof edges.
  for (const end of [-4.62, 4.62]) {
    for (const side of [-1, 1]) {
      parts.beam(
        { ...local(side * eave, end), y: y + 0.35 },
        { ...local(0, end), y: y + RIDGE + 0.05 },
        0.22,
        BOARD,
        0.3,
      );
    }
  }
  // The door and the windows of the front, the loft's window over them, and one at the back.
  const on = wallsOf(frame, { width: foot * 2, depth: 8 });
  const style = { ...WINDOWS.farmhouse, frame: BOARD, sill: BOARD };
  addDoor(parts, on.front(-1.1, 0.5), {
    width: 1.2,
    height: 2.05,
    color: '#4c6659',
    frame: BOARD,
    step: null,
    pane: true,
  });
  addWindow(parts, on.front(1.25, 1.95), { width: 1.3, height: 1.1, style, lit: true });
  addWindow(parts, on.front(0, 4.3), { width: 0.95, height: 1, style });
  addWindow(parts, on.back(0, 2), { width: 1.3, height: 1.1, style });
  addWindow(parts, on.back(0, 4.3), { width: 0.95, height: 1, style, lit: false });
  addWallLamp(parts, on.front(-0.2, 2.45));
  // The porch, a step up to it, a bench under the window and the firewood by the door.
  const deck = new Faces();
  deck.box([-3.6, 0.1, 4.4], [3.6, 0.49, 6.8], '#bca57d', { shade: h => (h < 0.3 ? 0.62 : 1) });
  deck.box([-2.1, -0.2, 6.75], [-0.1, 0.22, 7.45], '#bca57d', { shade: h => (h < 0 ? 0.62 : 1) });
  parts.add(deck.geometry(), null, at(0, 0, 0));
  addBench(parts, on.front(2.2, 0.49), { width: 1.5 });
  addLogStack(parts, on.front(-2.75, 0.49), { width: 1.1, rows: 3 });
  addChimney(parts, at(1.7, roofTop(1.7), -1.6), { size: 0.8, from: 1.2, top: 2.5 });
}

/** Builds the two all at once (see campsiteSlices). */
export const buildCampsites = (scene, obstacles) => runToEnd(campsiteSlices(scene, obstacles));

/** Builds the campsite and the cabin, yielding between their parts so the game can build them a slice at a time (see core/slices.js). */
export function* campsiteSlices(scene, obstacles) {
  const fire = yield* buildCamp(scene, obstacles);
  yield 'camp';
  const cabin = buildCabin(scene, obstacles);
  return {
    update(time, night) {
      fire.update(time, night);
      cabin.update(time);
    },
  };
}
