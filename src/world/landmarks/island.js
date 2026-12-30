// The island off the harbour (see ISLAND in layout.js): the walls of its quays round the head of
// the inlet, with posts and a chain along their edges, the ferry quay there, the wooden rails along
// the tops of its sea cliffs and round the crater's rim, and the sea stacks off its south tip and
// the skerry off the west. Its houses, church and fish factory, and the ferry, are not built here.
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRandom } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { ISLAND, ISLAND_QUAY, SEA, TRACKS } from '../layout.js';
import { ISLAND_RAILS } from '../island.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder } from '../build.js';
import { createFences, fenceLengths } from '../fences.js';
import { gravelRoadSlices, ribbonMesh, trackSlices } from '../scenery.js';
import { ferryQuay } from './fjord.js';
import { quayEdgesSlices, rampKerbs } from './harbour.js';
import { rockMaterial } from '../rocks.js';
import { LAVA, stackSlices } from './seastone.js';

/** Everything of the island built here (see the top of this file), into `group`, with its solid parts added to `obstacles`. */
export const buildIsland = (group, obstacles) => runToEnd(islandSlices(group, obstacles));

/** Builds the island as buildIsland does, yielding between its parts so it can be built a slice at a time (see core/slices.js). */
export function* islandSlices(group, obstacles) {
  // Its gravel roads and its tracks, in one mesh, drawn only where the island can be seen (see
  // buildGravelRoads).
  const roads = [];
  for (const road of [ISLAND.loop, ISLAND.townStreet, ISLAND.quayRoad]) {
    roads.push(...(yield* gravelRoadSlices(road)).map(mesh => mesh.geometry));
    yield 'road';
  }
  const tracks = [];
  for (const track of TRACKS) if (track.laid === 'island') tracks.push(...(yield* trackSlices(track)));
  group.add(ribbonMesh(mergeGeometries([...roads, ...tracks])));
  yield 'tracks';
  const parts = new PartsBuilder({ bevel: 0.04 });
  yield* quayEdgesSlices(parts, obstacles, ISLAND.edges, { guard: 'chain' });
  rampKerbs(parts, obstacles, ISLAND_QUAY, { guard: 'chain' });
  ferryQuay(parts, obstacles, ISLAND_QUAY);
  yield 'quays';
  // The stacks of dark rock, white on top with the birds, one with a lower part of it still against it.
  const rocks = new PartsBuilder();
  for (const [k, { x, z, radius, height }] of ISLAND.stacks.entries()) {
    const side = k % 2 ? null : { u: radius * 0.95, v: radius * 0.2, r: radius * 0.6, height: height * 0.45 };
    const spot = { x, z, r: radius * 0.82, height, oblong: 0.75 + 0.1 * (k % 3), turn: k * 1.9, side };
    rocks.add(yield* stackSlices(spot, 71 + k * 4, { stone: LAVA }));
    yield 'stacks';
  }
  // The skerry: a low reef of a few rocks just out of the water.
  const random = createRandom(6421);
  const { skerry } = ISLAND;
  for (let k = 0; k < 7; k++) {
    const a = random() * Math.PI * 2;
    const r = random() * skerry.radius * 0.8;
    const spot = { x: skerry.x + Math.cos(a) * r, z: skerry.z + Math.sin(a) * r, turn: a };
    const size = { r: 3 + random() * 3, height: skerry.height * (0.4 + random() * 0.6) };
    rocks.add(yield* stackSlices({ ...spot, ...size }, 91 + k, { stone: LAVA, cell: 1.8 }));
    yield 'stacks';
  }
  group.add(rocks.mesh({ material: rockMaterial }));
  group.add(parts.mesh());
  yield 'quays';
  const fences = createFences();
  for (const line of fenceLengths(ISLAND_RAILS)) fences.add(line.map(({ x, z }) => ({ x, y: terrainHeight(x, z), z })));
  yield 'quays';
  group.add(fences.mesh());
  obstacles.push(...fences.obstacles);
}
