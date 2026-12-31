// A jetty and a boathouse on the south shore of the lake. The jetty is broad enough to drive out on, with a
// rail down both sides and across the end; the boathouse stands in the shallows beside it, a plank walk to its
// door and a boat afloat inside. One rowing boat is tied up near the end of the jetty; another is out fishing.
// Every shape here is modelled (see landingstage.py, lakeboathouse.py, rowingboat.py and fishingrod.py in
// models/): this sets them down.
import * as THREE from 'three';
import { JETTY, LAKE } from '../layout.js';
import { JETTY_DECK } from '../terrain.js';
import { PartsBuilder } from '../build.js';
import { framer } from './frame.js';
import { building } from './homes.js';
import { pose } from './rig.js';
import { JOINTS, LIMBS, personGeometries } from './rockcamp.js';

/**
 * A bay of the landing stage (see landingstage.py): its length and half its width, how far in from its near
 * edge its cross beams lie and how far under the planks they reach, and where its pile stands, to the left of
 * the middle.
 */
const BAY = { length: 2.2, half: 1, beams: 0.18, under: 0.385, pile: 0.8 };
/**
 * Its rail: how far to the left of the middle the posts stand, how far in from the end of a stretch of rail its
 * post is, how wide a post is, where the inner face of the boards is, and how far these stop short of each end.
 */
const RAIL = { post: 0.97, back: 0.06, wide: 0.09, inner: 0.895, thick: 0.03, short: 0.004 };
/** How far up the beach the planks begin: the sand lies over the first of them. */
const ASHORE = 1;
/** How much stouter the piles of a jetty that bears a car are than those of a plank walk. */
const STOUT = 1.5;

/**
 * The boathouse (see lakeboathouse.py), in the jetty's frame: the foot of its gable towards the shore, where it
 * stands in the water. It is 6.2 m wide and 8.4 m long, and its door's sill is `sill` over the water.
 */
const HOUSE = { lx: 11.5, lz: 10, halfX: 3.1, length: 8.4, sill: 0.35, tall: 3.8 };
/** The plank walk to its door: where it leaves the bank, how wide it is, and how far short of the gable's middle it stops. */
const WALK = { from: 5.8, width: 1.3, short: 0.05 };

/** How far up its keel a boat floats (see rowingboat.py), and what each one's planking is painted. */
const AFLOAT = 0.17;
/** Where the boat at the jetty lies: how far off its edge and back from its end, and the posts it is made fast to. */
const MOORING = { off: 1.15, back: 3.8, posts: [2.2, 5.4] };
const PAINT = { moored: '#b4533a', fishing: '#4f7a5e', housed: '#5f7f95' };
/** Where the fisher sits, on the seat in the stern and facing the bow, and how the rod is held out over the side. */
const FISHER = { z: -1.85, hips: 0.6, looks: { jacket: '#5f8a7c', trousers: '#4a4f58', hat: '#dfbb57' } };
const SEATED = {
  legL: { rx: -1.2, rz: -0.08 },
  legR: { rx: -1.15, rz: 0.08 },
  armL: { rx: -0.55 },
  armR: { rx: -1.05 },
};
const ROD = { x: 0.34, y: 0.94, z: -1.36, ry: 0.95 };

/** How high a person's hips are when they stand (see JOINTS). */
const HIP = 0.84;

const HALF_TURN = new THREE.Matrix4().makeRotationY(Math.PI);
const move = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const stretch = (x, y, z) => new THREE.Matrix4().makeScale(x, y, z);

/**
 * Sets the nodes called `names` of `model` down with the model's frame at `place` ({ x, y, z, ry }), each first
 * moved and stretched within that frame by `within`.
 */
function set(parts, model, names, place, within) {
  if (!model) return;
  const placed = pose(place).multiply(within);
  for (const name of names) {
    parts.add(model.shape(name), null, placed.clone().multiply(HALF_TURN).multiply(model.file.node(name).modelMatrix));
  }
}

/** The jetty: bays of the landing stage laid broad, on stout piles, with its rail. Out along it is +Z of `frame`. */
function buildDeck(parts, obstacles, frame) {
  const stage = building('landingstage');
  const { at, local, ground } = frame;
  const half = JETTY.width / 2;
  const broad = half / BAY.half;
  const bays = Math.round((JETTY.length + ASHORE) / BAY.length);
  const long = (JETTY.length + ASHORE) / bays / BAY.length;
  const length = BAY.length * long;
  /** How far the rail stands in from the middle of a walk's rail to the jetty's. */
  const out = half - BAY.half;
  const lay = (names, lz, within) => set(parts, stage, names, at(0, 0, lz), within);

  for (let k = 0; k < bays; k++) {
    const lz = -ASHORE + k * length;
    lay(['bay'], lz, stretch(broad, 1, long));
    // Three piles under each pair of cross beams, wherever the ground has fallen away from under them.
    const beams = lz + BAY.beams * long;
    for (const lx of [-BAY.pile * broad, 0, BAY.pile * broad]) {
      if (ground(lx, beams) > JETTY_DECK - BAY.under) continue;
      const stout = move(lx, 0, BAY.beams * long).multiply(stretch(STOUT, 1, STOUT));
      lay(['pile'], lz, stout.multiply(move(BAY.pile, 0, -BAY.beams)));
    }
    // A rail down both sides, from the second bay on: the shore end stays open. A post is modelled where a
    // stretch of rail ends, and one stands as far in from where each begins.
    if (k === 0) continue;
    for (const side of [1, -1]) {
      lay(['rail'], lz, stretch(side, 1, long).multiply(move(-out, 0, 0)));
      lay(['post'], lz + 2 * RAIL.back, stretch(side, 1, 1).multiply(move(-out, 0, 0)));
    }
  }
  lay(['end'], JETTY.length, stretch(broad, 1, 1));
  // The rail across the end: a post in each corner and one in the middle, and one stretch of boards turned a
  // quarter round and drawn out between the boards of the two sides, against the posts' faces towards the shore.
  const corner = out + RAIL.post;
  for (const side of [1, -1]) lay(['post'], JETTY.length, stretch(side, 1, 1).multiply(move(-out, 0, 0)));
  lay(['post'], JETTY.length, move(RAIL.post, 0, 0));
  const inside = out + RAIL.inner - 0.002;
  const reach = (2 * inside) / (BAY.length - 2 * RAIL.short);
  // Turned, the boards' inner face is the one towards the shore: they go a hair into the posts.
  const shoreward = JETTY.length - RAIL.back - RAIL.wide / 2 - RAIL.thick - RAIL.inner + 0.004;
  const across = move(-inside - RAIL.short * reach, 0, shoreward)
    .multiply(stretch(reach, 1, 1))
    .multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
  lay(['rail'], 0, across);
  // Two posts to make fast to, outside the rail where the boat lies.
  for (const back of MOORING.posts) lay(['bollard'], JETTY.length - back, move(-out - 0.04, 0, 0));

  const rail = length - ASHORE;
  for (const side of [-corner, corner]) {
    const [a, b] = [local(side, rail), local(side, JETTY.length)];
    obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.2 });
  }
  const [left, right] = [local(-corner, JETTY.length), local(corner, JETTY.length)];
  obstacles.push({ ax: left.x, az: left.z, bx: right.x, bz: right.z, radius: 0.2 });
}

/** The boathouse in the shallows beside the jetty, the plank walk from the bank to its door, and the boat inside. */
function buildBoathouse(parts, obstacles, frame) {
  const { local, rotation } = frame;
  // Its door is towards the shore, which is behind one who looks out along the jetty.
  const facing = rotation + Math.PI;
  building('lakeboathouse')?.add(parts, { ...local(HOUSE.lx, HOUSE.lz), y: LAKE.level, ry: facing });
  const middle = local(HOUSE.lx, HOUSE.lz + HOUSE.length / 2);
  obstacles.push({ ...middle, halfX: HOUSE.halfX, halfZ: HOUSE.length / 2, rotation, radius: 0, tall: HOUSE.tall });

  // The walk: bays of the landing stage laid narrow, low over the water, on a pair of piles where it is deep enough.
  const stage = building('landingstage');
  const narrow = WALK.width / 2 / BAY.half;
  // It stops at the face of the boards under the door.
  const reach = HOUSE.lz - WALK.short - WALK.from;
  const bays = Math.round(reach / BAY.length);
  const long = reach / bays / BAY.length;
  const top = LAKE.level + HOUSE.sill;
  for (let k = 0; k < bays; k++) {
    const place = { ...local(HOUSE.lx, WALK.from + k * BAY.length * long), y: top, ry: rotation };
    set(parts, stage, ['bay'], place, stretch(narrow, 1, long));
    if (frame.ground(HOUSE.lx, WALK.from + (k * BAY.length + BAY.beams) * long) > top - BAY.under) continue;
    for (const side of [1, -1]) {
      // A pile is modelled where the left one of a walk stands: moved to under this walk's bearers.
      set(parts, stage, ['pile'], place, move(BAY.pile * (1 - side * narrow), 0, BAY.beams * (long - 1)));
    }
  }
  const walk = local(HOUSE.lx, (WALK.from + HOUSE.lz) / 2);
  obstacles.push({ ...walk, halfX: WALK.width / 2, halfZ: (HOUSE.lz - WALK.from) / 2, rotation, radius: 0.1 });

  // A boat afloat inside, its bow to the lake.
  const berth = local(HOUSE.lx - 0.9, HOUSE.lz + HOUSE.length / 2 + 0.3);
  building('rowingboat')?.add(parts, { ...berth, y: LAKE.level - AFLOAT, ry: rotation }, undefined, false, {
    painted: PAINT.housed,
  });
}

/** A rowing boat afloat, as a thing of its own that the water moves: its bow is along its +Z. */
function boatAfloat(paint, withFisher) {
  const boat = new THREE.Group();
  const parts = new PartsBuilder();
  building('rowingboat')?.add(parts, {}, undefined, false, { painted: paint });
  if (withFisher) building('fishingrod')?.add(parts, ROD);
  if (!parts.isEmpty) boat.add(parts.mesh());
  if (withFisher) boat.add(fisher());
  return boat;
}

/** Whoever is out fishing, sitting in the stern with the rod out over the side. */
function fisher() {
  const person = personGeometries(FISHER.looks);
  const parts = new PartsBuilder();
  const place = pose({ y: FISHER.hips - HIP, z: FISHER.z });
  for (const limb of LIMBS) {
    const [x, y, z] = JOINTS[limb];
    const part = person[limb].index ? person[limb].toNonIndexed() : person[limb].clone();
    for (const name of Object.keys(part.attributes)) {
      if (!['position', 'normal', 'color'].includes(name)) part.deleteAttribute(name);
    }
    parts.parts.push(part.applyMatrix4(place.clone().multiply(pose({ x, y, z, ...SEATED[limb] }))));
  }
  return parts.mesh();
}

export function buildJetty(scene, obstacles) {
  const parts = new PartsBuilder();
  const frame = framer({ x: JETTY.x, z: JETTY.z, rotation: JETTY.heading + Math.PI }, JETTY_DECK);
  buildDeck(parts, obstacles, frame);
  buildBoathouse(parts, obstacles, frame);
  scene.add(parts.mesh());

  // A boat tied up near the end of the jetty, and one out on the lake.
  const moored = boatAfloat(PAINT.moored, false);
  const mooring = frame.local(-JETTY.width / 2 - MOORING.off, JETTY.length - MOORING.back);
  moored.position.set(mooring.x, LAKE.level - AFLOAT, mooring.z);
  moored.rotation.y = frame.rotation;
  const fishing = boatAfloat(PAINT.fishing, true);
  scene.add(moored, fishing);

  return {
    update(time) {
      moored.position.y = LAKE.level - AFLOAT + Math.sin(time * 1.4) * 0.04;
      moored.rotation.z = Math.sin(time * 1.1) * 0.03;
      // A slow drift in a wide loop on the lake.
      const a = time * 0.025;
      fishing.position.set(
        LAKE.x + Math.cos(a) * 26,
        LAKE.level - AFLOAT + Math.sin(time * 1.3) * 0.05,
        LAKE.z + Math.sin(a) * 15,
      );
      fishing.rotation.y = Math.atan2(-Math.sin(a) * 26, Math.cos(a) * 15);
      fishing.rotation.z = Math.sin(time * 0.9) * 0.04;
    },
  };
}
