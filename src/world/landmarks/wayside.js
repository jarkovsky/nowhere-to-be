// The small things on the ways through the mountains (WAYSIDE in alpine.js): a wayside shrine by the
// road over the pass, a little roofed niche on a stone pillar with a lamp lit in it at night; a
// signpost of pictures where the way to the mines leaves the road, the hut and the lift one way and
// the mines the other, and another at the edge of the hut's yard, the summit, the lake and the lift;
// and an old hay barn of weathered logs out on the flat by the way to the mines, snowed in to its
// windows, with a hay sledge against its end.
import { smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { MOUNTAINS, TRACKS } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder } from '../build.js';
import { model } from '../models.js';
import { createGlowMaterial } from './footkit.js';
import { building } from './homes.js';
import { ABOUT, drawModel } from './onemodel.js';
import { LIFT, WAYSIDE, frameOf } from '../alpine.js';

const STONE = '#8e8980';
// --- The pictures --------------------------------------------------------------------------------

const SKY = '#cfe6f0';
const WHITE = '#f4fafc';
const LIT = '#ffcf7a';
const ROCKY = '#8d8a86';

/**
 * The pictures on the boards: boxes as [from, up, to, top, colour] in metres on a board 1.3 long and
 * 0.8 high, 0 at the post's end, each laid over the ones before it.
 */
const PICTURES = {
  // The big hut: dark timber on stone under a deep roof of snow, its windows lit.
  hut: [
    [0, 0, 1.3, 0.8, SKY],
    [0, 0, 1.3, 0.14, WHITE],
    [0.3, 0.14, 1.0, 0.48, '#5a4131'],
    [0.3, 0.14, 1.0, 0.26, STONE],
    [0.2, 0.47, 1.1, 0.56, WHITE],
    [0.34, 0.55, 0.96, 0.64, WHITE],
    [0.48, 0.63, 0.82, 0.71, WHITE],
    [0.38, 0.32, 0.5, 0.42, LIT],
    [0.59, 0.32, 0.71, 0.42, LIT],
    [0.8, 0.32, 0.92, 0.42, LIT],
  ],
  // The lift: a chair hanging from its cable, up over a snowy slope.
  lift: [
    [0, 0, 1.3, 0.8, SKY],
    [0, 0, 1.3, 0.2, WHITE],
    [0.55, 0.19, 1.3, 0.34, WHITE],
    [0.95, 0.33, 1.3, 0.48, WHITE],
    [0, 0.6, 0.44, 0.64, '#3a3a3c'],
    [0.43, 0.64, 0.87, 0.68, '#3a3a3c'],
    [0.86, 0.68, 1.3, 0.72, '#3a3a3c'],
    [0.62, 0.42, 0.66, 0.66, '#3a3a3c'],
    [0.48, 0.38, 0.74, 0.44, '#c4402f'],
    [0.69, 0.38, 0.75, 0.54, '#c4402f'],
  ],
  // The mines: a dark mouth in a grey mountainside, rails running into it.
  mine: [
    [0, 0, 1.3, 0.8, SKY],
    [0.1, 0, 1.2, 0.5, ROCKY],
    [0.3, 0.49, 1.0, 0.64, ROCKY],
    [0.5, 0.63, 0.8, 0.74, ROCKY],
    [0.5, 0.48, 0.8, 0.66, WHITE],
    [0, 0, 1.3, 0.1, WHITE],
    [0.48, 0.09, 0.82, 0.4, '#5a4131'],
    [0.54, 0.09, 0.76, 0.34, '#1f1d1b'],
    [0.56, 0.02, 0.6, 0.1, '#3a3a3c'],
    [0.7, 0.02, 0.74, 0.1, '#3a3a3c'],
  ],
  // The summit: a white peak, the little round chapel on its top.
  summit: [
    [0, 0, 1.3, 0.8, SKY],
    [0, 0, 1.3, 0.22, WHITE],
    [0.15, 0.21, 1.15, 0.38, WHITE],
    [0.35, 0.37, 0.95, 0.52, WHITE],
    [0.52, 0.51, 0.78, 0.6, WHITE],
    [0.58, 0.59, 0.72, 0.69, STONE],
    [0.61, 0.68, 0.69, 0.75, '#5a4131'],
    [0.63, 0.59, 0.67, 0.65, '#3d2c22'],
  ],
  // The lake: pale ice in a ring of snow, the little fishing hut on it.
  lake: [
    [0, 0, 1.3, 0.8, SKY],
    [0, 0, 1.3, 0.44, WHITE],
    [0.1, 0.08, 1.2, 0.34, '#bcd3e3'],
    [0.62, 0.2, 0.86, 0.38, '#8a5a3a'],
    [0.58, 0.37, 0.9, 0.43, WHITE],
    [0.69, 0.2, 0.77, 0.31, '#5a3a26'],
  ],
};

/**
 * A board leaving a post at (x, z) along `yaw`, its middle at `height`, with its picture on both
 * faces, the right way round from either. Each box of the picture is a thin sheet laid a few
 * millimetres proud of the one under it, so none share a face.
 */
function pictureBoard(parts, { x, z }, height, yaw, picture) {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  // The board's own frame: +Z out along the way, +X to the side.
  const at = (lx, ly, lz) => ({ x: x + sin * lz + cos * lx, y: height + ly, z: z + cos * lz - sin * lx });
  building('peakpost').add(parts, { x, y: height, z, ry: yaw }, ['arm']);
  for (const side of [-1, 1]) {
    for (const [n, [from, up, to, top, color]] of picture.entries()) {
      const [z0, z1] = side > 0 ? [from, to] : [1.3 - to, 1.3 - from];
      parts.box(0.004, top - up, to - from, color, {
        ...at(side * (0.038 + n * 0.005), -0.4 + (up + top) / 2, 0.3 + (z0 + z1) / 2),
        ry: yaw,
      });
    }
  }
}

/** A signpost at `spot` with a board towards each of its three `ways` ({ picture, toward }), stepping down the post. */
function signpost(parts, spot, ways) {
  const { x, z } = spot;
  const y = terrainHeight(x, z);
  // The post is as tall as three boards need.
  const top = 2.2 + 3 * 0.95;
  building('peakpost').add(parts, { x, y, z, ry: 0.4 }, ['post']);
  ways.forEach(({ picture, toward }, k) => {
    const yaw = Math.atan2(toward.x - x, toward.z - z);
    pictureBoard(parts, spot, y + top - 0.55 - k * 0.95, yaw, PICTURES[picture]);
  });
}

// --- The shrine ----------------------------------------------------------------------------------

/** The shrine: a stone pillar with a little roofed niche on top, its lamp lit in the dark. */
function shrine(parts, glow) {
  const { x, z, facing } = WAYSIDE.shrine;
  const frame = frameOf(x, z, Math.atan2(facing.x - x, facing.z - z));
  const y = terrainHeight(x, z);
  const put = (lx, ly, lz, extra = {}) => ({ ...frame.at(lx, lz), y: y + ly, ry: frame.rotation, ...extra });
  glow.box(0.1, 0.18, 0.1, '#ffffff', put(0, 2.71, 0.0));
  const solid = { x, z, radius: 0.85 };
  building('wayshrine').add(parts, { x: frame.x, y, z: frame.z, ry: frame.rotation });
  return solid;
}

// --- The hay barn --------------------------------------------------------------------------------

/** Builds it all at once (see waysideSlices). */
export const buildWayside = (group, obstacles) => runToEnd(waysideSlices(group, obstacles));

/**
 * The shrine, the two signposts and the hay barn.
 * It yields between its parts, so the game can build it a slice at a time (see core/slices.js).
 */
export function* waysideSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.03 });
  const glow = new PartsBuilder();
  const holy = shrine(parts, glow);
  yield 'shrine';

  // Where the way to the mines leaves the road over the pass: the hut and the lift on along the
  // road, the mines down the way.
  const { road, pass } = MOUNTAINS;
  const mine = TRACKS.find(t => t.id === 'mtn-mine').path;
  signpost(parts, WAYSIDE.passSign, [
    { picture: 'hut', toward: road.at(pass.s + 60) },
    { picture: 'lift', toward: road.at(pass.s + 60) },
    { picture: 'mine', toward: mine.at(40) },
  ]);
  yield 'shrine';
  // At the edge of the hut's yard: the summit and the lift up one track, the lake round the other.
  const summit = TRACKS.find(t => t.id === 'mtn-summit').path;
  const cirque = TRACKS.find(t => t.id === 'mtn-cirque').path;
  signpost(parts, WAYSIDE.hutSign, [
    { picture: 'summit', toward: summit.at(30) },
    { picture: 'lift', toward: LIFT.bottom },
    { picture: 'lake', toward: cirque.at(30) },
  ]);
  yield 'signs';
  const mesh = parts.mesh();
  mesh.name = 'mountain-wayside';
  group.add(mesh);
  const lamp = createGlowMaterial();
  group.add(glow.mesh({ material: lamp, castShadow: false }));
  yield 'mesh';

  const { x, z, rotation, width, depth } = WAYSIDE.barn;
  const corners = [-1, 1].flatMap(sx =>
    [-1, 1].map(sz => {
      const p = frameOf(x, z, rotation).at((sx * width) / 2, (sz * depth) / 2);
      return terrainHeight(p.x, p.z);
    }),
  );
  yield 'barn';
  const found = model('haybarn');
  yield 'barn';
  const barnMesh = drawModel(found, { at: ABOUT, far: 130 });
  barnMesh.name = 'mountain-hay-barn';
  barnMesh.position.set(x, Math.min(...corners) + 0.05, z);
  barnMesh.rotation.y = rotation;
  group.add(barnMesh);

  obstacles.push(
    holy,
    { x: WAYSIDE.passSign.x, z: WAYSIDE.passSign.z, radius: 0.45 },
    { x: WAYSIDE.hutSign.x, z: WAYSIDE.hutSign.z, radius: 0.45 },
    // The barn, with the drift at its west end and the sledge at its east.
    {
      ...frameOf(x, z, rotation).at(-0.45, 0),
      halfX: width / 2 + 1.25,
      halfZ: depth / 2 + 1.2,
      rotation,
      radius: 0,
    },
  );
  return {
    update(dt, night) {
      lamp.emissiveIntensity = smoothstep(night, 0.3, 0.7) * 1.4;
    },
  };
}
