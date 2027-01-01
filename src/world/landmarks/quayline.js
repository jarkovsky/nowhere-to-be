// What stands along the edge of a quay, from the pieces of models/quayline.py: the timber rail that holds a car, or posts with
// a chain between them; bollards to tie up to; on the wall below the edge ladders and the tyres that ships lie against; and
// the masts that light the quays.
import * as THREE from 'three';
import { piece } from './portgardens.js';

const KIT = 'quayline';
/** A length of the rail and of the chain as they are in the model, and how high the head of a bollard is, in metres. */
const RAIL = 3.2;
const CHAIN = 2.4;
export const BOLLARD = 0.83;
/** How far the face of a quay's wall is out from the quay's edge, where the coping's is. */
const FACE = 0.75;

const upright = new THREE.Vector3(0, 1, 0);

/** The frame of a piece `long` metres long that goes from `from` to `to` ({ x, y, z }): it leans with the way there, and what stands up on it stays upright. */
function between(from, to, long) {
  const along = new THREE.Vector3(to.x - from.x, to.y - from.y, to.z - from.z).divideScalar(long);
  const out = new THREE.Vector3(along.x, 0, along.z).normalize().cross(upright);
  return new THREE.Matrix4().makeBasis(along, upright, out).setPosition(from.x, from.y, from.z);
}

/** A frame at (x, y, z) whose front is turned to (nx, nz). */
const facing = (x, y, z, nx, nz) => new THREE.Matrix4().makeRotationY(Math.atan2(nx, nz)).setPosition(x, y, z);

const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });

/** The timber rail from `from` to `to`, { x, y, z } on the ground each, with a block under either end. */
export function layRail(parts, from, to) {
  const lengths = Math.max(1, Math.round(Math.hypot(to.x - from.x, to.z - from.z) / RAIL));
  for (let k = 0; k < lengths; k++)
    piece(parts, KIT, 'rail', between(mix(from, to, k / lengths), mix(from, to, (k + 1) / lengths), RAIL));
  // A hair lower than the others: where two rails meet at a corner, its top would flicker with that of the next one's.
  piece(parts, KIT, 'block', facing(to.x, to.y - 0.006, to.z, to.x - from.x, to.z - from.z));
}

/** Posts from `from` to `to` with a chain hung from each to the next; none where `posts`, a Set of places, has one. */
export function layChain(parts, from, to, posts = new Set()) {
  const spans = Math.max(1, Math.round(Math.hypot(to.x - from.x, to.z - from.z) / CHAIN));
  for (let k = 0; k <= spans; k++) {
    const p = mix(from, to, k / spans);
    const key = `${Math.round(p.x * 10)},${Math.round(p.z * 10)}`;
    if (!posts.has(key)) piece(parts, KIT, 'post', facing(p.x, p.y, p.z, 0, 1));
    posts.add(key);
    if (k) piece(parts, KIT, 'chain', between(mix(from, to, (k - 1) / spans), p, CHAIN));
  }
}

/** Where a bollard stands at (x, z) of a quay `y` high, its bar along the quay, whose water is to (nx, nz): they are drawn together (see copies.js). */
export const atEdge = (x, y, z, nx = 1, nz = 0) => facing(x, y, z, nx, nz);

/** Tyres on the wall under the edge from `a` to `b` of a quay `y` high, `n` its way out to the water, and a ladder now and then. */
export function hangOnWall(parts, { a, b, n }, y) {
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const at = d =>
    facing(a.x + ((b.x - a.x) * d) / length + n.x * FACE, y, a.z + ((b.z - a.z) * d) / length + n.z * FACE, n.x, n.z);
  const tyres = Math.floor(length / 9);
  for (let k = 0; k < tyres; k++) {
    const d = (length * (k + 0.5)) / tyres;
    if (k % 5 === 2) piece(parts, KIT, 'ladder', at(d + 2.2));
    piece(parts, KIT, 'tyre', at(d));
  }
}

/** A mast with lamps at its head, 17 m tall. */
export const standMast = (parts, x, y, z) => piece(parts, KIT, 'mast', facing(x, y, z, 0, 1));
