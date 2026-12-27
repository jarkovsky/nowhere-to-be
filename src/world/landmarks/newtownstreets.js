// The new town's streets (see NEWTOWN in layout.js): its road in from the mouth of the neck, the
// roundabout with its island of grass and a young lime in the middle, and the streets round and
// across the blocks, the finished ones in asphalt with kerbs, paved pavements, street lamps and
// young trees on stakes, the newest still gravel between their new kerbs. The yards, forecourts
// and car parks off them are asphalt too, with their bays marked out in white.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRandom } from '../../core/math.js';
import { BEACH, NEWTOWN, ROAD_HALF_WIDTH } from '../layout.js';
import { lampHearths } from '../hearths.js';
import { youngCrownGeometry } from '../trees.js';
import { PartsBuilder } from '../build.js';
import { ASPHALT, NEWTOWN_ROAD_SPLIT, newtownRoadGeometry, ribbonGeometry, ribbonMesh, unverged } from '../scenery.js';
import { createGlowMaterial, glowParts } from './footkit.js';
import { KERB, LAWN, LEVEL, PAVING, WHOLE_PLOTS, boxSolid, roomy } from './newtownkit.js';

const GRAVEL = '#b3a68c';
const LINE = '#ecebe4';
const POLE = '#6c7176';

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

/** A street lamp: a slim grey pole with its flat head out over the street, which glows at night. */
function lamp(parts, glow, x, z, toward) {
  const y = LEVEL;
  const [dx, dz] = toward;
  parts.add(new THREE.CylinderGeometry(0.07, 0.11, 6.4, 6), POLE, { x, y: y + 3.2, z });
  parts.add(new THREE.CylinderGeometry(0.16, 0.18, 0.5, 6), POLE, { x, y: y + 0.25, z });
  const ry = Math.atan2(dx, dz);
  parts.box(0.12, 0.1, 1.3, POLE, { x: x + dx * 0.6, y: y + 6.35, z: z + dz * 0.6, ry });
  parts.box(0.34, 0.12, 0.8, POLE, { x: x + dx * 1.25, y: y + 6.3, z: z + dz * 1.25, ry });
  glow.box(0.26, 0.04, 0.64, '#ffffff', { x: x + dx * 1.25, y: y + 6.23, z: z + dz * 1.25, ry });
}

/** A young tree on stakes: a thin trunk tied to three stakes, and a small crown of leaves. */
function sapling(parts, x, z, random, leaves) {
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
  // The square of bark round its foot in the pavement.
  parts.box(1.1, 0.03, 1.1, '#6b5845', { x, y: y + 0.1, z });
}

/** Builds the streets all at once (see newtownStreetSlices). */
export const buildNewtownStreets = (group, obstacles) => runToEnd(newtownStreetSlices(group, obstacles));

/** Everything of the streets (see the top of this file), into `group`, with its solid parts added to `obstacles`. */
export function* newtownStreetSlices(group, obstacles) {
  const all = streets();
  const others = path => all.filter(other => other.path !== path).map(other => other.path);
  const { circus } = NEWTOWN;
  const nearCircus = (x, z, r) => Math.hypot(x - circus.x, z - circus.z) < r;
  const geometries = [newtownRoadGeometry(s => s < NEWTOWN_ROAD_SPLIT)];
  /** A strip along `path`, from `a` to `b` metres out to its right (negative to its left), but where `cut` its middle. */
  const strip = (path, a, b, color, lift, cut) => {
    const offset = (a + b) / 2;
    const skip = s => {
      const p = path.offset(s, offset);
      return cut(p.x, p.z);
    };
    return ribbonGeometry(path, Math.abs(b - a) / 2, color, { lift, offset, skip, across: 1 });
  };
  for (const { path, paved, meets, lift, ring, road } of all) {
    if (!road) {
      const across = ring ? 8 : 6;
      geometries.push(ribbonGeometry(path, ROAD_HALF_WIDTH, paved ? ASPHALT : GRAVEL, { lift, across, meets }));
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
      geometries.push(strip(path, side * 4.4, side * 4.62, KERB, lift + 0.022, kerbCut));
      if (!paved || (ring && side > 0)) continue;
      // The pavements, along the asphalt streets only, stopping at the streets they cross.
      const walkCut = (x, z) =>
        !inTown(x, z) ||
        crossing.some(other => other.isNear(x, z, ROAD_HALF_WIDTH + 0.3)) ||
        (!ring && nearCircus(x, z, circus.radius + ROAD_HALF_WIDTH + 0.4));
      geometries.push(strip(path, side * 4.62, side * NEWTOWN.PAVEMENT, PAVING, lift + 0.012 + side * 0.002, walkCut));
    }
    yield 'streets';
  }
  // The yards, the forecourt and the car parks, asphalt over their whole ground.
  NEWTOWN.yards.forEach((yard, k) => geometries.push(slab(yard, ASPHALT, 0.055 + k * 0.003)));
  // The roundabout's island, kept green.
  const island = new THREE.CircleGeometry(circus.radius - ROAD_HALF_WIDTH, 40).rotateX(-Math.PI / 2);
  island.translate(circus.x, LEVEL + 0.09, circus.z);
  island.deleteAttribute('uv');
  // As the ribbons it is merged with are (see ribbonGeometry), one that has given way to grass all over.
  const green = new THREE.Color(LAWN);
  const everywhere = numbers => Array(island.attributes.position.count).fill(numbers).flat();
  island.setAttribute('color', new THREE.Float32BufferAttribute(everywhere([green.r, green.g, green.b, 1]), 4));
  const verge = everywhere([green.r, green.g, green.b, 0].map(value => Math.round(value * 65535)));
  island.setAttribute('verge', new THREE.Uint16BufferAttribute(verge, 4, true));
  geometries.push(island);
  group.add(ribbonMesh(mergeGeometries(geometries)));
  yield 'yards';

  const parts = new PartsBuilder({ bevel: 0.03 });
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
  const stand = (x, z, radius) => {
    if (!roomy(x, z, radius, [...solids, ...placed])) return false;
    placed.push({ x, z, radius });
    return true;
  };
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
      if (tree) sapling(parts, p.x, p.z, random, random() < 0.5 ? '#7d9a45' : '#8ea24c');
      else
        lamp(
          parts,
          glow,
          p.x,
          p.z,
          [p.x - path.at(s).x, p.z - path.at(s).z].map(v => -v / 6),
        );
    }
  }
  // The young lime in the middle of the roundabout.
  sapling(parts, circus.x, circus.z, random, '#7d9a45');
  placed.push({ x: circus.x, z: circus.z, radius: 0.3 });
  // White lines round the bays in the car parks, the police yard's bay and the bay by the
  // emergency entrance.
  const line = (x0, z0, x1, z1) => {
    const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    parts.box(Math.max(0.12, Math.abs(x1 - x0)), 0.02, Math.max(0.12, Math.abs(z1 - z0)), LINE, {
      x: cx,
      y: LEVEL + 0.075,
      z: cz,
    });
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
  group.add(parts.mesh());
  const lamps = createGlowMaterial();
  group.add(lampHearths(glow.mesh({ material: lamps, castShadow: false })));
  for (const o of placed) obstacles.push(o);
  yield 'lamps';
  return {
    update(night) {
      lamps.emissiveIntensity = night * 1.5;
    },
  };
}
