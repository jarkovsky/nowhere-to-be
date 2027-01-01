// People who move, in one mesh: a crowd is a rig (see rig.js) of modelled people (see ../people.js),
// each of ten limbs that turn at the neck, the shoulder, the elbow, the hip and the knee, with
// whatever else the place moves beside them (a spade, a flag, a rope). From far off a person is
// drawn with the plain limbs of their far shape instead, which turn as their own do at a sixth of the cost.
import * as THREE from 'three';
import { FAR, LIMBS, POSES, limbsOf, walking } from '../people.js';
import { createRig } from './rig.js';

const NAMES = Object.keys(LIMBS);
/** A person goes over to their far shape a little further off than they come back from it, so that nobody flickers at the line. */
const LEEWAY = 0.04;
/** From further off than this, in metres, a person is a few dots high, and can't be seen to move. */
const STILL = 400;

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
 * takes over nearer than FAR), and after them
 * the geometries `others`, each round its own joint. The result has:
 *
 *   mesh, rig      the one mesh, and its rig, in which the others are parts `first` and up
 *   people         each person's joints, hands and measures (see limbsOf)
 *   put(index, matrix, turns, eye)   stands person `index` where `matrix` has them (on its y = 0,
 *                  facing its +Z) with their limbs turned as `turns` says: { torso, head, armL,
 *                  armR, foreL, foreR, legL, legR, shinL, shinR }, each { rx, ry, rz, twist } as a
 *                  pose's are, and `drop`, how far the hips are let down. The head and the arms
 *                  hang from the trunk, a forearm from its arm and a shin from its leg; the legs
 *                  do not lean with the trunk. `turns` may be a function that gives them. Far from
 *                  `eye` ({ x, z }, in the frame the matrix is in) it is their far shape that is put so.
 *                  A function is asked when the crowd is next drawn, and not at all if it isn't.
 *   limb(index, name)   the matrix a limb was last put at, for what is held in a hand
 *   flush(), settle()   the rig's; while everyone is further than STILL from the eye, nothing is moved
 */
export function createCrowd(looks, { others = [], ...options } = {}) {
  const people = looks.map(({ drawn = 1, farFrom = FAR, ...look }) => ({
    ...limbsOf(look, drawn),
    drawn,
    farFrom,
    distant: false,
    shown: null,
  }));
  const limbs = people.flatMap(person => NAMES.map(name => [person[name], person.far[name]]));
  const rig = createRig([...limbs, ...others], options);
  const first = limbs.length;
  const placed = people.map(() => Object.fromEntries(NAMES.map(name => [name, new THREE.Matrix4()])));
  /** Where each was last put, and how: `turns` is null once their limbs are there. */
  const puts = people.map(() => ({ matrix: new THREE.Matrix4(), turns: null, away: 0 }));

  /** Turns the limbs of person `index` as they were last put. */
  function turn(index) {
    const { matrix, turns } = puts[index];
    if (!turns) return;
    puts[index].turns = null;
    const person = people[index];
    const given = typeof turns === 'function' ? turns() : turns;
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
      rig.set(index * NAMES.length + k, at[name]);
    });
  }

  /** Whether anyone's limbs are still to be turned before the crowd is drawn. */
  let due = false;
  /** Whether anyone goes over to their other shape, which is done however far off they are; and all of them at first. */
  let reshaped = true;
  function turnAll() {
    if (!due) return;
    due = false;
    people.forEach((_, index) => turn(index));
    rig.flush();
  }
  rig.mesh.onBeforeRender = rig.mesh.onBeforeShadow = turnAll;
  rig.mesh.userData.asItStands = () => {
    turnAll();
    return rig.asItStands();
  };

  return {
    mesh: rig.mesh,
    rig,
    people,
    first,
    put(index, matrix, turns, eye = null) {
      const person = people[index];
      const put = puts[index];
      put.matrix.copy(matrix);
      put.turns = turns ?? NO_TURN;
      const m = matrix.elements;
      put.away = eye ? Math.hypot(m[12] - eye.x, m[14] - eye.z) : 0;
      person.distant = put.away > person.farFrom * (person.distant ? 1 - LEEWAY : 1 + LEEWAY);
      const shown = person.distant ? 'far' : 'near';
      if (person.shown === shown) return;
      person.shown = shown;
      reshaped = true;
      NAMES.forEach((_, k) => rig.show(index * NAMES.length + k, person.distant ? 1 : 0));
    },
    limb(index, name) {
      turn(index);
      return placed[index][name];
    },
    flush() {
      if (!reshaped && puts.every(({ away }) => away > STILL)) return;
      reshaped = false;
      due = true;
      rig.flush();
    },
    settle() {
      due = true;
      turnAll();
      rig.settle();
    },
  };
}
