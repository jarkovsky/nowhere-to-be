// People who move, in one mesh: a crowd is a rig (see rig.js) of modelled people (see ../people.js),
// each of ten limbs that turn at the neck, the shoulder, the elbow, the hip and the knee, with
// whatever else the place moves beside them (a spade, a flag, a rope). From far off a person is
// drawn as their far shape instead, one part that does not bend, and none of their limbs is moved.
import * as THREE from 'three';
import { FAR, LIMBS, POSES, limbsOf, walking } from '../people.js';
import { createRig } from './rig.js';

const NAMES = Object.keys(LIMBS);
/** The parts each person is in the rig: the ten limbs, and the far shape after them. */
const EACH = NAMES.length + 1;
/** A person goes over to their far shape a little further off than they come back from it, so that nobody flickers at the line. */
const LEEWAY = 0.04;

const euler = new THREE.Euler(0, 0, 0, 'YXZ');
const quaternion = new THREE.Quaternion();
const twisted = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const spot = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);
const local = new THREE.Matrix4();
const NO_TURN = {};
/** Elbows are never quite straight. */
const LOOSE = { rx: -0.2 };

/**
 * The turns of the ten limbs from a pose in the model's own joints (one of POSES in ../people.js,
 * or `walking(phase)`), for `put`.
 */
export function turnsOf(pose) {
  const turns = {};
  for (const [name, [joint]] of Object.entries(LIMBS)) if (pose[joint]) turns[name] = pose[joint];
  return turns;
}

const TURNS = ['rx', 'ry', 'rz', 'twist'];

/** The turns `t` of the way from `from` to `to`, 0 being the one and 1 the other. */
export function between(from, to, t) {
  if (t <= 0) return from;
  if (t >= 1) return to;
  const turns = {};
  for (const name of NAMES) {
    const [a, b] = [from[name] ?? NO_TURN, to[name] ?? NO_TURN];
    const turn = {};
    for (const key of TURNS) turn[key] = (a[key] ?? 0) + ((b[key] ?? 0) - (a[key] ?? 0)) * t;
    turns[name] = turn;
  }
  return turns;
}

/** Standing: the feet a little apart and flat, the arms loose. */
export const STANDING = {
  head: { ry: 0.12 },
  armL: { rx: 0.04, rz: -0.1 },
  armR: { rx: 0.04, rz: 0.1 },
  foreL: { rx: -0.22, rz: 0.05 },
  foreR: { rx: -0.22, rz: -0.05 },
  legL: { rz: -0.05 },
  legR: { rz: 0.05 },
};
const WAVING = { ...STANDING, ...turnsOf({ 'arm.l': POSES.wave['arm.l'], 'forearm.l': POSES.wave['forearm.l'] }) };

/**
 * The turns of someone standing who waves: `wave` is how far up the hand is, from 0 to 1, and
 * it goes to and fro with `clock`, in seconds.
 */
export function waving(wave, clock) {
  if (wave <= 0) return STANDING;
  const turns = { ...between(STANDING, WAVING, wave) };
  turns.foreR = { ...turns.foreR, rz: turns.foreR.rz + Math.sin(clock * 7) * 0.32 * wave };
  return turns;
}

/**
 * The turns of a stride (see walking in ../people.js) for a person of a crowd, with `drop`: how
 * far the hips come down for the lower foot to stay on the ground, which `put` takes off them.
 */
export function striding(person, phase, reach = 0.46) {
  const turns = turnsOf(walking(phase, reach));
  const measures = person.measures;
  if (!measures) return turns;
  const [thigh, shin] = [measures.hip - measures.knee, measures.knee - measures.ankle];
  let lowest = Infinity;
  for (const side of ['L', 'R']) {
    const [hip, knee] = [turns[`leg${side}`].rx, turns[`shin${side}`].rx];
    lowest = Math.min(lowest, measures.hip - thigh * Math.cos(hip) - shin * Math.cos(hip + knee));
  }
  turns.drop = (lowest - measures.ankle) / (person.drawn ?? 1);
  return turns;
}

/**
 * A crowd of the people whose looks are `looks` (see lookOf in ../people.js; with `drawn` where
 * the place draws that person at a scale, as it does a child, and `farFrom` where their far shape
 * takes over nearer than FAR, as it does for one all of whom moves in every frame), and after them
 * the geometries `others`, each round its own joint. The result has:
 *
 *   mesh, rig      the one mesh, and its rig, in which the others are parts `first` and up
 *   people         each person's joints, hands and measures (see limbsOf)
 *   put(index, matrix, turns, eye)   stands person `index` where `matrix` has them (on its y = 0,
 *                  facing its +Z) with their limbs turned as `turns` says: { torso, head, armL,
 *                  armR, foreL, foreR, legL, legR, shinL, shinR }, each { rx, ry, rz, twist } as a
 *                  pose's are, and `drop`, how far the hips are let down. The head and the arms
 *                  hang from the trunk, a forearm from its arm and a shin from its leg; the legs
 *                  do not lean with the trunk. `turns` may
 *                  be a function that gives them, which is not asked while the person is far
 *                  from `eye` ({ x, z }, in the frame the matrix is in): then they are their far
 *                  shape, standing as the matrix has them.
 *   limb(index, name)   the matrix a limb was last put at, for what is held in a hand
 *   flush(), settle()   the rig's
 */
export function createCrowd(looks, { others = [], ...options } = {}) {
  const people = looks.map(({ drawn = 1, farFrom = FAR, ...look }) => ({
    ...limbsOf(look, drawn),
    drawn,
    farFrom,
    distant: false,
    shown: null,
  }));
  const geometries = people.flatMap(person => [...NAMES.map(name => person[name]), person.far]);
  const rig = createRig([...geometries, ...others], options);
  const first = people.length * EACH;
  const placed = people.map(() => Object.fromEntries(NAMES.map(name => [name, new THREE.Matrix4()])));

  return {
    mesh: rig.mesh,
    rig,
    people,
    first,
    put(index, matrix, turns, eye = null) {
      const person = people[index];
      const base = index * EACH;
      if (eye) {
        const m = matrix.elements;
        const away = Math.hypot(m[12] - eye.x, m[14] - eye.z);
        person.distant = away > person.farFrom * (person.distant ? 1 - LEEWAY : 1 + LEEWAY);
      } else person.distant = false;
      if (person.distant) {
        if (person.shown !== 'far') NAMES.forEach((_, k) => rig.hide(base + k));
        person.shown = 'far';
        rig.set(base + NAMES.length, matrix);
        return;
      }
      if (person.shown !== 'near') rig.hide(base + NAMES.length);
      person.shown = 'near';
      const given = typeof turns === 'function' ? turns() : (turns ?? NO_TURN);
      const at = placed[index];
      const drop = given.drop ?? 0;
      NAMES.forEach((name, k) => {
        const turn = given[name] ?? (name.startsWith('fore') ? LOOSE : NO_TURN);
        const [x, y, z] = person.joints[name];
        const parent = LIMBS[name][1];
        quaternion.setFromEuler(euler.set(turn.rx ?? 0, turn.ry ?? 0, turn.rz ?? 0));
        if (turn.twist) quaternion.multiply(twisted.setFromAxisAngle(UP, turn.twist));
        local.compose(spot.set(x, parent ? y : y - drop, z), quaternion, ONE);
        at[name].multiplyMatrices(parent ? at[parent] : matrix, local);
        rig.set(base + k, at[name]);
      });
    },
    limb: (index, name) => placed[index][name],
    flush: () => rig.flush(),
    settle() {
      rig.settle();
      // A part that is left out lies at the rig's own middle, which may be far from where the
      // people are: the mesh is measured round what is shown. With a `reach` it is still drawn
      // while that sphere is in view.
      const geometry = rig.mesh.geometry;
      const at = geometry.attributes.position;
      const box = new THREE.Box3();
      for (let i = 0; i < at.count; i++) {
        spot.fromBufferAttribute(at, i);
        if (spot.x || spot.y || spot.z) box.expandByPoint(spot);
      }
      if (box.isEmpty()) return;
      geometry.boundingBox = box;
      if (!options.reach) geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    },
  };
}
