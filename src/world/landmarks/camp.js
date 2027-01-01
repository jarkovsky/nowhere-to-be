// The lakeside campsite and the cabin by the trailhead.
// All three stand on flattened pads (see PADS in layout.js), so nothing floats. The tent, the fire's ring, the
// seats, the firewood, the lantern and the table are modelled, as the cabin is (see models/): this sets them down.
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
import { lying, setDown, standing, stretched } from './setdown.js';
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

/** The pale boards of the cabin: its fascias, its frames and its sills. */
const BOARD = '#e2d1a9';

/** A camp's fire: how far the stones of its ring are from its middle, and the log seats from it. */
const HEARTH = { ring: 1, seats: 3.4 };

export function* addCampfire(scene, parts, x, z) {
  const y = terrainHeight(x, z);
  yield* addFireRing(parts, x, z, { radius: HEARTH.ring });
  yield 'camp';
  // Two log benches facing the fire.
  for (const [a, length] of [
    [Math.PI * 0.8, 2.8],
    [Math.PI * 1.35, 2.4],
  ])
    addLogSeat(parts, x + Math.cos(a) * HEARTH.seats, z + Math.sin(a) * HEARTH.seats, a + Math.PI / 2, length, 0.33);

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

/** Where the tent stands, in the camp's frame, and how far round from the camp's heading its door looks. */
const TENT = { at: [-7.5, -2.9], turned: 0.9, halfX: 1.8, halfZ: 2.2 };
/** The fire, and how far the ground round it is kept clear. */
const FIRE = { at: [-4.5, -9], clear: 1.6 };
/**
 * The firewood behind the tent (see logpile.py), the ends of its logs towards the fire, and half its length and
 * depth. It stands well over a car's width clear of the caravan's bay beside the camp, so that nobody drives
 * in between the two.
 */
const WOOD = { at: [-13.4, -2.8], turned: 2.2, halfX: 0.95, halfZ: 0.33 };
/** The lantern's post by the way in (see lamppost.py), its arm out to the right, and how thick it is to a car. */
const LANTERN = { at: [-4, 1.5], thick: 0.2 };
/** A table to eat at between the tent and the lake (see picnictable.py), and half its length and width over the benches. */
const TABLE = { at: [-1.5, -4.6], turned: 0.35, halfX: 1.0, halfZ: 0.76 };

function* buildCamp(scene, obstacles) {
  const parts = new PartsBuilder();
  const local = frame(CAMP.x, CAMP.z, CAMP.heading);
  const tent = local(...TENT.at);
  yield* addTent(parts, tent.x, tent.z, CAMP.heading + TENT.turned);
  yield 'camp';
  const fireSpot = local(...FIRE.at);
  const fire = yield* addCampfire(scene, parts, fireSpot.x, fireSpot.z);

  yield 'camp';
  const wood = local(...WOOD.at);
  const pile = building('logpile');
  if (pile) setDown(parts, pile, lying(wood.x, wood.z, CAMP.heading + WOOD.turned, WOOD));
  // The lantern's glass is lit by the game after dark, as every lamp is.
  const post = local(...LANTERN.at);
  building('lamppost')?.add(parts, { ...post, y: terrainHeight(post.x, post.z), ry: CAMP.heading });
  const table = local(...TABLE.at);
  const tableTurn = CAMP.heading + TABLE.turned;
  building('picnictable')?.add(parts, { ...table, y: terrainHeight(table.x, table.z), ry: tableTurn }, ['table']);
  yield 'camp';

  // All of it is modelled: where the models can't be had, nothing of the camp stands but its fire.
  if (!parts.isEmpty) scene.add(parts.mesh());
  const box = ({ x, z }, { halfX, halfZ }, rotation) => ({ x, z, halfX, halfZ, rotation, radius: 0.1 });
  obstacles.push(
    box(tent, TENT, CAMP.heading + TENT.turned),
    { x: fireSpot.x, z: fireSpot.z, radius: FIRE.clear },
    box(wood, WOOD, CAMP.heading + WOOD.turned),
    { x: post.x, z: post.z, radius: LANTERN.thick },
    box(table, TABLE, tableTurn),
  );
  return fire;
}

/** How high the cabin's ridge is. */
const RIDGE = 7.2;
/**
 * The cabin's deck (see cabin.py): how high it is and how far forward the wall behind it stands; where along the
 * wall the bench and the firewood are and how far out from it their middles; and how much shorter than a stack's
 * out of doors the stove's logs are cut.
 */
const PORCH = { deck: 0.49, wall: 3.25, bench: 1.15, seat: 0.3, wood: -2.35, stack: 0.19, short: 0.65 };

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
    // On the deck, under the front of the roof: a bench by the tall window, and by the door the firewood, cut
    // short for the stove.
    building('parkbench')?.add(parts, at(PORCH.bench, PORCH.deck, PORCH.wall + PORCH.seat));
    const wood = building('logpile');
    const stove = standing(at(PORCH.wood, PORCH.deck, PORCH.wall + PORCH.stack)).multiply(stretched(PORCH.short));
    if (wood) setDown(parts, wood, stove, ['pile']);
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
