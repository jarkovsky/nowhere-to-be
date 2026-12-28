// What stands about on the harbour's quays and yard, close against the walls and the stacks where no car drives (see
// quayground.js for what lies flat): pallets, crates, sacks and drums on the warehouses' platforms, fish boxes on
// the market's; a hut with a stove at the end of the container stacks, a forklift truck beside it;
// nets and pots by the fish quay's bollards; steel plates, drums of cable, pipes and pieces of a hull by the
// shipyard's workshops; and tall masts with lamps over the lanes. All of it is a few coloured faces a piece.
import { fileOf } from '../../vehicles/modelled.js';
import { HARBOUR, SEA } from '../layout.js';
import { glowOf } from '../windowlight.js';
import { TRIM, addJoints, panelDoor } from './harbourkit.js';
import { Faces, toned } from './house.js';
import { addLength, addWalls, glazed } from './newtownwalls.js';
import { ABOUT, drawModel } from './onemodel.js';
import { addPot, addUpturnedBoat } from './porthouses.js';

const WOOD = '#a5835a';
const STEEL = '#5b6266';
const PRIMER = '#9a5f49';

/** A block `w` by `h` by `d` standing on `y`, its middle at (x, z). */
const block = (faces, x, y, z, w, h, d, color, options = {}) =>
  faces.box([x - w / 2, y, z - d / 2], [x + w / 2, y + h, z + d / 2], color, { open: ['bottom'], ...options });

/** A round thing standing on `y`: `rings` are [radius, height, colour of what rises to it], from its foot up, closed on top. */
function round(faces, x, y, z, rings, sides = 8, turn = 0.2) {
  const ring = ([r, h]) =>
    Array.from({ length: sides }, (_, k) => {
      const a = turn + (k / sides) * Math.PI * 2;
      return [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r];
    });
  for (let i = 0; i + 1 < rings.length; i++) {
    const [low, high] = [ring(rings[i]), ring(rings[i + 1])];
    const slope = rings[i][0] - rings[i + 1][0];
    const rise = rings[i + 1][1] - rings[i][1];
    for (let k = 0; k < sides; k++) {
      const j = (k + 1) % sides;
      const out = [
        low[k][0] + low[j][0] + high[k][0] + high[j][0] - 4 * x,
        0,
        low[k][2] + low[j][2] + high[k][2] + high[j][2] - 4 * z,
      ];
      const size = Math.hypot(out[0], out[2]) || 1;
      faces.face(
        [low[k], low[j], high[j], high[k]],
        [(out[0] / size) * (Math.abs(rise) + 1e-3), slope, (out[2] / size) * (Math.abs(rise) + 1e-3)],
        rings[i + 1][2],
      );
    }
  }
  const last = rings.at(-1);
  if (last[0] > 0.02) faces.face(ring(last), [0, 1, 0], toned(last[2], 1.05));
}

/** A round thing lying along X or Z: from `from` to `to` along, `r` across, `h` its middle's height. */
function lying(faces, x, y, z, r, half, color, { along = 'x', sides = 10, ends = color } = {}) {
  const outline = Array.from({ length: sides }, (_, k) => {
    const a = ((k + 0.5) / sides) * Math.PI * 2;
    return [Math.cos(a) * r, y + r + Math.sin(a) * r];
  });
  addLength(faces, outline, color, -half, half, { along, x, z, ends });
}

/** Pallets piled `count` high. */
function pallets(faces, x, y, z, count, turned = false) {
  const [w, d] = turned ? [0.82, 1.2] : [1.2, 0.82];
  for (let k = 0; k < count; k++) {
    const [low, shift] = [y + k * 0.15, ((k * 7) % 3) * 0.03 - 0.03];
    block(faces, x + shift, low, z, w - 0.08, 0.1, d - 0.08, '#5e4a34', { open: ['bottom', 'top'] });
    block(faces, x + shift, low + 0.1, z, w, 0.05, d, k % 2 ? WOOD : toned(WOOD, 1.12), { open: [] });
  }
}

/** A wooden crate with boards round its edges. */
function crate(faces, x, y, z, w, h, d, color = WOOD) {
  block(faces, x, y, z, w - 0.06, h - 0.03, d - 0.06, toned(color, 0.84));
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) block(faces, x + side * (w / 2 - 0.05), y, z + end * (d / 2 - 0.05), 0.1, h, 0.1, color);
    for (const v of [0.04, h - 0.1]) {
      block(faces, x, y + v, z + side * (d / 2 - 0.02), w - 0.18, 0.09, 0.05, toned(color, 1.1), { open: [] });
      block(faces, x + side * (w / 2 - 0.02), y + v, z, 0.05, 0.09, d - 0.18, toned(color, 1.1), { open: [] });
    }
  }
}

/** A steel drum with two ribs round it. */
const drum = (faces, x, y, z, color) =>
  round(faces, x, y, z, [
    [0.29, 0, color],
    [0.29, 0.29, color],
    [0.31, 0.31, toned(color, 1.15)],
    [0.29, 0.33, toned(color, 0.8)],
    [0.29, 0.86, color],
    [0.27, 0.88, toned(color, 1.1)],
  ]);

/** Sacks in layers on a pallet. */
function sacks(faces, x, y, z, color) {
  pallets(faces, x, y, z, 1);
  for (let k = 0; k < 4; k++)
    for (const side of [-1, 1])
      block(
        faces,
        x + side * 0.29 + (k % 2 ? 0.02 : -0.02),
        y + 0.15 + k * 0.19,
        z,
        0.55,
        0.18,
        0.76,
        toned(color, 0.94 + ((k + (side > 0 ? 1 : 0)) % 3) * 0.05),
        {
          shade: v => (v < y + 0.2 + k * 0.19 ? 0.8 : 1),
        },
      );
}

/** A coil of thick rope lying flat. */
function coil(faces, x, y, z, r, color = '#b9a77c') {
  for (let k = 0; k < 3; k++) {
    const low = y + k * 0.11;
    round(faces, x, low, z, [
      [r - 0.02 * k, 0, color],
      [r + 0.04 - 0.02 * k, 0.055, toned(color, 0.86)],
      [r - 0.02 * k, 0.11, toned(color, 1.05)],
      [r - 0.24, 0.11, toned(color, 1.1)],
    ]);
  }
  round(faces, x, y + 0.325, z, [
    [r - 0.3, 0, '#4a4234'],
    [r - 0.3, 0.012, '#4a4234'],
  ]);
}

/** Boxes for fish in a pile, blue and white, with ice in the top one now and then. */
export function fishBoxes(faces, x, y, z, tiers, turned = false) {
  const [w, d] = turned ? [0.5, 0.8] : [0.8, 0.5];
  for (let k = 0; k < tiers; k++) {
    const color = ['#3f6f9a', '#dedad0', '#4a7da6'][(k + tiers) % 3];
    const low = y + k * 0.29;
    block(faces, x, low, z, w - 0.06, 0.24, d - 0.06, toned(color, 0.86), { open: ['bottom', 'top'] });
    block(faces, x, low + 0.22, z, w, 0.07, d, color, { open: [] });
  }
  if (tiers % 2) block(faces, x, y + tiers * 0.29, z, w - 0.12, 0.03, d - 0.12, '#eef3f3');
}

/** What stands on a free length of a platform: `kind` is what the hall deals in. `at` is its middle on the platform. */
export function goodsOn(faces, { x, y, z }, kind, random) {
  const pick = Math.floor(random() * 4);
  if (kind === 'fish') {
    for (let k = 0; k < 4 - (pick % 2); k++)
      fishBoxes(faces, x - 0.35, y, z - 1.35 + k * 0.62, 2 + Math.floor(random() * 4));
    if (pick > 1) fishBoxes(faces, x + 0.45, y, z - 0.7, 1 + pick, true);
    if (pick === 0) for (const dz of [1.2, 1.55]) drum(faces, x - 0.3, y, z + dz * 0.98, '#c8cdca');
    return;
  }
  if (pick === 0) {
    crate(faces, x - 0.2, y, z - 0.8, 1.2, 1.1, 1.3);
    crate(faces, x - 0.25, y, z + 0.62, 1, 0.8, 1, '#8f7350');
    crate(faces, x - 0.25, y + 1.1, z - 0.75, 0.8, 0.6, 0.9, '#b8976a');
  } else if (pick === 1) {
    for (const [dx, dz, color] of [
      [-0.4, -0.95, '#3f6688'],
      [-0.42, -0.28, '#3f6688'],
      [0.22, -0.65, '#8e3b32'],
      [-0.4, 0.42, '#5f7a4e'],
    ])
      drum(faces, x + dx, y, z + dz, color);
    pallets(faces, x - 0.2, y, z + 1.4, 5);
  } else if (pick === 2) {
    sacks(faces, x - 0.2, y, z - 0.85, '#d9d0b8');
    sacks(faces, x - 0.2, y, z + 0.35, '#c9b894');
  } else {
    pallets(faces, x - 0.2, y, z - 0.9, 7);
    pallets(faces, x - 0.2, y, z + 0.1, 4);
    crate(faces, x - 0.25, y, z + 1.2, 0.95, 0.9, 0.95);
  }
}

/** The colour of the quay's forklift. */
const FORKLIFT = '#d39a2f';
/** Where a forklift made in Blender (see models/forklift.py) has the middle of what lies on its forks, ahead of its own, and the top of them. */
const ON_FORKS = { ahead: 2.05, up: 0.075 };

/** A forklift truck at (x, z), its forks towards +Z and a crate on them, for want of the model. */
function forkliftInCode(faces, x, y, z) {
  const [body, dark] = [FORKLIFT, '#2e3133'];
  block(faces, x, y + 0.24, z - 0.1, 1.06, 0.5, 1.7, body, { open: [] });
  block(faces, x, y + 0.36, z - 1.05, 1.08, 0.72, 0.5, dark, { open: [] });
  block(faces, x, y + 0.74, z - 0.55, 0.9, 0.24, 0.8, toned(body, 0.9));
  block(faces, x, y + 0.98, z - 0.5, 0.5, 0.12, 0.5, dark);
  block(faces, x, y + 1.05, z - 0.72, 0.48, 0.5, 0.1, dark);
  // The guard over the driver on four posts, and the wheel.
  for (const side of [-1, 1]) {
    for (const dz of [-0.85, 0.52]) block(faces, x + side * 0.47, y + 0.7, z + dz, 0.06, 1.42, 0.06, dark);
    for (const dz of [-0.75, 0.55])
      lying(faces, x + side * 0.45, y, z + dz, dz > 0 ? 0.33 : 0.27, 0.12, '#26282a', { ends: '#8b8f90' });
    block(faces, x + side * 0.3, y + 0.1, z + 0.82, 0.12, 2.1, 0.14, toned(STEEL, 0.8));
    block(faces, x + side * 0.27, y + 0.12, z + 1.5, 0.13, 0.05, 1.15, '#3a3d3e', { open: [] });
  }
  block(faces, x, y + 2.1, z - 0.16, 1.04, 0.06, 1.46, dark, { open: [] });
  for (const v of [0.45, 1.3, 2.05]) block(faces, x, y + v, z + 0.83, 0.72, 0.1, 0.1, STEEL, { open: [] });
  block(faces, x, y + 0.98, z + 0.3, 0.36, 0.05, 0.3, dark);
  pallets(faces, x, y + 0.17, z + 1.52, 1);
  crate(faces, x, y + 0.32, z + 1.52, 1, 0.75, 0.75);
}

/** The hut of the men who lash the containers: boarded, on blocks, a window either side of its door, a stove's pipe through its roof. */
function hut(faces, x, z) {
  const y = SEA.quay;
  const local = new Faces();
  const box = { x, z, width: 3, depth: 2.9 };
  const lit = glowOf(0.9, 0);
  const openings = {
    front: [
      panelDoor(-0.75, 0.3, 0.9, 2, { color: '#3f6688', glow: 0 }),
      glazed(0.72, 1, 0.95, 0.95, { glow: lit, frame: TRIM, bars: [0.5], deep: 0.08 }),
    ],
    left: [glazed(0, 1, 1.1, 0.95, { glow: lit, frame: TRIM, bars: [0.5], deep: 0.08 })],
    right: [],
    back: [],
  };
  const color = '#7f9296';
  addWalls(local, { ...box, base: 0.28, top: 2.5, color, openings, ridge: 3, along: 'z' });
  for (const name of ['front', 'left', 'right', 'back'])
    addJoints(local, name, box, openings[name], { base: 0.28, top: 2.5, step: 0.3, color: toned(color, 0.72) });
  for (const dx of [-1.2, 1.2]) for (const dz of [-1.1, 1.1]) block(local, x + dx, 0, z + dz, 0.4, 0.3, 0.4, '#a19e95');
  addLength(
    local,
    [
      [0, 2.96],
      [1.75, 2.38],
      [1.75, 2.5],
      [0, 3.1],
      [-1.75, 2.5],
      [-1.75, 2.38],
    ],
    '#4f5659',
    -1.7,
    1.7,
    { x, z },
  );
  round(
    local,
    x + 0.7,
    2.5,
    z - 0.7,
    [
      [0.09, 0, '#3a3d3e'],
      [0.09, 1.3, '#3a3d3e'],
      [0.17, 1.32, '#3a3d3e'],
      [0.05, 1.46, '#2f3233'],
    ],
    6,
  );
  block(local, x - 0.75, 0, z + 1.75, 1, 0.16, 0.55, WOOD);
  // Set down on the quay.
  for (let i = 1; i < local.positions.length; i += 3) local.positions[i] += y;
  for (const key of ['positions', 'colors', 'shades', 'glows']) for (const value of local[key]) faces[key].push(value);
}

/** A mast with lamps at its head, 17 m tall, on a foot of concrete. */
function mast(faces, x, z) {
  const y = SEA.quay;
  block(faces, x, y - 0.1, z, 1, 1.1, 1, '#a19e95');
  round(
    faces,
    x,
    y + 1,
    z,
    [
      [0.24, 0, '#8d9396'],
      [0.2, 5, '#8d9396'],
      [0.11, 16, '#9aa0a2'],
    ],
    6,
  );
  block(faces, x, y + 16.6, z, 2.6, 0.16, 0.16, STEEL, { open: [] });
  block(faces, x, y + 16.6, z, 0.16, 0.16, 2.6, STEEL, { open: [] });
  for (const [dx, dz] of [
    [-1.2, 0],
    [1.2, 0],
    [0, -1.2],
    [0, 1.2],
  ]) {
    block(faces, x + dx, y + 16.42, z + dz, 0.6, 0.2, 0.6, '#3a3f42', { open: ['bottom'] });
    block(faces, x + dx, y + 16.36, z + dz, 0.48, 0.1, 0.48, '#f3ecd2', { open: [], glow: glowOf(1, 1) });
  }
}

/** A net in a heap, with its floats: brownish green, soft in its outline. */
function net(faces, x, z, r, color, random) {
  const y = SEA.quay;
  const sides = 9;
  const ring = (reach, h) =>
    Array.from({ length: sides }, (_, k) => {
      const a = (k / sides) * Math.PI * 2;
      const far = reach * (0.82 + random() * 0.34);
      return [x + Math.cos(a) * far * 0.85, y + h * (0.8 + random() * 0.4), z + Math.sin(a) * far * 1.15];
    });
  const rings = [ring(r, 0).map(([a, , b]) => [a, y - 0.02, b]), ring(r * 0.86, 0.42), ring(r * 0.4, 0.78)];
  for (let i = 0; i < 2; i++)
    for (let k = 0; k < sides; k++) {
      const j = (k + 1) % sides;
      const [a, b, c, d] = [rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]];
      const out = [a[0] + b[0] - 2 * x, 0.8 + i, a[2] + b[2] - 2 * z];
      faces.face([a, b, c], out, toned(color, 0.86 + random() * 0.26));
      faces.face([a, c, d], out, toned(color, 0.86 + random() * 0.26));
    }
  for (let k = 0; k < sides; k++)
    faces.face([rings[2][k], rings[2][(k + 1) % sides], [x, y + 0.86, z]], [0, 1, 0], toned(color, 1.08));
  for (let k = 0; k < 7; k++) {
    const a = random() * Math.PI * 2;
    round(
      faces,
      x + Math.cos(a) * r * 0.62,
      y + 0.42,
      z + Math.sin(a) * r * 0.85,
      [
        [0.06, 0, '#d9752e'],
        [0.15, 0.1, '#d9752e'],
        [0.05, 0.24, '#e08a45'],
      ],
      5,
    );
  }
}

/** A drum of cable on its side, standing on its two rims. */
function cableDrum(faces, x, z, r, color) {
  const y = SEA.quay;
  for (const side of [-0.55, 0.55]) lying(faces, x + side, y, z, r, 0.06, WOOD, { sides: 12, ends: toned(WOOD, 1.08) });
  lying(faces, x, y + r * 0.28, z, r * 0.72, 0.5, color, { sides: 10 });
}

/** A piece of a hull waiting to be built in: a double bottom with its floors showing at both open ends, the skin in primer. */
function hullBlock(faces, x, z, w, h, d) {
  const y = SEA.quay;
  for (const dx of [-w * 0.32, w * 0.32])
    for (const dz of [-d * 0.3, d * 0.3]) block(faces, x + dx, y, z + dz, 0.5, 0.55, 0.9, '#7a6248');
  const [low, top] = [y + 0.55, y + 0.55 + h];
  const wall = 0.16;
  block(faces, x, low, z, w, wall, d, PRIMER, { open: [] });
  block(faces, x, top - wall, z, w, wall, d, toned(PRIMER, 1.1), { open: [] });
  const ribs = Math.round(w / 1.5);
  for (let k = 0; k <= ribs; k++) {
    const at = x - w / 2 + wall / 2 + ((w - wall) * k) / ribs;
    block(faces, at, low + wall, z, wall, h - wall * 2, d - (k % ribs ? 0.3 : 0), toned(PRIMER, k % ribs ? 0.82 : 1), {
      open: ['bottom', 'top'],
    });
  }
  for (const side of [-1, 1])
    block(faces, x, low + h * 0.46, z + side * (d / 2 - 0.5), w - 0.3, 0.1, 0.3, '#7a8a8e', { open: [] });
  // The lugs it is lifted by, and its number in chalk: two strokes.
  for (const dx of [-w * 0.3, w * 0.3]) block(faces, x + dx, top, z, 0.12, 0.42, 0.5, STEEL);
}

/**
 * Everything of it that stands on the ground of the quays and the yard, as a shape in the world's own frame. Its solid
 * shapes go to `obstacles`, and what is a model of its own to `group`.
 */
export function quayStores(group, obstacles, random) {
  const faces = new Faces();
  const y = SEA.quay;
  const solid = (x0, x1, z0, z1) =>
    obstacles.push({
      x: (x0 + x1) / 2,
      z: (z0 + z1) / 2,
      halfX: (x1 - x0) / 2,
      halfZ: (z1 - z0) / 2,
      rotation: 0,
      radius: 0.05,
    });
  const { stacks } = HARBOUR.containers;
  const last = stacks.at(-1);
  // At the south end of the stacks, along the last one's wall: the hut, the forklift, pallets and drums.
  const end = last.z + last.halfZ;
  hut(faces, 1190.6, end + 1.7);
  const truck = fileOf('forklift');
  if (truck) {
    const drawn = drawModel(truck, {
      at: ABOUT,
      paint: ({ name }) => (/^(far\.)?painted$/.test(name) ? FORKLIFT : null),
      far: 60,
    });
    // Set down as a whole, so that how far off it is gets measured from where it stands.
    drawn.position.set(1194.2, y, end + 1.4);
    group.add(drawn);
    pallets(faces, 1194.2, y + ON_FORKS.up, end + 1.4 + ON_FORKS.ahead, 1);
    crate(faces, 1194.2, y + ON_FORKS.up + 0.15, end + 1.4 + ON_FORKS.ahead, 1, 0.75, 0.75);
  } else forkliftInCode(faces, 1194.2, y, end + 1.6);
  pallets(faces, 1196, y, end + 0.7, 9);
  pallets(faces, 1196.1, y, end + 1.7, 6);
  pallets(faces, 1197.5, y, end + 0.75, 5);
  for (const [dx, dz, color] of [
    [0, 0, '#3f6688'],
    [0.66, 0.05, '#3f6688'],
    [1.3, 0, '#8e3b32'],
    [0.3, 0.62, '#b7852f'],
  ])
    drum(faces, 1199 + dx, y, end + 0.55 + dz, color);
  crate(faces, 1201.9, y, end + 0.85, 1.3, 1.1, 1.4);
  coil(faces, 1197.7, y, end + 2.3, 0.62);
  solid(1189, 1202.7, end - 0.3, end + 3.4);
  // And the forklift's forks with what is on them, which reach further out.
  solid(1193.5, 1194.9, end + 3.3, end + 4.1);
  // Masts with lamps: at the ends of the stacks, by the market and on the yard.
  for (const [x, z] of [
    [1189.6, stacks[1].z - 24.6],
    [1189.6, stacks[3].z - 24.6],
    [1210.6, HARBOUR.fish.market.z - 28.3],
    [1128.75, -245.2],
    [1076.5, -376],
  ]) {
    mast(faces, x, z);
    solid(x - 0.55, x + 0.55, z - 0.55, z + 0.55);
  }
  // Nets by the bollards along the fish quay.
  for (const [k, berth] of HARBOUR.fish.berths.entries()) {
    const z = berth.z + berth.length / 2 + 4;
    const x = HARBOUR.fishFront - 1.7;
    // On one side or the other of the bollard, close against it.
    const middle = z - 2 + (k % 2 ? -1.6 : 1.6);
    net(faces, x, middle, 1.15, ['#4f6a58', '#5a5f48', '#44606c'][k], random);
    solid(x - 1.1, x + 1.2, middle - 1.35, middle + 1.35);
  }
  // Pots and a boat turned over by the shed on the quay's south end.
  const shed = HARBOUR.town.sheds[1];
  const wall = shed.x + shed.halfX;
  for (let k = 0; k < 11; k++)
    addPot(
      faces,
      wall + 0.55,
      y + (k > 6 ? 0.38 : 0),
      shed.z - 5.6 + (k > 6 ? k - 6.6 : k) * 0.62,
      k % 3 ? '#5c6f5a' : '#6a7f8a',
    );
  coil(faces, wall + 0.6, y, shed.z - 0.4, 0.6);
  coil(faces, wall + 0.65, y, shed.z + 1, 0.55, '#7f9aa2');
  for (let k = 0; k < 4; k++) fishBoxes(faces, wall + 0.5, y, shed.z + 2.3 + k * 0.62, 5 - k);
  solid(wall - 0.4, wall + 1.3, shed.z - 6.2, shed.z + 5);
  // A boat turned over by the wall of the market's north end.
  const market = HARBOUR.fish.market;
  addUpturnedBoat(faces, market.x - 6, y, market.z - market.halfZ - 0.7, 4.4, '#35618a');
  solid(market.x - 8.3, market.x - 3.7, market.z - market.halfZ - 1.5, market.z - market.halfZ + 0.4);
  // The yard: pieces of a hull, plates on trestles and drums of cable along the plate shop's south wall.
  const [shop, fitting] = HARBOUR.workshops;
  const south = shop.z + shop.halfZ;
  hullBlock(faces, shop.x - 11, south + 2.6, 7, 2.6, 4.2);
  hullBlock(faces, shop.x - 2.6, south + 2.4, 6, 3.4, 3.8);
  for (let k = 0; k < 6; k++)
    block(
      faces,
      shop.x + 5.4 + ((k * 5) % 3) * 0.12,
      y + 0.42 + k * 0.05,
      south + 2 + ((k * 7) % 4) * 0.1,
      6.4,
      0.045,
      2.6,
      k % 2 ? '#7d6a60' : '#6d7377',
      { open: [] },
    );
  for (const dx of [2.9, 5.4, 7.9]) block(faces, shop.x + dx, y, south + 2.1, 0.3, 0.42, 2.6, '#7a6248');
  cableDrum(faces, shop.x + 10.6, south + 1.6, 1.05, '#3c4245');
  cableDrum(faces, shop.x + 12.2, south + 1.5, 0.9, '#8a5a3e');
  solid(shop.x - 14.7, shop.x + 13, south - 0.4, south + 5);
  // Pipes in a rack along the fitting shop's south wall, and an open skip.
  const foot = fitting.z + fitting.halfZ;
  for (let row = 0; row < 3; row++)
    for (let k = 0; k < 5 - row; k++)
      lying(
        faces,
        fitting.x - 3.5,
        y + 0.2 + row * 0.42,
        foot + 0.6 + row * 0.24 + k * 0.48,
        0.23,
        3.6,
        row % 2 ? '#8b8f90' : PRIMER,
        { sides: 7, ends: '#2e3133' },
      );
  for (const dx of [-6.4, -0.6]) {
    block(faces, fitting.x + dx, y, foot + 1.55, 0.16, 0.2, 2.6, STEEL);
    for (const dz of [0.25, 2.9]) block(faces, fitting.x + dx, y, foot + dz, 0.16, 1.6, 0.14, STEEL);
  }
  const skip = { x: fitting.x + 4, z: foot + 1.6 };
  block(faces, skip.x, y, skip.z, 4, 0.2, 1.9, '#3f5f52', { open: [] });
  for (const side of [-1, 1]) {
    block(faces, skip.x, y + 0.15, skip.z + side * 0.95, 4.1, 1.15, 0.09, '#4a7060', { open: [] });
    block(faces, skip.x + side * 2, y + 0.15, skip.z, 0.08, 1.12, 1.86, '#456a5a', { open: [] });
    for (const dx of [-1.2, 0, 1.2])
      block(faces, skip.x + dx, y + 0.15, skip.z + side * 1.03, 0.12, 1.1, 0.1, '#3f5f52', { open: [] });
  }
  for (let k = 0; k < 6; k++)
    block(
      faces,
      skip.x - 1.4 + k * 0.55,
      y + 0.2,
      skip.z + ((k * 5) % 3) * 0.3 - 0.3,
      0.7,
      0.6 + ((k * 3) % 4) * 0.12,
      0.5,
      ['#7a6248', '#6d7377', PRIMER][k % 3],
    );
  solid(fitting.x - 7.4, fitting.x + 6.4, foot - 0.4, foot + 3.2);
  return faces.geometry();
}
