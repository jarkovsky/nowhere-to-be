// What the far lands lay along their ways: the strip of gravel or dirt itself, and the post-and-rail
// fence that says where the driving ends, the same as round the rest of the world.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { wornPost, wornRail } from './fencewood.js';
import { NARROW_VERGE, RUT_VERGE, VERGE, ribbonMesh, ribbonSlices, wornColumns } from './scenery.js';
import { terrainHeight } from './terrain.js';

/**
 * The colours of a way's strip and of the wheel tracks worn in it, where the land gives none of its own. A land's own
 * say with `ownRock` that it has rock of its own too, and with `inward` that its strips fray where the ground folds beside
 * them as well (see ribbonGeometry in scenery.js).
 */
const LAID = { gravel: { strip: '#bdae8b', worn: '#a69676' }, track: { worn: '#b3a078' } };
/** Long ways are laid in pieces about this long, so that those out of view are skipped. */
const PIECE = 300;

/**
 * Lays a far land's `way` from `from` to `to` metres along it, a piece at a time: gives back their
 * meshes. `meets` are the ways it runs onto at its ends (see slideToEdge in scenery.js), and
 * `groundAt` gives the colour of the ground beside it, and `joins` the way it goes on as (see ribbonGeometry in scenery.js).
 */
export function* waySlices(way, { from = 0, to = way.path.length, meets = [], groundAt, joins } = {}) {
  const { path, kind, tones = LAID[kind], spans = [] } = way;
  const pieces = Math.max(1, Math.round((to - from) / PIECE));
  const meshes = [];
  for (let k = 0; k < pieces; k++) {
    const [a, b] = [k, k + 1].map(n => from + (n / pieces) * (to - from));
    // Each piece runs on to the first sample of the next, and a closed way round to its first.
    const round = path.closed && b > path.length - 0.01;
    const skip = s =>
      ((s < a - 0.01 || s > b + path.spacing + 0.01) && !(round && s < 0.01)) ||
      spans.some(({ from, to }) => s > from + 0.6 && s < to - 0.6);
    const strips = [];
    const common = { skip, meets, groundAt, joins, ownRock: tones.ownRock, inward: tones.inward };
    if (kind === 'track') {
      for (const offset of [-0.85, 0.85]) {
        const rut = { lift: 0.05, offset, across: 1, verge: RUT_VERGE, ...common };
        strips.push(yield* ribbonSlices(path, 0.16, tones.worn, rut));
      }
    } else {
      const columns = wornColumns(way.half, tones.strip, tones.worn);
      const verge = way.half > 2.5 ? VERGE : NARROW_VERGE;
      strips.push(yield* ribbonSlices(path, way.half, tones.strip, { lift: 0.04, columns, verge, ...common }));
    }
    meshes.push(ribbonMesh(mergeGeometries(strips)));
    yield 'way';
  }
  return meshes;
}

/** How far apart the posts stand. */
const POST_EVERY = 6;

/** Points every few metres along a line of `[x, z]`, for a fence to stand on. */
export function fenceLine(points, closed = false) {
  return points.flatMap(([x, z], i) => {
    const next = points[i + 1] ?? (closed ? points[0] : null);
    if (!next) return [[x, z]];
    const count = Math.max(1, Math.round(Math.hypot(next[0] - x, next[1] - z) / POST_EVERY));
    return Array.from({ length: count }, (_, k) => [x + ((next[0] - x) * k) / count, z + ((next[1] - z) * k) / count]);
  });
}

/**
 * Post-and-rail fence along `lines`, each a list of `[x, z]` (see fenceLine) given with whether it is
 * `closed`, wherever `kept(x, z)`: where the posts and the rails stand, for a scatter or for `fenceMeshes`.
 */
export function postsAndRails(lines, kept) {
  const posts = [];
  const rails = [];
  const dummy = new THREE.Object3D();
  const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
  for (const { points, closed = false } of lines) {
    const spots = points.map(([x, z]) => (kept(x, z) ? { x, z, y: terrainHeight(x, z) } : null));
    spots.forEach((p, i) => {
      const next = spots[i + 1] ?? (closed && i === spots.length - 1 ? spots[0] : null);
      if (!p) return;
      dummy.position.set(p.x, p.y + 0.55, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      posts.push(wornPost(dummy.matrix));
      if (!next) return;
      for (const height of [0.65, 1.3]) {
        a.set(p.x, p.y + height, p.z);
        b.set(next.x, next.y + height, next.z);
        dummy.position.copy(a).add(b).multiplyScalar(0.5);
        dummy.lookAt(b);
        dummy.scale.set(1, 1, a.distanceTo(b));
        dummy.updateMatrix();
        rails.push(wornRail(dummy.matrix));
      }
    });
  }
  return { posts, rails };
}

export { postGeometry, railGeometry } from './fencewood.js';

/** The lines either side of a far land's road, just outside its fence, from `from` to `to` metres along it. */
export const neckLines = (land, from, to) =>
  [-1, 1].map(side => {
    const count = Math.max(1, Math.round((to - from) / POST_EVERY));
    return {
      points: Array.from({ length: count + 1 }, (_, k) => {
        const p = land.road.offset(from + ((to - from) * k) / count, side * (land.neck.width + 1.8));
        return [p.x, p.z];
      }),
    };
  });
