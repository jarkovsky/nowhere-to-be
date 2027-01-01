// What lies on the ground of the harbour (see HARBOUR in layout.js) and is flat, all in one mesh: the quays'
// concrete in bays with a joint between each two, some of them laid anew and some worn; mended strips of tarmac,
// drains and covers; the painted lines round the stacks of containers, along the apron and before
// the ferry; two sets of rails sunk in the ground, where goods trains once came; oil where lorries stand
// and the marks of tyres; and grass in the cracks where nobody drives. And up the slope the
// lawns round the town's houses, the flags of their paths, and the long grass that grows by the
// road. Nothing here is solid, or stands up to any height but the blades of grass.
import * as THREE from 'three';
import { clamp, createRandom, lerp, valueNoise } from '../../core/math.js';
import { localFrame } from '../build.js';
import { groundMaterial } from '../detail.js';
import { groundColorAt, groundColors } from '../groundcolor.js';
import { HARBOUR, SEA } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PORT_GARDENS, PORT_KINDS } from '../townground.js';

/** The side of a bay of concrete, and how far over the ground each kind of thing lies: none may flicker with what is under it. */
const BAY = 8;
const LIFT = { bay: 0.018, patch: 0.026, joint: 0.034, paint: 0.046 };
const PAINT = { white: '#d5d2c5', yellow: '#cda545' };
const FLAGS = ['#a9a292', '#b5ae9d', '#9c9686'];

const tone = new THREE.Color();
const other = new THREE.Color();

/** The way up of level ground, and of the ground as it is drawn at (x, z), whose light goes over from facet to facet. */
const LEVEL = () => [0, 1, 0];
const SLOPE = (x, z) => {
  const reach = 4;
  const [nx, nz] = [
    (terrainHeight(x - reach, z) - terrainHeight(x + reach, z)) / (2 * reach),
    (terrainHeight(x, z - reach) - terrainHeight(x, z + reach)) / (2 * reach),
  ];
  const size = Math.hypot(nx, 1, nz);
  return [nx / size, 1 / size, nz / size];
};

/** Flat shapes, each corner with its own colour, all facing up. */
class Sheet {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.colors = [];
    this.ground = groundColors();
  }

  /** The ground's own colour at (x, z), `amount` as light, as [r, g, b]. */
  under(x, z, amount = 1) {
    groundColorAt(this.ground, x, z, tone);
    return [tone.r * amount, tone.g * amount, tone.b * amount];
  }

  /** A triangle of corners [x, y, z, r, g, b], turned to face up; lit as level ground is, or with a `normal` for each corner. */
  triangle(a, b, c, normal = LEVEL) {
    const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    for (const [x, y, z, ...color] of up >= 0 ? [a, b, c] : [a, c, b]) {
      this.positions.push(x, y, z);
      this.normals.push(...normal(x, z));
      this.colors.push(...color);
    }
  }

  /** A patch with its corners [x, z] in order round it at height `y`, in one colour or as `color(x, z)` says. */
  patch(corners, y, color) {
    const own =
      typeof color === 'function'
        ? color
        : (tone.set(color),
          (
            c => () =>
              c
          )([tone.r, tone.g, tone.b]));
    const at = corners.map(([x, z]) => [x, y, z, ...own(x, z)]);
    for (let k = 1; k + 1 < at.length; k++) this.triangle(at[0], at[k], at[k + 1]);
  }

  /** A strip `wide` from (ax, az) to (bx, bz). */
  strip(ax, az, bx, bz, wide, y, color) {
    const long = Math.hypot(bx - ax, bz - az);
    const [nx, nz] = [((bz - az) / long) * (wide / 2), (-(bx - ax) / long) * (wide / 2)];
    this.patch(
      [
        [ax + nx, az + nz],
        [bx + nx, bz + nz],
        [bx - nx, bz - nz],
        [ax - nx, az - nz],
      ],
      // One that runs the other way lies a hair higher, so that two do not flicker where they cross.
      Math.abs(bx - ax) > Math.abs(bz - az) ? y + 0.004 : y,
      color,
    );
  }

  mesh() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    const mesh = new THREE.Mesh(
      geometry,
      groundMaterial({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    );
    mesh.receiveShadow = true;
    return mesh;
  }
}

/** True on the level concrete of the quays, `margin` in from the dry dock and the slipway, which are cut into it. */
function onQuay(x, z, margin = 0.6) {
  const { dock, slipway } = HARBOUR;
  if (!HARBOUR.onFlat(x, z) || dock.within(x, z, margin)) return false;
  if (x > slipway.x0 - margin && z > slipway.z0 - margin && z < slipway.z1 + margin) return false;
  return Math.abs(terrainHeight(x, z) - SEA.quay) < 0.02;
}

/** What stands on the quays and hides the ground under it, as [x0, x1, z0, z1]. */
const STANDING = [
  ...[
    ...HARBOUR.town.warehouses,
    ...HARBOUR.town.sheds,
    ...HARBOUR.workshops,
    HARBOUR.fish.market,
    ...HARBOUR.containers.stacks,
  ],
].map(({ x, z, halfX, halfZ }) => [x - halfX + 0.5, x + halfX - 0.5, z - halfZ + 0.5, z + halfZ - 0.5]);
/** And the row of merchants' houses, which stands aslant: its frame, and how far it goes to either side and before and behind. */
const ROW = HARBOUR.town.row;
const ROW_HALF = PORT_KINDS.wharf.halfZ;
const hidden = (x, z) => {
  const [dx, dz] = [x - ROW.x, z - ROW.z];
  const [along, out] = [
    dx * Math.cos(ROW.rotation) - dz * Math.sin(ROW.rotation),
    dx * Math.sin(ROW.rotation) + dz * Math.cos(ROW.rotation),
  ];
  if (Math.abs(along) < ROW.half - 2 && Math.abs(out) < ROW_HALF) return true;
  return STANDING.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
};

/** The bays: a joint along each side, and here and there a bay lighter or darker than the rest. */
function* bays(sheet, random) {
  const [x0, x1, z0, z1] = [1008, HARBOUR.front, -422, 352];
  const [columns, rows] = [Math.floor((x1 - x0) / BAY), Math.floor((z1 - z0) / BAY)];
  const [lineX, lineZ] = [i => x1 - 3.4 - i * BAY, j => z0 + 5 + j * BAY];
  const y = SEA.quay;
  // Along each line, as long as the ground under it is quay.
  const line = (at, count) => {
    let from = null;
    for (let k = 0; k <= count; k++) {
      const [a, b] = [at(k), at(k + 1)];
      const clear = k < count && [0.02, 0.5, 0.98].every(t => onQuay(lerp(a[0], b[0], t), lerp(a[1], b[1], t)));
      if (clear) from ??= a;
      else if (from) {
        sheet.strip(...from, ...a, 0.11, y + LIFT.joint, (x, z) => sheet.under(x, z, 0.66));
        from = null;
      }
    }
  };
  for (let i = 0; i <= columns; i++) line(k => [lineX(i), lineZ(k)], rows);
  yield 'joints';
  for (let j = 0; j <= rows; j++) line(k => [lineX(k), lineZ(j)], columns);
  yield 'joints';
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < rows; j++) {
      const [pick, how] = [random(), random()];
      if (pick > 0.36) continue;
      const [a, b, c, d] = [lineX(i + 1) + 0.05, lineX(i) - 0.05, lineZ(j) + 0.05, lineZ(j + 1) - 0.05];
      const corners = [
        [a, c],
        [b, c],
        [b, d],
        [a, d],
      ];
      if (corners.some(p => !onQuay(...p)) || corners.every(p => hidden(...p))) continue;
      const amount = pick < 0.06 ? 1.1 : 0.85 + how * 0.09;
      const warm = pick < 0.06 ? 1 : 0.985;
      sheet.patch(corners, y + LIFT.bay, (x, z) => {
        const [r, g, bl] = sheet.under(x, z, amount);
        return [r, g, bl * warm];
      });
    }
    if (i % 10 === 9) yield 'bays';
  }
}

/** Tarmac where the concrete was dug up and mended, drains along the lanes, and covers. */
function mended(sheet, random) {
  const y = SEA.quay + LIFT.patch;
  const patches = [];
  for (let tries = 0; patches.length < 26 && tries < 400; tries++) {
    const [x, z] = [lerp(1012, HARBOUR.front - 4, random()), lerp(-416, 346, random())];
    const long = random() < 0.4;
    const [w, d] = long ? [1.1 + random() * 0.5, 9 + random() * 12] : [2.4 + random() * 3, 2 + random() * 3];
    const [halfX, halfZ] = random() < 0.5 ? [w / 2, d / 2] : [d / 2, w / 2];
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([a, b]) => [x + a * halfX, z + b * halfZ]);
    if (corners.some(p => !onQuay(...p, 2) || hidden(...p))) continue;
    if (patches.some(p => Math.hypot(p[0] - x, p[1] - z) < 26)) continue;
    patches.push([x, z]);
    const dark = 0.62 + random() * 0.12;
    // Sealed round its edge, a little out of true.
    const loose = corners.map(([px, pz]) => [px + (random() - 0.5) * 0.24, pz + (random() - 0.5) * 0.24]);
    const grown = loose.map(([px, pz]) => [px + Math.sign(px - x) * 0.09, pz + Math.sign(pz - z) * 0.09]);
    sheet.patch(grown, y - 0.004, (px, pz) => sheet.under(px, pz, dark * 0.72));
    sheet.patch(loose, y + 0.004, (px, pz) => sheet.under(px, pz, dark));
  }
  // A channel along the back of the apron and one along the fish quay, with a grating every so often.
  for (const [x, from, to] of [
    [HARBOUR.front - 37.5, -232, 58],
    [HARBOUR.fishFront - 6.5, 70, 252],
    [HARBOUR.front - 9.5, -298, -244],
  ]) {
    sheet.strip(x, from, x, to, 0.34, y, (px, pz) => sheet.under(px, pz, 0.78));
    for (let z = from + 6; z < to; z += 18) {
      sheet.strip(x, z - 0.6, x, z + 0.6, 0.56, y + 0.01, '#4a4c4b');
      for (let k = 0; k < 5; k++) sheet.strip(x, z - 0.5 + k * 0.22, x, z - 0.4 + k * 0.22, 0.44, y + 0.018, '#8a8b86');
    }
  }
}

/** A painted line, worn: in pieces, some of them all but gone. */
function painted(sheet, random, ax, az, bx, bz, { color = PAINT.white, wide = 0.15, worn = 0.2 } = {}) {
  const long = Math.hypot(bx - ax, bz - az);
  const pieces = Math.max(1, Math.round(long / 2.2));
  for (let k = 0; k < pieces; k++) {
    const gone = random();
    if (gone < worn * 0.35) continue;
    const [s, e] = [k / pieces, (k + 1) / pieces];
    const [px, pz, qx, qz] = [lerp(ax, bx, s), lerp(az, bz, s), lerp(ax, bx, e), lerp(az, bz, e)];
    if (!onQuay(px, pz, 0.3) || !onQuay(qx, qz, 0.3)) continue;
    const left = gone < worn ? 0.45 : 0.78 + random() * 0.16;
    sheet.strip(px, pz, qx, qz, wide, SEA.quay + LIFT.paint, (x, z) => {
      const ground = sheet.under(x, z);
      tone.set(color);
      return [lerp(ground[0], tone.r, left), lerp(ground[1], tone.g, left), lerp(ground[2], tone.b, left)];
    });
  }
}

/** The lines on the quays: round the stacks, along the apron, where a load is set down, where cars wait for the ferry, and along the edges of the shipyard's dock and slipway. */
function* lines(sheet, random) {
  const { containers, front, dock, slipway } = HARBOUR;
  const line = (...rest) => painted(sheet, random, ...rest);
  const box = (x0, x1, z0, z1, options) => {
    line(x0, z0, x1, z0, options);
    line(x1, z0, x1, z1, options);
    line(x1, z1, x0, z1, options);
    line(x0, z1, x0, z0, options);
  };
  for (const { x, z, halfX, halfZ } of containers.stacks) {
    box(x - halfX - 0.7, x + halfX + 0.7, z - halfZ - 0.7, z + halfZ + 0.7);
    // An arrow in the lane beside it, up one side and down the other.
    for (const [ax, way] of [[x + halfX + 4.2, 1]]) {
      const [az, y] = [z - way * 3, SEA.quay + LIFT.paint];
      sheet.strip(ax, az, ax, az + way * 3.4, 0.24, y, PAINT.white);
      sheet.patch(
        [
          [ax - 0.62, az + way * 3.4],
          [ax + 0.62, az + way * 3.4],
          [ax, az + way * 5.2],
        ],
        y,
        PAINT.white,
      );
    }
  }
  yield 'lines';
  const yellow = { color: PAINT.yellow, wide: 0.2 };
  const [seaRail, landRail] = containers.rails.map(rail => rail.from.x);
  for (const x of [seaRail - 1.6, landRail + 1.6, landRail - 1.6])
    line(x, containers.z0 + 2, x, containers.z1 - 4, yellow);
  line(HARBOUR.fishFront - 2.6, 68, HARBOUR.fishFront - 2.6, 254, yellow);
  yield 'lines';
  // Hatched ground, kept clear, by the feet of the stacks' lanes across the apron.
  for (const z of [-178, -122, -66, -10]) {
    const [x0, x1, half] = [landRail + 3.2, landRail + 7.6, 3.4];
    box(x0, x1, z - half, z + half, yellow);
    for (let k = -2; k <= 2; k++)
      line(x0 + 0.2, z + k * 1.15 - 0.85, x1 - 0.2, z + k * 1.15 + 0.85, { ...yellow, worn: 0.4 });
  }
  yield 'lines';
  for (const z of [slipway.z0 - 2, slipway.z1 + 2]) line(slipway.x0 - 3, z, 1222, z, yellow);
  for (const z of [dock.z0 - 2, dock.z1 + 1.6]) line(dock.x0 + 6, z, z < dock.z0 ? 1222 : front - 3, z, yellow);
  // Places for the ferry's cars to wait, side by side, with a line to stop at.
  for (let k = 0; k <= 4; k++) line(1208, 336 + k * 3.3, 1240, 336 + k * 3.3, { worn: 0.3 });
  line(1240.6, 336, 1240.6, 349.2, { wide: 0.4 });
  // Places to park by the north end of the fish market, and by the workshop on the quay.
  for (let k = 0; k <= 6; k++) line(1193.6 + k * 2.8, 105, 1193.6 + k * 2.8, 110.2);
  for (let k = 0; k <= 5; k++) line(1129.5 + k * 2.8, -239, 1129.5 + k * 2.8, -233.8);
  // A way for people on foot along the front of the market's platform.
  for (const x of [1215.6, 1217]) line(x, 113, x, 167);
  yield 'lines';
}

/** Two sets of rails sunk in the ground: by the warehouses' platforms and along the apron. Each rail is bright between two dark grooves. */
function rails(sheet) {
  const y = SEA.quay + LIFT.paint + 0.02;
  const { front, containers } = HARBOUR;
  for (const [x, from, to] of [
    [1167.4, -236, 60],
    [front - 9, containers.z0 + 6, containers.z1 - 2],
  ]) {
    // The strip they were laid in was filled with tarmac.
    sheet.strip(x, from, x, to, 2.5, SEA.quay + LIFT.patch + 0.006, (px, pz) => sheet.under(px, pz, 0.86));
    for (const side of [-0.72, 0.72]) {
      sheet.strip(x + side - 0.095, from, x + side - 0.095, to, 0.11, y, '#5a5953');
      sheet.strip(x + side, from, x + side, to, 0.08, y, '#989488');
      sheet.strip(x + side + 0.095, from, x + side + 0.095, to, 0.11, y, '#5a5953');
    }
  }
}

/** Oil dripped where lorries and machines stand, and the curved marks of tyres where they turn. */
function marks(sheet, random) {
  const y = SEA.quay + LIFT.paint + 0.012;
  const stain = (x, z, r, dark) => {
    const count = 9;
    const rim = Array.from({ length: count }, (_, k) => {
      const [a, reach] = [(k / count) * Math.PI * 2, r * (0.65 + random() * 0.5)];
      return [x + Math.cos(a) * reach, z + Math.sin(a) * reach * 0.8];
    });
    if (rim.some(p => !onQuay(...p, 1) || hidden(...p))) return;
    const middle = [x, y, z, ...sheet.under(x, z, dark)];
    rim.forEach((p, k) => {
      const q = rim[(k + 1) % count];
      sheet.triangle(middle, [p[0], y, p[1], ...sheet.under(...p, 0.98)], [q[0], y, q[1], ...sheet.under(...q, 0.98)]);
    });
  };
  for (let k = 0; k < 50; k++)
    stain(
      lerp(1014, HARBOUR.front - 5, random()),
      lerp(-414, 344, random()),
      0.8 + random() * 2.2,
      0.62 + random() * 0.2,
    );
  // By the gates and the platforms, where lorries stand every day.
  for (const { x, z, halfX, halfZ } of [...HARBOUR.town.warehouses, HARBOUR.fish.market])
    for (let k = 0; k < 6; k++) {
      const side = x > 1203 ? -1 : 1;
      stain(x + side * (halfX + 4 + random() * 2), z + (random() * 2 - 1) * halfZ, 0.7 + random() * 1.1, 0.6);
      stain(x + (random() * 2 - 1) * 4, z + halfZ + 3 + random() * 3, 0.8 + random(), 0.62);
    }
  const { front, containers } = HARBOUR;
  for (let k = 0; k < 14; k++) {
    // A quarter turn out of a lane on to the apron, or on the yard.
    const yard = k > 8;
    const [cx, cz] = yard
      ? [lerp(1066, 1104, random()), lerp(-366, -300, random())]
      : [front - 34 - random() * 4, containers.stacks[k % 5].z + 28 + (random() - 0.5) * 4];
    const [r, start] = [6 + random() * 5, random() * Math.PI * 2];
    const span = 0.8 + random() * 0.9;
    for (const track of [-0.85, 0.85]) {
      const steps = 7;
      for (let i = 0; i < steps; i++) {
        const point = t => {
          const a = start + span * t;
          return [cx + Math.cos(a) * (r + track), cz + Math.sin(a) * (r + track)];
        };
        const [p, q] = [point(i / steps), point((i + 1) / steps)];
        if (!onQuay(...p) || !onQuay(...q) || hidden(...p) || hidden(...q)) continue;
        const dark = 0.98 - 0.2 * Math.sin((Math.PI * (i + 0.5)) / steps);
        // Every other piece lies a hair higher: they overlap at the bends.
        sheet.strip(...p, ...q, 0.26, y + (i % 2) * 0.01, (x, z) => sheet.under(x, z, dark));
      }
    }
  }
}

/** A tuft of blades at (x, z), `tall`: each a triangle seen from both sides, the ground's colour at its foot. */
function tuft(sheet, x, z, tall, wide, tip, random, blades = 3) {
  const y = terrainHeight(x, z);
  const foot = sheet.under(x, z, 0.8);
  // The blades are lit as the ground they grow from.
  const normal = SLOPE(x, z);
  for (let k = 0; k < blades; k++) {
    // They spread from one foot, each leaning out its own way and turned more or less across it.
    const out = ((k + random() * 0.7) / blades) * Math.PI * 2;
    const a = out + Math.PI / 2 + (random() - 0.5);
    const [dx, dz] = [Math.cos(a) * wide, Math.sin(a) * wide];
    const [ox, oz] = [x + Math.cos(out) * wide * 1.4, z + Math.sin(out) * wide * 1.4];
    const lean = tall * (0.35 + random() * 0.55);
    const top = [ox + Math.cos(out) * lean, y + tall * (0.6 + random() * 0.5), oz + Math.sin(out) * lean];
    const lighter = 0.9 + random() * 0.25;
    const [p, q, r] = [
      [ox - dx, y - 0.03, oz - dz, ...foot],
      [ox + dx, y - 0.03, oz + dz, ...foot],
      [...top, tip.r * lighter, tip.g * lighter, tip.b * lighter],
    ];
    for (const [one, two, three] of [
      [p, q, r],
      [q, p, r],
    ])
      for (const [cx, cy, cz, ...color] of [one, two, three]) {
        sheet.positions.push(cx, cy, cz);
        sheet.normals.push(...normal);
        sheet.colors.push(...color);
      }
  }
}

/** Grass in the cracks: along the backs of the quays, at the foot of the halls' walls and here and there in a joint. */
function* cracks(sheet, random) {
  const tips = ['#8c9a50', '#a39a55', '#77893f'].map(color => new THREE.Color(color));
  const grow = (x, z, most) => {
    if (!HARBOUR.onFlat(x, z) || HARBOUR.dock.within(x, z, 0.5) || HARBOUR.quayside.isNear(x, z, 3.6)) return;
    if (HARBOUR.road.isNear(x, z, 3.8) || !onQuay(x, z, 0.2)) return;
    tuft(sheet, x, z, 0.12 + random() * most, 0.035 + random() * 0.03, tips[Math.floor(random() * 3)], random, 2);
  };
  for (const [x0, x1, z0, z1] of STANDING.slice(0, -5)) {
    const round = 2 * (x1 - x0 + z1 - z0);
    for (let s = 0; s < round; s += 0.7 + random() * 2.2) {
      const along = [x1 - x0, z1 - z0, x1 - x0, z1 - z0];
      let [side, t] = [0, s];
      while (t > along[side]) t -= along[side++];
      const out = 0.62 + random() * 0.25;
      const [x, z] = [
        [x0 + t, z0 - out],
        [x1 + out, z0 + t],
        [x1 - t, z1 + out],
        [x0 - out, z1 - t],
      ][side];
      grow(x, z, 0.3);
    }
    yield 'cracks';
  }
  for (const flat of HARBOUR.flats) {
    // Thick along the landward side, thinning out towards the lanes.
    for (let z = flat.z0 + 1; z < flat.z1; z += 0.7 + random() * 1.1) grow(flat.x0 + 2 + random() ** 3 * 4, z, 0.36);
    yield 'cracks';
  }
  // In the joints.
  for (let k = 0; k < 300; k++) {
    const x = HARBOUR.front - 3.4 - BAY * Math.floor(random() * 30) + (random() - 0.5) * 0.08;
    const z = lerp(-416, 346, random());
    // Only where it is quiet: away from the apron and the lanes.
    if (x > 1166 && z < 60 && z > -236) continue;
    if (!hidden(x, z) && valueNoise(x / 22, z / 22, 5120) > 0.56) grow(x, z, 0.12);
  }
  yield 'cracks';
}

/** How far a point of a house's frame is out of its garden. */
const outOf = ({ half, back, front }, x, z) =>
  Math.hypot(Math.max(0, Math.abs(x) - half), Math.max(0, back - z, z - front));

/** The flags of the paths from the road to the doors. The lawns they cross are the ground's own (see portLawn in townground.js). */
function* flags(sheet, random) {
  for (const plot of PORT_GARDENS) {
    const at = localFrame(plot.spot.x, plot.spot.z, plot.spot.rotation);
    // The flags: from the step down to the road.
    const from = plot.doorstep;
    const paths = [HARBOUR.road, HARBOUR.street, HARBOUR.quayside];
    for (let lz = from; lz < 22; lz += 0.82) {
      const near = [0, 0.82].map(dz => at(plot.gate, lz + dz));
      if (near.some(p => paths.some(path => path.isNear(p.x, p.z, 3.5)))) break;
      if (lz > (plot.path ?? 22)) break;
      const corners = [
        [-0.5, 0.03],
        [0.5, 0.03],
        [0.5, 0.77],
        [-0.5, 0.77],
      ].map(([dx, dz]) => at(plot.gate + dx + (random() - 0.5) * 0.06, lz + dz));
      tone.set(FLAGS[Math.floor(random() * 3)]);
      const color = [tone.r, tone.g, tone.b];
      const [a, b, c, d] = corners.map(p => [p.x, terrainHeight(p.x, p.z) + 0.075, p.z, ...color]);
      // Where the ground dips between its corners a flag is bedded as much deeper, so that no tyre sinks into it.
      const over = [
        [a, b, c],
        [a, c, d],
      ].map(three => {
        const [x, y, z] = [0, 1, 2].map(i => (three[0][i] + three[1][i] + three[2][i]) / 3);
        return y - terrainHeight(x, z);
      });
      const dip = clamp(Math.max(...over) - 0.075, 0, 0.14);
      for (const corner of [a, b, c, d]) corner[1] -= dip;
      sheet.triangle(a, b, c, SLOPE);
      sheet.triangle(a, c, d, SLOPE);
    }
    yield 'gardens';
  }
}

/** Long grass on the slope of the town: by the road and the street, and in patches between the lawns. */
function* slope(sheet, random) {
  const tips = ['#d9c06c', '#bdb25c', '#a2a653', '#8a9b4b'].map(color => new THREE.Color(color));
  const ways = [HARBOUR.road, HARBOUR.street, HARBOUR.quayside];
  // The houses' own: round the church and the office it may grow nearer.
  const plots = PORT_GARDENS.slice(0, HARBOUR.town.houses.length);
  const clear = (x, z) => {
    if (x > 1158 && HARBOUR.onFlat(x, z)) return false;
    if (ways.some(path => path.isNear(x, z, 3.9))) return false;
    return !plots.some(p => {
      const [dx, dz] = [x - p.spot.x, z - p.spot.z];
      const [lx, lz] = [dx * p.cos - dz * p.sin, dx * p.sin + dz * p.cos];
      // Neither in a garden nor on the path to its gate.
      return outOf(p, lx, lz) < 0.35 || (Math.abs(lx - p.gate) < 0.9 && lz > 0 && lz < 16);
    });
  };
  let grown = 0;
  const grow = (x, z, tall) => {
    if (!clear(x, z)) return;
    tuft(
      sheet,
      x,
      z,
      tall * (0.6 + random() * 0.8),
      0.065 + random() * 0.04,
      tips[Math.floor(random() * 4)],
      random,
      6,
    );
    grown++;
  };
  for (const [path, from] of [
    [HARBOUR.road, HARBOUR.pass.s - 40],
    [HARBOUR.street, 4],
  ]) {
    for (let s = from; s < path.length - 4; s += 1.5) {
      const side = random() < 0.5 ? -1 : 1;
      const p = path.offset(s, side * (4.2 + random() ** 2 * 6));
      grow(p.x, p.z, 0.36);
      if (grown % 80 === 79) {
        grown++;
        yield 'slope';
      }
    }
  }
  // Drifts of it further up the slope.
  for (let k = 0; k < 50; k++) {
    const [x, z] = [lerp(1052, 1168, random()), lerp(40, 250, random())];
    for (let i = 0; i < 5; i++) grow(x + (random() - 0.5) * 3, z + (random() - 0.5) * 3, 0.55);
    if (k % 12 === 11) yield 'slope';
  }
  yield 'slope';
}

/** Everything that lies on the harbour's ground, as one mesh, made a slice at a time (see core/slices.js). */
export function* quayGroundSlices() {
  const random = createRandom(5119);
  const sheet = new Sheet();
  yield 'colours';
  yield* bays(sheet, random);
  mended(sheet, random);
  yield 'mended';
  yield* lines(sheet, random);
  rails(sheet);
  marks(sheet, random);
  yield 'marks';
  yield* cracks(sheet, random);
  yield* flags(sheet, random);
  yield* slope(sheet, random);
  return sheet.mesh();
}
