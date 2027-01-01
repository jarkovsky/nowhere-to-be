// Masarykova chata: the mountain hut on the shoulder of Šerlich, built in
// 1924-25 to a design by Bohuslav Fuchs. It rises in tiers like a stack of
// boxes: a mint-green ground floor, two salmon-pink floors above it, a green
// skirt roof between each tier and a tall green hipped roof with red brick
// chimneys on top. A stone pillar on the terrace carries a bust of Masaryk.
// The track up to it is waymarked with white-red-white bands.
//
// All of it is modelled (models/mountainhut.py: the hut with its terrace, steps, pillar, woodpile, porch and
// flag; picnictable.py, trailbench.py and waymark.py: what stands round it). Here they are set on the ground, and
// what the car bumps into is laid round their outlines.
import { CHATA, TRACKS } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, localFrame, createSmoke } from '../build.js';
import { building } from './homes.js';

// Everything below is in the hut's own frame, as its model is drawn: X along its length, towards the end with the
// dining room, where the track arrives; Z towards the valley, where the terrace is; metres.

/** What is solid of the model: [x0, z0, x1, z1] and, for the house itself, how `tall` it stands for the camera. */
const SOLID = [
  [-13.5, -7.8, 0.1, 8.6, 13], // the wing, round its plinth
  [0, -7.8, 9.3, 6, 13], // the main block
  [-13.55, 8.5, 3.05, 11.05], // the terrace
  [0, 5.9, 3.05, 8.6], // and its end in the corner of the two
  [-0.2, 11, 2.4, 12.75], // the steps up to it, between their cheeks
  [1.88, 9.88, 3.22, 11.3], // the pillar with the bust, wider at its foot
  [-7.5, 11, -3.76, 11.72], // the firewood stacked against the terrace
  [-2.75, -9.25, 1.25, -7.7], // the porch on the side to the hill, and its steps
];

/** The tables in the yard where the track arrives, and the benches on the grass before the terrace: [x, z, turned]. */
const TABLES = [
  [4.6, -11, 0],
  [7.7, -11.1, 0.06],
  [10.7, -10.5, -0.32],
];
const BENCHES = [
  [5.4, 11.9, 0.08],
  [8.3, 10.6, 0.5],
];

/** The top of the main chimney, where the smoke comes out. */
const CHIMNEY = [-0.4, 16.15, 0.45];
/** The middle of the board the name is written on, on the top floor towards the hill; how far it stands out of its wall, and its size. */
const BOARD = { x: -1.1, y: 9.95, z: -4.55, out: 0.08, width: 2.44, height: 0.9 };

/** A waymark on a post beside the track every 24 m, to one side and then the other. */
function addWaymarks(parts, path) {
  const post = building('waymark');
  for (let s = 8; s < path.length - 4; s += 24) {
    const p = path.offset(s, (Math.round(s / 24) % 2 ? 1 : -1) * 3);
    post?.add(parts, { x: p.x, y: terrainHeight(p.x, p.z), z: p.z, ry: s * 0.7 }, ['post']);
  }
}

export function buildHut(scene, obstacles) {
  const parts = new PartsBuilder();
  const { x, z, rotation } = CHATA;
  const y = terrainHeight(x, z);
  const local = localFrame(x, z, rotation);
  const at = (lx, ly, lz) => ({ ...local(lx, lz), y: y + ly, ry: rotation });

  building('mountainhut')?.add(parts, at(0, 0, 0));
  for (const [x0, z0, x1, z1, tall] of SOLID) {
    obstacles.push({
      ...local((x0 + x1) / 2, (z0 + z1) / 2),
      halfX: (x1 - x0) / 2,
      halfZ: (z1 - z0) / 2,
      rotation,
      radius: 0,
      ...(tall && { tall }),
    });
  }

  // Out in the yard the ground is no longer quite level, so each of these stands on its own spot.
  const stood = (model, [lx, lz, turned], name, halfX, halfZ) => {
    const spot = local(lx, lz);
    const ry = rotation + turned;
    model?.add(parts, { ...spot, y: terrainHeight(spot.x, spot.z), ry }, [name]);
    obstacles.push({ ...spot, halfX, halfZ, rotation: ry, radius: 0 });
  };
  const table = building('picnictable');
  for (const place of TABLES) stood(table, place, 'table', 1.0, 0.76);
  const bench = building('trailbench');
  for (const place of BENCHES) stood(bench, place, 'bench', 1.05, 0.2);

  addWaymarks(parts, TRACKS.find(track => track.id === 'chata').path);
  scene.add(parts.mesh());

  const smoke = createSmoke(scene, at(...CHIMNEY), { count: 7, rate: 0.1, rise: 9, size: 0.6 });
  return {
    /** Where the name goes: on its board on the top floor, facing the hill, and how big it is written. */
    nameBoard: {
      ...at(BOARD.x, BOARD.y, BOARD.z - BOARD.out),
      yaw: rotation + Math.PI,
      width: BOARD.width,
      height: BOARD.height,
    },
    update: smoke.update,
  };
}
