// The glacier's ice: the shell of the cave that melt water has worn under it, and the broken front the glacier
// ends in. In the cave every wall is scooped into shallow bowls with sharp rims between them, as wind and water
// melt it, deep blue where the ice is thick and pale where the daylight comes through; the front is split by
// cracks from top to bottom, white on its shoulders, blue in the cracks, with the black ash of old eruptions in bands.
import * as THREE from 'three';
import { clamp, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { Faces } from './highlands-faces.js';

const DEEP = new THREE.Color('#0f5f94');
const BLUE = new THREE.Color('#2a94c4');
const CLEAR = new THREE.Color('#7fd6e8');
const LIGHT = new THREE.Color('#e4f8fb');
const SILT = new THREE.Color('#3a4347');
const WHITE = new THREE.Color('#f1f6f7');
const PALE = new THREE.Color('#bfe2ea');
const ASH = new THREE.Color('#454a4d');
const DIRT = new THREE.Color('#7f8a8d');

/** How far apart the scoops in the cave's walls are, along it and round it. */
const SCOOP = 1.7;

/**
 * How far the wall of the cave stands out from its even curve at a place `u` metres along and `v` round, from 0 in the
 * middle of a scoop to 1 on the rim between two: the distance to the nearest middles of a lattice shaken loose.
 */
export function scooped(u, v, seed = 1) {
  const [cu, cv] = [Math.floor(u / SCOOP), Math.floor(v / SCOOP)];
  let [first, second] = [Infinity, Infinity];
  for (let i = cu - 1; i <= cu + 1; i++) {
    for (let j = cv - 1; j <= cv + 1; j++) {
      const mu = (i + 0.5 + (valueNoise(i * 7.3, j * 5.1, seed) - 0.5) * 0.9) * SCOOP;
      const mv = (j + 0.5 + (valueNoise(i * 3.7, j * 9.7, seed + 1) - 0.5) * 0.9) * SCOOP;
      const d = Math.hypot(u - mu, v - mv);
      if (d < first) [first, second] = [d, first];
      else if (d < second) second = d;
    }
  }
  return 1 - smoothstep(second - first, 0, SCOOP * 0.62);
}

/**
 * The inside of the cave, written into `faces` a slice at a time (see core/slices.js). `cave` is { length, at, half, high, thin,
 * seed }: `at(s)` is the middle of its floor `s` metres in, with the direction (dx, dz) it goes; `half(s)` is half its
 * width and `high(s)` its height there; `thin(s)` is how much daylight comes through its roof, from 0 to 1. It closes
 * where `half` runs out. Every face looks inwards, and none stands closer to the middle than `half` and `high` say.
 */
export function* layCave(cave, faces, { step = 0.85, round = 22 } = {}) {
  const { length, at, half, high, thin = () => 0, seed = 1 } = cave;
  const rows = [];
  const count = Math.ceil(length / step);
  for (let k = 0; k <= count; k++) {
    if (k % 12 === 11) yield 'cave';
    const s = (length * k) / count;
    const p = at(s);
    const [w, h, light] = [half(s), high(s), thin(s)];
    rows.push(
      Array.from({ length: round + 1 }, (_, i) => {
        // From the floor on the left, up over the roof and down to the floor on the right.
        const a = Math.PI * (i / round);
        const [across, up] = [-Math.cos(a), Math.sin(a) ** 0.72];
        const rim = scooped(s, (a * (w + h)) / 2, seed);
        const swell = valueNoise(s / 5, a * 1.6, seed + 5);
        // Everything is hollowed out from the even curve, never in from it.
        const out = 0.12 + (1 - rim) * 0.42 + swell * 0.7;
        const x = across * (w + out);
        const y = up * (h + out) - (i === 0 || i === round ? 0.5 : 0);
        const low = smoothstep(y, 1.5, 0.1);
        const roof = smoothstep(up, 0.72, 1) * light;
        const color = DEEP.clone().lerp(BLUE, 0.25 + 0.55 * swell);
        color.lerp(CLEAR, clamp(rim * 0.5 + roof * 0.9, 0, 1));
        color.lerp(LIGHT, clamp(roof * 1.1 - 0.25, 0, 1) * (0.5 + 0.5 * rim));
        // A line of ash or two in the ice, and the silt the melt water leaves along the foot.
        const band = Math.abs(((y + s * 0.07 + swell * 0.5) % 2.6) - 1.3);
        if (band < 0.1) color.lerp(ASH, 0.55);
        color.lerp(SILT, low * 0.7);
        return { x: p.x - p.dz * x, y: p.y + y, z: p.z + p.dx * x, color };
      }),
    );
  }
  const inward = new THREE.Vector3();
  for (let k = 0; k < rows.length - 1; k++) {
    const [one, two] = [rows[k], rows[k + 1]];
    const s = (length * (k + 0.5)) / count;
    const p = at(s);
    for (let i = 0; i < round; i++) {
      const [a, b, c, d] = [one[i], one[i + 1], two[i + 1], two[i]];
      inward.set(p.x - (a.x + c.x) / 2, p.y + high(s) * 0.35 - (a.y + c.y) / 2, p.z - (a.z + c.z) / 2);
      faces.quad(a, b, c, d, [a.color, b.color, c.color, d.color], inward);
    }
  }
}

/**
 * The front of the glacier, written into `faces` a slice at a time. `front` is { length, at, foot, tall, back, seed }: `at(s)` is where
 * its foot runs, with the direction (nx, nz) it looks; `foot(x, z)` the ground before it; `tall(s)` how high it stands;
 * and `back` how far behind its brink it is broken before the smooth ice of the ground takes over.
 */
export function* laySnout(front, faces, { step = 1.5 } = {}) {
  const { length, at, foot, tall, back = 14, seed = 1 } = front;
  // The ash of old eruptions lies in it in thin black lines, between the levels of each of these pairs.
  const levels = [-0.06, 0.06, 0.2, 0.31, 0.337, 0.44, 0.55, 0.572, 0.8, 1];
  const ashen = [3, 6];
  const behind = [0.12, 0.3, 0.55, 0.8, 1];
  const count = Math.ceil(length / step);
  const rows = [];
  for (let k = 0; k <= count; k++) {
    if (k % 12 === 11) yield 'snout';
    const s = (length * k) / count;
    const p = at(s);
    const height = tall(s);
    const ground = foot(p.x, p.z);
    // Cracks run back into it every so often, and the towers between them lean out and stand higher or lower.
    const cell = s / 7 + (valueNoise(s / 16, 3, seed) - 0.5) * 1.6;
    const crack = 1 - smoothstep(Math.abs(cell - Math.round(cell)) * 2, 0.06, 0.42);
    const tower = valueNoise(Math.floor(cell + 0.5) * 3.7, 9, seed + 2);
    const crown = height * (0.8 + 0.28 * tower) * (1 - crack * 0.24);
    // Every tower has slid down by its own little way, and the lines with it.
    const slid = (tower - 0.5) * 0.04 + (valueNoise(s / 18, 5, seed + 8) - 0.5) * 0.03;
    const row = [];
    row.ashen = valueNoise(s / 20, 7, seed + 5) > 0.3;
    const put = (out, y, color) => row.push({ x: p.x + p.nx * out, y, z: p.z + p.nz * out, color });
    for (const [i, t] of levels.entries()) {
      // Both edges of a line lie in the same face, and level, whatever the ice over them has lost.
      const skin = ashen.includes(i - 1) ? levels[i - 1] : t;
      const rough =
        (valueNoise(s / 2.2, skin * 6, seed + 4) - 0.5) * 1.5 + (valueNoise(s / 6, skin * 2.2, seed + 6) - 0.5) * 2.4;
      const lean = (tower - 0.45) * 2.6 * t + (1 - t) * 1.1 - t * t * 1.4;
      const out = lean + rough * (t < 0 ? 0.3 : 1) - crack * (1.2 + 3.6 * t);
      const y =
        ground + (i >= 3 && i <= 7 ? (t + slid) * height * 0.78 : Math.max(t, -0.06) * crown) + (t < 0 ? -0.6 : 0);
      const color = PALE.clone().lerp(WHITE, clamp(0.25 + t * 0.6 + rough * 0.18, 0, 1));
      color.lerp(BLUE, clamp(crack * 0.95 + (rough < -0.7 ? 0.3 : 0), 0, 0.9));
      color.lerp(DIRT, smoothstep(t, 0.24, 0) * 0.7);
      put(out, y, color);
    }
    for (const t of behind) {
      const broken = (1 - t) * (valueNoise(s / 3, t * 5, seed + 7) - 0.5) * 3.2;
      const y = ground + lerp(crown, height, t) + broken - crack * (1 - t) * height * 0.2;
      put(
        -t * back - 0.4,
        y,
        WHITE.clone()
          .lerp(PALE, valueNoise(s / 4, t * 3, seed + 9) * 0.6)
          .lerp(BLUE, crack * (1 - t) * 0.7),
      );
    }
    rows.push(row);
  }
  const out = new THREE.Vector3();
  for (let k = 0; k < rows.length - 1; k++) {
    const [one, two] = [rows[k], rows[k + 1]];
    const p = at((length * (k + 0.5)) / count);
    for (let i = 0; i < one.length - 1; i++) {
      const [a, b, c, d] = [one[i], two[i], two[i + 1], one[i + 1]];
      const top = i >= levels.length - 1;
      out.set(top ? p.nx * 0.2 : p.nx, top ? 1 : 0.25, top ? p.nz * 0.2 : p.nz);
      const black = ashen.includes(i) && one.ashen && two.ashen;
      faces.quad(a, b, c, d, black ? ASH : [a.color, b.color, c.color, d.color], out);
    }
  }
}
