// The only people on the beach, all close to the way in (see BEACH in layout.js): a few parasols with
// towels and windbreaks, somebody reading and somebody asleep; a child at work on a sandcastle with a
// moat, a bucket beside it; the lifeguard's hut on its stilts, with a ladder and a slide of planks down
// to the sand, and the lifeguard on its porch looking out to sea; and a camper van in the lee of the
// dune with its awning out, a surfboard against its side and two friends at a fire.
import * as THREE from 'three';
import { clamp, damp, smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { BEACH, SEA } from '../layout.js';
import { PartsBuilder, createSmoke } from '../build.js';
import { figure, handsOf, kneesUp, legsOut, lookFrom, measuresOf, sitting } from '../people.js';
import { terrainHeight } from '../terrain.js';
import { bakeModel } from '../../vehicles/modelledtraveller.js';
import { camperVan } from '../../vehicles/traffic.js';
import { addCampfire } from './camp.js';
import { createCrowd, waving } from './crowd.js';
import { framer } from './frame.js';
import { addCornerBoards, addDoor, addWindow, gabledHouse, wallsOf } from './house.js';
import { pose } from './rig.js';
import { cord, deckBoards, lappedBoards, softSkin, sweep } from './timber.js';

const { finds } = BEACH;
const DAMP_SAND = '#b89a6b';
const MOAT = '#7b7358';
const PLANK = '#b09674';
const CREAM = '#efe6cc';
const RED = '#b9503f';
const TEAL = '#5c9a96';
const OCHRE = '#d3a94e';

/**
 * Adds a person who keeps still to `parts`: dressed as `look` says (see lookFrom in ../people.js),
 * in `pose`, on the ground at (x, y, z) and facing `ry`. With `lying` they are on their back,
 * their head away from where they faced.
 */
function still(parts, look, pose, { x, y, z, ry, lying = false }) {
  const dressed = lookFrom(look);
  const made = figure(dressed, pose, { grounded: false });
  if (!made) return;
  const at = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  if (lying) {
    // Turned back about the hips, which are left just over the towel.
    const hip = measuresOf(dressed.build).hip;
    at.multiply(new THREE.Matrix4().makeTranslation(0, 0.13, 0))
      .multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2))
      .multiply(new THREE.Matrix4().makeTranslation(0, -hip, 0));
  }
  parts.add(made.geometry(), null, at);
}

/** Lying on the back in the sun, the arms a little out, one knee up. */
const LYING = {
  head: { rx: 0.05, ry: 0.3 },
  'arm.l': { rz: 0.45 },
  'arm.r': { rz: -0.32 },
  'forearm.l': { rx: -0.2 },
  'forearm.r': { rx: -0.15 },
  'leg.l': { rz: 0.07 },
  'leg.r': { rx: -0.75, rz: -0.08 },
  'shin.r': { rx: 1.35 },
  'foot.r': { rx: 0.2 },
};

/** Cloth in a sheet of `across` by `down` little squares: `at(u, v)` gives the point of each corner, u and v from 0 to 1, and `color(u, v)` its colour. Seen from both sides. */
function cloth(across, down, at, color) {
  const positions = [];
  const colors = [];
  const tone = new THREE.Color();
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < down; j++) {
      const [a, b, c, d] = [
        [i, j],
        [i + 1, j],
        [i, j + 1],
        [i + 1, j + 1],
      ].map(([k, n]) => at(k / across, n / down));
      tone.set(color((i + 0.5) / across, (j + 0.5) / down));
      for (const p of [a, b, c, c, b, d, a, c, b, b, c, d]) {
        positions.push(...p);
        colors.push(tone.r, tone.g, tone.b);
      }
    }
  }
  return softSkin(positions, colors, 60);
}

/** The parasol's cloth: gores of two colours drawn down between their ribs, with a frill hanging round its edge. */
function canopy(one, two) {
  const GORES = 10;
  const parts = new PartsBuilder();
  const round = (k, r, y) => [Math.cos((k / GORES) * Math.PI * 2) * r, y, Math.sin((k / GORES) * Math.PI * 2) * r];
  for (let k = 0; k < GORES; k++) {
    parts.add(
      cloth(
        2,
        4,
        (u, v) => {
          // From the crown down, sagging a little between one rib and the next; the last of it hangs.
          const sag = u === 0.5 ? 1 : 0;
          const r = v < 0.8 ? (v / 0.75) * 1.55 : 1.57;
          const y = v < 0.8 ? 0.55 * (1 - (v / 0.75) ** 1.35) - 0.07 * sag * (v / 0.75) : -0.17 + (sag ? 0 : 0.03);
          return round(k + u, r * (1 - 0.03 * sag), y);
        },
        () => (k % 2 ? one : two),
      ),
    );
    parts.add(
      sweep([round(k, 0.05, 0.5), round(k, 0.8, 0.27), round(k, 1.53, -0.03)], {
        radius: 0.012,
        sides: 3,
        color: '#d8cbaa',
      }),
    );
    if (k % 2)
      parts.add(sweep([round(k, 0.03, -0.12), round(k, 0.8, 0.25)], { radius: 0.012, sides: 3, color: '#d8cbaa' }));
  }
  parts.add(
    sweep(
      [
        [0, 0.5, 0],
        [0, 0.64, 0],
        [0, 0.72, 0],
      ],
      { radius: [0.05, 0.045, 0.012], sides: 8, color: one },
    ),
  );
  return parts.geometry();
}

/** A towel lying on the sand, `wide` by `long` about the frame's (x, z), its stripes across it, following the sand's lumps, one corner turned up. */
function towel(frame, x, z, wide, long, [ground, stripe], turn = 0) {
  const base = frame.at(0, 0, 0).y;
  return cloth(
    3,
    9,
    (u, v) => {
      const [px, pz] = [(u - 0.5) * wide, (v - 0.5) * long];
      const [lx, lz] = [x + px * Math.cos(turn) + pz * Math.sin(turn), z - px * Math.sin(turn) + pz * Math.cos(turn)];
      const curl = u === 1 && v === 1 ? 0.1 : 0;
      const p = frame.local(lx, lz);
      return [
        p.x,
        base +
          frame.ground(lx, lz) -
          terrainHeight(frame.at(0, 0, 0).x, frame.at(0, 0, 0).z) +
          0.035 +
          0.02 * Math.sin(u * 5 + v * 9) +
          curl,
        p.z,
      ];
    },
    (_, v) => ([1, 3, 7].includes(Math.floor(v * 9)) ? stripe : ground),
  );
}

/** A parasol leaning a little to the sun, its cloth in gores of two colours, with a towel, a bag and a windbreak. */
function parasol(parts, obstacles, spot, [one, two], k) {
  const frame = framer(spot);
  const { at, local } = frame;
  const world = (lx, ly, lz) => {
    const p = at(lx, ly, lz);
    return [p.x, p.y, p.z];
  };
  // The pole, a foot in the sand, and the cloth square to it at its top.
  parts.add(
    sweep([world(0.1, -0.2, 0), world(0, 1.1, 0), world(-0.12, 2.42, 0)], {
      radius: 0.032,
      sides: 7,
      color: '#e6dcc0',
    }),
  );
  parts.add(canopy(one, two), null, at(-0.12, 2.14, 0, { rz: 0.09 }));
  parts.add(new THREE.SphereGeometry(1, 9, 4), '#dcc48e', at(0.1, 0, 0, { sx: 0.34, sy: 0.12, sz: 0.34 }));
  // Two towels, side by side in its shade, a bag, a pair of shoes, and the windbreak on its stakes behind.
  parts.add(towel(frame, -0.55, 0.2, 0.85, 1.85, [one, CREAM], 0.06));
  parts.add(towel(frame, 0.55, 0.15, 0.85, 1.85, [two, k === 1 ? TEAL : one], -0.05));
  const bag = k % 2 ? '#8a6d4e' : '#c9ad7c';
  parts.add(
    sweep([world(1.0, 0.02, -0.78), world(1.0, 0.16, -0.78), world(1.0, 0.32, -0.78)], {
      radius: i =>
        [
          [0.25, 0.15],
          [0.28, 0.17],
          [0.23, 0.1],
        ][i],
      sides: 8,
      color: bag,
      end: '#5a4632',
      up: [Math.sin(spot.rotation), 0, Math.cos(spot.rotation)],
    }),
  );
  for (const lz of [-0.68, -0.88])
    parts.add(
      sweep([world(0.86, 0.3, lz), world(0.9, 0.5, lz), world(1.1, 0.5, lz), world(1.14, 0.3, lz)], {
        radius: 0.013,
        sides: 4,
        color: '#6b5138',
      }),
    );
  for (const lx of [-0.28, -0.13])
    parts.box(0.1, 0.05, 0.25, k % 2 ? TEAL : RED, at(lx, 0.045, 1.4, { ry: spot.rotation + lx * 2 }));
  const POLES = 5;
  const stake = n => -1.33 + (n * 2.66) / (POLES - 1);
  parts.add(
    cloth(
      16,
      2,
      (u, v) => {
        // Drawn tight at the stakes and bellying between them.
        const belly = Math.abs(Math.sin(u * (POLES - 1) * Math.PI));
        return world(-1.33 + u * 2.66, 0.1 + v * 0.78 - 0.05 * belly * (v > 0.5 ? 1 : -0.4), -1.38 + 0.11 * belly);
      },
      u => (Math.floor(u * 8) % 2 ? one : CREAM),
    ),
  );
  for (let n = 0; n < POLES; n++)
    parts.add(
      sweep([world(stake(n), -0.2, -1.4), world(stake(n), 1.03, -1.4)], { radius: 0.022, sides: 6, color: PLANK }),
    );
  const [a, b] = [local(-0.6, -0.4), local(0.6, -0.4)];
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 1.25 });
}

/** The sandcastle: a keep and four towers in a wall, windows pressed in with a stick, in a moat with water in it; a bucket and a spade. */
function sandcastle(parts, obstacles, spot) {
  const { at } = framer(spot);
  const turret = (lx, lz, r, h) => {
    parts.add(new THREE.CylinderGeometry(r * 0.78, r, h, 9), DAMP_SAND, at(lx, h / 2, lz));
    // As the bucket leaves it, with a crown of little battlements.
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const [cx, cz] = [lx + Math.cos(a) * r * 0.6, lz + Math.sin(a) * r * 0.6];
      parts.box(r * 0.34, 0.12, r * 0.34, DAMP_SAND, at(cx, h + 0.04, cz));
    }
  };
  // The moat lies in a low bank of the sand that came out of it.
  parts.add(new THREE.CylinderGeometry(1.72, 1.95, 0.16, 18), '#cbb184', at(0, 0.02, 0));
  parts.add(new THREE.CylinderGeometry(1.5, 1.5, 0.03, 18), MOAT, at(0, 0.1, 0));
  parts.add(new THREE.CylinderGeometry(1.12, 1.24, 0.3, 14), DAMP_SAND, at(0, 0.12, 0));
  for (const sx of [-1, 1]) {
    parts.box(0.16, 0.42, 1.2, DAMP_SAND, at(sx * 0.66, 0.4, 0));
    parts.box(1.2, 0.42, 0.16, DAMP_SAND, at(0, 0.4, sx * 0.66));
    for (const sz of [-1, 1]) turret(sx * 0.66, sz * 0.66, 0.24, 0.78);
  }
  turret(0, 0, 0.36, 1.15);
  parts.box(0.5, 0.06, 0.24, PLANK, at(0, 0.2, 1.42, { ry: spot.rotation + Math.PI / 2 }));
  parts.box(0.02, 0.5, 0.02, '#6f4a33', at(0, 1.42, 0));
  parts.box(0.26, 0.15, 0.02, RED, at(0.14, 1.58, 0));
  // Shells pressed along the wall, a bucket on its side, and a spade stood in the sand.
  for (const lx of [-0.36, 0, 0.36]) parts.box(0.09, 0.09, 0.03, '#f1e3d3', at(lx, 0.48, 0.75));
  parts.add(new THREE.CylinderGeometry(0.2, 0.15, 0.3, 9), TEAL, at(-1.95, 0.17, 0.7, { rx: Math.PI / 2 - 0.1 }));
  obstacles.push({ x: spot.x, z: spot.z, radius: 1.9 });
}

const PALE_TEAL = '#79b1a8';
const POST = '#8f7a5e';

/**
 * The lifeguard's hut, on six braced stilts, its porch out over the sand towards the sea (+Z): a cabin of
 * lapped boards under a shingled roof, a wide window with its shutter propped open over the porch, a rail with
 * a ring on it, and a ramp of planks down to the sand.
 */
function* guardHut(parts, obstacles, spot) {
  const base = terrainHeight(spot.x, spot.z);
  const frame = framer(spot, base);
  const { at } = frame;
  const deck = 2.5;
  const world = (lx, ly, lz) => {
    const p = at(lx, ly, lz);
    return [p.x, p.y, p.z];
  };
  const timber = (from, to, thick, color = POST, more = {}) =>
    parts.add(
      sweep([world(...from), world(...to)], {
        radius: thick,
        sides: 4,
        color,
        end: '#b8a47f',
        worn: 0.18,
        seed: from[0] * 3 + from[2],
        ...more,
      }),
    );
  const rows = [-1.6, 0.6, 2.7];
  for (const lx of [-1.7, 1.7]) {
    for (const lz of rows) timber([lx, -0.75, lz], [lx, deck - 0.18, lz], 0.115);
    yield 'parasols';
    // Braced both ways between them, the braces lying either side of the posts.
    rows.slice(1).forEach((lz, k) => {
      timber([lx - 0.13, 0.25, rows[k]], [lx - 0.13, deck - 0.3, lz], () => [0.03, 0.08], PLANK);
      timber([lx + 0.13, deck - 0.3, rows[k]], [lx + 0.13, 0.25, lz], () => [0.03, 0.08], PLANK);
    });
    timber([lx, deck - 0.25, -1.95], [lx, deck - 0.25, 3.05], () => [0.06, 0.11], POST);
  }
  for (const lz of rows) {
    timber([-1.75, 0.3, lz + 0.13], [1.75, deck - 0.4, lz + 0.13], () => [0.03, 0.08], PLANK);
    timber([-2.0, deck - 0.12, lz], [2.0, deck - 0.12, lz], () => [0.05, 0.08], POST);
  }
  parts.add(
    deckBoards([-2.1, -1.95], [2.1, 3.05], deck + 0.08, {
      along: false,
      pitch: 0.24,
      color: PLANK,
      seed: 4,
      uneven: 0.05,
    }),
    null,
    at(0, 0, 0),
  );
  // The cabin.
  const [width, depth, lz] = [3.4, 2.7, -0.4];
  const foot = deck + 0.08;
  const [eave, ridge] = [foot + 2.1, foot + 3.15];
  yield 'parasols';
  gabledHouse(parts, frame, {
    z: lz,
    width,
    depth,
    base: foot,
    eave,
    ridge,
    overhang: 0.4,
    walls: '#3f7673',
    roof: RED,
    trim: CREAM,
    tiles: { courses: 6, pieces: 7, ridgeTiles: 5, tones: ['#b9503f', '#ad4a3b', '#c25b47', '#b2553f'] },
  });
  const on = wallsOf(frame, { z: lz, width, depth });
  const boards = { pitch: 0.21, color: TEAL, fade: 0.09 };
  const windowAt = [-0.6, foot + 1.2];
  parts.add(
    lappedBoards(width, foot, eave, {
      ...boards,
      ridge,
      seed: 1,
      gaps: [
        [-1.62, 0.42, foot + 0.68, foot + 1.74],
        [0.68, 1.62, foot, foot + 1.86],
      ],
    }),
    null,
    on.front(0, 0),
  );
  yield 'parasols';
  parts.add(lappedBoards(width, foot, eave, { ...boards, ridge, seed: 2 }), null, on.back(0, 0));
  parts.add(
    lappedBoards(depth, foot, eave, { ...boards, seed: 3, gaps: [[-0.55, 0.55, foot + 0.75, foot + 1.65]] }),
    null,
    on.left(0, 0),
  );
  parts.add(
    lappedBoards(depth, foot, eave, { ...boards, seed: 4, gaps: [[-0.55, 0.55, foot + 0.75, foot + 1.65]] }),
    null,
    on.right(0, 0),
  );
  addCornerBoards(parts, frame, {
    z: lz,
    width: width + 0.06,
    depth: depth + 0.06,
    base: foot - 0.02,
    top: eave - 0.05,
    color: CREAM,
    size: 0.13,
  });
  const style = { frame: CREAM, border: 0.09, bars: [2, 0], sill: CREAM };
  addWindow(parts, on.front(...windowAt), { width: 1.8, height: 0.84, style, lit: true });
  for (const side of ['left', 'right'])
    addWindow(parts, on[side](0, foot + 1.2), { width: 0.85, height: 0.72, style: { ...style, bars: [1, 0] } });
  addDoor(parts, on.front(1.15, foot), {
    width: 0.74,
    height: 1.76,
    color: PALE_TEAL,
    frame: CREAM,
    step: null,
    pane: true,
  });
  // The shutter, hinged over the window and propped out on two sticks: slats in a frame.
  const shutter = framer({ ...on.front(windowAt[0], 0), rotation: spot.rotation }, 0);
  const hinge = on.front(0, foot + 1.72).y;
  const slope = t => [hinge + 0.02 - 0.3 * t, 0.1 + 0.84 * t];
  for (let n = 0; n < 5; n++) {
    const [y, z] = slope((n + 0.5) / 5);
    parts.box(1.94, 0.035, 0.175, n % 2 ? CREAM : '#e2d8bc', {
      ...shutter.local(0, z),
      y,
      ry: spot.rotation,
      rx: 0.34,
    });
  }
  for (const side of [-0.9, 0.9]) {
    const [y, z] = slope(0.94);
    const [a, b] = [shutter.local(side, 0.08), shutter.local(side, z)];
    parts.add(
      sweep(
        [
          [a.x, foot + 0.82, a.z],
          [b.x, y - 0.03, b.z],
        ],
        { radius: 0.02, sides: 5, color: '#d8cbaa' },
      ),
    );
  }
  // The rail round the porch, open at the ramp: posts, a flat top rail, two under it, and spare rope on one.
  const top = foot + 0.98;
  const posts = [
    [-2, 1.1],
    [-2, 2.95],
    [-0.55, 2.95],
    [0.92, 2.95],
    [2, 1.1],
    [2, 2.95],
  ];
  yield 'parasols';
  for (const [lx, z] of posts) timber([lx, deck - 0.3, z], [lx, top, z], 0.05, CREAM, { end: CREAM, worn: 0.08 });
  // The ones across the front lie a hair lower than those along the sides, which they meet at the corners.
  for (const [a, b] of [
    [posts[0], posts[1]],
    [posts[1], posts[3]],
    [posts[4], posts[5]],
  ]) {
    const low = a[1] === b[1] ? 0.005 : 0;
    timber([a[0], top + 0.02 - low, a[1]], [b[0], top + 0.02 - low, b[1]], () => [0.075, 0.028], CREAM, {
      end: CREAM,
      worn: 0.08,
    });
    for (const y of [0.36, 0.68])
      timber([a[0], foot + y - low, a[1]], [b[0], foot + y - low, b[1]], () => [0.022, 0.05], CREAM, {
        end: CREAM,
        worn: 0.08,
      });
  }
  yield 'parasols';
  parts.add(ring(), null, at(-1.28, foot + 0.55, 3.05));
  yield 'parasols';
  // A pole for the flag, stayed with two lines.
  parts.add(
    sweep([world(-2, deck, -1.9), world(-2, deck + 1.8, -1.9), world(-2, deck + 3.5, -1.9)], {
      radius: [0.055, 0.045, 0.03],
      sides: 7,
      color: CREAM,
      worn: 0.06,
    }),
  );
  parts.add(cord(world(-2, deck + 3.2, -1.9), world(-1.7, eave - 0.05, 0.9), { sag: 0.12 }));
  // The ramp of planks down from the porch, on two bearers, with treads to climb by and a rail.
  const down = t => [deck + 0.06 - t * (deck + 0.04), 2.95 + t * 3.4];
  for (const lx of [1.0, 1.9])
    timber([lx, down(0)[0] - 0.1, down(0)[1]], [lx, down(1)[0] - 0.12, down(1)[1]], () => [0.035, 0.09], POST);
  for (const [k, lx] of [1.11, 1.34, 1.57, 1.8].entries())
    timber(
      [lx, down(0)[0], down(0)[1]],
      [lx, down(1)[0] + 0.02, down(1)[1] + 0.05 * (k % 2)],
      () => [0.105, 0.022],
      PLANK,
      { seed: k * 7 },
    );
  for (let n = 1; n < 11; n++) {
    const [y, z] = down(n / 11);
    timber([1.0, y + 0.04, z], [1.9, y + 0.04, z], () => [0.03, 0.022], POST);
  }
  for (const t of [0, 0.5, 1])
    timber([1.98, down(t)[0] - 0.3, down(t)[1]], [1.98, down(t)[0] + 0.92, down(t)[1]], 0.042, CREAM, {
      end: CREAM,
      worn: 0.08,
    });
  timber(
    [1.98, down(0)[0] + 0.94, down(0)[1]],
    [1.98, down(1)[0] + 0.94, down(1)[1] + 0.06],
    () => [0.06, 0.026],
    CREAM,
    { end: CREAM, worn: 0.08 },
  );
  yield 'parasols';
  // A paddle board and a rescue float leant against the stilts.
  parts.add(
    surfboard(OCHRE, CREAM, 2.75, 0.33),
    null,
    at(-1.98, 1.36, 1.55, { rz: 0.12, ry: spot.rotation + Math.PI / 2 }),
  );
  parts.add(
    sweep([world(1.95, -0.05, -1.6), world(1.93, 0.15, -1.6), world(1.88, 0.75, -1.6), world(1.86, 0.93, -1.6)], {
      radius: [0.05, 0.1, 0.1, 0.05],
      sides: 7,
      color: RED,
      worn: 0.05,
    }),
  );
  const { local } = framer(spot);
  const middle = local(0, 0.55);
  obstacles.push({ ...middle, halfX: 2.1, halfZ: 2.6, rotation: spot.rotation, radius: 0.15 });
  const [a, b] = [local(1.45, 2.9), local(1.45, 6.1)];
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.6 });
  return { at, deck: foot - 0.08 };
}

/** A life ring standing up and facing +Z: red and white by turns, with its line round it. */
function ring() {
  const parts = new PartsBuilder();
  const torus = new THREE.TorusGeometry(0.31, 0.085, 8, 20);
  const colored = torus.toNonIndexed();
  const colors = [];
  const at = colored.attributes.position;
  const tone = new THREE.Color();
  for (let i = 0; i < at.count; i += 3) {
    const [x, y] = [0, 1].map(axis => [0, 1, 2].reduce((sum, k) => sum + at.array[(i + k) * 3 + axis], 0));
    tone.set(Math.floor((Math.atan2(y, x) / (Math.PI * 2) + 1.0625) * 8) % 2 ? RED : '#f3ecda');
    for (let k = 0; k < 3; k++) colors.push(tone.r, tone.g, tone.b);
  }
  parts.add(softSkin(Array.from(at.array), colors, 60));
  const line = Array.from({ length: 17 }, (_, k) => {
    const turn = (k / 16) * Math.PI * 2;
    const r = 0.4 + 0.035 * Math.abs(Math.sin(turn * 2));
    return [Math.cos(turn) * r, Math.sin(turn) * r, 0.02];
  });
  parts.add(sweep(line, { radius: 0.013, sides: 3, color: '#efe6cc', up: [0, 0, 1] }));
  return parts.geometry();
}

/** A surfboard standing on its tail with its deck to +Z, `long` metres and `half` to either side at its widest: a drawn nose, a square tail and a stripe down it. */
function surfboard(color, stripe, long, half) {
  const parts = new PartsBuilder();
  const steps = [0, 0.04, 0.16, 0.4, 0.62, 0.8, 0.92, 1];
  const wide = t => half * Math.max(0.05, Math.sin(Math.PI * Math.min(1, 0.14 + t * 0.86)) ** 0.62);
  const bend = t => 0.1 * Math.max(0, t - 0.7) ** 1.5 * 4 + 0.03 * Math.max(0, 0.2 - t);
  parts.add(
    sweep(
      steps.map(t => [0, (t - 0.5) * long, bend(t)]),
      {
        radius: i => [wide(steps[i]), i === 0 || i === steps.length - 1 ? 0.012 : 0.034],
        sides: 10,
        color,
        worn: 0.03,
        crease: 75,
        up: [0, 0, 1],
      },
    ),
  );
  parts.add(
    sweep(
      [0.05, 0.4, 0.7, 0.93].map(t => [0, (t - 0.5) * long, bend(t) + 0.004]),
      { radius: () => [0.035, 0.035], sides: 4, color: stripe, worn: 0, up: [0, 0, 1] },
    ),
  );
  return parts.geometry();
}

/** The camper, its awning out over two chairs, and a surfboard leant on its side. */
function* camper(parts, obstacles, spot) {
  const { at, local } = framer(spot);
  const van = camperVan();
  yield 'parasols';
  const y = terrainHeight(spot.x, spot.z);
  const matrix = pose({ x: spot.x, y, z: spot.z, ry: spot.rotation });
  if (van.wheelShapes) bakeModel(parts, van, matrix);
  else for (const part of van.parts.parts) parts.parts.push(part.clone().applyMatrix4(matrix));
  yield 'parasols';
  for (const lz of van.wheelShapes ? [] : van.wheelZ) {
    for (const side of [-1, 1]) {
      const turned = { rz: Math.PI / 2 };
      parts.add(new THREE.CylinderGeometry(0.46, 0.46, 0.26, 12), '#2f3430', at(side * 0.95, 0.46, lz, turned));
      parts.add(new THREE.CylinderGeometry(0.22, 0.22, 0.28, 10), CREAM, at(side * 0.95, 0.46, lz, turned));
    }
  }
  // The awning, on the side to the fire (+X): striped cloth that sags a little, a frill along its edge, two poles and their lines.
  const world = (lx, ly, lz) => {
    const p = at(lx, ly, lz);
    return [p.x, p.y, p.z];
  };
  parts.add(
    cloth(
      5,
      13,
      (u, v) => {
        const out = u === 1 ? 2.08 : u * 2.6;
        const drop = u === 1 ? 0.52 : 0.34 * (u / 0.8) + 0.05 * Math.sin((u / 0.8) * Math.PI);
        return world(0.62 + out, 1.95 - drop, 0.4 + (v - 0.5) * 2.6);
      },
      (_, v) => (Math.floor(v * 13) % 2 ? TEAL : '#efe6cc'),
    ),
  );
  yield 'parasols';
  for (const lz of [-0.86, 1.66]) {
    parts.add(sweep([world(2.68, -0.15, lz), world(2.68, 1.62, lz)], { radius: 0.024, sides: 6, color: '#cfc6ae' }));
    parts.add(cord(world(2.68, 1.6, lz), world(3.35, 0.02, lz + Math.sign(lz) * 0.3)));
  }
  parts.add(
    surfboard(OCHRE, CREAM, 2.55, 0.29),
    null,
    at(1.0, 1.25, -1.45, { rz: 0.12, ry: spot.rotation + Math.PI / 2 }),
  );
  // Solid out to the awning's poles, so nothing drives in under it.
  const [a, b] = [local(-0.02, -1.5), local(-0.02, 1.5)];
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 1.2 });
  obstacles.push({ ...local(1.9, 0.4), halfX: 1, halfZ: 1.35, rotation: spot.rotation, radius: 0.1 });
}

/** Builds it all at once (see beachCampSlices). */
export const buildBeachCamp = (group, obstacles) => runToEnd(beachCampSlices(group, obstacles));

/** Builds the people's corner of the beach, yielding between its parts so it can be built a slice at a time (see core/slices.js). */
export function* beachCampSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.03 });
  const cloths = [
    [RED, CREAM],
    [TEAL, '#f1ead8'],
    [OCHRE, CREAM],
  ];
  for (const [k, spot] of finds.parasols.entries()) {
    parasol(parts, obstacles, spot, cloths[k], k);
    yield 'parasols';
  }
  {
    const [first, second, third] = finds.parasols;
    const on = (spot, lx, lz, height = 0) => {
      const p = framer(spot).local(lx, lz);
      return { ...p, y: terrainHeight(p.x, p.z) + height };
    };
    // One reads with a book before her knees, one lies in the sun, and two sit looking out to sea.
    // On the beach they are in shirtsleeves and shorts, and barefoot: their shoes are their skin's colour.
    const reader = {
      build: 'woman',
      jacket: OCHRE,
      shirt: true,
      sleeves: 'short',
      trousers: '#46607a',
      shorts: true,
      hat: CREAM,
      skin: '#e0ad84',
      shoes: '#e0ad84',
    };
    const reading = { ...on(first, -0.55, -0.3, 0.05), ry: first.rotation };
    still(parts, reader, kneesUp, reading);
    yield 'parasols';
    // The book is open in her hands.
    const hands = handsOf(lookFrom(reader), kneesUp, { grounded: false });
    if (hands) {
      const held = new THREE.Vector3()
        .setFromMatrixPosition(hands.l)
        .add(new THREE.Vector3().setFromMatrixPosition(hands.r))
        .multiplyScalar(0.5);
      const book = framer({ ...reading, rotation: reading.ry }, reading.y).at(held.x, held.y + 0.02, held.z + 0.03, {
        rx: 0.9,
      });
      parts.box(0.34, 0.03, 0.24, '#7d4f3d', book);
    }
    still(
      parts,
      {
        jacket: '#c9d5d2',
        shirt: true,
        sleeves: 'short',
        trousers: RED,
        shorts: true,
        headgear: 'none',
        hairstyle: 'short',
        skin: '#cc976c',
        shoes: '#cc976c',
      },
      LYING,
      { ...on(second, 0.55, -0.05, 0.05), ry: second.rotation, lying: true },
    );
    yield 'parasols';
    const [one, other] = [on(third, -0.5, -0.2, 0.05), on(third, 0.55, -0.25, 0.05)];
    still(
      parts,
      {
        jacket: TEAL,
        shirt: true,
        sleeves: 'short',
        trousers: '#5a4a3a',
        shorts: true,
        hat: '#6e5a48',
        beard: true,
        skin: '#b57f58',
        shoes: '#b57f58',
      },
      legsOut(-0.15),
      { ...one, ry: third.rotation },
    );
    still(
      parts,
      {
        build: 'woman',
        jacket: '#d9b8a4',
        shirt: true,
        sleeves: 'short',
        trousers: '#4f5f52',
        shorts: true,
        headgear: 'none',
        hairstyle: 'long',
        hair: '#a4542e',
        skin: '#f0c8a2',
        shoes: '#f0c8a2',
      },
      legsOut(0.4),
      { ...other, ry: third.rotation },
    );
  }
  yield 'parasols';
  sandcastle(parts, obstacles, finds.castle);
  yield 'castle';
  const { at: hutAt, deck } = yield* guardHut(parts, obstacles, finds.hut);
  yield 'hut';
  yield* camper(parts, obstacles, finds.camper);
  yield 'camper';
  const { fire: fireSpot } = finds;
  const fire = yield* addCampfire(group, parts, fireSpot.x, fireSpot.z);
  // The two at the fire sit on the logs it has beside it, facing the flames.
  for (const [angle, looks] of [
    [
      Math.PI * 0.8,
      { build: 'woman', jacket: '#7a5f8a', trousers: '#3f4a55', hat: OCHRE, headgear: 'beanie', hairstyle: 'long' },
    ],
    [Math.PI * 1.35, { jacket: '#a8573f', trousers: '#51604a', hat: '#4d7288', headgear: 'beanie', beard: true }],
  ]) {
    const [x, z] = [fireSpot.x + Math.cos(angle) * 3.35, fireSpot.z + Math.sin(angle) * 3.35];
    const facing = Math.atan2(fireSpot.x - x, fireSpot.z - z);
    still(parts, looks, sitting(0.55), { x, y: terrainHeight(x, z), z, ry: facing });
  }
  obstacles.push({ x: fireSpot.x, z: fireSpot.z, radius: 1.5 });
  for (const [angle, half] of [
    [Math.PI * 0.8, 1.3],
    [Math.PI * 1.35, 1.1],
  ]) {
    const [x, z] = [fireSpot.x + Math.cos(angle) * 3.4, fireSpot.z + Math.sin(angle) * 3.4];
    // The logs lie across the way to the fire; solid in to it, so nothing drives in between.
    const [tx, tz] = [-Math.sin(angle) * half, Math.cos(angle) * half];
    obstacles.push({ ax: x - tx, az: z - tz, bx: x + tx, bz: z + tz, radius: 0.55 });
    obstacles.push({ ax: x, az: z, bx: fireSpot.x, bz: fireSpot.z, radius: 0.8 });
  }
  // And between the two of them, where a car's nose would only be caught.
  const corner = Math.PI * 1.075;
  obstacles.push({ x: fireSpot.x + Math.cos(corner) * 2.5, z: fireSpot.z + Math.sin(corner) * 2.5, radius: 1.1 });
  yield 'camper';

  // --- Those who move: the child digging, the lifeguard watching the sea, and the flag over the hut. ---
  const crowd = () =>
    createCrowd(
      [
        // The child, barefoot in a sun hat; and the lifeguard in the red and yellow of the flag.
        lookFrom({
          build: 'youngster',
          jacket: '#e08a5a',
          shirt: true,
          sleeves: 'short',
          trousers: TEAL,
          shorts: true,
          hat: '#f0dca0',
          skin: '#cc976c',
          shoes: '#cc976c',
        }),
        lookFrom({
          jacket: RED,
          shirt: true,
          sleeves: 'short',
          trousers: OCHRE,
          shorts: true,
          hat: '#f1e8cf',
          headgear: 'cap',
          skin: '#b57f58',
          shoes: '#b57f58',
        }),
      ],
      { others: [spade, flag], receiveShadow: true, reach: { ...middle, radius: 62 } },
    );
  const spade = new PartsBuilder()
    .box(0.05, 0.75, 0.05, PLANK, { y: -0.3 })
    .box(0.2, 0.26, 0.04, RED, { y: -0.75 })
    .geometry();
  const flag = new PartsBuilder()
    // Rounded over a little as the wind has it, red over yellow, as the guards' own is.
    .add(
      cloth(
        7,
        2,
        (u, v) => [0.04 + u * 0.98, 0.29 - v * 0.58 - 0.05 * u, 0.09 * u * Math.sin(u * 7)],
        (_, v) => (v < 0.5 ? RED : OCHRE),
      ),
    )
    .geometry();
  const middle = { x: (finds.castle.x + finds.hut.x) / 2, y: SEA.level + 4, z: (finds.castle.z + finds.hut.z) / 2 };
  // Those who move are one mesh, whose parts turn; what stands still is a mesh of its own.
  const folk = crowd();
  const { rig } = folk;
  group.add(folk.mesh);
  yield 'folk';
  group.add(parts.mesh());
  yield 'folk';
  const [CHILD, GUARD, SPADE, FLAG] = [0, 1, folk.first, folk.first + 1];
  const { local: aroundCastle } = framer(finds.castle);
  const digging = aroundCastle(0.6, 2.35);
  const digFacing = Math.atan2(finds.castle.x - digging.x, finds.castle.z - digging.z);
  const digY = terrainHeight(digging.x, digging.z);
  const post = hutAt(-0.7, deck + 0.08, 2.1);
  const mast = hutAt(-2, deck + 3.1, -1.9);
  const childAt = new THREE.Matrix4();
  const guardAt = new THREE.Matrix4();
  const spadeAt = new THREE.Matrix4();
  const [left, right] = [new THREE.Vector3(), new THREE.Vector3()];
  let time = 0;
  /** How far each has turned to look at the car, and has a hand up: 0 to 1. */
  let greeting = 0;

  function moveFolk(dt, player) {
    const near = player ? Math.hypot(player.x - finds.castle.x, player.z - finds.castle.z) : Infinity;
    // A car that stops, or creeps by, gets a wave from the child.
    greeting = damp(greeting, near < 22 && Math.abs(player?.speed ?? 0) < 2.5 ? 1 : 0, 2.2, dt);
    const toCar = player ? Math.atan2(player.x - digging.x, player.z - digging.z) : digFacing;
    const turn = Math.atan2(Math.sin(toCar - digFacing), Math.cos(toCar - digFacing)) * greeting;
    const dig = (0.5 + 0.5 * Math.sin(time * 2.1)) * (1 - greeting) * smoothstep(Math.sin(time * 0.21), -0.5, -0.1);
    pose({ x: digging.x, y: digY, z: digging.z, ry: digFacing + turn }, childAt);
    const stoop = 0.55 * dig;
    folk.put(
      CHILD,
      childAt,
      () => {
        // Both hands on the spade, pushing it down into the sand as the back bends; then one hand up to wave.
        const reach = -0.5 - 0.3 * dig;
        const hail = waving(greeting, time);
        return {
          torso: { rx: stoop + 0.12 * (1 - greeting) },
          head: { rx: 0.2 * (1 - greeting) - stoop * 0.3 },
          legL: { rx: -0.3 - 0.2 * dig, rz: -0.08 },
          legR: { rx: 0.14, rz: 0.08 },
          shinL: { rx: 0.3 + 0.3 * dig },
          shinR: { rx: 0.1 + 0.25 * dig },
          armL: { rx: reach, rz: 0.14 },
          foreL: { rx: -0.55 - 0.25 * dig, rz: 0.22 },
          armR: greeting > 0.02 ? hail.armR : { rx: reach, rz: -0.14 },
          foreR: greeting > 0.02 ? hail.foreR : { rx: -0.55 - 0.25 * dig, rz: -0.22 },
        };
      },
      player,
    );
    if (folk.people[CHILD].shown === 'near') {
      // The spade's handle is in both hands, and stays in the one when the other goes up.
      left.fromArray(folk.people[CHILD].hands.foreL).applyMatrix4(folk.limb(CHILD, 'foreL'));
      right.fromArray(folk.people[CHILD].hands.foreR).applyMatrix4(folk.limb(CHILD, 'foreR'));
      left.lerp(right, 0.5 * (1 - Math.min(1, greeting * 3)));
      rig.set(
        SPADE,
        pose(
          {
            x: left.x,
            y: left.y + 0.04,
            z: left.z,
            ry: digFacing + turn,
            rx: 0.25 + 0.3 * dig,
            sx: 0.62,
            sy: 0.62,
            sz: 0.62,
          },
          spadeAt,
        ),
      );
    } else rig.hide(SPADE);
    // The lifeguard leans on the rail and looks slowly from one end of the bay to the other, a hand up against the glare now and then.
    pose({ x: post.x, y: post.y, z: post.z, ry: finds.hut.rotation }, guardAt);
    const look = 0.95 * Math.sin(time * 0.16);
    const shade = smoothstep(Math.sin(time * 0.11 + 2), 0.55, 0.8);
    folk.put(
      GUARD,
      guardAt,
      () => ({
        torso: { rx: 0.12, ry: look * 0.25 },
        head: { ry: look * 0.75, rx: -0.08 },
        armL: { rx: -0.5, rz: -0.06 },
        foreL: { rx: -0.8, rz: 0.1 },
        armR: { rx: -0.5 - 0.8 * shade, rz: 0.06 + 0.44 * shade },
        foreR: { rx: -0.8 - 0.95 * shade, rz: -0.1 - 0.45 * shade },
        legL: { rz: -0.06 },
        legR: { rx: -0.14, rz: 0.06 },
        shinR: { rx: 0.22 },
      }),
      player,
    );
    rig.set(
      FLAG,
      pose({
        x: mast.x,
        y: mast.y,
        z: mast.z,
        ry: 0.5 + 0.18 * Math.sin(time * 1.7),
        rz: 0.05 * Math.sin(time * 2.6) - 0.06,
      }),
    );
  }
  moveFolk(0, null);
  folk.settle();
  yield 'folk';

  const from = new THREE.Vector3(fireSpot.x, terrainHeight(fireSpot.x, fireSpot.z) + 1.6, fireSpot.z);
  const smoke = createSmoke(group, from, { count: 5, rate: 0.08, rise: 8, size: 0.32 });
  smoke.update(0);
  // Its sparks are put over it once, or how far the camp reaches would be told by where they start, the world's middle.
  fire.update(0, 1);
  fire.update(0, 0);
  return {
    update(dt, night = 0, player = null) {
      time += clamp(dt, 0, 0.1);
      moveFolk(dt, player);
      folk.flush();
      fire.update(time, night);
      smoke.update(time);
    },
    getState: () => ({ greeting }),
  };
}
