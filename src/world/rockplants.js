// What grows on the rock town's sandstone and about its feet: pines and birches on the heads of the rocks and on
// their ledges, bushes where there is no room for a tree, and bracken and bushes along the foot, inside the five
// metres beside a track where no car goes. Only where each stands: they are drawn with the rest of the land's
// trees (see buildRocktownScenery in scenery.js). The rocks themselves come later than the trees do, so where there
// is room on one is written down here, in the model's own metres (tests/rocks.test.js holds it to the models).
import { createRandom } from '../core/math.js';
import { ROCKTOWN } from './layout.js';
import { ROCK_PIECES, TUNNEL_AT, footOf, rockTaken, rockShape, ropeBridgeTowers, stretchOf } from './rockplan.js';
import { terrainHeight } from './terrain.js';

/** Where on each shape of rock something can take root: [how far to the right, how high, how far to the front], and how much room there is round it. */
export const PERCHES = {
  'tower.slender': [
    [-0.85, 22.9, -0.5, 1],
    [1.35, 20.2, 0.4, 0.8],
    [-0.7, 14.2, 1.7, 0.6],
    [1.2, 9.2, -1.7, 0.6],
  ],
  'tower.parted': [
    [-1.4, 20.6, 0.1, 0.9],
    [1.25, 23, -0.05, 1],
  ],
  'tower.stepped': [
    [-0.8, 20, -0.6, 1.2],
    [1.45, 14.8, -0.7, 1],
    [0.4, 10.5, 1.5, 1],
    [-1.6, 6.5, 1.4, 0.8],
  ],
  'tower.clustered': [
    [-1.45, 17.9, -0.8, 1.2],
    [1.45, 15.3, -0.9, 1.1],
    [1.25, 16.5, 1.45, 1],
    [-1.45, 11.5, 1.6, 0.9],
  ],
  'tower.broad': [
    [-1.3, 14, -0.4, 1.7],
    [2.1, 11.9, -0.5, 1.3],
    [0.7, 8.1, 2.4, 1],
  ],
  'tower.low': [
    [-1.1, 9, -0.3, 2],
    [2.75, 6.9, -0.2, 1.2],
    [0.9, 4.6, 2.8, 1.1],
  ],
  'wall.short': [
    [-6.55, 20.5, -0.5, 1.6],
    [-2.7, 29, -0.1, 1.5],
    [1.3, 33.9, -0.2, 2],
    [4.75, 23.5, -0.5, 0.9],
    [7.25, 26.9, -0.4, 1.1],
  ],
  'wall.long': [
    [-9.2, 24.5, -0.5, 1.5],
    [-5, 30.9, -0.1, 2],
    [-1.3, 17.9, -0.6, 1.2],
    [2.35, 35.9, -0.2, 1.9],
    [5.95, 28.5, -0.5, 1.2],
    [9.35, 20.1, -0.6, 1.4],
    [-7.2, 14.5, 2.2, 0.8],
    [4.3, 10.4, 2.2, 0.8],
  ],
  // The roofed cutting (see landmarks/rocktunnel.js), whose front is along the track.
  passage: [
    [7.5, 8.6, 7, 1.6],
    [-8, 7.5, 8.5, 1.5],
    [6.8, 7.8, -3, 1.2],
    [-7.4, 8.4, -4, 1.7],
    [0.3, 11.1, -0.4, 1.4],
    [-8.5, 7.9, -8.6, 1.2],
    [8.6, 7.3, -9, 1.6],
    [0.3, 10.8, -9.8, 0.7],
    [7.8, 9.5, 1.8, 1.5],
    [-8.6, 8, 2, 1.2],
  ],
};

/** What grows on a perch with so much `room`, by the lot `k`: most of it pine, as on the real ones. */
function kindFor(room, k) {
  if (room < 0.75) return k < 0.2 ? 'birch' : 'bush';
  if (room < 1.15) return k < 0.3 ? 'pine' : k < 0.45 ? 'birch' : k < 0.85 ? 'bush' : null;
  if (k < 0.52) return 'pine';
  return k < 0.74 ? 'birch' : k < 0.94 ? 'bush' : null;
}
/** How high a tree of each kind is as it is made, in metres. */
const TALL = { pine: 12.1, birch: 9 };

/** Along the foot of a rock, [x, z] every so many metres: round a tower, and along the front of a wall. */
function alongFoot(piece) {
  const { solid, yaw } = piece;
  const points = [];
  if (solid.ax === undefined) {
    const count = Math.round((solid.radius * 2 * Math.PI) / 1.5);
    for (let k = 0; k < count; k++) {
      const angle = (k / count) * Math.PI * 2;
      points.push([solid.x + Math.cos(angle) * solid.radius, solid.z + Math.sin(angle) * solid.radius]);
    }
    return points;
  }
  const length = Math.hypot(solid.bx - solid.ax, solid.bz - solid.az);
  for (let s = -solid.radius * 0.6; s <= length + solid.radius * 0.6; s += 1.5) {
    const t = s / length;
    points.push([
      solid.ax + (solid.bx - solid.ax) * t + Math.sin(yaw) * solid.radius,
      solid.az + (solid.bz - solid.az) * t + Math.cos(yaw) * solid.radius,
    ]);
  }
  return points;
}

/** Everything that grows on the rocks and at their feet: each { kind, x, y, z, scale, rotation }. */
export function rockPlants() {
  const random = createRandom(8807);
  const plants = [];
  const crossed = ropeBridgeTowers();
  /** What stands on a rock at (x, z) turned by `yaw`, whose 0 is at `foot`, on its perches lower than `under`. */
  const grown = (perches, { x, z, yaw }, foot, stretch = [1, 1, 1], under = Infinity) => {
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    for (const [px, py, pz, room] of perches) {
      const [lot, size, turn] = [random(), random(), random() * Math.PI * 2];
      const kind = kindFor(room * Math.min(stretch[0], stretch[2]), lot);
      if (!kind || py > under) continue;
      const [right, front] = [px * stretch[0], pz * stretch[2]];
      // Short and bushy, as what grows in a crack is, and shortest where there is least room.
      const high = Math.min(1.8 + size * 1.8 + room * 1.5, 6);
      plants.push({
        kind,
        x: x + right * cos + front * sin,
        y: foot + py * stretch[1] - 0.25,
        z: z - right * sin + front * cos,
        scale: TALL[kind] ? high / TALL[kind] : 0.5 + size * 0.45,
        rotation: turn,
      });
    }
  };
  for (const piece of ROCK_PIECES) {
    const perches = PERCHES[rockShape(piece).node] ?? [];
    // Nothing in the way of the bridges that end on a rock.
    const bridged = piece.landing || crossed.includes(piece);
    const under = bridged ? Math.max(...perches.map(([, y]) => y)) - 7 : Infinity;
    grown(perches, piece, footOf(piece), stretchOf(piece), under);
    for (const [fx, fz] of alongFoot(piece)) {
      const [lot, out, size, turn] = [random(), random(), random(), random() * Math.PI * 2];
      if (lot > 0.62) continue;
      const [dx, dz] = [fx - piece.x, fz - piece.z];
      const away = 1 + (out * 0.5 - 0.15) / Math.hypot(dx, dz);
      const [x, z] = [piece.x + dx * away, piece.z + dz * away];
      // Not in the rock beside it, nor where the ground falls away from under the rock's own foot.
      if (rockTaken(x, z, -0.7)) continue;
      const y = terrainHeight(x, z);
      plants.push({ kind: lot < 0.13 ? 'bush' : 'fern', x, y: y - 0.12, z, scale: 0.6 + size * 0.5, rotation: turn });
    }
  }
  const mid = ROCKTOWN.paths.loop.at(TUNNEL_AT);
  grown(PERCHES.passage, { ...mid, yaw: Math.atan2(mid.dx, mid.dz) }, terrainHeight(mid.x, mid.z));
  return plants;
}
