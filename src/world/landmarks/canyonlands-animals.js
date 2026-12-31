// The canyonlands' animals. Pronghorn graze the flat in the south and bighorn stand about on the ledges, look up at
// a car and walk off if it comes close; a roadrunner runs along beside one on the eastern straight; jackrabbits
// sit in the sage, a tortoise goes about its day by the sitting stones, a rattlesnake lies in the sun on a slab far
// from any way, two condors turn under the rim, a coyote is about at dusk, and bats pour out of the slot then.
// All of them are modelled in Blender (see models/README.md).
import * as THREE from 'three';
import { angleDelta, clamp, createRandom, damp, lerp, smoothstep } from '../../core/math.js';
import { animalKit, createFlock } from '../animals.js';
import { CANYONLANDS, CANYONLANDS_LIE } from '../canyonlands.js';
import { smoothColorMaterial } from '../build.js';
import { wholeModel } from '../critterparts.js';
import { model } from '../models.js';
import { createPath } from '../path.js';
import { rockMaterial } from '../rocks.js';
import { terrainHeight } from '../terrain.js';
import { domeGeometry } from './canyonlands-rock.js';

const { middle, floor, wash, slotEnds } = CANYONLANDS_LIE;
const TAU = Math.PI * 2;
const AWAY = { x: Infinity, z: Infinity };
/** The way something faces as it goes along (dx, dz): animals face +X. */
const facing = (dx, dz) => Math.atan2(-dz, dx);
const placed = ([x, z]) => [x + middle.x, z + middle.z];

// --- Those that graze ----------------------------------------------------------------------------------

/**
 * Animals of the model `name` that stay about a patch of ground, `at` [x, z] from the land's middle and `reach` metres
 * round it. They graze, walk a few steps, look up at a car within twice `shy` metres, and when one comes nearer than
 * that they go calmly off to the far side of it, at `trot` m/s, faster only if it is almost on them. `young` is how many
 * of them are not grown, and `plain` how many have no horns; `clear` keeps them that far from the ways.
 */
function grazers(group, obstacles, { name, at, reach, count, young = 0, plain = 0, size = 1, shy = 13, ...manner }) {
  const { walk = 0.8, trot = 2.6, hurry = 5.5, horns = false, sits = 0, clear = 5, seed = 1 } = manner;
  const kit = animalKit(name, horns ? { spare: ['horns'] } : {});
  if (!kit) return { update() {} };
  const random = createRandom(seed);
  const flock = createFlock(group, kit, count, { seed });
  const [mx, mz] = placed(at);
  const about = obstacles.filter(({ x, z }) => x !== undefined && Math.hypot(x - mx, z - mz) < reach + 6);
  const free = (x, z) =>
    !CANYONLANDS.wayAt(x, z, clear) &&
    wash.path.nearest(x, z).distance > 11 &&
    !about.some(o => Math.hypot(o.x - x, o.z - z) < o.radius + 1.2);
  /** Whether nothing stands on the way from one place to another. */
  const open = (from, x, z) => {
    for (let t = 0.25; t <= 1; t += 0.25) if (!free(lerp(from.x, x, t), lerp(from.z, z, t))) return false;
    return true;
  };
  const spot = (from, a, r) => {
    for (let tries = 0; tries < 9; tries++) {
      const turn = a === null ? random() * TAU : a + (tries % 2 ? 1 : -1) * tries * 0.22;
      const far = r * (0.6 + random() * 0.5);
      const [x, z] = [from.x + Math.cos(turn) * far, from.z + Math.sin(turn) * far];
      if (Math.hypot(x - mx, z - mz) < reach && open(from, x, z)) return { x, z };
    }
    return null;
  };
  const herd = [];
  for (let i = 0; i < count; i++) {
    let place = { x: mx, z: mz };
    for (let tries = 0; tries < 40; tries++) {
      const [a, r] = [random() * TAU, Math.sqrt(random()) * reach * 0.8];
      const [x, z] = [mx + Math.cos(a) * r, mz + Math.sin(a) * r];
      place = { x, z };
      if (free(x, z) && herd.every(one => Math.hypot(one.x - x, one.z - z) > 3)) break;
    }
    herd.push({
      ...place,
      heading: random() * TAU,
      scale: size * (i < young ? 0.62 : 0.92 + random() * 0.14),
      hide: horns && i < young + plain ? ['horns'] : [],
      goal: null,
      pace: 0,
      speed: 0,
      rest: random() * 9,
      nod: kit.graze,
      look: 0,
      sit: 0,
    });
  }
  return {
    herd,
    update(dt, _night, player) {
      flock.begin(player ?? AWAY);
      const moving = player && Math.abs(player.speed ?? 0) > 0.8;
      herd.forEach((one, i) => {
        const car = player ? Math.hypot(player.x - one.x, player.z - one.z) : Infinity;
        const near = moving && car < shy;
        if (near && (!one.goal || one.pace < trot)) {
          one.goal = spot(one, Math.atan2(one.z - player.z, one.x - player.x), 14) ?? one.goal;
          one.pace = trot;
        }
        if (moving && car < 6) one.pace = hurry;
        if (one.goal) {
          const [dx, dz] = [one.goal.x - one.x, one.goal.z - one.z];
          const left = Math.hypot(dx, dz);
          const turn = angleDelta(one.heading, facing(dx, dz));
          one.heading += turn * Math.min(1, dt * 3);
          one.speed = damp(one.speed, Math.abs(turn) < 0.9 ? Math.min(one.pace, left * 1.6 + 0.2) : 0.1, 3, dt);
          if (left < 0.5) Object.assign(one, { goal: null, rest: 5 + random() * 11, pace: 0 });
        } else {
          one.speed = damp(one.speed, 0, 5, dt);
          if ((one.rest -= dt) < 0) {
            one.goal = spot(one, null, 7);
            one.pace = walk;
            one.rest = 3;
          }
        }
        one.x += Math.cos(one.heading) * one.speed * dt;
        one.z -= Math.sin(one.heading) * one.speed * dt;
        for (let k = i + 1; k < count; k++) {
          const other = herd[k];
          const [dx, dz] = [other.x - one.x, other.z - one.z];
          const gap = Math.hypot(dx, dz);
          if (gap > 2 * size || gap < 0.01) continue;
          const push = Math.min(((2 * size - gap) / gap) * 0.5, (0.8 * dt) / gap);
          one.x -= dx * push;
          one.z -= dz * push;
          other.x += dx * push;
          other.z += dz * push;
        }
        const watches = car < shy * 2.2;
        const still = one.speed < 0.2;
        one.nod = damp(one.nod, !still || watches ? -0.04 : sits ? 0.1 : kit.graze, 2.4, dt);
        const turn =
          watches && still ? clamp(angleDelta(one.heading, facing(player.x - one.x, player.z - one.z)), -1, 1) : 0;
        one.look = damp(one.look, turn, 2, dt);
        one.sit = damp(one.sit, still ? sits : 0, 5, dt);
        const { x, z, heading, scale, hide, nod, look, sit } = one;
        flock.place(i, { x, z, heading, scale, hide, nod, look, sit, steady: watches }, dt);
      });
      flock.end();
    },
  };
}

export const buildPronghorn = (group, obstacles) =>
  grazers(group, obstacles, {
    name: 'pronghorn',
    at: [18, 190],
    reach: 40,
    count: 8,
    young: 2,
    plain: 3,
    horns: true,
    trot: 3.4,
    hurry: 8,
    shy: 15,
    seed: 7703,
  });
/** On the benches by the hard trail, and on the terrace between the two lower legs of the shelf road, where no car comes. */
export const buildBighorn = (group, obstacles) => {
  const look = { name: 'bighorn', horns: true, walk: 0.6, trot: 2.2, shy: 11 };
  const bands = [
    grazers(group, obstacles, { ...look, at: [-312, 142], reach: 24, count: 5, young: 1, plain: 2, seed: 7705 }),
    grazers(group, obstacles, { ...look, at: [172, -209], reach: 13, count: 3, plain: 1, clear: 6.5, seed: 7707 }),
  ];
  return { update: (...now) => bands.forEach(band => band.update(...now)) };
};
export const buildJackrabbits = (group, obstacles) =>
  grazers(group, obstacles, {
    name: 'jackrabbit',
    at: [60, -112],
    reach: 26,
    count: 5,
    size: 0.95,
    walk: 1,
    trot: 4,
    hurry: 8,
    sits: 0.35,
    shy: 9,
    clear: 3,
    seed: 7709,
  });

// --- The roadrunner --------------------------------------------------------------------------------------

/** The stretch of the loop it keeps to, on the inner side of the road, how far out from its middle, and how fast it can go. */
const RUNS = { from: 380, to: 520, side: 5.6, top: 11.5 };
export function buildRoadrunner(group) {
  const kit = animalKit('roadrunner');
  if (!kit) return { update() {} };
  const flock = createFlock(group, kit, 1, { seed: 7711 });
  const { path } = CANYONLANDS.ways.find(({ id }) => id === 'canyonlands-loop');
  const bird = { s: (RUNS.from + RUNS.to) / 2, speed: 0, out: RUNS.side, heading: null, way: 1, tired: 0, nod: 0 };
  let time = 0;
  return {
    bird,
    update(dt, _night, player) {
      time += dt;
      bird.tired = Math.max(0, bird.tired - dt);
      let [want, out] = [0, RUNS.side];
      const p = path.offset(bird.s, bird.out);
      if (player) {
        const car = Math.hypot(player.x - p.x, player.z - p.z);
        const speed = Math.abs(player.speed ?? 0);
        if (car < 34 && speed > 1.5) {
          const { s } = path.nearest(player.x, player.z);
          const along = Math.sin(-player.heading) * p.dx - Math.cos(player.heading) * p.dz;
          if (bird.speed < 0.5) bird.way = along < 0 ? -1 : 1;
          const ahead = (bird.s - s) * bird.way;
          // It keeps a few metres ahead for as long as its stretch lasts, and then lets the car go by.
          const room = bird.way > 0 ? RUNS.to - bird.s : bird.s - RUNS.from;
          if (!bird.tired && room > 1 && ahead > -4)
            want = clamp(speed + (7 - ahead) * 0.6, 2, RUNS.top) * smoothstep(room, 0, 8);
          else if (!bird.tired) bird.tired = 14;
        }
        if (car < 7) out = RUNS.side + 2.5;
        // Rested, and nobody near, it strolls back to the middle of its stretch.
        if (!want && !bird.tired && car > 60) {
          const back = (RUNS.from + RUNS.to) / 2 - bird.s;
          if (Math.abs(back) > 4) [want, bird.way] = [1.2, Math.sign(back)];
        }
      }
      bird.speed = damp(bird.speed, want, want > bird.speed ? 2.6 : 3.5, dt);
      bird.out = damp(bird.out, out, 1.5, dt);
      bird.s = clamp(bird.s + bird.speed * bird.way * dt, RUNS.from, RUNS.to);
      const at = path.offset(bird.s, bird.out);
      const running = smoothstep(bird.speed, 1.5, 5);
      bird.heading = facing(at.dx * bird.way, at.dz * bird.way);
      // Standing, it cocks its head and nods; running, it lies flat along the ground.
      const peck = Math.sin(time * 0.7) > 0.72 && running < 0.1 ? 0.7 : 0;
      bird.nod = damp(bird.nod, lerp(peck, 0.32, running), 5, dt);
      flock.begin(player ?? AWAY);
      flock.place(
        0,
        {
          x: at.x,
          z: at.z,
          heading: bird.heading,
          scale: 1.15,
          nod: bird.nod,
          pitch: -0.12 * running,
          look: (1 - running) * Math.sin(time * 0.9) * 0.5,
          steady: true,
        },
        dt,
      );
      flock.end();
    },
  };
}

// --- The coyote ------------------------------------------------------------------------------------------

/** Its round, over the floor west of the great butte, clear of the trees and the blocks there. */
export const ROUND = createPath(
  [
    [-150, -40],
    [-194, -54],
    [-213, -12],
    [-208, 22],
    [-162, 17],
    [-144, 42],
    [-140, 18],
  ].map(placed),
  { closed: true },
);
export function buildCoyote(group) {
  const kit = animalKit('coyote');
  if (!kit) return { update() {} };
  const flock = createFlock(group, kit, 1, { seed: 7713 });
  const one = { s: 40, speed: 0, look: 0, nod: 0, sit: 0, heading: 0, out: false };
  let time = 0;
  return {
    one,
    update(dt, night, player) {
      time += dt;
      const p = ROUND.at(one.s);
      const car = player ? Math.hypot(player.x - p.x, player.z - p.z) : Infinity;
      // It comes out as the light goes and is gone in the morning, but never while anybody is looking on from near by.
      if (car > 95) one.out = night > 0.2;
      if (!one.out) return flock.hide();
      const watches = car < 26;
      // Now and then it sits and sings with its nose up.
      const sings = !watches && night > 0.6 && time % 47 > 34;
      one.speed = damp(one.speed, watches || sings ? 0 : 1.7, 2, dt);
      one.s = ROUND.wrap(one.s + one.speed * dt);
      one.sit = damp(one.sit, sings ? 1 : 0, 2.5, dt);
      one.nod = damp(one.nod, sings ? -0.75 : 0.12, 2, dt);
      one.heading = facing(p.dx, p.dz);
      const turn = watches ? clamp(angleDelta(one.heading, facing(player.x - p.x, player.z - p.z)), -1.1, 1.1) : 0;
      one.look = damp(one.look, turn, 2, dt);
      const { heading, nod, look, sit } = one;
      flock.begin(player ?? AWAY);
      flock.place(0, { x: p.x, z: p.z, heading, nod, look, sit, steady: true }, dt);
      flock.end();
    },
  };
}

// --- The tortoise ----------------------------------------------------------------------------------------

/** Beside the track round the sitting stones, up and down along it. */
const CRAWLS = createPath(
  [
    [150, 268],
    [147, 280],
    [138, 288],
    [131, 284],
    [135, 273],
    [142, 264],
  ].map(placed),
  { closed: true },
);
export function buildTortoise(group) {
  const kit = animalKit('tortoise');
  if (!kit) return { update() {} };
  const flock = createFlock(group, kit, 1, { seed: 7715 });
  const one = { s: 0, speed: 0, nod: 0 };
  let time = 0;
  return {
    update(dt, _night, player) {
      time += dt;
      const p = CRAWLS.at(one.s);
      const near = player && Math.hypot(player.x - p.x, player.z - p.z) < 9 && Math.abs(player.speed ?? 0) > 0.5;
      // A few steps, and a rest; and still, its head drawn in, while something large goes by.
      const goes = !near && Math.sin(time * 0.21) > -0.45;
      one.speed = damp(one.speed, goes ? 0.22 : 0, 3, dt);
      one.s = CRAWLS.wrap(one.s + one.speed * dt);
      one.nod = damp(one.nod, near ? 0.5 : goes ? -0.05 : 0.25, 2, dt);
      flock.begin(player ?? AWAY);
      const { x, z, dx, dz } = p;
      flock.place(0, { x, z, heading: facing(dx, dz), scale: 0.95, nod: one.nod, steady: true }, dt);
      flock.end();
    },
  };
}

// --- The rattlesnake -------------------------------------------------------------------------------------

/** Out on the floor by itself, fifty metres and more from any way. */
export const SNAKE = [226, 20];
export function buildSnake(group, obstacles) {
  const [x, z] = placed(SNAKE);
  const y = terrainHeight(x, z);
  const slab = new THREE.Mesh(
    domeGeometry({ long: 3.6, broad: 2.4, high: 0.3, base: 1, seed: 12 }).translate(0, -1, 0),
    rockMaterial,
  );
  slab.position.set(x, y + 0.12, z);
  slab.rotation.y = 0.7;
  slab.receiveShadow = true;
  slab.castShadow = true;
  group.add(slab);
  obstacles.push({ x, z, radius: 1.3 });
  const found = model('rattlesnake');
  const coil = new THREE.Group();
  coil.position.set(x, y + 0.42, z);
  coil.rotation.y = 2.2;
  coil.scale.setScalar(0.95);
  const [, head, rattle] = ['body', 'head', 'rattle'].map(name => {
    const node = found.node(name);
    const mesh = new THREE.Mesh(node.geometry, smoothColorMaterial);
    mesh.position.copy(node.modelPosition);
    mesh.castShadow = true;
    coil.add(mesh);
    return mesh;
  });
  group.add(coil);
  let [time, up] = [0, 0];
  return {
    update(dt, _night, player) {
      time += dt;
      const car = player ? Math.hypot(player.x - x, player.z - z) : Infinity;
      up = damp(up, car < 13 ? 1 : 0, 1.6, dt);
      // It lifts its head to see who is there, and gives a shake of its tail. That is all.
      head.rotation.x = up * 0.38;
      head.rotation.y = up * Math.sin(time * 0.6) * 0.25;
      rattle.rotation.z = up * Math.sin(time * 42) * 0.09;
    },
  };
}

// --- The condors -------------------------------------------------------------------------------------------

export function buildCondors(group) {
  const bird = wholeModel('condor', -1);
  if (!bird) return { update() {} };
  // [the middle of the ring it turns in, how wide, how high over the floor, how far round it begins, which way]
  const flight = [
    [[-30, -196], 48, 62, 0, 1],
    [[30, -170], 66, 75, 2.6, -1],
  ].map(([at, wide, high, turn, way], k) => {
    const one = new THREE.Object3D();
    one.scale.setScalar(2.1 - k * 0.2);
    one.rotation.order = 'YZX';
    return { one, at: placed(at), wide, high, turn, way };
  });
  const birds = new THREE.InstancedMesh(bird, smoothColorMaterial, flight.length);
  birds.castShadow = false;
  // They are never far apart, and never where they were.
  birds.frustumCulled = false;
  group.add(birds);
  let time = 0;
  return {
    update(dt) {
      time += dt;
      for (const [k, { one, at, wide, high, turn, way }] of flight.entries()) {
        const a = turn + (way * time * 7.5) / wide;
        const drift = Math.sin(time * 0.05 + turn) * 14;
        one.position.set(
          at[0] + drift + Math.cos(a) * wide,
          floor + high + Math.sin(time * 0.11 + turn) * 5,
          at[1] + Math.sin(a) * wide * 0.7,
        );
        one.rotation.y = facing(-Math.sin(a) * way, Math.cos(a) * way * 0.7);
        // It leans into its turn, and rocks a little in the rising air.
        one.rotation.x = way * 0.34 + Math.sin(time * 0.8 + turn) * 0.06;
        one.rotation.z = Math.sin(time * 0.37 + turn) * 0.04;
        one.updateMatrix();
        birds.setMatrixAt(k, one.matrix);
      }
      birds.instanceMatrix.needsUpdate = true;
    },
  };
}

// --- The bats ----------------------------------------------------------------------------------------------

const BATS = 90;
/** How long one takes from the bend in the slot to where it is lost against the sky, and how long they all take to come out, in seconds. */
const FLIGHT = { each: 15, all: 75 };
const BAT_BLACK = new THREE.MeshBasicMaterial({ color: '#1f1a20', side: THREE.DoubleSide });
/** One bat, its wings level, a metre from tip to tip: a furred body with two ears, and on either side the skin drawn over an arm and three long fingers, its back edge hollowed between them. */
function batGeometry() {
  const [nose, ear, brow, back, tail] = [
    [0.21, 0, 0],
    [0.2, 0.05, 0.035],
    [0.14, 0.03, 0.05],
    [0, 0.045, 0.05],
    [-0.2, 0.01, 0],
  ];
  const [wrist, tip] = [
    [0.13, 0.05, 0.25],
    [-0.02, 0, 0.5],
  ];
  const corners = [
    ...[nose, brow, [0.14, 0.045, 0], nose, [0.13, -0.03, 0], brow, brow, ear, [0.15, 0.04, 0.015]],
    ...[brow, back, [0.14, 0.045, 0], back, tail, [0.14, 0.045, 0], brow, [0.13, -0.03, 0], tail, brow, tail, back],
    // The skin: from the shoulder to the wrist and back to each finger's end, with a hollow after every one.
    ...[
      brow,
      wrist,
      [-0.05, 0.01, 0.17],
      brow,
      [-0.05, 0.01, 0.17],
      [-0.13, 0.01, 0.09],
      brow,
      [-0.13, 0.01, 0.09],
      tail,
    ],
    ...[wrist, [-0.15, 0.01, 0.25], [-0.05, 0.01, 0.17], wrist, [-0.05, 0.02, 0.33], [-0.15, 0.01, 0.25]],
    ...[wrist, [-0.13, 0, 0.4], [-0.05, 0.02, 0.33], wrist, tip, [-0.13, 0, 0.4]],
  ];
  const geometry = new THREE.BufferGeometry();
  const both = [...corners, ...corners.map(([x, y, z]) => [x, y, -z])];
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(both.flat(), 3));
  geometry.computeVertexNormals();
  return geometry;
}
export function buildBats(group) {
  const bats = new THREE.InstancedMesh(batGeometry(), BAT_BLACK, BATS);
  const mouth = wash.path.at(slotEnds);
  bats.boundingSphere = new THREE.Sphere(new THREE.Vector3(mouth.x + 30, floor + 28, mouth.z + 20), 95);
  bats.visible = false;
  group.add(bats);
  const random = createRandom(7717);
  const each = Array.from({ length: BATS }, (_, k) => ({
    starts: (k / BATS) * FLIGHT.all + random() * 1.5,
    side: (random() - 0.5) * 5,
    high: 4 + random() * 12,
    turn: (random() - 0.5) * 0.9,
    beat: 11 + random() * 5,
    way: random() * TAU,
  }));
  const dummy = new THREE.Object3D();
  dummy.rotation.order = 'YXZ';
  // They fly once every evening: how long ago the first of them left.
  let [out, day, time] = [Infinity, true, 0];
  return {
    bats,
    update(dt, night) {
      time += dt;
      if (night < 0.1) day = true;
      if (day && night > 0.3) [day, out] = [false, 0];
      out += dt;
      bats.visible = night > 0.1 && out < FLIGHT.all + FLIGHT.each + 2;
      if (!bats.visible) return;
      each.forEach((bat, k) => {
        const t = (out - bat.starts) / FLIGHT.each;
        const flies = t > 0 && t < 1;
        if (flies) {
          // Down the slot, out of its mouth, and up over the floor of the basin in a long curve.
          const along = t * 175;
          const inside = Math.min(along, 62);
          const p = wash.path.offset(slotEnds - 55 + inside, bat.side * smoothstep(along, 40, 90) + bat.side * 0.35);
          const over = along - inside;
          const heading = Math.atan2(p.dz, p.dx) + bat.turn * smoothstep(over, 0, 70) - over * 0.004;
          const weave = Math.sin(time * 2.3 + bat.way) * 1.1;
          dummy.position.set(
            p.x + Math.cos(heading) * over - Math.sin(heading) * weave,
            floor + bat.high + over * 0.3 + Math.sin(time * 3.1 + bat.way) * 0.8,
            p.z + Math.sin(heading) * over + Math.cos(heading) * weave,
          );
          dummy.rotation.set(0, -heading, 0);
          // Its wings beat: seen from below, it grows narrow and broad again.
          const beat = Math.sin(time * bat.beat + bat.way);
          const size = 1.1 * smoothstep(t, 0, 0.06) * (1 - smoothstep(t, 0.86, 1));
          dummy.scale.set(size, size, size * (0.62 + 0.38 * beat));
        } else dummy.scale.setScalar(0);
        dummy.updateMatrix();
        bats.setMatrixAt(k, dummy.matrix);
      });
      bats.instanceMatrix.needsUpdate = true;
    },
  };
}
