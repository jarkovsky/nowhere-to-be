// The moss lava beside the track: the skin of moss over its blocks (highlands-moss.js), as far to either side as it can be told from the
// ground's own colours, and what keeps a car on the track, as nothing drives over the blocks.
import * as THREE from 'three';
import { smoothstep } from '../../core/math.js';
import { HIGHLANDS, HIGHLANDS_LIE } from '../highlands.js';
import { terrainHeight } from '../terrain.js';
import { mossMaterial, skinGeometry } from './highlands-moss.js';

const { lavaAt, blocksAt } = HIGHLANDS_LIE;
const LOOP = HIGHLANDS.ways.find(({ id }) => id === 'highlands-loop');
/** How far out from the middle of the track the skin goes, and how long a piece of it is. */
const REACH = 27;
const PIECE = 38;
/** From how far off a piece is drawn with its points further apart, and how far apart those are. */
const COARSE = { from: 62, step: 1.7 };

/** The turf hut and its hot pool, which the skin keeps off. */
const BARE = [
  { at: [-331, 118], r: 4 },
  { at: [-319.5, 124], r: 5.6 },
].map(({ at: [x, z], r }) => ({ x: HIGHLANDS_LIE.place([x, z])[0], z: HIGHLANDS_LIE.place([x, z])[1], r }));

/** How far a place is out from every way of the land, up to `most`. */
function offWays(x, z, most) {
  let off = most;
  for (const way of HIGHLANDS.ways)
    if (way.path.isNear(x, z, most + way.half)) off = Math.min(off, way.path.nearest(x, z).distance - way.half);
  return off;
}
const wild = (x, z) => smoothstep(lavaAt(x, z), 0.35, 0.75);

export function* lavaSlices(kit) {
  yield* kit.stand('moss', function* (group, obstacles) {
    /** How thick it lies at a place: up to the edge of the track, and away again further out. */
    const thick = (x, z) => {
      if (!LOOP.path.isNear(x, z, REACH)) return 0;
      const lava = wild(x, z);
      if (lava <= 0) return 0;
      const { distance } = LOOP.path.nearest(x, z);
      const bare = Math.min(...BARE.map(one => Math.hypot(x - one.x, z - one.z) - one.r));
      if (bare <= 0) return 0;
      return (
        lava * smoothstep(bare, 0, 2) * smoothstep(offWays(x, z, 6), 0.9, 3.4) * smoothstep(distance, REACH, REACH - 5)
      );
    };
    const pieces = new Set();
    for (const { x, z } of LOOP.path.samples)
      if (lavaAt(x, z) > 0.2)
        for (const dx of [-REACH, 0, REACH])
          for (const dz of [-REACH, 0, REACH])
            pieces.add(`${Math.floor((x + dx) / PIECE)},${Math.floor((z + dz) / PIECE)}`);
    for (const key of pieces) {
      const [x0, z0] = key.split(',').map(k => k * PIECE);
      const piece = { x0, z0, size: PIECE, ground: terrainHeight, thick, blocks: blocksAt };
      const fine = yield* skinGeometry(piece);
      if (!fine) continue;
      const lod = new THREE.LOD();
      // How far off it is is told from here, so it has to be as high up as the ground.
      const high = terrainHeight(x0 + PIECE / 2, z0 + PIECE / 2);
      lod.position.set(x0 + PIECE / 2, high, z0 + PIECE / 2);
      for (const [geometry, from] of [
        [fine, 0],
        [yield* skinGeometry({ ...piece, step: COARSE.step }), COARSE.from],
      ]) {
        const mesh = new THREE.Mesh(geometry, mossMaterial);
        mesh.name = 'moss';
        mesh.position.set(-PIECE / 2, -high, -PIECE / 2);
        mesh.receiveShadow = true;
        lod.addLevel(mesh, from);
      }
      group.add(lod);
    }
    // The blocks stand along both sides of the track like a wall, and round the back of the skin.
    for (const off of [LOOP.half + 2.6, REACH - 4])
      for (const side of [-1, 1]) {
        let before = null;
        for (let s = 0; s <= LOOP.path.length; s += 4) {
          const p = LOOP.path.at(s);
          const [x, z] = [p.x - p.dz * off * side, p.z + p.dx * off * side];
          const here = wild(x, z) > 0.4 && offWays(x, z, 6) > 2.2 ? { x, z } : null;
          if (before && here) obstacles.push({ ax: before.x, az: before.z, bx: x, bz: z, radius: 0.6 });
          before = here;
        }
        yield 'moss';
      }
  });
}
