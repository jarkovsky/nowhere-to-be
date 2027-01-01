// The small people and animals that stand about the foothills' sites: a farmer, a sawyer who waves,
// pickers in the orchard, a shepherd, and a dog, a cat and a goat. The people are the modelled
// ones (see ../people.js), dressed in the colours a call gives and in what their trade wears; the
// cat and the dog are blocky, with bevelled edges.
import * as THREE from 'three';
import { animalKit, standingShape } from '../animals.js';
import { ANIMAL_BEVEL, PartsBuilder, smoothColorMaterial } from '../build.js';
import { KINDS } from '../herds.js';
import { FAR, POSES, farFigure, figure, handsOf, jointIn, limb, lookFrom, nothing } from '../people.js';

/** Adds `geometry` (already coloured) to `parts` placed by `{ x, y, z, ry, s }`. */
export function place(parts, geometry, { x = 0, y = 0, z = 0, ry = 0, s = 1 } = {}) {
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry),
    new THREE.Vector3(s, s, s),
  );
  // Where the models have not come there is nobody to place.
  if (!geometry.attributes.position.count) return parts;
  // A modelled person is lit by its own normals, which the builder keeps for a part added so.
  if (geometry.userData.shade) return parts.add(geometry, null, matrix);
  parts.parts.push(geometry.clone().applyMatrix4(matrix));
  return parts;
}

/** Where a point of a person, { x, y, z } in the person, is in the place once `place` has stood them at `at`. */
export function inPlace(spot, { x = 0, y = 0, z = 0, ry = 0, s = 1 } = {}) {
  const [cos, sin] = [Math.cos(ry), Math.sin(ry)];
  return { x: x + (spot.x * cos + spot.z * sin) * s, y: y + spot.y * s, z: z + (-spot.x * sin + spot.z * cos) * s };
}

/** At ease, but upright: for someone whose arm is a mesh of its own, hung from where the shoulder is at rest. */
export const UPRIGHT = { ...POSES.ease, body: {}, 'arm.l': {}, 'forearm.l': {} };

/**
 * `parts`, which gives a geometry and a mesh of nothing for as long as nothing has been added to
 * it: where the models have not come nobody is drawn, and what a place does with them goes on.
 */
function orNothing(parts) {
  parts.geometry = () => (parts.isEmpty ? nothing() : PartsBuilder.prototype.geometry.call(parts));
  parts.mesh = options =>
    parts.isEmpty ? new THREE.Mesh(nothing(), smoothColorMaterial) : PartsBuilder.prototype.mesh.call(parts, options);
  return parts;
}

/** The pose a call to `person` stands in: its own, or at ease, upright where an arm is left off. */
const poseOf = ({ arms = 'both', pose = null }) => pose ?? (arms === 'both' ? POSES.ease : UPRIGHT);

/**
 * Where the shoulder of the arm that `arm` makes is in the person that `person` makes of the same
 * `given`: `x` to their left and `y` up from the ground they stand on. The arm's mesh goes there.
 */
export function shoulderOf(given) {
  const [x, y] = jointIn(lookFrom(given).build, 'arm.l') ?? [0.22, 1.36];
  return { x, y };
}

/**
 * A person standing on y = 0 facing +Z, as a builder: `jacket`, `trousers` and `hat` colours and
 * whatever more lookFrom in ../people.js takes (their `role`, their `build`, an `apron`), at ease
 * or in the `pose` given (see POSES there), with both arms, or without the left one (`arms:
 * 'left'`: the one that is left is the other) for a mesh of its own, or without either (`arms:
 * 'none'`). Someone who sits (`sitting`, `kneesUp` and `legsOut` in ../people.js) is given with
 * `grounded: false`: y = 0 is then the ground under the seat.
 */
export function person({ arms = 'both', pose = null, grounded = true, ...given }) {
  const without = arms === 'both' ? [] : arms === 'none' ? ['arm.l', 'arm.r'] : ['arm.l'];
  const parts = new PartsBuilder({ bevel: 0.05 });
  return figure(lookFrom(given), poseOf({ arms, pose }), { without, grounded, parts }) ?? orNothing(parts);
}

/**
 * Where the hands of the person that `person` makes of the same call are, in that person: `l`
 * and `r`, each { x, y, z }, the left one being towards +X. What they hold goes there.
 */
export function handsOfPerson({ arms = 'both', pose = null, grounded = true, ...given }) {
  const hands = handsOf(lookFrom(given), poseOf({ arms, pose }), { grounded });
  const spot = matrix => (matrix ? new THREE.Vector3().setFromMatrixPosition(matrix) : new THREE.Vector3());
  return { l: spot(hands?.l), r: spot(hands?.r) };
}

/**
 * The same person from far off, as a mesh: a few plain blocks in their colours (see farFigure in
 * ../people.js), for whoever is a mesh of their own to be drawn as beyond FAR.
 */
export function farPerson({ arms: _arms, pose: _pose, grounded: _grounded, ...given }) {
  const parts = new PartsBuilder();
  const mesh = (farFigure(lookFrom(given), { parts }) ?? orNothing(parts)).mesh();
  mesh.castShadow = true;
  return mesh;
}

/**
 * `near`, a person who is a mesh or a group of their own, and the same person from far off (the
 * call that made them is `given`) as one object that draws whichever the distance asks for. It
 * stands where `near` stood.
 */
export function nearAndFar(near, given) {
  const both = new THREE.LOD();
  both.position.copy(near.position);
  both.rotation.copy(near.rotation);
  both.scale.copy(near.scale);
  near.position.set(0, 0, 0);
  near.rotation.set(0, 0, 0);
  near.scale.set(1, 1, 1);
  return both.addLevel(near, 0).addLevel(farPerson(given), FAR, 0.04);
}

/**
 * A person's left arm on its own, with its shoulder at the origin, hanging down along -Y: the one
 * `person` leaves off with `arms: 'left'`, to hang where shoulderOf says, in that person's sleeve
 * and with their skin. `given` is what `person` was given.
 */
export function arm(given) {
  const {
    arms: _arms,
    pose: _pose,
    grounded: _grounded,
    ...look
  } = typeof given === 'string' ? { jacket: given } : given;
  // The forearm is turned part of the way about its own length: raised to wave, the arm shows its palm.
  const parts = new PartsBuilder({ bevel: 0.05 });
  return limb(lookFrom(look), 'arm.l', { 'forearm.l': { rx: -0.22, twist: 0.9 } }, parts) ?? orNothing(parts);
}

/** A cat sitting up, facing +Z. */
export function catSitting(parts, at) {
  const fur = '#c98a4b';
  const cat = new PartsBuilder({ bevel: 0.04 })
    .box(0.26, 0.34, 0.3, fur, { y: 0.3, z: -0.02 })
    .box(0.3, 0.14, 0.34, '#b87a3d', { y: 0.08, z: -0.04 })
    .box(0.2, 0.2, 0.2, fur, { y: 0.55, z: 0.07 })
    .box(0.05, 0.08, 0.04, fur, { x: -0.07, y: 0.7, z: 0.06 })
    .box(0.05, 0.08, 0.04, fur, { x: 0.07, y: 0.7, z: 0.06 })
    .box(0.12, 0.1, 0.06, '#f1ece0', { y: 0.5, z: 0.17 })
    .box(0.07, 0.07, 0.4, fur, { x: 0.13, y: 0.07, z: 0.18, ry: -0.5 })
    .box(0.07, 0.34, 0.07, '#f1ece0', { x: 0, y: 0.17, z: 0.13 });
  return place(parts, cat.geometry(), at);
}

/** A standing animal of one of the herds' kinds: the body, the head at its neck and four legs, facing along `facing` ([x, z]). */
export function standingAnimal(parts, kind, { x, y, z, facing = [0, 1], s = 1 }) {
  const k = KINDS[kind];
  const make = build => build(new PartsBuilder({ bevel: ANIMAL_BEVEL })).geometry();
  const [body, head, leg] = [k.body, k.head, k.leg].map(make);
  // Animals are modelled facing +X.
  const ry = Math.atan2(-facing[1], facing[0]);
  const [cos, sin] = [Math.cos(ry), Math.sin(ry)];
  const at = (lx, ly, lz) => ({
    x: x + (lx * cos + lz * sin) * s,
    y: y + ly * s,
    z: z + (-lx * sin + lz * cos) * s,
    ry,
    s,
  });
  place(parts, body, at(0, 0, 0));
  place(parts, head, at(k.neck[0], k.neck[1], 0));
  for (const lx of [-1, 1]) for (const lz of [-1, 1]) place(parts, leg, at(lx * k.feet[0], k.hip, lz * k.feet[1]));
  return parts;
}

/**
 * The same animal standing in the same place as its model has it (see animals.js), its coat
 * painted `coat`: a mesh of its own, lit by the model's normals. Null if there is no model of it.
 */
export function modelledAnimal(kind, coat, { x, y, z, facing = [0, 1], s = 1 }) {
  const kit = animalKit(kind);
  if (!kit) return null;
  const heading = Math.atan2(-facing[1], facing[0]);
  const shape = standingShape(kit, { coat, x, z, heading, scale: (s * KINDS[kind].hip) / kit.reach });
  const mesh = new THREE.Mesh(shape.translate(0, y, 0), smoothColorMaterial);
  mesh.castShadow = true;
  return mesh;
}

/**
 * A sheepdog, facing -Z, as a group of three meshes: the body, and two pairs of legs that swing in
 * turn as it trots. `trot(phase, speed)` poses it.
 */
export function sheepdog() {
  const root = new THREE.Group();
  const black = '#2f2b26';
  const white = '#f1ece0';
  const body = new PartsBuilder({ bevel: 0.05 })
    .box(0.34, 0.34, 0.9, black, { y: 0.55 })
    .box(0.36, 0.2, 0.3, white, { y: 0.45, z: -0.3 })
    .box(0.26, 0.26, 0.3, black, { y: 0.72, z: -0.55 })
    .box(0.14, 0.12, 0.2, white, { y: 0.66, z: -0.76 })
    .box(0.06, 0.12, 0.06, black, { x: -0.1, y: 0.9, z: -0.5 })
    .box(0.06, 0.12, 0.06, black, { x: 0.1, y: 0.9, z: -0.5 })
    .box(0.08, 0.08, 0.5, white, { y: 0.6, z: 0.6, rx: 0.5 });
  root.add(body.mesh());
  const pair = diagonal => {
    const legs = new PartsBuilder({ bevel: 0.03 });
    for (const [x, z] of diagonal) {
      legs.box(0.1, 0.4, 0.1, black, { x, y: -0.2, z });
      legs.box(0.11, 0.06, 0.14, white, { x, y: -0.37, z: z - 0.02 });
    }
    return legs.mesh();
  };
  const first = new THREE.Group();
  first.position.set(0, 0.42, 0);
  first.add(
    pair([
      [0.12, -0.35],
      [-0.12, 0.35],
    ]),
  );
  const second = new THREE.Group();
  second.position.set(0, 0.42, 0);
  second.add(
    pair([
      [-0.12, -0.35],
      [0.12, 0.35],
    ]),
  );
  root.add(first, second);
  return {
    root,
    trot(phase, speed) {
      const swing = Math.min(0.7, speed * 0.5);
      first.rotation.x = Math.sin(phase) * swing;
      second.rotation.x = -Math.sin(phase) * swing;
    },
  };
}
