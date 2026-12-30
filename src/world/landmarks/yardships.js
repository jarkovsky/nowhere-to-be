// The two ships of the shipyard (see shipyard.js for where they stand), out of the water for all to see: one lines
// plan for both, with a flat bottom turning up into the sides over a round bilge, a full bow leaning out over its
// bulb, and a stern that draws in to a thin skeg before the propeller and hangs out over the rudder. The one in
// the dry dock is a small cargo ship, plated and painted, with its bilge keels, propeller, hatches,
// cranes and house; the one on the slipway is half built: plated aft in the blocks it was put
// together from, forward of that its frames, floors, stringers and stem standing bare, with
// staging down both sides.
//
// Every shape here is in the ship's own frame: y from the keel up, +z to the bow, x across.
import * as THREE from 'three';
import { createRandom, lerp, smoothstep } from '../../core/math.js';
import { glowOf } from '../windowlight.js';
import { Faces, toned } from './house.js';

const BOOT = '#8f3f35';
const SIDE = '#2f4b60';
const LINE = '#d8d3c4';
const DECK = '#7d4f3e';
const WHITE = '#ebe7dc';
const STEEL = '#5b6266';
const DARK = '#33383b';
const BRONZE = '#c39a4e';
const ORANGE = '#d9642f';
const GLASS = '#6f868d';
const PRIMER = '#9c6450';
const GREY = '#8d9592';
const SCAFFOLD = '#a3a9aa';
const PLANK = '#b08f5e';

/** The height the ship floats to, and how far the flat of the bottom is from the bilge's outer side. */
const WATER = 6.5;
const BILGE = 2.6;
/** Where the parallel middle of a ship ends forward and aft. */
const FORWARD = 20;
const AFTER = -20;

/** The lines of a ship `length` by `beam` with its deck at `depth`: how broad it is at a height and a place, and where each height ends at the bow. */
export function linesOf({ length, beam, depth }) {
  const end = length / 2;
  const skeg = -end + 11;
  const across = y => beam / 2 - BILGE * (1 - Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, y / 3.2)) ** 2)));
  const front = y =>
    y < WATER ? lerp(end - 7, end - 5, y / WATER) : lerp(end - 5, end - 0.6, ((y - WATER) / (depth - WATER)) ** 1.2);
  return {
    end,
    skeg,
    depth,
    front,
    /** Half the breadth at `y`, `z` along. */
    half(y, z) {
      const full = across(y);
      if (z > FORWARD) {
        const t = Math.min(1, (z - FORWARD) / (front(y) - FORWARD));
        const fine = y < WATER ? lerp(4.2, 2.9, y / WATER) : lerp(2.9, 4.4, (y - WATER) / (depth - WATER));
        return full * (1 - t ** fine) ** 0.72;
      }
      if (z < AFTER) {
        const s = Math.min(1, (AFTER - z) / (AFTER - skeg));
        const cut = 0.96 - 0.86 * smoothstep(y, 0.6, 7.6);
        return Math.max(0.32, full * (1 - cut * s ** 2.1));
      }
      return full;
    },
    /** The height of the keel, which ends before the propeller: from there the bottom rises to the overhanging stern. */
    keel(z) {
      const past = skeg - z;
      if (past <= 0.05) return 0;
      return past < 1 ? 4.7 : lerp(4.9, 6.35, Math.min(1, (past - 1) / 10));
    },
    /** The place of the height `level` of the lines at `z`: what is under the water is drawn up where the keel is. */
    height(level, z) {
      const low = this.keel(z);
      return level < WATER ? low + (level * (WATER - low)) / WATER : level;
    },
  };
}

/**
 * The skin of a ship as one smooth shape: `stations` are where it is cut across (numbers along it, or { bow: t } from 0
 * at the end of its middle to 1 at the stem, which leans), `levels` the heights of its strakes, the last of them the
 * edge of the deck, at `edge(z)`. `plate(strake, z, side)` gives each plate's colour, or null where it is not
 * on yet; `inner(z)` is true where its inside is seen too.
 */
function skin(lines, { stations, levels, edge, plate, inner = () => false }) {
  const rows = stations.map(at => {
    const place = level => (typeof at === 'number' ? at : FORWARD + at.bow * (lines.front(level) - FORWARD));
    const points = levels.map((level, j) => {
      const z = place(level);
      const y = j === levels.length - 1 ? edge(z) : lines.height(level, z);
      return new THREE.Vector3(at.bow === 1 ? 0.12 : lines.half(Math.min(y, lines.depth), z), y, z);
    });
    return [new THREE.Vector3(0, points[0].y, points[0].z), ...points];
  });
  const [count, wide] = [rows.length, levels.length + 1];
  const normals = rows.map(row => row.map(() => new THREE.Vector3()));
  const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
  const each = (i, j, use) => {
    const four = [
      [i, j],
      [i, j + 1],
      [i + 1, j + 1],
      [i + 1, j],
    ];
    use([four[0], four[1], four[2]]);
    use([four[0], four[2], four[3]]);
  };
  const at = ([i, j]) => rows[i][j];
  // Rows run from the bow aft and out from the keel, so that this way round faces out on the ship's left (x > 0).
  const facing = corners =>
    a.subVectors(at(corners[2]), at(corners[0])).cross(b.subVectors(at(corners[1]), at(corners[0])));
  for (let i = 0; i + 1 < count; i++)
    for (let j = 0; j + 1 < wide; j++)
      each(i, j, corners => {
        const out = facing(corners);
        for (const [m, n] of corners) normals[m][n].add(out);
      });
  // The bottom is level at the middle line.
  for (const row of normals) row[0].x = 0;
  const [positions, turned, colors] = [[], [], []];
  const tone = new THREE.Color();
  for (let i = 0; i + 1 < count; i++)
    for (let j = 0; j + 1 < wide; j++)
      for (const side of [1, -1]) {
        const z = (rows[i][j].z + rows[i + 1][j].z) / 2;
        const color = plate(j - 1, z, side, i);
        if (!color) continue;
        tone.set(color);
        each(i, j, corners => {
          const lay = (order, way) => {
            for (const [m, n] of order) {
              const p = rows[m][n];
              const q = a.copy(normals[m][n]).normalize();
              positions.push(p.x * side, p.y, p.z);
              turned.push(q.x * side * way, q.y * way, q.z * way);
              const shade = way > 0 ? 1 : 0.62;
              colors.push(tone.r * shade, tone.g * shade, tone.b * shade);
            }
          };
          const [p, q, r] = corners;
          lay(side > 0 ? [p, r, q] : [p, q, r], 1);
          if (inner(z)) lay(side > 0 ? [p, q, r] : [p, r, q], -1);
        });
      }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(turned, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  // It keeps its own rounded light among the flat parts (see PartsBuilder.add in build.js).
  geometry.userData.shade = new Float32Array(positions.length / 3).fill(1);
  return { geometry, rows };
}

/** How far out the skin of a ship lies at the height `y`, `z` along, by its `rows` (see skin): for what is fixed on it. */
function outAt(rows, y, z) {
  const at = row => {
    const k = Math.min(row.length - 2, Math.max(1, row.findIndex((p, i) => i > 1 && p.y >= y) - 1));
    const [p, q] = [row[k], row[k + 1]];
    const t = Math.min(1, Math.max(0, (y - p.y) / (q.y - p.y || 1)));
    return [lerp(p.x, q.x, t), lerp(p.z, q.z, t)];
  };
  for (let i = 0; i + 1 < rows.length; i++) {
    const [[x0, z0], [x1, z1]] = [at(rows[i]), at(rows[i + 1])];
    if (z <= z0 && z >= z1) return lerp(x0, x1, (z0 - z) / (z0 - z1 || 1));
  }
  return 0;
}

/** A straight piece from `p` to `q`, `w` across and `h` high. */
function bar(faces, p, q, w, h, color, { ends = false } = {}) {
  const along = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
  const long = Math.hypot(...along);
  const d = along.map(v => v / long);
  // Across it level, or along x if it stands upright.
  const flat = Math.hypot(d[0], d[2]);
  const s = flat > 0.05 ? [d[2] / flat, 0, -d[0] / flat] : [1, 0, 0];
  const u = [s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]].map(v => -v);
  const corner = (o, m, n) => o.map((v, k) => v + s[k] * m * (w / 2) + u[k] * n * (h / 2));
  const ring = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  ring.forEach(([m, n], k) => {
    const [o, r] = ring[(k + 1) % 4];
    const out = s.map((v, i) => v * (m + o) + u[i] * (n + r));
    faces.face([corner(p, m, n), corner(p, o, r), corner(q, o, r), corner(q, m, n)], out, color);
  });
  if (ends)
    for (const [o, way] of [
      [p, -1],
      [q, 1],
    ])
      faces.face(
        ring.map(([m, n]) => corner(o, m, n)),
        d.map(v => v * way),
        color,
      );
}

/** A box about (x, z) standing on `y`. */
const block = (faces, x, y, z, w, h, d, color, options = {}) =>
  faces.box([x - w / 2, y, z - d / 2], [x + w / 2, y + h, z + d / 2], color, { open: ['bottom'], ...options });

/** A round body along Z: `rings` are [z, radius] from one end to the other about (x, y). */
function turnedAlong(faces, x, y, rings, sides, color) {
  const point = ([z, r], k) => {
    const a = (k / sides) * Math.PI * 2;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r, z];
  };
  for (let i = 0; i + 1 < rings.length; i++)
    for (let k = 0; k < sides; k++) {
      const a = ((k + 0.5) / sides) * Math.PI * 2;
      const lean = (rings[i][1] - rings[i + 1][1]) * Math.sign(rings[i + 1][0] - rings[i][0]);
      const corners = [point(rings[i], k), point(rings[i], k + 1), point(rings[i + 1], k + 1), point(rings[i + 1], k)];
      const span = Math.abs(rings[i + 1][0] - rings[i][0]) + 1e-3;
      faces.face(corners, [Math.cos(a) * span, Math.sin(a) * span, lean], toned(color, 0.92 + 0.12 * ((k % 3) / 2)));
    }
}

/** The propeller before the rudder: its boss and four broad twisted blades, and the rudder hung under the stern on its horn. */
function sternGear(faces, lines, { blades = BRONZE, rudder = BOOT } = {}) {
  const [y, z] = [2.45, lines.skeg - 2.1];
  turnedAlong(
    faces,
    0,
    y,
    [
      [lines.skeg + 1, 0.62],
      [z + 0.7, 0.55],
      [z - 0.6, 0.5],
      [z - 1.3, 0.08],
    ],
    8,
    blades,
  );
  for (let k = 0; k < 4; k++) {
    const turn = (k / 4) * Math.PI * 2 + 0.4;
    // Each blade is widest two thirds of the way out, and flatter to the disc the further out it is.
    const ribs = [
      [0.4, 0.35, 0.95],
      [1, 0.72, 0.7],
      [1.6, 0.8, 0.5],
      [2.1, 0.34, 0.4],
    ].map(([r, wide, pitch]) =>
      [-1, 1].map(e => {
        const [round, along] = [e * wide * Math.cos(pitch), e * wide * Math.sin(pitch)];
        return [
          Math.cos(turn) * r - Math.sin(turn) * round,
          y + Math.sin(turn) * r + Math.cos(turn) * round,
          z + along,
        ];
      }),
    );
    for (let i = 0; i < 3; i++)
      for (const way of [1, -1])
        for (const corners of [
          [ribs[i][0], ribs[i][1], ribs[i + 1][1]],
          [ribs[i][0], ribs[i + 1][1], ribs[i + 1][0]],
        ])
          faces.face(corners, [0, 0, way], toned(blades, way > 0 ? 1.06 : 0.96));
  }
  // The rudder: rounded before, fine behind, deeper at its foot than its head, with the horn it turns on above.
  const [top, foot] = [lines.keel(z - 3.6) + 0.2, 0.35];
  const wing = [
    [0, 0.05],
    [0.32, 0.3],
    [0.24, 1.7],
    [0.03, 3.6],
  ];
  const aft = lines.skeg - 4.2;
  for (const side of [1, -1])
    for (let i = 0; i < 3; i++) {
      const [[x0, a0], [x1, a1]] = [wing[i], wing[i + 1]];
      faces.face(
        [
          [x0 * side, foot, aft - a0],
          [x1 * side, foot, aft - a1],
          [x1 * side, top, aft - a1 * 0.92],
          [x0 * side, top, aft - a0],
        ],
        [side, 0, i ? 0 : 0.6],
        toned(rudder, i % 2 ? 1.04 : 0.97),
      );
      faces.face(
        [
          [0, foot, aft - a0],
          [x0 * side, foot, aft - a0],
          [x1 * side, foot, aft - a1],
          [0, foot, aft - a1],
        ],
        [0, -1, 0],
        toned(rudder, 0.8),
      );
    }
  block(faces, 0, foot + 1.6, aft - 3.68, 0.07, 3, 0.1, toned(rudder, 0.7), { open: [] });
}

/** The keels along the bilges that keep a ship from rolling: a thin plate standing out from the turn of the bottom, from `from` to `to`. */
function bilgeKeels(faces, lines, from, to, color) {
  const ends = [from, from + 1.4, to - 1.4, to];
  for (const side of [1, -1]) {
    const root = z => [side * (lines.half(0.75, z) - 0.08), 0.8, z];
    const tip = (z, k) => [side * (lines.half(0.75, z) + (k ? 0.52 : -0.02)), k ? 0.32 : 0.76, z];
    for (let i = 0; i < 3; i++) {
      const four = [root(ends[i]), root(ends[i + 1]), tip(ends[i + 1], i < 2), tip(ends[i], i > 0)];
      faces.face(four, [side * 0.6, 1, 0], toned(color, 1.1));
      faces.face(four, [-side * 0.6, -1, 0], toned(color, 0.8));
    }
  }
}

/** A rail along `points`: posts at each and between, and two lines of pipe. */
function rail(faces, points, { color = WHITE, high = 1.05, every = 4 } = {}) {
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b] = [points[i], points[i + 1]];
    for (const up of [0.55, high]) bar(faces, [a[0], a[1] + up, a[2]], [b[0], b[1] + up, b[2]], 0.07, 0.07, color);
    const posts = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / every));
    for (let k = 0; k < posts; k++) {
      const p = [0, 1, 2].map(n => lerp(a[n], b[n], k / posts));
      bar(faces, p, [p[0], p[1] + high, p[2]], 0.08, 0.08, color);
    }
  }
}

/** The house at the stern: three storeys drawn in one over the other, the bridge across them with its wings, the funnel behind and the mast above. */
function house(faces, deck, random) {
  const window = (x, y, z, out, w = 0.8) => {
    const lit = random() < 0.3 ? glowOf(0.75 + random() * 0.25, Math.floor(random() * 3) / 3) : glowOf(0, 0);
    const across = out[0] ? [0, 0, 1] : [1, 0, 0];
    const quad = (half, high, off, color, glow) => {
      const o = [x + out[0] * off, y, z + out[2] * off];
      faces.face(
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([m, n]) => [o[0] + across[0] * m * half, o[1] + n * high, o[2] + across[2] * m * half, 1, glow]),
        out,
        color,
      );
    };
    quad(w / 2 + 0.1, 0.52, 0.03, '#b9b8ae', 0);
    quad(w / 2, 0.42, 0.05, GLASS, lit);
  };
  const storeys = [
    { w: 18.4, z0: -58, z1: -40.5, h: 2.7 },
    { w: 16.4, z0: -56, z1: -42, h: 2.7 },
    { w: 15, z0: -53, z1: -43, h: 2.7 },
    { w: 14, z0: -51.5, z1: -43.6, h: 2.6 },
  ];
  let y = deck;
  for (const [k, { w, z0, z1, h }] of storeys.entries()) {
    const shade = v => (v < y + 0.1 ? 0.84 : 1);
    faces.box([-w / 2, y, z0], [w / 2, y + h, z1], WHITE, { open: ['bottom', 'top'], shade });
    // The deck over it stands out, with a rail round it.
    faces.box([-w / 2 - 0.5, y + h, z0 - 0.4], [w / 2 + 0.5, y + h + 0.16, z1 + 0.7], '#d6d3c8', { open: [] });
    if (k < 3) {
      const [a, b, c] = [w / 2 + 0.4, z0 - 0.3, z1 + 0.6];
      rail(faces, [
        [-a, y + h + 0.16, b],
        [-a, y + h + 0.16, c],
        [a, y + h + 0.16, c],
        [a, y + h + 0.16, b],
      ]);
    }
    const count = Math.floor(w / 2.6);
    for (let i = 0; i < count; i++) window(((i + 0.5) / count - 0.5) * (w - 1), y + 1.6, z1, [0, 0, 1]);
    for (const side of [1, -1]) {
      for (let i = 0; i < 4 - (k > 1 ? 1 : 0); i++) window(side * (w / 2), y + 1.6, z1 - 1.6 - i * 2.7, [side, 0, 0]);
      // The door, and the stair up to the next deck, one way and then the other.
      block(faces, side * (w / 2 + 0.03), y + 0.15, z0 + 1.6, 0.08, 1.95, 0.85, '#7f8f94', { open: [] });
      if (k < 3) {
        const [low, high] = k % 2 ? [z0 + 1.2, z0 + 4.6] : [z0 + 5.4, z0 + 2];
        bar(faces, [side * (w / 2 + 0.55), y + 0.1, low], [side * (w / 2 + 0.55), y + h, high], 0.8, 0.14, '#bdbdb4');
      }
    }
    y += h + 0.16;
  }
  // The bridge: a low wall, a band of tall windows leaning out all round it, and its roof; the wings on both sides.
  const [front, back] = [-42.6, -49.6];
  const ring = (out, v) =>
    [
      [-7 - out, back],
      [-7 - out, front - 1.2 + out],
      [-5.4, front + out],
      [5.4, front + out],
      [7 + out, front - 1.2 + out],
      [7 + out, back],
    ].map(([x, z]) => [x, v, z]);
  const band = (low, high, color, glow = 0) =>
    low.forEach((p, i) => {
      const j = (i + 1) % low.length;
      const q = low[j];
      const out = [(p[0] + q[0]) / 2, 0, (p[2] + q[2]) / 2 - (front + back) / 2];
      faces.face(
        [
          [...p, 1, glow],
          [...q, 1, glow],
          [...high[j], 1, glow],
          [...high[i], 1, glow],
        ],
        out,
        color,
      );
    });
  band(ring(0, y), ring(0.05, y + 1), WHITE);
  band(ring(-0.05, y + 1), ring(0.28, y + 2.15), '#54686f', glowOf(0.35, 0.3));
  for (let i = -4; i <= 4; i++)
    bar(faces, [i * 1.3, y + 0.98, front + 0.02], [i * 1.3, y + 2.17, front + 0.33], 0.12, 0.08, WHITE);
  band(ring(0.32, y + 2.12), ring(0.4, y + 2.6), WHITE);
  faces.face(ring(0.4, y + 2.6), [0, 1, 0], '#d6d3c8');
  faces.face(ring(0.32, y + 2.12), [0, -1, 0], '#a9a89e');
  for (const side of [1, -1]) {
    // A wing: its floor, its breastwork, and the strut that holds it.
    faces.box([side > 0 ? 6.9 : -10.7, y - 0.16, front - 3], [side > 0 ? 10.7 : -6.9, y, front - 0.5], '#d6d3c8', {
      open: [],
    });
    for (const z of [front - 3, front - 0.55])
      block(faces, side * 8.8, y, z + 0.03, 3.8, 1.1, 0.08, WHITE, { open: [] });
    block(faces, side * 10.66, y, front - 1.75, 0.08, 1.1, 2.4, WHITE, { open: [] });
    bar(faces, [side * 7.1, y - 2.6, front - 1.7], [side * 10.2, y - 0.2, front - 1.7], 0.24, 0.3, WHITE);
    // The boat on its frame, bright orange, on the second deck.
    const [bx, by, bz] = [side * 8.6, deck + 6.3, -50.6];
    turnedAlong(
      faces,
      bx,
      by + 0.6,
      [
        [bz - 2.9, 0.1],
        [bz - 2.3, 0.72],
        [bz + 1.9, 0.86],
        [bz + 2.9, 0.1],
      ],
      7,
      ORANGE,
    );
    for (const dz of [-1.9, 1.7]) {
      bar(faces, [side * 7.9, deck + 5.7, bz + dz], [side * 8.2, by + 2.1, bz + dz], 0.16, 0.2, WHITE);
      bar(faces, [side * 8.2, by + 2.1, bz + dz], [side * 9, by + 1.9, bz + dz], 0.16, 0.16, WHITE);
    }
  }
  // The mast: a post with two yards, its turning beam, and a lamp.
  const roof = y + 2.6;
  bar(faces, [0, roof, back + 2], [0, roof + 6.4, back + 1.6], 0.42, 0.42, WHITE, { ends: true });
  for (const [up, wide] of [
    [2.6, 3.4],
    [4.6, 2.2],
  ])
    bar(faces, [-wide / 2, roof + up, back + 1.9], [wide / 2, roof + up, back + 1.9], 0.16, 0.16, WHITE, {
      ends: true,
    });
  block(faces, 0, roof + 3.1, back + 2.2, 2.6, 0.22, 0.24, DARK, { open: [] });
  block(faces, 3.8, roof, back + 3.2, 0.9, 1.2, 0.9, WHITE);
  // The funnel, leaning back, with its band and black top.
  const flue = [
    [deck + 2.8, 0, '#2f4b60'],
    [deck + 11.2, 0.35, LINE],
    [deck + 12.1, 0.4, '#2f4b60'],
    [deck + 13.4, 0.45, DARK],
    [deck + 14.3, 0.5, DARK],
  ];
  const loop = ([v, lean]) =>
    [
      [-1.7, -57.4],
      [-2.2, -56.4],
      [-2.2, -54.2],
      [-1.4, -53.3],
      [1.4, -53.3],
      [2.2, -54.2],
      [2.2, -56.4],
      [1.7, -57.4],
    ].map(([x, z]) => [x * (1 - lean * 0.12), v, z - lean]);
  for (let i = 0; i + 1 < flue.length; i++) {
    const [low, high] = [loop(flue[i]), loop(flue[i + 1])];
    low.forEach((p, k) => {
      const j = (k + 1) % 8;
      faces.face([p, low[j], high[j], high[k]], [p[0] + low[j][0], 0, p[2] + low[j][2] + 111], flue[i][2]);
    });
  }
  faces.face(loop(flue.at(-1)), [0, 1, 0], '#22272a');
  for (const x of [-0.7, 0.7]) block(faces, x, deck + 14.2, -56.2, 0.6, 0.9, 0.6, DARK);
}

/** A crane on deck at `z`: its post on the middle line, the cab on it, and its jib laid down forward to rest. */
function deckCrane(faces, deck, z, reach) {
  turnedPost(faces, 0, deck, z, 1.05, 5.4, WHITE);
  block(faces, 0, deck + 5.4, z, 3, 2.6, 3.2, '#d09a35', { open: [] });
  block(faces, 0, deck + 6.4, z + 1.62, 1.8, 1, 0.08, '#4a5b62', { open: [] });
  for (const x of [-1.05, 1.05]) {
    bar(faces, [x, deck + 6.6, z + 1.4], [x * 0.4, deck + 4.3, z + reach], 0.34, 0.6, '#d09a35', { ends: true });
    bar(faces, [x * 0.8, deck + 8, z - 0.6], [x * 0.8, deck + 9.7, z + 0.4], 0.22, 0.22, '#d09a35');
    bar(faces, [x * 0.8, deck + 9.7, z + 0.4], [x * 0.4, deck + 4.6, z + reach - 0.4], 0.07, 0.07, DARK);
  }
  for (let k = 1; k < 5; k++) {
    const t = k / 5;
    const w = lerp(1.05, 0.42, t);
    bar(
      faces,
      [-w, lerp(deck + 6.6, deck + 4.3, t), z + lerp(1.4, reach, t)],
      [w, lerp(deck + 6.6, deck + 4.3, t), z + lerp(1.4, reach, t)],
      0.18,
      0.24,
      '#d09a35',
    );
  }
}

/** An upright round post on `y`. */
function turnedPost(faces, x, y, z, r, high, color, sides = 8) {
  for (let k = 0; k < sides; k++) {
    const [a, b] = [(k / sides) * Math.PI * 2, ((k + 1) / sides) * Math.PI * 2];
    const at = (t, v) => [x + Math.cos(t) * r, y + v, z + Math.sin(t) * r];
    faces.face(
      [at(a, 0), at(b, 0), at(b, high), at(a, high)],
      [Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)],
      color,
    );
  }
}

/** The ship in the dry dock, as shapes to be put in its frame, a slice at a time: each with whether it is big enough for its shadow to be seen. */
export function* dockedShipShapes({ length, beam, depth }) {
  const random = createRandom(6121);
  const lines = linesOf({ length, beam, depth });
  const { end, skeg } = lines;
  const edge = z => depth + 2.5 * smoothstep(z, 38, 39.4);
  const tones = Array.from({ length: 97 }, () => 0.94 + random() * 0.11);
  const levels = [0, 0.4, 1.3, 3.2, WATER, WATER + 0.4, 8.7, depth];
  const stations = [1, 0.99, 0.965, 0.92, 0.84, 0.74, 0.62, 0.5, 0.46, 0.24, 0].map(bow => ({ bow }));
  for (let z = 12; z > AFTER; z -= 8) stations.push(z);
  stations.push(AFTER, -27, -34, -40, -45, skeg + 0.6, skeg - 0.05, skeg - 1, -end + 6, -end + 3, -end);
  const { geometry, rows } = skin(lines, {
    stations,
    levels,
    edge,
    plate(strake, z, side, i) {
      const tone = tones[(i * 7 + (strake + 2) * 13 + (side > 0 ? 0 : 41)) % 97];
      if (strake < 4) {
        // Here and there a plate has been burned off and laid anew, and has only its primer yet.
        const bare = strake >= 0 && strake < 3 && tone > 1.035;
        return toned(bare ? '#99574a' : BOOT, tone);
      }
      if (strake === 4) return LINE;
      // The painters are half way along the side.
      if (side > 0 && z > -4 && z < 20) return toned(strake === 5 ? '#8b979b' : '#7e8a8f', tone);
      return toned(SIDE, tone);
    },
  });
  yield [geometry, true];
  const faces = new Faces();
  // The flat of the stern over the rudder, and the deck: level but for the step up behind the bow.
  const last = rows.at(-1).slice(1);
  for (let j = 0; j + 1 < last.length; j++) {
    const [p, q] = [last[j], last[j + 1]];
    faces.face(
      [
        [-p.x, p.y, p.z],
        [p.x, p.y, p.z],
        [q.x, q.y, q.z],
        [-q.x, q.y, q.z],
      ],
      [0, 0, -1],
      j < 4 ? BOOT : j === 4 ? LINE : SIDE,
    );
  }
  const top = rows.map(row => row.at(-1));
  for (let i = 0; i + 1 < top.length; i++) {
    const [p, q] = [top[i], top[i + 1]];
    const [a, b] = [p, q].map(o => (o.z > 38.6 ? depth + 1.4 : depth));
    const inset = o => Math.max(0.05, o.x - 0.16);
    faces.face(
      [
        [-inset(p), a, p.z],
        [inset(p), a, p.z],
        [inset(q), b, q.z],
        [-inset(q), b, q.z],
      ],
      [0, 1, 0],
      toned(DECK, i % 2 ? 1 : 1.06),
    );
    // The inside of the bulwark round the bow, and the edge along its top.
    if (p.z > 38.6)
      for (const side of [1, -1]) {
        faces.face(
          [
            [side * inset(p), a, p.z],
            [side * inset(q), b, q.z],
            [side * inset(q), q.y, q.z],
            [side * inset(p), p.y, p.z],
          ],
          [-side, 0, -0.2],
          WHITE,
        );
        faces.face(
          [
            [side * p.x, p.y, p.z],
            [side * q.x, q.y, q.z],
            [side * inset(q), q.y, q.z],
            [side * inset(p), p.y, p.z],
          ],
          [0, 1, 0],
          LINE,
        );
      }
  }
  // Rails along the sides from the step to the house, and round the stern.
  for (const side of [1, -1])
    rail(
      faces,
      [37, 18, 0, -20, -34, -46, -end + 0.4].map(z => [side * (lines.half(depth, z) - 0.25), depth, z]),
      { every: 5 },
    );
  rail(
    faces,
    [-1, 1].map(side => [side * (lines.half(depth, -end) - 0.3), depth, -end + 0.4]),
  );
  yield [faces.geometry(), false];

  const gear = new Faces();
  // The bulb under the bow.
  turnedAlong(
    gear,
    0,
    2.5,
    [
      [end - 11, 1.9],
      [end - 7.5, 1.95],
      [end - 5, 1.6],
      [end - 3.6, 0.85],
      [end - 3.2, 0.1],
    ],
    9,
    BOOT,
  );
  sternGear(gear, lines);
  bilgeKeels(gear, lines, -17, 19, BOOT);
  for (const side of [1, -1]) {
    const beside = (y, z) => outAt(rows, y, z);
    const out = (y, z) => side * (beside(y, z) + 0.03);
    // The tunnel of the thruster at the bow, with bars over it; the grids where it takes in water; the zinc blocks near the propeller.
    const disc = (y, z, r, color, off) => {
      const slope = (beside(y, z + 0.5) - beside(y, z - 0.5)) * side;
      const rise = beside(y + 0.5, z) - beside(y - 0.5, z);
      gear.face(
        Array.from({ length: 10 }, (_, k) => {
          const a = (k / 10) * Math.PI * 2;
          return [
            out(y, z) + side * off + slope * Math.cos(a) * r + side * rise * Math.sin(a) * r,
            y + Math.sin(a) * r,
            z + Math.cos(a) * r,
          ];
        }),
        [side, 0, 0],
        color,
      );
    };
    disc(3.3, 42.5, 1.05, '#b9735f', 0.02);
    disc(3.3, 42.5, 0.82, '#2a2224', 0.05);
    for (const dy of [-0.35, 0, 0.35])
      bar(
        gear,
        [out(3.3 + dy, 41.7) + side * 0.1, 3.3 + dy, 41.7],
        [out(3.3 + dy, 43.3) + side * 0.1, 3.3 + dy, 43.3],
        0.06,
        0.08,
        '#9a5a4c',
      );
    for (const z of [-33, -35]) {
      const y = 4.4;
      bar(gear, [out(y, z - 0.7), y, z - 0.7], [out(y, z + 0.7), y, z + 0.7], 0.08, 0.9, '#5d2f2a', { ends: true });
    }
    for (let k = 0; k < 5; k++) {
      const [y, z] = [1.6 + (k % 2) * 1.6, skeg + 1.6 + k * 1.5];
      bar(gear, [out(y, z - 0.35), y, z - 0.35], [out(y, z + 0.35), y, z + 0.35], 0.12, 0.2, '#c9ccc8', { ends: true });
    }
    // The draught marks at the bow, amidships and at the stern: a ladder of short white strokes.
    for (const z of [43.6, -2, -44])
      for (let k = 0; k < 6; k++) {
        const y = 3.6 + k * 0.62;
        bar(gear, [out(y, z - 0.22), y, z - 0.22], [out(y, z + 0.22), y, z + 0.22], 0.05, 0.2, '#e8e4d8');
      }
    // The anchor drawn up in its pocket under the bow, the pocket's rim, and the holes for the lines.
    const [ay, az] = [9.6, 48.6];
    const lean = side * (beside(ay + 0.5, az) - beside(ay - 0.5, az));
    const on = (dy, dz) => [side * (beside(ay + dy, az + dz) + 0.14), ay + dy, az + dz];
    bar(gear, on(1, 0), on(-0.9, 0), 0.3, 0.34, DARK, { ends: true });
    bar(gear, on(-0.75, -0.85), on(-0.75, 0.85), 0.34, 0.4, DARK, { ends: true });
    for (const dz of [-0.8, 0.8]) bar(gear, on(-0.7, dz), on(0.15, dz * 1.1), 0.3, 0.24, DARK, { ends: true });
    disc(ay + 1.05, az, 0.42, '#1d2225', 0.06 + Math.abs(lean) * 0.02);
    for (const z of [44.5, 46.6])
      bar(
        gear,
        [out(depth + 1.7, z - 0.5), depth + 1.75, z - 0.5],
        [out(depth + 1.7, z + 0.5), depth + 1.75, z + 0.5],
        0.1,
        0.42,
        DARK,
      );
    // The name, in strokes of white: not to be read.
    for (let k = 0; k < 7; k++) {
      const z = 38.2 + k * 0.72;
      bar(gear, [out(10.3, z), 10.3, z], [out(10.3, z + 0.42), 10.3, z + 0.42], 0.05, k === 3 ? 0.12 : 0.62, '#e8e4d8');
    }
  }
  yield [gear.geometry(), false];

  const deck = new Faces();
  house(deck, depth, random);
  yield [deck.geometry(), true];
  const cargo = new Faces();
  // Hatches with their coamings and ribbed covers, a crane between each two.
  const hatches = [-30, -12.4, 5.2, 22.8];
  for (const [k, z] of hatches.entries()) {
    const [w, d] = [14, 11.6];
    block(cargo, 0, depth, z, w, 1.3, d, '#7f5445', {
      open: ['bottom', 'top'],
      shade: v => (v < depth + 0.1 ? 0.8 : 1),
    });
    block(cargo, 0, depth + 1.3, z, w + 0.5, 0.55, d + 0.5, '#5b7a66');
    for (let i = 0; i < 5; i++)
      block(cargo, 0, depth + 1.85, z + (i / 4 - 0.5) * (d - 0.9), w + 0.1, 0.16, 0.3, '#668672');
    if (k === 0 || k === 2) deckCrane(cargo, depth, z + 8.8, 16.4);
  }
  // Behind the bow: the winches, the bollards and a short mast.
  for (const x of [-2.6, 2.6]) {
    block(cargo, x, depth + 1.4, 46, 1.8, 0.9, 1.6, '#6f7f78');
    turnedAlong(
      deck,
      x,
      depth + 2.1,
      [
        [45.1, 0.6],
        [46.9, 0.6],
      ],
      7,
      DARK,
    );
    turnedPost(cargo, x * 1.8, depth + 1.4, 42.4, 0.2, 0.8, DARK, 6);
  }
  bar(cargo, [0, depth + 1.4, 50.5], [0, depth + 8.2, 50.5], 0.36, 0.36, WHITE, { ends: true });
  bar(cargo, [-1.1, depth + 6.6, 50.5], [1.1, depth + 6.6, 50.5], 0.14, 0.14, WHITE, { ends: true });
  // The painters' staging, hung over the side from the deck.
  for (const [z, y] of [
    [2, 7.4],
    [13.5, 8.9],
  ]) {
    const x = beam / 2 + 0.75;
    cargo.box([x - 0.5, y, z - 4.6], [x + 0.5, y + 0.14, z + 4.6], PLANK, { open: [] });
    for (const up of [0.6, 1.1])
      bar(cargo, [x + 0.45, y + up, z - 4.6], [x + 0.45, y + up, z + 4.6], 0.06, 0.06, SCAFFOLD);
    for (const dz of [-4.4, 0, 4.4])
      bar(cargo, [x + 0.45, y, z + dz], [x + 0.45, y + 1.1, z + dz], 0.07, 0.07, SCAFFOLD);
    for (const dz of [-4, 4]) {
      bar(cargo, [x, y + 0.1, z + dz], [x, depth + 1.2, z + dz], 0.05, 0.05, DARK);
      bar(cargo, [x + 0.1, depth + 1.2, z + dz], [x - 2.2, depth + 1.2, z + dz], 0.14, 0.18, STEEL, { ends: true });
      bar(cargo, [x - 2.1, depth, z + dz], [x - 2.1, depth + 1.2, z + dz], 0.14, 0.14, STEEL);
    }
    for (const dz of [-1.2, 0.4]) block(cargo, x, y + 0.14, z + dz, 0.4, 0.42, 0.4, dz < 0 ? SIDE : '#c9c3b2');
  }
  yield [cargo.geometry(), true];
}

/** How far aft the plates of each strake of the ship on the slipway have got, from the bottom up. */
const PLATED = [27, 27, 27, 20, 20, 13, 6, -1, -1];
/** Where its last bulkhead stands: aft of it nothing can be seen of the inside. */
const BULKHEAD = -7;

/** The ship on the slipway, as shapes to be put in its frame, a slice at a time. */
export function* buildingShipShapes({ length, beam, depth = 11 }) {
  const lines = linesOf({ length, beam, depth });
  const { end, skeg } = lines;
  const levels = [0, 0.4, 1.3, 3.2, 5, 7, 9, depth];
  const stations = [
    27,
    20,
    13,
    6,
    -1,
    BULKHEAD,
    -13,
    AFTER,
    -26,
    -32,
    -37,
    -41,
    skeg + 0.6,
    skeg - 0.05,
    skeg - 1,
    -end + 6,
    -end + 3,
    -end,
  ];
  // The blocks it was put together from, each in the primer of the day it was painted.
  const blocks = [PRIMER, GREY, '#a87560', '#7f8b8a', PRIMER, '#98877a'];
  const { geometry, rows } = skin(lines, {
    stations,
    levels,
    edge: () => depth,
    plate(strake, z, side, i) {
      if (z > PLATED[strake + 1]) return null;
      const own = blocks[(Math.floor((z + 60) / 14) + (strake > 3 ? 1 : 0) + (strake > 5 ? 2 : 0)) % blocks.length];
      return toned(own, 0.95 + ((i * 5 + strake * 3 + (side > 0 ? 1 : 0)) % 7) * 0.016);
    },
    inner: z => z > BULKHEAD,
  });
  yield geometry;

  const faces = new Faces();
  const last = rows.at(-1).slice(1);
  for (let j = 0; j + 1 < last.length; j++) {
    const [p, q] = [last[j], last[j + 1]];
    faces.face(
      [
        [-p.x, p.y, p.z],
        [p.x, p.y, p.z],
        [q.x, q.y, q.z],
        [-q.x, q.y, q.z],
      ],
      [0, 0, -1],
      j < 4 ? PRIMER : GREY,
    );
  }
  // The deck that is on, and the openings of the holds in it with their coamings.
  const top = rows.map(row => row.at(-1)).filter(p => p.z <= -1);
  for (let i = 0; i + 1 < top.length; i++) {
    const [p, q] = [top[i], top[i + 1]];
    faces.face(
      [
        [-p.x, depth, p.z],
        [p.x, depth, p.z],
        [q.x, depth, q.z],
        [-q.x, depth, q.z],
      ],
      [0, 1, 0],
      toned(PRIMER, i % 2 ? 0.94 : 1.03),
    );
  }
  for (const z of [-14, -31]) {
    block(faces, 0, depth, z, 11, 1.2, 12, GREY, { open: ['bottom', 'top'] });
    faces.face(
      [
        [-5.4, depth + 0.02, z - 5.9],
        [5.4, depth + 0.02, z - 5.9],
        [5.4, depth + 0.02, z + 5.9],
        [-5.4, depth + 0.02, z + 5.9],
      ],
      [0, 1, 0],
      '#3a2f2c',
    );
    for (const side of [1, -1])
      for (let k = 0; k < 5; k++) block(faces, side * 5.6, depth, z - 5 + k * 2.5, 0.35, 1.1, 0.14, GREY);
  }
  // The welds between the blocks: a dark seam all round.
  for (const z of [13, -1, -13, -26, -41])
    for (const side of [1, -1])
      for (let j = 0; j + 1 < levels.length; j++) {
        if (z + 1 > PLATED[j + 1]) continue;
        const [a, b] = [levels[j], levels[j + 1]].map(level => lines.height(level, z));
        bar(
          faces,
          [side * (lines.half(a, z) + 0.01), a, z],
          [side * (lines.half(b, z) + 0.01), b, z],
          0.05,
          0.2,
          '#5f4a40',
        );
      }
  sternGear(faces, lines, { rudder: GREY });
  bilgeKeels(faces, lines, -17, 12, PRIMER);
  yield faces.geometry();

  // The bulkhead across the ship, with its stiffeners, seen from the bow; and the floor of the holds over the double bottom.
  const bones = new Faces();
  const wall = levels.slice(2).map(y => [lines.half(y, BULKHEAD) - 0.15, y]);
  for (let j = 0; j + 1 < wall.length; j++) {
    const [[x0, y0], [x1, y1]] = [wall[j], wall[j + 1]];
    bones.face(
      [
        [-x0, y0, BULKHEAD],
        [x0, y0, BULKHEAD],
        [x1, y1, BULKHEAD],
        [-x1, y1, BULKHEAD],
      ],
      [0, 0, 1],
      toned(GREY, 0.9),
    );
  }
  for (let x = -7.5; x <= 7.5; x += 2.5)
    block(bones, x, 1.4, BULKHEAD + 0.2, 0.16, depth - 1.4, 0.4, toned(GREY, 1.05));
  for (const y of [4.5, 7.8])
    block(bones, 0, y, BULKHEAD + 0.25, beam - 1.2, 0.16, 0.5, toned(GREY, 1.05), { open: [] });
  const LOW = 1.45;
  const floorTo = 33;
  for (let z = BULKHEAD; z < floorTo - 0.1; z += 8) {
    const [a, b] = [z, Math.min(floorTo, z + 8)];
    const [p, q] = [lines.half(LOW, a) - 0.1, lines.half(LOW, b) - 0.1];
    const four = [
      [-p, LOW, a],
      [p, LOW, a],
      [q, LOW, b],
      [-q, LOW, b],
    ];
    bones.face(four, [0, 1, 0], toned(PRIMER, 0.96));
    bones.face(four, [0, -1, 0], toned(PRIMER, 0.6));
  }
  yield bones.geometry();

  // The frames: up both sides a web with its inner edge, across the bottom a floor with holes for a man to creep through, over the top a beam.
  const heights = [1.3, 2.2, 3.4, 5, 7, 9, depth];
  const thick = 0.2;
  for (let z = BULKHEAD + 2.6, n = 0; z < end - 2.6; z += 2.6, n++) {
    const ribs = new Faces();
    const color = n % 4 === 3 ? toned(PRIMER, 1.12) : toned(PRIMER, 0.96 + (n % 3) * 0.03);
    const web = 0.62;
    const reach = heights
      .map(y => lines.half(y, z))
      .map((x, k) => (z < lines.front(heights[k]) - 0.2 ? x - 0.06 : null));
    for (const side of [1, -1])
      for (let k = 0; k + 1 < heights.length; k++) {
        if (reach[k] === null || reach[k + 1] === null) continue;
        const [x0, x1] = [reach[k], reach[k + 1]];
        const [i0, i1] = [Math.max(0.08, x0 - web), Math.max(0.08, x1 - web)];
        const [y0, y1] = [heights[k], heights[k + 1]];
        for (const way of [1, -1]) {
          const at = z + (way * thick) / 2;
          ribs.face(
            [
              [side * x0, y0, at],
              [side * i0, y0, at],
              [side * i1, y1, at],
              [side * x1, y1, at],
            ],
            [0, 0, way],
            color,
          );
        }
        // The outer edge of a frame is only seen where no plate is on it.
        for (const [a, b, way] of [
          [i0, i1, -1],
          [x0, x1, 1],
        ])
          if (way < 0 || z > PLATED[Math.min(8, k + 3)])
            ribs.face(
              [
                [side * a, y0, z - thick],
                [side * a, y0, z + thick],
                [side * b, y1, z + thick],
                [side * b, y1, z - thick],
              ],
              [side * way, 0, 0],
              toned(color, way < 0 ? 1.12 : 1.05),
            );
      }
    if (z < lines.front(0) - 0.4) {
      const outline = [0, 0.4, 1.3].map(y => [Math.max(0.2, lines.half(y, z) - 0.06), y]);
      for (const way of [1, -1])
        for (let k = 0; k < 2; k++) {
          const [[x0, y0], [x1, y1]] = [outline[k], outline[k + 1]];
          ribs.face(
            [
              [-x0, y0, z + way * 0.08],
              [x0, y0, z + way * 0.08],
              [x1, y1, z + way * 0.08],
              [-x1, y1, z + way * 0.08],
            ],
            [0, 0, way],
            color,
          );
        }
      if (z > 27)
        for (const x of [-0.62, -0.3, 0.3, 0.62])
          for (const way of [1, -1]) {
            const wide = outline[0][0];
            if (wide < 3) continue;
            ribs.face(
              Array.from({ length: 6 }, (_, k) => [
                x * wide + Math.cos((k / 3) * Math.PI) * 0.42,
                0.68 + Math.sin((k / 3) * Math.PI) * 0.34,
                z + way * 0.1,
              ]),
              [0, 0, way],
              '#3f2a24',
            );
          }
    }
    // A beam under the deck to be, on each other frame.
    if (n % 2 === 0 && z > 0 && reach.at(-1) !== null) {
      const x = reach.at(-1) - 0.3;
      bar(ribs, [-x, depth - 0.25, z], [x, depth - 0.25, z], 0.24, 0.46, toned(color, 1.06));
    }
    yield ribs.geometry();
  }
  const long = new Faces();
  // Along them: the keel plate, the side girders, and the stem's bar with its breasthooks.
  for (const y of [3.4, 6, 8.4, depth - 0.1])
    for (const side of [1, -1]) {
      let previous = null;
      for (let z = 6; z <= end; z += 5.2) {
        const at = Math.min(z, lines.front(y) - 0.2);
        const p = [side * Math.max(0.1, lines.half(y, at) - 0.34), y, at];
        if (previous && previous[2] < at - 0.1) bar(long, previous, p, 0.5, 0.14, toned(PRIMER, 1.1));
        previous = p;
      }
    }
  bar(long, [0, 0.12, 26], [0, 0.12, lines.front(0) - 0.4], 0.9, 0.24, toned(PRIMER, 0.9), { ends: true });
  bar(long, [0, 0.8, 26], [0, 0.8, lines.front(0) - 1], 0.18, 1.3, toned(PRIMER, 1.02), { ends: true });
  const stem = [0, 2.4, WATER, 8.6, depth].map(y => [0, y, lines.front(y)]);
  for (let k = 0; k + 1 < stem.length; k++)
    bar(long, stem[k], stem[k + 1], 0.34, 0.6, toned(PRIMER, 1.12), { ends: true });
  yield long.geometry();
}

/** The staging along both sides of the ship on the slipway, `out` from its middle line, from `from` to `to`: two rows of poles down to the ground (`ground(z)` in the ship's frame), floors of planks, rails, braces, and a stair. */
export function* stagingShape(out, from, to, ground) {
  const faces = new Faces();
  const [inner, floors] = [out - 1.15, [3.1, 6.3, 9.5]];
  const bays = Math.round((to - from) / 4);
  for (const side of [1, -1]) {
    for (let k = 0; k <= bays; k++) {
      const z = lerp(from, to, k / bays);
      for (const x of [inner, out])
        bar(faces, [side * x, ground(z), z], [side * x, floors[2] + (x === out ? 1.2 : 0), z], 0.13, 0.13, SCAFFOLD);
      block(faces, side * (out - 0.55), ground(z) - 0.03, z, 1.7, 0.14, 0.5, '#8a6a48');
      for (const y of floors)
        bar(faces, [side * (inner - 0.2), y - 0.12, z], [side * (out + 0.2), y - 0.12, z], 0.1, 0.1, SCAFFOLD);
      // Braces across every third bay.
      if (k % 3 === 0 && k < bays)
        for (let f = 0; f < 3; f++) {
          const low = f ? floors[f - 1] : ground(z);
          bar(
            faces,
            [side * (out + 0.08), low, z],
            [side * (out + 0.08), floors[f], lerp(from, to, (k + 1) / bays)],
            0.08,
            0.08,
            SCAFFOLD,
          );
        }
    }
    for (const [f, y] of floors.entries()) {
      // The planks lie end to end, each length with its own wear.
      for (let k = 0; k < bays; k += 2) {
        const [a, b] = [lerp(from, to, k / bays), lerp(from, to, Math.min(bays, k + 2) / bays)];
        faces.box(
          [side > 0 ? inner : -out, y, a + 0.03],
          [side > 0 ? out : -inner, y + 0.1, b - 0.03],
          toned(PLANK, 0.92 + ((k * 3 + f * 5) % 7) * 0.03),
          { open: [] },
        );
      }
      for (const up of [0.6, 1.15])
        bar(faces, [side * out, y + up, from], [side * out, y + up, to], 0.07, 0.07, SCAFFOLD);
      bar(faces, [side * (out + 0.02), y + 0.2, from], [side * (out + 0.02), y + 0.2, to], 0.05, 0.22, '#c9a765');
    }
    // Lamps over the top floor and on the ground, for those who work late.
    for (let k = 1; k < bays; k += 4) {
      const z = lerp(from, to, k / bays);
      bar(faces, [side * out, floors[2] + 1.1, z], [side * out, floors[2] + 2.3, z], 0.08, 0.08, SCAFFOLD);
      block(faces, side * (out + 0.1), floors[2] + 2.2, z, 0.5, 0.2, 0.7, '#f1e8cc', {
        open: [],
        glow: glowOf(1, 0.2),
      });
    }
    // The stairs, one flight over the other at the forward end.
    for (const [f, y] of floors.entries()) {
      const low = f ? floors[f - 1] : ground(to);
      const [a, b] = f % 2 ? [to - 3.8, to - 0.4] : [to - 0.4, to - 3.8];
      bar(faces, [side * (out - 0.5), low, a], [side * (out - 0.5), y, b], 0.7, 0.12, '#b9bdbb');
    }
  }
  return faces.geometry();
}

/** Blocks of timber under the ship on the slipway: `places` are [x, z] in its frame, each from `ground(z)` up to the bottom. */
export function cribShape(places, ground) {
  const faces = new Faces();
  for (const [x, z] of places) {
    const low = ground(z) - 0.1;
    const rows = Math.max(2, Math.round(-low / 0.42));
    for (let k = 0; k < rows; k++) {
      const [a, b] = [lerp(low, 0, k / rows), lerp(low, 0, (k + 1) / rows)];
      const [w, d] = k % 2 ? [2, 1.3] : [1.5, 2.1];
      faces.box([x - w / 2, a, z - d / 2], [x + w / 2, b, z + d / 2], k % 2 ? '#8a6a48' : '#9b7a54', {
        open: k ? [] : ['bottom'],
      });
    }
  }
  return faces.geometry();
}
