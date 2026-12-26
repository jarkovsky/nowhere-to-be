// The quieter wild animals, each with one small thing it does: storks on their nest, a heron in
// the shallows, swans on the lake, a beaver at dusk, hares in the fields, a hedgehog on a track
// at dusk, squirrels on their trunks, marmots on their boulders, a lynx on its rock, seals in the
// Lofoten bay, bats at the tunnel and butterflies over the meadow. They are never in the car's
// way: each moves off before the car could reach it. Every kind is drawn with one or two meshes,
// and only while the player is near enough to see it (see critterplaces.js for where, and
// critterparts.js for what they look like).
import * as THREE from 'three';
import { vertexColorMaterial } from './build.js';
import { CAMP_TRAIL, LAKE, ROAD, ROCKTOWN } from './layout.js';
import { OXBOW_LEVEL, terrainHeight, waterDepth, waterLevel } from './terrain.js';
import { smoothstep } from '../core/math.js';
import { createForestCritters } from './forestcritters.js';
import { createGorgeCritters } from './gorgecritters.js';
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
  bat,
  beaverSwimming,
  butterfly,
  falconFlying,
  lizard,
  lynxSitting,
  lynxWalking,
  marmotStanding,
  rockTop,
  sealBody,
  sealHead,
  squirrelClinging,
  hareSitting,
  hedgehogCurled,
  hedgehogWalking,
  heronFlying,
  heronStanding,
  heronWing,
  storkFlying,
  storkStanding,
  swan,
} from './critterparts.js';

/** A kind further than this from the player isn't moved or drawn. */
const DRAW_DISTANCE = 240;

const unlit = { castShadow: false, receiveShadow: false };

/** A mesh of `geometry` that casts no shadow: instanced, with room for `count`, if `count` is given. */
function makeMesh(scene, geometry, count) {
  const mesh = count
    ? new THREE.InstancedMesh(geometry, vertexColorMaterial, count)
    : new THREE.Mesh(geometry, vertexColorMaterial);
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

const near = (player, place, range = DRAW_DISTANCE) => Math.hypot(player.x - place.x, player.z - place.z) < range;

/**
 * Two white storks on a nest on a pole at the edge of the upland fields. They look about; now and
 * then one flies a slow circuit out over the meadow and back to the nest, and a honk sends it off.
 */
function createStorks(scene) {
  const nest = STORKS;
  const top = terrainHeight(nest.x, nest.z) + nest.height + 0.5;
  const standing = makeMesh(scene, storkStanding(), 2);
  const flier = makeMesh(scene, storkFlying());
  const SCALE = 1.35;
  const sides = [
    { x: 0.5, z: 0.15, yaw: 0.4 },
    { x: -0.45, z: -0.25, yaw: 3.4 },
  ];
  // The circuit is a circle through the nest, its middle `radius` metres out towards the meadow.
  const middle = { x: nest.x + nest.dx * nest.radius, z: nest.z + nest.dz * nest.radius };
  const state = { phase: -1, wait: 25, time: 0 };
  const position = new THREE.Vector3();

  function circuit(phase) {
    const along = -Math.cos(phase);
    const across = Math.sin(phase);
    return {
      x: middle.x + (nest.dx * along - nest.dz * across) * nest.radius,
      z: middle.z + (nest.dz * along + nest.dx * across) * nest.radius,
      y: top + 1.2 + 11 * Math.sin(phase / 2),
    };
  }

  return {
    hearHorn(x, z) {
      if (state.phase < 0 && Math.hypot(x - nest.x, z - nest.z) < 80) state.wait = Math.min(state.wait, 1.5);
    },
    update(dt, player) {
      const close = near(player, nest, DRAW_DISTANCE + nest.radius);
      standing.visible = flier.visible = close;
      if (!close) {
        state.phase = -1;
        return;
      }
      state.time += dt;
      if (state.phase < 0) {
        state.wait -= dt;
        if (state.wait <= 0) state.phase = 0;
      } else {
        state.phase += (dt * Math.PI * 2) / nest.period;
        if (state.phase >= Math.PI * 2) {
          state.phase = -1;
          state.wait = 50 + ((state.time * 7) % 40);
        }
      }
      const flying = state.phase >= 0;
      flier.visible = flying;
      standing.count = flying ? 1 : 2;
      for (let i = 0; i < standing.count; i++) {
        const side = sides[i];
        // Each now and then turns its head one way, then the other.
        const look = side.yaw + Math.sin(state.time * (0.23 + i * 0.07) + i * 2) * 0.9;
        setInstance(standing, i, nest.x + side.x, top, nest.z + side.z, look, SCALE, 0, 0);
      }
      standing.instanceMatrix.needsUpdate = true;
      if (flying) {
        const here = circuit(state.phase);
        const ahead = circuit(state.phase + 0.02);
        position.set(here.x, here.y, here.z);
        const yaw = Math.atan2(-(ahead.z - here.z), ahead.x - here.x);
        // Banked into the turn, and flapping a little while it climbs and again as it comes in.
        const flap = Math.max(0, Math.cos(state.phase)) * Math.sin(state.time * 4) * 0.08;
        setObject(flier, here.x, here.y + flap * 2, here.z, yaw, SCALE, flap, 0.28);
      }
    },
    getState: () => ({ flying: state.phase >= 0, phase: state.phase, flier: position.clone() }),
  };
}

/**
 * A grey heron standing still in the shallows of the brook, now and then striking at a fish. When
 * the car comes within about 25 m it lifts off with slow wingbeats and lands on a perch further
 * along the brook.
 */
function createHeron(scene, { perches } = HERON) {
  const SCALE = 1.25;
  const standing = makeMesh(scene, heronStanding());
  const flying = makeMesh(scene, heronFlying());
  const wings = makeMesh(scene, heronWing(), 2);
  const root = new THREE.Object3D();
  root.rotation.order = 'YXZ';
  const hinge = new THREE.Object3D();
  root.add(hinge);
  const state = { at: 1, flight: null, cool: 0, time: 0, strike: -1, nextStrike: 6 };
  const position = new THREE.Vector3();
  const ground = perch => terrainHeight(perch.x, perch.z);

  function lift(player) {
    // Down the brook, away from the car: the perch furthest from it.
    let best = -1;
    let far = 0;
    perches.forEach((perch, i) => {
      const d = Math.hypot(perch.x - player.x, perch.z - player.z);
      if (i !== state.at && d > far) [best, far] = [i, d];
    });
    const from = perches[state.at];
    const to = perches[best];
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    state.flight = { from, to, t: 0, duration: Math.max(5, length / 4.5), next: best };
  }

  function fly(dt) {
    const flight = state.flight;
    flight.t += dt / flight.duration;
    const t = Math.min(1, flight.t);
    const ease = t * t * (3 - 2 * t);
    const x = flight.from.x + (flight.to.x - flight.from.x) * ease;
    const z = flight.from.z + (flight.to.z - flight.from.z) * ease;
    const low = ground(flight.from) + (ground(flight.to) - ground(flight.from)) * ease;
    const y = low + 0.4 + Math.sin(t * Math.PI) * 3.4;
    const yaw = Math.atan2(-(flight.to.z - flight.from.z), flight.to.x - flight.from.x);
    // Nose up as it rises and again as it lands, the legs down for the last of it.
    const pitch = 0.25 * Math.cos(t * Math.PI * 2) * (t > 0.5 ? 1.2 : 1);
    const flap = Math.sin(state.time * 9) * 0.65 + 0.1;
    setObject(flying, x, y, z, yaw, SCALE, pitch);
    root.position.set(x, y, z);
    root.rotation.set(0, yaw, pitch);
    root.scale.setScalar(SCALE);
    for (const side of [-1, 1]) {
      hinge.position.set(0, 0.1, side * 0.12);
      hinge.rotation.set(side > 0 ? flap : Math.PI - flap, 0, 0);
      root.updateMatrixWorld(true);
      wings.setMatrixAt(side > 0 ? 1 : 0, hinge.matrixWorld);
    }
    wings.instanceMatrix.needsUpdate = true;
    position.set(x, y, z);
    if (flight.t >= 1) {
      state.at = flight.next;
      state.flight = null;
      state.cool = 12;
    }
  }

  return {
    hearHorn(x, z) {
      const here = perches[state.at];
      if (!state.flight && Math.hypot(x - here.x, z - here.z) < 60) lift({ x, z });
    },
    update(dt, player) {
      const close = near(player, perches[1]);
      standing.visible = flying.visible = wings.visible = false;
      if (!close) return;
      state.time += dt;
      state.cool = Math.max(0, state.cool - dt);
      if (!state.flight) {
        const here = perches[state.at];
        const gap = Math.hypot(player.x - here.x, player.z - here.z);
        if (state.cool === 0 && gap < 25 && (Math.abs(player.speed ?? 0) > 0.8 || gap < 9)) lift(player);
      }
      if (state.flight) {
        flying.visible = wings.visible = true;
        fly(dt);
        return;
      }
      const here = perches[state.at];
      state.nextStrike -= dt;
      if (state.nextStrike <= 0 && state.strike < 0) state.strike = 0;
      let dip = 0;
      if (state.strike >= 0) {
        state.strike += dt / 0.6;
        dip = Math.sin(Math.min(1, state.strike) * Math.PI);
        if (state.strike >= 1) {
          state.strike = -1;
          state.nextStrike = 9 + ((state.time * 13) % 9);
        }
      }
      standing.visible = true;
      const y = ground(here);
      position.set(here.x, y, here.z);
      setObject(standing, here.x, y, here.z, here.yaw + Math.sin(state.time * 0.17) * 0.5, SCALE, -dip * 0.9);
    },
    getState: () => ({ flying: !!state.flight, perch: state.at, position: position.clone() }),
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
  const SCALE = 1.5;
  const mesh = makeMesh(scene, hareSitting(), HARES.length);
  const animals = HARES.map((home, i) => ({
    home,
    x: home.x,
    z: home.z,
    yaw: i * 2.1,
    mode: 'sit',
    time: 0,
    away: 0,
    phase: i * 3,
    hop: 0,
  }));
  return {
    hearHorn(x, z) {
      for (const hare of animals) {
        if (Math.hypot(hare.x - x, hare.z - z) > 50 || hare.mode === 'run') continue;
        Object.assign(hare, { mode: 'run', time: 0, away: Math.atan2(-(hare.z - z), hare.x - x) });
      }
    },
    update(dt, player) {
      const close = near(player, HARES[0]);
      mesh.visible = close;
      if (!close) {
        // Out of sight they settle back where they sit.
        for (const hare of animals) Object.assign(hare, { x: hare.home.x, z: hare.home.z, mode: 'sit' });
        return;
      }
      animals.forEach((hare, i) => {
        hare.phase += dt;
        const dx = hare.x - player.x;
        const dz = hare.z - player.z;
        const d = Math.hypot(dx, dz);
        const moving = Math.abs(player.speed ?? 0) > 1;
        if (hare.mode === 'sit') {
          // Sitting up, it turns its head slowly after the car.
          if (d < 40) hare.yaw += angleBetween(hare.yaw, Math.atan2(dz, -dx)) * Math.min(1, dt * 1.5);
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
          hare.yaw += angleBetween(hare.yaw, heading) * Math.min(1, dt * 9);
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
          hare.yaw += angleBetween(hare.yaw, Math.atan2(dz, -dx)) * Math.min(1, dt * 2);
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
          hare.yaw += angleBetween(hare.yaw, Math.atan2(-hz, hx)) * Math.min(1, dt * 3);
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
        const lope = hare.mode === 'back';
        const hopping = running
          ? Math.abs(Math.sin(hare.time * 5.7))
          : lope
            ? Math.abs(Math.sin(hare.phase * 6)) * 0.25
            : 0;
        const breath = hare.mode === 'sit' || hare.mode === 'wait' ? 1 + Math.sin(hare.phase * 2.2) * 0.015 : 1;
        // Stretched out and nose down in flight; upright, ears up, when it sits.
        const pitch = running ? -0.95 + hopping * 0.3 : lope ? -0.5 : 0;
        setInstance(
          mesh,
          i,
          hare.x,
          terrainHeight(hare.x, hare.z) + hopping * (running ? 0.55 : 0.2),
          hare.z,
          hare.yaw,
          SCALE * breath,
          pitch,
        );
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    },
    getState: () => animals.map(({ x, z, mode, yaw }) => ({ x, z, mode, yaw })),
  };
}

/** The signed turn from heading `from` to heading `to`, the short way round. */
function angleBetween(from, to) {
  return ((((to - from) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
}

/**
 * A hedgehog that trundles across the orchard track at dusk, now and then. It is small: a car
 * passes over it. It rolls up into a ball while the car is near and unrolls after it has gone.
 */
function createHedgehog(scene) {
  const SCALE = 1.7;
  const walking = makeMesh(scene, hedgehogWalking());
  const curled = makeMesh(scene, hedgehogCurled());
  const { x, z, dx, dz, reach } = HEDGEHOG;
  const state = { mode: 'wait', wait: 8, u: 0, way: 1, calm: 0, time: 0 };
  const position = new THREE.Vector3();
  return {
    hearHorn(x, z) {
      if (state.mode === 'cross' && Math.hypot(position.x - x, position.z - z) < 40) state.calm = 3;
    },
    update(dt, player, night) {
      walking.visible = curled.visible = false;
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
      const ball = state.calm > 0;
      if (!ball) state.u += state.way * 0.45 * dt;
      if (Math.abs(state.u) >= reach || (!dusk && !ball && night < 0.08)) {
        Object.assign(state, { mode: 'wait', wait: 45 + ((state.time * 11) % 40), way: -state.way });
        return;
      }
      const px = x - dz * state.u;
      const pz = z + dx * state.u;
      position.set(px, terrainHeight(px, pz), pz);
      // Facing the way it is going, across the track.
      const yaw = Math.atan2(-dx * state.way, -dz * state.way);
      const sink = smoothstep(Math.abs(state.u), reach - 1.5, reach);
      const out = ball ? curled : walking;
      out.visible = true;
      setObject(out, px, position.y - sink * 0.4, pz, yaw, SCALE);
    },
    getState: () => ({ mode: state.mode, curled: state.calm > 0, position: position.clone() }),
  };
}

/**
 * A red squirrel on each of two tree trunks. When the car comes near it spirals up round the trunk,
 * keeping the trunk between itself and the car, and comes back down once the car has gone.
 */
function createSquirrels(scene) {
  const SCALE = 1.9;
  const mesh = makeMesh(scene, squirrelClinging(), SQUIRRELS.length);
  const animals = SQUIRRELS.map((tree, i) => {
    // It sits on the side of the trunk the track is on, where it can be seen from the car.
    const way = i === 0 ? ROAD : CAMP_TRAIL;
    const near = way.nearest(tree.x, tree.z);
    const face = Math.atan2(near.sample.z - tree.z, near.sample.x - tree.x);
    return { tree, face, a: face, h: 1.8, alarm: 0, flick: 0, time: i * 3.1 };
  });
  /** How far the surface of the trunk, eight-sided and about 0.42 m thick where a squirrel clings, is from its middle. */
  const surface = () => 0.43;
  return {
    hearHorn(x, z) {
      for (const animal of animals) if (Math.hypot(animal.tree.x - x, animal.tree.z - z) < 40) animal.alarm = 6;
    },
    update(dt, player) {
      const close = near(player, SQUIRRELS[0], 200);
      mesh.visible = close;
      if (!close) return;
      animals.forEach((animal, i) => {
        const { tree } = animal;
        animal.time += dt;
        const dx = tree.x - player.x;
        const dz = tree.z - player.z;
        const d = Math.hypot(dx, dz);
        const moving = Math.abs(player.speed ?? 0) > 1;
        if ((d < 20 && moving) || d < 9) animal.alarm = 6;
        else animal.alarm = Math.max(0, animal.alarm - dt);
        // Away from the car: round the far side of the trunk and up.
        const hide = Math.atan2(dz, dx);
        const peek = animal.face + Math.sin(animal.time * 0.31) * 0.5;
        const aimA = animal.alarm > 0 ? hide : peek;
        const aimH = animal.alarm > 0 ? 4.8 : 1.8 + (Math.sin(animal.time * 0.9 + i) > 0.92 ? 0.5 : 0);
        const turn = angleBetween(animal.a, aimA);
        animal.a += Math.max(-2.4 * dt, Math.min(2.4 * dt, turn));
        // Rises as it goes round, so the way up is a spiral.
        const rate = animal.alarm > 0 ? 2 : 1;
        animal.h += Math.max(-rate * dt, Math.min(rate * dt, aimH - animal.h));
        const r = surface(animal.a);
        const x = tree.x + Math.cos(animal.a) * r;
        const z = tree.z + Math.sin(animal.a) * r;
        // Its belly to the trunk: facing the way the trunk is.
        const yaw = Math.atan2(Math.sin(animal.a), -Math.cos(animal.a));
        const twitch = Math.abs(turn) > 0.05 ? Math.sin(animal.time * 18) * 0.12 : Math.sin(animal.time * 2.3) * 0.03;
        setInstance(mesh, i, x, terrainHeight(tree.x, tree.z) + animal.h, z, yaw, SCALE, twitch);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
    getState: () => animals.map(({ a, h, alarm }) => ({ a, h, alarm: alarm > 0 })),
  };
}

/**
 * Marmots standing up on their boulders on the bench beside the summit track, to look about. They
 * duck down out of sight when the car comes near, and put their heads up again once it has gone.
 */
function createMarmots(scene) {
  const SCALE = 1.4;
  const mesh = makeMesh(scene, marmotStanding(), MARMOTS.length);
  const animals = MARMOTS.map((den, i) => ({
    den,
    top: rockBase(den) - terrainHeight(den.x, den.z) + rockTop(den.seed, den.size, { moss: 0.3 }),
    yaw: i * 2,
    up: 1,
    alarm: 0,
    time: i * 5,
  }));
  return {
    hearHorn(x, z) {
      for (const animal of animals) if (Math.hypot(animal.den.x - x, animal.den.z - z) < 70) animal.alarm = 5;
    },
    update(dt, player) {
      const close = near(player, MARMOTS[0], 220);
      mesh.visible = close;
      if (!close) return;
      animals.forEach((animal, i) => {
        const { den } = animal;
        animal.time += dt;
        const dx = den.x - player.x;
        const dz = den.z - player.z;
        const d = Math.hypot(dx, dz);
        const moving = Math.abs(player.speed ?? 0) > 1;
        if ((d < 24 && moving) || d < 10) animal.alarm = 5;
        else animal.alarm = Math.max(0, animal.alarm - dt);
        // Down fast, up slowly, and a quick look round before the whole of it is out.
        const aim = animal.alarm > 0 ? 0 : 1;
        animal.up += Math.max(-4 * dt, Math.min(0.7 * dt, aim - animal.up));
        // Standing, it watches the car; otherwise it looks one way, then another.
        const toCar = Math.atan2(dz, -dx);
        const around = animal.yaw + Math.sin(animal.time * 0.4 + i) * 0.02;
        animal.yaw += angleBetween(animal.yaw, d < 70 ? toCar : around + 0.002) * Math.min(1, dt * 1.2);
        const sink = (1 - animal.up) * 1.2;
        setInstance(mesh, i, den.x, terrainHeight(den.x, den.z) + animal.top - 0.06 - sink, den.z, animal.yaw, SCALE);
      });
      mesh.instanceMatrix.needsUpdate = true;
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
        state.yaw += angleBetween(state.yaw, d < 90 ? Math.atan2(dz, -dx) : state.yaw) * Math.min(1, dt * 0.8);
        if ((d < 22 && moving) || d < 11) {
          Object.assign(state, { mode: 'leave', away: Math.atan2(-dz, dx), time: 0 });
        }
        setObject(sitting, LYNX.x, terrainHeight(LYNX.x, LYNX.z) + top - 0.05, LYNX.z, state.yaw, SCALE);
        sitting.visible = true;
        position.set(LYNX.x, terrainHeight(LYNX.x, LYNX.z) + top, LYNX.z);
      } else if (state.mode === 'leave') {
        // Down off the rock and away, low, as a cat goes.
        state.yaw += angleBetween(state.yaw, state.away) * Math.min(1, dt * 4);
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
  const SCALE = 1.8;
  const HAULED = 3;
  const WATER = 2;
  const bodies = makeMesh(scene, sealBody(), HAULED);
  const heads = makeMesh(scene, sealHead(), HAULED + WATER);
  const root = new THREE.Object3D();
  root.rotation.order = 'YXZ';
  const neck = new THREE.Object3D();
  neck.position.set(0.78, 0.38, 0);
  root.add(neck);
  const level = waterLevel(SEALS.x, SEALS.z);
  const top = level + SEALS.top - 0.12;
  const lying = [
    { x: 1.8, z: 0.7, yaw: 2.2, phase: 0 },
    { x: -1.6, z: 1.0, yaw: 4.6, phase: 3 },
    { x: 0.1, z: -2.0, yaw: 0.6, phase: 6 },
  ].map(seal => ({ ...seal, slip: 0, lift: 0 }));
  const swimmers = [
    { x: 4.2, z: 1.4, phase: 1, dive: 0, yaw: 3.3 },
    { x: -3.6, z: -3.0, phase: 4, dive: 0, yaw: 0.7 },
  ];
  const state = { time: 0, alarm: 0 };
  return {
    hearHorn(x, z) {
      if (Math.hypot(SEALS.x - x, SEALS.z - z) < 70) state.alarm = 6;
    },
    update(dt, player) {
      const close = near(player, SEALS, 230);
      bodies.visible = heads.visible = close;
      if (!close) return;
      state.time += dt;
      const d = Math.hypot(SEALS.x - player.x, SEALS.z - player.z);
      const moving = Math.abs(player.speed ?? 0) > 1;
      if ((d < 30 && moving) || d < 14) state.alarm = 6;
      else state.alarm = Math.max(0, state.alarm - dt);
      lying.forEach((seal, i) => {
        // One at a time slides off the rock, and climbs back later.
        const gone = state.alarm > 0 && state.alarm > 6 - 1 - i * 0.8 ? 1 : state.alarm > 0 ? 1 : 0;
        seal.slip += Math.max(-0.35 * dt, Math.min(0.9 * dt, gone - seal.slip));
        // Every so often the head comes up, turns, and goes down again.
        const cycle = (state.time + seal.phase * 3) % 14;
        const raised = cycle < 4 ? Math.sin((cycle / 4) * Math.PI) : 0;
        seal.lift += (raised - seal.lift) * Math.min(1, dt * 3);
        const sink = seal.slip * 1.6;
        const yaw = seal.yaw + (cycle < 4 ? Math.sin(state.time * 0.6 + i) * 0.5 : 0);
        root.position.set(SEALS.x + seal.x, top - sink, SEALS.z + seal.z);
        root.rotation.set(0, yaw, seal.slip * 0.3);
        root.scale.setScalar(SCALE);
        neck.rotation.z = 0.12 + seal.lift * 0.55;
        root.updateMatrixWorld(true);
        bodies.setMatrixAt(i, root.matrixWorld);
        heads.setMatrixAt(i, neck.matrixWorld);
      });
      swimmers.forEach((seal, j) => {
        const cycle = (state.time + seal.phase * 5) % 22;
        // Heads show, bob, and go under for a few seconds now and then, or all the while the car is near.
        const under = state.alarm > 0 || cycle > 17 ? 1 : 0;
        seal.dive += Math.max(-0.5 * dt, Math.min(1.2 * dt, under - seal.dive));
        const yaw = seal.yaw + Math.sin(state.time * 0.2 + j) * 0.4;
        const bob = Math.sin(state.time * 1.3 + seal.phase) * 0.05;
        setInstance(
          heads,
          HAULED + j,
          SEALS.x + seal.x,
          level - 0.1 + bob - seal.dive * 0.7,
          SEALS.z + seal.z,
          yaw,
          SCALE,
        );
      });
      bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
      bodies.computeBoundingSphere();
      heads.computeBoundingSphere();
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
  const mesh = makeMesh(scene, bat(), COUNT);
  const bats = Array.from({ length: COUNT }, (_, i) => ({
    mouth: BATS[i % 2],
    radius: 4 + (i % 3) * 2.2,
    height: 3 + (i % 4) * 1.1,
    speed: (i % 2 ? -1 : 1) * (1.5 + (i % 3) * 0.35),
    phase: i * 1.7,
  }));
  let time = 0;
  return {
    update(dt, player, night) {
      const close = near(player, BATS[0], 200);
      const show = smoothstep(night, 0.15, 0.35);
      mesh.visible = close && show > 0;
      if (!mesh.visible) return;
      time += dt;
      bats.forEach((bird, i) => {
        // Round the mouth, jinking about as bats do.
        const a = bird.phase + time * bird.speed + Math.sin(time * 1.3 + i) * 0.7;
        const r = bird.radius + Math.sin(time * 0.9 + i * 2) * 1.6;
        const x = bird.mouth.x + Math.cos(a) * r;
        const z = bird.mouth.z + Math.sin(a) * r;
        const y = terrainHeight(bird.mouth.x, bird.mouth.z) + bird.height + Math.sin(time * 2.1 + i) * 1.2;
        const yaw = Math.atan2(-Math.cos(a) * Math.sign(bird.speed), -Math.sin(a) * Math.sign(bird.speed));
        const beat = 0.35 + 0.65 * Math.abs(Math.sin(time * 11 + i));
        setInstance(
          mesh,
          i,
          x,
          y,
          z,
          yaw,
          [show * 1.6, show * 1.6 * beat, show * 1.6],
          0,
          Math.sin(time * 3 + i) * 0.4,
        );
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    },
    getState: () => ({ shown: mesh.visible }),
  };
}

/** A handful of butterflies drifting over the wildflowers of the meadow by day. */
function createButterflies(scene) {
  const COUNT = 8;
  const mesh = makeMesh(scene, butterfly(), COUNT);
  const colors = ['#f2d24a', '#f4f0e4', '#e8873a', '#7aa0e0', '#f2d24a', '#f4f0e4', '#d66a78', '#e8873a'];
  colors.forEach((color, i) => mesh.setColorAt(i, new THREE.Color(color)));
  mesh.instanceColor.needsUpdate = true;
  const flies = Array.from({ length: COUNT }, (_, i) => ({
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
      mesh.visible = near(player, BUTTERFLIES, 120) && day > 0;
      if (!mesh.visible) return;
      time += dt;
      flies.forEach((fly, i) => {
        const t = time + fly.a * 10;
        const x = BUTTERFLIES.x + Math.sin(t * fly.b + fly.a) * fly.r + Math.sin(t * 0.9) * 0.6;
        const z = BUTTERFLIES.z + Math.cos(t * fly.c + fly.a * 2) * fly.r + Math.cos(t * 1.1) * 0.6;
        const ahead = Math.cos(t * fly.b + fly.a) * fly.b * fly.r;
        const side = -Math.sin(t * fly.c + fly.a * 2) * fly.c * fly.r;
        const y = terrainHeight(x, z) + fly.h + Math.sin(t * 1.7) * 0.25;
        const beat = 0.3 + 0.7 * Math.abs(Math.sin(time * 9 + i * 2));
        setInstance(
          mesh,
          i,
          x,
          y,
          z,
          Math.atan2(-side, ahead),
          [day * 2.6, day * 2.6 * beat, day * 2.6],
          0,
          Math.sin(t * 1.3) * 0.25,
        );
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    },
    getState: () => ({ shown: mesh.visible }),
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
  const mesh = makeMesh(scene, falconFlying(), FALCONS.circles.length);
  const SCALE = 2.4;
  const state = { time: 0, at: FALCONS.circles.map(() => ({ x: 0, z: 0 })) };
  return {
    update(dt, player) {
      const close = near(player, FALCONS, 260);
      mesh.visible = close;
      if (!close) return;
      state.time += dt;
      FALCONS.circles.forEach((circle, i) => {
        const a = (state.time * Math.PI * 2) / circle.period + circle.phase;
        const x = FALCONS.x + Math.cos(a) * circle.radius;
        const z = FALCONS.z + Math.sin(a) * circle.radius;
        state.at[i] = { x, z };
        // Flying round the circle clockwise seen from above: its heading is the circle's tangent, and it leans in.
        const yaw = Math.atan2(-Math.cos(a), -Math.sin(a));
        setInstance(mesh, i, x, circle.height + Math.sin(state.time * 0.35 + i * 2) * 1.4, z, yaw, SCALE, 0, 0.3);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    },
    getState: () => ({ shown: mesh.visible, at: state.at }),
  };
}

/**
 * Two lizards, each on a flat stone beside the lookout's track, lying in the sun. When a car comes within
 * eight metres one slips off the stone and into the heather, and it is back on it once the car has gone.
 */
function createLizards(scene) {
  const SCALE = 3;
  const mesh = makeMesh(scene, lizard(), LIZARDS.length);
  const animals = LIZARDS.map((stone, i) => ({
    stone,
    top: rockBase(stone) - terrainHeight(stone.x, stone.z) + rockTop(stone.seed, stone.size, { moss: 0.1 }),
    /** How far off the stone it is, from 0 lying on it to 1 down in the heather. */
    off: 0,
    yaw: i * 2.4,
    away: 0,
    time: 0,
  }));
  return {
    update(dt, player) {
      const close = near(player, LIZARDS[0], 120);
      mesh.visible = close;
      if (!close) return;
      animals.forEach((animal, i) => {
        const { stone } = animal;
        animal.time += dt;
        const d = Math.hypot(stone.x - player.x, stone.z - player.z);
        const there = d < 8 && Math.abs(player.speed ?? 0) > 0.5;
        if (there && animal.away === 0) animal.away = Math.atan2(stone.z - player.z, stone.x - player.x);
        // Slips off in a second or two, and comes back slowly once the car is well away.
        if (there) animal.off = Math.min(1, animal.off + dt * 0.7);
        else if (d > 22) {
          animal.off = Math.max(0, animal.off - dt * 0.12);
          if (animal.off === 0) animal.away = 0;
        }
        const along = animal.off * 1.3;
        const x = stone.x + Math.cos(animal.away) * along;
        const z = stone.z + Math.sin(animal.away) * along;
        const height = terrainHeight(x, z);
        const onStone = animal.top * (1 - smoothstep(animal.off, 0.1, 0.5));
        // Head up now and then when it is lying still on the stone.
        const lift = animal.off === 0 ? Math.max(0, Math.sin(animal.time * 0.4 + i * 3)) * 0.12 : 0;
        const yaw = animal.off > 0 ? -animal.away + Math.sin(animal.time * 9) * 0.2 * animal.off : animal.yaw;
        setInstance(mesh, i, x, height + onStone - 0.02, z, yaw, SCALE, lift);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    },
    getState: () => animals.map(({ off }) => ({ off })),
  };
}

export function createCritters(scene) {
  const storks = createStorks(scene);
  const heron = createHeron(scene);
  const pondHeron = createHeron(scene, POND_HERON);
  const swans = createSwans(scene);
  const beaver = createBeaver(scene);
  const hares = createHares(scene);
  const hedgehog = createHedgehog(scene);
  const squirrels = createSquirrels(scene);
  const marmots = createMarmots(scene);
  const lynx = createLynx(scene);
  const seals = createSeals(scene);
  const bats = createBats(scene);
  const butterflies = createButterflies(scene);
  const lakeSwans = createLakeSwans(scene);
  const falcons = createFalcons(scene);
  const lizards = createLizards(scene);
  const forest = createForestCritters(scene);
  const gorge = createGorgeCritters(scene);
  const kinds = [
    storks,
    heron,
    pondHeron,
    swans,
    beaver,
    hares,
    hedgehog,
    squirrels,
    marmots,
    lynx,
    seals,
    bats,
    butterflies,
    lakeSwans,
    falcons,
    lizards,
    forest,
    gorge,
  ];
  return {
    /** What the animals do at a honk. Returns the calls they make back, as { call, x, z }. */
    hearHorn(x, z) {
      return kinds.flatMap(kind => kind.hearHorn?.(x, z) ?? []);
    },
    update(dt, player, night = 0) {
      for (const kind of kinds) kind.update(dt, player, night);
    },
    getState: () => ({
      storks: storks.getState(),
      heron: heron.getState(),
      pondHeron: pondHeron.getState(),
      swans: swans.getState(),
      beaver: beaver.getState(),
      hares: hares.getState(),
      hedgehog: hedgehog.getState(),
      squirrels: squirrels.getState(),
      marmots: marmots.getState(),
      lynx: lynx.getState(),
      seals: seals.getState(),
      bats: bats.getState(),
      butterflies: butterflies.getState(),
      lakeSwans: lakeSwans.getState(),
      falcons: falcons.getState(),
      lizards: lizards.getState(),
      forest: forest.getState(),
      gorge: gorge.getState(),
    }),
  };
}
