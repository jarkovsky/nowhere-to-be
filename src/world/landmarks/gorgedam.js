// The gorge's dam (GORGE.dam), after the big concrete dams on the Vltava: a curved wall of pale
// concrete across the head of the river's gorge, convex to the reservoir. Its upstream face stands
// straight up out of the water and its downstream face is battered down to the river, both cast in
// lifts with a joint between each two and cut into blocks along the dam, each block a shade of its
// own. The road runs along the crest between two concrete parapets, with lamps on posts along them.
// In the middle the spillway's three bays open under the crest between piers, their gates raised
// and their hoists in little houses on top, and a calm sheet of water slides from under the gates
// down the chute between low walls into the stilling basin at the foot, from which it spills over a
// low sill into the river. Beside the basin the power station stands against the dam's foot, a tall
// plain hall with tall windows, fed by three penstocks out of the face. A gatehouse stands at the
// north end of the crest, and a line of buoys floats across the water before the dam.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { GORGE } from '../layout.js';
import { terrainHeight, waterLevel } from '../terrain.js';
import { PartsBuilder, hipRoof, localFrame } from '../build.js';

const { dam, road, level, gatehouse, station } = GORGE;

const CONCRETE = ['#cfcbc1', '#c7c3b8', '#d4d0c6', '#c2beb3'];
const JOINT = '#aca89d';
const COPING = '#dbd7cd';
const DARK = '#2f3539';
const STEEL = '#5b686d';
const PIPE = '#5a6f67';
const PIPE_DARK = '#46574f';
const RENDER = '#e3dac4';
const PLINTH = '#a6a296';
const TILE = '#93503c';
const ROOF = '#707274';
const GLASS = '#46595d';
const FRAME = '#efeadf';
const POLE = '#3d4749';
const DOOR = '#5a4636';
const SHUTTER = '#7b8286';
const BUOYS = ['#c8452e', '#ece6d6'];

/** The concrete stands this far above the ground's own crest and downstream face, so the ground never shows through it. */
const LIFT = 0.2;
const TOP = dam.crest + LIFT;
/** How high a lift of concrete is on the faces, how thick the joint under each, and how deep the band along the top. */
const COURSE = 1.5;
const JOINT_HEIGHT = 0.1;
const BAND = 0.8;
/** The faces are cut into blocks this long along the dam. */
const BLOCK = 11;
/** How far round from the middle the faces reach at each end, a little into the hillsides. */
const END = dam.to + 0.01;
/** Where the upstream face stands, just upstream of the crest's edge, how thick it is, and how far down it reaches under the water. */
const UPSTREAM = -dam.half - 0.05;
const UPSTREAM_THICK = 0.06;
const UPSTREAM_FOOT = level - 6;
/** How far below the river the downstream face is taken, so its foot never shows, and how deep the skirt round its edges goes into the ground. */
const FOOT = dam.foot - 2;
const DEEP = dam.foot - 7;

/** The road's crest, by distance along it, and how far either side of its middle the parapets stand. */
const CREST = { from: dam.road.from, to: dam.road.to };
const PARAPET = 4.8;
const ROAD_EDGE = 4.4;

/**
 * The spillway down the middle of the downstream face: its headworks under the crest out to `head`
 * metres downstream of the dam's line, the chute `half` metres either side of the middle inside walls
 * `wall` thick, the three bays between two piers at the top, and the basin at the foot out to `basin`,
 * which spills over a sill `sill` metres either side of the middle into the river.
 */
const SPILLWAY = { head: 7.8, half: 6, wall: 0.6, bays: [-4.3, 0, 4.3], bay: 3.4, piers: [-2.15, 2.15], basin: 34 };
SPILLWAY.outer = SPILLWAY.half + SPILLWAY.wall;
SPILLWAY.sill = 4.6;

/**
 * The power station against the dam's foot north of the basin, laid out by how far south of the dam's
 * middle line (`lat`) and how far downstream of its line (`out`) it reaches; and its penstocks, each
 * by how far south of the middle line it leaves the face, and how far downstream of the line.
 */
const STATION = {
  lat: [-19.6, -6.6],
  out: [dam.toe + 0.58, dam.toe + 9.98],
  penstocks: [-17, -13.1, -9.2],
  intake: 12.5,
};

/** The height of the downstream face `out` metres downstream of the dam's line. */
const faceY = out => TOP - Math.max(0, out - dam.half) / dam.batter;
/** How far downstream of the dam's line the downstream face is at the height `y`. */
const faceOut = y => dam.half + (TOP - y) * dam.batter;
/** The height of the spillway's chute `out` metres downstream of the line. */
const chuteY = out => faceY(out) + 0.25;
/** A point `lat` metres south of the dam's middle line (the line due west through the middle of its arc) and `out` downstream of its line. */
const byLat = (lat, out) => dam.at(Math.asin(lat / (dam.r - out)), out);
const ground = p => terrainHeight(p.x, p.z);
/** The lowest ground under a box `halfX` by `halfZ` about (x, z), turned by `rotation`, at its corners and middle. */
function lowest(x, z, halfX, halfZ, rotation = 0) {
  const frame = localFrame(x, z, rotation);
  let low = ground({ x, z });
  for (const lx of [-halfX, halfX]) for (const lz of [-halfZ, halfZ]) low = Math.min(low, ground(frame(lx, lz)));
  return low;
}

/** Triangles for a surface, each wound to face along the direction given with it. */
function surface() {
  const positions = [];
  const triangle = (a, b, c, facing) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const along = n[0] * facing[0] + n[1] * facing[1] + n[2] * facing[2];
    positions.push(...a, ...(along >= 0 ? [...b, ...c] : [...c, ...b]));
  };
  return {
    triangle,
    /** A four-sided face with its corners in order round it. */
    quad(a, b, c, d, facing) {
      triangle(a, b, c, facing);
      triangle(a, c, d, facing);
    },
    geometry() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.computeVertexNormals();
      return geometry;
    },
  };
}

/**
 * A solid along a line of cross-sections, each { a: [x, z], b: [x, z], top, bottom }: its two
 * sides, its top and its two ends, and its underside unless it is `open` underneath, buried in the ground.
 */
function prismAlong(faces, rows, open = false) {
  const at = ([x, z], y) => [x, y, z];
  const middle = row => [(row.a[0] + row.b[0]) / 2, (row.a[1] + row.b[1]) / 2];
  const away = (row, p) => {
    const m = middle(row);
    return [p[0] - m[0], 0, p[1] - m[1]];
  };
  for (let i = 0; i < rows.length - 1; i++) {
    const [r, s] = [rows[i], rows[i + 1]];
    faces.quad(at(r.a, r.top), at(s.a, s.top), at(s.a, s.bottom), at(r.a, r.bottom), away(r, r.a));
    faces.quad(at(r.b, r.top), at(s.b, s.top), at(s.b, s.bottom), at(r.b, r.bottom), away(r, r.b));
    faces.quad(at(r.a, r.top), at(s.a, s.top), at(s.b, s.top), at(r.b, r.top), [0, 1, 0]);
    if (!open) faces.quad(at(r.a, r.bottom), at(s.a, s.bottom), at(s.b, s.bottom), at(r.b, r.bottom), [0, -1, 0]);
  }
  const [first, last] = [rows[0], rows.at(-1)];
  const [m0, m1] = [middle(first), middle(last)];
  const along = [m1[0] - m0[0], 0, m1[1] - m0[1]];
  for (const [row, sign] of [
    [first, -1],
    [last, 1],
  ]) {
    faces.quad(
      at(row.a, row.top),
      at(row.b, row.top),
      at(row.b, row.bottom),
      at(row.a, row.bottom),
      along.map(v => v * sign),
    );
  }
}

/** A wall along a line of points in plan, each { x, z, top, bottom }, `thickness` across, `open` underneath if its foot is buried. */
function wallAlong(faces, points, thickness, open = false) {
  prismAlong(
    faces,
    points.map((p, i) => {
      const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const [nx, nz] = [((b.z - a.z) / length) * (thickness / 2), (-(b.x - a.x) / length) * (thickness / 2)];
      return { a: [p.x + nx, p.z + nz], b: [p.x - nx, p.z - nz], top: p.top, bottom: p.bottom };
    }),
    open,
  );
}

/** The heights the faces are cut at, from `top` down to `bottom`: the band along the top, then each lift and the joint under it. */
function levelsDown(top, bottom) {
  const levels = [top];
  for (let y = top - BAND; y > bottom + 0.05; y -= COURSE) {
    levels.push(y);
    if (y - JOINT_HEIGHT > bottom + 0.05) levels.push(y - JOINT_HEIGHT);
  }
  levels.push(bottom);
  return levels;
}

/** The colour of the concrete of a face at the height `y` (as cast, before it is laid over the ground), `turn` round the dam. */
function concrete(y, turn) {
  if (y > TOP - BAND) return COPING;
  const below = TOP - BAND - y;
  const lift = Math.floor(below / COURSE);
  if (below - lift * COURSE < JOINT_HEIGHT) return JOINT;
  const block = Math.floor((turn * dam.r) / BLOCK + 100);
  return CONCRETE[(block * 7 + lift * 3) % 4];
}

/** The colour of a triangle of the faces, from where its middle is. */
function faceColour(x, y, z) {
  const { out, turn } = dam.local(x, z);
  // The downstream face is coloured as it was cast, wherever it has been laid over the ground.
  return concrete(out > 0 ? faceY(out) : y, turn);
}

/**
 * A corner of the downstream face `turn` round and `out` downstream. Where the ground, drawn more
 * coarsely, comes up a little over the face, as it does at the crest's edge, the face is laid just
 * over it; where the hillside rises well over it, the face goes on under the hillside.
 */
function faceCorner(turn, out) {
  const p = dam.at(turn, out);
  let y = faceY(out);
  const g = ground(p);
  // Only where the ground falls away below with the face, not where it runs on level onto a yard or the valley's floor.
  if (g > y - 0.12 && g < y + 1.2 && ground(dam.at(turn, out + 3)) < faceY(out + 3) + 0.3) y = g + 0.12;
  return [p.x, y, p.z];
}

/**
 * The downstream face, either side of the spillway, which has faces of its own. A skirt hangs from
 * all round its edge down into the ground, closing it.
 */
function downstreamFace(faces) {
  const levels = levelsDown(TOP, FOOT);
  const columns = 26;
  for (const side of [-1, 1]) {
    // From the spillway's outer wall out to the end of the dam.
    const grid = levels.map(y => {
      const out = faceOut(y);
      const edge = Math.asin(SPILLWAY.outer / (dam.r - out));
      return Array.from({ length: columns + 1 }, (_, j) =>
        faceCorner(side * (edge + ((END - edge) * j) / columns), out),
      );
    });
    for (let row = 0; row < levels.length - 1; row++) {
      for (let j = 0; j < columns; j++) {
        const t = (side * (END * (j + 0.5))) / columns;
        faces.quad(grid[row][j], grid[row][j + 1], grid[row + 1][j + 1], grid[row + 1][j], [
          Math.cos(t),
          1,
          -Math.sin(t),
        ]);
      }
    }
    const rim = [
      ...grid[0],
      ...grid.slice(1).map(row => row[columns]),
      ...grid.at(-1).slice(0, columns).reverse(),
      ...grid
        .slice(1, -1)
        .map(row => row[0])
        .reverse(),
    ];
    const middle = dam.at((side * END) / 2, faceOut((TOP + FOOT) / 2));
    rim.forEach((p, k) => {
      const q = rim[(k + 1) % rim.length];
      const facing = [(p[0] + q[0]) / 2 - middle.x, 0, (p[2] + q[2]) / 2 - middle.z];
      faces.quad(p, q, [q[0], DEEP, q[2]], [p[0], DEEP, p[2]], facing);
    });
  }
}

/** The upstream face, standing straight up out of the water: a thin slab, closed all round. */
function upstreamFace(faces) {
  const levels = levelsDown(TOP, UPSTREAM_FOOT);
  const columns = 56;
  const turns = Array.from({ length: columns + 1 }, (_, j) => -END + (2 * END * j) / columns);
  const corner = (turn, y, back) => {
    const p = dam.at(turn, UPSTREAM + (back ? UPSTREAM_THICK : 0));
    return [p.x, y, p.z];
  };
  const upstream = turn => [-Math.cos(turn), 0, Math.sin(turn)];
  for (let row = 0; row < levels.length - 1; row++) {
    const [y0, y1] = [levels[row], levels[row + 1]];
    for (let j = 0; j < columns; j++) {
      const [t0, t1] = [turns[j], turns[j + 1]];
      const facing = upstream((t0 + t1) / 2);
      for (const back of [false, true])
        faces.quad(
          corner(t0, y0, back),
          corner(t1, y0, back),
          corner(t1, y1, back),
          corner(t0, y1, back),
          back ? facing.map(v => -v) : facing,
        );
    }
    // Its two ends.
    for (const [turn, sign] of [
      [-END, -1],
      [END, 1],
    ]) {
      const facing = [Math.sin(turn) * sign, 0, Math.cos(turn) * sign];
      faces.quad(
        corner(turn, y0, false),
        corner(turn, y0, true),
        corner(turn, y1, true),
        corner(turn, y1, false),
        facing,
      );
    }
  }
  // Its top; its foot stands under the water.
  for (let j = 0; j < columns; j++) {
    const [t0, t1] = [turns[j], turns[j + 1]];
    faces.quad(corner(t0, TOP, false), corner(t1, TOP, false), corner(t1, TOP, true), corner(t0, TOP, true), [0, 1, 0]);
  }
}

/**
 * The walkways along the crest's edges, from the road's edge out to the faces, each a kerb above the
 * road and solid down past where the ground falls away from the crest. The one on the downstream side
 * begins where its parapet does.
 */
function walkways(faces, downstreamFrom) {
  const step = 2.5;
  for (const side of [-1, 1]) {
    const from = side > 0 ? CREST.from : downstreamFrom;
    const count = Math.ceil((CREST.to - from) / step);
    prismAlong(
      faces,
      Array.from({ length: count + 1 }, (_, k) => {
        const s = from + ((CREST.to - from) * k) / count;
        const inner = road.offset(s, side * ROAD_EDGE);
        const { turn } = dam.local(inner.x, inner.z);
        const outer = dam.at(turn, side > 0 ? UPSTREAM + 0.05 : dam.half - 0.01);
        // Under the water on the reservoir's side.
        const bottom = side > 0 ? level - 1 : dam.crest - 1.8;
        return { a: [inner.x, inner.z], b: [outer.x, outer.z], top: TOP, bottom };
      }),
      true,
    );
  }
}

/** How far (x, z) is from the edge of a box obstacle's rectangle: 0 inside it. */
function boxGap(box, x, z) {
  const [cos, sin] = [Math.cos(box.rotation), Math.sin(box.rotation)];
  const [dx, dz] = [x - box.x, z - box.z];
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;
  return Math.hypot(Math.max(0, Math.abs(lx) - box.halfX), Math.max(0, Math.abs(lz) - box.halfZ));
}

/** Where the downstream parapet begins: far enough along the crest to leave a wide way past the gatehouse. */
function downstreamStart(house) {
  for (let s = CREST.from; s < CREST.from + 30; s += 0.5) {
    const p = road.offset(s, -PARAPET);
    if (boxGap(house, p.x, p.z) > 6.2) return s;
  }
  return CREST.from + 30;
}

/** The parapets along the crest either side of the road, with their lamps, the pillars at their ends and the obstacles along them. */
function parapets(walls, copings, parts, lamps, obstacles, downstreamFrom) {
  for (const side of [-1, 1]) {
    const from = side > 0 ? CREST.from : downstreamFrom;
    const count = Math.ceil((CREST.to - from) / 2);
    const line = Array.from({ length: count + 1 }, (_, k) =>
      road.offset(from + ((CREST.to - from) * k) / count, side * PARAPET),
    );
    const top = TOP + 1.05;
    wallAlong(
      walls,
      line.map(p => ({ x: p.x, z: p.z, top, bottom: dam.crest - 2.5 })),
      0.32,
      true,
    );
    wallAlong(
      copings,
      line.map(p => ({ x: p.x, z: p.z, top: top + 0.1, bottom: top - 0.04 })),
      0.46,
    );
    // Solid all along, in short pieces so that none comes nearer the road where the crest curves.
    for (let s = from; s < CREST.to - 0.01; s += 2.5) {
      const [a, b] = [road.offset(s, side * PARAPET), road.offset(Math.min(CREST.to, s + 2.5), side * PARAPET)];
      obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.25 });
    }
    // A pillar at each end.
    for (const s of [from, CREST.to]) {
      const p = road.offset(s, side * PARAPET);
      const ry = Math.atan2(p.dx, p.dz);
      parts.box(0.5, 2.4, 0.6, COPING, { x: p.x, y: dam.crest + 0.6, z: p.z, ry });
      parts.box(0.62, 0.12, 0.72, CONCRETE[1], { x: p.x, y: dam.crest + 1.86, z: p.z, ry });
    }
    // A lamp every 20 m, those on one side halfway between those on the other.
    for (let s = CREST.from + (side > 0 ? 10 : 20); s < CREST.to - 4; s += 20) {
      if (s < from + 4) continue;
      const p = road.offset(s, side * PARAPET);
      const arm = road.offset(s, side * (PARAPET - 1.05));
      const ry = Math.atan2(p.dx, p.dz);
      const base = top + 0.1;
      parts.box(0.36, 0.36, 0.36, POLE, { x: p.x, y: base + 0.18, z: p.z, ry });
      parts.box(0.16, 4.5, 0.16, POLE, { x: p.x, y: base + 2.25, z: p.z, ry });
      parts.beam({ x: p.x, y: base + 4.4, z: p.z }, { x: arm.x, y: base + 4.4, z: arm.z }, 0.12, POLE, 0.12);
      parts.box(0.62, 0.1, 0.44, POLE, { x: arm.x, y: base + 4.3, z: arm.z, ry });
      lamps.box(0.48, 0.24, 0.32, '#ffffff', { x: arm.x, y: base + 4.13, z: arm.z, ry });
    }
  }
}

/** The basin's water level: a little over the river where it leaves, and over the ground anywhere inside its walls. */
function basinLevel() {
  const p = byLat(0, SPILLWAY.basin + 1);
  let river = waterLevel(p.x, p.z);
  if (!Number.isFinite(river)) river = dam.foot;
  let floor = -Infinity;
  for (let o = dam.toe; o <= SPILLWAY.basin - 0.6; o += 0.8)
    for (let lat = -SPILLWAY.half + 0.2; lat <= SPILLWAY.half - 0.2; lat += 0.8)
      floor = Math.max(floor, ground(byLat(lat, o)));
  return { basin: Math.max(river + 0.06, floor + 0.08), river };
}

/** The spillway: its headworks, piers, gates and hoists, the chute and its walls, the basin, the sill, and the water. */
function spillway(faces, parts, water, obstacles) {
  const { head, half, wall, outer, bays, bay, piers, basin, sill } = SPILLWAY;
  const levels = basinLevel();
  const middle = (o, lat = 0) => byLat(lat, o);
  // The headworks: a block of concrete out from the crest's edge, flat on top, the bays in its downstream face.
  const sillY = chuteY(head);
  const openTop = TOP - BAND - 0.15;
  {
    const from = dam.half;
    const p = middle((from + head) / 2);
    const bottom = Math.min(sillY - 1.4, lowest(p.x, p.z, (head - from) / 2, outer) - 0.3);
    parts.box(head - from, TOP - bottom, 2 * outer, CONCRETE[0], { x: p.x, y: (TOP + bottom) / 2, z: p.z });
    // Flush with the bays' face, so it is held up all along that edge.
    const cap = middle((from + head) / 2 - 0.025);
    parts.box(head - from + 0.03, BAND, 2 * outer + 0.1, COPING, { x: cap.x, y: TOP - BAND / 2 + 0.03, z: cap.z });
    for (const lat of bays) {
      // The dark of the opening, the gate raised in the top of it on its two arms, and the hoist house over it.
      const face = middle(head + 0.03, lat);
      parts.box(0.06, openTop - sillY, bay, DARK, { x: face.x, y: (openTop + sillY) / 2, z: face.z });
      // The gate spans the bay into the piers or walls either side of it.
      const gate = middle(head + 0.1, lat);
      const ry = Math.asin(lat / (dam.r - head));
      parts.box(0.22, 1.1, bay + 0.2, STEEL, { x: gate.x, y: openTop - 0.6, z: gate.z, ry });
      for (const end of [-1, 1]) {
        const across = lat + end * (bay / 2 - 0.05);
        const [a, b] = [middle(head + 0.2, across), middle(head + 1.5, across)];
        parts.beam({ x: a.x, y: openTop - 0.7, z: a.z }, { x: b.x, y: sillY + 0.9, z: b.z }, 0.14, STEEL, 0.2);
      }
      const hoist = middle((from + head) / 2 + 0.3, lat);
      parts.box(1.7, 1.6, 2.2, COPING, { x: hoist.x, y: TOP + 0.8, z: hoist.z });
      parts.box(0.06, 0.8, 0.9, GLASS, { x: hoist.x + 0.86, y: TOP + 0.95, z: hoist.z });
      // Its roof's eaves reach out 0.2 m past the walls, so they start that much lower than the walls' tops.
      parts.add(hipRoof(2.1, 2.6, TOP + 1.6 - 0.15, 0, 0.5, TOP + 2.25), TILE, { x: hoist.x, z: hoist.z });
    }
    // The piers between the bays, each with a rounded nose.
    for (const lat of piers) {
      const nose = head + 1.6;
      const p0 = middle((head - 0.2 + nose) / 2, lat);
      const low = Math.min(chuteY(nose) - 0.8, lowest(p0.x, p0.z, 1.2, 0.5) - 0.3);
      parts.box(nose - head + 0.2, TOP - 0.05 - low, 0.9, CONCRETE[2], { x: p0.x, y: (TOP - 0.05 + low) / 2, z: p0.z });
      const tip = middle(nose, lat);
      parts.add(new THREE.CylinderGeometry(0.45, 0.45, TOP - 0.05 - low, 8), CONCRETE[2], {
        x: tip.x,
        y: (TOP - 0.05 + low) / 2,
        z: tip.z,
      });
    }
  }

  // The chute's floor, from the sill of the bays down the face into the basin, solid down to the ground.
  const into = faceOut(levels.basin - 0.35);
  const chuteRows = [];
  for (let o = head; o < into; o += 1.6) chuteRows.push(o);
  chuteRows.push(into);
  prismAlong(
    faces,
    chuteRows.map(o => {
      const [a, b] = [byLat(-half, o), byLat(half, o)];
      const low = Math.min(ground(a), ground(b), ground(byLat(0, o)));
      return { a: [a.x, a.z], b: [b.x, b.z], top: chuteY(o), bottom: Math.min(chuteY(o) - 0.6, low - 0.3) };
    }),
  );

  // The walls either side, as tall as the headworks by the bays, then low down the chute and round the basin.
  const wallTop = o => {
    if (o <= head + 1.6) return TOP - 0.05;
    const low = Math.max(chuteY(o) + 1.2, levels.basin + 1);
    return o >= head + 4 ? low : TOP - 0.05 + ((low - TOP + 0.05) * (o - head - 1.6)) / 2.4;
  };
  const wallOuts = [head - 0.1, head + 1.6, head + 4];
  for (let o = head + 5.5; o < basin; o += 1.5) wallOuts.push(o);
  wallOuts.push(basin);
  for (const side of [-1, 1]) {
    const lat = side * (half + wall / 2);
    wallAlong(
      faces,
      wallOuts.map(o => {
        const p = byLat(lat, o);
        return { x: p.x, z: p.z, top: wallTop(o), bottom: Math.min(faceY(o) - 1.2, lowest(p.x, p.z, 0.8, 0.4) - 0.6) };
      }),
      wall,
    );
  }
  // The basin's end: a wall in from each side, and the low sill between them that the water spills over.
  const ends = [basin - wall, basin];
  for (const side of [-1, 1]) {
    const [a, b] = [byLat(side * sill, (ends[0] + ends[1]) / 2), byLat(side * half, (ends[0] + ends[1]) / 2)];
    const bottom = Math.min(ground(a), ground(b)) - 0.6;
    wallAlong(
      faces,
      [a, b].map(p => ({ x: p.x, z: p.z, top: levels.basin + 1, bottom })),
      wall,
    );
  }
  {
    const p = byLat(0, (ends[0] + ends[1]) / 2);
    const bottom = Math.min(levels.river, lowest(p.x, p.z, wall / 2, sill)) - 0.6;
    parts.box(wall, levels.basin - bottom, 2 * sill, CONCRETE[3], { x: p.x, y: (levels.basin + bottom) / 2, z: p.z });
  }
  // The spillway is solid from the crest's edge to the basin's end, walls and all.
  {
    const from = dam.half + 0.2;
    const p = byLat(0, (from + basin) / 2);
    obstacles.push({ x: p.x, z: p.z, halfX: (basin - from) / 2, halfZ: outer, rotation: 0, radius: 0 });
  }

  // The water: a sheet sliding from under the gates down the chute, streaked along its length,
  // levelling out in the basin and spilling over the sill into the river.
  const at = (lat, o, y) => {
    const p = byLat(lat, o);
    return [p.x, y, p.z];
  };
  const strips = 12;
  const flow = [];
  for (let o = head + 0.05; o < into; o += 1.6) flow.push({ o, y: chuteY(o) + 0.1 });
  flow.push({ o: into, y: levels.basin });
  flow.push({ o: ends[0], y: levels.basin });
  flow.push({ o: ends[1] + 0.05, y: levels.basin });
  flow.push({ o: ends[1] + 0.9, y: levels.river + 0.03 });
  for (let k = 0; k < flow.length - 1; k++) {
    const [a, b] = [flow[k], flow[k + 1]];
    // Past the sill only the middle spills, as wide as the gap in the basin's end.
    const width = a.o >= ends[1] ? sill - 0.1 : half;
    for (let j = 0; j < strips; j++) {
      const [l0, l1] = [-width + (2 * width * j) / strips, -width + (2 * width * (j + 1)) / strips];
      water.push({ corners: [at(l0, a.o, a.y), at(l1, a.o, a.y), at(l1, b.o, b.y), at(l0, b.o, b.y)], strip: j });
    }
  }
}

/** The power station at the dam's foot, its penstocks down the face into its back, and the obstacle for it. */
function powerStation(parts, obstacles) {
  const lat = (STATION.lat[0] + STATION.lat[1]) / 2;
  const out = (STATION.out[0] + STATION.out[1]) / 2;
  const turn = Math.asin(lat / (dam.r - out));
  const middle = dam.at(turn, out);
  const frame = localFrame(middle.x, middle.z, turn);
  const halfX = (STATION.out[1] - STATION.out[0]) / 2;
  const halfZ = (STATION.lat[1] - STATION.lat[0]) / 2;
  // Its floor level with the yard it opens onto, its roof clear of any ground behind it.
  const floor = station.height + 0.1;
  let [low, high] = [Infinity, -Infinity];
  for (let lx = -halfX; lx <= halfX + 0.01; lx += halfX / 3)
    for (let lz = -halfZ; lz <= halfZ + 0.01; lz += halfZ / 4) {
      const g = ground(frame(lx, lz));
      low = Math.min(low, g);
      high = Math.max(high, g);
    }
  const roof = Math.max(floor + 11.5, high + 1.2);
  const at = (lx, y, lz) => ({ ...frame(lx, lz), y, ry: turn });
  parts.box(2 * halfX, roof - floor, 2 * halfZ, RENDER, at(0, (roof + floor) / 2, 0));
  const foot = Math.min(low, floor) - 0.4;
  parts.box(2 * halfX + 0.3, floor + 1 - foot, 2 * halfZ + 0.3, PLINTH, at(0, (floor + 1 + foot) / 2, 0));
  // A flat roof inside a low parapet with a coping, and a cornice band under it.
  parts.box(2 * halfX + 0.2, 0.3, 2 * halfZ + 0.2, ROOF, at(0, roof + 0.05, 0));
  for (const side of [-1, 1]) {
    parts.box(0.3, 0.7, 2 * halfZ + 0.5, COPING, at(side * (halfX + 0.1), roof + 0.35, 0));
    parts.box(2 * halfX + 0.5, 0.7, 0.3, COPING, at(0, roof + 0.35, side * (halfZ + 0.1)));
  }
  parts.box(2 * halfX + 0.16, 0.5, 2 * halfZ + 0.16, COPING, at(0, roof - 0.6, 0));
  /**
   * A tall window `width` across from the height `from` to `to`: its surround on the wall at `wall`,
   * the glass and its bars just in front at `pane`, both turned by `ry` to lie across the wall.
   */
  const tallWindow = (wall, pane, ry, width, from, to) => {
    const [h, y] = [to - from, (from + to) / 2];
    parts.box(width + 0.3, h + 0.3, 0.08, FRAME, { x: wall.x, y, z: wall.z, ry });
    parts.box(width, h, 0.1, GLASS, { x: pane.x, y, z: pane.z, ry });
    parts.box(0.1, h, 0.14, FRAME, { x: pane.x, y, z: pane.z, ry });
    for (let bar = from + 1.6; bar < to - 0.4; bar += 1.6)
      parts.box(width, 0.08, 0.14, FRAME, { x: pane.x, y: bar, z: pane.z, ry });
    parts.box(width + 0.5, 0.14, 0.3, COPING, { x: wall.x, y: from - 0.18, z: wall.z, ry });
  };
  const sill = floor + 2.2;
  const head = roof - 1.7;
  // The front, towards the yard: three tall windows between pilasters, and the big door for the machines.
  for (const lz of [-4.7, -2.1, 0.5])
    tallWindow(frame(halfX + 0.03, lz), frame(halfX + 0.06, lz), turn + Math.PI / 2, 1.6, sill, head);
  for (const lz of [-3.4, -0.8, 1.8])
    parts.box(0.2, roof - floor - 1.2, 0.5, COPING, at(halfX + 0.08, floor + (roof - floor - 1.2) / 2, lz));
  parts.box(0.12, 4.6, 3.6, SHUTTER, at(halfX + 0.05, floor + 2.3, 3.95));
  for (let y = floor + 0.5; y < floor + 4.5; y += 0.5) parts.box(0.06, 0.05, 3.5, '#6a7175', at(halfX + 0.13, y, 3.95));
  parts.box(0.6, 0.18, 4.4, COPING, at(halfX + 0.3, floor + 4.9, 3.95));
  // The two ends: windows high up.
  for (const side of [-1, 1]) {
    const ry = turn + (side > 0 ? 0 : Math.PI);
    // Not where the hillside comes up the end wall.
    for (const lx of [-2, 2])
      if (ground(frame(lx, side * (halfZ + 0.5))) < roof - 7)
        tallWindow(frame(lx, side * (halfZ + 0.03)), frame(lx, side * (halfZ + 0.06)), ry, 1.4, roof - 6.5, head);
  }
  obstacles.push({ x: middle.x, z: middle.z, halfX, halfZ, rotation: turn, radius: 0 });

  // The penstocks: out of an anchor block on the face, down on saddles, into the back of the hall.
  const up = new THREE.Vector3(0, 1, 0);
  const reach = STATION.out[0] - STATION.intake;
  {
    const [south, north] = [Math.min(...STATION.penstocks) - 1.8, Math.max(...STATION.penstocks) + 4];
    const p = frame(-halfX - reach + 0.6, (south + north) / 2 - lat);
    const pipeY = faceY(dam.local(p.x, p.z).out) + 0.45;
    const bottom = Math.min(pipeY - 2.1, lowest(p.x, p.z, 1.5, (north - south) / 2, turn) - 0.3);
    parts.box(3, pipeY + 1.3 - bottom, north - south, CONCRETE[1], { ...p, y: (pipeY + 1.3 + bottom) / 2, ry: turn });
    obstacles.push({ x: p.x, z: p.z, halfX: 1.5, halfZ: (north - south) / 2, rotation: turn, radius: 0 });
  }
  for (const pipeLat of STATION.penstocks) {
    const lz = pipeLat - lat;
    const start = frame(-halfX - reach, lz);
    const end = frame(-halfX + 0.1, lz);
    const a = new THREE.Vector3(start.x, faceY(dam.local(start.x, start.z).out) + 0.45, start.z);
    const b = new THREE.Vector3(end.x, floor + 6.5, end.z);
    const direction = b.clone().sub(a);
    const rotation = new THREE.Quaternion().setFromUnitVectors(up, direction.clone().normalize());
    const pipe = (t, radius, length, color) =>
      parts.add(
        new THREE.CylinderGeometry(radius, radius, length, 12),
        color,
        new THREE.Matrix4().compose(a.clone().lerp(b, t), rotation, new THREE.Vector3(1, 1, 1)),
      );
    pipe(0.5, 1, direction.length(), PIPE);
    for (const t of [0.3, 0.62, 0.97]) pipe(t, 1.16, 0.3, PIPE_DARK);
    for (const t of [0.3, 0.62]) {
      const p = a.clone().lerp(b, t);
      const base = Math.min(faceY(dam.local(p.x, p.z).out) - 0.6, lowest(p.x, p.z, 0.3, 0.7, turn) - 0.3);
      parts.box(0.6, p.y - 0.4 - base, 1.4, CONCRETE[2], { x: p.x, y: (p.y - 0.4 + base) / 2, z: p.z, ry: turn });
    }
  }
}

/** The gatehouse at the north end of the crest, its front towards the road and its back against the bank. Returns its box. */
function gatehouseAt(parts, lamps, obstacles) {
  const frame = localFrame(gatehouse.x, gatehouse.z, gatehouse.rotation);
  const { rotation } = gatehouse;
  const [width, front, back] = [6.6, 2, -5.4];
  const depth = front - back;
  const mid = (front + back) / 2;
  const floor = ground(frame(0, front)) + 0.08;
  let low = Infinity;
  for (const lx of [-width / 2, 0, width / 2])
    for (const lz of [front, mid, back]) low = Math.min(low, ground(frame(lx, lz)));
  const eave = floor + 4.4;
  const at = (lx, y, lz) => ({ ...frame(lx, lz), y, ry: rotation });
  parts.box(width + 0.3, floor + 0.45 - low + 0.5, depth + 0.3, PLINTH, at(0, (floor + 0.45 + low - 0.5) / 2, mid));
  parts.box(width, eave - floor, depth, RENDER, at(0, (eave + floor) / 2, mid));
  parts.box(width + 0.12, 0.3, depth + 0.12, COPING, at(0, eave - 0.18, mid));
  // The hipped roof: its eaves reach out half a metre past the walls, so they start that much lower down the slope.
  const ridge = eave + 2.7;
  const rim = eave - (0.5 * (ridge - eave)) / (width / 2);
  parts.add(hipRoof(width + 1, depth + 1, rim, 0, depth - width, ridge), TILE, at(0, 0, mid));
  // The chimney through the roof, and the door with a little canopy and a lamp beside it.
  parts.box(0.6, 3.2, 0.6, PLINTH, at(-1.4, eave + 1.4, back + 1.6));
  parts.box(0.76, 0.14, 0.76, COPING, at(-1.4, eave + 3.07, back + 1.6));
  parts.box(1.1, 2.2, 0.1, DOOR, at(1.5, floor + 1.1, front + 0.04));
  parts.box(1.4, 0.14, 0.14, FRAME, at(1.5, floor + 2.3, front + 0.07));
  parts.box(1.6, 0.12, 0.9, TILE, at(1.5, floor + 2.75, front + 0.45));
  lamps.box(0.22, 0.3, 0.22, '#ffffff', at(0.6, floor + 2.1, front + 0.13));
  const pane = (lx, lz, ry) => {
    const p = frame(lx, lz);
    parts.box(1.1, 1.2, 0.08, FRAME, { x: p.x, y: floor + 2.2, z: p.z, ry });
    parts.box(0.9, 1.0, 0.1, GLASS, { x: p.x, y: floor + 2.2, z: p.z, ry });
    parts.box(0.06, 1.0, 0.12, FRAME, { x: p.x, y: floor + 2.2, z: p.z, ry });
    parts.box(1.3, 0.1, 0.24, COPING, { x: p.x, y: floor + 1.55, z: p.z, ry });
  };
  pane(-1.6, front + 0.04, rotation);
  for (const side of [-1, 1])
    for (const lz of [mid + 1.6, mid - 1.6]) pane(side * (width / 2 + 0.04), lz, rotation + Math.PI / 2);
  const box = { ...frame(0, mid), halfX: width / 2, halfZ: depth / 2, rotation, radius: 0 };
  obstacles.push(box);
  return box;
}

/** A line of buoys across the water before the dam, on a rope from one to the next. */
function buoys(parts) {
  const placed = [];
  for (let turn = -0.3; turn <= 0.3001; turn += 0.05) {
    const p = dam.at(turn, -24);
    if (terrainHeight(p.x, p.z) > level - 1.5 || Math.abs(waterLevel(p.x, p.z) - level) > 0.05) continue;
    placed.push(p);
  }
  placed.forEach((p, k) => {
    parts.add(new THREE.ConeGeometry(0.36, 0.8, 8), BUOYS[k % 2], { x: p.x, y: level + 0.2, z: p.z });
    const next = placed[k + 1];
    if (next && Math.hypot(next.x - p.x, next.z - p.z) < 10)
      parts.beam({ x: p.x, y: level + 0.02, z: p.z }, { x: next.x, y: level + 0.02, z: next.z }, 0.05, '#e3d9b8');
  });
}

export const buildGorgeDam = (group, obstacles) => runToEnd(gorgeDamSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* gorgeDamSlices(group, obstacles) {
  const faces = surface();
  const concreteFaces = surface();
  const kerbs = surface();
  const walls = surface();
  const copings = surface();
  const parts = new PartsBuilder();
  const build = new PartsBuilder({ bevel: 0.06 });
  const lamps = new PartsBuilder();
  const water = [];

  downstreamFace(faces);
  yield 'gorgedam';
  upstreamFace(faces);
  yield 'gorgedam';
  parts.add(faces.geometry(), faceColour);
  yield 'gorgedam';

  const house = gatehouseAt(build, lamps, obstacles);
  const downstreamFrom = downstreamStart(house);
  yield 'gorgedam';
  walkways(kerbs, downstreamFrom);
  yield 'gorgedam';
  parapets(walls, copings, build, lamps, obstacles, downstreamFrom);
  yield 'gorgedam';
  spillway(concreteFaces, build, water, obstacles);
  parts.add(concreteFaces.geometry(), CONCRETE[0]);
  parts.add(kerbs.geometry(), COPING);
  parts.add(walls.geometry(), CONCRETE[2]);
  parts.add(copings.geometry(), COPING);
  yield 'gorgedam';
  powerStation(build, obstacles);
  yield 'gorgedam';
  buoys(build);
  yield 'gorgedam';

  const body = parts.mesh();
  yield 'gorgedam';
  body.name = 'gorge-dam';
  group.add(body);
  const pieces = build.mesh();
  yield 'gorgedam';
  pieces.name = 'gorge-dam-buildings';
  group.add(pieces);
  // The lamps' heads are pale glass by day and glow warmly at night (see the update below).
  const lampMaterial = new THREE.MeshLambertMaterial({
    color: '#d9d6c8',
    emissive: '#ffd88e',
    emissiveIntensity: 0,
  });
  const heads = lamps.mesh({ material: lampMaterial, castShadow: false });
  heads.name = 'gorge-dam-lamps';
  group.add(heads);

  // The water, in one mesh of its own: streaks of a paler blue-green down the chute, plain in the basin.
  const sheet = surface();
  const shades = [];
  for (const { corners, strip } of water) {
    sheet.quad(...corners, [0, 1, 0]);
    shades.push(strip, strip);
  }
  const colours = ['#8fc4c3', '#a6d3d0', '#86bcbc', '#9ccbc8'];
  let k = 0;
  const flowing = new PartsBuilder().add(sheet.geometry(), () => colours[shades[k++] % 4]);
  const waterMaterial = new THREE.MeshLambertMaterial({
    color: '#ffffff',
    vertexColors: true,
    emissive: '#285f63',
    emissiveIntensity: 0.3,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
  });
  const spill = flowing.mesh({ material: waterMaterial, castShadow: false });
  spill.name = 'gorge-dam-spillway';
  group.add(spill);

  return {
    /** Lights the lamps as night falls, and lets the water darken with the sky. */
    update(dt, night = 0) {
      lampMaterial.emissiveIntensity = night * 1.4;
      waterMaterial.emissiveIntensity = 0.3 * (1 - night);
    },
  };
}
