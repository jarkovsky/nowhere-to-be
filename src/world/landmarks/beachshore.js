// The beach's shore (see BEACH in layout.js): the sea coming in along it, and its gravel road, the
// place to leave a car behind the first dune, and its tracks, all drawn only where they can be seen.
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { runToEnd } from '../../core/slices.js';
import { BEACH, TRACKS } from '../layout.js';
import { PartsBuilder } from '../build.js';
import { gravelRoadSlices, ribbonGeometry, ribbonMesh, trackSlices } from '../scenery.js';
import { createPath } from '../path.js';
import { createSurf } from '../surf.js';
import { terrainHeight } from '../terrain.js';

/** Builds it all at once (see beachShoreSlices). */
export const buildBeachShore = (group, obstacles) => runToEnd(beachShoreSlices(group, obstacles));

/** Builds the shore, yielding between its parts so it can be built a slice at a time (see core/slices.js). */
export function* beachShoreSlices(group, obstacles) {
  const { road, parking, turning } = BEACH;
  const strips = (yield* gravelRoadSlices(road)).map(mesh => mesh.geometry);
  // The two places to turn: rounds of the same gravel, each a broad short strip under the way's own end.
  for (const { x, z, radius } of [parking, turning]) {
    const across = createPath([
      [x, z - radius * 0.86],
      [x + 0.01, z],
      [x, z + radius * 0.86],
    ]);
    strips.push(roundOf(across, radius));
  }
  yield 'road';
  for (const track of TRACKS) if (track.laid === 'beach') strips.push(...(yield* trackSlices(track)));
  group.add(ribbonMesh(mergeGeometries(strips)));
  yield 'tracks';
  // Round the place to leave a car, low posts of driftwood, set in from the pines.
  const posts = new PartsBuilder({ bevel: 0.03 });
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2 + 0.2;
    const [x, z] = [parking.x + Math.cos(a) * (parking.radius + 0.6), parking.z + Math.sin(a) * (parking.radius + 0.6)];
    // Open where the road and the tracks come in.
    if (road.isNear(x, z, 7) || Object.values(BEACH.tracks).some(path => path.isNear(x, z, 6))) continue;
    const y = terrainHeight(x, z);
    posts.box(0.26, 0.8, 0.26, k % 2 ? '#a99c86' : '#b8ac97', { x, y: y + 0.3, z, ry: a, rz: 0.05 });
    obstacles.push({ x, z, radius: 0.2 });
  }
  group.add(posts.mesh());
  yield 'posts';
  const surf = createSurf();
  group.add(surf.mesh);
  return { update: dt => surf.update(dt) };
}

/** A round of gravel about the middle of `path`, which runs straight across it, `radius` metres out. */
function roundOf(path, radius) {
  const geometry = ribbonGeometry(path, radius, '#bdae8b', { lift: 0.07, across: 10 });
  const { position } = geometry.attributes;
  const middle = path.at(path.length / 2);
  // Each row is drawn in to the circle's width there.
  for (let i = 0; i < position.count; i++) {
    const [dx, dz] = [position.getX(i) - middle.x, position.getZ(i) - middle.z];
    const x = middle.x + dx * Math.sqrt(Math.max(0, 1 - (dz / radius) ** 2));
    position.setX(i, x);
    position.setY(i, terrainHeight(x, middle.z + dz) + 0.07);
  }
  return geometry;
}
