// The swamp's animals, each at a place of its own a good way from the next, so that a drive meets them
// one at a time: alligators asleep on the banks, that slide into the water as the car comes up; a
// heron, egrets and spoonbills wading, that fly off to another shallow; pelicans on the cabin's posts,
// one of them going round the lagoon, and a kite high over it; turtles on a log; an otter; and a panther
// that crosses a clearing once, a long way off. None of them minds the car for long, and each costs
// nothing until the camera is near (see `stand` in farbuild.js). They are models made in Blender, whose
// pieces turn on each other: all of one place's are one mesh (see rainforest-troupe.js).
import * as THREE from 'three';
import { clamp, createRandom, lerp, smoothstep } from '../../core/math.js';
import { prism } from '../build.js';
import { terrainHeight } from '../terrain.js';
import { SWAMP, WATER } from '../swamp.js';
import { addModel, modelReady, createTroupe } from './rainforest-troupe.js';
import { keepOpen, overWater } from './swampplants.js';
import { driftLog } from './swamptimber.js';
import { imageOf } from './swampwater.js';

/** Turned this way, a model faces along +X, its right side to +Z. */
const ALONG_X = { turn: -Math.PI / 2 };

/** What `build(group, obstacles)` makes of the model `name`, whose shapes are got ready first, a slice at a time. */
const of = (name, build) =>
  function* (group, obstacles) {
    yield* modelReady(name, ALONG_X);
    return build(group, obstacles);
  };
/** The yaw that then faces it along (dx, dz). */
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

/** Puts a mesh, or a piece of a troupe, at (x, y, z), facing `yaw`, its nose up by `pitch` and over to its right by `roll`. */
function place(object, x, y, z, yaw, pitch = 0, roll = 0) {
  (object.at ?? object.position).set(x, y, z);
  (object.turn ?? object.rotation).set(roll, yaw, pitch, 'YXZ');
}

/** A troupe in a group of its own at `middle`, so that whatever else stands in `group` stays where it is in the world. */
function troupeIn(group, middle) {
  const own = new THREE.Group();
  group.add(own);
  return Object.assign(createTroupe(own, middle), { group: own });
}

/** The V that something swimming along +X leaves behind it on the water, `long` metres of it, from its nose at the origin: two thin arms bending in at their ends, drawn out to nothing. */
function wakeGeometry(long, wide) {
  const points = [];
  const COUNT = 5;
  for (const side of [-1, 1]) {
    const edge = (t, way) => {
      const thick = 0.034 * long * Math.sin(Math.PI * Math.min(1, t * 1.02)) * (0.5 + t * 0.5);
      return [-long * t, 0, side * (wide * (0.12 + 0.88 * t ** 0.8) + way * thick * 0.5)];
    };
    for (let k = 0; k < COUNT; k++) {
      const [a, b, c, d] = [
        edge(k / COUNT, -1),
        edge(k / COUNT, 1),
        edge((k + 1) / COUNT, 1),
        edge((k + 1) / COUNT, -1),
      ];
      points.push(...(side > 0 ? [a, d, c, a, c, b] : [a, c, d, a, b, c]));
    }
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

/** How deep an alligator lies in the water, up to its back and its eyes. */
const AFLOAT = 0.33;

/** Where the alligators lie, each near a place where the causeway or a track comes by the water. */
const GATORS = [
  { x: 1052, z: 2470 },
  { x: 560, z: 2660 },
  { x: 1020, z: 2835 },
];

/** Its legs: [name, which side it is on, where in its step it is]. */
const LEGS = [
  ['leg.fr', 1, 0],
  ['leg.fl', -1, Math.PI],
  ['leg.rr', 1, Math.PI],
  ['leg.rl', -1, 0],
];

/**
 * An alligator asleep on its bank. When the car comes near it gets up on its toes, slides down into the
 * water without any hurry and glides off, to lie further out with its back and its eyes showing; if the car
 * comes close even there it sinks out of sight. Once the car has gone well away it is back on its bank.
 */
export function addGator(group, bank) {
  const { x, z, dx, dz } = bank;
  const LENGTH = 24;
  const middle = { x: x + dx * LENGTH * 0.5, y: WATER, z: z + dz * LENGTH * 0.5 };
  const troupe = troupeIn(group, middle);
  const gator = addModel(troupe, 'alligator', null, ALONG_X);
  const wake = new THREE.Mesh(wakeGeometry(5, 1.3), wakeMaterial);
  group.add(wake);
  let [along, speed, time, sunk, awake, alert] = [0, 0, 0, 0, false, 0];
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
    const floats = WATER - AFLOAT + Math.sin(time * 1.1) * 0.012;
    // Its belly is well down in the grass.
    const y = Math.max(ground - 0.14, floats) - sunk * 0.55;
    const [fx, fz] = [Math.cos(yaw), -Math.sin(yaw)];
    const nose = Math.max(terrainHeight(position.x + fx * 1.2, position.z + fz * 1.2), WATER - AFLOAT);
    const back = Math.max(terrainHeight(position.x - fx * 1.2, position.z - fz * 1.2), WATER - AFLOAT);
    const pitch = sunk ? 0 : Math.atan2(nose - back, 2.4);
    // It lies as the bank slopes across it, too.
    const beside = side => Math.max(terrainHeight(position.x - fz * side, position.z + fx * side), WATER - AFLOAT);
    const roll = sunk ? 0 : Math.atan2(beside(-0.5) - beside(0.5), 1);
    const going = Math.min(1, speed);
    if (gator) {
      const { body, head } = gator;
      const beat = time * 3.2;
      place(
        body,
        position.x - middle.x,
        y - WATER,
        position.z - middle.z,
        yaw - Math.sin(beat) * going * 0.06,
        pitch,
        roll,
      );
      // Asleep it lies with its tail in a bend. When it goes, a wave runs down it from its hips.
      const bent = along === 0 ? 0.17 * (1 - going) : 0;
      ['tail', 'tail.mid', 'tail.tip'].forEach((part, k) => {
        gator[part].turn.set(
          0,
          bent * (1 + k * 0.5) + Math.sin(beat - k * 1.05) * going * (0.15 + k * 0.05),
          -pitch * 0.3,
        );
      });
      head.turn.set(0, Math.sin(beat + 0.7) * going * 0.05, lerp(-0.03, 0.09, alert));
      // On land it walks, a leg and the one across from it together, and in the water its legs lie back along its sides.
      const swims = smoothstep(floats - ground, -0.12, 0.12);
      for (const [part, side, phase] of LEGS) {
        const step = Math.sin(along * 4.2 + phase) * going * (1 - swims);
        gator[part].turn.set(
          0,
          side * (swims * going * 1.15) + step * 0.42,
          Math.max(0, Math.cos(along * 4.2 + phase)) * going * (1 - swims) * 0.2,
        );
      }
      troupe.pose();
    }
    wake.visible = speed > 0.12 && floats > ground && sunk < 0.6;
    place(wake, position.x + fx * 1.9, WATER + 0.05, position.z + fz * 1.9, yaw);
    wake.scale.set(0.35 + speed * 0.6, 1, 0.5 + speed * 0.45);
  };
  settle();
  troupe.done(LENGTH * 0.5 + 4);
  return {
    update(dt, _night, player) {
      time += dt;
      const gap = gapTo(player, position);
      // It lifts its head a moment before it moves.
      alert = clamp(alert + (awake ? dt * 1.4 : -dt), 0, 1);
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

/** How each kind of bird is drawn: how big, how high up its own model its middle is, how fast it beats its wings, and how it holds itself. */
const BIRDS = {
  heron: { scale: 1.26, high: 1, beat: 5.6, wades: true, tucks: true },
  egret: { scale: 1.06, high: 1, beat: 6.4, wades: true, tucks: true },
  spoonbill: { scale: 1.02, high: 1, beat: 7.4, wades: true },
  pelican: { scale: 1.12, high: 0.5, beat: 5 },
  kite: { scale: 1.35, high: 1, beat: 5 },
};

/** Takes a bird's piece out of sight, or puts it back. */
const show = (piece, on) => piece.size.setScalar(on ? 1 : 0.001);

/** Puts a bird of the troupe down on its feet: `dip` of the way down to feed or to look at its feet, its head turned by `look`. */
function stands(bird, look, { dip, head }) {
  const { neck, crook, fold } = bird;
  show(fold, true);
  for (const side of ['l', 'r']) show(bird[`wing.${side}`], false);
  if (look.wades) {
    // Down on its long neck, the bill following it into the water, while its body only tips a little.
    neck.turn.set(0, head * 0.35 * (1 - dip), -1.35 * dip);
    crook.turn.set(0, head * 0.35 * (1 - dip), -1.6 * dip + 0.06 * (1 - dip));
    bird.head.turn.set(0, head * 0.5 * (1 - dip), 1.75 * dip - 0.06);
    // Not altogether straight on its legs: they hang from a body that leans.
    for (const side of ['l', 'r']) bird[`leg.${side}`].turn.set(0, 0, 0.12 * dip);
    bird.body.turn.z = -0.12 * dip;
  } else {
    neck.turn.set(0, head * 0.6, -0.16 * dip);
    bird.head.turn.set(0, head * 0.6, -0.22 * dip);
    show(bird.feet, true);
  }
}

/** And in the air: its wings raised by `flap` and their outer halves by `tip` more, its legs out behind it and its neck as its kind holds it. */
function flies(bird, look, { flap, tip, pitch }) {
  const { neck, crook, fold } = bird;
  if (fold) show(fold, false);
  for (const [side, way] of [
    ['l', 1],
    ['r', -1],
  ]) {
    show(bird[`wing.${side}`], true);
    bird[`wing.${side}`].turn.set(way * flap, 0, 0);
    bird[`hand.${side}`].turn.set(way * tip, 0, 0);
  }
  if (look.wades) {
    bird.body.turn.z = pitch - 0.34;
    for (const side of ['l', 'r']) bird[`leg.${side}`].turn.set(0, 0, -1.2);
    // Herons fold their necks back on their shoulders; a spoonbill holds its out before it.
    const [low, high] = look.tucks ? [-0.95, 1.72] : [-0.42, -1.1];
    neck.turn.set(0, 0, low + 0.2);
    crook.turn.set(0, 0, high);
    bird.head.turn.set(0, 0, 0.14 - low - high);
  } else if (neck) {
    // A pelican lies level, its head drawn back on its shoulders and its bill out before it, its feet up out of sight.
    bird.body.turn.z = pitch - 0.45;
    neck.turn.set(0, 0, 1.32);
    bird.head.turn.set(0, 0, -0.2);
    show(bird.feet, false);
  }
}

/**
 * Birds of one `kind` wading or sitting at the first of two `roosts`, each a list of `{ x, z }`, with a `y`
 * for a post or a roof. When the car comes within `shy` metres they go up one after another and fly over to
 * the other roost, and back the next time it comes by them there.
 */
export function addFlock(group, { kind, roosts, shy = 25, mirrored = true }) {
  const look = BIRDS[kind];
  const count = roosts[0].length;
  const footing = p => p.y ?? Math.max(terrainHeight(p.x, p.z), WATER - 0.55) - 0.02;
  const middle = [0, 1].map(k => ({
    x: roosts[k].reduce((sum, p) => sum + p.x, 0) / count,
    z: roosts[k].reduce((sum, p) => sum + p.z, 0) / count,
  }));
  const long = Math.hypot(middle[1].x - middle[0].x, middle[1].z - middle[0].z);
  const [sideX, sideZ] = [-(middle[1].z - middle[0].z) / long, (middle[1].x - middle[0].x) / long];
  const heart = { x: (middle[0].x + middle[1].x) / 2, y: WATER, z: (middle[0].z + middle[1].z) / 2 };
  const troupe = troupeIn(group, heart);
  const birds = roosts[0].map((_, k) => ({
    wait: 0,
    t: 1,
    yaw: k * 2.1 + 0.4,
    size: look.scale * (0.94 + (k % 3) * 0.05),
    pieces: addModel(troupe, kind, null, { ...ALONG_X, high: look.high }),
  }));
  let [at, time, cool, away] = [0, 0, 0, false];
  const settle = () => {
    birds.forEach((bird, k) => {
      const { pieces, size } = bird;
      if (!pieces) return;
      const { body } = pieces;
      body.size.setScalar(size);
      const [from, to] = [roosts[1 - at][k], roosts[at][k]];
      if (bird.t >= 1 || bird.wait > 0) {
        const here = bird.wait > 0 ? from : to;
        // Now and then it leans over to feed, or to look at its feet, and it is always turning its head.
        const pace = 11 + k * 2.3;
        const own = (time + k * 4.7) % pace;
        const dip = smoothstep(own, 0, 0.8) * (1 - smoothstep(own, 1.5, 2.6));
        const yaw = (here.yaw ?? bird.yaw) + Math.sin(time * 0.16 + k * 2) * 0.55;
        place(body, here.x - heart.x, footing(here) + look.high * size - WATER, here.z - heart.z, yaw);
        stands(pieces, look, { dip, head: Math.round(Math.sin(time * 0.37 + k * 3.1) * 1.6) * 0.45 * bird.calm });
        bird.calm = Math.min(1, bird.calm + 0.02);
        return;
      }
      bird.calm = 0;
      // Up and round in a wide curve, all of them to the same side.
      const t = smoothstep(bird.t, -0.12, 1.12) * 1.18 - 0.09;
      const e = clamp(t, 0, 1);
      const bow = Math.sin(e * Math.PI);
      const out = (at ? 1 : -1) * (long * 0.3 + k * 1.4);
      const px = lerp(from.x, to.x, e) + sideX * bow * out;
      const pz = lerp(from.z, to.z, e) + sideZ * bow * out;
      const turn = Math.cos(e * Math.PI) * Math.PI * out;
      const yaw = facing(to.x - from.x + sideX * turn, to.z - from.z + sideZ * turn);
      const low = lerp(footing(from), footing(to), e) + look.high * size;
      const y = low + bow * (6.5 + k * 0.7);
      const pitch = 0.3 * Math.cos(e * Math.PI) * (1 - 0.6 * bow);
      place(body, px - heart.x, y - WATER, pz - heart.z, yaw, pitch, 0.18 * bow * (at ? 1 : -1));
      // Hard beats going up, then a few and a glide.
      const glide =
        smoothstep(e, 0.45, 0.6) * (Math.sin(time * 1.3 + k) > 0.2 ? 0.75 : 0) * (1 - smoothstep(e, 0.88, 0.96));
      bird.glide += clamp(glide - bird.glide, -0.05, 0.05);
      const beat = time * look.beat + k * 1.7;
      flies(pieces, look, {
        flap: 0.12 + Math.sin(beat) * 0.62 * (1 - bird.glide),
        tip: -0.06 + Math.sin(beat - 0.9) * 0.45 * (1 - bird.glide),
        pitch,
      });
    });
    troupe.pose();
  };
  for (const bird of birds) Object.assign(bird, { calm: 1, glide: 0 });
  settle();
  // They swing out to the side by up to a third of the way they fly.
  const mesh = troupe.done(long * 0.62 + count * 2 + 8);
  mesh.castShadow = false;
  if (mirrored) troupe.group.add(imageOf(mesh));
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
  const heart = { x, y: WATER + high, z };
  const troupe = troupeIn(group, heart);
  const bird = addModel(troupe, kind, null, { ...ALONG_X, high: look.high });
  let time = 0;
  const settle = () => {
    if (!bird) return;
    const a = (time / lap) * Math.PI * 2;
    const yaw = facing(-Math.sin(a) * rx, Math.cos(a) * rz);
    const { body, tail } = bird;
    body.size.setScalar(look.scale);
    place(body, Math.cos(a) * rx, high * 0.16 * Math.sin(a * 3), Math.sin(a) * rz, yaw, 0, soars ? 0.34 : 0.14);
    const beats = soars ? smoothstep(Math.sin(time * 0.31), 0.93, 1) : smoothstep(Math.sin(time * 0.9), -0.1, 0.35);
    const beat = time * look.beat;
    flies(bird, look, {
      flap: 0.1 + Math.sin(beat) * 0.45 * beats,
      tip: -0.05 + Math.sin(beat - 0.9) * 0.4 * beats,
      pitch: 0,
    });
    // It steers with its tail, twisting it this way and that.
    tail?.turn.set(Math.sin(time * 0.7) * 0.35, Math.sin(time * 0.43 + 1) * 0.12, 0);
    troupe.pose();
  };
  settle();
  troupe.done(Math.max(rx, rz) + 4).castShadow = false;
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
  const random = createRandom(7561);
  const log = driftLog(random);
  place(log, x, WATER + 0.06, z, yaw);
  group.add(log, imageOf(log));
  const [c, s] = [Math.cos(yaw), -Math.sin(yaw)];
  obstacles.push({ ax: x - c * 2.4, az: z - s * 2.4, bx: x + c * 2.4, bz: z + s * 2.4, radius: 0.35 });
  const COUNT = 5;
  const troupe = troupeIn(group, { x, y: WATER, z });
  const all = Array.from({ length: COUNT }, (_, k) => ({
    along: -1.95 + k * 0.72 + (k > 2 ? 0.45 : 0),
    gone: 0,
    wait: 0,
    ripple: createRipple(group, { x, z }, 1.1),
    pieces: addModel(troupe, 'slider', null, ALONG_X),
  }));
  let [shy, quiet, time] = [false, 0, 0];
  const settle = () => {
    all.forEach(({ along, gone, pieces }, k) => {
      if (!pieces) return;
      const side = k % 2 ? 1 : -1;
      const slide = smoothstep(gone, 0, 1);
      const out = side * slide * 0.75;
      const y = WATER + 0.27 + along * 0.05 - slide * slide * 0.75;
      const { body, head } = pieces;
      body.size.setScalar(1 + (k % 3) * 0.14);
      place(
        body,
        c * along - s * out,
        y - WATER,
        s * along + c * out,
        yaw + (k % 3) * 0.5 - 0.5,
        -slide * 0.3,
        -side * slide * 0.8,
      );
      // Its head goes from side to side, a look at a time, and is drawn in when it is afraid.
      const look = Math.round(Math.sin(time * 0.31 + k * 2.4) * 1.5) * 0.5;
      all[k].look = (all[k].look ?? 0) + clamp(look - (all[k].look ?? 0), -0.03, 0.03);
      head.turn.set(0, all[k].look, 0.1 * Math.sin(time * 0.23 + k));
      head.at.copy(head.rest).x -= 0.13 * smoothstep(gone, 0, 0.2);
    });
    troupe.pose();
  };
  settle();
  troupe.done(4).castShadow = false;
  return {
    update(dt, _night, player) {
      time += dt;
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
  const troupe = troupeIn(group, { x, y: WATER, z });
  const otter = addModel(troupe, 'otter', null, { ...ALONG_X, high: 0.5 });
  otter?.body.size.setScalar(1.22);
  const wake = new THREE.Mesh(wakeGeometry(2.6, 0.75), wakeMaterial);
  group.add(wake);
  const ripple = createRipple(group, { x, z }, 1.7);
  let [a, time, speed, under, was, turned] = [0, 0, 1, 0, 0, 0];
  const settle = () => {
    const [px, pz] = [x + Math.cos(a) * radius, z + Math.sin(a) * radius * 0.7];
    const yaw = facing(-Math.sin(a) * radius, Math.cos(a) * radius * 0.7);
    // It goes along in shallow hoops, its back showing and then not.
    const hoop = Math.sin(time * 2.4) * Math.min(1, speed);
    const y = WATER + 0.02 + hoop * 0.13 - under * 0.6;
    if (otter) {
      const { body, head, hips, tail } = otter;
      const going = Math.min(1, speed);
      const bend = k => Math.cos(time * 2.4 - k * 0.8) * going;
      place(body, px - x, y - WATER, pz - z, yaw, bend(0) * 0.26 - under * 0.7);
      // Its back bends as it goes, and what is behind follows what is in front. Lying still it looks about it.
      hips.turn.set(0, 0, (bend(1) - bend(0)) * 0.3);
      tail.turn.set(0, Math.sin(time * 1.7) * 0.22, (bend(2) - bend(1)) * 0.45);
      const look = Math.round(Math.sin(time * 0.9) * 1.4) * 0.6 * (1 - going);
      turned += clamp(look - turned, -0.05, 0.05);
      head.turn.set(0, turned, -bend(0) * 0.2 + 0.3 * (1 - going));
      troupe.pose();
    }
    wake.visible = under < 0.3 && speed > 0.4;
    place(wake, px + Math.cos(yaw) * 0.7, WATER + 0.05, pz - Math.sin(yaw) * 0.7, yaw);
    return [px, pz];
  };
  settle();
  troupe.done(radius + 2).castShadow = false;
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

/** Its legs: [name, where in its stride it is, whether it is a hind leg]. */
const PAWS = [
  ['leg.fr', 0, false],
  ['leg.fl', Math.PI, false],
  ['leg.rr', Math.PI * 0.5, true],
  ['leg.rl', Math.PI * 1.5, true],
];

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
  const middle = { x: (from.x + to.x) / 2, y: WATER, z: (from.z + to.z) / 2 };
  const troupe = troupeIn(group, middle);
  const panther = addModel(troupe, 'panther', null, ALONG_X);
  let [along, looked, seen, stride, turned, going] = [0, 0, false, 0, 0, 0];
  panther?.body.size.setScalar(SCALE);
  const settle = (pace, player = null, dt = 0) => {
    if (!panther) return;
    const { body, head, tail } = panther;
    const [x, z] = [from.x + ux * along, from.z + uz * along];
    const yaw = facing(ux, uz) + 0.06 * Math.sin(along * 0.2);
    const y = terrainHeight(x, z);
    going += clamp(pace - going, -dt * 3, dt * 3);
    place(
      body,
      x - middle.x,
      y - WATER + Math.sin(stride * 2) * 0.015 * going,
      z - middle.z,
      yaw,
      Math.sin(stride * 2 + 1) * 0.012 * going,
    );
    for (const [part, phase, hind] of PAWS) {
      // Each leg swings from its shoulder or its hip, and folds as it comes forward.
      panther[part].turn.z = Math.sin(stride + phase) * 0.36 * going;
      panther[`${part}.low`].turn.z = -(hind ? 0.55 : 0.75) * Math.max(0, Math.cos(stride + phase)) ** 1.5 * going;
    }
    // It carries its head low and level, and when it stops lifts it and turns it to the car.
    const to = pace || !player ? 0 : Math.atan2(-(player.z - z), player.x - x) - yaw;
    const round = clamp(Math.atan2(Math.sin(to), Math.cos(to)), -1.35, 1.35);
    turned += clamp(round - turned, -dt * 2.2, dt * 2.2);
    head.turn.set(0, turned, lerp(0.05, -0.14, going) + Math.sin(stride * 2) * 0.03 * going);
    tail.turn.set(0, Math.sin(stride * 0.5) * 0.16, 0);
    panther['tail.tip'].turn.set(0, Math.sin(stride * 0.5 - 1) * 0.3, 0.12 * Math.sin(stride * 0.37));
    troupe.pose();
  };
  settle(0);
  const mesh = troupe.done(long * 0.5 + 3);
  mesh.visible = false;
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
      mesh.visible = along >= 0;
      if (along >= 0) settle(looking ? 0 : 1, player, dt);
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
      of('pelican', group => addFlock(group, { kind: 'pelican', roosts, shy: 13, mirrored: false })),
      { sight: 200, roams: 20 },
    );
  yield* kit.stand(
    'swamp-pelican',
    of('pelican', group =>
      addCircling(group, { kind: 'pelican', x: 916, z: 2560, rx: 78, rz: 104, high: 4.5, lap: 62 }),
    ),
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
    yield* kit.stand(
      `swamp-gator-${k}`,
      of('alligator', group => addGator(group, bank)),
      { sight: 150, roams: 30 },
    );
  }
  for (const { name, kind, count, at, then } of WADERS) {
    const roosts = [shallows(...at, count), shallows(...then, count)];
    if (roosts.some(roost => roost.length < count)) continue;
    for (const roost of roosts) for (const { x, z } of roost) keepOpen(x, z, 7.5);
    yield* kit.stand(
      `swamp-${name}`,
      of(kind, group => addFlock(group, { kind, roosts })),
      { sight: 180, roams: 60 },
    );
  }
  const log = spotNear(
    652,
    2338,
    (x, z) =>
      overWater(x, z) < -0.2 && overWater(x + 3, z) < -0.15 && overWater(x - 3, z) < -0.15 && fromWays(x, z) > 9.5,
  );
  if (log) {
    keepOpen(log.x, log.z, 12);
    yield* kit.stand(
      'swamp-turtles',
      of('slider', (group, obstacles) => addTurtles(group, { ...log, yaw: 0.35, obstacles })),
      {
        sight: 150,
      },
    );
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
    yield* kit.stand(
      'swamp-otter',
      of('otter', group => addOtter(group, { ...pool, radius: 5 })),
      { sight: 130, roams: 7 },
    );
  }
  // The grass is short where the panther walks, and on the side towards the causeway.
  for (let t = 0; t <= 1; t += 0.1)
    keepOpen(lerp(PANTHER.from.x, PANTHER.to.x, t) - 3, lerp(PANTHER.from.z, PANTHER.to.z, t) + 4, 13);
  yield* kit.stand(
    'swamp-panther',
    of('panther', group => addPanther(group)),
    { sight: 260, roams: 90 },
  );
  yield* kit.stand(
    'swamp-kite',
    of('kite', group =>
      addCircling(group, { kind: 'kite', x: 860, z: 2480, rx: 95, rz: 70, high: 38, lap: 75, soars: true }),
    ),
    {
      sight: 420,
      roams: 110,
    },
  );
}
