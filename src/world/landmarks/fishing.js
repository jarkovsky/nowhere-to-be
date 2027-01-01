// The fishing hut: a lift-net fisher's hut on tall braced stilts on the bank of the river, a boarded room and a
// roofed veranda that looks out over the water, with steps down from the back of it. A landing stage runs out
// from the bank in front, a rowing boat is pulled up beside it and a bench looks at the river. Every shape here
// is modelled (see fishinghut.py, landingstage.py, rowingboat.py and parkbench.py in models/): this sets them
// down. All of it is solid, so the car goes round.
import * as THREE from 'three';
import { FISHING } from '../layout.js';
import { terrainHeight, waterLevel } from '../terrain.js';
import { PartsBuilder } from '../build.js';
import { framer } from './frame.js';
import { building } from './homes.js';

/**
 * Where the hut stands in the place's frame: back from the water, so that the stage begins clear of its stilts, and
 * a little into the bank, which falls away towards the track. It is the mirror image of its model: the broad end
 * of the veranda, and the steps, are towards the track.
 */
const HUT = { z: -0.75, sunk: 0.08 };
/** Its platform, and the steps behind it, as the car and the camera meet them. */
const PLATFORM = { halfX: 3.05, halfZ: 2.7, tall: 5.6 };
const STEPS = { x: -2.2, z: -4.3, halfX: 0.6, halfZ: 1.7 };

/**
 * A bay of the landing stage (see landingstage.py): its length, how far in from its near edge its piles stand, how
 * far the boards up to it reach back onto the bank, and how far in from the end of a stretch of rail its post is.
 */
const BAY = { length: 2.2, piles: 0.18, ramp: 1.1, post: 0.06 };
/** How high the stage's planks are over the water. */
const OVER_WATER = 0.55;
/** What the boat's planking is finished with: varnish, like the skiff its model was drawn from. */
const VARNISH = '#ad7742';
/**
 * How the boat lies: its keel is on the ground this far aft and forward of its middle (see rowingboat.py), a
 * little way into the soft of the bank, and it heels until the turn of its bilge is down as well.
 */
const KEEL = { aft: 1.9, fore: 1.3, heel: 0.2, sunk: 0.03 };

/** The hut on its stilts. */
function buildHut(parts, obstacles) {
  const { at, local, rotation } = framer(FISHING);
  building('fishinghut')?.add(parts, at(0, -HUT.sunk, HUT.z), undefined, true);
  const box = { rotation, radius: 0 };
  obstacles.push(
    { ...local(0, HUT.z), ...box, halfX: PLATFORM.halfX, halfZ: PLATFORM.halfZ, tall: PLATFORM.tall },
    { ...local(STEPS.x, HUT.z + STEPS.z), ...box, halfX: STEPS.halfX, halfZ: STEPS.halfZ },
  );
}

/** The landing stage: bays of planks on piles out over the water from the bank in front of the hut, with a rail along one side. */
function buildStage(parts, obstacles) {
  const { from, to, width, lx } = FISHING.jetty;
  const { local, at, rotation } = framer(FISHING);
  const stage = building('landingstage');
  const end = local(lx, to);
  const deck = waterLevel(end.x, end.z) + OVER_WATER - terrainHeight(FISHING.x, FISHING.z);
  const bays = Math.round((to - from) / BAY.length);
  /** Sets pieces down with the middle of a bay's near edge at `lz` along the stage. */
  const set = (names, lz, mirrored = false) => stage?.add(parts, at(lx, deck, lz), names, mirrored);
  /** A pile is the left one of a pair: its mirror image is the right one. */
  const piles = lz => [false, true].forEach(mirrored => set(['pile'], lz, mirrored));
  set(['ramp'], from);
  for (let k = 0; k < bays; k++) {
    const lz = from + k * BAY.length;
    set(['bay', 'rail'], lz);
    // A post is modelled where a stretch of rail ends: one stands as far in from where each begins.
    set(['post'], lz + 2 * BAY.post);
    piles(lz);
  }
  const head = from + bays * BAY.length;
  set(['end', 'bollard', 'line', 'post'], head);
  set(['bollard'], head, true);
  // The last pair stands as far in from the end as the others do from the near edge of their bays.
  piles(head - 2 * BAY.piles);
  const [near, far] = [from - BAY.ramp, head];
  obstacles.push({
    ...local(lx, (near + far) / 2),
    halfX: width / 2 + 0.1,
    halfZ: (far - near) / 2,
    rotation,
    radius: 0.1,
  });
}

/** A rowing boat drawn up on the bank, with the oars across the seats. */
function buildBoat(parts, obstacles) {
  const boat = FISHING.boat;
  // It lies on its keel along the bank, its bow down towards the water, heeled over onto one bilge.
  const ground = k => terrainHeight(boat.x + Math.sin(boat.rotation) * k, boat.z + Math.cos(boat.rotation) * k);
  const [stern, bow] = [ground(-KEEL.aft), ground(KEEL.fore)];
  const slope = (bow - stern) / (KEEL.aft + KEEL.fore);
  const turn = new THREE.Euler(Math.atan(slope), boat.rotation + Math.PI, KEEL.heel, 'YXZ');
  const base = new THREE.Matrix4().compose(
    new THREE.Vector3(boat.x, stern + slope * KEEL.aft - KEEL.sunk, boat.z),
    new THREE.Quaternion().setFromEuler(turn),
    new THREE.Vector3(1, 1, 1),
  );
  const skiff = building('rowingboat');
  for (const node of skiff?.file.parts ?? []) {
    const paint = node.name === 'painted' ? VARNISH : null;
    parts.add(skiff.shape(node.name), paint, base.clone().multiply(node.modelMatrix));
  }
  obstacles.push({ x: boat.x, z: boat.z, halfX: 0.85, halfZ: 2.25, rotation: boat.rotation, radius: 0 });
}

/** A bench by the water, facing the river. */
function buildBench(parts, obstacles) {
  const { at, local, rotation } = framer(FISHING.bench);
  building('parkbench')?.add(parts, at(0, 0, 0));
  obstacles.push({ ...local(0, -0.03), halfX: 1.0, halfZ: 0.27, rotation, radius: 0 });
}

export function buildFishing(scene, obstacles) {
  const parts = new PartsBuilder();
  buildHut(parts, obstacles);
  buildStage(parts, obstacles);
  buildBoat(parts, obstacles);
  buildBench(parts, obstacles);
  // All of it is modelled: where the models can't be had there is nothing to add.
  if (!parts.isEmpty) scene.add(parts.mesh());
}
