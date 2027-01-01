// The glacier's ice: the shell of the cave that melt water has worn under it, and the broken front the glacier
// ends in. In the cave every wall is scooped into shallow bowls with sharp rims between them, as wind and water
// melt it, deep blue where the ice is thick and pale where the daylight comes through; the front is broken into towers
// that lean and fall, white on their shoulders, blue in the cracks between them, with the ash of old eruptions in grey layers.
import * as THREE from 'three';
import { clamp, createRandom, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { Faces } from './highlands-faces.js';

const DEEP = new THREE.Color('#0f5f94');
const BLUE = new THREE.Color('#3d93bd');
const CLEAR = new THREE.Color('#8ccbe0');
const LIGHT = new THREE.Color('#e4f8fb');
const SILT = new THREE.Color('#3a4347');
const WHITE = new THREE.Color('#f1f6f7');
const PALE = new THREE.Color('#c6dde5');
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
        const y = up * (h + out) - (i === 0 || i === round ? 1.4 : 0);
        const low = smoothstep(y, 1.5, 0.1) * smoothstep(h, 3, 6);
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
  // Its far end is closed: all of the last ring comes down together to one place under the floor.
  const last = at(length);
  const end = { x: last.x + last.dx * 0.6, y: last.y - 1, z: last.z + last.dz * 0.6 };
  rows.push(rows.at(-1).map(({ color }) => ({ ...end, color })));
  const inward = new THREE.Vector3();
  for (let k = 0; k < rows.length - 1; k++) {
    const [one, two] = [rows[k], rows[k + 1]];
    const s = (length * Math.min(k + 0.5, count - 0.5)) / count;
    const p = at(s);
    for (let i = 0; i < round; i++) {
      const [a, b, c, d] = [one[i], one[i + 1], two[i + 1], two[i]];
      inward.set(p.x - (a.x + c.x) / 2, p.y + high(s) * 0.35 - (a.y + c.y) / 2, p.z - (a.z + c.z) / 2);
      faces.quad(a, b, c, d, [a.color, b.color, c.color, d.color], inward);
    }
  }
}

/** The layers old eruptions have left in the ice, from how high to how high over the plain, and each one's own grey: they run on from one tower to the next. */
const LAYERS = [
  [4.6, 6.6, '#a3b6bf'],
  [6.6, 7.05, '#66727a'],
  [13.2, 13.5, '#7a8890'],
  [15.4, 19.2, '#b9ccd4'],
  [19.2, 19.55, '#76858d'],
].map(([from, to, tone]) => ({ from, to, tone: new THREE.Color(tone) }));
const EDGES = LAYERS.flatMap(({ from, to }) => [from, to]).filter((y, i, all) => !i || y > all[i - 1]);

/** How far the layers have been lifted or let down at a place along the front: they sag and rise in long waves. */
const sagAt = (s, seed) =>
  (valueNoise(s / 58, 2.5, seed + 20) - 0.5) * 15 + (valueNoise(s / 21, 7.5, seed + 21) - 0.5) * 3;

/**
 * One tower of ice standing at { x, z }, or a block of it lying about: a crooked prism with `corners` round it as [x, z] from its
 * middle, from `low` up to `high`, leaning over by `lean` [x, z] at its top, where it is `taper` as wide, its top cut aslant by
 * `slant` [x, z] and broken to a peak `peak` over that. `layers`, if it stands where it broke off, is how far its layers have
 * moved with it; `see(nx, nz)` says which sides show; `tint(y, nx, nz)` is the ice's own colour, and `under` that of its foot, if it hangs.
 */
function tower(
  faces,
  { x, z, corners, low, high, lean, taper, slant, peak, layers = null, see = () => true, tint, under = null },
) {
  const n = corners.length;
  const rough = (i, y) => valueNoise(i * 5.3 + x, y + z, 81);
  const top = corners.map(([cx, cz]) => high + cx * slant[0] + cz * slant[1]);
  const levels = [low];
  if (layers !== null)
    for (const y of EDGES) if (y + layers > low + 0.4 && y + layers < high - 1.2) levels.push(y + layers);
  // It has split off in slabs, so a side of it does not go up in one face: every few metres its corners step in or out.
  const breaks = Math.floor((high - low) / 7);
  for (let k = 1; k <= breaks; k++) levels.push(low + ((high - low) * (k - 0.5 + rough(k, 0) * 0.9)) / (breaks + 0.6));
  levels.sort((a, b) => a - b);
  levels.push(null);
  const tall = high - low;
  const at = (i, y) => {
    const t = (y - low) / tall;
    const step = 1 + (breaks ? (rough(i, y / 5.5) - 0.5) * 0.36 * Math.min(1, (1 - t) * 5) : 0);
    const wide = lerp(1, taper, t ** 1.5) * step;
    return { x: x + corners[i][0] * wide + lean[0] * t, y, z: z + corners[i][1] * wide + lean[1] * t };
  };
  const out = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [a, b] = [corners[i], corners[j]];
    out.set(b[1] - a[1], 0, a[0] - b[0]).normalize();
    if (out.x * (a[0] + b[0]) + out.z * (a[1] + b[1]) < 0) out.negate();
    if (!see(out.x, out.z)) continue;
    for (let k = 0; k < levels.length - 1; k++) {
      const [y0, y1] = [levels[k], levels[k + 1]];
      const mid = (y0 + (y1 ?? (top[i] + top[j]) / 2)) / 2;
      const layer = layers === null ? null : LAYERS.find(one => mid - layers > one.from && mid - layers < one.to);
      const color = layer
        ? layer.tone.clone().lerp(tint(mid, out.x, out.z), lerp(0.25, 0.75, valueNoise(x / 34, layer.from, 83)))
        : [
            tint(y0, out.x, out.z),
            tint(y0, out.x, out.z),
            tint(y1 ?? top[j], out.x, out.z),
            tint(y1 ?? top[i], out.x, out.z),
          ];
      faces.quad(at(i, y0), at(j, y0), at(j, y1 ?? top[j]), at(i, y1 ?? top[i]), color, out);
    }
  }
  if (under)
    for (let i = 0; i < n; i++)
      faces.triangle(at(i, low), at((i + 1) % n, low), { x, y: low - 0.3, z }, under, { x: 0, y: -1, z: 0 });
  const head = { x: x + lean[0] + corners[0][0] * 0.2, y: high + peak, z: z + lean[1] + corners[0][1] * 0.2 };
  const white = WHITE.clone().lerp(PALE, 0.15 + 0.5 * valueNoise(x, z, 77));
  for (let i = 0; i < n; i++)
    faces.triangle(at(i, top[i]), at((i + 1) % n, top[(i + 1) % n]), head, white, { x: 0, y: 1, z: 0 });
}

/** The colours of a tower that stands on `ground`, `full` metres high, and looks out by (nx, nz): `hue`, from 0 to 1, is its own. */
const frontTint = ({ ground, full, nx, nz, hue, row = 0 }) => {
  const tones = [WHITE, PALE, CLEAR];
  return (y, ox, oz) => {
    const t = clamp((y - ground) / full, 0, 1);
    const face = ox * nx + oz * nz;
    const color = PALE.clone().lerp(tones[Math.floor(hue * 2.99)], hue > 0.67 ? 0.35 : 0.7);
    // Blue where it looks along the front into a crack, and grey with stones at its foot.
    color.lerp(BLUE, smoothstep(face, 0.7, 0) * lerp(0.7, 0.25, t));
    color.lerp(DEEP, smoothstep(face, 0.4, -0.2) * (1 - t) * 0.6);
    if (row > 0) color.lerp(BLUE, 0.4 * (1 - t));
    return color.lerp(DIRT, smoothstep(y - ground, 4.5 + hue * 3, 0.5) * 0.78);
  };
};

/** The corners of a crooked block `wide` along (dx, dz) and `deep` across it, from its middle. */
function crooked(random, dx, dz, wide, deep, count = 5) {
  const turn = random() * Math.PI * 2;
  return Array.from({ length: count }, (_, i) => {
    const a = turn + ((i + (random() - 0.5) * 0.55) / count) * Math.PI * 2;
    const [u, v] = [Math.cos(a) * wide * (0.5 + random() * 0.1), Math.sin(a) * deep * (0.5 + random() * 0.1)];
    return [dx * u - dz * v, dz * u + dx * v];
  });
}

/**
 * The broken front of the glacier, written into `faces` a slice at a time. `front` is { path, foot, top, skip, seed }: `path` is where it
 * stands, with the ice on its left; `foot(x, z)` is the ground before it or the water, `top(x, z)` how high the ice stands,
 * and `skip(x, z)` is true where none of it is wanted. Towers of all widths stand along it in three rows, leaning, some
 * sunk or fallen against the next, with blue cracks between them; the last row runs into the smooth ice behind. Heights
 * of the layers are over `plain`. Gives back the blocks that lie before it, { x, z, radius }.
 */
export function* layFront(front, faces, { plain = 0 } = {}) {
  const { path, foot, top, skip = () => false, seed = 1 } = front;
  const random = createRandom(seed * 157 + 3);
  for (const [row, { back, deep, from, to }] of [
    { back: 1.5, deep: 6.5, from: 3, to: 15 },
    { back: 6, deep: 8, from: 4, to: 14 },
    { back: 12, deep: 9, from: 6, to: 17 },
  ].entries()) {
    let count = 0;
    for (let s = -2 - row * 3; s < path.length; ) {
      if (++count % 7 === 0) yield 'ice front';
      const wide = lerp(from, to, random() ** 1.5);
      const p = path.at(Math.max(0, Math.min(path.length, s + wide / 2)));
      // The ice lies on the left of the way its front runs.
      const [nx, nz] = [-p.dz, p.dx];
      const out = -back + (random() - 0.5) * 2.6;
      const [x, z] = [p.x + nx * out, p.z + nz * out];
      const [chance, sunk, slip, own] = [random(), random(), random(), random()];
      // Here and there one is gone altogether and leaves a gap that shows what stands behind.
      const crack = row === 0 && chance < 0.16 ? 0.4 * wide : random() < 0.3 ? 0.9 : 0.1;
      s += wide + crack - 0.6;
      if ((row === 0 && chance < 0.16) || skip(x, z)) continue;
      const ground = foot(x + nx * 3, z + nz * 3);
      // In long stretches of it the ice has come down of late and stands low and broken, in others it stands as high as it ever does.
      const stand = lerp(
        0.5,
        1.12,
        smoothstep(valueNoise(s / 37, 4.5, seed + 23) + (valueNoise(s / 13, 1.5, seed + 24) - 0.5) * 0.3, 0.28, 0.6),
      );
      const full = (top(x, z) - ground) * lerp(stand, 1, row * 0.3);
      const fallen = row === 0 && chance > 0.86;
      const share = fallen
        ? 0.42 + 0.2 * sunk
        : row === 0
          ? 0.52 + 0.5 * sunk
          : row === 1
            ? 0.72 + 0.4 * sunk
            : 0.86 + 0.26 * sunk;
      const high = ground + full * share;
      const lean = fallen ? [0.42, (slip - 0.5) * 0.7] : [(own - 0.35) * 0.2, (slip - 0.5) * 0.3];
      const tall = high - ground;
      const hue = random();
      tower(faces, {
        x,
        z,
        corners: crooked(random, p.dx, p.dz, wide * 1.12, deep * 1.15, row === 2 ? 5 : 6),
        low: row === 0 ? ground - 1.5 : row === 1 ? ground - 0.5 : ground + full * 0.4,
        high,
        lean: [(nx * lean[0] + p.dx * lean[1]) * tall, (nz * lean[0] + p.dz * lean[1]) * tall],
        taper: random() < 0.45 ? lerp(0.3, 0.6, own) : lerp(0.66, 1, own),
        slant: [(random() - 0.5) * 0.75, (random() - 0.5) * 0.75],
        peak: random() < 0.5 ? 0.8 + random() * 2.6 : random() * 0.4,
        layers: plain + sagAt(s, seed) + (slip - 0.5) * 1.5 - (1 - share) * (fallen ? 6 : 2.5),
        see: (ox, oz) => ox * nx + oz * nz > (row === 2 ? 0.1 : -0.35),
        tint: frontTint({ ground, full, nx, nz, hue, row }),
      });
    }
  }
  // What has come down: blocks of every size, whole and split, in a grey heap at its foot and further out by themselves.
  const blocks = [];
  for (let k = 0; k < path.length / 3.2; k++) {
    if (k % 12 === 11) yield 'ice front';
    const p = path.at(random() * path.length);
    const [nx, nz] = [-p.dz, p.dx];
    const away = 3.5 + random() ** 2 * 17;
    const [x, z] = [p.x + nx * away, p.z + nz * away];
    const size = (1.1 + random() ** 2 * 4.2) * (1 - away / 40);
    const turn = random() * Math.PI;
    const [dx, dz] = [Math.cos(turn), Math.sin(turn)];
    const [dirty, hue] = [random(), random()];
    if (skip(x, z)) continue;
    const ground = foot(x, z);
    tower(faces, {
      x,
      z,
      corners: crooked(random, dx, dz, size * 1.5, size, 5),
      low: ground - size * 0.3,
      high: ground + size * (0.45 + 0.5 * random()),
      lean: [(random() - 0.5) * size * 0.5, (random() - 0.5) * size * 0.5],
      taper: 0.6 + 0.3 * random(),
      slant: [(random() - 0.5) * 0.8, (random() - 0.5) * 0.8],
      peak: random() * size * 0.25,
      tint: (y, ox, oz) =>
        PALE.clone()
          .lerp(hue < 0.4 ? CLEAR : WHITE, 0.6)
          .lerp(BLUE, smoothstep(ox * nx + oz * nz, 0.3, -0.6) * 0.4)
          .lerp(DIRT, clamp(dirty * 1.1 - (y - ground) * 0.12, 0, 0.8)),
    });
    blocks.push({ x, z, radius: size * 0.7 });
  }
  return blocks;
}

/**
 * The back of the glacier where the ground does not come up to it: behind its front, and over the cave, whose way is cut into the
 * ground. `spot(i, j)` gives the corners of a net as { x, z }, `top(x, z)` how high the ice is, `ground(x, z)` what is under it and
 * `rough(x, z)` how broken it is, 0 to 1; a square of it that lies wholly under the ground is left out.
 */
export function* layIceTop({ across, along, spot, top, ground, rough, wanted, seed = 1 }, faces) {
  const net = [];
  for (let j = 0; j <= along; j++) {
    const line = [];
    for (let i = 0; i <= across; i++) {
      const { x, z } = spot(i, j);
      const broken = rough(x, z);
      const split = Math.abs(valueNoise(x / 9 + 3, z / 9 + 8, seed) - 0.5) * 2;
      const y =
        top(x, z) +
        broken * ((valueNoise(x / 4, z / 4, seed + 1) - 0.5) * 3.4 - (1 - smoothstep(split, 0, 0.35)) * 3.2);
      const color = WHITE.clone()
        .lerp(PALE, 0.3 + 0.5 * valueNoise(x / 6, z / 6, seed + 2))
        .lerp(BLUE, broken * (1 - smoothstep(split, 0, 0.4)) * 0.65);
      line.push({ x, y, z, color, over: y - ground(x, z), wanted: wanted(x, z) });
    }
    net.push(line);
    if (j % 6 === 5) yield 'ice';
  }
  const up = { x: 0, y: 1, z: 0 };
  for (let j = 0; j < along; j++) {
    for (let i = 0; i < across; i++) {
      const [a, b, c, d] = [net[j][i], net[j][i + 1], net[j + 1][i + 1], net[j + 1][i]];
      if (![a, b, c, d].every(p => p.wanted) || [a, b, c, d].every(p => p.over < 0)) continue;
      faces.quad(a, b, c, d, [a.color, b.color, c.color, d.color], up);
    }
    if (j % 6 === 5) yield 'ice';
  }
}

/** How much further than evenly the edge of the cave's mouth has melted away at the angle `a` round it, in metres. */
const wornBy = (a, seed) => 1.1 * valueNoise(a * 2.6, 7, seed + 3) + 0.35 * valueNoise(a * 7, 9, seed + 3);

/**
 * The thick edge of the mouth of the cave, of the cave's own ice: from the arch of the wall before it (see layMouth, which has the same
 * `seed`) in under the hollows of the cave, and out behind them again, so that nothing shows between the two.
 */
export function layLip(cave, faces, { round = 22, seed = 1 } = {}) {
  const ring = (s, wider, ahead = 0) =>
    Array.from({ length: round + 1 }, (_, i) => {
      const a = Math.PI * (i / round);
      // Its inner edge runs now further in, now less far.
      const deep = s && s + 1.3 * (valueNoise(a * 3.1, 2, seed + 6) - 0.5);
      const q = cave.at(deep);
      const more = wider(a);
      const across = -Math.cos(a) * (cave.half(deep) + more);
      const up = Math.sin(a) ** 0.72 * (cave.high(deep) + more) - (i === 0 || i === round ? 1.4 : 0);
      const color = CLEAR.clone().lerp(BLUE, 0.15 + 0.7 * valueNoise(a * 4, s, seed + 4));
      color.lerp(LIGHT, smoothstep(up, 3.5, 7) * 0.25).lerp(SILT, smoothstep(up, 1.5, 0.1) * 0.6);
      return { x: q.x - q.dz * across - q.dx * ahead, y: q.y + up, z: q.z + q.dx * across - q.dz * ahead, color };
    });
  const scoop = k => a => 0.1 - 0.45 * valueNoise(a * 3.4, k, seed + 8);
  const rings = [
    ring(0, a => 0.5 + wornBy(a, seed), 1.2),
    ring(0, scoop(1)),
    ring(1.3, scoop(2)),
    ring(2.6, () => 0),
    ring(3, () => 1.8),
  ];
  const { x, y, z, dx, dz } = cave.at(1);
  for (let k = 0; k < rings.length - 1; k++)
    for (let i = 0; i < round; i++) {
      const [a, b, c, d] = [rings[k][i], rings[k][i + 1], rings[k + 1][i + 1], rings[k + 1][i]];
      const middle = { x: x - (a.x + c.x) / 2, y: y + 2 - (a.y + c.y) / 2, z: z - (a.z + c.z) / 2 };
      const last = k === rings.length - 2;
      faces.quad(a, b, c, d, [a.color, b.color, c.color, d.color], last ? { x: dx, y: 0, z: dz } : middle);
    }
}

/**
 * The mouth of the cave: a wall of ice about the opening, from the cave's own edge out to `wide` metres either side of its middle and up to
 * `high`, broken along its top. `cave` is as layCave has it; it is laid at its beginning, facing out. Before that wall stand slabs of the
 * front on either side, and others hang over the arch where the ice under them has gone. Heights of the layers are over `plain`.
 * Gives back the slabs a car can come up against, { x, z, radius }.
 */
export function layMouth(cave, faces, { wide, high, round = 22, seed = 1, plain = 0 }) {
  const p = cave.at(0);
  const [w, h] = [cave.half(0), cave.high(0)];
  const out = { x: -p.dx, y: 0.15, z: -p.dz };
  const place = (across, up, ahead) => ({
    x: p.x - p.dz * across - p.dx * ahead,
    y: p.y + up,
    z: p.z + p.dx * across - p.dz * ahead,
  });
  const rings = [0, 0.22, 0.6, 1].map((t, k) =>
    Array.from({ length: round + 1 }, (_, i) => {
      const a = Math.PI * (i / round);
      const [c, u] = [-Math.cos(a), Math.sin(a) ** 0.72];
      // From the arch of the opening out to a square with a ragged edge.
      const grow = Math.min(wide / Math.max(Math.abs(c), 1e-3), high / Math.max(Math.sin(a), 1e-3));
      const [sx, sy] = [c * grow, Math.sin(a) * grow];
      const ragged = k === 3 ? (valueNoise(i * 0.9, 3, seed) - 0.5) * 3 * u : 0;
      const rough = k ? (valueNoise(i * 1.3, k * 2.1, seed + 1) - 0.4) * 2.4 : 0;
      const worn = 0.5 + wornBy(a, seed);
      const across = lerp(c * (w + worn), sx, t);
      const up = lerp(u * (h + worn), sy, t) + ragged - (i === 0 || i === round ? 0.8 : 0);
      const color = [CLEAR, BLUE, PALE, WHITE][k].clone().lerp(PALE, 0.25 + 0.3 * valueNoise(i, k * 3, seed + 2));
      return { ...place(across, up, 1.2 + rough - t * 1.6), color: color.lerp(DIRT, smoothstep(up, 2.6, 0) * 0.7) };
    }),
  );
  for (let k = 0; k < rings.length - 1; k++)
    for (let i = 0; i < round; i++) {
      const [a, b, c, d] = [rings[k][i], rings[k][i + 1], rings[k + 1][i + 1], rings[k + 1][i]];
      faces.quad(a, b, c, d, [a.color, b.color, c.color, d.color], out);
    }
  const random = createRandom(seed * 181 + 9);
  const solid = [];
  const slab = ({ across, ahead, thick, deep, low, top, lean, under = null }) => {
    const { x, y, z } = place(across, low, ahead);
    const full = p.y + high - y;
    tower(faces, {
      x,
      z,
      corners: crooked(random, -p.dz, p.dx, thick, deep, 6),
      low: y,
      high: p.y + top,
      lean: [-p.dz * lean - p.dx * 0.6, p.dx * lean - p.dz * 0.6],
      taper: 0.78 + random() * 0.2,
      slant: [(random() - 0.5) * 0.6, (random() - 0.5) * 0.6],
      peak: random() * 2.2,
      layers: plain + 1.6 + (random() - 0.5) * 1.6 - (under ? 0.8 : 0),
      see: (ox, oz) => ox * out.x + oz * out.z > -0.5,
      tint: frontTint({
        ground: under ? y - 6 : y,
        full: under ? full + 6 : full,
        nx: out.x,
        nz: out.z,
        hue: random(),
      }),
      under,
    });
    if (!under) solid.push({ x, z, radius: thick * 0.55 });
  };
  // Those beside it keep clear of the opening, however crooked they are.
  for (const side of [-1, 1])
    for (const [from, thick, share, ahead] of [
      [0.7, 3.4, 0.62, 0.6],
      [3.9, 4.6, 0.96, -0.6],
      [8, 4.2, 0.74, 0.2],
    ])
      slab({
        across: side * (w + from + thick * 0.7),
        ahead: ahead + random() * 0.8,
        thick,
        deep: 4.4,
        low: -1.6,
        top: high * (share + random() * 0.14),
        lean: side * (random() - 0.6) * 1.6,
      });
  // And over it, each as low as the arch lets it.
  const over = 5;
  for (let k = 0; k < over; k++) {
    const thick = 3.6 + random() * 1.6;
    const across = ((k + 0.5) / over - 0.5) * 2 * (w + 1.4) + (random() - 0.5) * 0.8;
    const inner = Math.max(0, Math.abs(across) - thick * 0.7) / (w + 0.6);
    const arch = (h + 0.6) * Math.max(0, 1 - inner ** 2) ** 0.36;
    slab({
      across,
      ahead: 0.4 + random() * 1.5,
      thick,
      deep: 3.8,
      low: arch + 0.5 + random() * 1.3,
      top: high * (0.8 + random() * 0.26),
      lean: (random() - 0.5) * 1.4,
      under: DEEP,
    });
  }
  return solid;
}
