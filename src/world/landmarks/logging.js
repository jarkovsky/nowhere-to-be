// The logging camp: a glade at the edge of the woods with stacks of felled logs, an old skidder parked beside
// the loggers' cabin, a saw shed with its bench and a stack of planks to dry, an axe in a chopping block, and
// stumps all round the edge of the glade. All of it is modelled (see sawyard.py, logcabin.py and logpile.py in
// models/): where the models can't be had there is nothing of it to see but the skidder.
import * as THREE from 'three';
import { createRandom } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { LOGGING, TRAILERS } from '../layout.js';
import { placeDrawn, terrainHeight } from '../terrain.js';
import { fileOf } from '../../vehicles/modelled.js';
import { PartsBuilder } from '../build.js';
import { framer } from './frame.js';
import { building } from './homes.js';
import { ABOUT, drawModel } from './onemodel.js';
import { lying, setDown, standing, stretched } from './setdown.js';

const IRON = '#46443f';
const SKIDDER = '#c0873a';
const SKIDDER_DARK = '#8a5c28';
const TYRE = '#2b2a28';

/** What a car climbs over of what has just been added to `parts` by `add` at (x, z), as it does a boulder: see placeDrawn. */
function climbed(parts, x, z, add) {
  const before = parts.parts.length;
  add();
  const added = parts.parts.slice(before);
  return added.length ? { climb: placeDrawn(x, z, ...added) } : {};
}

/** The stumps of the trees that stood here, each as thick and as high as it was cut. */
function stumps(parts, obstacles, yard) {
  const random = createRandom(4623);
  const { bay } = TRAILERS.find(entry => entry.id === 'logs');
  for (const { x, z, scale, rotation } of LOGGING.stumps) {
    const frame = standing({ x, y: terrainHeight(x, z), z, ry: rotation }).multiply(
      stretched(scale, 0.75 + random() * 0.4, scale),
    );
    const add = () => yard && setDown(parts, yard, frame, ['stump']);
    // Cut low, a stump is driven over as a boulder is; but the one beside the firewood trailer's bay
    // stays solid, so as to leave no gap between them for a car to be caught in.
    const solid = Math.hypot(x - bay.x, z - bay.z) < 5;
    if (solid) add();
    obstacles.push({ x, z, radius: 0.4 * scale, ...(solid ? {} : climbed(parts, x, z, add)) });
  }
}

/** The stacks of felled logs, on skids, with a stake at each corner. */
function logStacks(parts, obstacles, yard) {
  for (const stack of LOGGING.stacks) {
    const { local, rotation } = framer(stack);
    const { x, z } = local(0, 0);
    const deep = stack.logs * 0.27;
    yard && setDown(parts, yard, lying(x, z, rotation, { halfX: 2, halfZ: deep }), [stack.logs > 4 ? 'stack' : 'pile']);
    obstacles.push({ x, z, halfX: 2.6, halfZ: deep + 0.25, rotation, radius: 0 });
  }
}

/** Two logs lying where they were dropped, between the sawmill and the road. */
function looseLogs(parts, obstacles, yard) {
  const { local, rotation } = framer({ ...LOGGING.planks, rotation: LOGGING.rotation + 0.3 });
  const { x, z } = local(-4.6, 6.5);
  // Lying in the grass, they are driven over as boulders are, by whatever climbs that much.
  const over = climbed(parts, x, z, () => {
    for (const [lx, lz, turned] of [
      [-5, 6, 0.6],
      [-4.2, 7.1, 0.7 + Math.PI],
    ]) {
      const p = local(lx, lz);
      yard && setDown(parts, yard, lying(p.x, p.z, rotation + turned, { halfX: 1.7 }), ['log']);
    }
  });
  obstacles.push({ x, z, halfX: 1.9, halfZ: 1.0, rotation, radius: 0, ...over });
}

/** The loggers' cabin, its porch towards the glade, and firewood against its back wall. */
function cabin(parts, obstacles) {
  const { at, local, rotation } = framer(LOGGING.cabin);
  building('logcabin')?.add(parts, at(0, 0, 0));
  const wood = building('logpile');
  const stack = local(0.5, -2.3);
  if (wood) setDown(parts, wood, lying(stack.x, stack.z, rotation + Math.PI, { halfX: 0.85 }), ['pile']);
  obstacles.push(
    // The porch is under the same roof, and a car has no business on it.
    { ...local(0, 0.76), halfX: 2.3, halfZ: 2.68, rotation, radius: 0, tall: 4.3 },
    { ...stack, halfX: 0.95, halfZ: 0.4, rotation, radius: 0, tall: 1.2 },
  );
}

/** The saw shed, open to the glade, with the bench in it where a log lies half sawn. */
function sawmill(parts, obstacles, yard) {
  const { at, local, rotation } = framer(LOGGING.sawmill);
  yard?.add(parts, at(0, 0, 0), ['shed', 'bench']);
  obstacles.push({ ...local(0, 0), halfX: 3.8, halfZ: 2.3, rotation, radius: 0 });
}

/** A stack of sawn planks, with sticks between its layers to let the air through. */
function plankStack(parts, obstacles, yard) {
  const { at, local, rotation } = framer(LOGGING.planks);
  yard?.add(parts, at(0, 0, 0), ['planks']);
  obstacles.push({ ...local(0, 0), halfX: 1.9, halfZ: 0.7, rotation, radius: 0 });
}

/** The skidder built in code, for when the file of models could not be had: an old articulated machine on four big tyres, its dozer blade raised, its grapple crane folded over the back. */
export function skidder(parts, at) {
  // The frame, the engine under its hood at the front and the cab behind it.
  parts.box(1.5, 0.5, 3.4, SKIDDER_DARK, at(0, 0.95, 0));
  parts.box(1.4, 0.85, 1.3, SKIDDER, at(0, 1.5, 1.2));
  parts.box(1.0, 0.1, 0.9, '#6e6b66', at(0, 1.96, 1.5));
  parts.box(1.46, 1.35, 1.35, SKIDDER, at(0, 1.85, -0.3));
  parts.box(1.58, 0.1, 1.45, SKIDDER_DARK, at(0, 2.57, -0.3));
  for (const side of [-1, 1]) {
    parts.box(0.03, 0.75, 1.0, '#3d4a50', at(side * 0.775, 2.0, -0.3));
  }
  parts.box(1.36, 0.62, 0.03, '#3d4a50', at(0, 2.0, 0.39 + 0.01));
  parts.add(new THREE.CylinderGeometry(0.07, 0.07, 0.9, 8), IRON, at(0.5, 2.5, 1.0));
  // Four wheels, the big ones at the back.
  for (const [x, z, r] of [
    [-1.05, 1.3, 0.62],
    [1.05, 1.3, 0.62],
    [-1.05, -1.15, 0.7],
    [1.05, -1.15, 0.7],
  ]) {
    parts.add(new THREE.CylinderGeometry(r, r, 0.55, 12), TYRE, at(x, r, z, { rz: Math.PI / 2 }));
    parts.add(new THREE.CylinderGeometry(r * 0.45, r * 0.45, 0.58, 8), '#8d8a7d', at(x, r, z, { rz: Math.PI / 2 }));
  }
  // The blade across the front on two arms.
  parts.box(2.5, 0.7, 0.14, SKIDDER_DARK, at(0, 0.8, 2.45));
  for (const side of [-1, 1]) parts.box(0.12, 0.12, 1.1, IRON, at(side * 0.9, 0.9, 1.9));
  // The crane: a column behind the cab, a boom folded back over it and a grapple hanging from the end.
  parts.box(0.45, 0.9, 0.45, IRON, at(0, 1.6, -1.55));
  parts.beam(at(0, 2.1, -1.55), at(0, 2.9, -0.35), 0.2, SKIDDER);
  parts.beam(at(0, 2.9, -0.35), at(0, 3.1, 0.9), 0.17, SKIDDER);
  parts.box(0.05, 1.3, 0.05, IRON, at(0, 2.45, 0.9));
  for (const side of [-1, 1]) {
    parts.beam(at(side * 0.05, 1.8, 0.9), at(side * 0.42, 1.05, 0.9), 0.07, IRON);
  }
}

/** The skidder on its own at the origin, for the viewer. */
export function skidderModel() {
  const found = fileOf('skidder');
  if (found) return drawModel(found, { at: ABOUT });
  const parts = new PartsBuilder();
  skidder(parts, (x, y, z, extra) => ({ x, y, z, ...extra }));
  return parts.mesh();
}

/** The skidder where it is parked, leaning as the ground does under its wheels. */
function skidderLandmark(scene, parts, obstacles) {
  const frame = framer(LOGGING.skidder);
  const { local, ground, rotation } = frame;
  const found = fileOf('skidder');
  if (!found) {
    skidder(parts, frame.at);
    obstacles.push({ ...local(0, 0), halfX: 1.5, halfZ: 2.3, rotation, radius: 0 });
    return;
  }
  const { x: across, z: along } = found.node('wheel.fr').modelPosition;
  const wheels = [-1, 1].map(end => [-1, 1].map(side => ground(side * across, end * -along)));
  const [[backLeft, backRight], [frontLeft, frontRight]] = wheels;
  const machine = drawModel(found, { at: ABOUT });
  const { x, z } = local(0, 0);
  machine.position.set(x, (backLeft + backRight + frontLeft + frontRight) / 4 - 0.03, z);
  machine.rotation.set(
    Math.atan2(backLeft + backRight - frontLeft - frontRight, 4 * -along),
    rotation,
    Math.atan2(frontRight + backRight - frontLeft - backLeft, 4 * across),
    'YXZ',
  );
  scene.add(machine);
  // From the log shield at its back to the blade: more of it before the hinge than behind.
  obstacles.push({ ...local(0, 0.52), halfX: 1.18, halfZ: 3.1, rotation, radius: 0 });
}

/** The chopping block with an axe stuck in it, and chips of wood round its foot. */
function choppingBlock(parts, obstacles, yard) {
  const { x, z, rotation } = LOGGING.block;
  yard && setDown(parts, yard, lying(x, z, rotation, { halfX: 0.8, halfZ: 0.8 }), ['block']);
  obstacles.push({ x, z, radius: 0.55 });
}

export const buildLogging = (scene, obstacles) => runToEnd(loggingSlices(scene, obstacles));

/** Builds the camp, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* loggingSlices(scene, obstacles) {
  const parts = new PartsBuilder();
  const yard = building('sawyard');
  stumps(parts, obstacles, yard);
  yield 'stumps';
  logStacks(parts, obstacles, yard);
  looseLogs(parts, obstacles, yard);
  yield 'logs';
  cabin(parts, obstacles);
  yield 'cabin';
  sawmill(parts, obstacles, yard);
  plankStack(parts, obstacles, yard);
  yield 'sawmill';
  skidderLandmark(scene, parts, obstacles);
  choppingBlock(parts, obstacles, yard);
  yield 'skidder';
  if (!parts.isEmpty) scene.add(yield* parts.meshSlices());
}
