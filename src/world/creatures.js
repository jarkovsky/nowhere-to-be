// A few animals of one kind that are made of pieces turning on each other, all of them drawn together (see
// landmarks/rainforest-troupe.js): what the small wild animals that neither walk as the herds do (see animals.js) nor
// stand about in hundreds are made of.
import * as THREE from 'three';
import { addModel, createTroupe } from './landmarks/rainforest-troupe.js';

/** Too small to be seen: a piece or an animal that is not there for now. */
export const GONE = 0.001;

/**
 * `count` of the animal `name` in `scene`, seen within `reach` metres of `middle` ({ x, y, z }). Each faces +X and has
 * its origin `high` metres up its model; `look`, or what `look(i)` gives for each, is how the model is to be changed
 * (see addModel). Gives back:
 *
 *   all[i]    its pieces by their names in the model, each with a `turn` of (roll, yaw, pitch): a positive pitch lifts
 *             what is ahead of the joint
 *   put(i, { x, y, z, yaw, size, pitch, roll })   sets its origin down at (x, y, z)
 *   hide(i), show(on), pose()   leaves one out, draws them or not, and moves them to where they were put, once a frame
 */
export function createCreatures(scene, name, count, { middle, reach, high = 0, look = {} }) {
  const group = new THREE.Group();
  group.name = name;
  const troupe = createTroupe(group, middle);
  const all = Array.from({ length: count }, (_, i) =>
    addModel(troupe, name, null, { turn: -Math.PI / 2, high, ...(typeof look === 'function' ? look(i) : look) }),
  );
  /** What the other pieces of each hang on. */
  const roots = all.map(pieces => Object.values(pieces)[0]);
  const mesh = troupe.done(reach);
  mesh.visible = false;
  scene.add(group);
  return {
    all,
    mesh,
    put(i, { x, y, z, yaw = 0, size = 1, pitch = 0, roll = 0 }) {
      roots[i].at.set(x - middle.x, y - middle.y, z - middle.z);
      roots[i].turn.set(roll, yaw, pitch);
      roots[i].size.setScalar(size);
    },
    hide: i => roots[i].size.setScalar(GONE),
    show: on => (mesh.visible = on),
    pose: () => troupe.pose(),
  };
}

/** The sides of an animal, and which way its piece there turns to be lifted: `wing.${side}`.turn.x = way * up. */
export const SIDES = [
  ['l', 1],
  ['r', -1],
];

/** Raises both wings of `pieces` by `up`, and their outer halves, if they have them, by `tip` more. */
export function spread(pieces, up, tip = 0) {
  for (const [side, way] of SIDES) {
    pieces[`wing.${side}`].turn.x = way * up;
    const hand = pieces[`hand.${side}`];
    if (hand) hand.turn.x = way * tip;
  }
}
