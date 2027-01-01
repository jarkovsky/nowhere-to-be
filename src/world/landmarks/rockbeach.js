// The beach on the rock town's lake, where the sand is: a short plank jetty out over the water with a
// bar across its landward end, a rowing boat tied up at it and another pulled up on the sand, three
// striped bathing huts at the back of the beach, a lifeguard's high chair, two deckchairs under a
// sunshade, a sandcastle with a bucket and a spade, and a kite on a long string from a post, high over
// the water, which drifts about slowly. Between the huts and the jetty a stretch of sand from the track
// to the water is left open to drive down. All of it but the kite's string is made in Blender (see
// landingstage.py, rowingboat.py, bathinghut.py, lifeguardchair.py, sunshade.py, deckchair.py,
// sandcastle.py and linekite.py in models/).
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { PartsBuilder } from '../build.js';
import { ROCKCAMP, ROCKTOWN } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { building } from './homes.js';
import { createRig } from './rig.js';
import { lying, moved, setDown, standing, stretched } from './setdown.js';

const { beach } = ROCKCAMP;
const RED = '#d2492f';
const BLUE = '#3d7fb0';
const YELLOW = '#d8b43a';

const level = ROCKTOWN.level;

/**
 * A bay of the landing stage as it is made (see landingstage.py): its length and half its width, how far in from its
 * near edge its piles stand and how far to the left, and how far under its planks its cross beams reach.
 */
const BAY = { length: 2.2, half: 1, beams: 0.18, pile: 0.8, under: 0.385 };
/** Its rail: how far to the left the boards' middle and the posts are, and how far back from a stretch's end a post is. */
const RAIL = { boards: 0.91, post: 0.97, back: 0.06 };
/** How high the jetty's planks are over the water, where it begins, and how high over the sand the bar's top board is. */
const JETTY = { over: 0.55, start: -1.6, bar: 1 };
/** How far up its keel a rowing boat floats, and how far from its middle its keel lies on the sand (see rowingboat.py). */
const BOAT = { afloat: 0.17, keel: 1.5, sunk: 0.08 };
/** Where the kite's line is tied: to its bridle, and to its post (see linekite.py). */
const TIED = { bridle: new THREE.Vector3(0, -0.3, -0.62), post: 1.4 };

const on = ({ x, z }) => terrainHeight(x, z);

/** The jetty: bays of the landing stage laid narrow, on piles, two posts to make fast to, and the bar across its landward end. */
function jetty(parts, obstacles) {
  const { rotation, width, length } = beach.jetty;
  const stage = building('landingstage');
  const deck = level + JETTY.over;
  const narrow = width / 2 / BAY.half;
  const bays = Math.round(length / BAY.length);
  const long = length / bays / BAY.length;
  /** Sets pieces down with the middle of a bay's near edge `d` metres out from the shore. */
  const lay = (names, d, within) =>
    setDown(parts, stage, standing({ ...beach.at(-10, d), y: deck, ry: rotation }).multiply(within), names);
  for (let k = 0; k < bays; k++) {
    const d = JETTY.start + k * BAY.length * long;
    lay(['bay'], d, stretched(narrow, 1, long));
    for (const side of [-1, 1]) {
      const pile = beach.at(-10 + side * BAY.pile * narrow, d + BAY.beams * long);
      if (on(pile) < deck - BAY.under) lay(['pile'], d, stretched(side * narrow, 1, long));
    }
  }
  const end = JETTY.start + length;
  lay(['end'], end, stretched(narrow, 1, 1));
  for (const side of [-1, 1]) lay(['bollard'], end, stretched(side * narrow, 1, 1));
  lay(['ramp'], JETTY.start, stretched(narrow, 1, 1));

  // The bar across the landward end, solid so that a car cannot be driven out on to the planks: a stretch of the
  // stage's rail turned a quarter round, with a post at each end of it.
  const { a, b, radius } = beach.jettyBar;
  const reach = Math.hypot(b.x - a.x, b.z - a.z);
  const middle = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
  const along = Math.atan2(b.x - a.x, b.z - a.z);
  const bar = standing({ ...middle, y: on(middle) + JETTY.bar - 1, ry: along });
  const rail = moved(RAIL.boards, 0, -reach / 2).multiply(stretched(1, 1, reach / BAY.length));
  setDown(parts, stage, bar.clone().multiply(rail), ['rail']);
  for (const z of [-reach / 2 + 2 * RAIL.back, reach / 2]) {
    setDown(parts, stage, bar.clone().multiply(moved(RAIL.boards, 0, z)), ['post']);
  }
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius });
}

/** Three bathing huts side by side, their doors to the water, each striped in a colour of its own. */
function huts(parts, obstacles) {
  const { a, b, radius } = beach.huts;
  [RED, BLUE, YELLOW].forEach((stripes, i) => {
    const at = { x: a.x + ((b.x - a.x) * i) / 2, z: a.z + ((b.z - a.z) * i) / 2 };
    building('bathinghut').add(parts, { ...at, y: on(at), ry: beach.across }, undefined, false, { stripes });
  });
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius });
}

/** The lifeguard's high chair, looking over the water. */
function chair(parts, obstacles) {
  const { x, z, radius, rotation } = beach.chair;
  building('lifeguardchair').add(parts, { x, y: terrainHeight(x, z), z, ry: rotation });
  obstacles.push({ x, z, radius });
}

/** Two deckchairs under a sunshade, a little turned towards each other. */
function shade(parts, obstacles) {
  const { x, z, radius, rotation } = beach.shade;
  const [sin, cos] = [Math.sin(rotation), Math.cos(rotation)];
  building('sunshade').add(parts, { x, y: terrainHeight(x, z), z, ry: rotation + 0.3 }, undefined, false, {
    panels: RED,
  });
  for (const [side, cloth] of [
    [-1, YELLOW],
    [1, BLUE],
  ]) {
    const at = { x: x + side * 0.72 * cos + 0.25 * sin, z: z - side * 0.72 * sin + 0.25 * cos };
    setDown(parts, building('deckchair'), lying(at.x, at.z, rotation - side * 0.16, { halfZ: 0.5 }), null, { cloth });
  }
  obstacles.push({ x, z, radius });
}

/** The sandcastle, its front to the water, and the boat pulled up on the sand, its keel well settled into it; and what is solid of the one afloat. */
function onTheSand(parts, obstacles) {
  const { x, z, radius } = beach.castle;
  setDown(parts, building('sandcastle'), lying(x, z, beach.across, { halfX: 0.8, halfZ: 0.8 }));
  obstacles.push({ x, z, radius });
  const { a, b, radius: wide, rotation } = beach.boats[1];
  const [bx, bz] = [(a.x + b.x) / 2, (a.z + b.z) / 2];
  const keel = lying(bx, bz, rotation + Math.PI / 2, { halfZ: BOAT.keel, lift: -BOAT.sunk });
  setDown(parts, building('rowingboat'), keel.multiply(new THREE.Matrix4().makeRotationZ(0.12)), null, {
    painted: RED,
  });
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: wide });
  // The one at the jetty lies where a car can still wade.
  const moored = beach.boats[0];
  const [dx, dz] = [Math.sin(moored.rotation) * 1.5, Math.cos(moored.rotation) * 1.5];
  obstacles.push({ ax: moored.x - dx, az: moored.z - dz, bx: moored.x + dx, bz: moored.z + dz, radius: 0.8 });
}

/** The post the kite is tied to. */
function kitePost(parts, obstacles) {
  const { x, z, radius } = beach.kitePost;
  const kite = building('linekite');
  const own = kite.hinge('post');
  const place = standing({ x, y: terrainHeight(x, z), z, ry: beach.across });
  setDown(parts, kite, place.multiply(moved(-own.x, -own.y, -own.z)), ['post']);
  obstacles.push({ x, z, radius });
}

export const buildRockBeach = (group, obstacles) => runToEnd(rockBeachSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* rockBeachSlices(group, obstacles) {
  const parts = new PartsBuilder();
  for (const build of [jetty, huts, chair, shade, onTheSand, kitePost]) {
    build(parts, obstacles);
    yield 'rockbeach';
  }
  group.add(parts.mesh());

  // --- The things that move: the boat at the jetty, the kite and its string. -------------------------
  const moored = beach.boats[0];
  const boat = new PartsBuilder();
  building('rowingboat').add(boat, {}, undefined, false, { painted: BLUE });
  const kite = new PartsBuilder();
  building('linekite').add(kite, {}, ['sail', 'frame'], false, { sail: RED });
  const string = new PartsBuilder().box(0.025, 0.025, 1, '#ece6d2', { z: 0.5 });
  const heart = beach.at(-10, 14);
  const bounds = { x: heart.x, y: level + 12, z: heart.z, radius: 48 };
  const rig = createRig([boat.geometry(), kite.geometry(), string.geometry()], { reach: bounds });
  group.add(rig.mesh);
  const post = new THREE.Vector3(beach.kitePost.x, on(beach.kitePost) + TIED.post, beach.kitePost.z);
  const { height, reach } = beach.kite;
  const matrix = new THREE.Matrix4();
  const eyeMatrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const flutter = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const bridle = new THREE.Vector3();
  const kiteAt = new THREE.Vector3();
  const whole = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0);
  const water = beach.across;
  const out = { x: Math.sin(water), z: Math.cos(water) };
  const side = { x: Math.cos(water), z: -Math.sin(water) };

  function sway(time) {
    // The boat rides the swell tied up beside the jetty.
    euler.set(
      Math.sin(time * 0.8) * 0.02,
      moored.rotation + Math.sin(time * 0.3) * 0.08,
      Math.sin(time * 1.0 + 1) * 0.04,
      'YXZ',
    );
    bridle.set(moored.x, level - BOAT.afloat + Math.sin(time * 1.2) * 0.03, moored.z);
    rig.set(0, matrix.compose(bridle, quaternion.setFromEuler(euler), whole));
    // The kite wanders slowly out over the water and about, and its string runs from the post to its bridle.
    const far = reach * (0.8 + 0.2 * Math.sin(time * 0.13)) + 4 * Math.sin(time * 0.07);
    const across = 9 * Math.sin(time * 0.1 + 1);
    kiteAt.set(
      post.x + out.x * far + side.x * across,
      post.y + height * (0.9 + 0.1 * Math.sin(time * 0.17 + 2)),
      post.z + out.z * far + side.z * across,
    );
    quaternion.setFromRotationMatrix(eyeMatrix.lookAt(kiteAt, post, up));
    // The kite faces back along its string, tilted up a little and rocking.
    flutter.setFromEuler(euler.set(-0.35 + Math.sin(time * 0.9) * 0.1, 0, Math.sin(time * 0.6) * 0.3, 'XYZ'));
    rig.set(1, matrix.compose(kiteAt, quaternion.multiply(flutter), whole));
    bridle.copy(TIED.bridle).applyMatrix4(matrix);
    quaternion.setFromRotationMatrix(eyeMatrix.lookAt(bridle, post, up));
    rig.set(2, matrix.compose(post, quaternion, kiteAt.set(1, 1, bridle.distanceTo(post))));
    rig.flush();
  }
  // The rig's reach is round the beach, kite and all: its mesh is measured with the kite out at its furthest.
  sway(0);
  rig.settle();
  let time = 0;
  return {
    update(dt) {
      time += dt;
      sway(time);
    },
  };
}
