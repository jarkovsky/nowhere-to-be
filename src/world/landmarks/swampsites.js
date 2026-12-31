// What people have left in the swamp, and the two or three places that are its own: a cabin on stilts
// at the edge of the lagoon with a lantern on its porch and a jetty out to it, airboats, a pickup long
// sunk in the shallows with things growing out of it, a skiff that some flood hung up in a tree, the
// oldest cypress of all in its glade, and the blue spring.
import * as THREE from 'three';
import { clamp, createRandom, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { bothSides, localFrame, prism, smoothColorMaterial } from '../build.js';
import { model } from '../models.js';
import { reflectSky } from '../reflection.js';
import { terrainHeight } from '../terrain.js';
import { LAGOON, SPRING, SWAMP, WATER } from '../swamp.js';
import { toneOf } from './rainforest-craft.js';
import { GREYED, HEAVY, Timber, flaking } from './swamptimber.js';
import { boatOakSlices, giantTreeSlices, youngTree } from './swamptrees.js';
import { imageOf } from './swampwater.js';

const loop = SWAMP.ways.find(way => way.id === 'swamp-loop').path;

// --- The cabin on stilts ------------------------------------------------------------------------

const TEAL = '#4f8a86';
const PAINT = '#d9d2bd';
const DARK = '#2b2a26';
const IRON = '#4d4c48';
const ROPE = '#c2ab7c';

/** The matrix of a thing that stands at (x, z) with its foot at `y`, turned by `rotation`. */
const standing = (x, y, z, rotation) => new THREE.Matrix4().makeRotationY(rotation).setPosition(x, y, z);

/** The cabin: its middle, the way its porch looks (local +Z), and its floor over the water. */
export const CABIN = { x: 1006, z: 2541, rotation: 2.2, floor: 1.35 };

/**
 * A wall of upright boards, no two quite alike, with dark gaps between them: from (x0, z0) to (x1, z1) on the plan and from
 * `low` up to `top(t)`, `t` of the way along, facing `out` ([x, z]). `holes` are left open in it for windows and doors: each
 * { from, to, low, high }, in metres along it and up.
 */
function boarded(timber, [x0, z0], [x1, z1], low, top, out, holes = []) {
  const { random } = timber;
  const long = Math.hypot(x1 - x0, z1 - z0);
  const count = Math.round(long / 0.235);
  const [ux, uz] = [(x1 - x0) / long, (z1 - z0) / long];
  const at = (u, y, away) => [x0 + ux * u + out[0] * away, y, z0 + uz * u + out[1] * away];
  const facing = [out[0], 0, out[1]];
  // What is seen through the gaps.
  for (let k = 0; k < 2; k++) {
    const [a, b] = [(long * k) / 2, (long * (k + 1)) / 2];
    timber.face([at(a, low, 0), at(b, low, 0), at(b, top(b / long), 0), at(a, top(a / long), 0)], facing, '#3a332a');
  }
  const [damp, grey] = [toneOf('#5c5a40'), new THREE.Color()];
  for (let k = 0; k < count; k++) {
    const [a, b] = [(k * long) / count + 0.008, ((k + 1) * long) / count - 0.008];
    grey.copy(toneOf(GREYED[Math.floor(random() * GREYED.length)])).multiplyScalar(0.86 + random() * 0.24);
    const thick = 0.035 + random() * 0.012;
    const foot = low - random() * 0.05;
    const tone = (paint, _x, y) => {
      paint.copy(grey).lerp(damp, (1 - smoothstep(y - low, 0, 0.6)) * 0.6);
      return paint.multiplyScalar(0.7 + 0.3 * smoothstep(top((a + b) / 2 / long) - y, -0.05, 0.5));
    };
    // From its foot up, stopping at any hole it meets.
    let from = foot;
    const pieces = [];
    for (const hole of holes.filter(h => h.from < b && h.to > a).sort((p, q) => p.low - q.low)) {
      if (hole.low > from) pieces.push([from, hole.low, hole.low]);
      from = hole.high;
    }
    pieces.push([from, top(a / long), top(b / long)]);
    for (const [y0, ya, yb] of pieces) {
      const rows = [y0, ...[low + 0.6, top(0.5) - 0.45].filter(y => y > y0 + 0.1 && y < Math.min(ya, yb) - 0.1)];
      rows.forEach((y, i) => {
        const [ta, tb] = i + 1 < rows.length ? [rows[i + 1], rows[i + 1]] : [ya, yb];
        const [p, q, r, m] = [at(a, y, thick), at(b, y, thick), at(b, tb, thick), at(a, ta, thick)];
        timber.face([p, q, r, m], facing, tone);
        timber.face([p, m, at(a, ta, 0), at(a, y, 0)], [-ux, 0, -uz], tone);
        timber.face([q, r, at(b, tb, 0), at(b, y, 0)], [ux, 0, uz], tone);
      });
    }
  }
  return at;
}

/** A window `w` by `h` with its middle at `at(u, y, 0)` in a wall of boards: casing, sill, a cross of glazing bars, and its pane among the `panes`. */
function casement(timber, panes, at, u, y, [w, h], out, { frame = PAINT, shutters = null } = {}) {
  const turn = Math.atan2(out[0], out[1]);
  const spot = (du, dy, away) => {
    const [px, py, pz] = at(u + du, y + dy, away);
    return { x: px, y: py, z: pz, ry: turn };
  };
  panes.box(w, h, 0.012, spot(0, 0, 0.01), '#5d6f70');
  for (const side of [-1, 1]) timber.box(0.09, h + 0.2, 0.05, spot(side * (w / 2 + 0.04), 0, 0.055), frame);
  timber.box(w + 0.2, 0.11, 0.055, spot(0, h / 2 + 0.05, 0.06), frame);
  timber.box(w + 0.26, 0.055, 0.12, spot(0, -h / 2 - 0.03, 0.08), frame);
  timber.box(0.035, h, 0.03, spot(0, 0, 0.03), frame);
  timber.box(w, 0.035, 0.03, spot(0, 0.02, 0.03), frame);
  if (!shutters) return;
  // Folded back flat against the wall on either side, each three boards and two ledges.
  for (const side of [-1, 1]) {
    const middle = side * (w / 2 + 0.09 + w * 0.25);
    for (const k of [-1, 0, 1])
      timber.board(w * 0.155, h + 0.12, 0.03, spot(middle + k * w * 0.165, 0, 0.065), { tones: shutters });
    for (const up of [-0.3, 0.3]) timber.board(w * 0.46, 0.08, 0.025, spot(middle, up * h, 0.092), { tones: shutters });
  }
}

const TEALS = ['#4f8a86', '#467e7b', '#5a9590'];

/** The cabin, its porch, the jetty to it from the causeway, and its lamps, which are lit at night. */
export function* cabinSlices(group, obstacles) {
  const random = createRandom(7501);
  const timber = new Timber(random);
  const panes = new Timber(random);
  const { floor } = CABIN;
  // Everything is built with the water's face at 0 and the porch towards +Z, and then put where it stands.
  const local = localFrame(CABIN.x, CABIN.z, CABIN.rotation);
  const stands = standing(CABIN.x, WATER, CABIN.z, CABIN.rotation);
  const bedAt = (lx, lz) => {
    const p = local(lx, lz);
    return terrainHeight(p.x, p.z) - WATER - 0.4;
  };
  const [width, depth] = [5.4, 4];
  const front = depth / 2;

  // The deck it stands on, out to a porch in front: boards with gaps between them, across joists on beams on round piles.
  for (let k = 0, lx = -3.32; lx < 3.4; k++, lx += 0.222) {
    const end = random() * 0.09;
    timber.board(0.2, 0.05, 2.35, { x: lx, y: floor - 0.03, z: 3.12 + end - 0.02 });
    // Under the house itself only the ends show, at the back and the sides.
    if (Math.abs(lx) > width / 2) timber.board(0.2, 0.05, 4.3, { x: lx, y: floor - 0.03, z: -0.2 });
    else timber.board(0.2, 0.05, 0.42, { x: lx, y: floor - 0.03, z: -2.14 - end * 0.6 });
    yield 'deck';
  }
  timber.box(width, 0.06, depth, { x: 0, y: floor - 0.04, z: 0 }, '#4c4337', { skip: ['+y'] });
  for (const lz of [-2.1, 0.9, 4]) {
    timber.beam([-3.4, floor - 0.2, lz], [3.42, floor - 0.2, lz], 0.15, 0.22, { tones: HEAVY });
    for (const lx of [-3.1, 0, 3.1]) timber.pile(lx, lz, bedAt(lx, lz), floor - 0.3, 0.155);
    yield 'deck';
    // Braces from pile to pile.
    timber.beam([-3.1, 0.2, lz + 0.14], [0, floor - 0.35, lz + 0.14], 0.045, 0.13, { tones: HEAVY });
    timber.beam([3.1, 0.2, lz + 0.14], [0, floor - 0.35, lz + 0.14], 0.045, 0.13, { tones: HEAVY });
  }
  for (const lx of [-3.1, -1.05, 1.05, 3.1])
    timber.beam([lx, floor - 0.1, -2.25], [lx, floor - 0.1, 4.2], 0.08, 0.12, { tones: HEAVY });
  yield 'deck';

  const eave = floor + 2.35;
  const ridge = floor + 3.75;
  const [hw, hd] = [width / 2, depth / 2];
  const flat = () => eave + 0.02;
  const gable = t => eave + (ridge - eave) * (1 - Math.abs(t * 2 - 1)) - 0.03;
  // The door is right of the middle of the front, one window left of it and one in either end.
  const door = { from: hw - 0.12, to: hw + 0.82, low: floor - 0.1, high: floor + 1.95 };
  const light = { from: hw - 1.71, to: hw - 0.99, low: floor + 1.0, high: floor + 1.69 };
  const side = { from: hd - 0.45, to: hd + 0.45, low: floor + 1.0, high: floor + 1.75 };
  const fore = boarded(timber, [-hw, hd], [hw, hd], floor, flat, [0, 1], [door, light]);
  yield 'deck';
  boarded(timber, [hw, -hd], [-hw, -hd], floor, flat, [0, -1]);
  const east = boarded(timber, [hw, hd], [hw, -hd], floor, gable, [1, 0], [side]);
  const west = boarded(timber, [-hw, -hd], [-hw, hd], floor, gable, [-1, 0], [side]);
  yield 'deck';
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      timber.board(
        0.13,
        eave - floor + 0.06,
        0.13,
        { x: sx * (hw + 0.012), y: (floor + eave) / 2, z: sz * (hd + 0.012) },
        {
          light: 0.94,
        },
      );
  casement(timber, panes, fore, hw - 1.35, floor + 1.345, [0.72, 0.69], [0, 1], { shutters: TEALS });
  casement(timber, panes, east, hd, floor + 1.375, [0.9, 0.75], [1, 0]);
  casement(timber, panes, west, hd, floor + 1.375, [0.9, 0.75], [-1, 0]);
  yield 'walls';

  // The roof: corrugated sheets, some gone to rust, on rafters whose ends show under the eaves, and the porch's own running on from it.
  const over = 0.45;
  const drop = ((ridge - eave) * over) / hd;
  const [gx, lift] = [hw + 0.38, 0.13];
  for (const sz of [1, -1]) {
    const [out, eaveZ] = [[0, 1, sz], sz * (hd + over)];
    yield 'walls';
    timber.tin(
      [-gx, eave - drop + lift, eaveZ],
      [gx, eave - drop + lift, eaveZ],
      [-gx, ridge + lift, 0],
      [gx, ridge + lift, 0],
      out,
      { seed: sz * 3 + 5, rust: 0.42 },
    );
    for (const sx of [-1, 1])
      timber.beam(
        [sx * (gx - 0.03), eave - drop + lift - 0.13, eaveZ],
        [sx * (gx - 0.03), ridge + lift - 0.13, 0],
        0.05,
        0.17,
        { light: 0.92 },
      );
    for (let k = 0; k < 7; k++) {
      const lx = -hw + 0.1 + k * ((width - 0.2) / 6);
      timber.beam([lx, eave - drop + 0.0, eaveZ - sz * 0.03], [lx, eave + 0.02, sz * hd * 0.98], 0.06, 0.1, {
        tones: HEAVY,
      });
    }
  }
  // Its ridge, a sheet bent over both slopes.
  const pitch = Math.atan2(ridge - eave, hd);
  for (const sz of [1, -1])
    timber.box(gx * 2 + 0.04, 0.02, 0.26, { x: 0, y: ridge + lift + 0.0, z: sz * 0.105, rx: sz * pitch }, '#8b918a');
  const porch = { from: hd + 0.1, to: 4.45, high: eave - 0.02, low: eave - 0.47 };
  yield 'walls';
  timber.tin(
    [-3.42, porch.low + 0.1, porch.to],
    [3.42, porch.low + 0.1, porch.to],
    [-3.42, porch.high + 0.02, porch.from],
    [3.42, porch.high + 0.02, porch.from],
    [0, 1, 0.2],
    { seed: 11, rust: 0.62 },
  );
  for (let k = 0; k < 8; k++) {
    const lx = -3.3 + k * (6.6 / 7);
    timber.beam([lx, porch.low + 0.0, porch.to - 0.06], [lx, porch.high - 0.08, porch.from], 0.06, 0.1, {
      tones: HEAVY,
    });
    yield 'walls';
  }
  timber.beam([-3.38, porch.low - 0.1, 4.02], [3.38, porch.low - 0.1, 4.02], 0.11, 0.16);
  for (const lx of [-3.1, -1.1, 1.1, 3.1]) {
    timber.board(0.12, porch.low - 0.16 - floor, 0.12, { x: lx, y: (floor + porch.low - 0.16) / 2, z: 4.02 });
    for (const sx of [-1, 1])
      if (Math.abs(lx + sx * 0.4) < 3.3)
        timber.beam([lx, porch.low - 0.6, 4.02], [lx + sx * 0.42, porch.low - 0.17, 4.02], 0.05, 0.08);
  }
  // Its rail, with a way through it on to the jetty.
  for (const [a, b] of [
    [-3.1, -1.1],
    [1.1, 3.1],
  ]) {
    timber.board(b - a + 0.1, 0.05, 0.14, { x: (a + b) / 2, y: floor + 0.92, z: 4.02 });
    timber.board(b - a, 0.07, 0.05, { x: (a + b) / 2, y: floor + 0.16, z: 4.02 });
    for (let lx = a + 0.2; lx < b - 0.1; lx += 0.2)
      timber.board(0.045, 0.74, 0.04, { x: lx, y: floor + 0.54, z: 4.02 });
  }
  for (const sx of [-1, 1]) {
    timber.board(0.14, 0.05, 1.95, { x: sx * 3.1, y: floor + 0.92, z: 3.05 });
    timber.board(0.05, 0.07, 1.9, { x: sx * 3.1, y: floor + 0.5, z: 3.05 });
    timber.board(0.1, 0.95, 0.1, { x: sx * 3.1, y: floor + 0.46, z: 2.12 });
  }
  yield 'roof';

  // The door, in a painted frame, standing open on the dark inside: four boards, ledged and braced.
  const jamb = u => fore(u, 0, 0)[0];
  timber.box(0.94, 2.0, 0.02, { x: jamb(hw + 0.35), y: floor + 0.95, z: hd + 0.012 }, '#1f1d1a');
  for (const u of [door.from - 0.04, door.to + 0.04])
    timber.box(0.1, 2.06, 0.07, { x: jamb(u), y: floor + 1.0, z: hd + 0.055 }, PAINT);
  timber.box(1.2, 0.12, 0.075, { x: jamb(hw + 0.35), y: floor + 2.01, z: hd + 0.06 }, PAINT);
  timber.board(1.0, 0.05, 0.3, { x: jamb(hw + 0.35), y: floor + 0.02, z: hd + 0.12 });
  const leaf = new Timber(random);
  for (let k = 0; k < 4; k++) leaf.board(0.215, 1.9, 0.035, { x: 0.12 + k * 0.223, y: 0.97 }, { tones: TEALS });
  for (const y of [0.3, 1.62]) leaf.board(0.84, 0.13, 0.03, { x: 0.45, y, z: 0.03 }, { tones: TEALS });
  leaf.beam([0.1, 0.36, 0.032], [0.82, 1.56, 0.032], 0.03, 0.12, { tones: TEALS });
  leaf.box(0.05, 0.13, 0.06, { x: 0.8, y: 0.95, z: 0.05 }, IRON);
  timber.take(leaf.geometry(), standing(jamb(door.to - 0.02), floor + 0.01, hd + 0.08, 1.95 - Math.PI));

  // The stovepipe, with a collar where it comes through the tin and a cap on stays.
  const smoke = [-1.6, ridge - 0.63, -0.9];
  timber.line([smoke, [smoke[0], ridge + 0.75, smoke[2]]], 0.085, '#5b5a55', 8);
  timber.line(
    [
      [smoke[0], ridge - 0.62, smoke[2]],
      [smoke[0], ridge - 0.42, smoke[2], 0.1],
    ],
    0.19,
    '#7b5a45',
    8,
  );
  timber.line(
    [
      [smoke[0], ridge + 0.84, smoke[2], 0.21],
      [smoke[0], ridge + 0.97, smoke[2], 0.02],
    ],
    0.2,
    '#4c4a46',
    8,
  );

  // What hangs on the wall by the door: floats in a bunch, a lifebelt, a pair of oars standing under the eave.
  for (const [k, color] of ['#c2553f', PAINT, '#d8a83f', '#4f8a86'].entries()) {
    const [fx, fy, fz] = [1.62 + k * 0.17, floor + 1.42 - (k % 2) * 0.24, hd + 0.17];
    timber.egg([fx, fy, fz], [0.085, 0.155, 0.085], color, { detail: 1 });
    timber.egg([fx, fy - 0.04, fz], [0.089, 0.045, 0.089], k % 2 ? '#b34a36' : PAINT, { detail: 1 });
    yield 'roof';
    timber.line(
      [
        [fx, fy + 0.14, fz],
        [1.86, floor + 1.86, hd + 0.08],
      ],
      0.011,
      ROPE,
      3,
    );
  }
  timber.box(0.3, 0.06, 0.06, { x: 1.87, y: floor + 1.88, z: hd + 0.06 }, '#7a6a55');
  const belt = [2.42, floor + 1.42, hd + 0.09];
  timber.line(
    Array.from({ length: 13 }, (_, k) => {
      const a = (k / 12) * Math.PI * 2;
      return [belt[0] + Math.cos(a) * 0.21, belt[1] + Math.sin(a) * 0.21, belt[2]];
    }),
    0.055,
    '#ead9c0',
    6,
  );
  for (let k = 0; k < 4; k++) {
    const a = k * 1.571 + 0.78;
    timber.box(
      0.1,
      0.13,
      0.13,
      { x: belt[0] + Math.cos(a) * 0.21, y: belt[1] + Math.sin(a) * 0.21, z: belt[2], rz: a },
      '#c2553f',
    );
  }
  for (const [ox, lean] of [
    [-2.5, 0.05],
    [-2.32, -0.03],
  ]) {
    timber.line(
      [
        [ox, floor + 0.04, hd + 0.34],
        [ox + lean, floor + 1.75, hd + 0.13],
      ],
      0.024,
      '#b59a6e',
      5,
    );
    timber.board(
      0.15,
      0.62,
      0.025,
      { x: ox + lean * 1.2, y: floor + 1.98, z: hd + 0.1, rx: -0.11 },
      { tones: ['#b59a6e', '#a58c62'] },
    );
  }
  yield 'door';

  // On the porch: a rocking chair looking out over the water, traps stacked by the rail with a net hung over it, a barrel for the rain, a box for the catch and a rod.
  const rocker = new Timber(random);
  const CANE = ['#8a6b4b', '#7b5e41', '#967555'];
  for (const sx of [-0.27, 0.27]) {
    rocker.line(
      [
        [sx, 0.13, -0.52],
        [sx, 0.035, -0.2],
        [sx, 0.03, 0.12],
        [sx, 0.11, 0.48],
      ],
      0.026,
      CANE[1],
      4,
    );
    rocker.beam([sx, 0.05, 0.22], [sx, 0.68, 0.25], 0.05, 0.05, { tones: CANE });
    rocker.beam([sx, 0.05, -0.22], [sx, 1.22, -0.42], 0.05, 0.05, { tones: CANE });
    rocker.board(0.09, 0.03, 0.62, { x: sx * 1.04, y: 0.69, z: -0.02 }, { tones: CANE });
  }
  for (let k = 0; k < 5; k++)
    rocker.board(0.54, 0.028, 0.095, { x: 0, y: 0.41 + (k === 0 ? 0.012 : 0), z: 0.23 - k * 0.108 }, { tones: CANE });
  for (let k = 0; k < 5; k++)
    rocker.beam([-0.19 + k * 0.095, 0.43, -0.25], [-0.19 + k * 0.095, 1.14, -0.4], 0.055, 0.02, { tones: CANE });
  rocker.beam([-0.3, 1.17, -0.41], [0.3, 1.17, -0.41], 0.035, 0.11, { tones: CANE });
  rocker.box(0.44, 0.07, 0.42, { x: 0, y: 0.46, z: 0.01 }, '#b8604a');
  timber.take(rocker.geometry(), standing(-2.15, floor, 3.05, 0.25));
  timber.trap([1.72, floor, 3.5], [0.62, 0.42, 0.62], 0.12);
  yield 'door';
  timber.trap([1.78, floor + 0.44, 3.48], [0.62, 0.42, 0.62], -0.1, '#8b7a5e');
  timber.egg([1.75, floor + 0.98, 3.42], [0.1, 0.17, 0.1], '#d9a23f', { detail: 1, turn: [0, 0.4, 1.3] });
  timber.coil([1.62, floor + 0.88, 3.62], 0.17, ROPE, 2);
  yield 'door';
  timber.net([1.25, floor + 0.97, 4.1], [2.95, floor + 0.97, 4.1], 0.72, [0, 0, 1]);
  timber.line(
    [
      [2.78, floor, 2.6, 0.27],
      [2.78, floor + 0.3, 2.6, 0.32],
      [2.78, floor + 0.62, 2.6, 0.32],
      [2.78, floor + 0.92, 2.6, 0.27],
    ],
    0.3,
    '#7b6144',
    10,
  );
  for (const y of [0.16, 0.72])
    timber.ring([2.78, floor + y, 2.6], 0.305, 0.018, IRON, { count: 10, sides: 3, flat: true });
  yield 'door';
  timber.ring([2.78, floor + 0.9, 2.6], 0.24, 0.03, '#4a5b60', { count: 10, sides: 3, flat: true });
  timber.box(0.62, 0.34, 0.4, { x: 0.62 + 1.55, y: floor + 0.17, z: 2.45, ry: 0.06 }, '#d9ddd8');
  timber.box(0.64, 0.09, 0.42, { x: 0.62 + 1.55, y: floor + 0.38, z: 2.45, ry: 0.06 }, '#b8503c');
  timber.line(
    [
      [-0.98, floor + 0.05, 3.9],
      [-1.18, floor + 1.4, 4.1, 0.011],
      [-1.5, floor + 2.75, 4.9, 0.004],
    ],
    0.017,
    '#4a3a2a',
    4,
  );
  timber.line(
    [
      [-1.5, floor + 2.75, 4.9],
      [-1.52, floor + 1.2, 5.0],
    ],
    0.0045,
    '#cfcabb',
    3,
  );
  timber.box(0.34, 0.3, 0.3, { x: -2.95, y: floor + 0.15, z: 2.5 }, '#a03f33');
  timber.line(
    [
      [-2.95, floor + 0.3, 2.5],
      [-2.95, floor + 0.4, 2.44],
    ],
    0.04,
    IRON,
    5,
  );
  // A ladder down into the water from the end of the porch.
  for (const lz of [2.55, 3.0]) timber.beam([3.42, -0.5, lz], [3.46, floor + 0.55, lz], 0.05, 0.07);
  for (let k = 0; k < 6; k++) timber.board(0.05, 0.05, 0.44, { x: 3.44, y: -0.25 + k * 0.29, z: 2.775 });
  timber.moved(stands);
  yield 'porch';

  // The jetty: a run of boards on pairs of piles from the causeway's bank to the porch.
  const start = local(0, 4.3);
  const { s } = loop.nearest(start.x + 26, start.z + 6);
  const middle = loop.at(s);
  const flank = Math.sign((start.x - middle.x) * -middle.dz + (start.z - middle.z) * middle.dx);
  const bank = loop.offset(s, flank * 5.6);
  const long = Math.hypot(bank.x - start.x, bank.z - start.z);
  const [ux, uz] = [(bank.x - start.x) / long, (bank.z - start.z) / long];
  const yaw = Math.atan2(ux, uz);
  const deck = floor - 0.1;
  const from = timber.triangles;
  // It runs along +Z from the porch, with its right-hand side to -X.
  for (let d = 0.02, k = 0; d < long; k++) {
    const wide = 0.2 + random() * 0.05;
    timber.board(1.5 + random() * 0.14, 0.05, wide, {
      x: (random() - 0.5) * 0.06,
      y: deck - 0.01 + (k % 3) * 0.004,
      z: d + wide / 2,
      ry: (random() - 0.5) * 0.035,
      rz: (random() - 0.5) * 0.012,
    });
    yield 'porch';
    d += wide + 0.022;
  }
  for (const edge of [-0.55, 0.55]) {
    const joints = Math.ceil(long / 3.6);
    for (let k = 0; k < joints; k++) {
      const [a, b] = [(k * long) / joints, ((k + 1) * long) / joints + 0.12];
      timber.beam([edge, deck - 0.12, a], [edge, deck - 0.12, Math.min(long, b)], 0.09, 0.17, { tones: HEAVY });
    }
  }
  const jetty = localFrame(start.x, start.z, yaw);
  const depthAt = (lx, lz) => {
    const p = jetty(lx, lz);
    return terrainHeight(p.x, p.z) - WATER - 0.4;
  };
  // Every other pile on one side stands up over the boards, for tying up at and for pelicans.
  const posts = [];
  for (let d = 2.4, k = 0; d < long - 1; d += 3.6, k++) {
    timber.beam([-0.95, deck - 0.27, d], [0.95, deck - 0.27, d], 0.11, 0.15, { tones: HEAVY });
    for (const edge of [-0.72, 0.72]) {
      const top = floor + (k % 2 && edge > 0 ? 0.75 : -0.1);
      const [lx, tall] = [-edge * (top > floor ? 1.16 : 1.0), top > floor];
      timber.pile(lx, d, depthAt(lx, d), tall ? top : deck - 0.05, tall ? 0.14 : 0.12, { lean: 0 });
      yield 'porch';
      if (!tall) continue;
      // The place on top of it is in the world, as the jetty is.
      posts.push({ ...jetty(lx, d), y: WATER + top });
      // A line round it, and the end of it let down.
      for (const y of [0.34, 0.4, 0.46])
        timber.ring([lx, floor + y, d], 0.15, 0.02, ROPE, { count: 8, sides: 3, flat: true });
      timber.line(
        [
          [lx - 0.14, floor + 0.36, d],
          [lx - 0.2, floor + 0.05, d + 0.1],
          [lx - 0.06, deck + 0.04, d + 0.3],
        ],
        0.018,
        ROPE,
        3,
      );
    }
    if (k % 2 === 0) timber.beam([-0.7, deck - 0.36, d + 0.09], [0.7, 0.12, d + 0.09], 0.04, 0.11, { tones: HEAVY });
    else timber.beam([0.7, deck - 0.36, d + 0.09], [-0.7, 0.12, d + 0.09], 0.04, 0.11, { tones: HEAVY });
  }
  // Gear left along it: a trap, a coil of rope and a bucket, all to one side.
  timber.trap([-0.44, deck + 0.02, long * 0.36], [0.56, 0.38, 0.56], 0.3);
  timber.coil([-0.42, deck + 0.02, long * 0.36 + 0.78], 0.2);
  timber.line(
    [
      [0.5, deck + 0.02, long * 0.62, 0.115],
      [0.5, deck + 0.3, long * 0.62, 0.15],
    ],
    0.14,
    '#6f8f9a',
    9,
  );
  timber.ring([0.5, deck + 0.3, long * 0.62], 0.15, 0.014, '#b9bcb4', { count: 9, sides: 3, flat: true });
  // A post with a lamp where it leaves the bank, on an arm with a brace under it.
  const post = jetty(-0.95, long - 0.6);
  timber.pile(-0.95, long - 0.6, depthAt(-0.95, long - 0.6), floor + 2.32, 0.085, { lean: 0 });
  timber.moved(standing(start.x, WATER, start.z, yaw), from);
  yield 'jetty';

  const mesh = yield* timber.meshSlices();
  group.add(mesh, imageOf(mesh));
  yield 'cabin';

  // The lamps: a lantern hung under the porch's roof, one on the jetty's post, and the windows.
  const lit = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffb84a', emissiveIntensity: 0 });
  const hung = local(0, 3.75);
  const spots = [
    { ...hung, y: WATER + eave - 0.85 },
    { ...post, y: WATER + floor + 2.5 },
  ];
  panes.moved(stands);
  const caps = new Timber(random);
  for (const [k, { x, y, z }] of spots.entries()) {
    panes.line(
      [
        [x, y - 0.12, z, 0.085],
        [x, y, z, 0.105],
        [x, y + 0.12, z, 0.08],
      ],
      0.1,
      '#f1d9a0',
      8,
    );
    // Its foot, its hood and the wires of its guard.
    caps.line(
      [
        [x, y - 0.2, z],
        [x, y - 0.12, z, 0.12],
      ],
      0.13,
      DARK,
      8,
    );
    caps.line(
      [
        [x, y + 0.12, z, 0.15],
        [x, y + 0.2, z, 0.1],
        [x, y + 0.27, z, 0.035],
      ],
      0.1,
      DARK,
      8,
    );
    for (let j = 0; j < 4; j++) {
      const a = j * 1.571 + 0.4;
      const [c, d] = [Math.cos(a) * 0.125, Math.sin(a) * 0.125];
      caps.line(
        [
          [x + c, y - 0.14, z + d],
          [x + c, y + 0.14, z + d],
        ],
        0.009,
        DARK,
        3,
      );
    }
    // The one on the porch hangs by its handle.
    if (k === 0)
      caps.line(
        [
          [x, y + 0.27, z],
          [x, y + 0.52, z],
        ],
        0.012,
        IRON,
        3,
      );
  }
  const lights = new THREE.Mesh(panes.geometry(), lit);
  const frames = caps.mesh();
  frames.castShadow = false;
  group.add(frames, lights);
  const glows = addGlows(group, spots);

  const house = { ...local(0, 1), halfX: 3.4, halfZ: 3.4, rotation: CABIN.rotation, radius: 0, tall: ridge };
  obstacles.push(house, { ax: start.x, az: start.z, bx: bank.x - ux * 0.5, bz: bank.z - uz * 0.5, radius: 0.85 });
  yield 'cabin';
  // An airboat tied up along the jetty, on the side without the tall posts, lifting a little on the water.
  const moored = new THREE.Mesh(yield* airboatSlices(false), smoothColorMaterial);
  const [bx, bz] = [start.x + ux * 9 + uz * 2.15, start.z + uz * 9 - ux * 2.15];
  moored.position.set(bx, WATER, bz);
  moored.rotation.y = yaw + Math.PI / 2;
  moored.castShadow = true;
  const still = new THREE.Mesh(propeller(), smoothColorMaterial);
  still.position.set(...PROPELLER_AT);
  still.rotation.x = 0.4;
  moored.add(still);
  group.add(moored, imageOf(moored));
  let time = 0;

  return {
    posts,
    occluders: [mesh],
    update(dt, night) {
      time += dt;
      moored.position.y = WATER + 0.02 * Math.sin(time * 1.2);
      moored.rotation.x = 0.012 * Math.sin(time * 0.9);
      const on = smoothstep(night, 0.25, 0.6);
      lit.emissiveIntensity = on * 1.5;
      glows.update(on);
    },
  };
}

/** What the lamps' glows are drawn with, made once however often the swamp is built: the renderer holds on to every material with a shader of its own. */
const glowMaterial = new THREE.ShaderMaterial({
  name: 'lamp glow',
  uniforms: { lit: { value: 0 }, waterLevel: { value: WATER } },
  vertexShader: /* glsl */ `
    attribute vec3 corner;
    uniform float waterLevel;
    varying vec3 vCorner;
    void main() {
      vCorner = corner;
      vec3 at = position;
      if ( corner.z > 0.5 ) {
        // On the water, where the lamp's image lies for this eye, drawn out towards it.
        float eyeOver = max( cameraPosition.y - waterLevel, 0.1 );
        float lampOver = at.y - waterLevel;
        vec3 image = vec3( at.x, waterLevel - lampOver, at.z );
        at = cameraPosition + ( image - cameraPosition ) * ( eyeOver / ( eyeOver + lampOver ) );
        at.y = waterLevel + 0.05;
        vec2 away = normalize( at.xz - cameraPosition.xz );
        at.xz += away * corner.y * 3.2 + vec2( - away.y, away.x ) * corner.x * 0.42;
        gl_Position = projectionMatrix * viewMatrix * vec4( at, 1.0 );
      } else {
        vec4 seen = viewMatrix * vec4( at, 1.0 );
        seen.xy += corner.xy * 1.9;
        seen.z += 0.3;
        gl_Position = projectionMatrix * seen;
      }
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float lit;
    varying vec3 vCorner;
    void main() {
      float out_ = length( vCorner.xy );
      float bright = exp( - out_ * out_ * 4.0 ) * ( 1.0 - smoothstep( 0.6, 1.0, out_ ) ) * ( vCorner.z > 0.5 ? 0.5 : 0.6 );
      gl_FragColor = vec4( vec3( 1.0, 0.6, 0.24 ) * bright * lit, 1.0 );
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});

/**
 * The glow round each lamp and the long broken streak of it on the water below: soft patches of
 * light, drawn only when they are lit.
 */
function addGlows(group, spots) {
  const positions = [];
  const kinds = [];
  for (const { x, y, z } of spots) {
    for (const under of [0, 1])
      for (const [u, v] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        positions.push(x, y, z);
        kinds.push(u, v, under);
      }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('corner', new THREE.Float32BufferAttribute(kinds, 3));
  const mesh = new THREE.Mesh(geometry, glowMaterial);
  mesh.frustumCulled = false;
  mesh.visible = false;
  group.add(mesh);
  return {
    update(on) {
      mesh.visible = on > 0.01;
      glowMaterial.uniforms.lit.value = on;
    },
  };
}

// --- Airboats -----------------------------------------------------------------------------------

/** The sections of an airboat's hull, from its stern to its bow: [along, half its width at the bottom, the bottom's height, half its width at the rail, the rail's height]. */
const HULL = [
  [-2.55, 0.9, -0.13, 1.0, 0.4],
  [0.2, 0.92, -0.13, 1.03, 0.4],
  [1.45, 0.91, -0.1, 1.03, 0.41],
  [2.2, 0.86, 0.1, 0.99, 0.46],
  [2.78, 0.76, 0.42, 0.9, 0.56],
];

/** An airboat, facing +X with the water at its origin: a flat punt of a hull with a raked bow, a high seat on a frame of pipe, and an engine with a big caged propeller behind it. Made a slice at a time (see core/slices.js). */
export function* airboatSlices(driver) {
  const random = createRandom(7511);
  const t = new Timber(random);
  const ALLOY = '#a5afad';
  const PIPE = '#8f9998';
  const SEAT = '#a85f45';
  // The hull, in worn paint with a stripe along it and bare metal below, open inside down to its deck.
  const coat = flaking('#4f8783', '#97a3a0', { gone: 0.3, fine: 1.9 });
  for (let k = 0; k + 1 < HULL.length; k++) {
    const [[xa, ba, la, wa, ha], [xb, bb, lb, wb, hb]] = [HULL[k], HULL[k + 1]];
    const mid = (w, b, h, l, u) => [lerp(b, w, u), lerp(l, h, u)];
    t.face(
      [
        [xa, la, -ba],
        [xb, lb, -bb],
        [xb, lb, bb],
        [xa, la, ba],
      ],
      [0.3, -1, 0],
      '#7d8784',
    );
    for (const sz of [-1, 1]) {
      const rows = [0, 0.3, 0.66, 0.84, 1].map(u => [mid(wa, ba, ha, la, u), mid(wb, bb, hb, lb, u)]);
      for (let r = 0; r + 1 < rows.length; r++) {
        const [[pa, pb], [qa, qb]] = [rows[r], rows[r + 1]];
        t.face(
          [
            [xa, pa[1], sz * pa[0]],
            [xb, pb[1], sz * pb[0]],
            [xb, qb[1], sz * qb[0]],
            [xa, qa[1], sz * qa[0]],
          ],
          [0, -0.1, sz],
          r === 0 ? '#8b9693' : r === 2 ? '#e2dac3' : coat,
        );
      }
      t.face(
        [
          [xa, ha, sz * (wa - 0.05)],
          [xb, hb, sz * (wb - 0.05)],
          [xb, Math.max(0.12, lb + 0.05), sz * (wb - 0.07)],
          [xa, 0.12, sz * (wa - 0.07)],
        ],
        [0, 0, -sz],
        '#7c8b88',
      );
    }
    if (k < 3)
      t.face(
        [
          [xa, 0.12, -wa + 0.06],
          [xb, 0.12 + (k > 1 ? 0.06 : 0), -wb + 0.06],
          [xb, 0.12 + (k > 1 ? 0.06 : 0), wb - 0.06],
          [xa, 0.12, wa - 0.06],
        ],
        [0, 1, 0],
        '#97a19c',
      );
  }
  const [bow, stern] = [HULL.at(-1), HULL[0]];
  t.face(
    [
      [2.2, 0.18, -0.93],
      [2.2, 0.18, 0.93],
      [bow[0], bow[4] - 0.03, bow[3] - 0.05],
      [bow[0], bow[4] - 0.03, -bow[3] + 0.05],
    ],
    [-0.4, 1, 0],
    '#8f9a96',
  );
  t.face(
    [
      [bow[0], bow[2], -bow[1]],
      [bow[0], bow[2], bow[1]],
      [bow[0], bow[4], bow[3]],
      [bow[0], bow[4], -bow[3]],
    ],
    [1, 0, 0],
    coat,
  );
  t.face(
    [
      [stern[0], stern[2], -stern[1]],
      [stern[0], stern[2], stern[1]],
      [stern[0], stern[4], stern[3]],
      [stern[0], stern[4], -stern[3]],
    ],
    [-1, 0, 0],
    coat,
  );
  yield 'airboat';
  // A rail of pipe all round it, and rubber on its nose.
  for (const sz of [-1, 1])
    t.line(
      HULL.map(([x, , , w, h]) => [x, h + 0.015, sz * w]),
      0.034,
      '#dcd6c4',
      5,
    );
  t.line(
    [
      [bow[0] + 0.01, bow[4] + 0.01, -bow[3]],
      [bow[0] + 0.01, bow[4] + 0.01, bow[3]],
    ],
    0.045,
    '#3a3a37',
    5,
  );
  t.line(
    [
      [stern[0], stern[4] + 0.015, -1],
      [stern[0], stern[4] + 0.015, 1],
    ],
    0.034,
    '#dcd6c4',
    5,
  );
  // Strips on its deck to keep a foot from slipping.
  for (let k = 0; k < 7; k++) t.box(0.05, 0.016, 1.5, { x: 0.25 + k * 0.22, y: 0.13, z: 0 }, '#6d7774');
  // The stand: four legs of pipe leaning in, braced, with the driver's bench up on it, and a lower one before it.
  for (const sz of [-1, 1]) {
    t.line(
      [
        [-0.85, 0.12, sz * 0.6],
        [-0.66, 1.26, sz * 0.5],
      ],
      0.028,
      PIPE,
      5,
    );
    t.line(
      [
        [0.2, 0.12, sz * 0.6],
        [0.02, 1.26, sz * 0.5],
      ],
      0.028,
      PIPE,
      5,
    );
    t.line(
      [
        [-0.8, 0.42, sz * 0.575],
        [0.14, 0.86, sz * 0.545],
      ],
      0.02,
      PIPE,
      4,
    );
    t.line(
      [
        [-0.66, 1.26, sz * 0.5],
        [0.02, 1.26, sz * 0.5],
      ],
      0.028,
      PIPE,
      5,
    );
    t.line(
      [
        [0.72, 0.12, sz * 0.52],
        [0.72, 0.62, sz * 0.5],
        [0.52, 1.02, sz * 0.5],
      ],
      0.024,
      PIPE,
      5,
    );
    t.line(
      [
        [1.08, 0.12, sz * 0.52],
        [1.08, 0.62, sz * 0.5],
      ],
      0.024,
      PIPE,
      5,
    );
    // Arms to the high seat.
    t.line(
      [
        [-0.6, 1.3, sz * 0.57],
        [-0.56, 1.62, sz * 0.58],
        [-0.14, 1.62, sz * 0.58],
        [-0.1, 1.32, sz * 0.57],
      ],
      0.02,
      PIPE,
      4,
    );
  }
  for (const [x, y] of [
    [-0.66, 1.26],
    [0.02, 1.26],
    [-0.8, 0.42],
    [0.14, 0.42],
  ])
    t.line(
      [
        [x, y, -0.55],
        [x, y, 0.55],
      ],
      0.024,
      PIPE,
      4,
    );
  t.block({ x: -0.34, y: 1.36, z: 0 }, 0.52, 0.13, 1.06, out => out.copy(toneOf(SEAT)), random, { worn: 0.05 });
  t.block({ x: -0.65, y: 1.7, z: 0, rz: 0.14 }, 0.12, 0.56, 1.04, out => out.copy(toneOf(SEAT)), random, {
    worn: 0.05,
  });
  t.block({ x: 0.88, y: 0.68, z: 0 }, 0.46, 0.12, 1.12, out => out.copy(toneOf(SEAT)), random, { worn: 0.05 });
  t.block({ x: 0.61, y: 0.95, z: 0, rz: 0.14 }, 0.1, 0.42, 1.1, out => out.copy(toneOf(SEAT)), random, { worn: 0.05 });
  yield 'airboat';
  // The engine on its own stand: a block with finned cylinders lying out to either side, pipes from them, and the air filter on top.
  for (const sz of [-1, 1]) {
    t.line(
      [
        [-1.62, 0.12, sz * 0.5],
        [-1.45, 1.05, sz * 0.26],
      ],
      0.03,
      PIPE,
      5,
    );
    t.line(
      [
        [-0.98, 0.12, sz * 0.5],
        [-1.1, 1.05, sz * 0.26],
      ],
      0.03,
      PIPE,
      5,
    );
    t.line(
      [
        [-1.62, 0.12, sz * 0.5],
        [-1.1, 1.05, sz * 0.26],
      ],
      0.02,
      PIPE,
      4,
    );
    for (const x of [-1.42, -1.18, -0.94])
      for (let k = 0; k < 4; k++)
        t.box(
          0.19 - (k === 3 ? 0.05 : 0),
          0.2,
          0.035,
          { x, y: 1.24, z: sz * (0.25 + k * 0.062) },
          k % 2 ? '#8a8d8a' : '#6b6e6d',
        );
    t.line(
      [
        [-1.42, 1.12, sz * 0.42],
        [-1.4, 0.98, sz * 0.52],
        [-1.0, 0.94, sz * 0.54],
        [-0.72, 0.9, sz * 0.52],
      ],
      0.042,
      '#6e5647',
      6,
    );
    t.line(
      [
        [-0.94, 1.12, sz * 0.42],
        [-0.93, 0.96, sz * 0.52],
      ],
      0.036,
      '#6e5647',
      5,
    );
  }
  t.block({ x: -1.2, y: 1.22, z: 0 }, 0.82, 0.42, 0.42, out => out.copy(toneOf('#4b4e4e')), random, { worn: 0.05 });
  t.line(
    [
      [-1.62, 1.42, 0],
      [-1.72, 1.42, 0, 0.14],
      [-1.84, 1.42, 0, 0.07],
    ],
    0.13,
    '#7c807e',
    8,
  );
  t.line(
    [
      [-1.12, 1.42, 0, 0.1],
      [-1.12, 1.5, 0, 0.19],
      [-1.12, 1.6, 0, 0.19],
      [-1.12, 1.63, 0, 0.12],
    ],
    0.1,
    '#b9b2a0',
    9,
  );
  t.block({ x: -0.34, y: 0.34, z: 0 }, 0.72, 0.36, 0.62, out => out.copy(toneOf('#a8402f')), random, { worn: 0.06 });
  t.line(
    [
      [-0.34, 0.5, 0.12],
      [-0.34, 0.58, 0.12],
    ],
    0.05,
    IRON,
    6,
  );
  // The cage: hoops one behind another, bars along it, and a web of wire over the back.
  for (const [x, r, thick] of [
    [-1.6, 1.05, 0.028],
    [-1.95, 1.09, 0.02],
    [-2.28, 1.05, 0.028],
  ])
    t.ring([x, 1.42, 0], r, thick, '#c5ccc7', { count: 20, sides: 4 });
  const wire = toneOf('#aab3ae');
  const strand = (p, q, wide = 0.008) => {
    const side = [0, -(q[2] - p[2]), q[1] - p[1]];
    const size = Math.hypot(...side) || 1;
    const [oy, oz] = [(side[1] / size) * wide, (side[2] / size) * wide];
    t.leaf(
      [
        [p[0], p[1] - oy, p[2] - oz],
        [p[0], p[1] + oy, p[2] + oz],
        [q[0], q[1] + oy, q[2] + oz],
      ],
      [-1, 0.3, 0],
      wire,
    );
    t.leaf(
      [
        [p[0], p[1] - oy, p[2] - oz],
        [q[0], q[1] + oy, q[2] + oz],
        [q[0], q[1] - oy, q[2] - oz],
      ],
      [-1, 0.3, 0],
      wire,
    );
  };
  for (let k = 0; k < 16; k++) {
    const [a, b] = [(k / 16) * Math.PI * 2, ((k + 1) / 16) * Math.PI * 2];
    const at = (x, r, turn) => [x, 1.42 + Math.sin(turn) * r, Math.cos(turn) * r];
    t.line([at(-1.6, 1.05, a), at(-1.95, 1.09, a), at(-2.28, 1.05, a)], 0.012, '#c5ccc7', 3);
    strand(at(-2.29, 0.1, a), at(-2.29, 1.05, a));
    for (const r of [0.3, 0.55, 0.8]) strand(at(-2.29, r, a), at(-2.29, r, b));
  }
  t.line(
    [
      [-2.28, 0.4, -0.75],
      [-2.4, 0.4, -0.95],
    ],
    0.02,
    PIPE,
    4,
  );
  for (const sz of [-1, 1])
    t.line(
      [
        [-2.28, 0.42, sz * 0.36],
        [-2.3, 0.12, sz * 0.5],
      ],
      0.03,
      PIPE,
      5,
    );
  // Two tall rudders on a pipe between them.
  const fin = flaking('#e4dcc6', '#8f9a96', { gone: 0.22, fine: 2.2, seed: 4 });
  for (const sz of [-0.42, 0.42]) {
    const outline = [
      [-2.42, 0.42],
      [-2.42, 2.28],
      [-2.62, 2.42],
      [-2.92, 2.3],
      [-2.92, 0.55],
      [-2.8, 0.42],
    ];
    for (const way of [-1, 1])
      t.face(
        outline.map(([x, y]) => [x, y, sz + way * 0.02]),
        [0, 0, way],
        fin,
      );
    outline.forEach(([x, y], k) => {
      const [nx, ny] = outline[(k + 1) % outline.length];
      t.face(
        [
          [x, y, sz - 0.02],
          [nx, ny, sz - 0.02],
          [nx, ny, sz + 0.02],
          [x, y, sz + 0.02],
        ],
        [(x + nx) / 2 + 2.67, (y + ny) / 2 - 1.4, 0],
        '#cfc7b0',
      );
    });
    t.box(0.3, 0.16, 0.05, { x: -2.76, y: 2.08, z: sz }, '#d9762f');
  }
  for (const y of [0.75, 2.1])
    t.line(
      [
        [-2.5, y, -0.5],
        [-2.5, y, 0.5],
      ],
      0.022,
      PIPE,
      4,
    );
  // A whip with a scrap of orange cloth, to be seen over the sawgrass.
  t.line(
    [
      [-0.9, 0.4, 0.96],
      [-0.92, 2.4, 0.97, 0.011],
      [-1.02, 4.25, 0.97, 0.005],
    ],
    0.015,
    DARK,
    3,
  );
  const cloth = toneOf('#d9762f');
  t.leaf(
    [
      [-1.01, 4.2, 0.97],
      [-1.0, 3.94, 0.97],
      [-1.46, 4.0, 1.02],
    ],
    [0, 0.4, 1],
    cloth,
  );
  t.leaf(
    [
      [-1.01, 4.2, 0.97],
      [-1.46, 4.0, 1.02],
      [-1.42, 4.13, 0.93],
    ],
    [0, 0.4, 1],
    cloth,
  );
  // The rudder lever by the driver's left hand; an ice box, a line and a pole up forward.
  t.line(
    [
      [0.08, 1.0, 0.4],
      [0.06, 1.5, 0.41],
      [0.12, 2.0, 0.4],
    ],
    0.018,
    DARK,
    5,
  );
  t.egg([0.12, 2.02, 0.4], [0.035, 0.05, 0.035], '#c2553f', { detail: 0 });
  t.box(0.38, 0.3, 0.56, { x: 1.55, y: 0.3, z: -0.42 }, '#dfe1da');
  t.box(0.4, 0.07, 0.58, { x: 1.55, y: 0.48, z: -0.42 }, '#4a7f8c');
  t.coil([1.62, 0.15, 0.42], 0.19);
  t.line(
    [
      [-0.6, 0.47, -0.92],
      [2.3, 0.6, -0.86],
    ],
    0.02,
    '#b59a6e',
    4,
  );
  if (driver) {
    // Someone in a straw hat, one hand on the lever and one on the knee.
    const [SHIRT, TROUSERS, SKIN, STRAW] = ['#c9b98f', '#56606c', '#b98a66', '#d9c284'];
    t.egg([-0.4, 1.62, 0], [0.17, 0.2, 0.2], TROUSERS, { detail: 1 });
    t.line(
      [
        [-0.42, 1.55, 0, 0.17],
        [-0.44, 1.82, 0, 0.185],
        [-0.42, 2.02, 0, 0.15],
        [-0.41, 2.1, 0, 0.07],
      ],
      0.18,
      SHIRT,
      8,
    );
    for (const sz of [-1, 1]) {
      t.line(
        [
          [-0.36, 1.52, sz * 0.11, 0.095],
          [0.08, 1.53, sz * 0.14, 0.078],
          [0.12, 1.1, sz * 0.15, 0.052],
          [0.13, 0.92, sz * 0.15, 0.05],
        ],
        0.08,
        TROUSERS,
        6,
      );
      t.egg([0.2, 0.9, sz * 0.15], [0.14, 0.055, 0.06], '#4a3a2c', { detail: 1 });
    }
    t.box(0.34, 0.05, 0.7, { x: 0.2, y: 0.83, z: 0 }, ALLOY);
    t.line(
      [
        [-0.42, 1.96, 0.17, 0.07],
        [-0.3, 1.72, 0.3, 0.055],
        [0.02, 1.86, 0.38, 0.042],
      ],
      0.05,
      SHIRT,
      6,
    );
    t.egg([0.09, 1.9, 0.39], [0.055, 0.05, 0.045], SKIN, { detail: 1 });
    t.line(
      [
        [-0.42, 1.96, -0.17, 0.07],
        [-0.36, 1.7, -0.27, 0.055],
        [-0.04, 1.63, -0.2, 0.042],
      ],
      0.05,
      SHIRT,
      6,
    );
    t.egg([0.02, 1.62, -0.19], [0.055, 0.04, 0.045], SKIN, { detail: 1 });
    t.egg([-0.38, 2.23, 0], [0.105, 0.135, 0.1], SKIN, { detail: 1 });
    t.egg([-0.28, 2.21, 0], [0.03, 0.03, 0.022], SKIN, { detail: 0 });
    t.line(
      [
        [-0.38, 2.3, 0, 0.3],
        [-0.385, 2.315, 0, 0.31],
        [-0.39, 2.35, 0, 0.135],
        [-0.4, 2.45, 0, 0.115],
        [-0.4, 2.47, 0, 0.05],
      ],
      0.1,
      STRAW,
      10,
    );
    t.line(
      [
        [-0.388, 2.345, 0, 0.143],
        [-0.392, 2.38, 0, 0.137],
      ],
      0.14,
      '#7a4a38',
      10,
    );
  }
  yield 'airboat';
  return yield* t.geometrySlices();
}

/** Its propeller, turning about X at its own middle: two blades of varnished wood, twisted and drawn out to pale tips. */
export function propeller() {
  const t = new Timber(createRandom(7513));
  for (const way of [-1, 1]) {
    const rows = [
      [0.06, 0.05, 1.0],
      [0.26, 0.1, 0.85],
      [0.58, 0.105, 0.5],
      [0.82, 0.08, 0.36],
      [0.95, 0.045, 0.3],
    ].map(([y, half, twist]) => {
      const [c, s] = [Math.cos(twist) * half, Math.sin(twist) * half];
      return [
        [s, way * y, way * c],
        [-s, way * y, -way * c],
      ];
    });
    for (let k = 0; k + 1 < rows.length; k++) {
      const four = [rows[k][0], rows[k][1], rows[k + 1][1], rows[k + 1][0]];
      const tone = k === 3 ? '#e3d2a6' : k % 2 ? '#7f5838' : '#8a6240';
      for (const face of [1, -1])
        t.face(
          four.map(([x, y, z]) => [x + face * 0.012, y, z]),
          [face, 0, 0],
          tone,
        );
    }
  }
  t.line(
    [
      [-0.09, 0, 0],
      [0.07, 0, 0],
      [0.13, 0, 0, 0.03],
    ],
    0.085,
    IRON,
    8,
  );
  return t.geometry();
}
const PROPELLER_AT = [-1.87, 1.42, 0];

/** Where the other airboat goes round the island in the lagoon, and how long it lies still between, in seconds. */
export const AIRBOAT = { x: LAGOON.x, z: LAGOON.z, rx: 61, rz: 84, first: 25, rest: 150, speed: 7.5 };

/**
 * The airboat that is out on the lagoon: someone in a straw hat sits in it under the island's trees, and
 * every few minutes takes it once round the island, leaning into the turns with its bow up, and comes to
 * rest where it set off from.
 */
export function* addAirboat(group) {
  const { x, z, rx, rz, first, rest, speed: most } = AIRBOAT;
  const boat = new THREE.Mesh(yield* airboatSlices(true), smoothColorMaterial);
  boat.castShadow = true;
  const blades = new THREE.Mesh(propeller(), smoothColorMaterial);
  blades.position.set(...PROPELLER_AT);
  boat.add(blades);
  const image = imageOf(boat);
  const foam = [];
  for (const side of [-1, 1]) {
    const arm = [
      [-1.5, 0, side * 0.9],
      [-15, 0, side * 3.4],
      [-13.5, 0, side * 4.3],
    ];
    const inner = [
      [-2.4, 0, side * 0.1],
      [-10, 0, side * 0.12],
      [-2.4, 0, side * 0.95],
    ];
    foam.push(...(side > 0 ? [...arm, ...inner] : [...arm.toReversed(), ...inner.toReversed()]));
  }
  const wake = new THREE.Mesh(
    bothSides(prism(foam)),
    new THREE.MeshLambertMaterial({ color: '#e4f0ec', transparent: true, opacity: 0, depthWrite: false }),
  );
  group.add(boat, image, wake);
  boat.rotation.order = image.rotation.order = 'YXZ';
  // It sets off from the west of its round and comes back to it: `a` radians of the round done.
  let [a, speed, wait, time] = [0, 0, first, 0];
  const settle = () => {
    const at = Math.PI + a;
    const [dx, dz] = [-Math.sin(at) * rx, Math.cos(at) * rz];
    const fast = speed / most;
    boat.position.set(x + Math.cos(at) * rx, WATER + 0.02 * Math.sin(time * 1.3) + 0.06 * fast, z + Math.sin(at) * rz);
    boat.rotation.set(0.07 * fast, Math.atan2(-dz, dx), 0.07 * fast + 0.012 * Math.sin(time * 5) * fast);
    image.position.copy(boat.position);
    image.rotation.copy(boat.rotation);
    wake.position.set(boat.position.x, WATER + 0.06, boat.position.z);
    wake.rotation.y = boat.rotation.y;
    wake.visible = fast > 0.05;
    wake.scale.x = 0.3 + 0.7 * fast;
    wake.material.opacity = 0.42 * fast;
    return Math.hypot(dx, dz);
  };
  settle();
  return {
    update(dt) {
      time += dt;
      wait -= dt;
      const round = Math.hypot(rx, rz) * 4.44;
      const left = ((Math.PI * 2 - a) / (Math.PI * 2)) * round;
      // It slows down in good time, and drifts the last of the way in.
      const wanted = wait > 0 ? 0 : Math.min(most, 0.35 + left * 0.16);
      speed += Math.max(-dt * 1.6, Math.min(dt * 1.1, wanted - speed));
      a += (speed * dt) / settle();
      if (a >= Math.PI * 2) [a, speed, wait] = [0, 0, rest];
      blades.rotation.x += dt * (wait > 0 ? 0 : 6 + speed * 3.4);
    },
    getState: () => ({ x: boat.position.x, z: boat.position.z, speed, wait }),
  };
}

// --- A bench on the mound -----------------------------------------------------------------------

/** On top of the shell mound, under its oak: a plank bench looking out over all of the swamp. */
export function buildBench(group, obstacles) {
  const [x, z] = BENCH;
  const t = new Timber(createRandom(7521));
  // Three planks to sit on and two to lean against, bolted to legs cut from old piles.
  for (let k = 0; k < 3; k++)
    t.board(1.92 + (k % 2) * 0.05, 0.055, 0.135, { x: (k - 1) * 0.015, y: 0.5, z: 0.15 - k * 0.15, rx: -0.02 });
  for (let k = 0; k < 2; k++)
    t.board(1.94, 0.135, 0.045, { x: 0.01 * k, y: 0.76 + k * 0.17, z: -0.265 - k * 0.028, rx: -0.16 });
  for (const side of [-0.72, 0.72]) {
    t.board(0.15, 0.72, 0.17, { x: side, y: 0.1, z: 0.09 }, { tones: HEAVY });
    t.beam([side, -0.24, -0.16], [side, 1.0, -0.33], 0.12, 0.075, { tones: HEAVY });
    t.board(0.1, 0.09, 0.5, { x: side, y: 0.43, z: -0.02 }, { tones: HEAVY });
    for (const z of [0.15, 0, -0.15]) t.box(0.03, 0.012, 0.03, { x: side, y: 0.532, z }, IRON);
  }
  group.add(t.mesh(standing(x, terrainHeight(x, z), z, Math.PI / 2)));
  obstacles.push({ x, z, radius: 0.9 });
}
const BENCH = [478, 2609];

// --- The sunken pickup --------------------------------------------------------------------------

export const PICKUP = { x: 955, z: 2794, rotation: 0.95 };

/** A part of the farm's pickup as it is after forty years in a swamp: its paint chalky where there is any left, rust from its edges and its foot up, and its glass dark with mud. */
function* rusted(node) {
  const geometry = node.geometry.clone();
  const { position, color, normal } = geometry.attributes;
  const { base, shade } = node;
  const [coat, chalk, red, brown, slime] = ['#6f9c96', '#9db5aa', '#a2603c', '#6d412c', '#59603a'].map(toneOf);
  const [out, was, leaf] = [new THREE.Color(), new THREE.Color(), toneOf('#69713f')];
  const [green, trim] = [toneOf('#6b8a5a'), toneOf('#4a5a40')];
  for (let i = 0; i < position.count; i++) {
    if (i % 1500 === 1499) yield 'rust';
    was.setRGB(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]);
    const [px, py, pz] = [position.getX(i), position.getY(i), position.getZ(i)];
    const broad = valueNoise(px * 1.9 + pz * 1.3 + 4, py * 2.3 + pz * 0.9, 8391);
    const fine = valueNoise(px * 6.1 + py * 3, pz * 5.3 + py * 4, 8393);
    const near = c => Math.abs(c.r - was.r) + Math.abs(c.g - was.g) + Math.abs(c.b - was.b) < 0.02;
    if (near(green) || near(trim)) {
      out.copy(coat).lerp(chalk, smoothstep(normal.getY(i), 0.2, 0.9) * 0.6);
      // Most of it has gone low down, where the water stands at times, and along the tops where leaves have lain.
      const eaten = broad * 0.62 + fine * 0.35 + (1 - smoothstep(py, 0.45, 1.05)) * 0.3;
      out.lerp(red, smoothstep(eaten, 0.44, 0.62) * 0.92).lerp(brown, smoothstep(eaten, 0.64, 0.9) * 0.85);
    } else {
      // Whatever was bright is dull and brown, and whatever was dark has earth on it.
      const bright = (was.r + was.g + was.b) / 3;
      out
        .copy(was)
        .multiplyScalar(0.62)
        .lerp(bright > 0.3 ? red : brown, bright > 0.3 ? 0.45 + broad * 0.35 : 0.22);
    }
    out
      .lerp(slime, (1 - smoothstep(py, 0.25, 0.75)) * 0.55)
      .lerp(leaf, smoothstep(normal.getY(i), 0.75, 1) * smoothstep(fine, 0.5, 0.8) * 0.55);
    out.multiplyScalar(shade[i]).toArray(color.array, i * 3);
  }
  return geometry;
}

/** A pickup from long ago, its nose down in the water, rusted through its paint, with ferns, moss and a young tree growing out of it. */
export function* pickupSlices(group, obstacles) {
  const { x, z, rotation } = PICKUP;
  const random = createRandom(7531);
  const t = new Timber(random);
  const image = new Timber(random);
  // It is the farm's own pickup, from years ago: the same shape, its paint gone and its colours with it.
  const old = model('farmpickup');
  yield 'deck';
  if (old) {
    for (const [into, nodes] of [
      [t, old.parts.filter(node => !/cargo|lamp/.test(node.name))],
      [image, old.far],
    ])
      for (const node of nodes) {
        yield* into.takeSlices(
          yield* rusted(node),
          new THREE.Matrix4().makeRotationY(-Math.PI / 2).multiply(node.modelMatrix),
        );
        yield 'pickup';
      }
  }
  yield 'pickup';
  // What has made itself at home: leaves and earth in the bed and ferns growing out of them, moss over its roof and its
  // bonnet, and a young tree up through the middle of it all.
  const [EARTH, MOSS] = [['#6b5b3c', '#54502f', '#7d6a45'], ['#7f8f45', '#6d7f3c', '#90a052', '#55682f'].map(toneOf)];
  for (let k = 0; k < 9; k++) {
    const [ex, ez] = [-0.75 - (k % 3) * 0.68, (Math.floor(k / 3) - 1) * 0.5];
    yield 'pickup';
    t.egg([ex + (random() - 0.5) * 0.2, 0.92, ez], [0.44, 0.13 + random() * 0.09, 0.34], EARTH[k % 3], {
      detail: 1,
      lumps: 0.3,
      seed: k,
    });
  }
  const FERN = ['#6f9040', '#5b7d38', '#87a24a', '#40602c'].map(toneOf);
  for (const [fx, fy, fz, size] of [
    [-0.75, 1.0, 0.42, 0.85],
    [-1.75, 1.02, -0.42, 0.95],
    [-0.8, 1.0, -0.45, 0.7],
    [-2.2, 1.0, 0.4, 0.75],
    [-1.5, 1.05, 0.5, 0.6],
    [1.0, 1.12, 0.62, 0.5],
    [0.62, 1.12, -0.5, 0.55],
  ])
    t.fern([fx, fy, fz], size, random, { tone: FERN, count: 8, pairs: 5 });
  yield 'pickup';
  t.drape([0.35, 1.74, 0.72], [-0.42, 1.74, 0.72], [0, 0, 1], {
    back: 0.75,
    hang: 0.42,
    random,
    tone: MOSS,
    step: 0.2,
  });
  t.drape([-0.42, 1.74, -0.7], [0.3, 1.74, -0.7], [0, 0, -1], { back: 0.6, hang: 0.3, random, tone: MOSS, step: 0.22 });
  t.drape([1.9, 1.12, 0.35], [1.98, 1.08, -0.62], [1, 0, 0], { back: 0.75, hang: 0.24, random, tone: MOSS, step: 0.2 });
  yield 'pickup';
  t.drape([-0.6, 1.27, 0.92], [-1.9, 1.27, 0.92], [0, 0, 1], { back: 0.16, hang: 0.34, random, tone: MOSS, step: 0.2 });
  const sapling = youngTree(3.5);
  yield 'pickup';
  for (const into of [t, image])
    yield* into.takeSlices(sapling, new THREE.Matrix4().makeRotationZ(0.16).setPosition(-1.45, 0.9, 0.02));
  yield 'pickup';
  const mesh = yield* t.meshSlices();
  // Nose down, and over on one side.
  mesh.position.set(x, terrainHeight(x, z) - 0.28, z);
  mesh.rotation.set(0.09, rotation, -0.13, 'YXZ');
  const below = new THREE.Mesh(yield* image.geometrySlices());
  below.position.copy(mesh.position);
  below.rotation.copy(mesh.rotation);
  group.add(mesh, imageOf(below));
  const at = localFrame(x, z, rotation);
  const [a, b] = [at(-1.9, 0), at(1.5, 0)];
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 1.15 });
  return { occluders: [] };
}

// --- The boat in the tree -----------------------------------------------------------------------

export const BOAT_TREE = { x: 724, z: 2434 };

/** The skiff's sections from stern to bow: [along, half its width at the rail, at its bottom, the height of its rail, of its bottom]. */
const SKIFF = [
  [-2.15, 0.62, 0.46, 0.6, 0.03],
  [-1.2, 0.8, 0.58, 0.55, 0.0],
  [-0.1, 0.86, 0.6, 0.54, 0.0],
  [0.9, 0.74, 0.46, 0.6, 0.04],
  [1.75, 0.42, 0.22, 0.72, 0.14],
  [2.4, 0.03, 0.02, 0.92, 0.3],
];

/** A flat-bottomed skiff facing +X, its bottom at the origin: three lapped strakes to a side, their paint flaking, ribs and thwarts inside, and one oar still in it. */
function skiff() {
  const t = new Timber(createRandom(7545));
  const [coat, top, bare] = [
    flaking('#ddd6c0', '#8d8172', { gone: 0.34, fine: 2.3 }),
    flaking('#5b9793', '#8d8172', { gone: 0.36, fine: 2.3 }),
    flaking('#a49a86', '#7c705f', { gone: 0.5 }),
  ];
  const LAPS = 3;
  for (let k = 0; k + 1 < SKIFF.length; k++) {
    const [a, b] = [SKIFF[k], SKIFF[k + 1]];
    for (const side of [-1, 1]) {
      const at = ([x, w, l, h, d], u, off) => [x, lerp(d, h, u), side * (lerp(l, w, u ** 0.85) + off)];
      for (let r = 0; r < LAPS; r++) {
        const [u0, u1] = [r / LAPS, (r + 1) / LAPS];
        // Each strake stands out over the one below it at its foot.
        t.face(
          [at(a, u0, 0.03), at(b, u0, 0.03), at(b, u1, 0.008), at(a, u1, 0.008)],
          [0, -0.1, side],
          r === 2 ? top : coat,
        );
        t.face([at(a, u0, 0.03), at(b, u0, 0.03), at(b, u0, 0.0), at(a, u0, 0.0)], [0, -1, 0], '#6f7d7a');
      }
      t.face([at(a, 0, -0.02), at(b, 0, -0.02), at(b, 1, -0.02), at(a, 1, -0.02)], [0, 0.2, -side], bare);
      // Its rail, along the top.
      t.beam(at(a, 1, 0.0), at(b, 1, 0.0), 0.075, 0.05, { tones: ['#e6ddc6', '#d6ccb3', '#c3b89f'] });
      if (k > 0 && k < 5) t.beam(at(a, 0.04, -0.035), at(a, 0.96, -0.035), 0.05, 0.03, { tones: HEAVY });
    }
    const [[xa, , la, , da], [xb, , lb, , db]] = [a, b];
    t.face(
      [
        [xa, da, -la - 0.03],
        [xb, db, -lb - 0.03],
        [xb, db, lb + 0.03],
        [xa, da, la + 0.03],
      ],
      [0, -1, 0],
      coat,
    );
    t.face(
      [
        [xa, da + 0.02, -la],
        [xb, db + 0.02, -lb],
        [xb, db + 0.02, lb],
        [xa, da + 0.02, la],
      ],
      [0, 1, 0],
      bare,
    );
  }
  const [x, w, l, h, d] = SKIFF[0];
  for (const way of [-1, 1])
    t.face(
      [
        [x + way * 0.02, d, -l],
        [x + way * 0.02, d, l],
        [x + way * 0.02, h + 0.03, w],
        [x + way * 0.02, h + 0.03, -w],
      ],
      [way, 0, 0],
      way < 0 ? coat : bare,
    );
  t.board(0.05, 0.05, w * 2 + 0.06, { x, y: h + 0.04, z: 0 });
  for (const [along, wide] of [
    [-1.75, 1.3],
    [-0.45, 1.6],
    [0.75, 1.42],
  ])
    t.board(0.26, 0.04, wide, { x: along, y: 0.4, z: 0 });
  // Rowlocks, an oar across the thwarts, and a rope's end over the bow.
  for (const side of [-1, 1])
    t.line(
      [
        [0.0, 0.55, side * 0.86],
        [0.0, 0.68, side * 0.88],
      ],
      0.02,
      IRON,
      4,
    );
  t.line(
    [
      [-1.9, 0.47, 0.36],
      [0.95, 0.47, 0.14],
    ],
    0.026,
    '#b59a6e',
    5,
  );
  t.board(0.62, 0.022, 0.15, { x: 1.22, y: 0.475, z: 0.12, ry: 0.08 }, { tones: ['#b59a6e', '#a58c62'] });
  t.line(
    [
      [2.25, 0.85, 0.03],
      [2.5, 0.8, 0.1],
      [2.52, 0.2, 0.14],
      [2.46, -0.7, 0.1],
    ],
    0.02,
    ROPE,
    4,
  );
  return t.geometry();
}

/** An old skiff wedged in the fork of a big leaning oak, high over the shallows, where a flood once left it. */
export function* boatTreeSlices(group, obstacles) {
  const { x, z } = BOAT_TREE;
  const t = new Timber(createRandom(7543));
  yield* t.takeSlices(yield* boatOakSlices(), new THREE.Matrix4());
  yield 'tree';
  // The skiff, lying in the fork across the limbs with its bow a little down.
  t.take(
    skiff(),
    new THREE.Matrix4().compose(
      new THREE.Vector3(0.15, 4.2, 0.35),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.16, 0.5, 0.13, 'YXZ')),
      new THREE.Vector3(1, 1, 1),
    ),
  );
  yield 'tree';
  const mesh = yield* t.meshSlices();
  mesh.position.set(x, terrainHeight(x, z), z);
  mesh.rotation.y = -0.5;
  group.add(mesh, imageOf(mesh));
  obstacles.push({ x, z, radius: 1.2 });
}

// --- The giant cypress --------------------------------------------------------------------------

export const GIANT = { x: 703, z: 2546 };

/** The hollow in the giant's foot, looking along +X from between two of its buttresses: a tall dark cleft, with a lip of new wood grown round it. */
function hollow(t) {
  // [how high, how far out from the middle of the trunk, half as wide].
  const cleft = [
    [-0.5, 2.62, 1.0],
    [0.3, 2.56, 0.94],
    [0.9, 2.34, 0.82],
    [1.6, 2.1, 0.64],
    [2.3, 1.93, 0.43],
    [2.8, 1.83, 0.22],
    [3.05, 1.78, 0.04],
  ];
  // Quite dark, and paler low down where some light gets in.
  const [black, earth] = [toneOf('#17130f'), toneOf('#40352a')];
  const inside = (out, _x, y) => out.copy(black).lerp(earth, (1 - smoothstep(y, 0, 1)) * 0.6);
  for (let k = 0; k + 1 < cleft.length; k++) {
    const [[y, x, w], [ny, nx, nw]] = [cleft[k], cleft[k + 1]];
    t.face(
      [
        [x, y, -w],
        [x, y, w],
        [nx, ny, nw],
        [nx, ny, -nw],
      ],
      [1, 0, 0],
      inside,
    );
  }
  const [bark, fresh] = [toneOf('#84745f'), toneOf('#b9a98f')];
  const rim = side => cleft.slice(1).map(([y, x, w], k) => [x + 0.02, y, side * w, k ? 0.13 : 0.16]);
  t.tube([...rim(1), ...rim(-1).reverse()], 6, (out, _x, y, _z, normal) =>
    out
      .copy(bark)
      .lerp(fresh, smoothstep(normal[0], 0.2, 0.9))
      .multiplyScalar(0.55 + 0.45 * smoothstep(y, 0.2, 1.4)),
  );
}

/** The oldest tree in the swamp, seven metres round its foot, with a hollow a child could stand in, and its top long gone in some storm. */
export function* giantSlices(group, obstacles) {
  const { x, z } = GIANT;
  const t = new Timber(createRandom(7553));
  yield* t.takeSlices(yield* giantTreeSlices(), new THREE.Matrix4());
  yield 'giant';
  hollow(t);
  const mesh = yield* t.meshSlices();
  mesh.position.set(x, Math.min(terrainHeight(x, z), WATER) - 0.1, z);
  // Its hollow to the track.
  mesh.rotation.y = -0.1;
  group.add(mesh, imageOf(mesh));
  obstacles.push({ x, z, radius: 4.4 });
}

// --- The spring ---------------------------------------------------------------------------------

/** The colours of the spring from its middle out. */
const SPRING_BLUES = ['#1d6d8c', '#2b8ea3', '#46b0b4', '#86cdbd', '#b9dcc0'].map(hex => new THREE.Color(hex));

function springDisc(over) {
  const [rings, sides] = [9, 28];
  const reach = SPRING.radius * 1.18;
  const [positions, colors, index] = [[], [], []];
  const tone = new THREE.Color();
  for (let r = 0; r <= rings; r++) {
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const out = (r / rings) * reach;
      positions.push(SPRING.x + Math.cos(a) * out, WATER + over, SPRING.z + Math.sin(a) * out);
      const uneven = 1 + 0.12 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 5);
      const t = Math.min(1, Math.max(0, (out / SPRING.radius) * uneven - 0.12)) * (SPRING_BLUES.length - 1.001);
      tone.copy(SPRING_BLUES[Math.floor(t)]).lerp(SPRING_BLUES[Math.floor(t) + 1], t % 1);
      colors.push(tone.r, tone.g, tone.b);
      if (r === rings) continue;
      const [i, j] = [r * sides + k, r * sides + ((k + 1) % sides)];
      index.push(i, j, i + sides, j, j + sides, i + sides);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** A manatee, facing +X, with the middle of its body at the origin, or null if there is no model of one. */
function manateeGeometry() {
  const node = model('manatee')?.node('body');
  if (!node) return null;
  const geometry = node.geometry.clone();
  return geometry.applyMatrix4(new THREE.Matrix4().makeRotationY(-Math.PI / 2)).translate(0, -0.72, 0);
}

/**
 * The spring: its water over white sand, blue in the middle and pale round the edge, with a manatee
 * and her calf drifting slowly round under the surface, coming up now and then to breathe.
 */
export function buildSpring(group) {
  const blue = reflectSky(
    new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#0d4a58', emissiveIntensity: 0.14 }),
    {
      strength: 0.55,
      saturation: 1.2,
      dark: 0.95,
      band: 0,
    },
  );
  const bed = new THREE.Mesh(springDisc(0.03), blue);
  const veil = new THREE.Mesh(
    springDisc(0.11),
    reflectSky(
      new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.42, depthWrite: false }),
      {
        strength: 0.7,
        saturation: 1.2,
        dark: 0.95,
        band: 0,
      },
    ),
  );
  veil.renderOrder = 1;
  group.add(bed, veil);

  // Each is seen twice: flat under the surface, and its back and nose where they come up through it.
  const shape = manateeGeometry() ?? new THREE.BufferGeometry();
  const ring = new THREE.RingGeometry(0.9, 1, 28).rotateX(-Math.PI / 2);
  const swimmers = [
    { scale: 1, reach: 7.5, phase: 0, breath: 9 },
    { scale: 0.52, reach: 6.1, phase: -0.42, breath: 4 },
  ].map(own => {
    const under = new THREE.Mesh(shape, smoothColorMaterial);
    const back = new THREE.Mesh(shape, smoothColorMaterial);
    const ripple = new THREE.Mesh(
      ring,
      new THREE.MeshLambertMaterial({ color: '#e6f4ee', transparent: true, opacity: 0, depthWrite: false }),
    );
    ripple.renderOrder = 2;
    under.scale.set(own.scale, 0.02, own.scale);
    back.scale.setScalar(own.scale);
    group.add(under, back, ripple);
    return { ...own, under, back, ripple, time: own.breath, at: { x: 0, z: 0 } };
  });
  let time = 0;
  const place = () => {
    for (const one of swimmers) {
      // A slow round that is never quite the same twice.
      const a = time * 0.055 + one.phase;
      const at = t => ({
        x: SPRING.x + Math.cos(t) * one.reach * (1 + 0.18 * Math.sin(t * 2.3)),
        z: SPRING.z + Math.sin(t) * one.reach * (0.82 + 0.15 * Math.sin(t * 1.7 + 1)),
      });
      const [here, on] = [at(a), at(a + 0.05)];
      const yaw = Math.atan2(-(on.z - here.z), on.x - here.x);
      // Up for a breath every so often, for a few seconds.
      const cycle = (time + one.breath * 3) % 26;
      const up = smoothstep(cycle, 0, 2.2) * (1 - smoothstep(cycle, 4.5, 7.5));
      one.under.position.set(here.x, WATER + 0.06, here.z);
      one.under.rotation.y = yaw;
      one.back.position.set(here.x, WATER + 0.11 - one.scale * (0.72 - 0.36 * up), here.z);
      one.back.rotation.set(0, yaw, 0.05 * up);
      one.back.visible = up > 0.02;
      const spread = smoothstep(cycle, 1.5, 7);
      one.ripple.visible = cycle > 1.5 && cycle < 7;
      const nose = 1.7 * one.scale;
      one.ripple.position.set(here.x + Math.cos(yaw) * nose, WATER + 0.13, here.z - Math.sin(yaw) * nose);
      one.ripple.scale.setScalar(0.5 + spread * 2.8);
      one.ripple.material.opacity = 0.42 * (1 - spread);
    }
  };
  place();
  return {
    update(dt) {
      time += dt;
      place();
    },
  };
}
