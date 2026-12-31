// The stone and the earth that stand up out of the savanna: the round boulders of a kopje and the slabs
// that have come off its domes, the one that is balanced and rings when it is struck, and the towers termites build.
//
// Granite like this comes off in skins, as an onion does: a dome is smooth and steep-sided, with a step here and there
// where a skin has broken away, and dark streaks down it where the rain runs. Every shape stands with its foot well under
// the origin, so that it can be set on uneven ground, and has a plain 'far' one of the same size.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, createRandom, smoothstep, valueNoise } from '../../core/math.js';

const GRANITE = new THREE.Color('#b9ac98');
const PALE = new THREE.Color('#cfc2ad');
const LICHEN = new THREE.Color('#8f957c');
const RUST = new THREE.Color('#a5744a');
const STREAK = new THREE.Color('#756b60');
const SHADED = new THREE.Color('#97897a');
const EARTH = ['#a66b4c', '#b07a58', '#9b6145'].map(hex => new THREE.Color(hex));
const EARTH_FOOT = new THREE.Color('#a87a58');
const EARTH_FRESH = new THREE.Color('#84553c');

/** Noise that is even in all three directions, about -0.5 to 0.5. */
const noise3 = (x, y, z, seed) =>
  (valueNoise(x + y * 0.7, z - y * 0.6, seed) + valueNoise(y + z * 0.5, x - z * 0.4, seed + 11)) / 2 - 0.5;

/** A ball of `20 * (detail + 1) ** 2` faces whose corners are shared, so that it can be shaded smoothly. */
function ball(detail) {
  const geometry = new THREE.IcosahedronGeometry(1, detail);
  geometry.deleteAttribute('normal');
  geometry.deleteAttribute('uv');
  return mergeVertices(geometry, 1e-4);
}

/** Paints each corner with what `tone(color, position, normal)` makes of `color`, and works out what is left to. */
function painted(geometry, tone) {
  geometry.computeVertexNormals();
  const { position, normal } = geometry.attributes;
  const colors = new Float32Array(position.count * 3);
  const color = new THREE.Color();
  const [p, n] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < position.count; i++) {
    tone(color, p.fromBufferAttribute(position, i), n.fromBufferAttribute(normal, i));
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  return geometry;
}

/** Granite's colour on a loose stone about `size` metres across, at `at` on it where it faces `normal`: weathered, streaked and grown over. */
function weather(color, at, normal, offset, size) {
  const patch = valueNoise((at.x * 2.4) / size + offset, (at.z * 2.4) / size - at.y / size, 31);
  color.copy(GRANITE).lerp(PALE, patch * smoothstep(normal.y, -0.2, 0.7));
  // Dark where the rain has run down its sides, in stripes that hardly change on the way down.
  const turn = Math.atan2(at.z, at.x);
  const run = valueNoise(Math.cos(turn) * 3.4 + offset, Math.sin(turn) * 3.4 + (at.y * 0.12) / size, 41);
  color.lerp(STREAK, 0.6 * smoothstep(run, 0.56, 0.74) * smoothstep(0.75 - normal.y, 0, 0.5));
  const grown = valueNoise((at.x * 6) / size - offset, (at.z * 6 + at.y * 4) / size, 53);
  color.lerp(LICHEN, 0.6 * smoothstep(normal.y, 0.05, 0.7) * smoothstep(grown, 0.56, 0.72));
  color.lerp(
    RUST,
    0.38 * smoothstep(valueNoise((at.x * 11) / size + 9, (at.z * 9 - at.y * 11) / size + offset, 57), 0.7, 0.84),
  );
}

/**
 * A slab that has come off a dome: a curved plate about 2.6 m long and a hand to a knee thick, broken off straight on
 * some sides, its middle at the origin. For laying on a slope or leaning at its foot.
 */
export function graniteSlabGeometry(seed) {
  const random = createRandom(seed * 431 + 9);
  const rim = 9;
  const [long, wide, thick] = [1.1 + random() * 0.5, 0.75 + random() * 0.35, 0.13 + random() * 0.1];
  const offset = random() * 30;
  const positions = [];
  const index = [];
  // Its rim at the top and the bottom, and a ring within it, and its two middles.
  const outline = Array.from({ length: rim }, (_, i) => {
    const a = ((i + (random() - 0.5) * 0.5) / rim) * Math.PI * 2;
    const r = 0.86 + random() * 0.26;
    return [Math.cos(a) * r * long, Math.sin(a) * r * wide];
  });
  const bow = (x, z) => 0.16 - (x * x * 0.11 + z * z * 0.1);
  for (const [share, up] of [
    [0.55, 1],
    [1, 0.72],
    [0.97, -1],
  ])
    for (const [x, z] of outline)
      positions.push(x * share, bow(x * share, z * share) + thick * up * (0.9 + random() * 0.2), z * share);
  positions.push(0, bow(0, 0) + thick * 1.05, 0, 0, bow(0, 0) - thick, 0);
  for (let i = 0; i < rim; i++) {
    const j = (i + 1) % rim;
    index.push(rim * 3, j, i, i, j, rim + i, j, rim + j, rim + i);
    index.push(rim + i, rim + j, rim * 2 + i, rim + j, rim * 2 + j, rim * 2 + i, rim * 3 + 1, rim * 2 + i, rim * 2 + j);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  return painted(geometry, (color, at, normal) => {
    weather(color, at, normal, offset, 2.4);
    color.lerp(SHADED, 0.5 * clamp(-normal.y, 0, 1));
  });
}

/**
 * A round boulder of the same stone about 1 m in radius, sunk a third of a metre: rounded where it has weathered, flat
 * where it has split. For scaling up to a house.
 */
export function kopjeBoulderGeometry(seed, distance = 'near') {
  const random = createRandom(seed * 977 + 3);
  const geometry = ball({ near: 6, mid: 3, far: 1 }[distance]);
  const { position } = geometry.attributes;
  const offset = random() * 40;
  const stretch = [0.9 + random() * 0.35, 0.72 + random() * 0.24, 0.85 + random() * 0.3];
  const cuts = Array.from({ length: seed % 3 }, () => {
    const a = random() * Math.PI * 2;
    return {
      way: new THREE.Vector3(Math.cos(a), 0.15 + random() * 0.35, Math.sin(a)).normalize(),
      at: 0.6 + random() * 0.2,
    };
  });
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    const most = Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z));
    // Between a ball and a block, as a corner wears off before a face does.
    p.multiplyScalar(1 + (0.86 / most - 1) * 0.42);
    p.multiplyScalar(1 + noise3(p.x * 1.4 + offset, p.y * 1.4, p.z * 1.4, 3) * 0.24);
    for (const { way, at } of cuts) {
      const over = p.dot(way) - at;
      if (over > 0) p.addScaledVector(way, -over * 0.94);
    }
    position.setXYZ(i, p.x * stretch[0], Math.max(p.y * stretch[1] + 0.42, -0.35), p.z * stretch[2]);
  }
  return painted(geometry, (color, at, normal) => {
    weather(color, at, normal, offset, 1.8);
    color.lerp(SHADED, 0.65 * (1 - smoothstep(at.y, -0.1, 0.45)) + 0.35 * clamp(-normal.y, 0, 1));
  });
}

/** How high the ringing rock's seat is, and the rock that sits on it: { seat, rock }, the rock about the place it touches. */
export const RINGING_ROCK = { seat: 1.7, high: 3.5, wide: 5 };

/**
 * The balanced rock, in two pieces so that the upper can tremble when it rings: `seat`, a stump on the dome worn thin
 * under its top, and `rock`, a long block of granite taller than two men, rounded by the weather and split along its
 * middle, whose origin is the hand's breadth it stands on.
 */
export function ringingRockGeometry(distance = 'near') {
  const { seat, high, wide } = RINGING_ROCK;
  const stump = ball({ near: 8, mid: 4, far: 2 }[distance]);
  const block = ball({ near: 13, mid: 6, far: 2 }[distance]);
  const p = new THREE.Vector3();
  const tone = low => (color, at, normal) => {
    weather(color, at, normal, low ? 3 : 11, low ? 2.6 : 3.6);
    // Worn pale in one place, where it has been struck for longer than anyone knows.
    if (!low)
      color.lerp(
        PALE,
        0.7 * smoothstep(0.75 - Math.hypot(at.y - 1.5, at.z - 0.3), 0, 0.5) * smoothstep(at.x, 0.9, 1.8),
      );
    color.lerp(SHADED, 0.7 * clamp(-normal.y, 0, 1) + (low ? 0.4 * (1 - smoothstep(at.y, 0, 0.8)) : 0));
  };
  for (let i = 0; i < stump.attributes.position.count; i++) {
    p.fromBufferAttribute(stump.attributes.position, i);
    const lump = 1 + noise3(p.x * 1.6, p.y * 1.6, p.z * 1.6 + 5, 3) * 0.34;
    const t = p.y > 0 ? Math.min(p.y ** 0.7, 0.98) : p.y;
    // Eaten away under its top, where sand and rain get at it, and its top nearly level.
    const waist = 1 - 0.3 * smoothstep(t, 0.25, 0.62) * (1 - 0.35 * smoothstep(t, 0.72, 0.9));
    stump.attributes.position.setXYZ(
      i,
      p.x * lump * 1.95 * waist,
      t > 0 ? t * seat * (p.y > 0.7 ? 1 : lump) : p.y * 1.3,
      p.z * lump * 1.6 * waist,
    );
  }
  for (let i = 0; i < block.attributes.position.count; i++) {
    p.fromBufferAttribute(block.attributes.position, i);
    const most = Math.max(Math.abs(p.x), Math.abs(p.y) * 0.96, Math.abs(p.z));
    // Half way between a ball and a block, as its corners wear off before its faces do.
    p.multiplyScalar(1 + (0.84 / most - 1) * 0.42);
    p.multiplyScalar(
      1 +
        noise3(p.x * 1.3 + 3, p.y * 1.3, p.z * 1.3, 13) * 0.3 +
        noise3(p.x * 3.4, p.y * 3.4 + 8, p.z * 3.4, 17) * 0.09,
    );
    // The split, that goes all round it a third of the way up, slanting.
    const split = p.y + 0.24 - p.x * 0.42 + noise3(p.x * 2, 4, p.z * 2, 19) * 0.12;
    p.x *= 1 - 0.045 * Math.exp(-((split / 0.06) ** 2));
    p.z *= 1 - 0.05 * Math.exp(-((split / 0.06) ** 2));
    const t = clamp((p.y + 0.9) / 1.8, 0, 1.06);
    // Drawn in below to the little it stands on, and further out to one side than to the other.
    const under = 0.3 + 0.7 * smoothstep(t, -0.12, 0.3);
    block.attributes.position.setXYZ(
      i,
      p.x * under * wide * 0.56 + 0.34 * t,
      Math.max(t * high - 0.05 - 0.22 * p.x * t, 0),
      p.z * under * wide * 0.4 - 0.12 * t,
    );
  }
  return { seat: painted(stump, tone(true)), rock: painted(block, tone(false)) };
}

/**
 * A termites' tower: `high` metres of red earth, broad and lumpy at the foot, buttressed, and drawn up into a
 * leaning spire with lesser ones about it.
 */
export function termiteMoundGeometry(seed, { high = 3.4, distance = 'near' } = {}) {
  const random = createRandom(seed * 313 + 17);
  const [sides, rows] = { near: [30, 20], mid: [16, 9], far: [10, 5] }[distance];
  const lean = [(random() - 0.5) * 0.36, (random() - 0.5) * 0.36];
  const wide = high * (0.24 + random() * 0.07);
  const offset = random() * 50;
  // The lesser spires and chimneys: which way, how high for the whole, how far out, and how narrow.
  const spires = Array.from({ length: 5 + Math.floor(random() * 3) }, (_, i) => ({
    turn: (i + random() * 0.8) * 1.05,
    tall: 0.26 + random() * 0.56,
    broad: 0.2 + random() * 0.16,
    out: 0.6 + random() * 0.55,
  }));
  const ribs = 8 + Math.floor(random() * 3);
  const positions = [];
  const index = [];
  for (let n = 0; n <= rows; n++) {
    const t = n / rows;
    const y = t * high;
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      let r = wide * (0.95 * (1 - t) ** 1.7 + 0.42 * (1 - t ** 5) ** 0.6);
      for (const { turn, tall, broad, out } of spires) {
        const off = Math.atan2(Math.sin(a - turn), Math.cos(a - turn)) / broad;
        // A buttress that ends in a blunt top of its own.
        r += wide * out * Math.exp(-off * off) * (1 - smoothstep(t, tall - 0.16, tall)) * (1 - 0.45 * t);
      }
      const [c, s] = [Math.cos(a), Math.sin(a)];
      r *= 1 + noise3((c * 2.2 + offset) / 1.2, y * 1.5, s * 2.2, 7) * 0.5;
      // Sharp ridges with runnels the rain has cut between them. Far off every other corner stands out for one.
      const ridge =
        distance === 'far' ? (i % 2) * 2 - 1 : 1 - 2 * Math.abs(Math.sin((a * ribs) / 2 + offset + y * 0.5));
      r *= 1 + 0.12 * ridge * (1 - 0.5 * t);
      const sway = high * t * t;
      positions.push(c * r + lean[0] * sway, n === 0 ? -0.4 : y, s * r + lean[1] * sway);
    }
  }
  for (let n = 0; n < rows; n++) {
    for (let i = 0; i < sides; i++) {
      const [a, b] = [n * sides + i, n * sides + ((i + 1) % sides)];
      index.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  const tip = positions.length / 3;
  positions.push(lean[0] * high * 1.05, high * 1.012, lean[1] * high * 1.05);
  for (let i = 0; i < sides; i++) index.push(rows * sides + i, tip, rows * sides + ((i + 1) % sides));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  return painted(geometry, (color, at, normal) => {
    const patch = valueNoise(at.x * 2 + offset, at.y * 1.4 + at.z * 2, 19);
    color.copy(EARTH[seed % EARTH.length]).multiplyScalar(0.84 + patch * 0.36);
    // Darker down in the runnels.
    const turn = Math.atan2(at.z - (lean[1] * at.y * at.y) / high, at.x - (lean[0] * at.y * at.y) / high);
    if (distance === 'far') color.multiplyScalar(Math.round((turn / Math.PI) * 5) % 2 ? 1.06 : 0.84);
    else
      color.multiplyScalar(1 - 0.24 * smoothstep(Math.abs(Math.sin((turn * ribs) / 2 + offset + at.y * 0.5)), 0.55, 1));
    color.lerp(EARTH_FOOT, 0.7 * (1 - smoothstep(at.y / high, 0, 0.25)));
    // Fresh earth, darker, at the tops where they build.
    color.lerp(EARTH_FRESH, 0.5 * smoothstep(at.y / high, 0.72, 0.95));
    color.multiplyScalar(1 - 0.25 * clamp(-normal.y, 0, 1));
  });
}
