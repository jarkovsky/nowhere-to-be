// Round the frozen waterfall on the cirque's wall (ICEFALL in alpine.js): icicles hanging in
// fringes from the ledges of rock either side of it, the pool at its foot frozen over, ringed with
// drifted snow, and the stream from the pool down to the lake frozen too, with snow lying over it
// in two places. Up the fall two ice-climbers on a rope go slowly up, one at a time, then let
// themselves down again: their rope runs from the anchor at the top, past each of them, to its coil
// on the snow at the foot. Nothing here is solid: the pool and the stream are driven over.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { createRandom, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, bevelledBox } from '../build.js';
import { lookFrom } from '../people.js';
import { createCrowd } from './crowd.js';
import { ICEFALL } from '../alpine.js';

const ICE = '#cfe2f1';
const ICE_DEEP = '#a9c8e6';
const SNOW = '#eef4fb';
const ROCK = '#7f7b75';
const ROPE = '#e8702a';

const soft = (parts, width, height, depth, color, transform, cut = 0.12) =>
  parts.add(bevelledBox(width, height, depth, Math.min(cut, Math.min(width, height, depth) / 3)), color, transform);

/** A point on the ice of the fall `back` metres up it and `across` to its right, standing `off` out from it. */
function onTheFall(back, across, off = 0) {
  // As the ribbon of ice in buildIce lies: a little off the rock, thickest in its middle.
  const t = (back + 2) / 130;
  const lift = 0.5 + 0.5 + 0.6 * (1 - t) + off;
  const p = ICEFALL.at(back, across);
  return { x: p.x - ICEFALL.up.x * lift * 0.6, y: terrainHeight(p.x, p.z) + lift, z: p.z - ICEFALL.up.z * lift * 0.6 };
}

/** Rock ledges either side of the fall, each with a fringe of icicles under it and snow on top. */
function ledges(parts) {
  const random = createRandom(9137);
  for (const [back, across, width] of [
    [2.5, -9.2, 3.2],
    [8.5, 8.8, 2.8],
    [15, -8.4, 2.6],
    [21, 7.8, 2.2],
  ]) {
    const foot = ICEFALL.at(back, across);
    const y = terrainHeight(foot.x, foot.z) + 1.8;
    // The ledge reaches back into the wall, which rises steeply behind it.
    const deep = 3.2;
    const middle = ICEFALL.at(back + 0.6, across);
    const ry = ICEFALL.rotation;
    // Tipped out towards the lake, as a flake of rock is, its snow sliding off its front.
    const tip = 0.45;
    parts.add(new THREE.IcosahedronGeometry(1, 0), ROCK, {
      x: middle.x,
      y,
      z: middle.z,
      ry,
      rx: tip,
      sx: width / 2,
      sy: 0.45,
      sz: deep / 2,
    });
    soft(parts, width * 0.8, 0.25, deep * 0.5, SNOW, { x: middle.x, y: y + 0.4, z: middle.z, ry, rx: tip }, 0.1);
    // The icicles, along the front of its underside.
    const count = Math.round(width * 4);
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count - 0.5;
      const p = ICEFALL.at(back + 0.6 - deep * 0.32 + Math.abs(u) * 0.6, across + u * width * 0.8);
      const length = 0.4 + random() * 1.3 * (1 - Math.abs(u));
      parts.add(new THREE.ConeGeometry(0.08 + random() * 0.05, length, 5), i % 3 ? ICE : ICE_DEEP, {
        x: p.x,
        y: y - 0.2 - length / 2,
        z: p.z,
        rx: Math.PI,
      });
    }
  }
}

/** Triangles laid on the ground, each painted by `paint(x, y, z)` at its middle. */
function laid(parts, positions, paint) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  parts.add(geometry, paint);
}

/**
 * A drift of snow, low enough to drive over and leaning a little, as a drift does, at (x, z),
 * along `ry`: its top never level, so a car rides up its back rather than sinking into it.
 */
function drift(parts, x, z, ry, size = 1) {
  soft(parts, 1.6 * size, 0.5, 0.9 * size, SNOW, { x, y: terrainHeight(x, z) - 0.08, z, ry, rx: 0.3 }, 0.2);
}

/** The frozen pool at the foot, as a disc of ice laid on the ground, and the snow drifted round it. */
function pool(parts) {
  const { x, z, radius } = ICEFALL.pool;
  const sides = 18;
  const rings = 3;
  const positions = [];
  const point = (k, j) => {
    const a = (j / sides) * Math.PI * 2;
    const r = (k / rings) * radius * (0.9 + 0.12 * valueNoise(Math.cos(a) * 2, Math.sin(a) * 2, 9151));
    const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
    return [px, terrainHeight(px, pz) + 0.06, pz];
  };
  for (let k = 0; k < rings; k++) {
    for (let j = 0; j < sides; j++) {
      const [a, b, c, d] = [point(k, j), point(k, j + 1), point(k + 1, j), point(k + 1, j + 1)];
      if (k === 0) positions.push(...a, ...d, ...c);
      else positions.push(...a, ...d, ...c, ...a, ...b, ...d);
    }
  }
  // Clear and dark in the middle, paler towards the edge.
  const deep = new THREE.Color(ICE_DEEP);
  const pale = new THREE.Color(ICE);
  laid(parts, positions, (px, py, pz) =>
    deep.clone().lerp(pale, smoothstep(Math.hypot(px - x, pz - z) / radius, 0.25, 0.9)),
  );
  for (let j = 0; j < 9; j++) {
    const a = (j / 9) * Math.PI * 2 + 0.3;
    drift(parts, x + Math.cos(a) * (radius + 0.6), z + Math.sin(a) * (radius + 0.6), Math.PI / 2 - a);
  }
}

/** The frozen stream from the pool to the lake, as a strip of ice laid on the ground, and the snow lying over it in two places. */
function stream(parts) {
  const line = ICEFALL.stream;
  const positions = [];
  const edges = line.map((p, i) => {
    const q = line[Math.min(i + 1, line.length - 1)];
    const o = line[Math.max(i - 1, 0)];
    const [dx, dz] = [q.x - o.x, q.z - o.z];
    const length = Math.hypot(dx, dz) || 1;
    const half = 0.55 + 0.2 * Math.sin(i * 1.7);
    const side = s => {
      const [px, pz] = [p.x - (dz / length) * s * half, p.z + (dx / length) * s * half];
      return [px, terrainHeight(px, pz) + 0.06, pz];
    };
    return [side(-1), side(1)];
  });
  for (let i = 0; i + 1 < edges.length; i++) {
    const [[a, b], [c, d]] = [edges[i], edges[i + 1]];
    positions.push(...a, ...d, ...c, ...a, ...b, ...d);
  }
  const pale = new THREE.Color(ICE);
  const deep = new THREE.Color(ICE_DEEP);
  laid(parts, positions, (px, py, pz) => (valueNoise(px / 2.3, pz / 2.3, 9161) > 0.55 ? deep : pale));
  // Where the snow has bridged it, away from the track that crosses it: a hump over it from bank to bank.
  for (const back of [-19.5, -30]) {
    const k = Math.round((-16 - back) / 2);
    if (k < 1 || k + 1 >= line.length) continue;
    const [p, q, middle] = [line[k - 1], line[k + 1], line[k]];
    const ry = Math.atan2(q.x - p.x, q.z - p.z);
    for (const side of [-1, 1]) {
      const [cos, sin] = [Math.cos(ry), Math.sin(ry)];
      const [px, pz] = [middle.x + cos * side * 0.55, middle.z - sin * side * 0.55];
      soft(parts, 1.3, 0.36, 1.4, SNOW, { x: px, y: terrainHeight(px, pz) + 0.02, z: pz, ry, rz: side * 0.3 }, 0.16);
    }
  }
}

/** How an ice climber is dressed: a helmet with goggles pushed up, a padded jacket, gloves, stiff dark boots and a rucksack. */
const climber = (jacket, helmet, more) =>
  lookFrom({
    role: 'climber',
    jacket,
    shirt: false,
    sleeves: 'long',
    trousers: '#384456',
    hat: helmet,
    goggles: true,
    gloves: '#2b2d33',
    boots: '#2a2a2c',
    rucksack: '#6d5a40',
    ...more,
  });

/** An ice axe round the hand that holds it, as it lies along the forearm: the shaft on past the hand, the pick forward. */
const axe = () =>
  new PartsBuilder({ bevel: 0.01 })
    .box(0.035, 0.46, 0.035, '#5a4a3a', { y: -0.18 })
    .box(0.045, 0.05, 0.24, '#9aa0a6', { y: -0.4, z: 0.1 })
    .geometry();

/** How long the climb takes, round and round: up, a rest at the top, down, a rest at the foot. */
const CLIMB = { up: 90, top: 12, down: 22, foot: 20 };
const PERIOD = CLIMB.up + CLIMB.top + CLIMB.down + CLIMB.foot;

/**
 * Where on the fall a climber is at `time`: `back` up it, and whether it is moving a limb now.
 * The leader climbs from 4 m up to 20, a little at a time; the second follows 6 m below.
 */
function climbAt(time, lag) {
  const t = (((time - lag) % PERIOD) + PERIOD) % PERIOD;
  const [from, to] = [4, 20];
  if (t < CLIMB.up) {
    // A step up of half a metre in two seconds, then a rest of two and a half.
    const steps = (CLIMB.up / 4.5) | 0;
    const step = Math.min(steps, t / 4.5);
    const within = step % 1;
    const done = Math.floor(step) + smoothstep(within, 0, 0.45);
    return { back: lerp(from, to, done / steps), moving: within < 0.45 && step < steps, phase: step };
  }
  if (t < CLIMB.up + CLIMB.top) return { back: to, moving: false, phase: 0 };
  if (t < CLIMB.up + CLIMB.top + CLIMB.down) {
    const k = smoothstep(t - CLIMB.up - CLIMB.top, 0, CLIMB.down);
    return { back: lerp(to, from, k), moving: false, phase: 0, lowering: true };
  }
  return { back: from, moving: false, phase: 0 };
}

/** The pool, the stream, the ledges and their icicles, and the climbers on their rope. */
export const buildIcefallFoot = group => runToEnd(icefallFootSlices(group));

/** The same, a slice at a time (see core/slices.js). */
export function* icefallFootSlices(group) {
  const parts = new PartsBuilder({ bevel: 0.03 });
  ledges(parts);
  pool(parts);
  yield 'icefoot';
  stream(parts);
  // The rope's anchor at the top of the climb, its coil at the foot.
  const anchor = onTheFall(24, -1.2, 0.1);
  parts.box(0.2, 0.2, 0.2, '#9aa0a6', anchor);
  const coilAt = ICEFALL.at(-10.5, 3.2);
  const coil = { ...coilAt, y: terrainHeight(coilAt.x, coilAt.z) };
  parts.add(new THREE.TorusGeometry(0.32, 0.07, 5, 10), ROPE, { ...coil, y: coil.y + 0.07, rx: Math.PI / 2 });
  parts.add(new THREE.TorusGeometry(0.26, 0.07, 5, 10), ROPE, { ...coil, y: coil.y + 0.17, rx: Math.PI / 2 });
  const mesh = parts.mesh();
  mesh.name = 'icefall-foot';
  group.add(mesh);

  // The climbers and the rope between them, in one rig.
  const people = [
    { look: climber('#d2492f', '#f0c030', { beard: true }), across: -1.2, lag: 0 },
    { look: climber('#2f6fb0', '#e8e4d8', { build: 'woman', hairstyle: 'long' }), across: -0.6, lag: 22 },
  ];
  const ropeGeometry = new PartsBuilder().box(0.04, 1, 0.04, ROPE, { y: 0.5 }).geometry();
  const top = onTheFall(24, 0);
  const crowd = createCrowd(
    people.map(person => person.look),
    {
      others: [ropeGeometry, ropeGeometry, ropeGeometry, axe(), axe(), axe(), axe()],
      reach: { x: top.x, y: top.y - 10, z: top.z, radius: 20 },
    },
  );
  const { rig } = crowd;
  const ropes = crowd.first;
  const axes = ropes + 3;
  rig.mesh.name = 'icefall-climbers';
  group.add(rig.mesh);

  const body = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3(1, 1, 1);
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const upright = new THREE.Vector3(0, 1, 0);
  const ropeMatrix = new THREE.Matrix4();
  // Facing into the wall.
  const facing = ICEFALL.rotation + Math.PI;

  function strand(part, a, b) {
    from.set(a.x, a.y, a.z);
    to.set(b.x, b.y, b.z);
    const length = from.distanceTo(to);
    quaternion.setFromUnitVectors(upright, to.clone().sub(from).normalize());
    rig.set(part, ropeMatrix.compose(from, quaternion, scale.set(1, length, 1)));
  }

  const held = new THREE.Matrix4();

  function place(time, eye = null) {
    const hips = people.map((person, n) => {
      const { back, moving, phase, lowering } = climbAt(time, person.lag);
      const hip = onTheFall(back, person.across, 0.55);
      // Leaning out on the rope as they come down; in to the ice as they climb. They are placed by the hips.
      const lean = lowering ? -0.5 : 0.18;
      const limbs = crowd.people[n];
      body.compose(
        from.set(hip.x, hip.y, hip.z),
        quaternion.setFromEuler(new THREE.Euler(lean, facing, 0, 'YXZ')),
        scale.set(1, 1, 1),
      );
      body.multiply(held.makeTranslation(0, -(limbs.measures?.hip ?? 0.9), 0));
      crowd.put(
        n,
        body,
        () => {
          const swing = moving ? Math.sin(phase * Math.PI * 2) : 0;
          const kick = moving ? Math.cos(phase * Math.PI * 2) : 0;
          // Coming down they sit back in the harness, feet flat to the ice and both hands on the rope.
          if (lowering) {
            return {
              head: { rx: 0.2 },
              legL: { rx: -1.15, rz: -0.12 },
              legR: { rx: -1.05, rz: 0.12 },
              shinL: { rx: 0.5 },
              shinR: { rx: 0.4 },
              armL: { rx: -0.7, rz: 0.1 },
              armR: { rx: -1.0, rz: -0.1 },
              foreL: { rx: -1.0, rz: 0.3 },
              foreR: { rx: -0.9, rz: -0.3 },
            };
          }
          // Climbing, an axe goes up and in, then the foot of the other side is kicked in higher.
          return {
            head: { rx: -0.35 },
            legL: { rx: -0.5 - Math.max(0, kick) * 0.7, rz: -0.1 },
            legR: { rx: -0.5 - Math.max(0, -kick) * 0.7, rz: 0.1 },
            shinL: { rx: 0.8 + Math.max(0, kick) * 0.7 },
            shinR: { rx: 0.8 + Math.max(0, -kick) * 0.7 },
            armL: { rx: -2.35 + Math.max(0, swing) * 0.4, rz: -0.15 },
            armR: { rx: -2.35 + Math.max(0, -swing) * 0.4, rz: 0.15 },
            foreL: { rx: -0.5 - Math.max(0, swing) * 0.5 },
            foreR: { rx: -0.5 - Math.max(0, -swing) * 0.5 },
          };
        },
        eye,
      );
      // An axe in each hand, hung at the wrist while the hands are on the rope.
      ['foreL', 'foreR'].forEach((fore, k) => {
        if (limbs.shown !== 'near') return rig.hide(axes + n * 2 + k);
        const [x, y, z] = limbs.hands[fore];
        return rig.set(axes + n * 2 + k, held.makeTranslation(x, y, z), crowd.limb(n, fore));
      });
      return hip;
    });
    strand(ropes, hips[0], anchor);
    strand(ropes + 1, hips[1], hips[0]);
    strand(ropes + 2, coil, hips[1]);
    rig.flush();
  }
  place(0);
  rig.settle();

  let time = 0;
  return {
    /** How far up the fall each climber is now, for the tests. */
    climbers: () => people.map(person => climbAt(time, person.lag).back),
    /** `eye` is where the player is ({ x, z }), from whom climbers far off are their far shapes. */
    update(dt, eye = null) {
      time += dt;
      place(time, eye);
    },
  };
}
