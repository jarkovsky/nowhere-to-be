// Crags: rock standing out of the ground in a few big forms, each a handful of large blocks with
// rounded edges and flat faces where they have split, grass and moss on their tops, or snow.
// There are four kinds: a tor, blocks piled one on another; a slab outcrop, plates of rock dipping
// into the hillside; a low cliff band, a row of buttresses along the slope; and a boulder pile.
// Each kind has two shapes, a plain one for far off, and the same again under snow.
//
// A crag is drawn in the colour of the ground's own rock where it stands: its shapes are coloured
// as so much lighter or darker than plain rock, and each one placed is given the rock's colour.
// The snowy shapes carry their own colours instead.
//
// Every block a car could touch gives the outline it is solid within, a line along its
// longer side with its shorter half width about it, so what is bumped into is what is drawn.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRandom, lerp, segmentDistance, smoothstep, valueNoise } from '../core/math.js';
import { colorAsGround } from './groundcolor.js';
import {
  RAILWAY,
  ROUGH,
  TRACKS,
  VALLEY_RADIUS,
  onDriveway,
  onGravel,
  onPaved,
  ruggedness,
  winterness,
} from './layout.js';
import { grows, inHayfield, isClearGround, steepness } from './placing.js';
import { rockMaterial, softenRock } from './rocks.js';
import { isDriveable, terrainHeight, waterDepth } from './terrain.js';

export const CRAG_KINDS = ['tor', 'slab', 'band', 'pile'];

/** The shapes of each kind are coloured against this, the ground's own rock in the valley. */
const PLAIN = new THREE.Color('#94908f');
/** What grows on the tops: grass gone gold, and moss. */
const GROWTH = [new THREE.Color('#9a8a4e'), new THREE.Color('#7f8348')];
/** Under snow: the rock cold and dark, the snow on its tops and the shade on the snow's edges. */
const COLD = new THREE.Color('#666c7b');
const SNOW = new THREE.Color('#f4f8ff');
const SNOW_SHADE = new THREE.Color('#a9b8e0');

/** How far below the ground a block's foot goes, so that it stands in a slope without showing its underside. */
const SUNK = 2.6;

/**
 * One block of rock: a box out of true, with its corners and its upper edge cut off, `size` metres
 * wide, high and deep, standing on its middle and going `sunk` below it. It narrows by `taper`
 * towards its top, which slopes by up to `tilt`; `cut` is how much of its shorter side is cut off
 * each corner and `edge` how much of its height is cut off its upper edge. Its big faces are nearly
 * flat and the light turns over the cut edges between them (see softenRock). `detail` 1 is for close
 * by, and 0, with its corners left on, for far off. One `lifted` onto others is cut back
 * underneath too, and closed there. Built face by face, with no colours yet.
 */
function block(
  random,
  { size, sunk = SUNK, taper = 0.1, tilt = 0.08, cut = 0.13, edge = 0.12, detail = 1, lifted = false },
) {
  const [wide, high, deep] = size;
  const lean = random() * Math.PI * 2;
  const off = Math.min(wide, deep) * cut;
  const corners = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ].map(([sx, sz]) => [
    sx * (wide / 2) * (0.93 + random() * 0.09),
    sz * (deep / 2) * (0.93 + random() * 0.09),
    0.75 + random() * 0.5,
  ]);
  // Round the block, two points to a corner that is cut off, with each a slackness of its own.
  const outline = corners.flatMap(([x, z, more], k) => {
    const slack = [random(), random()];
    if (!detail) return [{ x: x * 0.95, z: z * 0.95, slack: slack[0] }];
    return [corners[(k + 3) % 4], corners[(k + 1) % 4]].map(([ox, oz], side) => {
      const far = Math.hypot(ox - x, oz - z);
      const along = Math.min(0.42, (off * more) / far);
      return { x: lerp(x, ox, along), z: lerp(z, oz, along), slack: slack[side] };
    });
  });
  const count = outline.length;
  const ledge = 0.4 + random() * 0.2;
  const trim = Math.min(high * edge, 0.7);
  const inset = Math.min(0.32, (trim * 1.7) / Math.min(wide, deep));
  // How far in each row of corners stands, and how high, from the foot to the top.
  const rows = [
    { y: -sunk, k: lifted ? 0.9 : 1.03, own: 0 },
    ...(lifted ? [{ y: high * 0.2, k: 1, own: 0.02 }] : []),
    { y: high * ledge, k: 1 - taper * 0.4, own: 0.06, middle: true },
    { y: high - trim, k: 1 - taper, own: 0.05 },
    { y: high, k: (1 - taper) * (1 - inset), own: 0.05 },
  ].filter(row => detail || !row.middle);
  const points = rows.map(({ y, k, own }, nth) =>
    outline.map(corner => {
      const scale = k - own * corner.slack;
      const [x, z] = [corner.x * scale, corner.z * scale];
      // The top slopes a little one way, and the edge below it with it.
      const slope = nth >= rows.length - 2 ? (Math.cos(lean) * x + Math.sin(lean) * z) * tilt : 0;
      return [x, y + slope, z];
    }),
  );
  const positions = [];
  const face = (...three) => three.forEach(p => positions.push(...p));
  for (let j = 0; j + 1 < points.length; j++) {
    for (let c = 0; c < count; c++) {
      const next = (c + 1) % count;
      const [p, q, r, s] = [points[j][c], points[j][next], points[j + 1][c], points[j + 1][next]];
      if ((c + j) % 2) {
        face(p, r, q);
        face(q, r, s);
      } else {
        face(p, s, q);
        face(p, r, s);
      }
    }
  }
  const crown = points.at(-1);
  const middle = [0, 1, 2].map(axis => crown.reduce((sum, p) => sum + p[axis], 0) / count);
  middle[1] += high * 0.02;
  for (let c = 0; c < count; c++) face(crown[c], middle, crown[(c + 1) % count]);
  if (lifted) for (let c = 1; c + 1 < count; c++) face(points[0][0], points[0][c], points[0][c + 1]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geometry;
}

const clampUnit = v => Math.max(0, Math.min(1, v));

/** How far a point is out of a block as it is set (`into` its own axes), about: less than nothing inside it. */
function outOfBlock({ into, size, sunk }, point, own) {
  own.copy(point).applyMatrix4(into);
  const [dx, dz] = [Math.abs(own.x) - size[0] / 2, Math.abs(own.z) - size[2] / 2];
  const dy = Math.max(own.y - size[1], -sunk - own.y);
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(0, Math.max(dx, dy, dz));
}

/**
 * Colours a block's faces where it stands among the `others` of its crag: each block a tone of its
 * own, a little patchy, paler above, darker towards the ground and dark in the joints where another
 * block is close by, and grown over or snowed on where it looks up. The colours are against PLAIN,
 * or under `snow` their own.
 */
function colorBlock(random, geometry, { tone, growth, snow }, others) {
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const [a, b, c, normal, own] = Array.from({ length: 5 }, () => new THREE.Vector3());
  const color = new THREE.Color();
  const grown = GROWTH[Math.floor(random() * GROWTH.length)];
  const offset = random() * 60;
  for (let i = 0; i < position.count; i += 3) {
    const corners = [a, b, c].map((v, k) => v.fromBufferAttribute(position, i + k));
    normal.crossVectors(own.copy(b).sub(a), new THREE.Vector3().copy(c).sub(a)).normalize();
    const patch = valueNoise(((a.x + b.x + c.x) / 3) * 0.6 + offset, ((a.z + b.z + c.z) / 3) * 0.6, 31);
    const top = smoothstep(normal.y, 0.8, 0.95);
    corners.forEach((p, k) => {
      let shut = 0;
      for (const other of others) shut = Math.max(shut, 1 - smoothstep(outOfBlock(other, p, own), 0, 0.75));
      const low = 0.8 + 0.2 * smoothstep(p.y, -0.2, 2.4);
      const shade = tone * (0.95 + patch * 0.1) * low * (1 - 0.5 * shut) * (1 + 0.1 * top);
      color.copy(snow ? COLD : PLAIN).multiplyScalar(shade);
      if (snow) {
        color.lerp(SNOW_SHADE, 0.2).lerp(SNOW, smoothstep(normal.y + (patch - 0.5) * 0.3, 0.3, 0.52));
      } else {
        color.lerp(grown, top * growth * smoothstep(patch, 0.2, 0.6) * (1 - 0.5 * shut));
        // Against plain rock, for the colour each crag is given where it stands.
        color.setRGB(color.r / PLAIN.r, color.g / PLAIN.g, color.b / PLAIN.b);
      }
      color.toArray(colors, (i + k) * 3);
    });
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

const between = (random, least, most) => least + random() * (most - least);

/**
 * A course of blocks side by side along x from `from` to `to`, each about `wide` across, with no gaps
 * between them: `make(x, width, k)` gives the rest of each.
 */
function course(random, from, to, wide, make) {
  const count = Math.max(1, Math.round((to - from) / wide));
  const shares = Array.from({ length: count }, () => between(random, 0.72, 1.28));
  const unit = (to - from) / shares.reduce((sum, share) => sum + share, 0);
  let x = from;
  return shares.map((share, k) => {
    const width = share * unit;
    x += width;
    return make(x - width / 2, width + 0.35, k);
  });
}

/**
 * The blocks of each kind, by its own numbers: each `size` wide, high and deep, at (x, z) with its
 * foot `y` above the ground, turned by `turn` and leaning by `lean` about its long side. Those
 * with `y` of 0 stand on the ground. The hill rises towards +z.
 */
const PLANS = {
  tor(random) {
    // Two stout stacks of rock side by side, split by a deep joint, one higher than the other and with
    // a broad cap that reaches over the joint, and a block that has fallen from it at its foot.
    const side = random() < 0.5 ? -1 : 1;
    const stack = (x, wide, storeys) => {
      let y = 0;
      return storeys.map((high, k) => {
        const one = {
          size: [
            wide * (1 - k * 0.07) * between(random, 0.95, 1.05),
            high,
            (4.4 - k * 0.35) * between(random, 0.93, 1.07),
          ],
          x: x + (random() - 0.5) * 0.4 * k,
          z: (random() - 0.5) * 0.5,
          y,
          turn: (random() - 0.5) * 0.16,
          taper: 0.05,
          edge: 0.13,
          cut: 0.13,
          growth: k ? 0.9 : 0.5,
        };
        y += high - 0.1;
        return one;
      });
    };
    const tall = stack(side * 1.7, 3.9, [between(random, 2.5, 2.9), between(random, 1.2, 1.5)]);
    const low = stack(-side * 1.75, 3.3, [between(random, 2.1, 2.5)]);
    const cap = {
      size: [between(random, 4.6, 5.2), between(random, 1.1, 1.3), between(random, 3.6, 4)],
      x: side * 1.2,
      z: (random() - 0.5) * 0.4,
      y: tall[1].y + tall[1].size[1] - 0.1,
      turn: (random() - 0.5) * 0.3,
      lean: (random() - 0.5) * 0.06,
      taper: 0.08,
      tilt: 0.1,
      edge: 0.24,
      cut: 0.17,
    };
    const fallen = {
      size: [between(random, 2.6, 3.2), between(random, 1.1, 1.5), between(random, 2.4, 2.9)],
      x: -side * 4.2,
      z: -0.9 + random() * 0.8,
      y: 0,
      turn: (random() - 0.5) * 0.9,
      taper: 0.16,
      tilt: 0.24,
      edge: 0.2,
    };
    return [...tall, ...low, cap, fallen];
  },
  slab(random) {
    // Long beds of rock one behind and above another, dipping into the hill, each broken across once or twice.
    const dip = between(random, 0.1, 0.16);
    return [0, 1, 2, 3].flatMap(k => {
      const [from, to] = [-6.4 + k * 0.9 + random() * 1.4, 6.4 - k * 0.8 - random() * 1.4];
      return course(random, from, to, 5.2, (x, wide) => ({
        size: [wide, 1.25 + k * 0.72 + random() * 0.3, 3.4],
        x,
        z: k * 1.75 - 3 + (random() - 0.5) * 0.5,
        y: 0,
        turn: (random() - 0.5) * 0.08,
        lean: dip,
        taper: 0.03,
        tilt: 0.03,
        cut: 0.1,
        edge: 0.16,
      }));
    });
  },
  band(random) {
    // A long low cliff: a course of blocks shoulder to shoulder, a higher one behind it, broken
    // off at its ends, and blocks that have come away lying at its foot.
    const peak = (random() - 0.5) * 4;
    const highAt = (x, most) => most * (1 - 0.055 * Math.abs(x - peak));
    const front = course(random, -8, 8, 3.7, (x, wide) => ({
      size: [wide, highAt(x, 3) * between(random, 0.82, 1.06), 3.4],
      x,
      z: -0.7 + (random() - 0.5) * 0.8,
      y: 0,
      turn: (random() - 0.5) * 0.12,
      lean: 0.05,
      taper: 0.05,
      cut: 0.11,
      edge: 0.13,
    }));
    const back = course(random, -6 + random() * 1.4, 6 - random() * 1.4, 4.3, (x, wide) => ({
      size: [wide, highAt(x, 5.2) * between(random, 0.88, 1.06), 3.2],
      x,
      z: 1.5 + (random() - 0.5) * 0.6,
      y: 0,
      turn: (random() - 0.5) * 0.1,
      lean: 0.05,
      taper: 0.05,
      cut: 0.11,
      edge: 0.1,
    }));
    const fallen = [-0.55, 0.4].map(at => ({
      size: [between(random, 2.2, 3.2), between(random, 0.9, 1.4), between(random, 2, 2.6)],
      x: at * 8 + (random() - 0.5) * 2,
      z: -3,
      y: 0,
      turn: (random() - 0.5) * 0.9,
      taper: 0.18,
      tilt: 0.22,
      edge: 0.22,
    }));
    return [...front, ...back, ...fallen];
  },
  pile(random) {
    // One great split boulder and smaller ones about its foot, with another leaning on it.
    const way = random() < 0.5 ? -1 : 1;
    const great = {
      size: [between(random, 5, 5.8), between(random, 3.1, 3.7), between(random, 4.2, 4.8)],
      x: 0,
      z: 0.6,
      y: 0,
      turn: way * 0.3,
      taper: 0.24,
      tilt: way * 0.2,
      cut: 0.18,
      edge: 0.15,
      growth: 0.7,
    };
    const about = [
      [-3.3, -0.6, 3.6, 2, 3],
      [2.9, -1.7, 3.2, 1.6, 2.7],
      [0.1, -2.7, 2.8, 1.1, 2.3],
    ].map(([x, z, wide, high, deep]) => ({
      size: [wide * between(random, 0.9, 1.1), high * between(random, 0.85, 1.15), deep * between(random, 0.9, 1.1)],
      x: x * way,
      z,
      y: 0,
      turn: (random() - 0.5) * 1.1,
      taper: 0.2,
      tilt: 0.24,
      cut: 0.18,
      edge: 0.22,
    }));
    return [great, ...about];
  },
};

const placing = new THREE.Object3D();

/**
 * A crag of `kind`, the `variant`th of its shapes: its `geometry`, standing on the ground at its
 * middle; the `solid` outlines of the blocks a car could touch, as lines ({ ax, az, bx, bz,
 * radius }) about its middle; how far it `reach`es from its middle along the ground, and how `high`.
 */
function crag(kind, variant, { detail = 1, snow = false } = {}) {
  const random = createRandom(4211 + CRAG_KINDS.indexOf(kind) * 97 + variant * 13);
  const blocks = PLANS[kind](random);
  // The blocks themselves have numbers of their own, so the plain shape is the same crag as the full one.
  const shaping = createRandom(5231 + CRAG_KINDS.indexOf(kind) * 89 + variant * 17);
  const solid = [];
  let [reach, high] = [0, 0];
  const set = blocks.map(({ size, x, z, y, turn, lean = 0, growth = 0.9, ...shape }) => {
    // A block that lies on others goes a little way into them, and one on the ground well into it.
    const lifted = y > 0;
    const sunk = lifted ? 0.15 : SUNK;
    const own = createRandom(Math.floor(shaping() * 1e6));
    const geometry = block(own, { ...shape, size, sunk, detail, lifted });
    placing.position.set(x, y, z);
    placing.rotation.set(lean, turn, 0, 'YXZ');
    placing.scale.setScalar(1);
    placing.updateMatrix();
    geometry.applyMatrix4(placing.matrix);
    high = Math.max(high, y + size[1]);
    // Solid, unless it lies wholly above a car's roof.
    if (y - sunk <= 2.2) {
      // A line along its longer side, and its shorter half width round that.
      const [long, short] = size[0] >= size[2] ? [size[0], size[2]] : [size[2], size[0]];
      // A leaning block stands over to one side: its outline is about where it is at half its
      // height, and a little wider for it.
      const over = (Math.min(size[1], 3) / 2) * Math.sin(lean);
      const radius = (short / 2) * 0.95 + Math.abs(over) * 0.3;
      const half = Math.max(0, long / 2 - radius + 0.05);
      const along = size[0] >= size[2] ? turn : turn + Math.PI / 2;
      const [dx, dz] = [Math.cos(along) * half, -Math.sin(along) * half];
      const [cx, cz] = [x + Math.sin(turn) * over, z + Math.cos(turn) * over];
      solid.push({ ax: cx - dx, az: cz - dz, bx: cx + dx, bz: cz + dz, radius });
      reach = Math.max(reach, Math.hypot(cx, cz) + half + radius);
    }
    return { geometry, size, sunk, into: placing.matrix.clone().invert(), growth, tone: 0.95 + own() * 0.1, own };
  });
  const parts = set.map(one => {
    const others = set.filter(other => other !== one);
    colorBlock(one.own, one.geometry, { tone: one.tone, growth: one.growth, snow }, others);
    return softenRock(one.geometry, 58);
  });
  const geometry = mergeGeometries(parts);
  geometry.computeBoundingSphere();
  return { geometry, solid, reach, high };
}

const made = new Map();

/** The shapes of a kind of crag, made the first time they are wanted: two of them `near`, each with its `solid` outlines, and one `far`; under snow if `snow`. */
export function cragShapes(kind, snow = false) {
  const key = `${kind}${snow}`;
  if (!made.has(key)) {
    made.set(key, {
      near: [0, 1].map(variant => crag(kind, variant, { snow })),
      far: crag(kind, 0, { detail: 0, snow }),
    });
  }
  return made.get(key);
}

/** The crags are drawn in full within this far of the camera, and in their plain shapes beyond. */
const DETAIL = 300;

/**
 * How many crags stand where the car can go, how far apart at the least, and how far their
 * edges keep from the middle of any way and from anything else that is solid.
 */
const REACHED = { count: 46, apart: 70, way: 10, room: 6 };

/** Which way the ground rises at a point, as a unit vector, and how far it falls across `reach` metres at the most. */
function slopeAt(x, z, reach) {
  const [dx, dz] = [
    terrainHeight(x + 2, z) - terrainHeight(x - 2, z),
    terrainHeight(x, z + 2) - terrainHeight(x, z - 2),
  ];
  const length = Math.hypot(dx, dz) || 1;
  let lowest = Infinity;
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    lowest = Math.min(lowest, terrainHeight(x + Math.cos(a) * reach, z + Math.sin(a) * reach));
  }
  return { ux: dx / length, uz: dz / length, drop: terrainHeight(x, z) - lowest };
}

/** True if any way runs within `distance` of (x, z): a road, a track, the rough trail or the railway. */
function nearWay(x, z, distance) {
  if (onPaved(x, z, distance) || onGravel(x, z, distance) || onDriveway(x, z, distance)) return true;
  if (ROUGH.path.isNear(x, z, distance) || RAILWAY.isNear(x, z, distance)) return true;
  return TRACKS.some(track => track.path.isNear(x, z, distance));
}

/** What is solid already, by where it stands, for finding what is near a point. */
function nearbySolids(obstacles) {
  const CELL = 48;
  const cells = new Map();
  for (const o of obstacles) {
    const [x, z] = o.ax === undefined ? [o.x, o.z] : [(o.ax + o.bx) / 2, (o.az + o.bz) / 2];
    const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(o);
  }
  /** How far the edge of the nearest solid thing is from the circle of `radius` about (x, z): Infinity if none is within `reach` of it. */
  return (x, z, radius, reach) => {
    let nearest = Infinity;
    // A long fence or wall is filed under its middle, so a cell further is looked in.
    const span = Math.ceil((radius + reach) / CELL) + 1;
    const [cx, cz] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    for (let i = cx - span; i <= cx + span; i++) {
      for (let j = cz - span; j <= cz + span; j++) {
        for (const o of cells.get(`${i},${j}`) ?? []) {
          let gap;
          if (o.ax !== undefined) gap = segmentDistance(x, z, o.ax, o.az, o.bx, o.bz).distance - o.radius;
          else if (o.halfX !== undefined) gap = Math.hypot(x - o.x, z - o.z) - Math.hypot(o.halfX, o.halfZ) - o.radius;
          else gap = Math.hypot(x - o.x, z - o.z) - o.radius;
          nearest = Math.min(nearest, gap - radius);
        }
      }
    }
    return nearest;
  };
}

/**
 * Sets the crags out: a few dozen on the steep and stony ground of the valley and its uplands,
 * clear of every way and of everything else that is solid, each adding its own outlines to
 * `obstacles`. They have numbers of their own, so they move nothing else that is scattered.
 * Returns where they stand, for the tests: { kind, x, z, scale, reach, solid }.
 */
export function placeCrags(scatter, obstacles) {
  const random = createRandom(9421);
  const lists = new Map();
  const crags = [];
  const rock = new THREE.Color();
  const tint = createRandom(9433);
  const solidNear = nearbySolids(obstacles);
  const apart = (x, z, least) => crags.every(c => Math.hypot(c.x - x, c.z - z) >= least);
  // Whichever of a kind's shapes is to stand at a place, room is kept for the wider of them.
  const widest = kind => Math.max(...cragShapes(kind).near.map(shape => shape.reach));
  const stand = (kind, x, z, scale) => {
    const snow = winterness(x, z) > 0.5;
    const shapes = cragShapes(kind, snow);
    const shape = random() < 0.5 ? 0 : 1;
    const { reach, high } = shapes.near[shape];
    const slope = slopeAt(x, z, reach * scale * 0.7);
    // The long side lies along the slope, and the plates dip into it.
    const turn = kind === 'tor' || kind === 'pile' ? random() * Math.PI * 2 : Math.atan2(slope.ux, slope.uz);
    const y = terrainHeight(x, z) - Math.min(slope.drop / 2, SUNK * scale * 0.8);
    placing.position.set(x, y, z);
    placing.rotation.set(0, turn, 0);
    placing.scale.setScalar(scale);
    placing.updateMatrix();
    const shade = lerp(0.92, 1.06, tint());
    // A snowy crag's shapes carry their own colours; the others take the ground's rock where they stand.
    if (snow) rock.setScalar(shade);
    else colorAsGround(x, z, y + high * scale * 0.5, 0.2, rock, tint).multiplyScalar(shade);
    const key = `${kind}${snow}`;
    if (!lists.has(key)) lists.set(key, { shapes, items: [] });
    lists.get(key).items.push({ matrix: placing.matrix.clone(), color: rock.clone(), shape });
    const [cos, sin] = [Math.cos(turn) * scale, Math.sin(turn) * scale];
    const outlines = shapes.near[shape].solid.map(({ ax, az, bx, bz, radius }) => ({
      ax: x + ax * cos + az * sin,
      az: z - ax * sin + az * cos,
      bx: x + bx * cos + bz * sin,
      bz: z - bx * sin + bz * cos,
      radius: radius * scale,
    }));
    crags.push({ kind, x, z, scale, reach: reach * scale, solid: outlines });
    obstacles.push(...outlines);
  };

  for (let tries = 0, count = 0; tries < 120000 && count < REACHED.count; tries++) {
    const angle = random() * Math.PI * 2;
    const r = Math.sqrt(random()) * (VALLEY_RADIUS - 30);
    const [x, z] = [Math.cos(angle) * r, Math.sin(angle) * r];
    // Each kind in its turn, so there are as many of one as of another.
    const kind = CRAG_KINDS[count % CRAG_KINDS.length];
    const scale = 1 + random() * 0.4;
    if (!grows(x, z) || !isClearGround(x, z, { road: 16 }) || inHayfield(x, z)) continue;
    const steep = steepness(x, z);
    const stony = ruggedness(x, z) > 0.5;
    if (steep > 0.5 || steep < (stony ? 0.1 : kind === 'band' ? 0.24 : 0.2)) continue;
    const reach = widest(kind) * scale + 0.6;
    if (!apart(x, z, REACHED.apart) || nearWay(x, z, reach + REACHED.way)) continue;
    if (waterDepth(x, z) > 0 || !isDriveable(x, z)) continue;
    // Not round a clearing's edge or a pen either, a little way out from its own.
    let clear = true;
    for (let k = 0; k < 8 && clear; k++) {
      const a = (k * Math.PI) / 4;
      const [px, pz] = [x + Math.cos(a) * (reach + 4), z + Math.sin(a) * (reach + 4)];
      clear = grows(px, pz) && isClearGround(px, pz, { road: 6 }) && waterDepth(px, pz) <= 0;
    }
    if (!clear || solidNear(x, z, reach, REACHED.room) < REACHED.room) continue;
    stand(kind, x, z, scale);
    count++;
  }

  for (const { shapes, items } of lists.values()) {
    scatter.add({
      geometry: shapes.near.map(shape => shape.geometry),
      far: shapes.far.geometry,
      near: DETAIL,
      cell: 120,
      material: rockMaterial,
      items,
    });
  }
  return crags;
}
