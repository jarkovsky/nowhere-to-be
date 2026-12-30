// What the camps are made of: ridge tents with their poles, seams, guy ropes and an open door,
// cloth that hangs, a ring of stones round a fire and logs to sit on.
import * as THREE from 'three';
import { terrainHeight } from '../terrain.js';
import { boulderGeometry } from '../rocks.js';
import { framer } from './frame.js';
import { toned } from './house.js';
import { cord, softSkin, sweep } from './timber.js';

const POLE = '#a98a5c';
const ROPE = '#ece4cd';
const rgb = (color, amount) => new THREE.Color(color).multiplyScalar(amount).toArray();

/**
 * A piece of cloth: `at(u, v)` gives the point [x, y, z] of it for u and v from 0 to 1, in `across` by `up`
 * pieces, its face where u turns to v anticlockwise. `color` is that side and `inside` the other,
 * and `tone(u, v)` and `dark(u, v)` how light each piece of the two is.
 */
export function drape(at, across, up, { color, inside = color, tone = () => 1, dark = tone }) {
  const [positions, colors] = [[], []];
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < up; j++) {
      const corner = (a, b) => at((i + a) / across, (j + b) / up);
      const [p, q, r, s] = [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)];
      const middle = [(i + 0.5) / across, (j + 0.5) / up];
      positions.push(...p, ...q, ...r, ...p, ...r, ...s, ...p, ...r, ...q, ...p, ...s, ...r);
      const [face, back] = [rgb(color, tone(...middle)), rgb(inside, dark(...middle))];
      for (let k = 0; k < 6; k++) colors.push(...face);
      for (let k = 0; k < 6; k++) colors.push(...back);
    }
  }
  return softSkin(positions, colors, 48);
}

/** A tent's sizes: half its width at the eaves, how high its ridge and its eaves are, half its length, and half the door's width and its height. */
const [EAVE_X, RIDGE_Y, EAVE_Y, LONG, DOOR_X, DOOR_Y] = [1.76, 2.3, 0.44, 2.1, 0.86, 1.98];

/**
 * A ridge tent of canvas standing at (x, z) with its door towards `rotation`: the roof sags between
 * the ridge pole and the eaves, which stand out over low walls, crossed poles hold it at each
 * end, and guy ropes run to pegs all round. One flap of the door is rolled up and the other
 * thrown back, and the bedding shows in the dark inside. `colors` are those of the roof's two slopes and of the ends and walls.
 */
export function* addTent(parts, x, z, rotation, colors = ['#d08d55', '#c98650', '#e0b27c']) {
  const y = terrainHeight(x, z) - 0.02;
  const frame = framer({ x, z, rotation }, y);
  const place = frame.at(0, 0, 0);
  const put = geometry => parts.add(geometry, null, place);
  const [left, right, ends] = colors;
  const seam = toned(left, 0.66);
  const gloom = '#8d7a5e';
  /** The roof's line at the height `up`, and how far down the canvas hangs under it at `z`. */
  const roofAt = (t, lz) => {
    const hang = 0.035 + 0.055 * Math.abs(Math.cos((lz / LONG) * Math.PI));
    return [EAVE_X * (1 - t), EAVE_Y + (RIDGE_Y - EAVE_Y) * t - hang * Math.sin(Math.PI * t)];
  };
  // Each breadth of canvas has faded a little in its own way.
  const breadth = u => 1 + [0.02, -0.05, 0.04, -0.02][Math.min(3, Math.floor(u * 4))];
  const depth = lz => 0.24 + 0.34 * Math.max(0, lz / LONG);
  for (const side of [-1, 1]) {
    const along = u => side * (LONG + 0.1) * (1 - 2 * u);
    const color = side < 0 ? left : right;
    put(
      drape(
        (u, v) => {
          const [rx, ry] = roofAt(v, along(u));
          return [side * rx, ry, along(u)];
        },
        8,
        4,
        { color, inside: gloom, tone: (u, v) => breadth(u) * (0.93 + 0.1 * v), dark: u => depth(along(u)) },
      ),
    );
    // The eaves' hem hangs down over the wall, tucked up between the ropes.
    put(
      drape(
        (u, v) => [
          side * (EAVE_X - 0.015 * v),
          EAVE_Y - (1 - v) * (0.1 + 0.035 * Math.abs(Math.sin(u * Math.PI * 4))),
          along(u),
        ],
        8,
        1,
        { color, tone: () => 0.86 },
      ),
    );
    put(
      drape((u, v) => [side * (1.66 - 0.04 * v), -0.42 + v * (EAVE_Y + 0.44), (along(u) * LONG) / (LONG + 0.1)], 4, 1, {
        color: ends,
        inside: gloom,
        tone: () => 0.8,
        dark: u => depth(along(u)) * 0.8,
      }),
    );
    // The seams between the breadths, down the slope.
    for (const k of [-1, 0, 1]) {
      const lz = (k * (LONG + 0.1)) / 2;
      const line = [0.02, 0.25, 0.5, 0.75, 0.98].map(t => {
        const [rx, ry] = roofAt(t, lz);
        return [side * (rx + 0.008), ry + 0.01, lz];
      });
      put(sweep(line, { radius: () => [0.022, 0.009], sides: 4, color: seam, worn: 0 }));
      yield 'campkit';
    }
  }

  // The ends: all closed at the back, and a door in the front from the ground nearly to the ridge.
  const heights = [-0.42, EAVE_Y, 1.1, 1.6, DOOR_Y, RIDGE_Y - 0.03];
  const edge = up => (up <= EAVE_Y ? 1.64 : roofAt((up - EAVE_Y) / (RIDGE_Y - EAVE_Y), LONG)[0] - 0.03);
  const opening = up => DOOR_X * Math.max(0, 1 - Math.max(0, up) / DOOR_Y);
  const level = v => heights[Math.round(v * 5)];
  for (const side of [-1, 1]) {
    const between = (u, up) => {
      const [near, far] = [opening(up), Math.max(edge(up), 0)];
      return side > 0 ? near + (far - near) * u : -far + (far - near) * u;
    };
    put(
      drape((u, v) => [between(u, level(v)), level(v), LONG], 1, 5, {
        color: ends,
        inside: gloom,
        tone: (u, v) => 0.88 + 0.12 * v,
        dark: () => 0.5,
      }),
    );
  }
  put(
    drape((u, v) => [edge(level(v)) * (1 - 2 * u), level(v), -LONG], 2, 5, {
      color: ends,
      inside: gloom,
      tone: (u, v) => 0.86 + 0.12 * v,
      dark: () => 0.2,
    }),
  );

  // The door's flaps: one rolled up and tied by its edge, the other thrown back against the end.
  const roll = [0, 0.3, 0.65, 1].map(t => [-DOOR_X * (1 - t) - 0.06, 0.05 + (DOOR_Y - 0.1) * t, LONG + 0.07]);
  put(sweep(roll, { radius: [0.075, 0.09, 0.07, 0.035], sides: 7, color: toned(ends, 1.05), end: gloom, worn: 0.06 }));
  for (const t of [0.28, 0.66]) {
    const [tx, ty] = [-DOOR_X * (1 - t) - 0.06, 0.05 + (DOOR_Y - 0.1) * t];
    put(
      sweep(
        [
          [tx - 0.02, ty - 0.03, LONG + 0.07],
          [tx + 0.02, ty + 0.03, LONG + 0.07],
        ],
        { radius: 0.098, sides: 7, color: seam },
      ),
    );
  }
  put(
    drape(
      (u, v) => {
        const wide = 1 - 0.97 * v;
        const flutter = Math.sin(u * 2.6) * 0.1 * wide;
        return [
          (DOOR_X + u * 0.72) * wide + 0.01,
          0.03 + (DOOR_Y - 0.03) * v,
          LONG + 0.03 + (u * 0.42 + flutter) * wide,
        ];
      },
      3,
      4,
      { color: toned(ends, 1.06), inside: toned(ends, 0.86) },
    ),
  );

  // The poles: a ridge pole, and at each end two that cross above it.
  put(
    sweep(
      [
        [0, RIDGE_Y - 0.05, -LONG - 0.34],
        [0, RIDGE_Y - 0.05, LONG + 0.34],
      ],
      { radius: 0.042, sides: 7, color: POLE, end: '#d8c08c' },
    ),
  );
  for (const end of [-1, 1]) {
    for (const side of [-1, 1]) {
      const lz = end * (LONG + 0.2 + side * 0.035);
      put(
        sweep(
          [
            [side * 1.86, -0.12, lz],
            [side * -0.2, RIDGE_Y + 0.2, lz],
          ],
          { radius: [0.045, 0.034], sides: 7, color: POLE, end: '#d8c08c', seed: side + end },
        ),
      );
    }
  }

  // The guy ropes, each to its peg in the ground.
  const guy = (from, [px, pz]) => {
    const peg = frame.local(px, pz);
    const foot = terrainHeight(peg.x, peg.z) - y;
    put(cord(from, [px, foot + 0.1, pz], { thick: 0.013, color: ROPE }));
    const [ox, oz] = [px * 0.03, pz * 0.02];
    put(
      sweep(
        [
          [px - ox, foot - 0.12, pz - oz],
          [px + ox, foot + 0.15, pz + oz],
        ],
        { radius: [0.014, 0.024], sides: 5, color: '#8b6c46' },
      ),
    );
  };
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) guy([0, RIDGE_Y + 0.06, end * (LONG + 0.2)], [side * 0.72, end * (LONG + 1.35)]);
    for (const k of [-1, 0, 1]) guy([side * EAVE_X, EAVE_Y, k * (LONG - 0.05)], [side * 2.5, k * (LONG + 0.1)]);
  }

  // Inside: a ground sheet that comes out a little way under the door, two mats, and the bedding on them.
  parts.box(3.2, 0.5, 2 * LONG - 0.06, '#5f6b58', frame.at(0, -0.2, 0));
  parts.box(1.5, 0.3, 0.8, '#79866c', frame.at(0, -0.11, LONG + 0.42));
  for (const [lx, cloth] of [
    [-0.55, '#4f6f8a'],
    [0.55, '#a8573f'],
  ]) {
    put(
      sweep(
        [
          [lx, 0.13, -1.5],
          [lx, 0.15, -0.6],
          [lx, 0.14, 0.75],
        ],
        { radius: () => [0.36, 0.1], sides: 6, color: toned(cloth, 0.75), end: toned(cloth, 0.6), worn: 0.05 },
      ),
    );
    put(
      sweep(
        [
          [lx - 0.3, 0.27, 0.85],
          [lx + 0.3, 0.27, 0.85],
        ],
        { radius: 0.13, sides: 8, color: toned(cloth, 0.95), end: '#d9cdb0' },
      ),
    );
  }
}

/** Stones round a fire at (x, z): `count` of them, each about `size` across, `radius` from its middle, and the blackened ends of the logs in it. */
export function* addFireRing(parts, x, z, { radius, size, count = 10, logs = 1.5 }) {
  const y = terrainHeight(x, z);
  for (let k = 0; k < count; k++) {
    const a = (k / count) * Math.PI * 2;
    const big = size * (0.85 + 0.3 * Math.abs(Math.sin(k * 2.3)));
    const tone = ['#a3a195', '#8e8c81', '#b0aa9a', '#97907f'][(k * 3) % 4];
    // The side of a stone towards the fire is black with soot.
    const at = { x: x + Math.cos(a) * radius, y: y + big * 0.22, z: z + Math.sin(a) * radius };
    parts.add(boulderGeometry(20 + (k % 5), { detail: 1, moss: 0 }), px => (px < -0.45 ? '#4a453f' : tone), {
      ...at,
      ry: -a,
      sx: big * 0.5,
      sy: big * 0.42,
      sz: big * 0.58,
    });
    yield 'campkit';
  }
  for (const [k, a] of [0.3, 1.4, 2.5].entries()) {
    const [dx, dz] = [(Math.cos(a) * logs) / 2, (Math.sin(a) * logs) / 2];
    const low = y + 0.1 + k * 0.05;
    parts.add(
      sweep(
        [
          [x - dx, low, z - dz],
          [x, low + 0.13, z],
          [x + dx, low + 0.26, z + dz],
        ],
        {
          radius: [0.1, 0.11, 0.09],
          sides: 7,
          color: k === 1 ? '#3a2d24' : '#4b3626',
          end: k ? '#b58a58' : '#2b231d',
          worn: 0.3,
          seed: k,
        },
      ),
    );
  }
}

/** A log to sit on, `length` long and `radius` thick, its middle at (x, z) and lying along `angle` round from east. */
export function addLogSeat(parts, x, z, angle, length, radius) {
  const [dx, dz] = [(Math.cos(angle) * length) / 2, (Math.sin(angle) * length) / 2];
  // It lies as the ground does under its two ends.
  const [low, high] = [-0.8, 0.8].map(t => terrainHeight(x + dx * t, z + dz * t) + radius * 0.84);
  const lie = t => (low + high) / 2 + ((high - low) * t) / 1.6;
  const y = lie(0.45);
  const points = [-1, -0.4, 0.3, 1].map(t => [x + dx * t, lie(t), z + dz * t]);
  const sizes = [1, 1.06, 0.97, 1.03].map(k => k * radius);
  parts.add(sweep(points, { radius: sizes, sides: 10, color: '#8b6846', end: '#d9b883', worn: 0.2, seed: x }));
  // The stub of a branch.
  const [bx, bz] = [x + dx * 0.45, z + dz * 0.45];
  parts.add(
    sweep(
      [
        [bx, y, bz],
        [bx - dz * 0.12, y + radius * 1.15, bz + dx * 0.12],
      ],
      { radius: [radius * 0.36, radius * 0.24], sides: 6, color: '#6e4f35', end: '#cda670' },
    ),
  );
}
