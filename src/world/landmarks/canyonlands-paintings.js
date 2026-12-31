// What somebody painted under an overhang by the wash a very long time ago: tall figures with broad shoulders and no arms
// that stand in a row like a family, bighorn walking in a line with a hunter behind them, a spiral, a snake, and hands, left
// where people laid them on the rock. In iron red, ochre and white clay, worn thin in places. And the spiral pecked into the slot's
// wall that the light comes to at noon.
//
// All of it is drawn flat, in metres across and up from the middle of the picture's foot, and laid on the rock by whoever builds that:
// `onto(u, v)` gives the place [x, y, z] on the rock that a point of the picture lies at.
import * as THREE from 'three';
import { createRandom, valueNoise } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';

const RED = '#7d2f22';
const OCHRE = '#b9762f';
const CLAY = '#eadfca';
const PECKED = '#e2a57e';

const turned = (points, turn, scale = 1, [u, v] = [0, 0], flip = 1) => {
  const [c, s] = [Math.cos(turn) * scale, Math.sin(turn) * scale];
  return points.map(([x, y]) => [u + x * flip * c - y * s, v + x * flip * s + y * c]);
};

/** An open hand, its fingers up, about 0.2 across: round the outline from the wrist. */
const HAND = [
  [-0.032, -0.095],
  [-0.05, -0.03],
  [-0.095, 0.012],
  [-0.1, 0.034],
  [-0.082, 0.036],
  [-0.046, 0.012],
  [-0.05, 0.088],
  [-0.044, 0.1],
  [-0.031, 0.094],
  [-0.022, 0.032],
  [-0.015, 0.108],
  [-0.006, 0.12],
  [0.006, 0.112],
  [0.008, 0.034],
  [0.024, 0.098],
  [0.034, 0.107],
  [0.044, 0.096],
  [0.034, 0.024],
  [0.06, 0.066],
  [0.072, 0.07],
  [0.076, 0.058],
  [0.052, -0.02],
  [0.034, -0.095],
];

/** A bighorn as they drew them: a boat of a body, thin legs, a small head under one sweeping horn. It walks to the right, 0.6 long. */
const SHEEP = [
  [
    [-0.3, 0.3],
    [-0.24, 0.36],
    [0.0, 0.33],
    [0.16, 0.36],
    [0.24, 0.45],
    [0.3, 0.46],
    [0.37, 0.41],
    [0.36, 0.38],
    [0.28, 0.385],
    [0.22, 0.27],
    [0.12, 0.2],
    [-0.12, 0.19],
    [-0.25, 0.23],
  ],
  [
    [-0.24, 0.25],
    [-0.2, 0.24],
    [-0.225, 0.0],
    [-0.255, 0.0],
  ],
  [
    [-0.17, 0.22],
    [-0.13, 0.21],
    [-0.115, 0.01],
    [-0.145, 0.01],
  ],
  [
    [0.08, 0.22],
    [0.12, 0.22],
    [0.115, 0.0],
    [0.085, 0.0],
  ],
  [
    [0.15, 0.24],
    [0.19, 0.26],
    [0.225, 0.03],
    [0.195, 0.02],
  ],
  [
    [0.26, 0.45],
    [0.29, 0.455],
    [0.27, 0.545],
    [0.2, 0.585],
    [0.12, 0.56],
    [0.075, 0.49],
    [0.1, 0.49],
    [0.14, 0.535],
    [0.2, 0.555],
    [0.25, 0.525],
  ],
];

/** A hunter with his bow drawn, 0.5 high. */
const HUNTER = [
  [
    [-0.03, 0.22],
    [-0.05, 0.38],
    [0.05, 0.38],
    [0.03, 0.22],
  ],
  [
    [-0.03, 0.39],
    [-0.035, 0.44],
    [0.0, 0.47],
    [0.035, 0.44],
    [0.03, 0.39],
  ],
  [
    [-0.03, 0.23],
    [0.0, 0.23],
    [-0.05, 0.1],
    [-0.1, 0.0],
    [-0.13, 0.0],
    [-0.08, 0.12],
  ],
  [
    [0.0, 0.23],
    [0.03, 0.23],
    [0.07, 0.12],
    [0.1, 0.0],
    [0.07, 0.0],
    [0.04, 0.11],
  ],
  [
    [0.03, 0.36],
    [0.04, 0.335],
    [0.2, 0.33],
    [0.2, 0.35],
  ],
  [
    [0.17, 0.52],
    [0.19, 0.52],
    [0.25, 0.42],
    [0.26, 0.34],
    [0.25, 0.26],
    [0.19, 0.16],
    [0.17, 0.16],
    [0.225, 0.26],
    [0.24, 0.34],
    [0.225, 0.42],
  ],
];

/** A band `wide` across along a line of points. */
function band(points, wide) {
  const [left, right] = [[], []];
  points.forEach(([u, v], i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
    const [du, dv] = [b[0] - a[0], b[1] - a[1]];
    const long = Math.hypot(du, dv) || 1;
    const half = typeof wide === 'function' ? wide(i / (points.length - 1)) / 2 : wide / 2;
    left.push([u - (dv / long) * half, v + (du / long) * half]);
    right.push([u + (dv / long) * half, v - (du / long) * half]);
  });
  return [...left, ...right.reverse()];
}

const spiral = (turns, reach, steps) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const a = t * turns * Math.PI * 2;
    return [Math.cos(a) * reach * (0.06 + 0.94 * t), Math.sin(a) * reach * (0.06 + 0.94 * t)];
  });

/** One of the tall figures: broad shoulders, a body that runs down to a point, a small head with two eyes or a crown. */
function figure(u, v, tall, wide, color, crown, eyes) {
  const [w, h] = [wide / 2, tall];
  const parts = [
    [
      [
        [-w * 0.24, h * 0.8],
        [-w * 0.3, h * 0.9],
        [-w * 0.2, h],
        [w * 0.2, h],
        [w * 0.3, h * 0.9],
        [w * 0.24, h * 0.8],
      ],
      color,
    ],
    [
      [
        [-w * 0.2, h * 0.805],
        [w * 0.2, h * 0.805],
        [w * 0.92, h * 0.745],
        [w, h * 0.68],
        [w * 0.8, h * 0.4],
        [w * 0.36, 0],
        [-w * 0.36, 0],
        [-w * 0.8, h * 0.4],
        [-w, h * 0.68],
        [-w * 0.92, h * 0.745],
      ],
      color,
    ],
  ];
  if (crown)
    for (const k of [-1, 0, 1])
      parts.push([
        [
          [k * w * 0.16 - 0.012, h * 1.0],
          [k * w * 0.16 + 0.012, h * 1.0],
          [k * w * 0.3 + 0.008, h * 1.1],
          [k * w * 0.3 - 0.008, h * 1.1],
        ],
        color,
      ]);
  if (eyes)
    for (const k of [-1, 1])
      parts.push([
        [
          [k * w * 0.1 - 0.013, h * 0.905],
          [k * w * 0.1, h * 0.922],
          [k * w * 0.1 + 0.013, h * 0.905],
          [k * w * 0.1, h * 0.888],
        ],
        CLAY,
        1,
      ]);
  // Lines of white on the chest of some.
  if (eyes)
    for (const k of [-1, 0, 1])
      parts.push([
        [
          [k * w * 0.32 - 0.011, h * 0.7],
          [k * w * 0.32 + 0.011, h * 0.7],
          [k * w * 0.24 + 0.009, h * 0.34],
          [k * w * 0.24 - 0.009, h * 0.34],
        ],
        CLAY,
        1,
      ]);
  return parts.map(([points, tone, over = 0]) => [points.map(([x, y]) => [x + u, y + v]), tone, over]);
}

/** Everything on the painted wall: [outline, colour, how many layers of paint are under it], about 6.6 m long and 2.4 high. */
function mural() {
  const random = createRandom(977);
  const all = [];
  for (const [u, tall, wide, crown, eyes] of [
    [-1.25, 1.5, 0.5, true, true],
    [-0.62, 1.86, 0.6, false, true],
    [0.1, 2.06, 0.66, true, true],
    [0.78, 1.7, 0.54, false, false],
    [1.3, 1.24, 0.4, false, true],
    [1.68, 0.86, 0.3, false, false],
  ]) {
    all.push(...figure(u, 0.32 + random() * 0.06, tall, wide, RED, crown, eyes));
  }
  [
    [2.35, 1.42, 1],
    [3.0, 1.52, 1.12],
    [2.62, 0.86, 0.85],
    [3.2, 0.92, 0.72],
  ].forEach(([u, v, size], k) => {
    for (const part of SHEEP) all.push([turned(part, 0.06 - 0.03 * k, size, [u, v]), k === 2 ? OCHRE : RED, 0]);
  });
  for (const part of HUNTER) all.push([turned(part, 0, 1.05, [1.98, 1.42]), OCHRE, 0]);
  all.push([band(spiral(3.2, 0.36, 46), 0.042), OCHRE, 0]);
  const last = all.at(-1);
  last[0] = last[0].map(([u, v]) => [u - 2.35, v + 1.95]);
  // The snake along the foot of it all.
  all.push([
    band(
      Array.from({ length: 27 }, (_, i) => [-3.1 + i * 0.075, 0.42 + 0.075 * Math.sin(i * 1.05)]),
      t => 0.055 * (1 - 0.7 * t),
    ),
    CLAY,
    0,
  ]);
  // Hands: a drift of them on the left, high and low, a few small ones among them, and two by themselves.
  for (let k = 0; k < 17; k++) {
    const [u, v] = [-3.05 + 1.45 * random(), 0.75 + 0.85 * random() + (k % 5 === 0 ? 0.5 : 0)];
    const size = (k % 4 === 0 ? 0.72 : 1) * (1.05 + random() * 0.2);
    if (Math.hypot(u + 2.35, v - 1.95) < 0.5 || u > -1.65) continue;
    all.push([
      turned(HAND, (random() - 0.5) * 0.7, size, [u, v], random() < 0.5 ? -1 : 1),
      [CLAY, RED, CLAY, OCHRE][k % 4],
      0,
    ]);
  }
  all.push([turned(HAND, 0.1, 1.1, [0.52, 2.35]), CLAY, 0], [turned(HAND, -0.2, 0.7, [0.75, 2.28], -1), CLAY, 0]);
  // Rows of dots, somebody's count.
  for (let k = 0; k < 13; k++)
    all.push([
      Array.from({ length: 6 }, (_, i) => [
        2.25 + k * 0.085 + 0.022 * Math.cos(i),
        2.18 + 0.02 * Math.sin(k) + 0.022 * Math.sin(i),
      ]),
      RED,
      0,
    ]);
  return all;
}

/** Lays outlines on the rock: each filled, a finger's breadth off it, its paint worn thin in patches so that the `rock` shows through. */
function* laySlices(outlines, onto, rock, lift) {
  const [positions, colors, normals] = [[], [], []];
  const [tone, under] = [new THREE.Color(), new THREE.Color(rock)];
  const [a, b, c, out] = [0, 0, 0, 0].map(() => new THREE.Vector3());
  for (const [k, [outline, color, over]] of outlines.entries()) {
    if (k % 8 === 7) yield 'pictures';
    const points = outline.map(([u, v]) => new THREE.Vector2(u, v));
    if (THREE.ShapeUtils.area(points) < 0) points.reverse();
    for (const face of THREE.ShapeUtils.triangulateShape(points, [])) {
      const flat = face.map(i => points[i]);
      [a, b, c].forEach((spot, k) => spot.fromArray(onto(flat[k].x, flat[k].y)));
      out.subVectors(b, a).cross(c.clone().sub(a)).normalize();
      [a, b, c].forEach((spot, k) => {
        spot.addScaledVector(out, lift * (1 + over * 0.6));
        positions.push(spot.x, spot.y, spot.z);
        normals.push(out.x, out.y, out.z);
        const worn = valueNoise(flat[k].x * 2.6 + 3, flat[k].y * 2.6, 6201);
        tone.set(color).lerp(under, 0.12 + 0.5 * Math.max(0, worn - 0.45));
        colors.push(tone.r, tone.g, tone.b);
      });
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  return geometry;
}

const flatWall = (u, v) => [u, v, 0];

/** The painted wall's picture. `onto` lays it on the rock, whose colour is `rock`; without it it is flat, facing along +Z. */
export const muralGeometry = (onto, rock) => runToEnd(muralSlices(onto, rock));
/** The same, a slice at a time (see core/slices.js). */
export const muralSlices = (onto = flatWall, rock = '#c2643f') => laySlices(mural(), onto, rock, 0.02);

/** The noon spiral, 0.9 m across about its middle, pecked through the dark skin of the rock to the pale stone under it. */
export const spiralGeometry = (onto = flatWall, rock = '#b4553a') =>
  runToEnd(laySlices([[band(spiral(4.2, 0.45, 64), 0.036), PECKED, 0]], onto, rock, 0.015));
