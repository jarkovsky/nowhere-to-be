// The long bridges (see SPANS in layout.js), which follow the road or track they carry: a plank
// causeway on piles out over the lake, a timber trestle bridge with rails on to the far shore,
// a high stone arch that takes the road over the gorge, with the beck and a track under it, and a
// roofed timber bridge over the foothills' stream.
import { lerp, smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { LAKELAND, SPANS } from '../layout.js';
import { spanLevel, terrainHeight, waterLevel } from '../terrain.js';
import { PartsBuilder } from '../build.js';
import { roofAlong } from '../roofs.js';
import * as THREE from 'three';
import {
  BARK,
  BEAMS,
  Bridgework,
  MORTAR,
  RAILS,
  chance,
  layBeams,
  layCourses,
  layDeckSlices,
  layPillar,
  layRailSlices,
  layWall,
  nearAndFar,
  pick,
  splayRail,
  standPost,
  stoneArch,
  wayAlong,
} from './bridgekit.js';

/** The road over the stone one: its strip, the wheels' tracks in it and what gathers along the walls. */
const ROAD = ['#b9aa87', '#a29270', '#8f8a5c'];
/** The roof's shingles: split, silvered by the sun, a few of them newer. */
const SHINGLES = ['#6e5b4b', '#7a6857', '#655548', '#806c58', '#74604f'];
/** Further from a bridge than this past its own end, it is drawn plainer. */
const FAR = 85;

/**
 * A long bridge's own frame: the point `s` metres along its deck and `side` metres to the right
 * of its middle, with the height of the deck there.
 */
function frameOf(span) {
  const { deck } = span;
  const at = (s, side = 0) => {
    const p = deck.at(s);
    return { x: p.x - p.dz * side, y: spanLevel(span, s), z: p.z + p.dx * side };
  };
  return { at, length: deck.length, way: wayAlong(at, deck.length, span.width) };
}

/** The higher of the ground and the water at a place: what stands there is damp from there up. */
const footing = ({ x, z }) => Math.max(terrainHeight(x, z), waterLevel(x, z));

/** Under a bridge that things pass under, the least room between the ground and its underside that anything is let into. */
const HEADROOM = 4;

/**
 * What stops the car driving off the sides: a run of short capsules along each, `side` metres out
 * from the middle, following the deck round its bends. With `under`, where there is room below
 * the bridge they only stop what is up on the deck, not what passes below; where the bank comes
 * up to its underside (`underside(s)`, how high that is `s` metres along the deck) they stand
 * from the ground, and the space under the deck there is solid up to just below the road, so
 * nothing climbs the bank into the stonework, on to the road through the side of the bridge or up
 * through the deck.
 */
function walls(obstacles, span, frame, side, radius, underside = s => frame.at(s).y - 0.5) {
  const step = frame.length / Math.ceil(frame.length / 4);
  /** The least room under the bridge along a line of the deck, from `s` on to `more`. */
  const room = (s, more, edge) =>
    Math.min(
      ...[0, 0.5, 1].map(t => {
        const along = lerp(s, more, t);
        const p = frame.at(along, edge);
        return underside(along) - terrainHeight(p.x, p.z);
      }),
    );
  const add = (a, b, open) => {
    const wall = { ax: a.x, az: a.z, bx: b.x, bz: b.z, radius };
    // It reaches a little further down than the deck does for something coming up to it (see
    // spanHeight), so that meets the wall before it could be on the road.
    if (open) wall.base = Math.min(a.y, b.y) - 1.8;
    obstacles.push(wall);
  };
  for (let s = 0; s < frame.length - 0.01; s += step) {
    const more = Math.min(s + step, frame.length);
    const open = span.under && Math.min(...[-side, 0, side].map(edge => room(s, more, edge))) >= HEADROOM;
    for (const edge of [-side, side]) add(frame.at(s, edge), frame.at(more, edge), open);
    if (!span.under || open) continue;
    const [a, b] = [frame.at(s), frame.at(more)];
    obstacles.push({
      x: (a.x + b.x) / 2,
      z: (a.z + b.z) / 2,
      halfX: side,
      halfZ: Math.hypot(b.x - a.x, b.z - a.z) / 2,
      rotation: Math.atan2(b.x - a.x, b.z - a.z),
      radius: 0,
      top: Math.min(a.y, b.y) - 0.9,
    });
  }
  for (const wing of wings(span, frame, side)) add(wing.from, wing.to, false);
}

/**
 * The four wings of a bridge: from each end of each side, `length` metres on and splayed out, so
 * a car coming at the bridge a little to one side is steered on to it rather than brought up
 * against the end of its rail. Each is { from, to, yaw }, on the ground at its far end.
 */
function wings(span, frame, side, length = 3.4, splay = 0.6) {
  const out = [];
  for (const [end, way] of [
    [0, -1],
    [frame.length, 1],
  ]) {
    const { dx, dz } = span.deck.at(end);
    for (const edge of [-side, side]) {
      const from = frame.at(end, edge);
      const [on, aside] = [way * length * Math.cos(splay), Math.sign(edge) * length * Math.sin(splay)];
      const [x, z] = [from.x + dx * on - dz * aside, from.z + dz * on + dx * aside];
      const to = { x, y: Math.max(terrainHeight(x, z), from.y - 0.6), z };
      out.push({ from, to, yaw: Math.atan2(to.x - from.x, to.z - from.z) });
    }
  }
  return out;
}

/**
 * The causeway: planks on beams, carried a little above the water on pairs of piles driven into
 * the bed of the lake, with a log along each edge to keep the wheels on, and a mooring post
 * standing up from every other pair of piles so the way across shows from far off.
 */
function* causeway(span, work) {
  const { at, length, way } = frameOf(span);
  const half = span.width / 2;
  const seed = Math.round(length);
  yield* layDeckSlices(work, way, { overhang: 0.2, wide: 0.62, seed });
  yield 'planks';
  const beams = work.near ? [-(half - 0.7), 0, half - 0.7] : [-(half - 0.7), half - 0.7];
  layBeams(work, way, beams, { wide: 0.34, high: 0.36, step: 5.5 });
  yield 'beams';
  const bents = Math.round(length / 5.5);
  for (let i = 0; i <= bents; i++) {
    const s = (i / bents) * length;
    const s1 = Math.min(Math.max(s, 0.15), length - 0.15);
    for (const side of [-1, 1]) {
      const line = side * (half + 0.12);
      const p = at(s1, line);
      const bed = terrainHeight(p.x, p.z) - 0.8;
      // Every other pair stands up above the deck as mooring posts, each leaning its own way a little and cut to a point.
      const tall = i % 2 === 0;
      // From further off those under the deck are out of sight.
      if (!tall && !work.near) continue;
      const lean = (chance(i, side) - 0.5) * 0.14;
      const foot = [p.x + lean, bed, p.z - lean];
      const head = way.point(s1, line, tall ? 0.98 : -0.1);
      const middle = [0, 1, 2].map(k => lerp(foot[k], head[k], 0.6));
      const whole = tall && work.near;
      const radii = whole ? [0.2, 0.188, 0.176, 0.09] : [0.2, 0.176];
      work.log(whole ? [foot, middle, head, way.point(s1, line, 1.07)] : [foot, head], {
        radius: k => radii[k],
        color: pick(BARK, i, side, seed),
        end: '#9a8a74',
        seed: i,
        foot: footing(p),
      });
      if (!whole) continue;
      yield 'beams';
      // A turn of old rope round it.
      work.log([way.point(s1, line, 0.6), way.point(s1, line, 0.74)], {
        radius: 0.21,
        color: '#b8a987',
        end: '#a29474',
        seed: i,
      });
    }
    // A cap across the pair, let into the piles.
    if (!work.near) continue;
    work.timber([way.point(s1, -half - 0.42, -0.62), way.point(s1, half + 0.42, -0.62)], {
      wide: 0.26,
      high: 0.3,
      cut: 0,
      color: pick(BEAMS, i, seed),
      seed: i,
    });
    if (i % 4 === 3) yield 'bents';
  }
  yield 'bents';
  // The logs along the edges, in lengths that butt up to one another, spiked down through the planks.
  const line = half - KERB / 2 - 0.02;
  for (const side of [-1, 1]) {
    const edge = side * line;
    const each = work.near ? 5.5 : 11;
    for (let s = 0, k = 0; s < length - 0.5; s += each, k++) {
      const [a, b] = [s + 0.05, Math.min(s + each - 0.05, length)];
      const thick = 1.02 - 0.1 * chance(k, side);
      work.log(
        (work.near ? [a, (a + b) / 2, b] : [a, b]).map(t => way.point(t, edge, KERB / 2 - 0.03)),
        { radius: n => (KERB / 2) * (thick - n * 0.03), sides: 7, color: pick(BARK, k, side, 3), seed: k + side },
      );
      yield 'bents';
      for (const t of [a + 0.7, b - 0.7]) work.bolt(way.point(t, edge, KERB - 0.045), [0, 1, 0], 0.05);
    }
  }
  // A log splayed out from each end of each, to steer the wheels on, held by a post.
  for (const { from, to } of wings(span, { at, length }, line)) {
    const [a, b] = [from, to].map(p => [p.x, p.y + KERB / 2 - 0.03, p.z]);
    work.log([a, b], { radius: KERB / 2 - 0.01, sides: 8, color: BARK[1], seed: to.x });
    work.log(
      [
        [to.x, Math.min(to.y - 0.3, terrainHeight(to.x, to.z) - 0.2), to.z],
        [to.x, to.y + 0.88, to.z],
      ],
      { radius: k => 0.19 - k * 0.02, sides: 8, color: BARK[0], end: '#9a8a74', seed: to.z, foot: to.y - 0.3 },
    );
  }
}

/** How thick the logs along the edges of a causeway are, in metres. */
const KERB = 0.3;

/** What keeps the car on it. */
function causewayWalls(span, obstacles) {
  walls(obstacles, span, frameOf(span), span.width / 2 - KERB / 2 - 0.02, KERB / 2 + 0.05);
}

/** The bents of a trestle bridge: how far along it each stands, and its two posts, each with its top under the deck and its foot, which leans out a little. */
function bentsOf(span) {
  const { at, length } = frameOf(span);
  const half = span.width / 2;
  const count = Math.round(length / 7.5);
  // A brace starts from above the ground, or from above the water.
  const over = ({ x, z }) => footing({ x, z }) + 0.25;
  return Array.from({ length: count + 1 }, (_, i) => {
    const s = (i / count) * length;
    const posts = [-1, 1].map(side => {
      const [top, foot] = [at(s, side * (half - 0.6)), at(s, side * (half + 0.5))];
      return { side, top, foot, bed: terrainHeight(foot.x, foot.z) - 0.8 };
    });
    const [from, to] = span.under ? posts.map(post => over(post.foot)) : [LAKELAND.level + 0.25, LAKELAND.level + 0.25];
    return { s, posts, from, to, tall: posts[0].top.y - Math.max(from, to) > 1.6 };
  });
}

/**
 * The trestle bridge: a plank deck that rises in a gentle arch, on bents of two braced posts
 * standing in the lake, with rails of posts, a handrail and two boards along both sides. One that
 * things pass under (`under`, the rock town's over its ravine) stands on dry ground, its braces
 * start from the ground under each post, and each bent is solid from the ground up to just under
 * the deck, so a car on the ravine floor goes round it and never between its posts.
 */
function* trestle(span, work) {
  const { way } = frameOf(span);
  const half = span.width / 2;
  const seed = Math.round(way.length);
  yield* layDeckSlices(work, way, { seed });
  yield 'planks';
  layBeams(work, way, [-(half - 0.8), 0, half - 0.8], { wide: 0.36, high: 0.44 });
  yield 'planks';
  layBeams(work, way, [-half + 0.12, half - 0.12], { wide: 0.18, high: 0.32 });
  yield 'beams';
  const bents = bentsOf(span);
  yield 'beams';
  for (const [i, { s, posts, from, to, tall }] of bents.entries()) {
    const flat = way.flat(s);
    for (const { side, top, foot, bed } of posts) {
      work.timber(
        [
          [foot.x, bed, foot.z],
          [top.x, top.y - 0.5, top.z],
        ],
        { wide: 0.4, cut: 0.05, color: pick(BEAMS, i, side), up: flat, seed: i + side, foot: footing(foot) },
      );
    }
    work.timber([way.point(s, -half - 0.6, -0.74), way.point(s, half + 0.6, -0.74)], {
      wide: 0.42,
      high: 0.36,
      cut: 0.05,
      color: pick(BEAMS, i, 5),
      seed: i,
    });
    if (tall) {
      // A brace across from the foot of one post to the head of the other, one on each face of the bent,
      // bolted to the posts and to each other where they cross.
      const lie = (p, y, off) => [p.x + flat[0] * off, y, p.z + flat[2] * off];
      const [left, right] = posts;
      /** Where a post is at the height `y`. */
      const on = (post, y) => {
        const t = (y - post.bed) / (post.top.y - 0.5 - post.bed);
        return { x: lerp(post.foot.x, post.top.x, t), z: lerp(post.foot.z, post.top.z, t) };
      };
      for (const [a, low, b, off] of [
        [left, from, right, 0.22],
        [right, to, left, -0.22],
      ]) {
        const high = b.top.y - 0.95;
        const ends = [lie(on(a, low), low, off), lie(on(b, high), high, off)];
        work.timber(ends, { wide: 0.1, high: 0.26, cut: 0.02, color: pick(BEAMS, i, off, 3), seed: i + off });
        for (const end of ends)
          work.bolt(
            end.map((v, k) => v + flat[k] * Math.sign(off) * 0.05),
            flat.map(v => v * Math.sign(off)),
            0.06,
          );
      }
      // A high bent has a beam across half way down as well.
      const mid = (posts[0].top.y + Math.max(from, to)) / 2;
      if (posts[0].top.y - Math.max(from, to) > 4)
        for (const off of [-0.22, 0.22])
          work.timber([lie(on(left, mid), mid, off), lie(on(right, mid), mid, off)], {
            wide: 0.08,
            high: 0.24,
            cut: 0.02,
            color: pick(BEAMS, i, off, 8),
            seed: i - off,
          });
    }
    if (i % 3 === 2) yield 'bents';
  }
  yield 'bents';
  const strutted = s => {
    const p = way.point(s, 0);
    return [-1, 1].every(side => {
      const q = way.point(s, side * (half + 0.8));
      return terrainHeight(q[0], q[2]) < p[1] - 0.75;
    });
  };
  for (const side of [-1, 1]) {
    yield* layRailSlices(work, way, side, { spacing: 2.6, strutted, seed });
    yield 'rails';
  }
  // The rails splay out at each end, to a last post on the bank, which over a ravine goes down to
  // the ground wherever the bank falls away under it.
  for (const [n, { from, to }] of wings(span, frameOf(span), half + 0.09).entries()) {
    const foot = Math.min(terrainHeight(to.x, to.z) - 0.15, to.y - 0.2);
    splayRail(work, { from, to }, foot, n + seed);
  }
}

/** What keeps the car on it, and what stands under it. */
function trestleWalls(span, obstacles) {
  // Where there is room under it, a bent is solid from the ground to just under the deck.
  for (const { posts, tall } of bentsOf(span)) {
    if (!span.under || !tall) continue;
    const [a, b] = posts.map(post => post.foot);
    obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.32, top: Math.min(a.y, b.y) - 0.2 });
  }
  walls(obstacles, span, frameOf(span), span.width / 2 + 0.1, 0.2);
}

/** The stone bridge's own frame, straight between its two ends: a point `along` it from its middle and `side` to its right, and the measures of its arch. */
function archOf(span) {
  const { at, length } = frameOf(span);
  const [first, last] = [at(0), at(length)];
  const [dx, dz] = [(last.x - first.x) / length, (last.z - first.z) / length];
  const middle = { x: (first.x + last.x) / 2, z: (first.z + last.z) / 2 };
  const half = length / 2;
  const local = (along, side = 0) => ({ x: middle.x + dx * along - dz * side, z: middle.z + dz * along + dx * side });
  const deck = along => spanLevel(span, along + half);
  // The arch's opening: a half ellipse standing on the floor of the gorge. It springs from inside
  // the rock either side, so all of the floor is clear under it.
  let bed = Infinity;
  for (let along = -half; along <= half; along += 1) bed = Math.min(bed, terrainHeight(local(along).x, local(along).z));
  const floor = bed - 0.6;
  const crown = Math.min(deck(0), deck(-4), deck(4)) - 1.5;
  return { local, deck, half, floor, crown, opening: half - 5.5, wall: 0.6 };
}

/**
 * The stone bridge over the gorge: a wall of masonry from one side of the gorge to the other with
 * one tall arch through it, wide enough for the beck and the track beside it, a ring of cut
 * stones round the arch on each face, the gravel road over the top and a parapet along each side.
 * Its deck runs straight, so it is built square to the line between its two ends.
 */
function* arch(span, work, parts) {
  const { local, ...shape } = archOf(span);
  const { wall } = shape;
  yield* stoneArch(work, parts, {
    ...shape,
    at: local,
    width: span.width,
    ground: (along, side) => footing(local(along, side)),
    ring: 0.85,
    high: 0.62,
    long: 1.5,
    parapet: 1.07,
    road: ROAD,
    step: 2,
    seed: 5,
  });
  // The parapets splay out at each end, down to the verge, to a last pillar.
  for (const [n, { from, to }] of wings(span, frameOf(span), span.width / 2 + wall / 2).entries()) {
    const reach = Math.hypot(to.x - from.x, to.z - from.z);
    const line = u => [0, 1, 2].map(k => lerp([from.x, from.y, from.z][k], [to.x, to.y, to.z][k], u / reach));
    layWall(work, line, [0.35, reach - 0.2], { wall, parapet: 1.07, long: 0.9, seed: n + 31 });
    yield 'planks';
    const along = [(to.x - from.x) / reach, 0, (to.z - from.z) / reach];
    const soil = terrainHeight(to.x, to.z);
    layPillar(work, [to.x, to.z], Math.min(soil, to.y) - 0.5, to.y + 1.12, {
      wide: 0.6,
      deep: wall + 0.06,
      along,
      foot: soil,
      seed: n,
    });
  }
}

/** What keeps the car on it, and out of its stonework. */
function archWalls(span, obstacles) {
  const { half, floor, crown, opening, wall } = archOf(span);
  // Outside the opening the bridge is stone down to the bank, and under it the arch comes down to meet the bank.
  const soffit = s => {
    const across = Math.abs(s - half) / opening;
    return across < 1 ? floor + Math.sqrt(1 - across * across) * (crown - floor) : -Infinity;
  };
  walls(obstacles, span, frameOf(span), span.width / 2 + wall / 2, wall / 2, soffit);
}

/**
 * The shallows across the narrows: a line of poles either side of the bar under the water,
 * banded red and white, so the way through shows. They stand just off the bar, in the water.
 */
export function buildShallows(group, obstacles) {
  const { from, to, half } = LAKELAND.shallows;
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const [dx, dz] = [(to.x - from.x) / length, (to.z - from.z) / length];
  const parts = new PartsBuilder();
  const count = Math.round(length / 7);
  for (let i = 0; i <= count; i++) {
    for (const side of [-1, 1]) {
      const along = (i / count) * length;
      const [x, z] = [from.x + dx * along - dz * side * (half + 0.9), from.z + dz * along + dx * side * (half + 0.9)];
      const bed = terrainHeight(x, z);
      // None on dry land at either end, where the track comes down to the water.
      if (bed > LAKELAND.level - 0.05) continue;
      const top = LAKELAND.level + 1.5;
      parts.box(0.2, top - bed + 0.6, 0.2, '#efe9da', { x, y: (top + bed - 0.6) / 2, z, ry: i });
      for (const band of [0.5, 1.1]) parts.box(0.22, 0.28, 0.22, '#b8402f', { x, y: LAKELAND.level + band, z, ry: i });
      obstacles.push({ x, z, radius: 0.16 });
    }
  }
  group.add(parts.mesh());
}

/** The roofed bridge's deck: how long, and the least height the roof leaves clear over it. */
const COVERED = { clear: 4.6, pitch: 1.9, overhang: 0.95 };

/** The bridge the roof stands on, found by its style. */
const coveredSpan = () => SPANS.find(span => span.style === 'covered');

/** True inside the roofed bridge, for the horn's echo and its light. */
export function insideBridge(x, z) {
  const span = coveredSpan();
  if (!span || Math.hypot(x - span.x, z - span.z) > span.length / 2 + 6) return false;
  const near = span.deck.nearest(x, z);
  return near.distance < span.width / 2 + 0.1 && near.s > 0.3 && near.s < span.deck.length - 0.3;
}

const shade = { cover: 0, color: new THREE.Color(0xe0c9a0) };

/**
 * The light on whatever is on the roofed bridge at (x, z): a little dimmer than the day, the
 * daylight coming in at both ends and through the long windows, and under cover from the rain.
 */
export function bridgeLight(x, z) {
  shade.cover = 0;
  const span = coveredSpan();
  if (!span || Math.hypot(x - span.x, z - span.z) > span.length / 2 + 6) return shade;
  const near = span.deck.nearest(x, z);
  if (near.distance < span.width / 2 + 0.1) {
    const depth = Math.min(near.s, span.deck.length - near.s);
    shade.cover = 0.55 * smoothstep(depth, 0, 3);
  }
  return shade;
}

/** The boards of the roofed bridge, which are browner than those out in the rain. */
const WALLS = ['#a5866a', '#96775d', '#b08f70', '#9c8069', '#b59a7c', '#8d745e'];

/**
 * The roofed bridge: a plank deck on beams, carried on short bents over the stream between two
 * stone abutments, with walls of upright boards to either side, a truss of crossed braces standing
 * open over them, and a shingled roof on a tie beam over every pair of posts, which leaves
 * 4.6 m clear over the deck and the deck's full width inside, and a little turret on the ridge.
 * Both ends are open to the daylight under a boarded gable. The walls splay out at each end, to a last
 * post on the bank.
 */
function* covered(span, work) {
  const { at, length, way } = frameOf(span);
  const half = span.width / 2;
  const { clear: CLEAR, pitch: PITCH, overhang } = COVERED;
  const { near } = work;
  yield* layDeckSlices(work, way, { overhang: 0.18, seed: 3 });
  yield 'planks';
  layBeams(work, way, [-(half - 0.8), 0, half - 0.8], { wide: 0.38, high: 0.44, step: 1.5 });
  yield 'beams';
  const bents = Math.max(2, Math.round(length / 7));
  for (let i = 0; i <= bents; i++) {
    const s = Math.min(Math.max((i / bents) * length, 0.25), length - 0.25);
    work.timber([way.point(s, -half - 0.5, -0.74), way.point(s, half + 0.5, -0.74)], {
      wide: 0.4,
      high: 0.36,
      cut: 0.05,
      color: pick(BEAMS, i),
      seed: i,
    });
    for (const side of [-1, 1]) {
      const top = at(s, side * (half - 0.4));
      const bed = terrainHeight(top.x, top.z) - 0.6;
      if (top.y - bed > 1)
        standPost(work, way, s, side * (half - 0.4), bed, -0.95, {
          size: 0.36,
          color: pick(BEAMS, i, side),
          foot: footing(top),
        });
    }
  }
  yield 'bents';
  // The abutments: a block of stone beside the deck at each end, from the bank up to a little above the deck, capped.
  for (const end of [0, length])
    for (const side of [-1, 1]) {
      const p = at(end, side * (half + 0.55));
      const [run, right] = [way.flat(end), way.right(end)];
      const place = (u, v, w) => [p.x + run[0] * u + right[0] * w, v, p.z + run[2] * u + right[2] * w];
      // Down below the lowest of its four corners, so no gap shows under it on a sloping bank.
      let bed = p.y - 1;
      for (const u of [-1.7, 1.7])
        for (const w of [-0.65, 0.65]) {
          const [x, , z] = place(u, 0, w);
          bed = Math.min(bed, terrainHeight(x, z));
        }
      const low = bed - 0.3;
      const top = p.y + 0.36;
      work.timber([place(-1.66, (low + top) / 2, 0), place(1.66, (low + top) / 2, 0)], {
        wide: 1.22,
        high: top - low,
        cut: 0,
        color: near ? MORTAR : '#a09a88',
        end: near ? MORTAR : '#a09a88',
      });
      if (near) {
        const courses = { high: 0.36, long: 0.75, foot: () => bed + 0.1 };
        const seed = end + side * 3;
        for (const face of [-1, 1]) {
          const long = (u, v, w) => place(u, v, face * (0.61 + w));
          layCourses(work, long, [-1.68, 1.68], [low, top], { ...courses, seed: seed + face });
          const short = (u, v, w) => place(face * (1.66 + w), v, u);
          layCourses(work, short, [-0.63, 0.63], [low, top], { ...courses, seed: seed + face * 5 });
        }
      }
      layWall(work, u => place(u, p.y + 0.5, 0), [-1.7, 1.7], {
        wall: 1.24,
        parapet: 0,
        long: 1,
        seed: end + side,
        courses: 0,
      });
    }
  yield 'ends';

  // The frame: posts with a tie beam across above the clear height, the rafters up from its ends to the
  // ridge, a king post, and a knee in each corner.
  const bays = Math.max(4, Math.round(length / 2.8));
  const bay = length / bays;
  const line = half + 0.2;
  const eave = CLEAR + 0.55;
  for (let i = 0; i <= bays; i++) {
    const s = Math.min(Math.max(i * bay, 0.13), length - 0.13);
    const beam = (a, b, wide, high, salt, cut = 0.025) =>
      work.timber([way.point(s, ...a), way.point(s, ...b)], {
        wide,
        high,
        cut,
        color: pick(BEAMS, i, salt),
        seed: i * 3 + salt,
      });
    for (const side of [-1, 1]) {
      const color = pick(BEAMS, i, side);
      work.timber([way.point(s, side * line, -0.05), way.point(s, side * line, eave + 0.15)], {
        wide: 0.26,
        cut: 0.035,
        color,
        up: way.flat(s),
        seed: i + side,
      });
      beam([side * (half + overhang - 0.03), eave - 0.03], [0, eave + PITCH - 0.03], 0.13, 0.2, side + 3);
      if (near) beam([side * line, CLEAR - 0.62], [side * (line - 0.82), CLEAR + 0.12], 0.12, 0.16, side + 6);
      yield 'ends';
      work.bolt(
        way.point(s, side * (line - 0.13), CLEAR + 0.2),
        way.right(s).map(v => -v * side),
        0.06,
      );
    }
    beam([-line - 0.16, CLEAR + 0.2], [line + 0.16, CLEAR + 0.2], 0.22, 0.28, 1, 0.035);
    beam([0, CLEAR + 0.3], [0, eave + PITCH - 0.08], 0.15, 0.15, 2);
  }
  yield 'bays';

  /** Upright boards nailed to the outside of the posts from `low` to `high(s)` over the deck, each a little longer or shorter. */
  const boards = (side, low, high, salt) => {
    if (!near) {
      const [a, b] = [0, length].map(s => way.point(s, side * (line + 0.16), (low + high(s)) / 2));
      return work.timber([a, b], { wide: 0.05, high: high(0) - low, color: '#9d8066', seed: salt });
    }
    for (let s = 0, k = 0; s < length - 0.05; k++) {
      let next = s + 0.24 + 0.16 * chance(k, salt);
      if (length - next < 0.2) next = length;
      const mid = (s + next) / 2;
      const off = side * (line + 0.158 + (k % 2) * 0.006);
      work.timber([way.point(mid, off, low - 0.05 * chance(k, salt, 1)), way.point(mid, off, high(mid))], {
        wide: 0.04,
        high: next - s - 0.012,
        cut: 0,
        color: pick(WALLS, k, salt),
        up: way.flat(mid),
        seed: k + salt,
      });
      s = next;
    }
    return work;
  };
  const roofOver = s => {
    const straight = lerp(at(0).y, at(length).y, s / length) - at(s).y;
    return straight + eave + PITCH * (1 - (line + 0.16) / (half + overhang)) - 0.05;
  };
  for (const side of [-1, 1]) {
    boards(side, -0.12, () => 1.24, side + 2);
    yield 'boards';
    boards(side, 3.72, roofOver, side + 7);
    yield 'boards';
    // A sill over the lower boards, a plate under the upper ones, and between them the truss: braces crossing in every bay.
    const rail = (off, up, wide, high, salt) =>
      work.timber(
        Array.from({ length: bays + 1 }, (_, i) => way.point(i * bay, side * (line + off), up)),
        { wide, high, cut: 0.02, color: pick(BEAMS, salt, side), seed: salt },
      );
    rail(0.05, 1.27, 0.34, 0.07, 1);
    rail(-0.02, 3.76, 0.2, 0.16, 2);
    if (near) rail(-0.16, 0.66, 0.06, 0.18, 3);
    rail(0, eave + 0.24, 0.2, 0.18, 4);
    for (let i = 0; i < bays; i++) {
      const [a, b] = [i * bay + 0.1, (i + 1) * bay - 0.1];
      for (const [n, [low, high]] of [
        [1.32, 3.7],
        [3.7, 1.32],
      ].entries()) {
        const off = side * (line + (n ? 0.045 : -0.045));
        work.timber([way.point(a, off, low), way.point(b, off, high)], {
          wide: 0.055,
          high: 0.19,
          cut: 0,
          color: pick(RAILS, i, n, side + 4),
          seed: i + n,
        });
      }
      const mid = (a + b) / 2;
      work.bolt(
        way.point(mid, side * (line - 0.07), 2.51),
        way.right(mid).map(v => -v * side),
        0.05,
      );
      work.bolt(
        way.point(mid, side * (line + 0.07), 2.51),
        way.right(mid).map(v => v * side),
        0.05,
      );
    }
    yield 'truss';
  }

  // The roof lies straight from end to end, reaching a little past each: a point of it is `u` metres along from
  // the middle, `side` to the right and `up` over the line through the deck's two ends.
  const [first, final] = [at(0), at(length)];
  const flatRun = Math.hypot(final.x - first.x, final.z - first.z);
  const span2 = Math.hypot(flatRun, final.y - first.y);
  const ahead = [final.x - first.x, final.y - first.y, final.z - first.z].map(v => v / span2);
  const right = [-ahead[2], 0, ahead[0]].map(v => (v * span2) / flatRun);
  const roof = (u, side, up) => [
    (first.x + final.x) / 2 + ahead[0] * u + right[0] * side,
    (first.y + final.y) / 2 + ahead[1] * u + up,
    (first.z + final.z) / 2 + ahead[2] * u + right[2] * side,
  ];
  const ends = span2 / 2 + 0.8;
  const reach = half + overhang;
  const slope = Math.hypot(reach, PITCH);
  for (const side of [-1, 1]) {
    /** A point of this side of the roof, `down` metres from the ridge and `over` it. */
    const on = (u, down, over) =>
      roof(u, (side * (reach * down + PITCH * over)) / slope, eave + PITCH - (PITCH * down - reach * over) / slope);
    const upright = [right[0] * side * (PITCH / slope), reach / slope, right[2] * side * (PITCH / slope)];
    // The boards the shingles are nailed to, which are what shows from inside.
    work.timber([on(-ends + 0.05, slope / 2, 0.1), on(ends - 0.05, slope / 2, 0.1)], {
      wide: slope,
      high: 0.06,
      cut: 0,
      color: '#6b5746',
      up: upright,
    });
    const courses = near ? 9 : 5;
    const deep = (slope + 0.1) / courses;
    for (let n = 0; n < courses; n++) {
      const [top, foot] = [n * deep, (n + 1) * deep + (near ? 0.05 : 0)];
      yield 'truss';
      for (let u = -ends, k = 0; u < ends - 0.05; k++) {
        const more = near ? 0.5 + 0.55 * chance(k, n, side) : 2 * ends;
        const next = ends - u - more < 0.3 ? ends : u + more;
        const slip = near ? 0.05 * (chance(k, n, side + 4) - 0.5) : 0;
        work.shingle(
          [on(u, top, 0.14), on(next, top, 0.14), on(next, foot + slip, 0.2), on(u, foot + slip, 0.2)],
          [on(next, foot + slip, 0.13), on(u, foot + slip, 0.13)],
          pick(SHINGLES, k, n, side + 2),
        );
        u = next;
      }
      if (n % 4 === 3) yield 'roof';
    }
    // Barge boards up the edges of the roof at both ends.
    for (const end of [-1, 1])
      work.timber([on(end * (ends + 0.02), 0.02, 0.05), on(end * (ends + 0.02), slope + 0.06, 0.05)], {
        wide: 0.05,
        high: 0.26,
        cut: 0,
        color: WALLS[4],
        up: upright,
        seed: end + side,
      });
    // The ridge's cap, a board to either side, which cross over the ridge itself so nothing shows between them.
    const top = 0.03 + (PITCH * 0.235) / reach;
    work.timber([on(-ends - 0.03, 0.14 - top / 2, 0.235), on(ends + 0.03, 0.14 - top / 2, 0.235)], {
      wide: 0.28 + top,
      high: 0.045,
      cut: 0,
      color: '#5f4f42',
      up: upright,
    });
  }
  yield 'roof';

  // The gables: upright boards under the roof at each end, cut away in a flat arch over the road.
  for (const end of [-1, 1]) {
    const face = (u, v, w) => roof(end * (span2 / 2 + 0.03 + w), u, v);
    const under = x => eave + PITCH * (1 - Math.abs(x) / reach) + 0.02;
    const over = x => CLEAR + 0.06 - 0.75 * smoothstep(Math.abs(x), half - 0.75, half + 0.1);
    const edges = [-line - 0.18];
    for (let k = 0; edges.at(-1) < line + 0.17; k++) {
      const next = edges.at(-1) + (near ? 0.27 + 0.1 * chance(k, end) : 1);
      edges.push(edges.at(-1) < 0 && next > -0.12 ? 0 : line + 0.18 - next < 0.15 ? line + 0.18 : next);
    }
    for (let k = 0; k + 1 < edges.length; k++) {
      const [a, b] = [edges[k] + (near ? 0.006 : 0), edges[k + 1] - (near ? 0.006 : 0)];
      const board = [
        [a, over(a)],
        [b, over(b)],
        [b, under(b)],
        [a, under(a)],
      ];
      work.stone(face, board, 0, 0.045 + (k % 2) * 0.008, { cut: 0.004, color: pick(WALLS, k, end, 5), seed: k + end });
    }
    // A board to either side of the way in, down to the abutments.
    for (const side of [-1, 1])
      work.timber([face(side * (line + 0.02), 0, 0.045), face(side * (line + 0.02), 4.1, 0.045)], {
        wide: 0.06,
        high: 0.32,
        cut: 0,
        color: WALLS[4],
        up: right,
        seed: side,
      });
  }
  yield 'gables';

  // The turret on the ridge: a box with louvres in its sides under a little hipped roof, with a spike on it.
  const top = eave + PITCH + 0.02;
  const block = (wide, low, high, options) =>
    work.timber([roof(0, 0, low), roof(0, 0, high)], { wide, cut: 0.03, up: ahead, ...options });
  block(1.36, top - 0.35, top + 0.24, { color: WALLS[1], end: WALLS[1] });
  block(1.04, top + 0.2, top + 0.98, { color: '#2e261f', cut: 0 });
  for (const u of [-1, 1])
    for (const w of [-1, 1])
      work.timber([roof(u * 0.55, w * 0.55, top + 0.2), roof(u * 0.55, w * 0.55, top + 1)], {
        wide: 0.14,
        color: WALLS[4],
        up: ahead,
      });
  for (let k = 0; k < (near ? 5 : 0); k++) {
    const y = top + 0.32 + k * 0.14;
    for (const way2 of [-1, 1]) {
      work.timber([roof(-0.5, way2 * 0.56, y), roof(0.5, way2 * 0.56, y)], {
        wide: 0.12,
        high: 0.03,
        cut: 0,
        color: WALLS[k],
        up: [right[0] * way2 * 0.7, 1, right[2] * way2 * 0.7],
      });
      work.timber([roof(way2 * 0.56, -0.5, y), roof(way2 * 0.56, 0.5, y)], {
        wide: 0.12,
        high: 0.03,
        cut: 0,
        color: WALLS[k + 1],
        up: [ahead[0] * way2 * 0.7, 1, ahead[2] * way2 * 0.7],
      });
    }
  }
  block(1.4, top + 0.97, top + 1.07, { color: WALLS[4], end: '#5f4f42' });
  const hip = [
    [-0.78, -0.78],
    [0.78, -0.78],
    [0.78, 0.78],
    [-0.78, 0.78],
  ];
  const lid = (u, v, w) => roof(u, v, w);
  work.stone(lid, hip, top + 1.05, top + 1.4, { cut: 0.42, color: SHINGLES[1] });
  yield 'gables';
  work.stone(
    lid,
    hip.map(([u, v]) => [u * 0.5, v * 0.5]),
    top + 1.38,
    top + 1.86,
    { cut: 0.34, color: SHINGLES[3] },
  );
  work.timber([roof(0, 0, top + 1.8), roof(0, 0, top + 2.25)], { wide: 0.07, color: '#46423e', up: ahead });

  // The walls splay out at each end, to a last post on the bank.
  for (const [n, { from, to }] of wings(span, { at, length }, half + 0.25).entries())
    splayRail(work, { from, to }, Math.min(terrainHeight(to.x, to.z), to.y) - 0.2, n + 50);
}

/** What keeps the car on it. */
function coveredWalls(span, obstacles) {
  walls(obstacles, span, frameOf(span), span.width / 2 + 0.25, 0.2);
}

const BUILDERS = {
  pier: [causeway, causewayWalls],
  trestle: [trestle, trestleWalls],
  arch: [arch, archWalls],
  covered: [covered, coveredWalls],
};

/** Builds one of the long bridges into `group`, and adds what keeps the car on it to `obstacles`. */
export const buildSpan = (span, group, obstacles) => runToEnd(spanSlices(span, group, obstacles));

/** The same, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* spanSlices(span, group, obstacles) {
  const [build, solid] = BUILDERS[span.style];
  const made = [];
  for (const near of [true, false]) {
    const [parts, work] = [new PartsBuilder(), new Bridgework(near)];
    yield* build(span, work, parts);
    yield 'planks';
    parts.add(work.geometry());
    yield 'shape';
    made.push(parts);
  }
  solid(span, obstacles);
  const middle = frameOf(span).at(span.deck.length / 2);
  const drawn = yield* nearAndFar(...made, middle, span.deck.length / 2 + FAR);
  group.add(drawn);
  // The camera keeps out of the roofed bridge's roof, and under it.
  if (span.style !== 'covered') return { occluders: [], roofs: [] };
  const roof = roofAlong(span.deck, {
    from: -0.8,
    to: span.deck.length + 0.8,
    half: span.width / 2 + 0.2,
    floor: s => spanLevel(span, Math.min(Math.max(s, 0), span.deck.length)),
    height: () => COVERED.clear,
  });
  // Its plain shape is as good for the camera's rays, and quicker.
  return { occluders: [drawn.levels[1].object], roofs: [roof] };
}
