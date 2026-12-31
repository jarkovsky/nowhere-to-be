// The foothills' branch line: its track all the way round, the lineside (telegraph poles, posts,
// the whistle boards and the platelayers' hut), the stone viaduct over the gorge below the dam, the
// four tunnel portals and the three level crossings. The station and the train are in footstation.js.
// The line is drawn in sectors, as the fences beside it are (footrails.js), so what is far off or
// behind the camera is not drawn, and the sleepers and the poles only when near.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { FOOTHILLS, GRAVEL_HALF_WIDTH } from '../layout.js';
import { FOOT_CROSSING_REACH, footRailLevel, terrainHeight } from '../terrain.js';
import { PartsBuilder } from '../build.js';
import { framer } from './frame.js';
import { buildCrossing, layPanels, layTrackSlices, tracksideOf } from './railway.js';
import { archAt, roofOverBox } from '../roofs.js';

const { railway, tunnels, viaduct, crossings } = FOOTHILLS;
const LOOP = railway.length;
const trackside = tracksideOf(railway, footRailLevel);

/** The track is cut into this many sectors for drawing from afar, and the detail beside it into twice as many. */
export const FOOT_TRACK_SECTORS = 4;
export const FOOT_LINESIDE_SECTORS = 8;

const STONES = ['#a9a594', '#9b9886', '#b3ae9b', '#a09d8f'];
const COPING = '#bab5a2';
const LIGHT_STONE = '#c1bba6';
/** A cheap pseudo-random number from a place, so the stones of a wall are the same each time. */
const speckle = (x, y, z) => Math.abs(Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453) % 1;
const stoneFor = (x, y, z) => STONES[Math.floor(speckle(Math.round(x), Math.round(y * 1.6), Math.round(z)) * 4)];

/**
 * How far a tunnel's rails are laid in from each of its mouths: beyond that nothing of them can
 * be seen. The ballast and the sleepers stop at the portal's face, and its floor is laid there.
 */
const TRACK_IN = 9;
const FACE = 2;
const buried = s => tunnels.some(tunnel => s > tunnel.from - FACE && s < tunnel.to + FACE);
const railsBuried = s => tunnels.some(tunnel => s > tunnel.from + TRACK_IN && s < tunnel.to - TRACK_IN);
const onCrossing = s => crossings.some((crossing, k) => railway.apart(s, crossing.s) < FOOT_CROSSING_REACH[k]);

/** The sector of the loop, in `count`, that `s` metres along it falls in. */
const range = (k, count) => [(k * LOOP) / count, ((k + 1) * LOOP) / count];

/** The ballast and rails of a quarter of the line, in long lengths, and the panels of any crossing in it. */
export const buildFootTrack = k => group => runToEnd(footTrackSlices(k)(group));

/** The same, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export const footTrackSlices = k =>
  function* (group) {
    const parts = new PartsBuilder();
    const [from, to] = range(k, FOOT_TRACK_SECTORS);
    yield* layTrackSlices(parts, railway, footRailLevel, {
      from,
      to,
      step: 10,
      sleepers: false,
      skip: s => buried(s) || onCrossing(s),
      skipRails: railsBuried,
    });
    yield 'track';
    for (const [i, crossing] of crossings.entries()) {
      if (crossing.s >= from && crossing.s < to) layPanels(parts, railway, crossing.s, FOOT_CROSSING_REACH[i]);
    }
    yield 'panels';
    const mesh = parts.mesh({ castShadow: false });
    group.add(mesh);
  };

/** Where a telegraph pole stands: every 55 m along the right-hand side, but not in a tunnel, on the viaduct or at a crossing. */
const POLES = (() => {
  const poles = [];
  const count = Math.floor(LOOP / 55);
  for (let i = 0; i < count; i++) {
    const s = (i * LOOP) / count;
    if (s > tunnels[0].from - 12 && s < tunnels[1].to + 12) continue;
    if (crossings.some(crossing => railway.apart(s, crossing.s) < 14)) continue;
    poles.push(s);
  }
  return poles;
})();

/** Posts every 250 m with a small board on them: how far along the line it is, in a picture. */
const MARKERS = Array.from({ length: Math.floor(LOOP / 250) }, (_, i) => (i + 0.5) * 250).filter(
  s => s > 20 && !(s > tunnels[0].from - 12 && s < tunnels[1].to + 12) && !onCrossing(s),
);

/** The whistle board before the first tunnel, and where the platelayers' hut stands beside crossing B. */
const WHISTLE_BOARD = tunnels[0].from - 130;
const HUT = { s: crossings[1].s + 42, side: 1, offset: 4.25 };

const POLE_SIDE = 4.2;
/** The two cross arms' heights below the top of a pole, and where the wires hang from them across the line. */
const ARMS = [-0.45, -1.15];
const poleTop = s => {
  const p = trackside(s, POLE_SIDE);
  return terrainHeight(p.x, p.z) + 6.8;
};

function pole(parts, s) {
  const p = trackside(s, POLE_SIDE);
  const y = terrainHeight(p.x, p.z);
  parts.box(0.24, 7, 0.24, '#5c4636', { x: p.x, y: y + 3.4, z: p.z, ry: p.ry });
  for (const up of ARMS) {
    parts.box(1.9, 0.12, 0.12, '#5c4636', { x: p.x, y: y + 6.8 + up, z: p.z, ry: p.ry });
    for (const side of [-0.8, 0.8]) {
      const at = trackside(s, POLE_SIDE + side);
      parts.box(0.1, 0.16, 0.1, '#d8d4c8', { x: at.x, y: y + 6.8 + up + 0.13, z: at.z, ry: p.ry });
    }
  }
}

/** The wires between two neighbouring poles, one from each insulator to the next. */
function wires(parts, s, t) {
  const hang = (along, side, up) => {
    const p = trackside(along, POLE_SIDE + side);
    return { x: p.x, y: poleTop(along) + up + 0.2, z: p.z };
  };
  for (const up of ARMS) {
    for (const side of [-0.8, 0.8]) parts.beam(hang(s, side, up), hang(t, side, up), 0.04, '#2f2d2a', 0.04);
  }
}

/** A white post with a board on it and a black band across the board, facing the train as it comes: `up` is the height of its foot, the ground's by default. */
function whistleBoard(parts, s, side, offset, up) {
  const p = trackside(s, side * offset);
  const y = up ?? terrainHeight(p.x, p.z);
  parts.box(0.12, 2.6, 0.12, '#cfcdc4', { x: p.x, y: y + 1.3, z: p.z, ry: p.ry });
  const face = framer({ x: p.x, z: p.z, rotation: p.ry + Math.PI }, y);
  parts.box(0.9, 0.7, 0.06, '#f1eee4', face.at(0, 2.5, 0.1));
  parts.box(0.9, 0.2, 0.07, '#26282a', face.at(0, 2.5, 0.11));
}

function hut(parts, obstacles) {
  const p = trackside(HUT.s, HUT.side * HUT.offset);
  const { at, local } = framer({ x: p.x, z: p.z, rotation: p.ry }, terrainHeight(p.x, p.z));
  parts.box(2.0, 2.2, 3.0, '#7b5c40', at(0, 1.1, 0));
  parts.box(2.5, 0.16, 3.5, '#4a403a', at(0, 2.4, 0, { rz: HUT.side * 0.1 }));
  parts.box(0.06, 1.7, 0.8, '#3a2c22', at(-HUT.side * 1.0, 0.95, -0.5)); // the door, facing the line
  parts.box(0.06, 0.6, 0.7, '#34444c', at(-HUT.side * 1.0, 1.55, 0.8));
  parts.box(0.4, 0.5, 0.4, '#8f8a80', at(0.4, 2.7, 1.0)); // a stovepipe
  obstacles.push({ ...local(0, 0), halfX: 1.1, halfZ: 1.6, rotation: p.ry, radius: 0 });
}

/** An eighth of the lineside: the sleepers, the telegraph poles and their wires, the markers, the whistle board and the hut. */
export const buildFootLineside = k => (group, obstacles) => runToEnd(footLinesideSlices(k)(group, obstacles));

/** The same, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export const footLinesideSlices = k =>
  function* (group, obstacles) {
    const parts = new PartsBuilder();
    const [from, to] = range(k, FOOT_LINESIDE_SECTORS);
    yield* layTrackSlices(parts, railway, footRailLevel, {
      from,
      to,
      ballast: false,
      rails: false,
      skip: s => buried(s) || onCrossing(s),
    });
    yield 'sleepers';
    for (const [i, s] of POLES.entries()) {
      if (s < from || s >= to) continue;
      pole(parts, s);
      const next = POLES[i + 1];
      if (next !== undefined && next - s < 80) wires(parts, s, next);
      if (i % 4 === 3) yield 'poles';
    }
    for (const s of MARKERS) {
      if (s < from || s >= to) continue;
      const p = trackside(s, 3.4);
      const y = terrainHeight(p.x, p.z);
      parts.box(0.14, 1.1, 0.14, '#e8e5da', { x: p.x, y: y + 0.55, z: p.z, ry: p.ry });
      parts.box(0.5, 0.3, 0.05, '#26282a', { x: p.x, y: y + 1.0, z: p.z, ry: p.ry + Math.PI / 2 });
    }
    if (WHISTLE_BOARD >= from && WHISTLE_BOARD < to) whistleBoard(parts, WHISTLE_BOARD, 1, 3.6);
    if (HUT.s >= from && HUT.s < to) hut(parts, obstacles);
    yield 'markers';
    group.add(parts.mesh({ castShadow: false }));
  };

// --- The viaduct ------------------------------------------------------------------------

/** The viaduct's frame: `u` metres along it from its first portal and `c` metres to the right. */
const VIADUCT = (() => {
  const length = viaduct.to - viaduct.from;
  const [a, b] = [railway.at(viaduct.from), railway.at(viaduct.to)];
  const [dx, dz] = [(b.x - a.x) / length, (b.z - a.z) / length];
  const norm = Math.hypot(dx, dz);
  const dir = { x: dx / norm, z: dz / norm };
  return {
    length,
    origin: a,
    dir,
    ry: Math.atan2(dir.x, dir.z),
    at: (u, c = 0) => ({ x: a.x + dir.x * u - dir.z * c, z: a.z + dir.z * u + dir.x * c }),
    /** The top of the deck's slab: the level of the bed the ballast lies on. */
    deck: u => footRailLevel(viaduct.from + u) - 0.02,
  };
})();

/**
 * The top of the viaduct's slab at (x, z), or null off it. With `track`, the height of the
 * sleepers and the ballast's shoulders on it, as along the rest of the line.
 */
export function viaductHeight(x, z, track = false) {
  const { origin, dir, length } = VIADUCT;
  const [dx, dz] = [x - origin.x, z - origin.z];
  const [u, c] = [dx * dir.x + dz * dir.z, -dx * dir.z + dz * dir.x];
  if (u < -1.2 || u > length + 1.2 || Math.abs(c) > 3.1) return null;
  const deck = VIADUCT.deck(Math.min(length, Math.max(0, u)));
  if (!track) return deck;
  return deck + (Math.abs(c) < 1.25 ? 0.28 : Math.abs(c) < 1.6 ? 0.17 : 0);
}

/** The viaduct's eight spans, with their piers 2.6 m across, and which of them have room under them to drive through. */
export const VIADUCT_SPANS = (() => {
  const count = 8;
  const pier = 2.6;
  const pitch = VIADUCT.length / count;
  const underside = u => VIADUCT.deck(u) - 1.1;
  const radius = (pitch - pier) / 2;
  const spring = underside(VIADUCT.length / 2) - 0.9 - radius;
  const spans = [];
  for (let i = 0; i < count; i++) {
    const [u0, u1] = [i * pitch + (i === 0 ? 0 : pier / 2), (i + 1) * pitch - (i === count - 1 ? 0 : pier / 2)];
    let [low, high] = [Infinity, -Infinity];
    for (let u = u0; u <= u1; u += 0.5) {
      for (const c of [-3, 0, 3]) {
        const p = VIADUCT.at(u, c);
        const h = terrainHeight(p.x, p.z);
        low = Math.min(low, h);
        high = Math.max(high, h);
      }
    }
    // Open where a car (and a lorry) has room under the crown over the highest ground in the span.
    spans.push({ i, u0, u1, middle: (u0 + u1) / 2, low, high, spring, radius, open: spring + radius - high >= 4.5 });
  }
  return { spans, pier, pitch, spring, radius, count };
})();

const viaduct_ = (group, obstacles) => runToEnd(footViaductSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
function* footViaductSlices(group, obstacles) {
  const parts = new PartsBuilder();
  const { spans, pier, spring, radius } = VIADUCT_SPANS;
  const { length } = VIADUCT;
  const deckWidth = 6.2;
  const lowest = Math.min(...spans.map(span => span.low));
  const floor = lowest - 1.5;
  // The masonry: one wall from the gorge's floor to the deck, with the arches cut through it, seen
  // from the side. It stands a little way into each hill, under the first portal's floor.
  const into = 1.2;
  const shape = new THREE.Shape();
  shape.moveTo(-into, floor);
  shape.lineTo(length + into, floor);
  const steps = Math.ceil((length + 2 * into) / 4);
  for (let k = steps; k >= 0; k--) {
    const u = -into + (k / steps) * (length + 2 * into);
    shape.lineTo(u, VIADUCT.deck(Math.min(length, Math.max(0, u))));
  }
  for (const span of spans) {
    if (!span.open) continue;
    const bottom = span.low - 0.5;
    const hole = new THREE.Path();
    hole.moveTo(span.u0, bottom);
    hole.lineTo(span.u0, spring);
    for (let k = 1; k <= 14; k++) {
      const a = Math.PI - (k / 14) * Math.PI;
      hole.lineTo(span.middle + Math.cos(a) * radius, spring + Math.sin(a) * radius);
    }
    hole.lineTo(span.u1, bottom);
    shape.holes.push(hole);
  }
  const basis = new THREE.Matrix4()
    .makeBasis(
      new THREE.Vector3(VIADUCT.dir.x, 0, VIADUCT.dir.z),
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(-VIADUCT.dir.z, 0, VIADUCT.dir.x),
    )
    .setPosition(VIADUCT.at(0).x, 0, VIADUCT.at(0).z);
  const across = (z, geometry) =>
    geometry.applyMatrix4(basis.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, z)));
  parts.add(
    across(
      -deckWidth / 2,
      new THREE.ExtrudeGeometry(shape, { depth: deckWidth, bevelEnabled: false, curveSegments: 1 }),
    ),
    stoneFor,
  );
  // A ring of paler stones round each open arch, on the face each side.
  for (const span of spans) {
    if (!span.open) continue;
    for (const face of [-1, 1]) {
      const ring = new THREE.Shape();
      const bottom = span.low - 0.5;
      ring.moveTo(span.u0 - 0.7, bottom);
      ring.lineTo(span.u0 - 0.7, spring);
      for (let k = 1; k <= 14; k++) {
        const a = Math.PI - (k / 14) * Math.PI;
        ring.lineTo(span.middle + Math.cos(a) * (radius + 0.7), spring + Math.sin(a) * (radius + 0.7));
      }
      ring.lineTo(span.u1 + 0.7, bottom);
      const hole = new THREE.Path();
      hole.moveTo(span.u0, bottom + 0.1);
      hole.lineTo(span.u0, spring);
      for (let k = 1; k <= 14; k++) {
        const a = Math.PI - (k / 14) * Math.PI;
        hole.lineTo(span.middle + Math.cos(a) * radius, spring + Math.sin(a) * radius);
      }
      hole.lineTo(span.u1, bottom + 0.1);
      ring.holes.push(hole);
      const z = face > 0 ? deckWidth / 2 - 0.06 : -deckWidth / 2 - 0.12;
      yield 'track';
      parts.add(
        across(z, new THREE.ExtrudeGeometry(ring, { depth: 0.18, bevelEnabled: false, curveSegments: 1 })),
        LIGHT_STONE,
      );
    }
  }
  // A string course along the deck's edge and a parapet with a coping on it, in long lengths.
  const lengths = 6;
  for (let k = 0; k < lengths; k++) {
    const [u0, u1] = [(k * length) / lengths, ((k + 1) * length) / lengths + 0.05];
    for (const side of [-1, 1]) {
      const [a, b] = [VIADUCT.at(u0, side * (deckWidth / 2 - 0.2)), VIADUCT.at(u1, side * (deckWidth / 2 - 0.2))];
      const [ya, yb] = [VIADUCT.deck(u0), VIADUCT.deck(Math.min(length, u1))];
      parts.beam({ ...a, y: ya - 0.12 }, { ...b, y: yb - 0.12 }, 0.7, LIGHT_STONE, 0.3);
      const [pa, pb] = [VIADUCT.at(u0, side * (deckWidth / 2 - 0.45)), VIADUCT.at(u1, side * (deckWidth / 2 - 0.45))];
      parts.beam({ ...pa, y: ya + 0.5 }, { ...pb, y: yb + 0.5 }, 0.5, STONES[1], 1.0);
      parts.beam({ ...pa, y: ya + 1.05 }, { ...pb, y: yb + 1.05 }, 0.7, COPING, 0.14);
    }
  }
  // A pilaster up the face of each pier, on both sides.
  for (let i = 1; i < VIADUCT_SPANS.count; i++) {
    const u = i * VIADUCT_SPANS.pitch;
    const top = VIADUCT.deck(u) - 0.3;
    for (const side of [-1, 1]) {
      const p = VIADUCT.at(u, side * (deckWidth / 2 + 0.1));
      const base = terrainHeight(p.x, p.z) - 0.3;
      parts.box(0.6, top - base, 1.6, LIGHT_STONE, { x: p.x, y: (top + base) / 2, z: p.z, ry: VIADUCT.ry });
    }
  }
  // The whistle board for the second tunnel, on the parapet before it.
  whistleBoard(parts, tunnels[1].from - 45, 1, 2.3, VIADUCT.deck(tunnels[1].from - 45 - viaduct.from));
  group.add(parts.mesh());

  const frame = (u, c = 0) => VIADUCT.at(u, c);
  // Solid: each pier, each span with no room under it, and the deck's edges, which only stop what is up on it.
  for (let i = 1; i < VIADUCT_SPANS.count; i++) {
    const p = frame(i * VIADUCT_SPANS.pitch);
    obstacles.push({ ...p, halfX: deckWidth / 2, halfZ: pier / 2, rotation: VIADUCT.ry, radius: 0.15 });
  }
  for (const span of spans) {
    if (span.open) continue;
    const p = frame(span.middle);
    obstacles.push({ ...p, halfX: deckWidth / 2, halfZ: (span.u1 - span.u0) / 2, rotation: VIADUCT.ry, radius: 0.15 });
  }
  for (const side of [-1, 1]) {
    const [a, b] = [frame(-into, side * (deckWidth / 2 - 0.4)), frame(length + into, side * (deckWidth / 2 - 0.4))];
    obstacles.push({
      ax: a.x,
      az: a.z,
      bx: b.x,
      bz: b.z,
      radius: 0.4,
      base: Math.min(VIADUCT.deck(0), VIADUCT.deck(length)) - 1.8,
    });
  }
  // The arches a car can drive under are roofs the camera keeps under, through the deck's width and the rings on its faces.
  const arch = archAt(radius, spring);
  const roofs = spans
    .filter(span => span.open)
    .map(span => {
      const middle = frame(span.middle);
      return roofOverBox({
        ...middle,
        halfX: deckWidth / 2 + 0.3,
        halfZ: (span.u1 - span.u0) / 2,
        rotation: VIADUCT.ry,
        floor: terrainHeight(middle.x, middle.z),
        height: (lx, lz) => arch(lz),
      });
    });
  return { roofs };
}
export { viaduct_ as buildFootViaduct, footViaductSlices };

// --- The tunnel portals -----------------------------------------------------------------

/** The four mouths: where each is along the line and which way the hill lies from it. */
export const MOUTHS = [
  { s: tunnels[0].from, into: 1 },
  { s: tunnels[0].to, into: -1 },
  { s: tunnels[1].from, into: 1 },
  { s: tunnels[1].to, into: -1 },
].map(mouth => {
  const p = railway.at(mouth.s);
  const level = footRailLevel(mouth.s);
  const rotation = Math.atan2(mouth.into * p.dx, mouth.into * p.dz);
  const frame = framer({ x: p.x, z: p.z, rotation }, level);
  // How far in the hill's face stands: the first place the ground reaches into the bore.
  let face = 6;
  for (let z = 0; z <= 8; z += 0.25) {
    let high = -Infinity;
    for (let c = -3.6; c <= 3.6; c += 0.4) {
      const q = frame.local(c, z);
      high = Math.max(high, terrainHeight(q.x, q.z));
    }
    if (high > level + 0.3) {
      face = z;
      break;
    }
  }
  return { ...mouth, level, rotation, frame, wall: face - 0.1 };
});

const HALF_BORE = 3.4;
const PORTAL_HALF = 9;
const PORTAL_TOP = 9;
const FRONT = -1.8;

/** The outline of the bore as points in (across, up): straight sides, then a flattened arch over them. */
function bore(scale = 1, from = -0.05) {
  const points = [[-HALF_BORE * scale, from]];
  points.push([-HALF_BORE * scale, 3.0]);
  for (let k = 1; k < 16; k++) {
    const a = Math.PI - (k / 16) * Math.PI;
    points.push([Math.cos(a) * HALF_BORE * scale, 3.0 + Math.sin(a) * 2.6 * scale]);
  }
  points.push([HALF_BORE * scale, 3.0], [HALF_BORE * scale, from]);
  return points;
}
const pathOf = (points, Kind = THREE.Path) => {
  const path = new Kind();
  path.moveTo(...points[0]);
  for (const p of points.slice(1)) path.lineTo(...p);
  return path;
};

function buildPortal(parts, obstacles, mouth) {
  const { frame, level, wall, rotation } = mouth;
  const { at, local } = frame;
  const place = { x: local(0, 0).x, y: level, z: local(0, 0).z, ry: rotation };
  // The ground the stone stands on is the lowest under it.
  let ground = Infinity;
  for (let z = FRONT; z <= 5; z += 0.5) {
    for (let c = -PORTAL_HALF; c <= PORTAL_HALF; c += 1.5) {
      const q = local(c, z);
      ground = Math.min(ground, terrainHeight(q.x, q.z));
    }
  }
  const base = Math.min(-0.6, ground - level - 0.6);
  // The headwall: a slab of masonry with the bore through it, and a ring of paler stones round the bore on its face.
  const slab = new THREE.Shape(
    [
      [-PORTAL_HALF, base],
      [PORTAL_HALF, base],
      [PORTAL_HALF, PORTAL_TOP],
      [-PORTAL_HALF, PORTAL_TOP],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
  );
  slab.holes.push(pathOf(bore()));
  const thick = 5 - FRONT;
  parts.add(
    new THREE.ExtrudeGeometry(slab, { depth: thick, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, FRONT),
    stoneFor,
    place,
  );
  const ring = new THREE.Shape(
    [
      [-HALF_BORE - 0.8, -0.05],
      [-HALF_BORE - 0.8, 3.0],
      ...Array.from({ length: 15 }, (_, k) => {
        const a = Math.PI - ((k + 1) / 16) * Math.PI;
        return [Math.cos(a) * (HALF_BORE + 0.8), 3.0 + Math.sin(a) * (2.6 + 0.8)];
      }),
      [HALF_BORE + 0.8, 3.0],
      [HALF_BORE + 0.8, -0.05],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
  );
  ring.holes.push(pathOf(bore()));
  parts.add(
    new THREE.ExtrudeGeometry(ring, { depth: 0.22, bevelEnabled: false, curveSegments: 1 }).translate(
      0,
      0,
      FRONT - 0.22,
    ),
    LIGHT_STONE,
    place,
  );
  parts.box(1.1, 1.2, 0.4, COPING, at(0, 2.9 + 2.6 + 0.15, FRONT - 0.2)); // the keystone
  // Dressed corners up each end of the face, alternately long and short, and a band and a coping.
  for (let k = 0; k < PORTAL_TOP; k++) {
    for (const side of [-1, 1]) {
      parts.box(
        k % 2 ? 1.1 : 0.8,
        0.5,
        0.3,
        k % 2 ? LIGHT_STONE : '#b0aa97',
        at(side * (PORTAL_HALF - 0.5), k + 0.5, FRONT - 0.1),
      );
    }
  }
  parts.box(PORTAL_HALF * 2 + 0.4, 0.35, 0.5, LIGHT_STONE, at(0, 7.4, FRONT - 0.05));
  parts.box(PORTAL_HALF * 2 + 0.6, 0.5, thick + 0.5, COPING, at(0, PORTAL_TOP + 0.25, FRONT + thick / 2));
  // The wing walls, stepping down either side of the face to hold back the cutting's banks.
  for (const side of [-1, 1]) {
    for (const [from, to, top] of [
      [PORTAL_HALF, PORTAL_HALF + 2.4, 5.6],
      [PORTAL_HALF + 2.4, PORTAL_HALF + 4.8, 3.4],
    ]) {
      let low = Infinity;
      for (let z = FRONT; z <= FRONT + 5; z += 0.5) {
        for (let c = from; c <= to; c += 0.6) {
          const q = local(side * c, z);
          low = Math.min(low, terrainHeight(q.x, q.z));
        }
      }
      const bottom = Math.min(low - level, top - 1) - 0.5;
      const middle = side * ((from + to) / 2);
      parts.box(to - from, top - bottom, 5, STONES[0], at(middle, (top + bottom) / 2, FRONT + 2.5));
      parts.box(to - from + 0.1, 0.25, 5.2, COPING, at(middle, top + 0.12, FRONT + 2.5));
      obstacles.push({ ...local(middle, FRONT + 2.5), halfX: (to - from) / 2, halfZ: 2.5, rotation, radius: 0 });
    }
  }
  // Inside: a dark floor, a lining of dark stone and, where the hill's face stands, a black wall.
  const long = wall - FRONT;
  parts.box(HALF_BORE * 2 - 0.1, 0.3, long, '#3a3935', at(0, -0.19, FRONT + long / 2));
  const lining = new THREE.Shape(bore(0.985, -0.04).map(([x, y]) => new THREE.Vector2(x, y)));
  lining.holes.push(pathOf(bore(0.93, -0.04).reverse()));
  const liner = Math.max(0.6, wall - (FRONT + 0.9));
  parts.add(
    new THREE.ExtrudeGeometry(lining, { depth: liner, bevelEnabled: false, curveSegments: 1 }).translate(
      0,
      0,
      FRONT + 0.9,
    ),
    '#2b2d2b',
    place,
  );
  const back = new THREE.Shape(bore(0.985, -0.04).map(([x, y]) => new THREE.Vector2(x, y)));
  parts.add(
    new THREE.ExtrudeGeometry(back, { depth: 0.15, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, wall),
    '#0a0b0a',
    place,
  );
  // The block is solid right across the bore, so nothing drives in.
  const middle = local(0, (FRONT - 0.2 + 5) / 2);
  obstacles.push({ ...middle, halfX: PORTAL_HALF + 0.3, halfZ: (5 - FRONT + 0.2) / 2, rotation, radius: 0 });
}

/** Builds it all at once (see footPortalsSlices). */
export const buildFootPortals = (group, obstacles) => runToEnd(footPortalsSlices(group, obstacles));

/** Builds the tunnel's portals, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* footPortalsSlices(group, obstacles) {
  const parts = new PartsBuilder();
  for (const mouth of MOUTHS) {
    buildPortal(parts, obstacles, mouth);
    yield 'portal';
  }
  group.add(parts.mesh());
}

// --- The level crossings ---------------------------------------------------------------

/** One level crossing: panels laid between and beside the rails, a warning signal and a half barrier each way. */
export const buildFootCrossing = k => (group, obstacles) => {
  const crossing = crossings[k];
  const parts = new PartsBuilder();
  const result = buildCrossing(group, parts, obstacles, {
    line: railway,
    road: crossing.path,
    roadS: crossing.roadS,
    halfWidth: GRAVEL_HALF_WIDTH,
    verge: 1.6,
    lanes: [],
    fold: true,
  });
  return result;
};
