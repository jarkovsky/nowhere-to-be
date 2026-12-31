// The rock beside the ways where they go between steep walls. The ground is shaped too coarsely for rock
// and is only drawn as it (see ROCK in detail.js), which is enough from further off; these are the faces
// that are driven beside. Each land has a stone of its own: brown-grey gneiss with moss, ferns and
// leaning spruces on its ledges in the lakeland's gorge and the ravine into it, ochre sandstone in the
// rock town's gullies, both in beds (see bedrock.js), and granite in the winter mountains, which stands in
// ribs with snow on them (see ribs.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRandom, fractalNoise, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { triangleGeometry } from '../build.js';
import { foliageMaterial, tileMaterial } from '../detail.js';
import { GRAVEL, MOUNTAINS, PAVED, RIVERS, ROCKTOWN, SPANS, TRACKS } from '../layout.js';
import { rockMaterial, softenRockSlices } from '../rocks.js';
import { terrainHeight } from '../terrain.js';
import { bushGeometry, coniferGeometry, fernGeometry } from '../trees.js';
import { standRibs } from './ribs.js';
import { bedsOf, layScree, layWall, survey } from './bedrock.js';

const colors = tones => tones.map(tone => new THREE.Color(tone));

/**
 * The stones: their three tones (see bedrock.js), what grows on their ledges as three more, and how they are laid.
 */
const STONES = {
  gneiss: {
    rock: colors(['#94897a', '#a58f72', '#6d7c40']),
    turf: colors(['#a9954c', '#788a42', '#8c7f45']),
    mossy: () => 0.75,
    stands: 0.55,
    holds: 0.72,
  },
  sandstone: {
    rock: colors(['#b3a68c', '#b0926c', '#92915f']),
    turf: colors(['#aba058', '#8d9250', '#a08455']),
    mossy: () => 0.3,
    stands: 0.55,
    holds: 0.75,
  },
};

const track = id => TRACKS.find(one => one.id === id).path;

/**
 * The walls. Each runs along a `path` for each of its `runs`, [from, to] metres along it and on which side
 * (-1 left, 1 right, 0 both), beginning no nearer its middle than `near` and looked for as far out as
 * `reach`. `grown` ones have plants on their ledges, and `solid` ones stop a car where it can drive up to
 * them; elsewhere the slope itself has stopped it by then.
 */
export const ROCK_WALLS = {
  gorge: { stone: 'gneiss', path: track('gorge'), runs: [[52, 372, 0]], near: 7, reach: 62, grown: true, solid: true },
  ravine: {
    stone: 'gneiss',
    path: track('ravine'),
    runs: [[72, 213, 0]],
    near: 7,
    reach: 60,
    grown: true,
    solid: true,
  },
  crawl: {
    stone: 'sandstone',
    path: ROCKTOWN.paths.crawl,
    runs: [
      [648, 776, 0],
      [1634, 1754, 0],
    ],
    near: 7.5,
    reach: 60,
  },
};

/** How long a piece of a wall is drawn as one. */
const PIECE = 150;
/** How steep the ground may be that a car drives up to a wall over, as a rise over a run. */
const STEEPEST = 0.4;
/** Nothing of a wall stands nearer than this to the middle of any other way, or to a bridge. */
const OFF_WAYS = 7;
const OFF_BRIDGES = 14;

/** Whether a block may stand at a point: clear of every other way, of the bridges, and of the falls at the gorge's head. */
function clearSpot(path) {
  const ways = [...TRACKS, ...GRAVEL.map(road => ({ path: road })), ...PAVED.map(road => ({ path: road }))]
    .map(way => way.path)
    .filter(way => way !== path);
  const head = RIVERS.at(-1).path.at(0);
  return ({ x, z }) =>
    !ways.some(way => way.isNear(x, z, OFF_WAYS)) &&
    !SPANS.some(span => {
      // Most of the bridges are nowhere near.
      if (!span.path.isNear(x, z, OFF_BRIDGES)) return false;
      const { s, distance } = span.path.nearest(x, z);
      return distance < OFF_BRIDGES && s > span.from - OFF_BRIDGES && s < span.to + OFF_BRIDGES;
    }) &&
    Math.hypot(x - head.x, z - head.z) > 34;
}

/** What a wall is told of as (see bedrock.js). */
function wallOf({ stone, path, near, reach }) {
  const { rock, turf, mossy, ...laid } = STONES[stone];
  return {
    ...laid,
    road: path,
    near,
    reach,
    rock,
    mossy,
    clear: clearSpot(path),
    topped(x, z, s, out) {
      out
        .copy(turf[0])
        .lerp(turf[1], smoothstep(fractalNoise(x / 26 + 3.1, z / 26 + 1.8, 2, 8501), 0.4, 0.6))
        .lerp(turf[2], smoothstep(valueNoise(x / 9, z / 9, 8503), 0.5, 0.8) * 0.6);
    },
    snowy: () => 0,
    // Small stones only, close in under the wall: a car goes by here.
    loose: 0.3,
    strewn: 0.3,
    // Its tops are where the ground behind them is, as one can drive along the brink of it.
    level: true,
  };
}

/** Whether a car can drive up to the foot of a block: not where it would be climbing the slope already, and be thrown off by it. */
function inReach(path, { from, to, out, side }) {
  return [from, (from + to) / 2, to].every(s => {
    const [close, off] = [out - 0.2, out - 3.2].map(o => path.offset(s, side * o)).map(p => terrainHeight(p.x, p.z));
    return close - off < STEEPEST * 3;
  });
}

/**
 * What stops a car at the foot of a wall: a line a little inside the faces of its lowest blocks, joined
 * from one to the next where there is no room for a car between them. Only something lower down than
 * their tops bumps into it, not what is driven along the edge above.
 */
function footLines(path, feet) {
  const lines = [];
  const INSIDE = 0.6;
  const JOINED = 8;
  for (const side of [-1, 1]) {
    let last = null;
    for (const foot of feet.filter(one => one.side === side && inReach(path, one)).sort((a, b) => a.from - b.from)) {
      const [a, b] = [foot.from, foot.to].map(s => path.offset(s, side * (foot.out + INSIDE)));
      const line = (p, q, top) => lines.push({ ax: p.x, az: p.z, bx: q.x, bz: q.z, radius: INSIDE, top });
      if (last && Math.hypot(a.x - last.b.x, a.z - last.b.z) < JOINED) line(last.b, a, Math.min(last.top, foot.top));
      line(a, b, foot.top);
      last = { b, top: foot.top };
    }
  }
  return lines;
}

/** Ferns, bushes and small spruces on the ledges, each kind drawn all at once. The spruces lean out over the drop and stand up again. */
function plantLedges(group, path, ledges) {
  const random = createRandom(8601);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const kinds = {
    fern: { geometry: fernGeometry(), items: [], hsl: [0.24, 0.5, 0.3] },
    bush: { geometry: bushGeometry(), items: [], hsl: [0.23, 0.42, 0.3] },
    spruce: { geometry: coniferGeometry('spruce'), items: [], hsl: [0.35, 0.42, 0.25] },
  };
  for (const { at, out, y, room, side } of ledges) {
    const p = path.offset(at, side * out);
    const roll = random();
    const kind = roll < 0.14 && room > 1.4 ? 'spruce' : roll < 0.34 ? 'bush' : roll < 0.85 ? 'fern' : null;
    if (!kind) continue;
    const scale = kind === 'spruce' ? 0.34 + random() * 0.24 : 0.55 + random() * 0.45;
    dummy.position.set(p.x, y - 0.1, p.z);
    dummy.rotation.set(0, 0, 0);
    if (kind === 'spruce') {
      // Towards the way, that is out of the wall.
      const lean = 0.06 + random() * 0.14;
      dummy.rotation.set(p.dx * side * lean, 0, p.dz * side * lean);
    }
    dummy.rotateY(random() * 6.3);
    dummy.scale.set(scale, scale * (0.9 + random() * 0.3), scale);
    dummy.updateMatrix();
    const [h, s, l] = kinds[kind].hsl;
    tint.setHSL(h + (random() - 0.5) * 0.07, s + (random() - 0.5) * 0.12, l + (random() - 0.5) * 0.08);
    kinds[kind].items.push({ matrix: dummy.matrix.clone(), color: tint.clone() });
  }
  for (const [kind, { geometry, items }] of Object.entries(kinds)) {
    if (!items.length) continue;
    const mesh = new THREE.InstancedMesh(geometry, foliageMaterial('boughs'), items.length);
    items.forEach(({ matrix, color }, k) => {
      mesh.setMatrixAt(k, matrix);
      mesh.setColorAt(k, color);
    });
    mesh.name = `ledge ${kind}`;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
}

/** One of the walls, by its name in ROCK_WALLS, a slice at a time (see core/slices.js). */
export const rockWallSlices = name =>
  function* (group, obstacles) {
    const plan = ROCK_WALLS[name];
    const { path, runs, grown, solid } = plan;
    const common = wallOf(plan);
    const ledges = [];
    for (const [r, [from, to, on]] of runs.entries()) {
      const wall = { ...common, starts: from, entry: to };
      let low = Infinity;
      for (let s = from; s < to; s += 10) {
        const p = path.offset(s, on * plan.near);
        low = Math.min(low, terrainHeight(p.x, p.z));
      }
      const beds = bedsOf(low - 3, 8701 + r * 17 + name.length * 131);
      const feet = [];
      const lies = [];
      for (const side of on ? [on] : [-1, 1]) lies.push(yield* survey(wall, side));
      const pieces = Math.max(1, Math.round((to - from) / PIECE));
      for (let k = 0; k < pieces; k++) {
        const parts = [];
        const under = [];
        const [start, end] = [k, k + 1].map(n => lerp(from, to, n / pieces));
        for (const lie of lies) {
          // A part of it at a time, as smoothing one long wall would hold a frame up.
          for (const [a, b] of [0, 1, 2].map(n => [lerp(start, end, n / 3), lerp(start, end, (n + 1) / 3)])) {
            const into = { positions: [], colors: [] };
            layWall(wall, lie, beds, { from: a, to: b, into, ledges, feet: under });
            yield 'rock';
            if (into.positions.length)
              parts.push(yield* softenRockSlices(triangleGeometry(into.positions, into.colors), 30));
            yield 'rock';
          }
        }
        feet.push(...under);
        yield* layScree(wall, under, createRandom(8731 + k), parts);
        yield 'rock';
        if (!parts.length) continue;
        const mesh = new THREE.Mesh(mergeGeometries(parts), rockMaterial);
        mesh.name = 'rock wall';
        mesh.receiveShadow = true;
        group.add(mesh);
        yield 'rock';
      }
      if (solid) obstacles.push(...footLines(path, feet));
    }
    if (grown) plantLedges(group, path, ledges);
  };

/**
 * The winter mountains' walls, which stand in ribs (see ribs.js): each run is [path, from, to, side,
 * near, reach], as above.
 */
export const RIB_WALLS = {
  road: [
    [MOUNTAINS.road, 200, 350, 1, 12, 110],
    [MOUNTAINS.road, 256, 524, -1, 12, 110],
    [MOUNTAINS.road, 540, 684, 1, 12, 110],
    [MOUNTAINS.road, 704, 752, -1, 12, 90],
  ],
  summit: [
    [track('mtn-summit'), 66, 322, 1, 6, 80],
    [track('mtn-summit'), 186, 284, -1, 6, 90],
  ],
  cirque: [[track('mtn-cirque'), 50, 574, -1, 8, 110]],
  mine: [
    [track('mtn-mine'), 30, 440, 1, 7, 84],
    [track('mtn-mine'), 40, 440, -1, 7, 70],
    [track('mtn-mine'), 596, 862, 1, 7, 84],
    [track('mtn-mine'), 596, 830, -1, 7, 70],
  ],
};

/** One of those, by its name, a slice at a time. It is drawn as one mesh: there are few triangles in it, and much else to draw here. */
export const ribWallSlices = name =>
  function* (group) {
    const parts = [];
    for (const [k, [path, from, to, side, near, reach]] of RIB_WALLS[name].entries()) {
      const seed = k * 31 + name.length * 7;
      const skin = yield* standRibs({ path, from, to, side, near, reach, seed, clear: clearSpot(path) });
      if (skin) parts.push(skin);
    }
    yield 'rock';
    const mesh = new THREE.Mesh(mergeGeometries(parts), tileMaterial());
    mesh.name = 'ribs';
    mesh.receiveShadow = true;
    group.add(mesh);
  };
