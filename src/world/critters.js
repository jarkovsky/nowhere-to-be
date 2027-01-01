// The quieter wild animals, each with one small thing it does: storks on their nest, a heron in
// the shallows, swans on the lake, a beaver at dusk, hares in the fields, a hedgehog on a track
// at dusk, squirrels on their trunks, marmots on their boulders, a lynx on its rock, seals in the
// Lofoten bay, bats at the tunnel and butterflies over the meadow. They are never in the car's
// way: each moves off before the car could reach it. Every kind is drawn with one or two meshes,
// and only while the player is near enough to see it (see critterplaces.js for where, critterparts.js
// for what some of them look like, and wildkinds.js for when each is made). Those modelled with legs to walk on move
// as the herds do (see animals.js), and the birds and the climbers as pieces turning on each other (see
// landmarks/rainforest-troupe.js).
import * as THREE from 'three';
import { animalKit, createFlock } from './animals.js';
import { CAMP_TRAIL, LAKE, ROAD, ROCKTOWN } from './layout.js';
import { OXBOW_LEVEL, terrainHeight, waterDepth, waterLevel } from './terrain.js';
import { angleDelta, clamp, damp, lerp, smoothstep } from '../core/math.js';
import { createForestCritters } from './forestcritters.js';
import { createGorgeCritters } from './gorgecritters.js';
import { GONE, SIDES, createCreatures, spread } from './creatures.js';
import { falconLedge } from './landmarks/critterhomes.js';
import { addModel, createTroupe } from './landmarks/rainforest-troupe.js';
import { model } from './models.js';
import { BODY_HEIGHT, createHeron, createWaders, wingbeat } from './waders.js';
import { createKinds } from './wildkinds.js';
import {
  BATS,
  BEAVERS,
  BUTTERFLIES,
  FALCONS,
  HARES,
  HEDGEHOG,
  HERON,
  POND_HERON,
  LIZARDS,
  LYNX,
  MARMOTS,
  ROCK_SWANS,
  SEALS,
  rockBase,
  SQUIRRELS,
  STORKS,
  SWANS,
} from './critterplaces.js';
import {
  beaverSwimming,
  critterMaterial,
  lynxSitting,
  lynxWalking,
  rockTop,
  skerry,
  swan,
  wholeModel,
} from './critterparts.js';

/** A kind further than this from the player isn't moved or drawn. */
const DRAW_DISTANCE = 240;

const unlit = { castShadow: false, receiveShadow: false };

/** A mesh of `geometry` that casts no shadow: instanced, with room for `count`, if `count` is given. */
function makeMesh(scene, geometry, count) {
  const mesh = count
    ? new THREE.InstancedMesh(geometry, critterMaterial(geometry), count)
    : new THREE.Mesh(geometry, critterMaterial(geometry));
  Object.assign(mesh, unlit);
  mesh.visible = false;
  scene.add(mesh);
  return mesh;
}

const dummy = new THREE.Object3D();
dummy.rotation.order = 'YXZ';

/** Puts instance `i` of `mesh` at (x, y, z), turned `yaw` about the vertical, tipped `pitch` and rolled `roll`, `scale` times as big. */
function setInstance(mesh, i, x, y, z, yaw, scale = 1, pitch = 0, roll = 0) {
  dummy.position.set(x, y, z);
  dummy.rotation.set(roll, yaw, pitch);
  if (Array.isArray(scale)) dummy.scale.set(...scale);
  else dummy.scale.setScalar(scale);
  dummy.updateMatrix();
  mesh.setMatrixAt(i, dummy.matrix);
}

/** Puts a single mesh where `setInstance` would. */
function setObject(object, x, y, z, yaw, scale = 1, pitch = 0, roll = 0) {
  object.position.set(x, y, z);
  object.rotation.set(roll, yaw, pitch, 'YXZ');
  object.scale.setScalar(scale);
}

/** What a head nods about. */
const ACROSS = new THREE.Vector3(0, 0, 1);

const near = (player, place, range = DRAW_DISTANCE) => Math.hypot(player.x - place.x, player.z - place.z) < range;

/**
 * Two white storks on a nest on a pole at the edge of the upland fields. They look about, and now and then throw their
 * heads back and clatter; now and then one flies a slow circuit out over the meadow and back to the nest, where the
 * other greets it. A honk sends it off.
 */
function createStorks(scene) {
  const nest = STORKS;
  const SIZE = 1.15;
  const top = terrainHeight(nest.x, nest.z) + nest.height + 0.5;
  // The circuit is a circle through the nest, its middle `radius` metres out towards the meadow.
  const middle = { x: nest.x + nest.dx * nest.radius, y: top, z: nest.z + nest.dz * nest.radius };
  const flock = createWaders(scene, 'stork', { count: 2, middle, reach: nest.radius + 16 });
  const [stays, flies] = flock.birds;
  // Side by side on the nest, so that the one that flies goes off past the other.
  const sides = [
    { x: nest.dx * 0.55, z: nest.dz * 0.55, yaw: 0.4 },
    { x: -nest.dx * 0.55, z: -nest.dz * 0.55, yaw: 3.4 },
  ];
  /** How long one clatters, and how long the circuit's first and last stretches are, in radians, as it opens its wings and folds them. */
  const CLATTER = 3.2;
  const ENDS = 0.09;
  const state = { phase: -1, wait: 25, time: 0, clatter: 0, next: 6 };
  const position = new THREE.Vector3();

  function circuit(phase) {
    const along = -Math.cos(phase);
    const across = Math.sin(phase);
    return {
      x: middle.x + (nest.dx * along - nest.dz * across) * nest.radius,
      z: middle.z + (nest.dz * along + nest.dx * across) * nest.radius,
      y: top + BODY_HEIGHT * SIZE + 11 * Math.sin(phase / 2),
    };
  }

  function stand(bird, side, i) {
    const { time } = state;
    // Each holds its head one way for a while, then another. Clattering, both throw their heads back.
    const look = Math.max(-1, Math.min(1, Math.sin(time * (0.33 + i * 0.07) + i * 2) * 2));
    const into = state.clatter - i * 0.35;
    const clatter = smoothstep(into, 0, 0.6) * (1 - smoothstep(into, CLATTER - 1, CLATTER - 0.4));
    const yaw = side.yaw + Math.sin(time * 0.11 + i * 2) * 0.35;
    bird.stand({ x: nest.x + side.x, y: top, z: nest.z + side.z, yaw, size: SIZE, look, clatter, time });
  }

  function fly() {
    const { phase, time } = state;
    const left = Math.PI * 2 - phase;
    const here = circuit(phase);
    const ahead = circuit(phase + 0.02);
    const out = smoothstep(phase, 0, ENDS) * (1 - smoothstep(left, ENDS, 0));
    // To and from its own side of the nest.
    const home = 1 - smoothstep(Math.min(phase, left), 0, ENDS * 3);
    const [x, z] = [here.x + sides[1].x * home, here.z + sides[1].z * home];
    // Up off the nest before its wings come down, and from above it to land.
    const y = here.y + 0.8 * smoothstep(Math.min(phase, left), 0, 0.06);
    const way = Math.atan2(-(ahead.z - here.z), ahead.x - here.x);
    const yaw = way + angleDelta(way, sides[1].yaw) * (1 - out);
    // It beats its wings as it climbs, then soars on them held out, with a few beats now and then, and beats them again to land.
    const hard = Math.max(
      1 - smoothstep(phase, 0.9, 1.5),
      1 - smoothstep(left, 0.25, 0.5),
      smoothstep(Math.sin(time * 0.55), 0.8, 0.95) * 0.7,
    );
    const pitch = (0.16 * Math.cos(phase / 2) + 0.25 * (1 - smoothstep(left, 0, 0.3))) * out;
    flies.fly({ x, y, z, yaw, size: SIZE, pitch, roll: 0.26 * out, out, ...wingbeat(time * 7.5, hard) });
    position.set(x, y, z);
  }

  return {
    hearHorn(x, z) {
      if (state.phase < 0 && Math.hypot(x - nest.x, z - nest.z) < 80) state.wait = Math.min(state.wait, 1.5);
    },
    update(dt, player) {
      const close = near(player, nest, DRAW_DISTANCE + nest.radius);
      flock.show(close);
      if (!close) {
        state.phase = -1;
        return;
      }
      state.time += dt;
      state.clatter = Math.max(0, state.clatter + (state.clatter > 0 ? dt : 0));
      if (state.clatter > CLATTER) Object.assign(state, { clatter: 0, next: 22 + ((state.time * 5) % 20) });
      if (state.phase < 0) {
        state.wait -= dt;
        state.next -= dt;
        if (state.next <= 0 && state.clatter === 0) state.clatter = dt;
        if (state.wait <= 0 && state.clatter === 0) state.phase = 0;
      } else {
        // Off slowly, and slowing again to land.
        const pace = smoothstep(Math.min(state.phase, Math.PI * 2 - state.phase), -0.12, 0.3);
        state.phase += (dt * pace * Math.PI * 2) / nest.period;
        // The other greets it as it comes in.
        if (Math.PI * 2 - state.phase < 0.15 && state.clatter === 0) state.clatter = dt;
        if (state.phase >= Math.PI * 2 - 1e-3) {
          state.phase = -1;
          state.wait = 50 + ((state.time * 7) % 40);
        }
      }
      stand(stays, sides[0], 0);
      if (state.phase >= 0) fly();
      else stand(flies, sides[1], 1);
      flock.pose();
    },
    getState: () => ({
      flying: state.phase >= 0,
      phase: state.phase,
      flier: position.clone(),
      clattering: state.clatter > 0.8 && state.clatter < CLATTER - 1,
    }),
  };
}

/** A pair of swans with three cygnets in a line behind them, gliding slowly round the open water of the lake. */
function createSwans(scene) {
  const { stations, rx, rz, period } = SWANS;
  const adults = makeMesh(scene, swan(), 2);
  const cygnets = makeMesh(scene, swan(true), 3);
  const CYGNET = 0.55;
  const state = { station: 0, x: stations[0].x, z: stations[0].z, theta: 0, time: 0 };
  const lead = { x: stations[0].x, z: stations[0].z };
  /** Where the oval has the one `lag` radians behind the leader, `abreast` metres to the side, and which way it faces. */
  const oval = (lag, abreast) => {
    const a = state.theta - lag;
    const yaw = Math.atan2(-rz * Math.cos(a), -rx * Math.sin(a));
    return {
      x: state.x + rx * Math.cos(a) + Math.sin(yaw) * abreast,
      z: state.z + rz * Math.sin(a) + Math.cos(yaw) * abreast,
      yaw,
    };
  };
  return {
    hearHorn(x, z) {
      if (Math.hypot(x - lead.x, z - lead.z) > 70) return [];
      state.station =
        Math.hypot(stations[0].x - x, stations[0].z - z) > Math.hypot(stations[1].x - x, stations[1].z - z) ? 0 : 1;
      return [{ call: 'honk', x: lead.x, z: lead.z }];
    },
    update(dt, player) {
      const close = near(player, stations[0], DRAW_DISTANCE + 90);
      adults.visible = cygnets.visible = close;
      if (!close) return;
      state.time += dt;
      // Drift across to the other end of the lake when the car comes close to the swans.
      if (Math.hypot(player.x - lead.x, player.z - lead.z) < 45) {
        const far = stations.map(s => Math.hypot(s.x - player.x, s.z - player.z));
        state.station = far[0] > far[1] ? 0 : 1;
      }
      const goal = stations[state.station];
      const gap = Math.hypot(goal.x - state.x, goal.z - state.z);
      if (gap > 0.1) {
        const step = Math.min(gap, 0.9 * dt);
        state.x += ((goal.x - state.x) / gap) * step;
        state.z += ((goal.z - state.z) / gap) * step;
      }
      state.theta += (dt * Math.PI * 2) / period;
      const level = LAKE.level - 0.2;
      const bob = i => Math.sin(state.time * 0.9 + i * 1.7) * 0.02;
      [oval(0, -1), oval(0.012, 1.9)].forEach((at, i) => {
        setInstance(adults, i, at.x, level + bob(i), at.z, at.yaw, 1, 0, Math.sin(state.time * 0.7 + i) * 0.02);
        if (i === 0) [lead.x, lead.z] = [at.x, at.z];
      });
      for (let k = 0; k < 3; k++) {
        const at = oval(0.2 + k * 0.1, -0.95);
        setInstance(cygnets, k, at.x, level + 0.02 + bob(k + 2), at.z, at.yaw, CYGNET);
      }
      adults.instanceMatrix.needsUpdate = cygnets.instanceMatrix.needsUpdate = true;
      adults.computeBoundingSphere();
      cygnets.computeBoundingSphere();
    },
    getState: () => ({ station: state.station, x: lead.x, z: lead.z }),
  };
}

/**
 * A beaver that swims an oval between its lodge and its dam at dusk, dawn and through the night, a
 * V of ripple spreading out behind it. By day, or with the car close, it is under the water.
 */
function createBeaver(scene) {
  const { swim, at } = BEAVERS;
  const mesh = makeMesh(scene, beaverSwimming());
  const state = { theta: 0, time: 0, out: 0 };
  const position = new THREE.Vector3();
  const point = theta => at(swim.s + swim.along * Math.cos(theta), swim.across * Math.sin(theta));
  return {
    update(dt, player, night) {
      const close = near(player, point(0));
      mesh.visible = false;
      if (!close) return;
      state.time += dt;
      const car = Math.hypot(player.x - point(0).x, player.z - point(0).z);
      // Comes up as the light goes, and slips under again when the car is near.
      const up = smoothstep(night, 0.12, 0.3) * (car < 9 ? 0 : 1);
      state.out += (up - state.out) * Math.min(1, dt * 1.5);
      if (state.out < 0.02) return;
      state.theta += (dt * Math.PI * 2) / swim.period;
      const here = point(state.theta);
      const ahead = point(state.theta + 0.05);
      const yaw = Math.atan2(-(ahead.z - here.z), ahead.x - here.x);
      mesh.visible = true;
      setObject(mesh, here.x, OXBOW_LEVEL - 0.03 - (1 - state.out) * 0.5, here.z, yaw, 1.5);
      position.set(here.x, OXBOW_LEVEL, here.z);
    },
    getState: () => ({ out: state.out, position: position.clone() }),
  };
}

/**
 * Hares sitting up in the open ground west of the upland farm. When the car comes close each
 * bounds off in a zig-zag, stops and looks back, and later lopes home.
 */
function createHares(scene) {
  const SCALE = 1.12;
  const flock = createFlock(scene, animalKit('hare'), HARES.length, { seed: 17 });
  const animals = HARES.map((home, i) => ({
    home,
    x: home.x,
    z: home.z,
    yaw: i * 2.1,
    mode: 'sit',
    time: 0,
    away: 0,
    phase: i * 3,
    look: 0,
  }));
  return {
    hearHorn(x, z) {
      for (const hare of animals) {
        if (Math.hypot(hare.x - x, hare.z - z) > 50 || hare.mode === 'run') continue;
        Object.assign(hare, { mode: 'run', time: 0, away: Math.atan2(-(hare.z - z), hare.x - x) });
      }
    },
    update(dt, player) {
      if (!near(player, HARES[0])) {
        flock.hide();
        // Out of sight they settle back where they sit.
        for (const hare of animals) Object.assign(hare, { x: hare.home.x, z: hare.home.z, mode: 'sit' });
        return;
      }
      flock.begin(player);
      animals.forEach((hare, i) => {
        hare.phase += dt;
        const dx = hare.x - player.x;
        const dz = hare.z - player.z;
        const d = Math.hypot(dx, dz);
        const moving = Math.abs(player.speed ?? 0) > 1;
        if (hare.mode === 'sit') {
          // Sitting up, it turns its head slowly after the car.
          if (d < 40) hare.yaw += angleDelta(hare.yaw, Math.atan2(dz, -dx)) * Math.min(1, dt * 1.5);
          if ((d < 15 && moving) || d < 6) {
            hare.mode = 'run';
            hare.time = 0;
            hare.away = Math.atan2(-dz, dx);
          }
        } else if (hare.mode === 'run') {
          hare.time += dt;
          // Bounds along, changing sides every few strides.
          const zig = Math.floor(hare.time / 0.55) % 2 ? 0.75 : -0.75;
          const heading = hare.away + zig;
          hare.yaw += angleDelta(hare.yaw, heading) * Math.min(1, dt * 9);
          const speed = hare.time < 3.4 ? 7.5 : 0;
          const ex = hare.x + Math.cos(hare.yaw) * speed * dt;
          const ez = hare.z - Math.sin(hare.yaw) * speed * dt;
          if (waterDepth(ex, ez) === 0 && Math.hypot(ex - hare.home.x, ez - hare.home.z) < 55)
            [hare.x, hare.z] = [ex, ez];
          else hare.away += 1.2;
          if (hare.time >= 3.4) {
            hare.mode = 'wait';
            hare.time = 0;
          }
        } else if (hare.mode === 'wait') {
          // Stopped, upright, and looking back at the car; home once it is well away.
          hare.yaw += angleDelta(hare.yaw, Math.atan2(dz, -dx)) * Math.min(1, dt * 2);
          hare.time += dt;
          if (d > 45 && hare.time > 8) hare.mode = 'back';
          if (d < 14 && moving) {
            hare.mode = 'run';
            hare.time = 0;
            hare.away = Math.atan2(-dz, dx);
          }
        } else {
          const hx = hare.home.x - hare.x;
          const hz = hare.home.z - hare.z;
          const left = Math.hypot(hx, hz);
          hare.yaw += angleDelta(hare.yaw, Math.atan2(-hz, hx)) * Math.min(1, dt * 3);
          const step = Math.min(left, 2.4 * dt);
          hare.x += (hx / left) * step;
          hare.z += (hz / left) * step;
          if (left < 0.5) hare.mode = 'sit';
          if (d < 12 && moving) {
            hare.mode = 'run';
            hare.time = 0;
            hare.away = Math.atan2(-dz, dx);
          }
        }
        const running = hare.mode === 'run' && hare.time < 3.4;
        const upright = hare.mode === 'sit' || hare.mode === 'wait';
        // Stretched out level as it bounds away, less so as it lopes home, and upright, ears up, when it sits: then it
        // breathes, and turns its head after the car sooner than the rest of it.
        const pitch = running ? -0.62 : upright ? Math.sin(hare.phase * 2.2) * 0.012 : -0.5;
        const look = upright && d < 60 ? clamp(angleDelta(hare.yaw, Math.atan2(dz, -dx)), -0.9, 0.9) : 0;
        hare.look += (look - hare.look) * Math.min(1, dt * 4);
        flock.place(
          i,
          {
            x: hare.x,
            z: hare.z,
            heading: hare.yaw,
            scale: SCALE,
            pitch,
            look: hare.look,
            nod: upright ? 0 : pitch * 0.55,
            steady: true,
          },
          dt,
        );
      });
      flock.end();
    },
    getState: () => animals.map(({ x, z, mode, yaw }) => ({ x, z, mode, yaw })),
  };
}

/**
 * A hedgehog that trundles across the orchard track at dusk, now and then. It is small: a car
 * passes over it. It rolls up into a ball while the car is near and unrolls after it has gone.
 */
function createHedgehog(scene) {
  // 0.9 m long, which is over three times as large as life: small children look for it from a car.
  const SCALE = 1.05;
  const ball = wholeModel('hedgehogball');
  const flock = createFlock(scene, animalKit('hedgehog'), 1, { seed: 29 });
  const curled = makeMesh(scene, ball);
  curled.castShadow = true;
  const { x, z, dx, dz, reach } = HEDGEHOG;
  const state = { mode: 'wait', wait: 8, u: 0, way: 1, calm: 0, curl: 0, time: 0 };
  const position = new THREE.Vector3();
  return {
    hearHorn(x, z) {
      if (state.mode === 'cross' && Math.hypot(position.x - x, position.z - z) < 40) state.calm = 3;
    },
    update(dt, player, night) {
      flock.hide();
      curled.visible = false;
      if (!near(player, HEDGEHOG)) return;
      state.time += dt;
      const dusk = night > 0.2;
      const car = Math.hypot(player.x - position.x, player.z - position.z);
      if (state.mode === 'wait') {
        state.wait -= dt;
        if (state.wait > 0 || !dusk) return;
        Object.assign(state, { mode: 'cross', u: -state.way * reach });
      }
      // Rolled into a ball while the car is near, and a moment after.
      state.calm = car < 14 ? 2.5 : Math.max(0, state.calm - dt);
      const hides = state.calm > 0;
      // It tucks itself in and rolls up in a moment, and takes its time to put its nose out again.
      state.curl = clamp(state.curl + (hides ? 3.2 : -1.1) * dt, 0, 1);
      if (state.curl === 0) state.u += state.way * 0.45 * dt;
      if (Math.abs(state.u) >= reach || (!dusk && !hides && night < 0.08)) {
        Object.assign(state, { mode: 'wait', wait: 45 + ((state.time * 11) % 40), way: -state.way });
        return;
      }
      const px = x - dz * state.u;
      const pz = z + dx * state.u;
      position.set(px, terrainHeight(px, pz), pz);
      // Facing the way it is going, across the track.
      const yaw = Math.atan2(-dx * state.way, -dz * state.way);
      const sink = smoothstep(Math.abs(state.u), reach - 1.5, reach);
      const { curl } = state;
      if (curl < 0.5) {
        const at = { x: px, z: pz, heading: yaw, scale: SCALE, nod: 0.25 + curl, drop: curl * 0.12 + sink * 0.4 };
        // Nosing about as it goes.
        at.look = Math.sin(state.time * 1.7) * 0.3 * (1 - curl);
        at.steady = true;
        flock.begin(player);
        flock.place(0, at, dt);
        flock.end();
      } else {
        curled.visible = true;
        setObject(curled, px, position.y - sink * 0.4, pz, yaw, SCALE * (0.86 + 0.14 * smoothstep(curl, 0.5, 0.9)));
        // It breathes in there.
        curled.scale.y *= 1 + Math.sin(state.time * 2.4) * 0.012;
      }
    },
    getState: () => ({ mode: state.mode, curled: state.calm > 0, position: position.clone() }),
  };
}

/** How far the surface of a squirrel's tree is from its middle, `h` metres up: what squirrelTree in critterparts.js draws. */
const trunkAt = h => lerp(0.43, 0.36, clamp((h - 1) / 5.4, 0, 1));

/**
 * A red squirrel on each of two tree trunks. When the car comes near it spirals up round the trunk,
 * keeping the trunk between itself and the car, and comes back down, head first, once the car has gone.
 */
function createSquirrels(scene) {
  // 0.85 m from nose to rump, which is over three times as large as life: small children look for it from a car.
  const SCALE = 1.35;
  const animals = SQUIRRELS.map((tree, i) => {
    // It sits on the side of the trunk the track is on, where it can be seen from the car.
    const way = i === 0 ? ROAD : CAMP_TRAIL;
    const near = way.nearest(tree.x, tree.z);
    const face = Math.atan2(near.sample.z - tree.z, near.sample.x - tree.x);
    const group = new THREE.Group();
    group.name = 'squirrel';
    const troupe = createTroupe(group, { x: tree.x, y: terrainHeight(tree.x, tree.z), z: tree.z });
    // The bark it is on, which is the ground to it: up the trunk is ahead, and out from it is up.
    const bark = troupe.add(null, [0, 0, 0]);
    const pieces = addModel(troupe, 'squirrel', bark, { turn: -Math.PI / 2 });
    pieces.body.size.setScalar(SCALE);
    const mesh = troupe.done(7);
    mesh.visible = false;
    return {
      tree,
      face,
      a: face,
      h: 1.8,
      alarm: 0,
      time: i * 3.1,
      group,
      troupe,
      mesh,
      bark,
      pieces,
      way: 0,
      pace: 0,
      stride: 0,
    };
  });
  for (const { group } of animals) scene.add(group);

  /** Puts the squirrel where it is on its trunk, `up` and `round` metres a second. */
  function settle(animal, dt, up, round) {
    const { bark, pieces, time } = animal;
    const { body, head, tail } = pieces;
    const r = trunkAt(animal.h);
    bark.at.set(Math.cos(animal.a) * r, animal.h + 0.3, Math.sin(animal.a) * r);
    // Its belly to the trunk.
    bark.turn.set(0, Math.atan2(Math.sin(animal.a), -Math.cos(animal.a)), Math.PI / 2);
    const speed = Math.hypot(up, round);
    animal.pace = damp(animal.pace, Math.min(1, speed / 0.8), 12, dt);
    // Headed the way it runs, and head up again a while after it has stopped.
    const heading =
      speed > 0.12 ? Math.atan2(round, up) : Math.abs(animal.way) < 1.9 || Math.sin(time * 0.4) > 0.6 ? 0 : animal.way;
    animal.way += clamp(angleDelta(animal.way, heading), -7 * dt, 7 * dt);
    animal.stride += (speed * dt * Math.PI * 2) / 0.55;
    const { pace, stride } = animal;
    const still = 1 - pace;
    // It bounds: its fore feet reach out as its hind feet push, its back arching between.
    const bound = Math.sin(stride) * 0.6 * pace;
    body.at.y = Math.max(0, Math.cos(stride)) * 0.05 * pace;
    body.turn.set(0, animal.way, bound * 0.1);
    for (const side of ['l', 'r']) {
      const lag = side === 'l' ? 0 : 0.35;
      pieces[`leg.f${side}`].turn.z = Math.sin(stride + lag) * 0.6 * pace;
      pieces[`leg.r${side}`].turn.z = -Math.sin(stride + lag - 0.5) * 0.6 * pace;
    }
    // Still, it looks about in jerks with its head raised off the bark, and flicks its tail.
    const jerk = Math.round(Math.sin(time * 0.9) * 1.4) * 0.6;
    animal.look = damp(animal.look ?? 0, jerk * still, 16, dt);
    head.turn.set(0, animal.look, 0.4 * still);
    const since = time % 4.3;
    const flick = since < 0.9 ? Math.sin(since * 21) * (0.9 - since) * 0.45 : 0;
    tail.turn.set(0, Math.sin(stride * 0.5) * 0.25 * pace, flick * still - 0.75 * pace);
    animal.troupe.pose();
  }

  return {
    hearHorn(x, z) {
      for (const animal of animals) if (Math.hypot(animal.tree.x - x, animal.tree.z - z) < 40) animal.alarm = 6;
    },
    update(dt, player) {
      animals.forEach((animal, i) => {
        const { tree } = animal;
        animal.mesh.visible = near(player, tree, 200);
        if (!animal.mesh.visible) return;
        animal.time += dt;
        const dx = tree.x - player.x;
        const dz = tree.z - player.z;
        const d = Math.hypot(dx, dz);
        const moving = Math.abs(player.speed ?? 0) > 1;
        if ((d < 20 && moving) || d < 9) animal.alarm = 6;
        else animal.alarm = Math.max(0, animal.alarm - dt);
        // Away from the car: round the far side of the trunk and up.
        const hide = Math.atan2(dz, dx);
        const peek = animal.face + Math.round(Math.sin(animal.time * 0.21) * 1.5) * 0.4;
        const aimA = animal.alarm > 0 ? hide : peek;
        const aimH = animal.alarm > 0 ? 4.8 : 1.8 + (Math.sin(animal.time * 0.5 + i) > 0.6 ? 0.5 : 0);
        const turn = clamp(angleDelta(animal.a, aimA), -2.4 * dt, 2.4 * dt);
        animal.a += turn;
        // Rises as it goes round, so the way up is a spiral.
        const rate = animal.alarm > 0 ? 2 : 1;
        const climb = clamp(aimH - animal.h, -rate * dt, rate * dt);
        animal.h += climb;
        if (dt > 0) settle(animal, dt, climb / dt, (turn * trunkAt(animal.h)) / dt);
      });
    },
    getState: () => animals.map(({ a, h, alarm }) => ({ a, h, alarm: alarm > 0 })),
  };
}

/**
 * Marmots standing up on their boulders on the bench beside the summit track, to look about. They drop on all
 * fours and are down out of sight when the car comes near, and put their heads up again once it has gone.
 */
function createMarmots(scene) {
  const SCALE = 1.15;
  const middle = { x: 0, y: 0, z: 0 };
  for (const den of MARMOTS) {
    middle.x += den.x / MARMOTS.length;
    middle.y += terrainHeight(den.x, den.z) / MARMOTS.length;
    middle.z += den.z / MARMOTS.length;
  }
  const group = new THREE.Group();
  group.name = 'marmots';
  const troupe = createTroupe(group, middle);
  const animals = MARMOTS.map((den, i) => ({
    den,
    top: rockBase(den) + rockTop(den.seed, den.size, { moss: 0.3 }),
    pieces: addModel(troupe, 'marmot', null, { turn: -Math.PI / 2 }),
    yaw: i * 2,
    look: 0,
    up: 1,
    alarm: 0,
    time: i * 5,
  }));
  for (const { pieces } of animals) pieces.body.size.setScalar(SCALE);
  const mesh = troupe.done(Math.max(...MARMOTS.map(den => Math.hypot(den.x - middle.x, den.z - middle.z))) + 8);
  mesh.visible = false;
  scene.add(group);
  return {
    hearHorn(x, z) {
      for (const animal of animals) if (Math.hypot(animal.den.x - x, animal.den.z - z) < 70) animal.alarm = 5;
    },
    update(dt, player) {
      mesh.visible = near(player, MARMOTS[0], 220);
      if (!mesh.visible) return;
      animals.forEach((animal, i) => {
        const { den, pieces } = animal;
        animal.time += dt;
        const { time } = animal;
        const dx = den.x - player.x;
        const dz = den.z - player.z;
        const d = Math.hypot(dx, dz);
        const moving = Math.abs(player.speed ?? 0) > 1;
        if ((d < 24 && moving) || d < 10) animal.alarm = 5;
        else animal.alarm = Math.max(0, animal.alarm - dt);
        // Down fast, up slowly, and a quick look round before the whole of it is out.
        const aim = animal.alarm > 0 ? 0 : 1;
        animal.up += Math.max(-4 * dt, Math.min(0.7 * dt, aim - animal.up));
        // Standing, it watches the car, its head first; otherwise it looks one way, then another.
        const gap = d < 70 ? angleDelta(animal.yaw, Math.atan2(dz, -dx)) : 0;
        animal.yaw += gap * Math.min(1, dt * 1.2);
        const about = d < 70 ? gap : Math.round(Math.sin(time * 0.5 + i * 2) * 1.5) * 0.7;
        animal.look = damp(animal.look, clamp(about, -1.2, 1.2), 7, dt);
        const down = 1 - animal.up;
        const { body, head, tail } = pieces;
        body.at.set(
          den.x - middle.x,
          animal.top - middle.y - 0.05 - smoothstep(down, 0.2, 1) * 1.35 * SCALE,
          den.z - middle.z,
        );
        // Forward on to its fore feet as it goes, and up on its haunches again. It sways a little as it stands.
        const tip = smoothstep(down, 0, 0.55);
        body.turn.set(0, animal.yaw, -1.05 * tip + Math.sin(time * 1.9) * 0.015);
        head.turn.set(0, animal.look * (1 - tip), 0.7 * tip);
        for (const [side, way] of [
          ['l', 1],
          ['r', -1],
        ])
          pieces[`leg.f${side}`].turn.set(
            0,
            0,
            0.9 * tip + Math.max(0, Math.sin(time * 0.37 + i)) ** 8 * Math.sin(time * 9 + way) * 0.15,
          );
        tail.turn.set(0, Math.sin(time * 1.3) * 0.15, 0.5 * tip);
      });
      troupe.pose();
    },
    getState: () => animals.map(({ up, alarm }) => ({ up, alarm: alarm > 0 })),
  };
}

/**
 * A lynx sitting on a rock on the crag's slope, watching the car. It is seldom seen: when the car
 * comes close it slips off, low to the ground, and is gone, and it is back on its rock by the time
 * the car comes again.
 */
function createLynx(scene) {
  const SCALE = 1.35;
  const sitting = makeMesh(scene, lynxSitting());
  const walking = makeMesh(scene, lynxWalking());
  const top = rockBase(LYNX) - terrainHeight(LYNX.x, LYNX.z) + rockTop(LYNX.seed, LYNX.size, { moss: 0.5 });
  const state = { mode: 'sit', yaw: 2.5, x: LYNX.x, z: LYNX.z, away: 0, time: 0, gone: 0 };
  const position = new THREE.Vector3();
  return {
    hearHorn(x, z) {
      if (state.mode === 'sit' && Math.hypot(LYNX.x - x, LYNX.z - z) < 45) {
        Object.assign(state, { mode: 'leave', away: Math.atan2(-(LYNX.z - z), LYNX.x - x), time: 0 });
      }
    },
    update(dt, player) {
      const close = near(player, LYNX, 260);
      sitting.visible = walking.visible = false;
      if (!close) {
        Object.assign(state, { mode: 'sit', x: LYNX.x, z: LYNX.z });
        return;
      }
      state.time += dt;
      const dx = LYNX.x - player.x;
      const dz = LYNX.z - player.z;
      const d = Math.hypot(dx, dz);
      const moving = Math.abs(player.speed ?? 0) > 1;
      if (state.mode === 'sit') {
        // It turns its head, and the whole of it, after the car.
        state.yaw += angleDelta(state.yaw, d < 90 ? Math.atan2(dz, -dx) : state.yaw) * Math.min(1, dt * 0.8);
        if ((d < 22 && moving) || d < 11) {
          Object.assign(state, { mode: 'leave', away: Math.atan2(-dz, dx), time: 0 });
        }
        setObject(sitting, LYNX.x, terrainHeight(LYNX.x, LYNX.z) + top - 0.05, LYNX.z, state.yaw, SCALE);
        sitting.visible = true;
        position.set(LYNX.x, terrainHeight(LYNX.x, LYNX.z) + top, LYNX.z);
      } else if (state.mode === 'leave') {
        // Down off the rock and away, low, as a cat goes.
        state.yaw += angleDelta(state.yaw, state.away) * Math.min(1, dt * 4);
        const step = Math.min(3.4, 1 + state.time * 3) * dt;
        const x = state.x + Math.cos(state.yaw) * step;
        const z = state.z - Math.sin(state.yaw) * step;
        if (waterDepth(x, z) === 0) [state.x, state.z] = [x, z];
        const lift = Math.max(0, top - 0.05 - state.time * 2.5);
        const gait = Math.abs(Math.sin(state.time * 7)) * 0.05;
        setObject(walking, state.x, terrainHeight(state.x, state.z) + lift + gait, state.z, state.yaw, SCALE);
        walking.visible = true;
        position.set(state.x, terrainHeight(state.x, state.z), state.z);
        if (state.time > 9) Object.assign(state, { mode: 'gone', time: 0 });
      } else {
        // Out of sight until the car has been gone a good while, then back on its rock.
        if (d > 80) state.time += dt;
        else state.time = 0;
        if (state.time > 40) Object.assign(state, { mode: 'sit', x: LYNX.x, z: LYNX.z, time: 0 });
      }
    },
    getState: () => ({ mode: state.mode, position: position.clone() }),
  };
}

/**
 * Seals hauled out on a skerry in the bay, lifting their heads now and then to look about, and one
 * or two in the water beside it with only their heads showing. They slip into the sea when the car
 * comes down to the beach, and are up again after.
 */
function createSeals(scene) {
  const SIZE = 1.35;
  const WATER = 2;
  const level = waterLevel(SEALS.x, SEALS.z);
  // The flat of the rock, a little lower than the highest of it.
  const top = terrainHeight(SEALS.x, SEALS.z) + skerry().boundingBox.max.y - 0.1;
  const lying = [
    { x: 1.1, z: 1.75, yaw: -0.2, phase: 0 },
    { x: 0.9, z: 0.3, yaw: 3.25, phase: 3 },
    { x: 1, z: -1.15, yaw: 0.15, phase: 6 },
  ].map(seal => ({ ...seal, slip: 0, lift: 0 }));
  const swimmers = [
    { x: 5.9, z: 3.2, phase: 1, dive: 0, yaw: 3.6 },
    { x: -4.4, z: -3.4, phase: 4, dive: 0, yaw: 0.7 },
  ];
  const middle = { x: SEALS.x, y: level, z: SEALS.z };
  const seals = createCreatures(scene, 'greyseal', lying.length + WATER, { middle, reach: 12 });
  const state = { time: 0, alarm: 0 };
  return {
    hearHorn(x, z) {
      if (Math.hypot(SEALS.x - x, SEALS.z - z) < 70) state.alarm = 6;
    },
    update(dt, player) {
      const close = near(player, SEALS, 230);
      seals.show(close);
      if (!close) return;
      state.time += dt;
      const { time } = state;
      const d = Math.hypot(SEALS.x - player.x, SEALS.z - player.z);
      const moving = Math.abs(player.speed ?? 0) > 1;
      if ((d < 30 && moving) || d < 14) state.alarm = 6;
      else state.alarm = Math.max(0, state.alarm - dt);
      lying.forEach((seal, i) => {
        // One at a time slides off the rock, and climbs back later.
        const gone = state.alarm > 0 && state.alarm > 6 - 1 - i * 0.8 ? 1 : state.alarm > 0 ? 1 : 0;
        seal.slip += Math.max(-0.2 * dt, Math.min(0.5 * dt, gone - seal.slip));
        // Every so often the head comes up, turns, and goes down again.
        const cycle = (time + seal.phase * 3) % 14;
        const raised = cycle < 4 ? Math.sin((cycle / 4) * Math.PI) : 0;
        seal.lift += (raised - seal.lift) * Math.min(1, dt * 3);
        const { head, tail, ...rest } = seals.all[i];
        const moves = seal.slip > 0.02 && seal.slip < 0.98 ? 1 : 0;
        // Along the rock to its edge, and over that into the water.
        const on = seal.slip * 5;
        const down = smoothstep(seal.slip, 0.35, 1);
        seals.put(i, {
          x: SEALS.x + seal.x + Math.cos(seal.yaw) * on,
          y: top - down * 2.6,
          z: SEALS.z + seal.z - Math.sin(seal.yaw) * on,
          yaw: seal.yaw,
          size: SIZE,
          // Head first, humping along on its belly.
          pitch: -0.6 * Math.sin(Math.PI * down) + moves * 0.05 * Math.sin(time * 7),
        });
        head.turn.set(0, seal.lift * 0.7 * Math.sin(time * 0.6 + i), -0.2 + seal.lift * 0.55 + seal.slip * 0.3);
        // Both ends up at once, as they lie when they are at ease; and now and then a flipper scratches.
        tail.turn.z = -0.3 * seal.lift + moves * 0.25 * Math.sin(time * 7 + 1);
        for (const [side, way] of SIDES) {
          const scratch = smoothstep(Math.sin(time * 0.21 + i * 2 + way), 0.9, 0.97) * Math.sin(time * 11) * 0.25;
          rest[`flipper.${side}`].turn.set(way * scratch, 0, moves * 0.5 * Math.sin(time * 7 + 2));
        }
      });
      swimmers.forEach((seal, j) => {
        const cycle = (time + seal.phase * 5) % 22;
        // Heads show, bob, and go under for a few seconds now and then, or all the while the car is near.
        const under = state.alarm > 0 || cycle > 17 ? 1 : 0;
        seal.dive += Math.max(-0.5 * dt, Math.min(1.2 * dt, under - seal.dive));
        const yaw = seal.yaw + Math.sin(time * 0.2 + j) * 0.4;
        const bob = Math.sin(time * 1.3 + seal.phase) * 0.05;
        // It lies in the water with its tail down a little, and only its head is out.
        seals.put(lying.length + j, {
          x: SEALS.x + seal.x - Math.cos(yaw) * 1.25,
          y: level - 1.03 + bob - seal.dive * 0.55,
          z: SEALS.z + seal.z + Math.sin(yaw) * 1.25,
          yaw,
          size: SIZE,
          pitch: 0.25 - 0.3 * seal.dive,
        });
        const { head, tail } = seals.all[lying.length + j];
        head.turn.set(0, 0.5 * Math.sin(time * 0.37 + j * 2), -0.22 + 0.2 * seal.dive);
        tail.turn.set(0, 0.3 * Math.sin(time * 2.2 + j), 0);
      });
      seals.pose();
    },
    getState: () => ({
      slipped: lying.map(seal => seal.slip),
      raised: lying.map(seal => seal.lift),
      under: swimmers.map(seal => seal.dive),
      alarm: state.alarm > 0,
    }),
  };
}

/** Bats flitting in and out round the mouths of the tunnel in the dusk, and through the night. */
function createBats(scene) {
  const COUNT = 5;
  const SIZE = 1.3;
  const flitting = Array.from({ length: COUNT }, (_, i) => ({
    mouth: BATS[i % 2],
    radius: 4 + (i % 3) * 2.2,
    height: 3 + (i % 4) * 1.1,
    speed: (i % 2 ? -1 : 1) * (1.5 + (i % 3) * 0.35),
    phase: i * 1.7,
  }));
  const ground = BATS.map(({ x, z }) => terrainHeight(x, z));
  const middle = {
    x: (BATS[0].x + BATS[1].x) / 2,
    y: (ground[0] + ground[1]) / 2 + 5,
    z: (BATS[0].z + BATS[1].z) / 2,
  };
  const reach = Math.hypot(BATS[0].x - middle.x, BATS[0].z - middle.z) + 16;
  const bats = createCreatures(scene, 'bat', COUNT, { middle, reach, high: 0.5 });
  let time = 0;
  return {
    update(dt, player, night) {
      const close = near(player, BATS[0], 200);
      const show = smoothstep(night, 0.15, 0.35);
      bats.show(close && show > 0);
      if (!bats.mesh.visible) return;
      time += dt;
      flitting.forEach((bat, i) => {
        // Round the mouth, jinking about as bats do.
        const a = bat.phase + time * bat.speed + Math.sin(time * 1.3 + i) * 0.7;
        const r = bat.radius + Math.sin(time * 0.9 + i * 2) * 1.6;
        const beat = time * 15 + i;
        bats.put(i, {
          x: bat.mouth.x + Math.cos(a) * r,
          y: ground[i % 2] + bat.height + Math.sin(time * 2.1 + i) * 1.2 - Math.sin(beat) * 0.05,
          z: bat.mouth.z + Math.sin(a) * r,
          yaw: Math.atan2(-Math.cos(a) * Math.sign(bat.speed), -Math.sin(a) * Math.sign(bat.speed)),
          size: Math.max(GONE, show * SIZE),
          pitch: Math.cos(time * 2.1 + i) * 0.25,
          roll: 0.3 * Math.sign(bat.speed) + Math.sin(time * 3 + i) * 0.4,
        });
        spread(bats.all[i], 0.25 + 0.85 * Math.sin(beat));
      });
      bats.pose();
    },
    getState: () => ({ shown: bats.mesh.visible }),
  };
}

/** A handful of butterflies drifting over the wildflowers of the meadow by day. */
function createButterflies(scene) {
  const SIZE = 1.1;
  const colors = ['#f2d24a', '#f4f0e4', '#e8873a', '#7aa0e0', '#f2d24a', '#f4f0e4', '#d66a78', '#e8873a'];
  const middle = { ...BUTTERFLIES, y: terrainHeight(BUTTERFLIES.x, BUTTERFLIES.z) + 2 };
  const butterflies = createCreatures(scene, 'butterfly', colors.length, {
    middle,
    reach: BUTTERFLIES.radius + 6,
    high: 0.3,
    // White in the model, its hind wings a little darker, and each painted a colour of its own.
    look: i => ({
      paints: [
        ['#ffffff', colors[i]],
        ['#dedede', `#${new THREE.Color(colors[i]).multiplyScalar(0.74).getHexString()}`],
      ],
    }),
  });
  const flies = colors.map((_, i) => ({
    a: i * 1.9,
    b: 0.11 + (i % 4) * 0.03,
    c: 0.17 + (i % 3) * 0.05,
    r: 4 + (i % 5) * 1.5,
    h: 1.4 + (i % 3) * 0.5,
  }));
  let time = 0;
  return {
    update(dt, player, night) {
      const day = 1 - smoothstep(night, 0.15, 0.4);
      butterflies.show(near(player, BUTTERFLIES, 120) && day > 0);
      if (!butterflies.mesh.visible) return;
      time += dt;
      flies.forEach((fly, i) => {
        const t = time + fly.a * 10;
        const x = BUTTERFLIES.x + Math.sin(t * fly.b + fly.a) * fly.r + Math.sin(t * 0.9) * 0.6;
        const z = BUTTERFLIES.z + Math.cos(t * fly.c + fly.a * 2) * fly.r + Math.cos(t * 1.1) * 0.6;
        const ahead = Math.cos(t * fly.b + fly.a) * fly.b * fly.r;
        const side = -Math.sin(t * fly.c + fly.a * 2) * fly.c * fly.r;
        // A few beats, each a hop up through the air, and then a moment on spread wings.
        const beat = time * 13 + i * 2;
        const hard = 0.25 + 0.75 * smoothstep(Math.sin(time * 1.1 + i * 1.7), -0.5, 0.1);
        butterflies.put(i, {
          x,
          y: terrainHeight(x, z) + fly.h + Math.sin(t * 1.7) * 0.25 - Math.sin(beat) * 0.05 * hard,
          z,
          yaw: Math.atan2(-side, ahead),
          size: Math.max(GONE, day * SIZE),
          pitch: 0.2,
          roll: Math.sin(t * 1.3) * 0.25,
        });
        spread(butterflies.all[i], 0.35 + (0.3 + 0.8 * Math.sin(beat)) * hard);
      });
      butterflies.pose();
    },
    getState: () => ({ shown: butterflies.mesh.visible }),
  };
}

/**
 * The swans on the rock town's lake: a pair and their three cygnets glide round a slow oval on the
 * water off the south-east shore, and keep well away from the jetty and the line across to the far shore.
 */
function createLakeSwans(scene) {
  const { x, z, rx, rz, period } = ROCK_SWANS;
  const adults = makeMesh(scene, swan(), 2);
  const cygnets = makeMesh(scene, swan(true), 3);
  const CYGNET = 0.55;
  const state = { theta: 0, time: 0 };
  const lead = { x, z };
  /** Where the oval has the one `lag` radians behind the leader, `abreast` metres to the side, and which way it faces. */
  const oval = (lag, abreast) => {
    const a = state.theta - lag;
    const yaw = Math.atan2(-rz * Math.cos(a), -rx * Math.sin(a));
    return {
      x: x + rx * Math.cos(a) + Math.sin(yaw) * abreast,
      z: z + rz * Math.sin(a) + Math.cos(yaw) * abreast,
      yaw,
    };
  };
  return {
    hearHorn(hx, hz) {
      return Math.hypot(hx - lead.x, hz - lead.z) < 70 ? ['honk'] : [];
    },
    update(dt, player) {
      const close = near(player, ROCK_SWANS, 150);
      adults.visible = cygnets.visible = close;
      if (!close) return;
      state.time += dt;
      state.theta += (dt * Math.PI * 2) / period;
      const level = ROCKTOWN.level - 0.2;
      const bob = i => Math.sin(state.time * 0.9 + i * 1.7) * 0.02;
      [oval(0, -1), oval(0.012, 1.9)].forEach((at, i) => {
        setInstance(adults, i, at.x, level + bob(i), at.z, at.yaw, 1, 0, Math.sin(state.time * 0.7 + i) * 0.02);
        if (i === 0) [lead.x, lead.z] = [at.x, at.z];
      });
      for (let k = 0; k < 3; k++) {
        const at = oval(0.2 + k * 0.1, -0.95);
        setInstance(cygnets, k, at.x, level + 0.02 + bob(k + 2), at.z, at.yaw, CYGNET);
      }
      adults.instanceMatrix.needsUpdate = cygnets.instanceMatrix.needsUpdate = true;
      adults.computeBoundingSphere();
      cygnets.computeBoundingSphere();
    },
    getState: () => ({ x: lead.x, z: lead.z }),
  };
}

/** Two falcons circling high over the scarp by the falls, banking into the turn, one round a wider circle than the other. */
function createFalcons(scene) {
  const SIZE = 1.9;
  const SAT = 1.6;
  /** How far up its body is tipped as it sits. */
  const UPRIGHT = 0.85;
  const { circles } = FALCONS;
  const ledge = falconLedge();
  const middle = { x: FALCONS.x, y: (circles[0].height + ledge.y) / 2, z: FALCONS.z };
  const falcons = createCreatures(scene, 'falcon', circles.length + 1, { middle, reach: 75, high: 1 });
  const state = { time: 0, at: circles.map(() => ({ x: 0, z: 0 })) };
  for (const { fold, feet } of falcons.all.slice(0, -1)) for (const piece of [fold, feet]) piece.size.setScalar(GONE);
  const sitter = falcons.all.at(-1);
  for (const [side] of SIDES) sitter[`wing.${side}`].size.setScalar(GONE);
  sitter.feet.turn.z = -UPRIGHT;
  // On its stone beside the nest, looking out from the face.
  const stone = model('falconledge').node('perch').modelPosition;
  const [sin, cos] = [Math.sin(ledge.out), Math.cos(ledge.out)];
  const perch = {
    // A building is set down with its back to where its file has its front.
    x: ledge.x - stone.x * cos - stone.z * sin,
    y: ledge.y + stone.y + 0.3 * SAT,
    z: ledge.z + stone.x * sin - stone.z * cos,
    yaw: ledge.out - Math.PI / 2 + 0.3,
    size: SAT,
    pitch: UPRIGHT,
  };
  /** The upright as its body has it, and how its head is turned about that and back level. */
  const upright = new THREE.Vector3(Math.sin(UPRIGHT), Math.cos(UPRIGHT), 0);
  const [round, level] = [new THREE.Quaternion(), new THREE.Quaternion()];
  return {
    update(dt, player) {
      const close = near(player, FALCONS, 260);
      falcons.show(close);
      if (!close) return;
      state.time += dt;
      const { time } = state;
      circles.forEach((circle, i) => {
        const a = (time * Math.PI * 2) / circle.period + circle.phase;
        const x = FALCONS.x + Math.cos(a) * circle.radius;
        const z = FALCONS.z + Math.sin(a) * circle.radius;
        state.at[i] = { x, z };
        // Flying round the circle clockwise seen from above: its heading is the circle's tangent, and it leans in.
        const y = circle.height + Math.sin(time * 0.35 + i * 2) * 1.4;
        falcons.put(i, { x, y, z, yaw: Math.atan2(-Math.cos(a), -Math.sin(a)), size: SIZE, roll: 0.3 });
        // It soars, and every few seconds puts in a handful of quick stiff beats.
        const hard = smoothstep(Math.sin(time * 0.55 + i * 2.6), 0.6, 0.8);
        const beat = time * 15;
        spread(falcons.all[i], 0.07 + 0.38 * hard * Math.sin(beat), -0.05 + 0.3 * hard * Math.sin(beat - 0.9));
        falcons.all[i].head.turn.set(0, -0.35 - 0.25 * Math.sin(time * 0.4 + i), -0.15);
        falcons.all[i].tail.turn.set(0.2 * Math.sin(time * 0.7 + i), 0, 0);
      });
      // The one on the ledge looks out one way for a while, then another, quickly, and bobs its head to see better.
      const look = clamp(Math.sin(time * 0.45) * 3 + Math.sin(time * 0.17) * 2, -1, 1) * 0.9;
      const bob = smoothstep(Math.sin(time * 0.31), 0.9, 0.97) * Math.sin(time * 9) * 0.12;
      falcons.put(circles.length, perch);
      level.setFromAxisAngle(ACROSS, bob - UPRIGHT);
      sitter.head.turn.setFromQuaternion(round.setFromAxisAngle(upright, look).multiply(level));
      falcons.pose();
    },
    getState: () => ({ shown: falcons.mesh.visible, at: state.at }),
  };
}

/**
 * Two lizards, each on a flat stone beside the lookout's track, lying in the sun. When a car comes within
 * eight metres one slips off the stone and into the heather, and it is back on it once the car has gone.
 */
function createLizards(scene) {
  // 0.8 m long, which is over three times as large as life: small children look for them from a car.
  const SIZE = 0.85;
  const [first, last] = [LIZARDS[0], LIZARDS.at(-1)];
  const middle = { x: (first.x + last.x) / 2, y: terrainHeight(first.x, first.z), z: (first.z + last.z) / 2 };
  const reach = Math.hypot(first.x - middle.x, first.z - middle.z) + 5;
  const lizards = createCreatures(scene, 'lizard', LIZARDS.length, { middle, reach });
  const animals = LIZARDS.map((stone, i) => ({
    stone,
    top: rockBase(stone) - terrainHeight(stone.x, stone.z) + rockTop(stone.seed, stone.size, { moss: 0.1 }),
    /** How far off the stone it is, from 0 lying on it to 1 down in the heather. */
    off: 0,
    yaw: i * 2.4,
    away: 0,
    time: 0,
    /** How far it has run, and how fast it is going, from 0 to 1. */
    ran: 0,
    pace: 0,
  }));
  return {
    update(dt, player) {
      const close = near(player, LIZARDS[0], 120);
      lizards.show(close);
      if (!close) return;
      animals.forEach((animal, i) => {
        const { stone } = animal;
        animal.time += dt;
        const was = animal.off;
        const d = Math.hypot(stone.x - player.x, stone.z - player.z);
        const there = d < 8 && Math.abs(player.speed ?? 0) > 0.5;
        if (there && animal.away === 0) animal.away = Math.atan2(stone.z - player.z, stone.x - player.x);
        // Slips off in a second or two, and comes back slowly once the car is well away.
        if (there) animal.off = Math.min(1, animal.off + dt * 0.7);
        else if (d > 22) {
          animal.off = Math.max(0, animal.off - dt * 0.12);
          if (animal.off === 0) animal.away = 0;
        }
        const gone = Math.abs(animal.off - was) * 1.3;
        animal.ran += gone;
        animal.pace = damp(animal.pace, gone > 0 ? 1 : 0, 12, dt);
        const along = animal.off * 1.3;
        const x = stone.x + Math.cos(animal.away) * along;
        const z = stone.z + Math.sin(animal.away) * along;
        const onStone = animal.top * (1 - smoothstep(animal.off, 0.1, 0.5));
        // Its feet go in pairs, a fore one with the hind one across from it, and its body bends from side to side.
        const stride = (animal.ran * Math.PI * 2) / 0.22;
        const bend = Math.sin(stride) * animal.pace;
        const yaw = animal.off > 0 ? -animal.away : animal.yaw;
        lizards.put(i, { x, y: terrainHeight(x, z) + onStone - 0.02, z, yaw: yaw + bend * 0.16, size: SIZE });
        const { head, tail, tip, ...legs } = lizards.all[i];
        // Head up now and then when it is lying still on the stone, and round to the other side.
        const still = 1 - animal.pace;
        const lift = Math.max(0, Math.sin(animal.time * 0.4 + i * 3)) * still;
        const look = clamp(Math.sin(animal.time * 0.53 + i) * 3, -1, 1) * still;
        head.turn.set(0, look * 0.35 - bend * 0.2, lift * 0.35);
        tail.turn.y = 0.25 * Math.sin(animal.time * 0.23 + i) * still - bend * 0.35;
        tip.turn.y = 0.4 * Math.sin(animal.time * 0.23 + i - 0.6) * still - Math.sin(stride - 1) * 0.5 * animal.pace;
        for (const [side, way] of SIDES) {
          legs[`leg.f${side}`].turn.y = way * bend * 0.55;
          legs[`leg.r${side}`].turn.y = -way * bend * 0.55;
        }
      });
      lizards.pose();
    },
    getState: () => animals.map(({ off }) => ({ off })),
  };
}

/** Every kind of them, by name: where it is to be met, and what makes it (see wildkinds.js). */
export const KINDS = {
  storks: { at: [STORKS], make: createStorks },
  heron: { at: HERON.perches, make: scene => createHeron(scene, HERON.perches) },
  pondHeron: { at: POND_HERON.perches, make: scene => createHeron(scene, POND_HERON.perches) },
  swans: { at: SWANS.stations, make: createSwans },
  beaver: { at: [BEAVERS.lodge], make: createBeaver },
  hares: { at: HARES, make: createHares },
  hedgehog: { at: [HEDGEHOG], make: createHedgehog },
  squirrels: { at: SQUIRRELS, make: createSquirrels },
  marmots: { at: MARMOTS, make: createMarmots },
  lynx: { at: [LYNX], make: createLynx },
  seals: { at: [SEALS], make: createSeals },
  bats: { at: BATS, make: createBats },
  butterflies: { at: [BUTTERFLIES], make: createButterflies },
  lakeSwans: { at: [ROCK_SWANS], make: createLakeSwans },
  falcons: { at: [FALCONS], make: createFalcons },
  lizards: { at: LIZARDS, make: createLizards },
};

/** The quieter wild animals, those of the forest and of the gorge among them. */
export function createCritters(scene) {
  const sets = [createKinds(scene, KINDS), createForestCritters(scene), createGorgeCritters(scene)];
  return {
    /** What the animals do at a honk. Returns the calls they make back, as { call, x, z }. */
    hearHorn: (x, z) => sets.flatMap(set => set.hearHorn(x, z)),
    update(dt, player, night = 0) {
      for (const set of sets) set.update(dt, player, night);
    },
    getState: () => ({ ...sets[0].getState(), forest: sets[1].getState(), gorge: sets[2].getState() }),
  };
}
