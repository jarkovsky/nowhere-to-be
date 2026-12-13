// The island off the harbour (see ISLAND in layout.js): the walls of its quays round the head of
// the inlet, with posts and a chain along their edges, the ferry quay there, the wooden rails along
// the tops of its sea cliffs and round the crater's rim, and the sea stacks off its south tip and
// the skerry off the west. Its houses, church and fish factory, and the ferry, are not built here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRandom } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { ISLAND, ISLAND_QUAY, SEA, TRACKS } from '../layout.js';
import { ISLAND_RAILS } from '../island.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder } from '../build.js';
import { createFences, fenceLengths } from '../fences.js';
import { gravelRoadSlices, ribbonMesh, trackGeometries } from '../scenery.js';
import { ferryQuay } from './fjord.js';
import { quayEdges, rampKerbs } from './harbour.js';

const BASALT = ['#3d3b3a', '#47423e', '#36383a', '#4d4844'];
const GUANO = '#d8d4c8';

/**
 * A stack of dark rock standing out of the sea, `height` above it: blocks piled narrower as they
 * rise, a little askew, white with the birds' droppings on their tops.
 */
function stack(parts, random, { x, z, radius, height }) {
  const rock = new THREE.DodecahedronGeometry(1, 0);
  const tiers = Math.max(1, Math.round(height / 5));
  for (let k = 0; k < tiers; k++) {
    const f = k / tiers;
    const r = radius * (1 - f * 0.45);
    const y = SEA.level - 3 + ((height + 3) * (k + 0.5)) / tiers;
    parts.add(rock, BASALT[Math.floor(random() * BASALT.length)], {
      x: x + (random() - 0.5) * radius * 0.3,
      y,
      z: z + (random() - 0.5) * radius * 0.3,
      sx: r,
      sy: ((height + 3) / tiers) * 0.75,
      sz: r * (0.8 + random() * 0.3),
      ry: random() * Math.PI,
    });
  }
  parts.add(rock, GUANO, {
    x,
    y: SEA.level + height,
    z,
    sx: radius * 0.5,
    sy: 0.6,
    sz: radius * 0.45,
    ry: random() * 3,
  });
}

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
  const tracks = TRACKS.filter(track => track.laid === 'island').flatMap(trackGeometries);
  group.add(ribbonMesh(mergeGeometries([...roads, ...tracks])));
  yield 'tracks';
  const parts = new PartsBuilder({ bevel: 0.04 });
  quayEdges(parts, obstacles, ISLAND.edges, { guard: 'chain' });
  rampKerbs(parts, obstacles, ISLAND_QUAY, { guard: 'chain' });
  ferryQuay(parts, obstacles, ISLAND_QUAY);
  yield 'quays';
  const random = createRandom(6421);
  for (const rock of ISLAND.stacks) stack(parts, random, rock);
  yield 'stacks';
  // The skerry: a low reef of a few rocks just out of the water.
  const { skerry } = ISLAND;
  for (let k = 0; k < 7; k++) {
    const a = random() * Math.PI * 2;
    const r = random() * skerry.radius * 0.8;
    stack(parts, random, {
      x: skerry.x + Math.cos(a) * r,
      z: skerry.z + Math.sin(a) * r,
      radius: 3 + random() * 3,
      height: skerry.height * (0.4 + random() * 0.6),
    });
  }
  group.add(parts.mesh());
  yield 'quays';
  const fences = createFences();
  for (const line of fenceLengths(ISLAND_RAILS)) fences.add(line.map(({ x, z }) => ({ x, y: terrainHeight(x, z), z })));
  group.add(fences.mesh());
  obstacles.push(...fences.obstacles);
}
