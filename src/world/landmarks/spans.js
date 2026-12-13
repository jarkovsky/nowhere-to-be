// The long bridges (see SPANS in layout.js), which follow the road or track they carry: a plank
// causeway on piles out over the lake, a timber trestle bridge with rails on to the far shore,
// a high stone arch that takes the road over the gorge, with the beck and a track under it, and a
// roofed timber bridge over the foothills' stream.
import * as THREE from 'three';
import { createRandom, lerp, smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { LAKELAND, SPANS } from '../layout.js';
import { spanLevel, terrainHeight, waterLevel } from '../terrain.js';
import { PartsBuilder } from '../build.js';
import { roofAlong } from '../roofs.js';

const PLANK_COLORS = ['#8b6446', '#7f5a3f', '#946b4a', '#866044'];
const BEAM = '#5f4532';
const RAIL = '#7a5739';
const LOG_KERB = '#6b4f38';
const STONES = ['#a9a594', '#9b9886', '#b3ae9b', '#a09d8f'];
const COPING = '#bab5a2';
const ARCH_STONE = '#c1bba6';
const ROAD = '#b9ab88';
const SHINGLES = '#6e5848';

/**
 * A long bridge's own frame: the point `s` metres along its deck and `side` metres to the right
 * of its middle, with the height of the deck there, and which way the deck runs there.
 */
function frameOf(span) {
  const { deck } = span;
  const at = (s, side = 0) => {
    const p = deck.at(s);
    return { x: p.x - p.dz * side, y: spanLevel(span, s), z: p.z + p.dx * side };
  };
  const yaw = s => Math.atan2(deck.at(s).dx, deck.at(s).dz);
  const slope = s => (spanLevel(span, s + 0.1) - spanLevel(span, s - 0.1)) / 0.2;
  return { at, yaw, slope, length: deck.length };
}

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

/** Planks laid across the deck, a little unevenly, every other one a hair higher so their ends don't flicker. */
function planks(parts, span, frame, random, { overhang = 0.3, pitch = 0.56 } = {}) {
  for (let s = 0.25, k = 0; s < frame.length; s += pitch, k++) {
    const p = frame.at(s, (random() - 0.5) * 0.2);
    parts.box(span.width + overhang + random() * 0.25, 0.14, pitch - 0.06, PLANK_COLORS[Math.floor(random() * 4)], {
      x: p.x,
      y: p.y - 0.07 + (k % 2) * 0.005,
      z: p.z,
      ry: frame.yaw(s) + (random() - 0.5) * 0.03,
      rx: -Math.atan(frame.slope(s)),
    });
  }
}

/** Beams under the planks, in short lengths that follow the deck. */
function stringers(parts, frame, sides, thickness = 0.36) {
  for (const side of sides) {
    for (let s = 0; s < frame.length - 0.01; s += 2) {
      const [a, b] = [frame.at(s, side), frame.at(Math.min(s + 2.05, frame.length), side)];
      parts.beam({ ...a, y: a.y - 0.14 - thickness / 2 }, { ...b, y: b.y - 0.14 - thickness / 2 }, thickness, BEAM);
    }
  }
}

/**
 * The causeway: planks on beams, carried a little above the water on pairs of piles driven into
 * the bed of the lake, with a log along each edge to keep the wheels on, and a mooring post
 * standing up from every other pair of piles so the way across shows from far off.
 */
function* causeway(span, parts, obstacles, random) {
  const frame = frameOf(span);
  const half = span.width / 2;
  planks(parts, span, frame, random);
  yield 'planks';
  stringers(parts, frame, [-(half - 0.7), 0, half - 0.7]);
  yield 'stringers';
  const bents = Math.round(frame.length / 5.5);
  for (let i = 0; i <= bents; i++) {
    const s = (i / bents) * frame.length;
    for (const side of [-1, 1]) {
      const p = frame.at(s, side * (half + 0.12));
      const bed = terrainHeight(p.x, p.z) - 0.8;
      // Every other pair stands up above the deck as mooring posts.
      const top = p.y + (i % 2 ? -0.1 : 0.95);
      parts.box(0.34, top - bed, 0.34, BEAM, { x: p.x, y: (top + bed) / 2, z: p.z, ry: frame.yaw(s) + 0.2 * side });
      if (i % 2 === 0)
        parts.box(0.4, 0.1, 0.4, LOG_KERB, { x: p.x, y: top + 0.05, z: p.z, ry: frame.yaw(s) + 0.2 * side });
    }
    const [left, right] = [frame.at(s, -half - 0.3), frame.at(s, half + 0.3)];
    parts.beam({ ...left, y: left.y - 0.62 }, { ...right, y: right.y - 0.62 }, 0.3, BEAM);
    if (i % 4 === 3) yield 'bents';
  }
  yield 'bents';
  // The logs along the edges, in lengths that butt up to one another.
  const kerb = 0.3;
  const line = half - kerb / 2 - 0.02;
  for (const side of [-1, 1]) {
    const edge = side * line;
    for (let s = 0; s < frame.length - 0.01; s += 5.5) {
      const [a, b] = [frame.at(s + 0.1, edge), frame.at(Math.min(s + 5.4, frame.length), edge)];
      parts.beam({ ...a, y: a.y + kerb / 2 - 0.02 }, { ...b, y: b.y + kerb / 2 - 0.02 }, kerb, LOG_KERB, kerb);
    }
  }
  // A log splayed out from each end of each, to steer the wheels on.
  for (const { from, to } of wings(span, frame, line)) {
    parts.beam({ ...from, y: from.y + kerb / 2 - 0.02 }, { ...to, y: to.y + kerb / 2 - 0.02 }, kerb, LOG_KERB, kerb);
    parts.box(0.34, 1.1, 0.34, BEAM, { x: to.x, y: to.y + 0.3, z: to.z });
  }
  walls(obstacles, span, frame, line, kerb / 2 + 0.05);
}

/**
 * The trestle bridge: a plank deck that rises in a gentle arch, on bents of two braced posts
 * standing in the lake, with rails of posts, a top rail and a mid rail along both sides. One that
 * things pass under (`under`, the rock town's over its ravine) stands on dry ground, its braces
 * start from the ground under each post, and each bent is solid from the ground up to just under
 * the deck, so a car on the ravine floor goes round it and never between its posts.
 */
function* trestle(span, parts, obstacles, random) {
  const frame = frameOf(span);
  const half = span.width / 2;
  planks(parts, span, frame, random);
  yield 'planks';
  stringers(parts, frame, [-(half - 0.8), 0, half - 0.8], 0.42);
  yield 'stringers';
  const bents = Math.round(frame.length / 7.5);
  for (let i = 0; i <= bents; i++) {
    const s = (i / bents) * frame.length;
    const posts = [-1, 1].map(side => {
      const top = frame.at(s, side * (half - 0.6));
      // The posts lean out a little towards their feet.
      const foot = frame.at(s, side * (half + 0.5));
      const bed = terrainHeight(foot.x, foot.z) - 0.8;
      parts.beam({ ...foot, y: bed }, { ...top, y: top.y - 0.5 }, 0.42, BEAM);
      return { top, foot, bed };
    });
    const [left, right] = [frame.at(s, -half - 0.4), frame.at(s, half + 0.4)];
    parts.beam({ ...left, y: left.y - 0.7 }, { ...right, y: right.y - 0.7 }, 0.4, BEAM);
    // A brace across from the foot of one post to the head of the other, above the water.
    const under = ({ x, z }) => Math.max(terrainHeight(x, z), waterLevel(x, z)) + 0.25;
    const [from, to] = span.under
      ? posts.map(post => under(post.foot))
      : [LAKELAND.level + 0.25, LAKELAND.level + 0.25];
    const tall = posts[0].top.y - Math.max(from, to) > 1.6;
    if (tall) {
      parts.beam({ ...posts[0].foot, y: from }, { ...posts[1].top, y: posts[1].top.y - 0.9 }, 0.2, BEAM);
      parts.beam({ ...posts[1].foot, y: to }, { ...posts[0].top, y: posts[0].top.y - 0.9 }, 0.2, BEAM);
    }
    // Where there is room under it, a bent is solid from the ground to just under the deck.
    if (span.under && tall) {
      const [a, b] = posts.map(post => post.foot);
      obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.32, top: Math.min(a.y, b.y) - 0.2 });
    }
    if (i % 3 === 2) yield 'bents';
  }
  yield 'bents';
  const panels = Math.round(frame.length / 2.6);
  for (const side of [-1, 1]) {
    const offset = side * (half + 0.05);
    let previous = null;
    for (let i = 0; i <= panels; i++) {
      const s = (i / panels) * frame.length;
      const p = frame.at(s, offset);
      parts.box(0.24, 1.45, 0.24, RAIL, { x: p.x, y: p.y + 0.55, z: p.z, ry: frame.yaw(s) });
      const [top, mid] = [
        { ...p, y: p.y + 1.15 },
        { ...p, y: p.y + 0.6 },
      ];
      if (previous) {
        parts.beam(previous.top, top, 0.16, RAIL, 0.2);
        parts.beam(previous.mid, mid, 0.12, RAIL, 0.14);
      }
      previous = { top, mid };
    }
    yield 'rails';
  }
  // The rails splay out at each end, to a last post on the bank, which over a ravine goes down to
  // the ground wherever the bank falls away under it.
  for (const { from, to, yaw } of wings(span, frame, half + 0.1)) {
    const foot = span.under ? Math.min(terrainHeight(to.x, to.z) - 0.1, to.y - 0.175) : to.y - 0.175;
    const head = to.y + 1.275;
    parts.box(0.24, head - foot, 0.24, RAIL, { x: to.x, y: (head + foot) / 2, z: to.z, ry: yaw });
    parts.beam({ ...from, y: from.y + 1.15 }, { ...to, y: to.y + 1.15 }, 0.16, RAIL, 0.2);
    parts.beam({ ...from, y: from.y + 0.6 }, { ...to, y: to.y + 0.6 }, 0.12, RAIL, 0.14);
  }
  walls(obstacles, span, frame, half + 0.1, 0.2);
}

/** A cheap pseudo-random number from a place, so the stones of a wall are the same each time. */
const speckle = (x, y, z) => Math.abs(Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453) % 1;

/**
 * The stone bridge over the gorge: a wall of masonry from one side of the gorge to the other with
 * one tall arch through it, wide enough for the beck and the track beside it, a ring of paler
 * stones round the arch on each face, the gravel road over the top and a parapet along each side.
 * Its deck runs straight, so it is built square to the line between its two ends.
 */
function* arch(span, parts, obstacles) {
  const frame = frameOf(span);
  const { length } = frame;
  const [first, last] = [frame.at(0), frame.at(length)];
  const [dx, dz] = [(last.x - first.x) / length, (last.z - first.z) / length];
  const middle = { x: (first.x + last.x) / 2, z: (first.z + last.z) / 2 };
  const half = length / 2;
  const local = (along, side = 0) => ({ x: middle.x + dx * along - dz * side, z: middle.z + dz * along + dx * side });
  const deck = along => spanLevel(span, along + half);
  const wall = 0.6;
  const depth = span.width + wall * 2;
  const basis = new THREE.Matrix4()
    .makeBasis(new THREE.Vector3(dx, 0, dz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-dz, 0, dx))
    .setPosition(middle.x, 0, middle.z);
  const alongBody = (z, geometry) =>
    geometry.applyMatrix4(basis.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, z)));

  // The arch's opening: a half ellipse standing on the floor of the gorge. It springs from inside
  // the rock either side, so all of the floor is clear under it.
  let bed = Infinity;
  for (let along = -half; along <= half; along += 1) bed = Math.min(bed, terrainHeight(local(along).x, local(along).z));
  const floor = bed - 0.6;
  const crown = Math.min(deck(0), deck(-4), deck(4)) - 1.5;
  const opening = half - 5.5;
  const semiEllipse = (width, height, shape) => {
    shape.moveTo(-width, floor);
    for (let k = 1; k <= 32; k++) {
      const angle = Math.PI - (k / 32) * Math.PI;
      shape.lineTo(Math.cos(angle) * width, floor + Math.sin(angle) * height);
    }
    return shape;
  };
  const body = new THREE.Shape();
  body.moveTo(-half, floor - 1);
  body.lineTo(half, floor - 1);
  for (let k = Math.round(length); k >= 0; k--) {
    const along = -half + (k / Math.round(length)) * length;
    body.lineTo(along, deck(along) - 0.12);
  }
  body.holes.push(semiEllipse(opening, crown - floor, new THREE.Path()));
  const stoneFor = (x, y, z) => STONES[Math.floor(speckle(Math.round(x), Math.round(y * 1.6), Math.round(z)) * 4)];
  parts.add(
    alongBody(-depth / 2, new THREE.ExtrudeGeometry(body, { depth, bevelEnabled: false, curveSegments: 1 })),
    stoneFor,
  );
  yield 'arch';
  // The ring of paler stones round the arch, on the face each side, sunk a little into it.
  for (const face of [-1, 1]) {
    const ring = new THREE.Shape();
    ring.moveTo(-opening - 0.8, floor - 0.5);
    for (let k = 0; k <= 32; k++) {
      const angle = Math.PI - (k / 32) * Math.PI;
      ring.lineTo(Math.cos(angle) * (opening + 0.8), floor + Math.sin(angle) * (crown - floor + 0.8));
    }
    ring.lineTo(opening + 0.8, floor - 0.5);
    ring.holes.push(semiEllipse(opening - 0.05, crown - floor - 0.05, new THREE.Path()));
    const z = face > 0 ? depth / 2 - 0.06 : -depth / 2 - 0.12;
    parts.add(
      alongBody(z, new THREE.ExtrudeGeometry(ring, { depth: 0.18, bevelEnabled: false, curveSegments: 1 })),
      ARCH_STONE,
    );
  }
  yield 'arch';
  // The road over the top in short slabs, and a parapet along each side with a coping on it. Each
  // slab runs a little over the next and sinks into the masonry, so no two faces share a plane.
  const step = 1.6;
  for (let along = -half; along < half - 0.01; along += step) {
    const more = Math.min(along + step + 0.08, half);
    const [a, b] = [local(along), local(more)];
    parts.beam({ ...a, y: deck(along) - 0.17 }, { ...b, y: deck(more) - 0.17 }, span.width + 0.1, ROAD, 0.34);
    for (const side of [-1, 1]) {
      const offset = side * (span.width / 2 + wall / 2);
      const [pa, pb] = [local(along, offset), local(more, offset)];
      parts.beam({ ...pa, y: deck(along) + 0.35 }, { ...pb, y: deck(more) + 0.35 }, wall - 0.06, STONES[1], 1.2);
      parts.beam({ ...pa, y: deck(along) + 1 }, { ...pb, y: deck(more) + 1 }, wall + 0.12, COPING, 0.14);
    }
  }
  yield 'arch';
  // A pier at each end of each parapet, down into the bank.
  for (const end of [-1, 1]) {
    for (const side of [-1, 1]) {
      const p = local(end * (half - 0.35), side * (span.width / 2 + wall / 2));
      const top = deck(end * half) + 1.4;
      const bottom = Math.min(top - 2.6, terrainHeight(p.x, p.z) - 0.3);
      parts.box(wall + 0.1, top - bottom, 0.8, COPING, {
        x: p.x,
        y: (top + bottom) / 2,
        z: p.z,
        ry: Math.atan2(dx, dz),
      });
    }
  }
  yield 'arch';
  // The parapets splay out at each end, down to the verge.
  // The coping runs a little past the end of the wall under it, so their ends are not one face.
  for (const { from, to } of wings(span, frame, span.width / 2 + wall / 2)) {
    parts.beam({ ...from, y: from.y + 0.35 }, { ...to, y: to.y + 0.35 }, wall - 0.06, STONES[1], 1.2);
    const reach = Math.hypot(to.x - from.x, to.z - from.z);
    const [ux, uz] = [((to.x - from.x) / reach) * 0.07, ((to.z - from.z) / reach) * 0.07];
    parts.beam(
      { x: from.x - ux, y: from.y + 1, z: from.z - uz },
      { x: to.x + ux, y: to.y + 1, z: to.z + uz },
      wall + 0.12,
      COPING,
      0.14,
    );
  }
  // Outside the opening the bridge is stone down to the bank, and under it the arch comes down to meet the bank.
  const soffit = s => {
    const across = Math.abs(s - half) / opening;
    return across < 1 ? floor + Math.sqrt(1 - across * across) * (crown - floor) : -Infinity;
  };
  walls(obstacles, span, frame, span.width / 2 + wall / 2, wall / 2, soffit);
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

/**
 * The roofed bridge: a plank deck on beams, carried on short bents over the stream between two
 * stone abutments, with boarded walls to either side, a lattice of braces over them and long
 * window openings above, a shingled roof on a tie beam over every pair of posts, which leaves
 * 4.6 m clear over the deck and the deck's full width inside, and a little turret on the ridge.
 * Both ends are open to the daylight. The walls splay out at each end, to a last post on the bank.
 */
function* covered(span, parts, obstacles, random) {
  const frame = frameOf(span);
  const half = span.width / 2;
  const { clear: CLEAR, pitch: PITCH, overhang } = COVERED;
  planks(parts, span, frame, random);
  yield 'planks';
  stringers(parts, frame, [-(half - 0.8), 0, half - 0.8], 0.42);
  yield 'stringers';
  const bents = Math.max(2, Math.round(frame.length / 7));
  for (let i = 0; i <= bents; i++) {
    const s = (i / bents) * frame.length;
    const [left, right] = [frame.at(s, -half - 0.4), frame.at(s, half + 0.4)];
    parts.beam({ ...left, y: left.y - 0.7 }, { ...right, y: right.y - 0.7 }, 0.4, BEAM);
    for (const side of [-1, 1]) {
      const top = frame.at(s, side * (half - 0.4));
      const bed = terrainHeight(top.x, top.z) - 0.6;
      if (top.y - bed > 1) parts.beam({ ...top, y: bed }, { ...top, y: top.y - 0.6 }, 0.38, BEAM);
    }
  }
  yield 'bents';
  // The abutments: a block of stone beside the deck at each end, from the bank up to a little above the deck, capped.
  for (const end of [0, frame.length])
    for (const side of [-1, 1]) {
      const p = frame.at(end, side * (half + 0.55));
      // Down below the lowest of its four corners, so no gap shows under it on a sloping bank.
      let bed = p.y - 1;
      for (const along of [-1.7, 1.7])
        for (const across of [-0.65, 0.65]) {
          const q = frame.at(Math.min(Math.max(end + along, 0), frame.length), side * (half + 0.55) + across);
          bed = Math.min(bed, terrainHeight(q.x, q.z));
        }
      bed -= 0.8;
      const stone = STONES[Math.floor(random() * STONES.length)];
      parts.box(1.3, p.y + 0.45 - bed, 3.4, stone, { x: p.x, y: (p.y + 0.45 + bed) / 2, z: p.z, ry: frame.yaw(end) });
      parts.box(1.2, 0.18, 3.3, COPING, { x: p.x, y: p.y + 0.46, z: p.z, ry: frame.yaw(end) });
    }
  yield 'ends';
  const bays = Math.max(4, Math.round(frame.length / 2.8));
  const bay = frame.length / bays;
  for (let i = 0; i <= bays; i++) {
    const s = i * bay;
    const [left, right] = [-1, 1].map(side => frame.at(s, side * (half + 0.2)));
    for (const p of [left, right])
      parts.box(0.26, CLEAR + 0.6, 0.26, BEAM, { x: p.x, y: p.y + (CLEAR + 0.6) / 2, z: p.z, ry: frame.yaw(s) });
    // A tie beam across above the clear height, the rafters up from its ends to the ridge, and a king post.
    parts.beam({ ...left, y: left.y + CLEAR + 0.2 }, { ...right, y: right.y + CLEAR + 0.2 }, 0.22, BEAM, 0.26);
    const ridge = frame.at(s);
    const ridgeY = ridge.y + CLEAR + 0.55 + PITCH;
    for (const side of [-1, 1]) {
      const foot = frame.at(s, side * (half + overhang));
      parts.beam({ ...foot, y: foot.y + CLEAR + 0.55 }, { ...ridge, y: ridgeY }, 0.16, BEAM, 0.2);
    }
    parts.beam({ ...ridge, y: ridge.y + CLEAR + 0.2 }, { ...ridge, y: ridgeY }, 0.14, BEAM, 0.14);
  }
  yield 'bays';
  // The walls, bay by bay: upright boards to 1.25 m, braces crossing over the long window above them,
  // and a band of boards under the eaves.
  for (const side of [-1, 1]) {
    const edge = side * (half + 0.2);
    for (let s = 0.2; s < frame.length; s += 0.42) {
      const p = frame.at(s, edge);
      parts.box(0.08, 1.25, 0.4, PLANK_COLORS[Math.floor(random() * 4)], {
        x: p.x,
        y: p.y + 0.62,
        z: p.z,
        ry: frame.yaw(s),
      });
    }
    const [a, b] = [frame.at(0, edge), frame.at(frame.length, edge)];
    parts.beam({ ...a, y: a.y + 1.3 }, { ...b, y: b.y + 1.3 }, 0.14, RAIL, 0.16);
    parts.beam({ ...a, y: a.y + 2.55 }, { ...b, y: b.y + 2.55 }, 0.1, RAIL, 0.1);
    for (let i = 0; i < bays; i++) {
      const [from, to] = [frame.at(i * bay, edge), frame.at((i + 1) * bay, edge)];
      // The braces in a bay cross, one rising along the bridge and the other falling.
      const flip = i % 2 ? 1 : 0;
      parts.beam(
        { ...from, y: from.y + (flip ? 2.55 : 1.3) },
        { ...to, y: to.y + (flip ? 1.3 : 2.55) },
        0.07,
        RAIL,
        0.14,
      );
      const mid = frame.at((i + 0.5) * bay, edge);
      parts.box(0.1, 0.7, 0.14, RAIL, { x: mid.x, y: mid.y + 1.9, z: mid.z, ry: frame.yaw((i + 0.5) * bay) });
    }
    // The band of boards under the eaves, up to the roof's underside.
    const [floorEnd, roofEnd] = [frame.at(0), frame.at(frame.length)];
    for (let s = 0.2; s < frame.length; s += 0.42) {
      const p = frame.at(s, edge);
      const roof =
        lerp(floorEnd.y, roofEnd.y, s / frame.length) + CLEAR + 0.55 + PITCH * (1 - (half + 0.2) / (half + overhang));
      const [bottom, top] = [p.y + 3.8, roof - 0.04];
      parts.box(0.08, top - bottom, 0.4, PLANK_COLORS[Math.floor(random() * 4)], {
        x: p.x,
        y: (top + bottom) / 2,
        z: p.z,
        ry: frame.yaw(s),
      });
    }
    parts.beam({ ...a, y: a.y + CLEAR + 0.82 }, { ...b, y: b.y + CLEAR + 0.82 }, 0.2, BEAM, 0.2);
    // The roof: courses of shingles from the ridge to the eave, reaching a little past each end.
    const [low, high] = [-0.8, frame.length + 0.8].map(s => frame.at(Math.min(Math.max(s, 0), frame.length)));
    const run = Math.hypot(high.x - low.x, high.z - low.z);
    const length = run + 1.6;
    const rise = Math.atan2(high.y - low.y, run);
    const reach = half + overhang;
    const slope = Math.atan2(PITCH, reach);
    const courses = 5;
    for (let k = 0; k < courses; k++) {
      const f = (k + 0.5) / courses;
      const p = frame.at(frame.length / 2, side * reach * f);
      const y = (low.y + high.y) / 2 + CLEAR + 0.55 + PITCH * (1 - f) + 0.08;
      const color = k % 2 ? SHINGLES : '#7a6350';
      parts.box(Math.hypot(reach, PITCH) / courses + 0.02, 0.16, length / Math.cos(rise), color, {
        x: p.x,
        y,
        z: p.z,
        rx: -rise,
        ry: frame.yaw(frame.length / 2),
        rz: side * slope,
      });
    }
  }
  yield 'sides';
  // The ridge's cap, and the turret on it: a louvred box under a little hipped roof.
  const [top0, top1] = [-0.8, frame.length + 0.8].map(s => frame.at(Math.min(Math.max(s, 0), frame.length)));
  const ridgeUp = CLEAR + 0.55 + PITCH + 0.18;
  parts.beam({ ...top0, y: top0.y + ridgeUp }, { ...top1, y: top1.y + ridgeUp }, 0.3, '#5a4636', 0.18);
  const turret = frame.at(frame.length / 2);
  const turretY = turret.y + ridgeUp + 0.05;
  parts.box(1.3, 0.95, 1.3, '#8a6a4a', {
    x: turret.x,
    y: turretY + 0.47,
    z: turret.z,
    ry: frame.yaw(frame.length / 2),
  });
  for (const side of [-1, 1])
    for (const end of [0, 1]) {
      const yaw = frame.yaw(frame.length / 2) + end * (Math.PI / 2);
      const [px, pz] = [Math.sin(yaw) * 0.66, Math.cos(yaw) * 0.66];
      parts.box(0.55, 0.5, 0.06, '#2e241d', {
        x: turret.x + px * side,
        y: turretY + 0.5,
        z: turret.z + pz * side,
        ry: yaw,
      });
    }
  parts.add(new THREE.ConeGeometry(1.2, 0.9, 4), SHINGLES, {
    x: turret.x,
    y: turretY + 0.95 + 0.45,
    z: turret.z,
    ry: frame.yaw(frame.length / 2) + Math.PI / 4,
  });
  parts.box(0.08, 0.5, 0.08, '#5a4636', { x: turret.x, y: turretY + 1.7, z: turret.z });
  // The walls splay out at each end, to a last post on the bank.
  for (const { from, to, yaw } of wings(span, frame, half + 0.2)) {
    parts.box(0.24, 1.45, 0.24, RAIL, { x: to.x, y: to.y + 0.55, z: to.z, ry: yaw });
    parts.beam({ ...from, y: from.y + 1.15 }, { ...to, y: to.y + 1.15 }, 0.16, RAIL, 0.2);
    parts.beam({ ...from, y: from.y + 0.6 }, { ...to, y: to.y + 0.6 }, 0.12, RAIL, 0.14);
  }
  walls(obstacles, span, frame, half + 0.25, 0.2);
}

const BUILDERS = { pier: causeway, trestle, arch, covered };

/** Builds one of the long bridges into `group`, and adds what keeps the car on it to `obstacles`. */
export const buildSpan = (span, group, obstacles) => runToEnd(spanSlices(span, group, obstacles));

/** The same, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* spanSlices(span, group, obstacles) {
  const parts = new PartsBuilder();
  yield* BUILDERS[span.style](span, parts, obstacles, createRandom(311 + span.id.length * 17));
  const mesh = parts.mesh();
  group.add(mesh);
  // The camera keeps out of the roofed bridge's roof, and under it.
  if (span.style !== 'covered') return { occluders: [], roofs: [] };
  const roof = roofAlong(span.deck, {
    from: -0.8,
    to: span.deck.length + 0.8,
    half: span.width / 2 + 0.2,
    floor: s => spanLevel(span, Math.min(Math.max(s, 0), span.deck.length)),
    height: () => COVERED.clear,
  });
  return { occluders: [mesh], roofs: [roof] };
}
