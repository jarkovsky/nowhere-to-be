// The beach on the rock town's lake, where the sand is: a short plank jetty out over the water with a
// bar across its landward end, a rowing boat tied up at it and another pulled up on the sand, three
// striped bathing huts at the back of the beach, a lifeguard's high chair, two deckchairs under a
// sunshade, a sandcastle with four towers and a bucket and spade, and a kite on a long string from a
// post, high over the water, which drifts about slowly. Between the huts and the jetty a stretch of
// sand from the track to the water is left open to drive down.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { PartsBuilder, gableRoof } from '../build.js';
import { ROCKCAMP, ROCKTOWN } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { DRAUGHT, rowingBoat } from '../trailers.js';
import { createRig } from './rig.js';

const { beach } = ROCKCAMP;
const BEVEL = 0.03;
const PLANK = '#b98355';
const OLD_WOOD = '#6f4a33';
const CREAM = '#f1e8cf';
const RED = '#d2492f';
const BLUE = '#3d7fb0';
const SAND_COLOR = '#dcc690';

const level = ROCKTOWN.level;

/** The jetty: planks on posts down to the bed, mooring posts at its end, and the bar across its landward end. */
function jetty(parts, obstacles) {
  const { rotation, width, length } = beach.jetty;
  const start = -1.6;
  const deck = level + 0.55;
  const centre = beach.at(-10, start + length / 2);
  parts.box(width, 0.1, length, PLANK, { x: centre.x, y: deck, z: centre.z, ry: rotation });
  // Planks across it, a little apart.
  for (let d = start + 0.4; d < start + length - 0.2; d += 0.55) {
    const p = beach.at(-10, d);
    parts.box(width + 0.16, 0.05, 0.4, '#a8744a', { x: p.x, y: deck + 0.07, z: p.z, ry: rotation });
  }
  // Posts down to the bed, in pairs, and a beam under the deck.
  for (let d = start + 0.6; d < start + length; d += 3.2) {
    for (const side of [-1, 1]) {
      const p = beach.at(-10 + side * (width / 2 - 0.1), d);
      const bed = terrainHeight(p.x, p.z) - 0.2;
      parts.box(0.18, deck + 0.35 - bed, 0.18, OLD_WOOD, { x: p.x, y: (bed + deck + 0.35) / 2, z: p.z });
    }
  }
  // The bar across the landward end: two posts and a rail, solid so that a car cannot be driven out on to the planks.
  const { a, b } = beach.jettyBar;
  for (const end of [a, b]) {
    const y = terrainHeight(end.x, end.z);
    parts.box(0.22, 1.25, 0.22, OLD_WOOD, { x: end.x, y: y + 0.62, z: end.z });
  }
  const [ya, yb] = [terrainHeight(a.x, a.z), terrainHeight(b.x, b.z)];
  parts.beam({ x: a.x, y: ya + 1.0, z: a.z }, { x: b.x, y: yb + 1.0, z: b.z }, 0.1, PLANK);
  parts.beam({ x: a.x, y: ya + 0.55, z: a.z }, { x: b.x, y: yb + 0.55, z: b.z }, 0.1, PLANK);
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: beach.jettyBar.radius });
  // Mooring posts at the far end.
  for (const side of [-1, 1]) {
    const p = beach.at(-10 + side * 0.85, start + length - 0.3);
    parts.box(0.2, 0.5, 0.2, OLD_WOOD, { x: p.x, y: deck + 0.3, z: p.z });
  }
}

/** A striped bathing hut: a cream box with stripes of one colour across it, a gabled roof and a door on its front (+Z). */
function hut(parts, x, z, y, yaw, stripe) {
  const put = (w, h, d, color, lx, ly, lz) => {
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    parts.box(w, h, d, color, { x: x + lx * cos + lz * sin, y: y + ly, z: z - lx * sin + lz * cos, ry: yaw });
  };
  put(1.8, 2.0, 1.8, CREAM, 0, 1.0, 0);
  for (let k = -3; k <= 3; k += 2) {
    put(0.26, 2.02, 1.84, stripe, k * 0.24, 1.0, 0);
  }
  put(0.7, 1.55, 0.06, OLD_WOOD, 0, 0.8, 0.91);
  put(0.08, 0.1, 0.08, '#c9ccc8', 0.22, 0.8, 0.96);
  const roof = gableRoof(2.0, 2.1, 2.0, 2.85, 0.15);
  parts.add(roof, stripe, { x, y, z, ry: yaw });
}

function huts(parts, obstacles) {
  const { a, b, radius } = beach.huts;
  [0, 0.5, 1].forEach((t, i) => {
    const x = a.x + (b.x - a.x) * t;
    const z = a.z + (b.z - a.z) * t;
    hut(parts, x, z, terrainHeight(x, z), beach.across, [RED, BLUE, '#d8b43a'][i]);
  });
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius });
}

/** The lifeguard's high chair: four legs braced, a platform with a seat and a back, a rail, and a little roof. */
function chair(parts, obstacles) {
  const { x, z, radius, rotation } = beach.chair;
  const y = terrainHeight(x, z);
  const put = (w, h, d, color, lx, ly, lz, turn = {}) => {
    const [sin, cos] = [Math.sin(rotation), Math.cos(rotation)];
    parts.box(w, h, d, color, {
      x: x + lx * cos + lz * sin,
      y: y + ly,
      z: z - lx * sin + lz * cos,
      ry: rotation,
      ...turn,
    });
  };
  for (const sx of [-0.45, 0.45]) {
    for (const sz of [-0.4, 0.4]) put(0.1, 2.0, 0.1, CREAM, sx, 1.0, sz);
  }
  put(1.0, 0.07, 0.9, CREAM, 0, 1.95, 0);
  put(0.9, 0.06, 0.4, RED, 0, 2.12, 0.0);
  put(0.9, 0.5, 0.06, RED, 0, 2.4, -0.3);
  for (const sx of [-0.5, 0.5]) put(0.05, 0.5, 0.05, CREAM, sx, 2.25, 0.4);
  put(1.0, 0.05, 0.05, CREAM, 0, 2.5, 0.4);
  put(1.5, 0.06, 1.3, RED, 0, 3.1, 0);
  for (const sx of [-0.65, 0.65]) put(0.06, 0.6, 0.06, CREAM, sx, 2.8, -0.45);
  // The ladder up the front, rungs between two rails.
  for (const sx of [-0.25, 0.25]) put(0.05, 2.0, 0.05, OLD_WOOD, sx, 1.0, 0.75, { rx: -0.35 });
  for (let k = 1; k <= 5; k++) put(0.5, 0.04, 0.05, OLD_WOOD, 0, k * 0.36, 0.7 + (2 - k * 0.36) * 0.1);
  obstacles.push({ x, z, radius });
}

/** Two deckchairs under a sunshade: a pole with a striped round roof, and two striped seats tipped back. */
function shade(parts, obstacles) {
  const { x, z, radius, rotation } = beach.shade;
  const y = terrainHeight(x, z);
  parts.box(0.07, 2.3, 0.07, '#d8d4c8', { x, y: y + 1.15, z });
  parts.add(
    new THREE.ConeGeometry(1.5, 0.5, 8),
    (px, py, pz) => (Math.floor(((Math.atan2(pz - z, px - x) + Math.PI) / (Math.PI * 2)) * 8) % 2 ? '#f4efe0' : RED),
    {
      x,
      y: y + 2.45,
      z,
    },
  );
  [-1, 1].forEach((side, i) => {
    const [sin, cos] = [Math.sin(rotation), Math.cos(rotation)];
    const cx = x + side * 0.8 * cos + 0.2 * sin;
    const cz = z - side * 0.8 * sin + 0.2 * cos;
    const colour = i ? BLUE : '#d8b43a';
    parts.box(0.58, 0.05, 1.05, colour, { x: cx, y: y + 0.32, z: cz, ry: rotation, rx: -0.45 });
    parts.box(0.58, 0.8, 0.05, colour, { x: cx - sin * 0.6, y: y + 0.55, z: cz - cos * 0.6, ry: rotation, rx: 0.35 });
    for (const sx of [-0.29, 0.29]) {
      parts.box(0.05, 0.05, 1.1, OLD_WOOD, {
        x: cx + sx * cos,
        y: y + 0.26,
        z: cz - sx * sin,
        ry: rotation,
        rx: -0.4,
      });
    }
  });
  obstacles.push({ x, z, radius });
}

/** A sandcastle: a low square wall with a tower at each corner and a keep in the middle with a flag, a bucket and a spade beside it. */
function castle(parts, obstacles) {
  const { x, z, radius } = beach.castle;
  const y = terrainHeight(x, z);
  const sand = (r, h, px, pz, top = 0.6) => {
    parts.add(new THREE.CylinderGeometry(r * top, r, h, 8), SAND_COLOR, { x: px, y: y + h / 2 - 0.02, z: pz });
  };
  parts.box(1.9, 0.3, 1.9, SAND_COLOR, { x, y: y + 0.13, z });
  for (const sx of [-0.8, 0.8]) {
    for (const sz of [-0.8, 0.8]) sand(0.3, 0.75, x + sx, z + sz, 0.8);
  }
  sand(0.4, 1.0, x, z, 0.7);
  parts.box(0.03, 0.55, 0.03, OLD_WOOD, { x, y: y + 1.3, z });
  parts.box(0.3, 0.17, 0.02, RED, { x: x + 0.16, y: y + 1.45, z });
  // The bucket, mouth up, and the spade beside it.
  parts.add(new THREE.CylinderGeometry(0.2, 0.15, 0.3, 8), BLUE, { x: x + 1.5, y: y + 0.15, z: z + 0.3 });
  parts.box(0.05, 0.05, 0.5, OLD_WOOD, { x: x + 1.5, y: y + 0.04, z: z - 0.4, ry: 0.5 });
  parts.box(0.16, 0.03, 0.18, RED, { x: x + 1.38, y: y + 0.04, z: z - 0.62, ry: 0.5 });
  obstacles.push({ x, z, radius });
}

/** The boat pulled up on the sand, and the post the kite is tied to. */
function pulledUp(parts, obstacles) {
  const { a, b, radius, rotation } = beach.boats[1];
  const [x, z] = [(a.x + b.x) / 2, (a.z + b.z) / 2];
  // Its keel lies along the slope of the sand, well settled into it, from 1.3 m behind its middle to as far ahead.
  const yaw = rotation + Math.PI / 2;
  const [bow, stern] = [-1.3, 1.3].map(d => terrainHeight(x + Math.sin(yaw) * d, z + Math.cos(yaw) * d));
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(x, (bow + stern) / 2 - 0.09, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.atan2(bow - stern, 2.6), yaw, 0.12, 'YXZ')),
    new THREE.Vector3(1, 1, 1),
  );
  parts.add(rowingBoat(1).geometry(), null, matrix);
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius });
  const { x: px, z: pz } = beach.kitePost;
  const py = terrainHeight(px, pz);
  parts.box(0.12, 1.6, 0.12, OLD_WOOD, { x: px, y: py + 0.8, z: pz });
  parts.box(0.22, 0.06, 0.22, RED, { x: px, y: py + 1.62, z: pz });
  obstacles.push({ x: px, z: pz, radius: beach.kitePost.radius });
}

export const buildRockBeach = (group, obstacles) => runToEnd(rockBeachSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* rockBeachSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: BEVEL });
  jetty(parts, obstacles);
  yield 'rockbeach';
  huts(parts, obstacles);
  yield 'rockbeach';
  chair(parts, obstacles);
  shade(parts, obstacles);
  castle(parts, obstacles);
  yield 'rockbeach';
  pulledUp(parts, obstacles);
  yield 'rockbeach';
  group.add(parts.mesh());

  // --- The things that move: the boat at the jetty, the kite and its string. -------------------------
  const moored = beach.boats[0];
  const boat = rowingBoat(1).geometry();
  const kite = new PartsBuilder({ bevel: 0.02 });
  kite.box(0.9, 0.9, 0.03, '#f0643f', { ry: 0, rz: Math.PI / 4 });
  kite.box(0.05, 1.5, 0.04, CREAM, { rz: 0 });
  kite.box(1.5, 0.05, 0.04, CREAM, {});
  [0.7, 1.05, 1.4].forEach((d, i) =>
    kite.box(0.2, 0.12, 0.02, i % 2 ? BLUE : '#d8b43a', { y: -d - 0.2 + (i % 2) * 0.1, x: (i % 2 ? 1 : -1) * 0.1 }),
  );
  const string = new PartsBuilder().box(0.025, 0.025, 1, '#ece6d2', { z: 0.5 });
  const kiteGeometry = kite.geometry().scale(1.7, 1.7, 1.7);
  const heart = beach.at(-10, 14);
  const bounds = { x: heart.x, y: level + 12, z: heart.z, radius: 48 };
  const rig = createRig([boat, kiteGeometry, string.geometry()], { reach: bounds });
  group.add(rig.mesh);
  const post = {
    x: beach.kitePost.x,
    y: terrainHeight(beach.kitePost.x, beach.kitePost.z) + 1.65,
    z: beach.kitePost.z,
  };
  const { height, reach } = beach.kite;
  const matrix = new THREE.Matrix4();
  const eyeMatrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const water = beach.across;
  const out = { x: Math.sin(water), z: Math.cos(water) };
  const side = { x: Math.cos(water), z: -Math.sin(water) };

  function sway(time) {
    // The boat rides the swell tied up beside the jetty.
    matrix.compose(
      new THREE.Vector3(moored.x, level - DRAUGHT + Math.sin(time * 1.2) * 0.03, moored.z),
      quaternion.setFromEuler(
        new THREE.Euler(
          Math.sin(time * 0.8) * 0.02,
          moored.rotation + Math.PI + Math.sin(time * 0.3) * 0.08,
          Math.sin(time * 1.0 + 1) * 0.04,
          'YXZ',
        ),
      ),
      new THREE.Vector3(1, 1, 1),
    );
    rig.set(0, matrix);
    // The kite wanders slowly out over the water and about, and its string runs from the post to it.
    const far = reach * (0.8 + 0.2 * Math.sin(time * 0.13)) + 4 * Math.sin(time * 0.07);
    const across = 9 * Math.sin(time * 0.1 + 1);
    const kiteAt = new THREE.Vector3(
      post.x + out.x * far + side.x * across,
      post.y + height * (0.9 + 0.1 * Math.sin(time * 0.17 + 2)),
      post.z + out.z * far + side.z * across,
    );
    eyeMatrix.lookAt(kiteAt, new THREE.Vector3(post.x, post.y, post.z), up);
    quaternion.setFromRotationMatrix(eyeMatrix);
    // The kite faces back along its string, tilted up a little and rocking.
    const flutter = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(-0.35 + Math.sin(time * 0.9) * 0.1, 0, Math.sin(time * 0.6) * 0.3),
    );
    matrix.compose(kiteAt, quaternion.clone().multiply(flutter), new THREE.Vector3(1, 1, 1));
    rig.set(1, matrix);
    const length = kiteAt.distanceTo(new THREE.Vector3(post.x, post.y, post.z));
    eyeMatrix.lookAt(kiteAt, new THREE.Vector3(post.x, post.y, post.z), up);
    matrix.compose(
      new THREE.Vector3(post.x, post.y, post.z),
      quaternion.setFromRotationMatrix(eyeMatrix),
      new THREE.Vector3(1, 1, length),
    );
    rig.set(2, matrix);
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
