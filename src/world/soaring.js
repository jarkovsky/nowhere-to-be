// The eagles that circle high over the valley, the mountains and the gorge, golden eagles and sea eagles: one model
// made in Blender (models/goldeneagle.py), its wings held out still, and now and then a few slow beats.
import * as THREE from 'three';
import { smoothstep } from '../core/math.js';
import { spread } from './creatures.js';
import { addModel, createTroupe } from './landmarks/rainforest-troupe.js';

/** How far up its model an eagle's middle is. */
const MIDDLE = 1.2;
/** Larger than life, so that it can be made out from the ground: seven metres from tip to tip. */
const SIZE = 1.6;
/** What makes a sea eagle of a golden one: browner, with a pale head, a white tail and a bill as yellow as its face. */
const SEA = [
  ['#5e4632', '#6b5a49'],
  ['#b0864c', '#ddd3bf'],
  ['#7d5c3c', '#c9bca4'],
  ['#8c7860', '#f1ede2'],
  ['#4a382a', '#e6e0d2'],
  ['#33343a', '#e0b649'],
  ['#8a6c4a', '#7f6c57'],
];
/** How long it is from the start of one few beats of its wings to the next, and how long they last, in seconds. */
const ROUND = 23;
const BEATING = 5;

/**
 * A golden eagle with its wings spread, or a sea eagle with `sea`, flying along +X: its `root`, to be put where it is
 * to fly, and `soar(time)`, which moves its wings.
 */
export function createEagle(sea = false) {
  const root = new THREE.Group();
  const troupe = createTroupe(root, { x: 0, y: 0, z: 0 });
  const pieces = addModel(troupe, 'goldeneagle', null, { turn: -Math.PI / 2, high: MIDDLE, paints: sea ? SEA : null });
  troupe.done(2.6).receiveShadow = false;
  root.scale.setScalar(SIZE);
  const soar = time => {
    const t = time % ROUND;
    const hard = smoothstep(t, 0, 0.8) * (1 - smoothstep(t, BEATING - 1, BEATING));
    // Held a little raised, rocking on the wind, its fingers bent up; its head looks down one way and the other.
    const beat = time * 5;
    spread(
      pieces,
      0.1 + 0.03 * Math.sin(time * 0.9) + 0.34 * hard * Math.sin(beat),
      0.09 + 0.02 * Math.sin(time * 1.3) + 0.26 * hard * Math.sin(beat - 0.9),
    );
    pieces.head.turn.set(0, 0.35 * Math.sin(time * 0.37), -0.12);
    pieces.tail.turn.x = 0.14 * Math.sin(time * 0.53);
    troupe.pose();
  };
  soar(0);
  return { root, soar };
}
