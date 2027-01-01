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
import { youngCrownGeometry } from '../trees.js';
import { PartsBuilder } from '../build.js';
import { glassMaterial } from '../../vehicles/modelled.js';
import { ASPHALT, NEWTOWN_ROAD_SPLIT, newtownRoadSlices, ribbonMesh, ribbonSlices, unverged } from '../scenery.js';
import { copiesOf, rowOf } from './copies.js';
import { building } from './homes.js';
import { toned } from './house.js';
import { KERB, LEVEL, PAVING, WHOLE_PLOTS, boxSolid, gapTo, roomy } from './newtownkit.js';

const GRAVEL = '#b3a68c';
const LINE = '#ecebe4';
const BARK = '#846c55';
/** Where the bus stop is along the avenue, and how far its middle stands from the middle of the street. */
const BUS_STOP = { x: 1150, off: 5.75 };
/** From further off than this, in metres, the panes of its shelter are not made out. */
const GLASS_SEEN = 110;
/** What a young tree's leaves are in autumn and in summer, and how high the paving is that all this stands on. */
const LEAVES = ['#7d9a45', '#8ea24c'];
const PAVED = LEVEL + 0.1;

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

/** How high the middle of a young tree's crown is over the ground. The trunk in its guard ends at 2.9 m (see models/streetgear.py). */
const CROWN = 3.1;

/** The bus stop's shelter at `at`: all but its panes goes to `parts`, and those, which are seen through, are a mesh that is there while they are near. */
function busStop(parts, at) {
  const model = building('busshelter');
  const panes = new PartsBuilder();
  model.add(parts, at, ['shelter']);
  model.add(panes, at, ['glass']);
  const glass = panes.mesh({ material: glassMaterial, castShadow: false });
  const { center } = glass.geometry.boundingSphere;
  glass.position.copy(center).negate();
  const near = new THREE.LOD().addLevel(glass, 0).addLevel(new THREE.Object3D(), GLASS_SEEN);
  near.position.copy(center);
  // Nobody is near it at the start.
  glass.visible = false;
  near.updateMatrixWorld(true);
  return near;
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

  /** Where each of the things that stand in numbers stands (see copies.js). */
  const [lamps, benches, bins, trees] = [[], [], [], []];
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
  const parts = new PartsBuilder();
  group.add(busStop(parts, stop));
  bins.push({ x: stop.x - 2.25, y: stop.y, z: stop.z - 0.2 });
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
      const at = { x: p.x, z: p.z, ry: Math.atan2(way[0], way[1]) };
      if (!tree) {
        lamps.push({ ...at, y: LEVEL });
        continue;
      }
      trees.push(at);
      // The square of bark round its foot, in the pavement and of its mesh.
      geometries.push(slab({ x0: p.x - 0.58, x1: p.x + 0.58, z0: p.z - 0.58, z1: p.z + 0.58 }, BARK, 0.106));
    }
  }
  // Benches with a bin beside them at the back of the pavement, by some of the town's
  // lamps. They stand against the lamp's foot, so that nothing can get in between.
  for (const { path, x, z, dx, dz } of restful) {
    const at = { x: x + dz * 1.25, z: z - dx * 1.25, ry: Math.atan2(dx, dz) };
    // Along the bench: the way of its own X in the world.
    const [ax, az] = [Math.cos(at.ry), -Math.sin(at.ry)];
    const solid = { ax: at.x - ax * 0.7, az: at.z - az * 0.7, bx: at.x + ax * 1.3, bz: at.z + az * 1.3, radius: 0.32 };
    // It has room as a whole: what counts is how near its nearest part is to each thing round it.
    const row = [-0.7, -0.2, 0.3, 0.8, 1.3].map(d => [at.x + ax * d, at.z + az * d]);
    const gaps = [...solids, ...placed].map(o => Math.min(...row.map(([rx, rz]) => gapTo(o, rx, rz))) - 0.32);
    yield 'yards';
    if (gaps.some(gap => gap >= 1 && gap <= 5.6) || row.some(([rx, rz]) => keepOff(rx, rz, path))) continue;
    benches.push({ ...at, y: LEVEL + 0.075 });
    bins.push({ x: at.x + ax * 1.35, y: LEVEL + 0.075, z: at.z + az * 1.35, ry: at.ry });
    placed.push(solid);
  }
  // The young lime in the middle of the roundabout.
  trees.push({ x: circus.x, z: circus.z, ry: 0, y: LEVEL + 0.04 });
  // It stands in the grass, with bark round its foot over the grate that the others have in the paving.
  const [west, north] = [circus.x - 0.62, circus.z - 0.62];
  geometries.push(slab({ x0: west, x1: west + 1.24, z0: north, z1: north + 1.24 }, BARK, 0.106));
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
  // All that lies flat is one mesh, the lines with the asphalt and the pavement under them:
  // that is drawn a little nearer than it is (see RIBBON in scenery.js), and would hide them if they were not.
  group.add(ribbonMesh(mergeGeometries(geometries)));
  yield 'yards';
  group.add(copiesOf('streetgear', 'lamp', lamps));
  yield 'yards';
  for (const [piece, spots] of Object.entries({ bench: benches, bin: bins })) {
    group.add(rowOf('streetgear', piece, spots));
    yield 'yards';
  }
  group.add(
    copiesOf(
      'streetgear',
      'guard',
      trees.map(at => ({ y: PAVED, ...at })),
    ),
  );
  yield 'yards';
  for (const { x, z } of trees) {
    const size = 1.1 + random() * 0.3;
    parts.add(youngCrownGeometry(LEAVES[Number(random() < 0.5)]), null, {
      x,
      y: LEVEL + CROWN + size * 0.3,
      z,
      sx: size,
      sy: size * 1.1,
      sz: size,
      ry: random() * 3,
    });
  }
  group.add(yield* parts.meshSlices());
  for (const o of placed) obstacles.push(o);
  yield 'lamps';
}
