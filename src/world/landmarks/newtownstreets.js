// The new town's streets (see NEWTOWN in layout.js): its road in from the mouth of the neck, the
// roundabout with its island of grass and a young lime in the middle, and the streets round and
// across the blocks, the finished ones in asphalt with kerbs, paved pavements, street lamps, benches,
// a bus stop on the avenue and young trees on stakes, the newest still gravel between their new kerbs. The yards, forecourts
// and car parks off them are asphalt too, with their bays marked out in white.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRandom } from '../../core/math.js';
import { BEACH, NEWTOWN, ROAD_HALF_WIDTH } from '../layout.js';
import { lampHearths } from '../hearths.js';
import { youngCrownGeometry } from '../trees.js';
import { PartsBuilder } from '../build.js';
import { ASPHALT, NEWTOWN_ROAD_SPLIT, newtownRoadSlices, ribbonMesh, ribbonSlices, unverged } from '../scenery.js';
import { createGlowMaterial, glowParts } from './footkit.js';
import { Faces, toned } from './house.js';
import { addSeat } from './newtownwalls.js';
import { KERB, LEVEL, PAVING, WHOLE_PLOTS, boxSolid, gapTo, roomy } from './newtownkit.js';

const GRAVEL = '#b3a68c';
const LINE = '#ecebe4';
const BARK = '#846c55';
const POLE = '#6c7176';
/** Where the bus stop is along the avenue, and how far its middle stands from the middle of the street. */
const BUS_STOP = { x: 1150, off: 5.75 };

/** The town's streets, each with how it meets the others at its ends, and whether it is paved. */
function streets() {
  const { ring, road, streets: s } = NEWTOWN;
  const half = ROAD_HALF_WIDTH;
  const meet = (path, end = false) => ({ road: path, half, end });
  return [
    { path: s.loop, paved: true, meets: [meet(ring)], lift: 0.07 },
    { path: s.avenue, paved: true, meets: [meet(ring), meet(s.loop, true)], lift: 0.064 },
    { path: s.laneNorth, paved: true, meets: [meet(s.loop), meet(s.avenue, true)], lift: 0.058 },
    { path: s.loopSouth, paved: false, meets: [meet(ring)], lift: 0.07 },
    { path: s.laneSouth, paved: false, meets: [meet(s.avenue), meet(s.loopSouth, true)], lift: 0.058 },
    { path: ring, paved: true, meets: [], lift: 0.076, ring: true },
    // The road in, inside the town: its asphalt is drawn with it (see newtownRoadGeometry).
    { path: road, paved: true, meets: [], lift: 0.07, road: true },
  ];
}

/** A flat quad of the ground's material over a box, `lift` over the town's level. */
function slab({ x0, x1, z0, z1 }, color, lift) {
  const geometry = new THREE.BufferGeometry();
  const y = LEVEL + lift;
  geometry.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([x0, y, z0, x1, y, z0, x0, y, z1, x1, y, z1]), 3),
  );
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
  // With a fourth number that is none, as the ribbons' colours it is merged with have (see ribbonGeometry).
  const c = new THREE.Color(color);
  geometry.setAttribute(
    'color',
    new THREE.BufferAttribute(new Float32Array(Array(4).fill([c.r, c.g, c.b, 0]).flat()), 4),
  );
  geometry.setAttribute('verge', unverged(4));
  geometry.setIndex([0, 2, 1, 1, 2, 3]);
  return geometry;
}

/** The joints across the pavements between their slabs, two metres apart, and here and there a slab laid later than the rest, as one geometry of the ground's material. */
function pavingJoints(walks) {
  const [positions, colors] = [[], []];
  const [dark, fresh] = [toned(PAVING, 0.72), toned(PAVING, 1.07)].map(color => new THREE.Color(color));
  const cross = (path, s, wide, from, to, y, tone) => {
    const [a, b] = [s - wide / 2, s + wide / 2];
    const corners = [path.offset(a, from), path.offset(b, from), path.offset(b, to), path.offset(a, to)];
    // Turned to face up on either side of the street.
    const order = to > from ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
    for (const k of order) {
      positions.push(corners[k].x, LEVEL + y, corners[k].z);
      colors.push(tone.r, tone.g, tone.b, 0);
    }
  };
  for (const { path, side, lift, cut } of walks) {
    const [from, to] = [side * 4.64, side * (NEWTOWN.PAVEMENT - 0.02)];
    for (let s = 1.2, k = 0; s < path.length - 1; s += 2, k++) {
      const [p, q] = [path.offset(s - 0.2, from), path.offset(s + 0.2, to)];
      if (cut(p.x, p.z) || cut(q.x, q.z)) continue;
      cross(path, s, 0.045, from, to, lift, dark);
      if ((k * 7 + (side > 0 ? 3 : 0)) % 23 === 0) cross(path, s + 1, 1.92, from, to, lift - 0.0025, fresh);
    }
  }
  const count = positions.length / 3;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(Array(count).fill([0, 1, 0]).flat(), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setAttribute('verge', unverged(count));
  geometry.setIndex(Array.from({ length: count }, (_, k) => k));
  return geometry;
}

/** A street lamp: a slim pole that narrows as it goes up, on a stouter foot with its door in it, and an arm that carries a flat head out over the street, which glows at night. */
function lamp(parts, fine, glow, x, z, toward) {
  const y = LEVEL;
  const [dx, dz] = toward;
  const ry = Math.atan2(dx, dz);
  /** `out` over the street from the pole, `up` from the ground. */
  const at = (out, up) => ({ x: x + dx * out, y: y + up, z: z + dz * out });
  parts.add(new THREE.CylinderGeometry(0.055, 0.085, 5.3, 6), POLE, at(0, 3.65));
  parts.add(new THREE.CylinderGeometry(0.115, 0.125, 1.12, 6), POLE, at(0, 0.5));
  fine.box(0.12, 0.34, 0.02, '#565b60', { ...at(-0.112, 0.62), ry });
  // The arm leaves the pole on a slant, and the head hangs level from the end of it.
  fine.beam(at(-0.02, 6.2), at(0.5, 6.5), 0.09, POLE);
  fine.beam(at(0.45, 6.48), at(0.95, 6.53), 0.08, POLE);
  fine.box(0.3, 0.09, 0.82, POLE, { ...at(1.25, 6.51), ry });
  fine.box(0.2, 0.05, 0.4, '#565b60', { ...at(1.1, 6.575), ry });
  glow.box(0.22, 0.03, 0.62, '#ffffff', { ...at(1.28, 6.455), ry });
}

const [BENCH, STEEL, GREEN] = ['#b98b5c', '#4a4f55', '#4f7d5a'];

/** A bin on a post for what people have in their hands, at (x, z) in the frame of `faces`: a drum of slats under a small roof. */
function litterBin(faces, x, z) {
  const ring = (r, y) =>
    Array.from({ length: 8 }, (_, k) => {
      const a = ((k + 0.5) / 8) * Math.PI * 2;
      return [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
    });
  /** What is between two rings, one over the other, closed above and below. */
  const drum = (low, high, color, other = color) => {
    low.forEach((p, k) => {
      const n = (k + 1) % 8;
      const out = [p[0] + low[n][0] - 2 * x, 0, p[2] + low[n][2] - 2 * z];
      faces.face([[...p, 0.8], [...low[n], 0.8], high[n], high[k]], out, k % 2 ? color : other);
    });
    faces.face(low, [0, -1, 0], color).face(high, [0, 1, 0], color);
  };
  drum(ring(0.19, 0.3), ring(0.21, 0.86), GREEN, toned(GREEN, 0.86));
  drum(ring(0.25, 1.02), ring(0.2, 1.08), STEEL);
  // The post behind it, which carries both.
  faces.box([x - 0.03, 0, z - 0.27], [x + 0.03, 1.04, z - 0.2], STEEL);
}

/** The bus stop: a shelter of glass in a dark frame, `wide` along the street, under a flat roof that reaches out over the kerb's side, a bench along its back; at its end the post with the sign, and a bin. */
function busStop(parts, glow, at) {
  const faces = new Faces();
  const [half, back, front] = [1.7, -0.62, 0.45];
  for (const x of [-half, 0, half]) faces.box([x - 0.04, 0, back - 0.04], [x + 0.04, 2.35, back + 0.04], STEEL);
  for (const x of [-half, half]) faces.box([x - 0.04, 0, front - 0.04], [x + 0.04, 2.35, front + 0.04], STEEL);
  // Its roof, a little deeper than its walls, pale below and edged in yellow towards the street.
  faces.box([-half - 0.15, 2.35, back - 0.12], [half + 0.15, 2.47, front + 0.35], STEEL);
  faces.box([-half - 0.16, 2.37, front + 0.33], [half + 0.16, 2.45, front + 0.37], '#e0b23c');
  // Panes of milky glass, three at the back and one at each end, set off the ground in rails.
  const pane = (from, to) => {
    const long = to[0] - from[0] > 0.1;
    const [px, pz] = long ? [0, 0.012] : [0.012, 0];
    faces.box([from[0] - px, 0.28, from[1] - pz], [to[0] + px, 2.2, to[1] + pz], '#a9c2c6', {
      shade: y => (y < 1 ? 0.86 : 1.06),
    });
    faces.box([from[0] - px * 2, 0.2, from[1] - pz * 2], [to[0] + px * 2, 0.28, to[1] + pz * 2], STEEL);
    faces.box([from[0] - px * 2, 2.2, from[1] - pz * 2], [to[0] + px * 2, 2.28, to[1] + pz * 2], STEEL);
  };
  pane([-half + 0.04, back], [-0.04, back]);
  pane([0.04, back], [half - 0.04, back]);
  for (const x of [-half, half]) pane([x, back + 0.04], [x, front - 0.04]);
  // The bench, on arms from the posts behind, and the timetable: a sheet with lines on it.
  for (const z of [-0.5, -0.34, -0.18]) faces.box([-half + 0.12, 0.44, z], [half - 0.9, 0.49, z + 0.13], BENCH);
  for (const x of [-1.2, 0.4]) faces.box([x - 0.03, 0, -0.42], [x + 0.03, 0.44, -0.12], STEEL);
  faces.box([half - 0.76, 1, back + 0.01], [half - 0.12, 1.9, back + 0.06], '#2f5f9e');
  faces.box([half - 0.7, 1.06, back + 0.03], [half - 0.18, 1.72, back + 0.075], '#f2efe6');
  // The post with the stop's round sign: a bus, drawn plainly, in white on blue.
  const post = half + 0.62;
  faces.box([post - 0.035, 0, 0.24], [post + 0.035, 2.75, 0.31], STEEL);
  faces.box([post - 0.3, 2.1, 0.255], [post + 0.3, 2.7, 0.295], '#2f5f9e');
  for (const side of [-1, 1]) {
    const z = 0.275 + side * 0.026;
    const sheet = (x0, y0, x1, y1, color, d = 0) =>
      faces.face(
        [
          [post + x0, y0, z + side * d],
          [post + x1, y0, z + side * d],
          [post + x1, y1, z + side * d],
          [post + x0, y1, z + side * d],
        ],
        [0, 0, side],
        color,
      );
    sheet(-0.21, 2.26, 0.21, 2.56, '#f2efe6');
    sheet(-0.17, 2.4, 0.17, 2.52, '#2f5f9e', 0.006);
    for (const x of [-0.11, 0.11]) sheet(x - 0.045, 2.2, x + 0.045, 2.27, '#f2efe6', 0.006);
  }
  litterBin(faces, -half - 0.55, -0.2);
  parts.add(faces.geometry(), null, at);
  // The strip of light under its roof.
  const over = new THREE.Vector3(0, 2.33, -0.1).applyAxisAngle(new THREE.Vector3(0, 1, 0), at.ry);
  glow.box(2.4, 0.03, 0.12, '#ffffff', { x: at.x + over.x, y: at.y + over.y, z: at.z + over.z, ry: at.ry });
}

/**
 * A young tree on stakes: a thin trunk tied to three stakes, and a small crown of leaves. The square of bark round
 * its foot goes to `flat`, with the pavement it lies in (see newtownStreetSlices).
 */
function sapling(parts, flat, x, z, random, leaves) {
  const y = LEVEL;
  const height = 3.6 + random() * 0.8;
  parts.add(new THREE.CylinderGeometry(0.06, 0.08, height - 1, 5), '#6e5642', { x, y: y + (height - 1) / 2, z });
  const size = 1.1 + random() * 0.3;
  parts.add(youngCrownGeometry(leaves), null, {
    x,
    y: y + height - 0.6,
    z,
    sx: size,
    sy: size * 1.1,
    sz: size,
    ry: random() * 3,
  });
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.4;
    parts.box(0.06, 1.8, 0.06, '#b8a17a', { x: x + Math.cos(a) * 0.35, y: y + 0.9, z: z + Math.sin(a) * 0.35 });
  }
  parts.box(0.72, 0.05, 0.05, '#b8a17a', { x, y: y + 1.6, z: z - 0.18 });
  flat.push(slab({ x0: x - 0.55, x1: x + 0.55, z0: z - 0.55, z1: z + 0.55 }, BARK, 0.106));
}

/** Builds the streets all at once (see newtownStreetSlices). */
export const buildNewtownStreets = (group, obstacles) => runToEnd(newtownStreetSlices(group, obstacles));

/** Everything of the streets (see the top of this file), into `group`, with its solid parts added to `obstacles`. */
export function* newtownStreetSlices(group, obstacles) {
  const all = streets();
  const others = path => all.filter(other => other.path !== path).map(other => other.path);
  const { circus } = NEWTOWN;
  const nearCircus = (x, z, r) => Math.hypot(x - circus.x, z - circus.z) < r;
  const geometries = [yield* newtownRoadSlices(s => s < NEWTOWN_ROAD_SPLIT)];
  const walks = [];
  /** A strip along `path`, from `a` to `b` metres out to its right (negative to its left), but where `cut` its middle. */
  const strip = function* (path, a, b, color, lift, cut) {
    const offset = (a + b) / 2;
    const skip = s => {
      const p = path.offset(s, offset);
      return cut(p.x, p.z);
    };
    return yield* ribbonSlices(path, Math.abs(b - a) / 2, color, { lift, offset, skip, across: 1 });
  };
  for (const { path, paved, meets, lift, ring, road } of all) {
    if (!road) {
      const across = ring ? 8 : 6;
      geometries.push(yield* ribbonSlices(path, ROAD_HALF_WIDTH, paved ? ASPHALT : GRAVEL, { lift, across, meets }));
    }
    const crossing = others(path);
    const inTown = (x, z) => NEWTOWN.outside(x, z) < -1;
    for (const side of [-1, 1]) {
      // The kerbs, stopping where another street crosses, and round the roundabout's island.
      // The ring's right side is its inner one, round the island.
      const kerbCut = (x, z) =>
        !inTown(x, z) ||
        // And where the road to the beach leaves the corner.
        BEACH.road.isNear(x, z, ROAD_HALF_WIDTH - 0.3) ||
        (!(ring && side > 0) && crossing.some(other => other.isNear(x, z, ROAD_HALF_WIDTH + 0.05))) ||
        (!ring && nearCircus(x, z, circus.radius + ROAD_HALF_WIDTH + 0.1));
      geometries.push(yield* strip(path, side * 4.4, side * 4.62, KERB, lift + 0.022, kerbCut));
      if (!paved || (ring && side > 0)) continue;
      // The pavements, along the asphalt streets only, stopping at the streets they cross.
      const walkCut = (x, z) =>
        !inTown(x, z) ||
        crossing.some(other => other.isNear(x, z, ROAD_HALF_WIDTH + 0.3)) ||
        (!ring && nearCircus(x, z, circus.radius + ROAD_HALF_WIDTH + 0.4));
      geometries.push(
        yield* strip(path, side * 4.62, side * NEWTOWN.PAVEMENT, PAVING, lift + 0.012 + side * 0.002, walkCut),
      );
      // The joints stop where the pavement of another street runs into this one, which lies a little higher or lower.
      const corner = (x, z) => walkCut(x, z) || crossing.some(other => other.isNear(x, z, NEWTOWN.PAVEMENT + 0.3));
      walks.push({ path, side, lift: lift + 0.0175 + side * 0.002, cut: corner });
    }
    yield 'streets';
  }
  // The yards, the forecourt and the car parks, asphalt over their whole ground.
  NEWTOWN.yards.forEach((yard, k) => geometries.push(slab(yard, ASPHALT, 0.055 + k * 0.003)));
  geometries.push(pavingJoints(walks));
  yield 'yards';

  const parts = new PartsBuilder({ bevel: 0.03 });
  const fine = new PartsBuilder();
  const glow = glowParts();
  const random = createRandom(4131);
  const solids = WHOLE_PLOTS.map(({ solid }) => solid);
  for (const box of [
    NEWTOWN.police.back,
    NEWTOWN.police.parked,
    NEWTOWN.hospital.building,
    NEWTOWN.hospital.visitors,
    NEWTOWN.hospital.parked,
    NEWTOWN.shop.building,
    NEWTOWN.shop.parked,
  ]) {
    solids.push(boxSolid(box));
  }
  solids.push(NEWTOWN.hospital.hedge);
  const placed = [];
  const restful = [];
  const stand = (x, z, radius) => {
    if (!roomy(x, z, radius, [...solids, ...placed])) return false;
    placed.push({ x, z, radius });
    return true;
  };
  // The bus stop, on the pavement of the avenue before the flats' car park, facing the street. It goes
  // first, for the lamps and the trees to find their places round it.
  const stop = { x: BUS_STOP.x, y: LEVEL + 0.075, z: NEWTOWN.circus.z - BUS_STOP.off };
  busStop(parts, glow, { ...stop, ry: 0 });
  placed.push({ ax: stop.x - 2.1, az: stop.z - 0.1, bx: stop.x + 2.2, bz: stop.z - 0.1, radius: 0.55 });
  // Lamps along the asphalt streets and the road in, every 26 m or so, on either side in turn, at
  // the back of the pavement; young lime trees between them along the avenue and the road in.
  const keepOff = (x, z, path) =>
    NEWTOWN.outside(x, z) > -3 ||
    others(path).some(other => other.isNear(x, z, ROAD_HALF_WIDTH + 3)) ||
    nearCircus(x, z, circus.radius + ROAD_HALF_WIDTH + 3);
  for (const { path, paved, ring, road } of all) {
    if (!paved || ring) continue;
    const from = road ? NEWTOWN.pass.s + 6 : 6;
    const leafy = road || path === NEWTOWN.streets.avenue;
    let k = 0;
    for (let s = from; s < path.length - 6; s += 13, k++) {
      const side = k % 4 < 2 ? 1 : -1;
      const tree = k % 2 === 1;
      if (tree && !leafy) continue;
      const p = path.offset(s, side * 6);
      if (keepOff(p.x, p.z, path)) continue;
      if (!stand(p.x, p.z, tree ? 0.3 : 0.2)) continue;
      yield 'yards';
      const way = [p.x - path.at(s).x, p.z - path.at(s).z].map(v => -v / 6);
      if (!tree && !road && k % 4 === 2) restful.push({ path, x: p.x, z: p.z, dx: way[0], dz: way[1] });
      if (tree) sapling(parts, geometries, p.x, p.z, random, random() < 0.5 ? '#7d9a45' : '#8ea24c');
      else lamp(parts, fine, glow, p.x, p.z, way);
    }
  }
  // Benches with a bin beside them at the back of the pavement, by some of the town's
  // lamps. They stand against the lamp's foot, so that nothing can get in between.
  for (const { path, x, z, dx, dz } of restful) {
    const faces = new Faces();
    addSeat(faces, 0, 0, 0, 1);
    litterBin(faces, 1.35, 0);
    const at = { x: x + dz * 1.25, z: z - dx * 1.25, ry: Math.atan2(dx, dz) };
    // Along the bench: the way of its own X in the world.
    const [ax, az] = [Math.cos(at.ry), -Math.sin(at.ry)];
    const solid = { ax: at.x - ax * 0.7, az: at.z - az * 0.7, bx: at.x + ax * 1.3, bz: at.z + az * 1.3, radius: 0.32 };
    // It has room as a whole: what counts is how near its nearest part is to each thing round it.
    const row = [-0.7, -0.2, 0.3, 0.8, 1.3].map(d => [at.x + ax * d, at.z + az * d]);
    const gaps = [...solids, ...placed].map(o => Math.min(...row.map(([rx, rz]) => gapTo(o, rx, rz))) - 0.32);
    yield 'yards';
    if (gaps.some(gap => gap >= 1 && gap <= 5.6) || row.some(([rx, rz]) => keepOff(rx, rz, path))) continue;
    parts.add(faces.geometry(), null, { ...at, y: LEVEL + 0.075 });
    placed.push(solid);
  }
  // The young lime in the middle of the roundabout.
  sapling(parts, geometries, circus.x, circus.z, random, '#7d9a45');
  placed.push({ x: circus.x, z: circus.z, radius: 0.3 });
  // White lines round the bays in the car parks, the police yard's bay and the bay by the
  // emergency entrance.
  const line = (x0, z0, x1, z1) => {
    const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const [hx, hz] = [Math.max(0.12, Math.abs(x1 - x0)) / 2, Math.max(0.12, Math.abs(z1 - z0)) / 2];
    geometries.push(slab({ x0: cx - hx, x1: cx + hx, z0: cz - hz, z1: cz + hz }, LINE, 0.085));
  };
  const bayOutline = ({ x, z, heading }, length, width) => {
    const alongX = Math.abs(Math.sin(heading)) > 0.5;
    const [hx, hz] = alongX ? [length / 2, width / 2] : [width / 2, length / 2];
    line(x - hx, z - hz, x + hx, z - hz);
    line(x - hx, z + hz, x + hx, z + hz);
    line(x - hx, z - hz, x - hx, z + hz);
    line(x + hx, z - hz, x + hx, z + hz);
  };
  bayOutline(NEWTOWN.policeBay, 10, 4);
  yield 'yards';
  bayOutline(NEWTOWN.ambulanceBay, 10, 4);
  const { shop, carpark, police, hospital } = NEWTOWN;
  for (let z = shop.parked.z0; z <= shop.parked.z1 + 0.01; z += 2.6)
    line(shop.parked.x1 - 5.2, z, shop.parked.x1 + 0.3, z);
  for (let x = carpark.box.x0 + 7; x <= carpark.box.x0 + 7 + 24 * 2.6 + 0.01; x += 2.6)
    line(x, carpark.box.z0, x, carpark.box.z0 + 5.4);
  for (let x = police.parked.x0; x <= police.parked.x1 + 0.01; x += 2.5)
    line(x, police.parked.z0, x, police.parked.z1 + 0.4);
  for (let z = hospital.parked.z0; z <= hospital.parked.z1 + 0.01; z += 3.2)
    line(hospital.parked.x0, z, hospital.parked.x1 + 0.6, z);
  for (let x = hospital.visitors.x0; x <= hospital.visitors.x1 + 0.01; x += 2.6)
    line(x, hospital.visitors.z0 - 0.4, x, hospital.visitors.z1);
  yield 'yards';
  // All that lies flat is one mesh, the lines and the squares of bark with the asphalt and the pavement under them:
  // that is drawn a little nearer than it is (see RIBBON in scenery.js), and would hide them if they were not.
  group.add(ribbonMesh(mergeGeometries(geometries)));
  yield 'yards';
  parts.parts.push(...fine.parts);
  group.add(parts.mesh());
  const lamps = createGlowMaterial();
  yield 'yards';
  group.add(lampHearths(glow.mesh({ material: lamps, castShadow: false })));
  for (const o of placed) obstacles.push(o);
  yield 'lamps';
  return {
    update(night) {
      lamps.emissiveIntensity = night * 1.5;
    },
  };
}
