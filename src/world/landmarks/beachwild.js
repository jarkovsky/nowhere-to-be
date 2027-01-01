// The beach's animals (see BEACH in layout.js): small waders that run down after each wave as it draws
// back and up again ahead of the next one, and fly on a little when a car comes; gulls gliding along
// the shore; crabs that sidle about by the pool and sink into the sand; an old turtle making its slow
// way down to the sea; the seals out on their sandbank, one or another lifting its head; and now and
// then, well out, dolphins.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { createRandom, damp, smoothstep } from '../../core/math.js';
import { BEACH, SEA } from '../layout.js';
import { PartsBuilder, vertexColorMaterial } from '../build.js';
import { surfReach } from '../surf.js';
import { terrainHeight } from '../terrain.js';
import { gullFlock } from './fields.js';
import { createPuppets } from './highlands-birds.js';

const { bank, pool, onShore, shoreAt, finds } = BEACH;

const animal = () => new PartsBuilder({ bevel: 0.02 });

/** A sanderling, facing +X, a hand high: pale and round, with a black bill and quick black legs. */
function waderBody() {
  return animal()
    .box(0.2, 0.12, 0.12, '#cfcabf', { y: 0.17 })
    .box(0.17, 0.06, 0.11, '#f3f0e6', { x: 0.02, y: 0.12 })
    .box(0.12, 0.03, 0.09, '#77716a', { x: -0.13, y: 0.18 })
    .box(0.09, 0.09, 0.08, '#dcd7cb', { x: 0.13, y: 0.24 })
    .box(0.09, 0.02, 0.02, '#2f2c2a', { x: 0.21, y: 0.23 })
    .geometry();
}
const waderLeg = () => animal().box(0.015, 0.12, 0.015, '#2f2c2a', { y: -0.05 }).geometry();
const waderWing = () =>
  animal()
    .box(0.11, 0.015, 0.2, '#8f8980', { z: 0.1 })
    .box(0.04, 0.017, 0.17, '#f3f0e6', { x: -0.045, z: 0.1 })
    .geometry();

/** A shore crab, facing +Z, so that it goes sideways along X. */
function crabBody() {
  const p = animal().box(0.24, 0.08, 0.17, '#96705a', { y: 0.09 }).box(0.17, 0.05, 0.11, '#a88068', { y: 0.13 });
  for (const side of [-1, 1]) {
    p.box(0.03, 0.05, 0.03, '#2f2622', { x: side * 0.045, y: 0.16, z: 0.08 });
    p.box(0.09, 0.05, 0.06, '#a88068', { x: side * 0.15, y: 0.1, z: 0.13, ry: side * 0.5 });
    p.box(0.06, 0.035, 0.09, '#b8937a', { x: side * 0.16, y: 0.11, z: 0.2 });
    for (let k = 0; k < 3; k++) {
      p.box(0.13, 0.025, 0.025, '#836049', { x: side * 0.17, y: 0.06, z: 0.03 - k * 0.055, rz: side * -0.5 });
    }
  }
  return p.geometry();
}

/** The turtle's shell and tail, its head, and a flipper, each round its own joint; it faces +X and is a metre and a half long. */
function turtleParts() {
  const shell = animal()
    .add(
      new THREE.IcosahedronGeometry(1, 1),
      (x, y, z) => (Math.sin(x * 7) * Math.sin(z * 8 + 1) > 0 ? '#5d5c40' : '#6d6a49'),
      {
        y: 0.2,
        sx: 0.66,
        sy: 0.3,
        sz: 0.52,
      },
    )
    .add(new THREE.CylinderGeometry(0.62, 0.55, 0.12, 12), '#8b8259', { y: 0.12, sz: 0.8 })
    .box(0.16, 0.06, 0.08, '#7c7a5a', { x: -0.68, y: 0.1 })
    .geometry();
  const head = animal()
    .box(0.24, 0.13, 0.15, '#7c7a5a', { x: 0.1, y: 0 })
    .box(0.21, 0.17, 0.19, '#87855f', { x: 0.29, y: 0.04 })
    .box(0.05, 0.05, 0.02, '#26241f', { x: 0.33, y: 0.08, z: 0.1 })
    .box(0.05, 0.05, 0.02, '#26241f', { x: 0.33, y: 0.08, z: -0.1 })
    .geometry();
  const flipper = animal()
    .box(0.26, 0.05, 0.36, '#7c7a5a', { z: 0.16, ry: -0.2 })
    .box(0.2, 0.04, 0.36, '#87855f', { x: -0.1, z: 0.44, ry: -0.55 })
    .geometry();
  return { shell, head, flipper };
}

/** A dolphin, facing +X, bent as it is in the middle of a leap, its middle at the origin. */
function dolphinBody() {
  const [grey, pale] = ['#5f6d76', '#c3cacb'];
  const p = new PartsBuilder({ bevel: 0.08 })
    .box(1.1, 0.56, 0.5, grey, { y: 0.06 })
    .box(0.75, 0.46, 0.42, grey, { x: 0.78, y: -0.03, rz: -0.24 })
    .box(0.42, 0.14, 0.16, grey, { x: 1.28, y: -0.24, rz: -0.36 })
    .box(0.85, 0.38, 0.32, grey, { x: -0.82, y: -0.06, rz: 0.26 })
    .box(0.6, 0.22, 0.18, grey, { x: -1.4, y: -0.28, rz: 0.42 })
    .box(0.28, 0.07, 0.82, grey, { x: -1.75, y: -0.45, rz: 0.5 })
    .box(1.5, 0.12, 0.36, pale, { x: 0.15, y: -0.23 })
    .box(0.3, 0.44, 0.08, grey, { x: -0.18, y: 0.46, rz: 0.5 });
  for (const side of [-1, 1]) p.box(0.24, 0.07, 0.46, grey, { x: 0.45, y: -0.24, z: side * 0.38, rx: side * 0.5 });
  return p.geometry();
}

function instanced(group, geometry, count, reach) {
  const mesh = new THREE.InstancedMesh(geometry, vertexColorMaterial, count);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  // Drawn while the place it keeps to is in view, wherever in it each one is.
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(reach.x, SEA.level + 1, reach.z), reach.radius);
  group.add(mesh);
  return mesh;
}

/** Out of the picture: squashed to nothing, out on the seals' bank rather than at the world's middle, which the beach's reach would then take in. */
const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0).setPosition(bank.x, SEA.level, bank.z);
const dummy = new THREE.Object3D();
dummy.rotation.order = 'YXZ';
const parent = new THREE.Matrix4();
const child = new THREE.Matrix4();
/** The matrix that puts something at (x, y, z), turned so that its +X looks along `yaw` (from +X towards -Z), at `size`. */
function put(x, y, z, yaw, size = 1, { rx = 0, rz = 0 } = {}, out = dummy.matrix) {
  dummy.position.set(x, y, z);
  dummy.rotation.set(rx, yaw, rz);
  dummy.scale.setScalar(size);
  dummy.updateMatrix();
  return out === dummy.matrix ? out : out.copy(dummy.matrix);
}

/** How far off a seal is drawn as its far shape, in metres. */
const SIMPLE = 70;
/** What a head of a model in its file nods about. */
const ACROSS = new THREE.Vector3(1, 0, 0);

/** The seals on their sandbank: how each lies, and its head, which it lifts now and then to look about. */
function createSeals(group, obstacles, random) {
  const lying = [];
  for (let tries = 0; tries < 200 && lying.length < 9; tries++) {
    const [u, v] = [(random() - 0.5) * 1.5, (random() - 0.5) * 1.5];
    const [x, z] = [bank.x + u * bank.rx, bank.z + v * bank.rz];
    if (terrainHeight(x, z) < SEA.level + 0.3 || lying.some(s => Math.hypot(s.x - x, s.z - z) < 3.2)) continue;
    lying.push({
      x,
      y: terrainHeight(x, z),
      z,
      yaw: (random() - 0.5) * 2 + (random() < 0.5 ? Math.PI : 0),
      size: 0.95 + random() * 0.45,
    });
  }
  obstacles.push(...lying.map(({ x, z, size }) => ({ x, z, radius: 1.35 * size })));
  const seals = createPuppets(
    group,
    'greyseal',
    lying.length,
    { body: { nodes: ['body', 'tail', 'flipper.l', 'flipper.r'] }, head: { nodes: ['head'], on: 'head' } },
    { reach: bank.rz + 6, simple: true },
  );
  seals.sphere.center.set(bank.x, SEA.level + 1, bank.z);
  return (time, player) => {
    lying.forEach((s, i) => {
      seals.stand(s.x, s.y - 0.04, s.z, s.yaw - Math.PI / 2, s.size);
      const far = player ? Math.hypot(player.x - s.x, player.z - s.z) > SIMPLE : true;
      seals.plain(i, far);
      if (far) return;
      const up = smoothstep(Math.sin(time * 0.19 + i * 2.3), 0.45, 0.9);
      seals.set('body', i);
      seals.set('head', i, -0.2 + up * 0.5, ACROSS, up * 0.7 * Math.sin(time * 0.4 + i));
    });
    seals.done();
  };
}

/** How far a wader keeps ahead of the water, and how near a car may come before it flies. */
const DRY = 0.7;
const SHY = 13;

/** Two flocks of waders, each keeping to its own stretch of the water's edge. */
function createWaders(group, random) {
  const flocks = [
    { z: 1128, spread: 9, count: 11 },
    { z: 1538, spread: 11, count: 13 },
  ];
  const birds = flocks.flatMap((flock, f) =>
    Array.from({ length: flock.count }, () => ({
      flock: f,
      off: (random() - 0.5) * 2 * flock.spread,
      keep: DRY + random() * 1.7,
      seed: random() * 20,
      pace: 0.8 + random() * 0.4,
      d: 6,
      run: 0,
      yaw: 0,
    })),
  );
  // Each flock's stretch moves along the shore when it is put up, a hundred metres or so at the most.
  const states = flocks.map(({ z }) => ({ home: z, z, from: z, to: z, flight: 1 }));
  const count = birds.length;
  const reach = { ...onShore(1330, 6), radius: 340 };
  const bodies = instanced(group, waderBody(), count, reach);
  const legs = instanced(group, waderLeg(), count * 2, reach);
  const wings = instanced(group, waderWing(), count * 2, reach);
  return (dt, time, player) => {
    states.forEach((state, f) => {
      if (state.flight < 1) {
        state.flight = Math.min(1, state.flight + dt / 5.5);
        state.z = state.from + (state.to - state.from) * smoothstep(state.flight, 0, 1);
        return;
      }
      if (!player) return;
      const here = onShore(state.z, 5);
      if (Math.hypot(player.x - here.x, player.z - here.z) > SHY + flocks[f].spread) return;
      const away = Math.sign(state.z - player.z || 1);
      // On along the shore, away from the car, or back over it if that is too far from home.
      const on = Math.abs(state.z + away * 48 - state.home) < 110 ? away : -away;
      Object.assign(state, { from: state.z, to: state.z + on * 48, flight: 0 });
    });
    birds.forEach((bird, i) => {
      const state = states[bird.flock];
      const z = state.z + bird.off + 1.2 * Math.sin(time * 0.13 * bird.pace + bird.seed);
      const water = surfReach(z);
      const flying = state.flight < 1;
      const aim = water + bird.keep;
      // They run no faster than small legs can, and stop to pick at the sand once they are there.
      const step = Math.max(-1.5 * dt, Math.min(1.9 * dt, aim - bird.d));
      const moving = Math.min(1, Math.abs(aim - bird.d) * 4);
      bird.d = flying ? damp(bird.d, 9, 1, dt) : bird.d + step;
      bird.run = damp(bird.run, moving, 9, dt);
      const x = shoreAt(z) - bird.d;
      const high = flying ? 2.3 * Math.sin(Math.PI * state.flight) * (0.7 + 0.3 * Math.sin(bird.seed)) : 0;
      // Facing down to the sea as the water leaves, up the sand as it comes, and along the shore in the air.
      const heading = flying ? (state.to > state.from ? -Math.PI / 2 : Math.PI / 2) : step > 0 ? Math.PI : 0;
      const wander = flying ? 0.2 * Math.sin(time * 2 + bird.seed) : 0.5 * Math.sin(time * 0.6 + bird.seed);
      const turn = heading + wander - bird.yaw;
      bird.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 9);
      const pecking = flying ? 0 : (1 - bird.run) * smoothstep(Math.sin(time * 3.1 + bird.seed * 3), 0.3, 0.9);
      const y =
        Math.max(terrainHeight(x, z), SEA.level) + high + 0.012 * bird.run * Math.abs(Math.sin(time * 16 + bird.seed));
      put(x, y, z, bird.yaw, 1.25, { rz: -0.55 * pecking }, parent);
      bodies.setMatrixAt(i, parent);
      for (const [k, side] of [-1, 1].entries()) {
        const swing = flying ? -1.2 : bird.run * 0.8 * Math.sin(time * 16 + bird.seed + k * Math.PI);
        put(0, 0.11, side * 0.03, 0, 1, { rz: swing }, child);
        legs.setMatrixAt(i * 2 + k, child.premultiply(parent));
        if (!flying) {
          wings.setMatrixAt(i * 2 + k, NOWHERE);
          continue;
        }
        const beat = 0.75 * Math.sin(time * 19 + bird.seed);
        put(0.02, 0.2, side * 0.05, side > 0 ? 0 : Math.PI, 1, { rx: -beat }, child);
        wings.setMatrixAt(i * 2 + k, child.premultiply(parent));
      }
    });
    for (const mesh of [bodies, legs, wings]) mesh.instanceMatrix.needsUpdate = true;
  };
}

/** The crabs round the pool: each sidles a little way, stops, and goes on; near a car it sinks into the sand. */
function createCrabs(group, random) {
  const crabs = Array.from({ length: 9 }, () => {
    const z = pool.from + random() * (pool.to - pool.from - 10);
    const d = pool.d + (random() < 0.5 ? -1 : 1) * (13.5 + random() * 3);
    return { ...onShore(z, d), yaw: random() * 6.3, seed: random() * 40, sunk: 0 };
  });
  const middle = onShore((pool.from + pool.to) / 2, pool.d);
  const mesh = instanced(group, crabBody(), crabs.length, { ...middle, radius: 52 });
  return (dt, time, player) => {
    crabs.forEach((crab, i) => {
      const near = player ? Math.hypot(player.x - crab.x, player.z - crab.z) : Infinity;
      crab.sunk = damp(crab.sunk, near < 9 ? 1 : 0, near < 9 ? 4 : 0.5, dt);
      // Out along its line and back in stops and starts.
      const t = time * 0.12 + crab.seed;
      const way = 1.5 * Math.sin(t) + 0.5 * Math.sin(t * 3.1);
      const [x, z] = [crab.x + Math.cos(crab.yaw) * way, crab.z - Math.sin(crab.yaw) * way];
      const y = terrainHeight(x, z) - 0.3 * crab.sunk + 0.008 * Math.sin(time * 11 + crab.seed);
      mesh.setMatrixAt(i, crab.sunk > 0.96 ? NOWHERE : put(x, y, z, crab.yaw, 1.15));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
}

/** How fast the turtle goes, where it sets out from and where the sea has it, metres in from the waterline. */
const TURTLE = { pace: 0.11, from: 41, to: -26, rest: 50 };

/** The old turtle, going down to the sea by a few strokes at a time; it stops and draws in while a car is near. */
function createTurtle(group) {
  const { shell, head, flipper } = turtleParts();
  const { z } = finds.turtle;
  const reach = { ...onShore(z, 8), radius: 42 };
  const shells = instanced(group, shell, 1, reach);
  const heads = instanced(group, head, 1, reach);
  const flippers = instanced(group, flipper, 4, reach);
  for (const mesh of [shells, heads, flippers]) mesh.castShadow = true;
  const state = { d: TURTLE.from - 6, shy: 0, stroke: 0, wait: 0 };
  const collider = { x: 0, z: 0, radius: 0.75 };
  const update = (dt, player) => {
    const spot = onShore(z, state.d);
    const near = player ? Math.hypot(player.x - spot.x, player.z - spot.z) : Infinity;
    state.shy = damp(state.shy, near < 11 ? 1 : 0, 1.5, dt);
    if (state.d <= TURTLE.to) {
      // Gone under. Some time later it is back up at the top of the sand, once nobody is there to see.
      state.wait += dt;
      const start = onShore(z, TURTLE.from);
      const watched = player && Math.hypot(player.x - start.x, player.z - start.z) < 90;
      if (state.wait > TURTLE.rest && !watched) Object.assign(state, { d: TURTLE.from, wait: 0 });
    } else {
      state.stroke += dt * 1.5 * (1 - state.shy);
      state.d -= TURTLE.pace * dt * (1 - state.shy) * (1 + 0.9 * Math.sin(state.stroke));
    }
    const { x } = onShore(z, state.d);
    const swim = smoothstep(state.d, -8, -22);
    const y = Math.max(terrainHeight(x, z), SEA.level - 0.2 - swim * 0.6) + 0.025 * Math.max(0, Math.sin(state.stroke));
    const lean = -Math.atan((terrainHeight(x - 1, z) - terrainHeight(x + 1, z)) / 2);
    put(x, y, z, 0, 1.15, { rz: lean }, parent);
    shells.setMatrixAt(0, parent);
    const look = (1 - state.shy) * 0.12 * Math.sin(state.stroke * 0.5);
    heads.setMatrixAt(
      0,
      put(
        0.55 - 0.26 * state.shy,
        0.2 - 0.05 * state.shy,
        0,
        look,
        1,
        { rz: 0.15 * Math.sin(state.stroke * 0.5) },
        child,
      ).premultiply(parent),
    );
    for (let k = 0; k < 4; k++) {
      const [front, side] = [k < 2, k % 2 ? 1 : -1];
      const pull = 0.45 * Math.sin(state.stroke + (front ? 0 : Math.PI)) * (1 - state.shy) - 0.5 * state.shy;
      put(front ? 0.36 : -0.42, 0.1, side * 0.36, 0, front ? 1 : 0.62, { rx: 0.12 }, child);
      // The other side's flippers are the same ones, mirrored.
      child.multiply(new THREE.Matrix4().makeRotationY(-pull * side)).scale(new THREE.Vector3(1, 1, side));
      flippers.setMatrixAt(k, child.premultiply(parent));
    }
    for (const mesh of [shells, heads, flippers]) mesh.instanceMatrix.needsUpdate = true;
    Object.assign(collider, { x, z });
    return state.d > -12;
  };
  return { update, collider, state };
}

/** A pod of dolphins that comes by now and then, three of them leaping one after another, going along the shore. */
function createDolphins(group) {
  const COUNT = 3;
  const LEAP = 2.3;
  const mesh = instanced(group, dolphinBody(), COUNT, { ...onShore(1330, -140), radius: 470 });
  const pass = { z: 0, way: 1, start: -100, next: 9, out: -118 };
  for (let i = 0; i < COUNT; i++) mesh.setMatrixAt(i, NOWHERE);
  mesh.visible = false;
  return (time, player) => {
    if (time > pass.next) {
      // In sight of whoever is on the beach, going one way and then the other.
      const at = Math.min(1640, Math.max(1010, player?.z ?? 1300));
      Object.assign(pass, { way: -pass.way, start: time, next: time + 55 + (time % 17) });
      pass.z = at - pass.way * 46;
      pass.out = -112 - (time % 9) * 3;
    }
    const since = time - pass.start;
    mesh.visible = since < 24;
    if (!mesh.visible) return;
    for (let i = 0; i < COUNT; i++) {
      const own = since - i * 0.62;
      const leap = Math.floor(own / (LEAP * 1.9));
      const t = (own - leap * LEAP * 1.9) / LEAP;
      if (own < 0 || leap > 3 || t > 1) {
        mesh.setMatrixAt(i, NOWHERE);
        continue;
      }
      const z = pass.z + pass.way * own * 4.4;
      const x = shoreAt(z) - pass.out + i * 3.4;
      // Over in a low curve, nose up, level and down again.
      const y = SEA.level - 1.15 + 2.5 * Math.sin(Math.PI * t);
      mesh.setMatrixAt(
        i,
        put(x, y, z, pass.way > 0 ? -Math.PI / 2 : Math.PI / 2, 1.15, { rz: 0.85 * Math.cos(Math.PI * t) }),
      );
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

/** Gulls gliding up and down the shore on the wind, hardly beating their wings. */
function createGulls(group) {
  const COUNT = 7;
  const mesh = gullFlock(group, COUNT);
  mesh.castShadow = false;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(BEACH.x + 60, SEA.level + 14, BEACH.z), 440);
  return time => {
    for (let i = 0; i < COUNT; i++) {
      const t = time * 0.021 + i / COUNT;
      const a = t * Math.PI * 2;
      const z = BEACH.z + 330 * Math.sin(a) + 24 * Math.sin(a * 5 + i);
      const d = 24 + 34 * Math.cos(a) + 12 * Math.sin(a * 3 + i * 2);
      const along = Math.cos(a) * 330 + 120 * Math.cos(a * 5 + i);
      const across = 34 * Math.sin(a) - 36 * Math.cos(a * 3 + i * 2);
      const y = SEA.level + 13 + 4 * Math.sin(time * 0.17 + i * 1.7) + i * 0.8;
      const bank = 0.22 * Math.sin(time * 0.31 + i * 2.1);
      mesh.setMatrixAt(i, put(shoreAt(z) - d, y, z, Math.atan2(-along, across), 1.15, { rx: bank }));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

export const buildBeachWild = (group, obstacles) => runToEnd(beachWildSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* beachWildSlices(group, obstacles) {
  const random = createRandom(7601);
  const seals = createSeals(group, obstacles, random);
  yield 'beachwild';
  const waders = createWaders(group, random);
  const crabs = createCrabs(group, random);
  yield 'beachwild';
  const turtle = createTurtle(group);
  const dolphins = createDolphins(group);
  yield 'beachwild';
  const gulls = createGulls(group);
  let time = 0;
  /** The turtle, while it is up on the sand: the car stops short of it, as of anyone. */
  const colliders = [];
  function update(dt, player = null) {
    time += dt;
    seals(time, player);
    waders(dt, time, player);
    crabs(dt, time, player);
    const ashore = turtle.update(dt, player);
    colliders.length = 0;
    if (ashore) colliders.push(turtle.collider);
    dolphins(time, player);
    gulls(time);
  }
  update(0);
  return { update, colliders, getState: () => ({ turtle: { ...turtle.state, ...turtle.collider } }) };
}
