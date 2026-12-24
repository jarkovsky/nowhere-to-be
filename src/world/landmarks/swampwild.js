// The swamp's animals, each at a place of its own a good way from the next, so that a drive meets them
// one at a time: alligators asleep on the banks, that slide into the water as the car comes up; a
// heron, egrets and spoonbills wading, that fly off to another shallow; pelicans on the cabin's posts,
// one of them going round the lagoon, and a kite high over it; turtles on a log; an otter; and a panther
// that crosses a clearing once, a long way off. None of them minds the car for long, and each costs
// nothing until the camera is near (see `stand` in farbuild.js).
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../../core/math.js';
import { PartsBuilder, prism, vertexColorMaterial } from '../build.js';
import { terrainHeight } from '../terrain.js';
import { SWAMP, WATER } from '../swamp.js';
import { BIRDS, gatorBody, gatorTail, otter, pantherBody, pantherLeg, turtle } from './swampparts.js';
import { MOSS, keepOpen, overWater } from './swampplants.js';
import { imageOf, instancedImage } from './swampwater.js';

/** The yaw that faces a model (built facing +X) along (dx, dz). */
const facing = (dx, dz) => Math.atan2(-dz, dx);
const gapTo = (player, { x, z }) => (player ? Math.hypot(player.x - x, player.z - z) : Infinity);
/** How far (x, z) is from the middle of the nearest of the swamp's ways. */
const fromWays = (x, z) => Math.min(...SWAMP.ways.map(way => way.path.nearest(x, z).distance));

const wakeMaterial = new THREE.MeshLambertMaterial({
  color: '#dfeeea',
  transparent: true,
  opacity: 0.34,
  depthWrite: false,
});

function makeMesh(group, geometry, count) {
  const mesh = count
    ? new THREE.InstancedMesh(geometry, vertexColorMaterial, count)
    : new THREE.Mesh(geometry, vertexColorMaterial);
  mesh.castShadow = false;
  group.add(mesh);
  return mesh;
}

function place(object, x, y, z, yaw, pitch = 0, roll = 0) {
  object.position.set(x, y, z);
  object.rotation.set(roll, yaw, pitch, 'YXZ');
}

const dummy = new THREE.Object3D();
dummy.rotation.order = 'YXZ';
const hinge = new THREE.Object3D();
dummy.add(hinge);

function setInstance(mesh, i, x, y, z, yaw, scale = 1, pitch = 0, roll = 0) {
  dummy.position.set(x, y, z);
  dummy.rotation.set(roll, yaw, pitch);
  dummy.scale.setScalar(scale);
  dummy.updateMatrix();
  mesh.setMatrixAt(i, dummy.matrix);
}

/** Puts the two wings of the bird that `dummy` was last set to, the `i`th of `wings`, raised `flap`. */
function setWings(wings, i, { hinge: out, up }, flap) {
  for (const side of [-1, 1]) {
    hinge.position.set(0, up, side * out);
    hinge.rotation.set(side > 0 ? flap : Math.PI - flap, 0, 0);
    dummy.updateMatrixWorld(true);
    wings.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), hinge.matrixWorld);
  }
}

/** The V that something swimming along +X leaves behind it on the water, `long` metres of it, from its nose at the origin. */
function wakeGeometry(long, wide) {
  const points = [];
  for (const side of [-1, 1]) {
    const arm = [
      [0, 0, side * wide * 0.18],
      [-long, 0, side * wide],
      [-long * 0.96, 0, side * (wide + 0.12)],
    ];
    points.push(...(side > 0 ? arm : arm.toReversed()));
  }
  return prism(points);
}

/** A ring that spreads on the water and fades: `at(x, z)` starts it. */
function createRipple(group, { x, z }, size = 1.6) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 24).rotateX(-Math.PI / 2), wakeMaterial.clone());
  ring.position.set(x, WATER + 0.07, z);
  ring.visible = false;
  group.add(ring);
  let t = 1;
  return {
    at(x, z) {
      ring.position.set(x, WATER + 0.07, z);
      t = 0;
    },
    update(dt) {
      t = Math.min(1, t + dt / 2.6);
      ring.visible = t < 1;
      ring.scale.setScalar(0.15 + size * t);
      ring.material.opacity = 0.4 * (1 - t);
    },
  };
}

// --- Alligators ---------------------------------------------------------------------------------

/**
 * A place on a bank near (x, z) for an alligator to lie, just above the water and clear of the ways, with
 * open water before it: `{ x, z, dx, dz }`, (dx, dz) the way into the water.
 */
export function bankNear(x, z, reach = 26) {
  for (let r = 0; r <= reach; r += 1) {
    const count = Math.max(1, Math.round(r * 5));
    for (let k = 0; k < count; k++) {
      const [bx, bz] = [x + Math.cos((k / count) * Math.PI * 2) * r, z + Math.sin((k / count) * Math.PI * 2) * r];
      const over = overWater(bx, bz);
      if (over < 0.08 || over > 0.4 || fromWays(bx, bz) < 7) continue;
      for (let turn = 0; turn < 16; turn++) {
        const [dx, dz] = [Math.cos((turn / 16) * Math.PI * 2), Math.sin((turn / 16) * Math.PI * 2)];
        const wet = [25, 15, 7, 4, 11, 20].every(d => overWater(bx + dx * d, bz + dz * d) < (d > 4 ? -0.25 : 0));
        if (wet && [7, 14, 25].every(d => fromWays(bx + dx * d, bz + dz * d) > 7)) return { x: bx, z: bz, dx, dz };
      }
    }
  }
  return null;
}

/** Where the alligators lie, each near a place where the causeway or a track comes by the water. */
const GATORS = [
  { x: 1052, z: 2470 },
  { x: 560, z: 2660 },
  { x: 1020, z: 2835 },
];

/**
 * An alligator asleep on its bank. When the car comes near it gets up on its toes, slides down into the
 * water without any hurry and glides off, to lie further out with its back and its eyes showing; if the car
 * comes close even there it sinks out of sight. Once the car has gone well away it is back on its bank.
 */
export function addGator(group, bank) {
  const { x, z, dx, dz } = bank;
  const [body, tail] = [makeMesh(group, gatorBody()), makeMesh(group, gatorTail())];
  const wake = new THREE.Mesh(wakeGeometry(5, 1.3), wakeMaterial);
  group.add(wake);
  const LENGTH = 24;
  let [along, speed, time, sunk, awake] = [0, 0, 0, 0, false];
  // It lies along the bank rather than nose to the water, and turns as it goes in.
  const rest = facing(dx, dz) + 0.85;
  const position = { x, z };
  // What a car bumps into, until it has gone under.
  const solid = { x, z, radius: 0.9 };
  const settle = () => {
    // A slow bend to one side, as it goes.
    const bend = 3.2 * (1 - Math.cos((along / LENGTH) * Math.PI)) * 0.5;
    position.x = x + dx * along - dz * bend;
    position.z = z + dz * along + dx * bend;
    const yaw = lerp(rest, facing(dx, dz) - 0.18 * Math.sin((along / LENGTH) * Math.PI), smoothstep(along, 0, 3.5));
    const ground = terrainHeight(position.x, position.z);
    const floats = WATER - 0.27 + Math.sin(time * 1.1) * 0.012;
    const y = Math.max(ground - 0.02, floats) - sunk * 0.55;
    const [fx, fz] = [Math.cos(yaw), -Math.sin(yaw)];
    const nose = Math.max(terrainHeight(position.x + fx * 1.2, position.z + fz * 1.2), WATER - 0.27);
    const back = Math.max(terrainHeight(position.x - fx * 1.2, position.z - fz * 1.2), WATER - 0.27);
    const pitch = sunk ? 0 : Math.atan2(nose - back, 2.4);
    const sway = Math.sin(time * 3.2) * Math.min(1, speed) * 0.32;
    place(body, position.x, y, position.z, yaw - sway * 0.18, pitch);
    const bent = yaw + sway + (along === 0 ? 0.35 : 0) * (1 - Math.min(1, speed));
    const tip = Math.cos(pitch) * 0.72;
    place(tail, position.x - fx * tip, y - Math.sin(pitch) * 0.72, position.z - fz * tip, bent, pitch * 0.8);
    wake.visible = speed > 0.12 && floats > ground && sunk < 0.6;
    place(wake, position.x + fx * 1.9, WATER + 0.05, position.z + fz * 1.9, yaw);
    wake.scale.set(0.35 + speed * 0.6, 1, 0.5 + speed * 0.45);
  };
  settle();
  return {
    update(dt, _night, player) {
      time += dt;
      const gap = gapTo(player, position);
      if (gap < 30) awake = true;
      if (gap > 110 && awake) [awake, along, speed, sunk] = [false, 0, 0, 0];
      const left = LENGTH - along;
      // Quicker if the car is nearly upon it, so that it is never in the way for long.
      const pressed = 1 - smoothstep(gap, 9, 18);
      const wanted = awake && left > 0.05 ? Math.min(1.25 + pressed * 2.6, 0.25 + left * 0.22 * (1 + pressed)) : 0;
      speed += clamp(wanted - speed, -dt * 0.9, dt * (0.45 + pressed * 3));
      along = Math.min(LENGTH, along + speed * dt);
      sunk = clamp(sunk + (gap < 10 && along > 8 ? dt * 0.8 : -dt * 0.25), 0, 1);
      settle();
      if (sunk > 0.5) solid.x = solid.z = 1e5;
      else Object.assign(solid, position);
    },
    colliders: [solid],
    getState: () => ({ awake, along, speed, sunk, ...position }),
  };
}

// --- Birds --------------------------------------------------------------------------------------

/**
 * Birds of one `kind` wading or sitting at the first of two `roosts`, each a list of `{ x, z }`, with a `y`
 * for a post or a roof. When the car comes within `shy` metres they go up one after another and fly over to
 * the other roost, and back the next time it comes by them there.
 */
export function addFlock(group, { kind, roosts, shy = 25, mirrored = true }) {
  const look = BIRDS[kind];
  const count = roosts[0].length;
  const standing = makeMesh(group, look.standing(), count);
  const flying = makeMesh(group, look.flying(), count);
  const wings = makeMesh(group, look.wing(), count * 2);
  if (mirrored) group.add(instancedImage(standing));
  for (const mesh of [standing, flying, wings]) mesh.frustumCulled = false;
  const footing = p => p.y ?? Math.max(terrainHeight(p.x, p.z), WATER - 0.55) - 0.02;
  const birds = roosts[0].map((_, k) => ({ wait: 0, t: 1, yaw: k * 2.1 + 0.4 }));
  let [at, time, cool, away] = [0, 0, 0, false];
  const middle = [0, 1].map(k => ({
    x: roosts[k].reduce((sum, p) => sum + p.x, 0) / count,
    z: roosts[k].reduce((sum, p) => sum + p.z, 0) / count,
  }));
  const long = Math.hypot(middle[1].x - middle[0].x, middle[1].z - middle[0].z);
  const [sideX, sideZ] = [-(middle[1].z - middle[0].z) / long, (middle[1].x - middle[0].x) / long];
  const settle = () => {
    birds.forEach((bird, k) => {
      const [from, to] = [roosts[1 - at][k], roosts[at][k]];
      if (bird.t >= 1 || bird.wait > 0) {
        const here = bird.wait > 0 ? from : to;
        // Now and then it leans over to feed, or to look at its feet.
        const pace = 11 + k * 2.3;
        const dip = Math.sin(clamp((time + k * 4.7) % pace, 0, 1.6) * (Math.PI / 1.6)) * look.dip;
        const yaw = (here.yaw ?? bird.yaw) + Math.sin(time * 0.16 + k * 2) * 0.55;
        setInstance(standing, k, here.x, footing(here), here.z, yaw, look.scale * (0.94 + (k % 3) * 0.05), -dip);
        // The ones for flying are kept where it stands, too small to be seen.
        setInstance(flying, k, here.x, footing(here), here.z, 0, 0.001);
        setInstance(wings, k * 2, here.x, footing(here), here.z, 0, 0.001);
        setInstance(wings, k * 2 + 1, here.x, footing(here), here.z, 0, 0.001);
        return;
      }
      setInstance(standing, k, from.x, footing(from), from.z, 0, 0.001);
      // Up and round in a wide curve, all of them to the same side.
      const t = smoothstep(bird.t, -0.12, 1.12) * 1.18 - 0.09;
      const e = clamp(t, 0, 1);
      const bow = Math.sin(e * Math.PI);
      const out = (at ? 1 : -1) * (long * 0.3 + k * 1.4);
      const px = lerp(from.x, to.x, e) + sideX * bow * out;
      const pz = lerp(from.z, to.z, e) + sideZ * bow * out;
      const turn = Math.cos(e * Math.PI) * Math.PI * out;
      const yaw = facing(to.x - from.x + sideX * turn, to.z - from.z + sideZ * turn);
      const low = lerp(footing(from), footing(to), e) + 0.9 * look.scale;
      const y = low + bow * (6.5 + k * 0.7);
      const pitch = 0.3 * Math.cos(e * Math.PI) * (1 - 0.6 * bow);
      setInstance(flying, k, px, y, pz, yaw, look.scale, pitch, 0.18 * bow * (at ? 1 : -1));
      // Hard beats going up, then a few and a glide.
      const glide =
        smoothstep(e, 0.45, 0.6) * (Math.sin(time * 1.3 + k) > 0.2 ? 0.75 : 0) * (1 - smoothstep(e, 0.88, 0.96));
      setWings(wings, k, look, 0.12 + Math.sin(time * look.beat + k * 1.7) * 0.62 * (1 - glide));
    });
    flying.visible = wings.visible = birds.some(bird => bird.t < 1);
    for (const mesh of [standing, flying, wings]) mesh.instanceMatrix.needsUpdate = true;
  };
  settle();
  return {
    update(dt, _night, player) {
      time += dt;
      cool = Math.max(0, cool - dt);
      const near = Math.min(...roosts[at].map(p => gapTo(player, p)));
      if (!away && cool === 0 && near < shy) {
        at = 1 - at;
        away = true;
        birds.forEach((bird, k) => Object.assign(bird, { t: 0, wait: 0.05 + k * 0.45 }));
      }
      if (away) {
        for (const bird of birds) {
          if (bird.wait > 0) bird.wait -= dt;
          else bird.t = Math.min(1, bird.t + dt / Math.max(6, long / 7.5));
        }
        if (birds.every(bird => bird.t >= 1)) [away, cool] = [false, 14];
      }
      settle();
    },
    getState: () => ({ at, away }),
  };
}

/** One bird going round and round an oval about (x, z), `high` over the water: beating a few times and gliding on, or, with `soars`, hardly beating at all. */
export function addCircling(group, { kind, x, z, rx, rz, high, lap, soars = false }) {
  const look = BIRDS[kind];
  const [body, wings] = [makeMesh(group, look.flying()), makeMesh(group, look.wing(), 2)];
  wings.frustumCulled = false;
  let time = 0;
  const settle = () => {
    const a = (time / lap) * Math.PI * 2;
    const [px, pz] = [x + Math.cos(a) * rx, z + Math.sin(a) * rz];
    const yaw = facing(-Math.sin(a) * rx, Math.cos(a) * rz);
    const y = WATER + high * (1 + 0.16 * Math.sin(a * 3));
    const roll = soars ? 0.34 : 0.14;
    dummy.position.set(px, y, pz);
    dummy.rotation.set(roll, yaw, 0);
    dummy.scale.setScalar(look.scale);
    place(body, px, y, pz, yaw, 0, roll);
    body.scale.setScalar(look.scale);
    const beats = soars ? smoothstep(Math.sin(time * 0.31), 0.93, 1) : smoothstep(Math.sin(time * 0.9), -0.1, 0.35);
    setWings(wings, 0, look, 0.1 + Math.sin(time * look.beat) * 0.45 * beats);
    wings.instanceMatrix.needsUpdate = true;
  };
  settle();
  return {
    update(dt) {
      time += dt;
      settle();
    },
  };
}

// --- Turtles on a log ---------------------------------------------------------------------------

/** A fallen cypress lying in the shallows with turtles in a row along it, which slip off one by one as the car comes up and climb out again when it is quiet. */
export function addTurtles(group, { x, z, yaw, obstacles }) {
  const parts = new PartsBuilder();
  const long = 5.2;
  parts.add(new THREE.CylinderGeometry(0.2, 0.32, long, 8), '#8c8273', { rz: Math.PI / 2 - 0.05 });
  parts.add(new THREE.CylinderGeometry(0.06, 0.12, 1.3, 5), '#8c8273', { x: 1.2, y: 0.55, z: 0.25, rx: 0.5, rz: -0.5 });
  parts.add(new THREE.CylinderGeometry(0.205, 0.31, long * 0.4, 8, 1, false, 1.2, 1.6), MOSS, {
    x: -0.9,
    y: 0.02,
    rz: Math.PI / 2 - 0.05,
  });
  const log = parts.mesh();
  place(log, x, WATER + 0.06, z, yaw);
  group.add(log, imageOf(log));
  const [c, s] = [Math.cos(yaw), -Math.sin(yaw)];
  obstacles.push({ ax: x - c * 2.4, az: z - s * 2.4, bx: x + c * 2.4, bz: z + s * 2.4, radius: 0.35 });
  const COUNT = 5;
  const row = makeMesh(group, turtle(), COUNT);
  row.frustumCulled = false;
  const all = Array.from({ length: COUNT }, (_, k) => ({
    along: -1.95 + k * 0.72 + (k > 2 ? 0.45 : 0),
    gone: 0,
    wait: 0,
    ripple: createRipple(group, { x, z }, 1.1),
  }));
  let [shy, quiet] = [false, 0];
  const settle = () => {
    all.forEach(({ along, gone }, k) => {
      const side = k % 2 ? 1 : -1;
      const slide = smoothstep(gone, 0, 1);
      const out = side * slide * 0.75;
      const y = WATER + 0.27 + along * 0.05 - slide * slide * 0.75;
      setInstance(
        row,
        k,
        x + c * along - s * out,
        y,
        z + s * along + c * out,
        yaw + (k % 3) * 0.5 - 0.5,
        0.95 + (k % 3) * 0.14,
        -slide * 0.3,
        -side * slide * 0.8,
      );
    });
    row.instanceMatrix.needsUpdate = true;
  };
  settle();
  return {
    update(dt, _night, player) {
      const gap = gapTo(player, { x, z });
      if (gap < 17 && !shy) {
        shy = true;
        all.forEach((one, k) => (one.wait = 0.2 + ((k * 3) % COUNT) * 0.55));
      }
      quiet = gap > 45 ? quiet + dt : 0;
      if (shy && quiet > 12) shy = false;
      all.forEach((one, k) => {
        one.wait -= dt;
        const before = one.gone;
        if (shy && one.wait < 0) one.gone = Math.min(1, one.gone + dt / 0.8);
        else if (!shy) one.gone = Math.max(0, one.gone - dt / 5);
        if (shy && before < 0.6 && one.gone >= 0.6) {
          const side = k % 2 ? 1 : -1;
          one.ripple.at(x + c * one.along - s * side * 0.7, z + s * one.along + c * side * 0.7);
        }
        one.ripple.update(dt);
      });
      settle();
    },
    getState: () => ({ shy, gone: all.map(one => one.gone) }),
  };
}

// --- The otter ----------------------------------------------------------------------------------

/** An otter at play: round a little pool it goes, over and under the water, and lies still a while to look about; it goes under when the car is close and is up again further on. */
export function addOtter(group, { x, z, radius }) {
  const body = makeMesh(group, otter());
  body.scale.setScalar(1.25);
  const wake = new THREE.Mesh(wakeGeometry(2.6, 0.75), wakeMaterial);
  group.add(wake);
  const ripple = createRipple(group, { x, z }, 1.7);
  let [a, time, speed, under, was] = [0, 0, 1, 0, 0];
  const settle = () => {
    const [px, pz] = [x + Math.cos(a) * radius, z + Math.sin(a) * radius * 0.7];
    const yaw = facing(-Math.sin(a) * radius, Math.cos(a) * radius * 0.7);
    // It goes along in shallow hoops, its back showing and then not.
    const hoop = Math.sin(time * 2.4) * Math.min(1, speed);
    const y = WATER + 0.02 + hoop * 0.13 - under * 0.6;
    place(body, px, y, pz, yaw, Math.cos(time * 2.4) * 0.32 * Math.min(1, speed) - under * 0.7);
    wake.visible = under < 0.3 && speed > 0.4;
    place(wake, px + Math.cos(yaw) * 0.7, WATER + 0.05, pz - Math.sin(yaw) * 0.7, yaw);
    return [px, pz];
  };
  settle();
  return {
    update(dt, _night, player) {
      time += dt;
      // Swimming about for a time, and then still for a few seconds.
      const resting = time % 23 > 17;
      speed += clamp((resting ? 0 : 1) - speed, -dt, dt);
      a = (a + (dt * (speed * 1.5 + 0.05)) / radius) % (Math.PI * 2);
      const [px, pz] = settle();
      const dive = gapTo(player, { x: px, z: pz }) < 11 || (!resting && time % 9 < 1.8);
      was = under;
      under = clamp(under + (dive ? dt * 1.6 : -dt * 1.2), 0, 1);
      if ((was < 0.4 && under >= 0.4) || (was > 0.4 && under <= 0.4)) ripple.at(px, pz);
      ripple.update(dt);
    },
  };
}

// --- The panther --------------------------------------------------------------------------------

/** From one thicket to the other, across the clearing in the north-east. */
export const PANTHER = { from: { x: 1040, z: 2328 }, to: { x: 1094, z: 2284 } };

/**
 * A panther, once a visit: when the car is on that side of the swamp but still a good way off, it steps out
 * of one thicket, walks across the clearing, stops half way to look at the car, and goes in at the other.
 */
export function addPanther(group) {
  const { from, to } = PANTHER;
  // A little bigger than life, to be made out from the causeway.
  const SCALE = 1.25;
  const long = Math.hypot(to.x - from.x, to.z - from.z);
  const [ux, uz] = [(to.x - from.x) / long, (to.z - from.z) / long];
  const body = makeMesh(group, pantherBody());
  const legs = makeMesh(group, pantherLeg(), 4);
  legs.frustumCulled = false;
  body.visible = legs.visible = false;
  let [along, looked, seen, stride] = [0, 0, false, 0];
  body.scale.setScalar(SCALE);
  const settle = pace => {
    const [x, z] = [from.x + ux * along, from.z + uz * along];
    const yaw = facing(ux, uz) + 0.06 * Math.sin(along * 0.2);
    const y = terrainHeight(x, z);
    place(body, x, y + Math.sin(stride * 2) * 0.015, z, yaw);
    [
      [0.42, 0.13, 0],
      [0.42, -0.13, Math.PI],
      [-0.44, 0.13, Math.PI * 0.5],
      [-0.44, -0.13, Math.PI * 1.5],
    ].forEach(([lx, lz, phase], k) => {
      const [cy, sy] = [Math.cos(yaw), Math.sin(yaw)];
      setInstance(
        legs,
        k,
        x + (lx * cy + lz * sy) * SCALE,
        y + 0.63 * SCALE,
        z + (lz * cy - lx * sy) * SCALE,
        yaw,
        SCALE,
        Math.sin(stride + phase) * 0.42 * pace,
      );
    });
    legs.instanceMatrix.needsUpdate = true;
  };
  settle(0);
  along = -1;
  return {
    update(dt, _night, player) {
      const gap = gapTo(player, { x: from.x + ux * Math.max(along, 0), z: from.z + uz * Math.max(along, 0) });
      if (gap > 260) seen = false;
      if (along < 0 && !seen && gap < 125 && gap > 45) [along, looked, seen] = [0, 0, true];
      if (along < 0) return;
      const looking = along > long * 0.45 && looked < 3.2 && gap > 40;
      if (looking) looked += dt;
      const speed = looking ? 0 : gap < 24 ? 9 : gap < 40 ? 3.6 : 1.5;
      along += speed * dt;
      stride += speed * dt * 3.6;
      if (along >= long) along = -1;
      body.visible = legs.visible = along >= 0;
      if (along >= 0) settle(looking ? 0 : 1);
    },
    getState: () => ({ along, seen, looked }),
  };
}

// --- All of them --------------------------------------------------------------------------------

/** The nearest place to (x, z) that `fits`, looked for in rings. */
function spotNear(x, z, fits, reach = 30) {
  for (let r = 0; r <= reach; r += 1) {
    const count = Math.max(1, Math.round(r * 4));
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2;
      const spot = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r };
      if (fits(spot.x, spot.z)) return spot;
    }
  }
  return null;
}

/** `count` places to wade about (x, z), knee deep and apart from each other, and off the ways. */
function shallows(x, z, count) {
  const spots = [];
  for (let k = 0; k < count; k++) {
    const spot = spotNear(x, z, (px, pz) => {
      const over = overWater(px, pz);
      return (
        over < -0.1 &&
        over > -0.42 &&
        fromWays(px, pz) > 6.5 &&
        spots.every(p => Math.hypot(p.x - px, p.z - pz) > 2.3 + k * 0.25)
      );
    });
    if (spot) spots.push(spot);
  }
  return spots;
}

const WADERS = [
  { name: 'heron', kind: 'heron', count: 1, at: [1080, 2590], then: [1100, 2650] },
  { name: 'egrets', kind: 'egret', count: 4, at: [735, 2776], then: [800, 2822] },
  { name: 'spoonbills', kind: 'spoonbill', count: 4, at: [588, 2408], then: [655, 2400] },
];

/** The pelicans: one to a post of the cabin's jetty (`posts`, { x, y, z }), and one of them out over the lagoon. */
export function* pelicanSlices(kit, posts) {
  // From the posts by the causeway they go over to the ones by the cabin, and back.
  const roosts = [posts.slice(-2), posts.slice(0, 2)];
  if (posts.length >= 4)
    yield* kit.stand(
      'swamp-pelicans',
      group => addFlock(group, { kind: 'pelican', roosts, shy: 13, mirrored: false }),
      { sight: 200, roams: 20 },
    );
  yield* kit.stand(
    'swamp-pelican',
    group => addCircling(group, { kind: 'pelican', x: 916, z: 2560, rx: 78, rz: 104, high: 4.5, lap: 62 }),
    {
      sight: 380,
      roams: 110,
    },
  );
}

/** The animals that go in before anything grows, as it is kept from hiding them. */
export function* wildSlices(kit) {
  for (const [k, spot] of GATORS.entries()) {
    yield 'banks';
    const bank = bankNear(spot.x, spot.z);
    if (!bank) continue;
    keepOpen(bank.x, bank.z, 9);
    keepOpen(bank.x + bank.dx * 6, bank.z + bank.dz * 6, 9);
    yield* kit.stand(`swamp-gator-${k}`, group => addGator(group, bank), { sight: 150, roams: 30 });
  }
  for (const { name, kind, count, at, then } of WADERS) {
    const roosts = [shallows(...at, count), shallows(...then, count)];
    if (roosts.some(roost => roost.length < count)) continue;
    for (const roost of roosts) for (const { x, z } of roost) keepOpen(x, z, 7.5);
    yield* kit.stand(`swamp-${name}`, group => addFlock(group, { kind, roosts }), { sight: 180, roams: 60 });
  }
  const log = spotNear(
    652,
    2338,
    (x, z) =>
      overWater(x, z) < -0.2 && overWater(x + 3, z) < -0.15 && overWater(x - 3, z) < -0.15 && fromWays(x, z) > 9.5,
  );
  if (log) {
    keepOpen(log.x, log.z, 12);
    yield* kit.stand('swamp-turtles', (group, obstacles) => addTurtles(group, { ...log, yaw: 0.35, obstacles }), {
      sight: 150,
    });
  }
  const pool = spotNear(790, 2778, (x, z) => {
    for (let k = 0; k < 10; k++) {
      const [px, pz] = [x + Math.cos(k * 0.628) * 6, z + Math.sin(k * 0.628) * 4.2];
      if (overWater(px, pz) > -0.3 || fromWays(px, pz) < 6) return false;
    }
    return true;
  });
  if (pool) {
    keepOpen(pool.x, pool.z, 12);
    yield* kit.stand('swamp-otter', group => addOtter(group, { ...pool, radius: 5 }), { sight: 130, roams: 7 });
  }
  // The grass is short where the panther walks, and on the side towards the causeway.
  for (let t = 0; t <= 1; t += 0.1)
    keepOpen(lerp(PANTHER.from.x, PANTHER.to.x, t) - 3, lerp(PANTHER.from.z, PANTHER.to.z, t) + 4, 13);
  yield* kit.stand('swamp-panther', group => addPanther(group), { sight: 260, roams: 90 });
  yield* kit.stand(
    'swamp-kite',
    group => addCircling(group, { kind: 'kite', x: 860, z: 2480, rx: 95, rz: 70, high: 38, lap: 75, soars: true }),
    {
      sight: 420,
      roams: 110,
    },
  );
}
