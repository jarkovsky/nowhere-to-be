// The stone and the earth that stand up out of the savanna: the bald granite domes of a kopje, the round boulders that
// lie on and between them, the one that is balanced and rings when it is struck, and the towers termites build.
//
// Granite like this comes off in skins, as an onion does: a dome is smooth and steep-sided, with a step here and there
// where a skin has broken away, and dark streaks down it where the rain runs. Every shape stands with its foot well under
// the origin, so that it can be set on uneven ground, and has a plain 'far' one of the same size.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, createRandom, smoothstep, valueNoise } from '../../core/math.js';

const GRANITE = new THREE.Color('#a8968a');
const PINK = new THREE.Color('#b99a86');
const LICHEN = new THREE.Color('#a9a578');
const STREAK = new THREE.Color('#6d625a');
const SHADED = new THREE.Color('#7f6d60');
const EARTH = ['#a8623c', '#b27046', '#9c5a38'].map(hex => new THREE.Color(hex));
const EARTH_FOOT = new THREE.Color('#8a5a3c');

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

const DETAIL = { near: 15, mid: 7, far: 3 };

/**
 * A bald dome of granite `wide` by `long` metres across and `high` metres over the ground, its foot `deep` under it.
 * `steps` skins have broken off it, each leaving a ledge a hand to a man high.
 */
export function graniteDomeGeometry(
  seed,
  { wide = 30, long = 24, high = 16, deep = 4, steps = 3, distance = 'near' } = {},
) {
  const random = createRandom(seed * 131 + 7);
  const geometry = ball(DETAIL[distance]);
  const { position } = geometry.attributes;
  const offset = random() * 60;
  // A skin's edge: a plane that cuts the dome, beyond which the stone stands lower.
  const skins = Array.from({ length: steps }, (_, i) => {
    const a = random() * Math.PI * 2;
    const up = 0.25 + random() * 0.7;
    return {
      way: new THREE.Vector3(Math.cos(a), up, Math.sin(a)).normalize(),
      from: 0.42 + 0.14 * i + random() * 0.1,
      off: 0.03 + random() * 0.025,
    };
  });
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    const wave = noise3(p.x * 1.7 + offset, p.y * 1.7, p.z * 1.7, 5);
    let r = 1 + wave * 0.22 + noise3(p.x * 4 + offset, p.y * 4, p.z * 4, 9) * 0.05;
    for (const { way, from, off } of skins) {
      const over = p.dot(way) - from + noise3(p.x * 3, p.y * 3 + offset, p.z * 3, 21) * 0.16;
      r -= off * (1 - smoothstep(over, -0.07, 0.07));
    }
    // Steep sides under a broad crown.
    const flat = Math.hypot(p.x, p.z);
    const swell = flat > 1e-6 ? Math.min(flat ** 0.72, 1) / flat : 1;
    const y = p.y >= 0 ? p.y ** 1.12 * high * r : p.y * deep;
    position.setXYZ(i, p.x * swell * r * (wide / 2), y, p.z * swell * r * (long / 2));
  }
  return painted(geometry, (color, at, normal) => {
    const patch = valueNoise(at.x * 0.18 + offset, at.z * 0.18 + at.y * 0.12, 33);
    color.copy(GRANITE).lerp(PINK, patch);
    // Rain runs down the steep of it: streaks that change fast round the dome and slowly down it.
    const turn = Math.atan2(at.z / long, at.x / wide);
    const run = smoothstep(
      valueNoise(Math.cos(turn) * 3.2 + offset, Math.sin(turn) * 3.2 + at.y * 0.02, 41),
      0.5,
      0.78,
    );
    color.lerp(STREAK, run * smoothstep(1 - normal.y, 0.12, 0.45) * 0.62);
    color.lerp(LICHEN, 0.3 * smoothstep(normal.y, 0.72, 0.95) * smoothstep(patch, 0.45, 0.75));
    color.lerp(SHADED, 0.6 * (1 - smoothstep(at.y / high, 0, 0.22)) + 0.4 * clamp(-normal.y, 0, 1));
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
    const patch = valueNoise(at.x * 1.3 + offset, at.z * 1.3 - at.y, 31);
    color.copy(GRANITE).lerp(PINK, patch);
    color.lerp(LICHEN, 0.45 * smoothstep(normal.y, 0.5, 0.9) * smoothstep(patch, 0.5, 0.7));
    color.lerp(SHADED, 0.65 * (1 - smoothstep(at.y, -0.1, 0.45)) + 0.35 * clamp(-normal.y, 0, 1));
  });
}

/** How high the ringing rock's seat is, and the rock that sits on it: { seat, rock }, the rock about the place it touches. */
export const RINGING_ROCK = { seat: 1.5, high: 4, wide: 4.3 };

/**
 * The balanced rock, in two pieces so that the upper can tremble when it rings: `seat`, a worn stump on the dome, and
 * `rock`, an egg of granite taller than two men, whose origin is the hand's breadth it stands on.
 */
export function ringingRockGeometry(distance = 'near') {
  const { seat, high, wide } = RINGING_ROCK;
  const stump = ball({ near: 6, mid: 3, far: 1 }[distance]);
  const egg = ball({ near: 9, mid: 5, far: 2 }[distance]);
  const p = new THREE.Vector3();
  const tone = low => (color, at, normal) => {
    const patch = valueNoise(at.x * 0.9 + 7, at.z * 0.9 - at.y * 0.8, 31);
    color.copy(GRANITE).lerp(PINK, patch);
    // Worn bright in a ring round its middle, where it is struck.
    if (!low)
      color.lerp(
        new THREE.Color('#dcc5ae'),
        0.4 * smoothstep(0.8 - Math.abs(at.y - 1.6), 0, 0.7) * smoothstep(at.x, 0.4, 1.6),
      );
    color.lerp(LICHEN, 0.4 * smoothstep(normal.y, 0.55, 0.9) * smoothstep(patch, 0.45, 0.7));
    color.lerp(SHADED, 0.7 * clamp(-normal.y, 0, 1) + (low ? 0.4 * (1 - smoothstep(at.y, 0, 0.8)) : 0));
  };
  for (let i = 0; i < stump.attributes.position.count; i++) {
    p.fromBufferAttribute(stump.attributes.position, i);
    const lump = 1 + noise3(p.x * 1.6, p.y * 1.6, p.z * 1.6 + 5, 3) * 0.3;
    // Its top is nearly level, a little hollow round where the rock stands.
    const y = p.y > 0 ? Math.min(p.y ** 0.6, 0.97) * seat : p.y * 1.2;
    stump.attributes.position.setXYZ(i, p.x * lump * 1.75, y * (p.y > 0.6 ? 1 : lump), p.z * lump * 1.45);
  }
  for (let i = 0; i < egg.attributes.position.count; i++) {
    p.fromBufferAttribute(egg.attributes.position, i);
    const t = (p.y + 1) / 2;
    // Round below, broadest above the middle and leaning a little, so that it looks as if it must roll away.
    const girth =
      (0.94 + 0.2 * smoothstep(t, 0.1, 0.65)) * (1 + noise3(p.x * 1.5 + 3, p.y * 1.5, p.z * 1.5, 13) * 0.22);
    egg.attributes.position.setXYZ(
      i,
      (p.x * girth * wide) / 2 + 0.42 * t * t,
      // It stands on a worn flat no wider than a table.
      Math.max(t * high - 0.12, 0),
      (p.z * girth * wide * 0.82) / 2 - 0.14 * t,
    );
  }
  return { seat: painted(stump, tone(true)), rock: painted(egg, tone(false)) };
}

/**
 * A termites' tower: `high` metres of red earth, broad and lumpy at the foot, buttressed, and drawn up into a
 * leaning spire with lesser ones about it.
 */
export function termiteMoundGeometry(seed, { high = 3.4, distance = 'near' } = {}) {
  const random = createRandom(seed * 313 + 17);
  const [sides, rows] = { near: [26, 18], mid: [12, 8], far: [6, 4] }[distance];
  const lean = [(random() - 0.5) * 0.36, (random() - 0.5) * 0.36];
  const wide = high * (0.24 + random() * 0.07);
  const offset = random() * 50;
  // The lesser spires: which way, how high for the whole, how far out.
  const spires = Array.from({ length: 3 + Math.floor(random() * 3) }, () => ({
    turn: random() * Math.PI * 2,
    tall: 0.34 + random() * 0.42,
    broad: 0.34 + random() * 0.2,
    out: 0.5 + random() * 0.4,
  }));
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
      // Runnels the rain has cut between the ribs.
      r *= 1 + 0.09 * Math.sin(a * 7 + offset + y * 0.7) * (1 - t);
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
    color.copy(EARTH[seed % EARTH.length]).multiplyScalar(0.86 + patch * 0.3);
    color.lerp(EARTH_FOOT, 0.7 * (1 - smoothstep(at.y / high, 0, 0.25)));
    // Fresh earth, darker, at the tops where they build.
    color.multiplyScalar(1 - 0.18 * smoothstep(at.y / high, 0.78, 1) - 0.25 * clamp(-normal.y, 0, 1));
  });
}
