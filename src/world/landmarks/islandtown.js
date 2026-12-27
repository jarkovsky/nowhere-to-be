// The island's harbour town (see ISLAND in layout.js): eleven houses of corrugated iron in bright
// colours on their plots along the street and the road, a white church with a red roof at the top
// of the street, a fish factory on the quay at the head of the inlet with its crates and racks of
// fish drying beside it, fishing boats tied up along both sides of the inlet clear of the ferry's
// way in, a few people about, and lamps along the street and the quay that light up at night. The
// buildings are one mesh, their windows and the lamps another, which glows at night.
import * as THREE from 'three';
import { createRandom, smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { ISLAND, SEA } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder } from '../build.js';
import { fishingBoat } from '../ships.js';
import { framer } from './frame.js';
import { createGlowMaterial, window } from './footkit.js';
import { person, place } from './footfolk.js';

const { houses, church } = ISLAND.town;
/**
 * The fish factory, on the quay round the head of the inlet: set back towards the slope behind it
 * from the site the land left for it, so the way off the ferry's ramp runs clear past its end.
 */
export const FACTORY = { ...ISLAND.town.factory, z: 376, halfX: 13, halfZ: 8 };

/** A triangular prism a metre wide, high and long, its ridge along Z and its base at y = 0: a roof. */
const PRISM = new THREE.CylinderGeometry(1, 1, 1, 3)
  .rotateX(-Math.PI / 2)
  .translate(0, 0.5, 0)
  .scale(1 / Math.sqrt(3), 1 / 1.5, 1);

const WALLS = ['#c2412f', '#e3b53c', '#efeadf', '#5d8c5a', '#4f7a98', '#efeadf', '#c2412f', '#e3b53c'];
const ROOFS = ['#3d3f40', '#c2412f', '#5d8c5a', '#c2412f', '#efeadf', '#c2412f', '#3d3f40', '#5d8c5a'];
const PLINTH = '#8d8a82';

/** A darker shade of a colour, for the ribs of corrugated iron. */
const shade = (color, k = 0.84) => `#${new THREE.Color(color).multiplyScalar(k).getHexString()}`;

/**
 * A house of corrugated iron on its plot `site`, its front to the road: a plinth, walls with
 * upright ribs, a steep roof, white windows and a door, and a chimney.
 */
function house(parts, ribs, glow, obstacles, site, k) {
  const [w, d, h] = [k % 3 === 1 ? 6.4 : 7.2, 5.4, 3 + (k % 2) * 0.8];
  const y0 = terrainHeight(site.x, site.z);
  const { at, local } = framer(site, y0);
  const wall = WALLS[k % WALLS.length];
  const roof = ROOFS[(k * 3 + 1) % ROOFS.length];
  parts.box(w + 0.3, 1.4, d + 0.3, PLINTH, at(0, -0.4, 0));
  parts.box(w, h, d, wall, at(0, 0.3 + h / 2, 0));
  const rib = shade(wall);
  for (let x = -w / 2 + 0.25; x < w / 2; x += 0.45) {
    for (const side of [-1, 1]) ribs.box(0.06, h - 0.1, 0.05, rib, at(x, 0.3 + h / 2, side * (d / 2 + 0.02)));
  }
  for (let z = -d / 2 + 0.25; z < d / 2; z += 0.45) {
    for (const side of [-1, 1]) ribs.box(0.05, h - 0.1, 0.06, rib, at(side * (w / 2 + 0.02), 0.3 + h / 2, z));
  }
  // The roof, its ridge along the front, with a cap along the ridge.
  const top = 0.3 + h;
  parts.add(PRISM, roof, at(0, top - 0.05, 0, { ry: site.rotation + Math.PI / 2, sx: d + 0.7, sy: 2.4, sz: w + 0.5 }));
  parts.box(w + 0.6, 0.12, 0.2, shade(roof, 0.75), at(0, top + 2.33, 0));
  parts.box(0.6, 1.6, 0.6, '#efeadf', at(w / 2 - 1.4, top + 1.6, -0.6));
  // Windows and a door on the front, a window in each gable and on the back.
  const face = (lx, ly, lz, ry) => ({ ...local(lx, lz), y: y0 + ly, ry });
  for (const x of [-w / 2 + 1.2, w / 2 - 1.2])
    window(parts, glow, face(x, 1.9, d / 2 + 0.03, site.rotation), site.rotation);
  for (const x of [-1.3, 1.3])
    window(parts, glow, face(x, 1.9, -d / 2 - 0.03, site.rotation + Math.PI), site.rotation + Math.PI);
  for (const side of [-1, 1]) {
    const ry = site.rotation + (side * Math.PI) / 2;
    window(parts, glow, face(side * (w / 2 + 0.03), top + 0.8, 0, ry), ry, { width: 0.7, height: 0.8 });
  }
  parts.box(0.95, 2, 0.08, shade(wall, 0.6), at(0.2, 1.3, d / 2 + 0.05));
  parts.box(1.5, 0.3, 0.9, PLINTH, at(0.2, 0.15, d / 2 + 0.55));
  obstacles.push({
    x: site.x,
    z: site.z,
    halfX: w / 2 + 0.2,
    halfZ: d / 2 + 0.2,
    rotation: site.rotation,
    radius: 0.1,
    tall: top + 2.4,
  });
}

/** The white church at the top of the street: a nave with a red roof and a tower at its front with a red spire. */
function buildChurch(parts, glow, obstacles) {
  const y0 = terrainHeight(church.x, church.z);
  const { at, local } = framer(church, y0);
  const [w, d, h] = [6, 10, 4.2];
  const white = '#f3f0e8';
  const red = '#b8352a';
  parts.box(w + 0.4, 1.4, d + 0.4, PLINTH, at(0, -0.4, -1));
  parts.box(w, h, d, white, at(0, 0.3 + h / 2, -1));
  parts.add(PRISM, red, at(0, 0.3 + h - 0.05, -1, { sx: w + 0.8, sy: 3.2, sz: d + 0.4 }));
  // The tower at the front, to the street, and its spire.
  parts.box(3, h + 3.4, 3, white, at(0, 0.3 + (h + 3.4) / 2, d / 2 + 0.5));
  parts.add(
    new THREE.ConeGeometry(2.2, 4.6, 4),
    red,
    at(0, 0.3 + h + 3.4 + 2.3, d / 2 + 0.5, { ry: church.rotation + Math.PI / 4 }),
  );
  parts.box(0.08, 1.2, 0.08, '#d9c27a', at(0, 0.3 + h + 3.4 + 4.6 + 0.5, d / 2 + 0.5));
  parts.box(0.6, 0.08, 0.08, '#d9c27a', at(0, 0.3 + h + 3.4 + 4.6 + 0.7, d / 2 + 0.5));
  parts.box(1.2, 2.2, 0.08, '#6b4a30', at(0, 1.4, d / 2 + 2.03));
  const face = (lx, ly, lz, ry) => ({ ...local(lx, lz), y: y0 + ly, ry });
  for (const side of [-1, 1]) {
    const ry = church.rotation + (side * Math.PI) / 2;
    for (const z of [-4, -1, 2])
      window(parts, glow, face(side * (w / 2 + 0.03), 2.4, z - 1, ry), ry, { width: 0.8, height: 1.6 });
  }
  window(parts, glow, face(0, 5.6, d / 2 + 2.03, church.rotation), church.rotation, { width: 0.7, height: 0.9 });
  obstacles.push({
    ...local(0, -1),
    halfX: w / 2 + 0.3,
    halfZ: d / 2 + 0.3,
    rotation: church.rotation,
    radius: 0.1,
    tall: h + 3.5,
  });
  obstacles.push({
    ...local(0, d / 2 + 0.6),
    halfX: 1.7,
    halfZ: 1.6,
    rotation: church.rotation,
    radius: 0.1,
    tall: h + 8,
  });
}

/**
 * The fish factory: a long shed of pale corrugated iron with a low red roof, a loading door to the
 * quay, a chimney, stacks of blue fish crates and a row of drying racks hung with fish along its end.
 */
function buildFactory(parts, ribs, glow, obstacles) {
  const site = { x: FACTORY.x, z: FACTORY.z, rotation: 0 };
  const y0 = SEA.quay;
  const { at } = framer(site, y0);
  const [w, d, h] = [2 * FACTORY.halfX, 2 * FACTORY.halfZ, 6];
  const wall = '#c9d0cc';
  parts.box(w, h, d, wall, at(0, h / 2, 0));
  for (let x = -w / 2 + 0.3; x < w / 2; x += 0.6)
    ribs.box(0.07, h - 0.2, 0.05, shade(wall), at(x, h / 2, d / 2 + 0.02));
  parts.add(PRISM, '#a63a2c', at(0, h - 0.05, 0, { ry: Math.PI / 2, sx: d + 0.8, sy: 1.6, sz: w + 0.6 }));
  parts.box(5, 4.2, 0.1, '#5b6a70', at(-4, 2.1, d / 2 + 0.05));
  parts.box(1, 2.1, 0.1, '#5b6a70', at(5, 1.05, d / 2 + 0.05));
  for (const x of [-9, 2, 8]) glow.box(1.6, 0.8, 0.05, '#ffffff', at(x, 4.4, d / 2 + 0.06));
  parts.box(1, 4, 1, '#8a8f8c', at(w / 2 - 3, h + 2, -3));
  // Crates stacked by the door.
  const random = createRandom(7801);
  for (let k = 0; k < 9; k++) {
    const level = k % 3;
    parts.box(
      1.1,
      0.5,
      0.7,
      ['#2f6fa0', '#3a7fb0', '#e07a3a'][Math.floor(random() * 3)],
      at(3.8 + Math.floor(k / 3) * 1.2, 0.25 + level * 0.52, d / 2 + 1.1),
    );
  }
  obstacles.push({
    x: site.x,
    z: site.z,
    halfX: w / 2 + 0.2,
    halfZ: d / 2 + 0.2,
    rotation: 0,
    radius: 0.1,
    tall: h + 1.6,
  });
  obstacles.push({ ...at(5, 0, d / 2 + 1.1), halfX: 1.9, halfZ: 0.5, rotation: 0, radius: 0.1 });
}

/** A rack of fish drying: two A-frames with poles along their tops, hung with rows of fish, at (x, z) turned by `rotation`. */
function rack(parts, obstacles, { x, z, rotation }, length = 6) {
  const y0 = terrainHeight(x, z);
  const { at } = framer({ x, z, rotation }, y0);
  const wood = '#7a5a3e';
  for (const lx of [-length / 2, length / 2]) {
    for (const lean of [-1, 1]) parts.box(0.12, 2.6, 0.12, wood, at(lx, 1.2, lean * 0.5, { rx: lean * 0.38 }));
  }
  for (const lz of [-0.18, 0.18]) parts.box(length + 0.4, 0.1, 0.1, wood, at(0, 2.35, lz));
  for (let lx = -length / 2 + 0.3; lx < length / 2; lx += 0.32) {
    for (const lz of [-0.22, 0.22]) parts.box(0.12, 0.7, 0.05, '#8c8270', at(lx, 1.95, lz));
  }
  obstacles.push({ x, z, halfX: length / 2 + 0.3, halfZ: 1, rotation, radius: 0.1 });
}

/** A small fishing boat tied up, its bow to -Z of its frame; if its model could not be had, a hull, wheelhouse and mast of boxes. */
function boat(parts, { x, z, rotation, roof }, hull) {
  if (fishingBoat(parts, { x, y: SEA.level, z, ry: rotation }, { hull, roof })) return;
  const { at } = framer({ x, z, rotation }, SEA.level);
  parts.box(3, 1.3, 9, hull, at(0, 0.2, 0));
  parts.box(2.1, 1.3, 2.1, hull, at(0, 0.2, -4.5, { ry: rotation + Math.PI / 4 }));
  parts.box(3.04, 0.2, 9.04, '#f1ede2', at(0, 0.8, 0));
  parts.box(2, 1.7, 2.4, '#f1ede2', at(0, 1.75, 1.4));
  parts.box(2.04, 0.5, 2.44, '#3d5459', at(0, 2.1, 1.4));
  parts.box(2.3, 0.12, 2.7, hull, at(0, 2.66, 1.4));
  parts.box(0.12, 4, 0.12, '#e8e4da', at(0, 2.8, -1.6));
  parts.box(0.1, 0.1, 2.6, '#e8e4da', at(0, 3.6, -0.4, { rx: -0.6 }));
  parts.box(1, 0.5, 0.9, '#e07a3a', at(0.6, 1.15, 3.6));
}

/** A lamp on a post, its lantern glowing at night. */
function lamp(parts, glow, obstacles, x, z) {
  const y = terrainHeight(x, z);
  parts.box(0.14, 3.6, 0.14, '#2f3331', { x, y: y + 1.8, z });
  parts.box(0.34, 0.1, 0.34, '#2f3331', { x, y: y + 3.6, z });
  parts.box(0.34, 0.08, 0.34, '#2f3331', { x, y: y + 4.04, z });
  glow.box(0.26, 0.34, 0.26, '#ffffff', { x, y: y + 3.82, z });
  obstacles.push({ x, z, radius: 0.25 });
}

/** The lamps: along the town street and the road up from the quay, beside the road, and along the quay. */
export const LAMPS = (() => {
  const list = [];
  const { townStreet, quayRoad, inlet } = ISLAND;
  for (let s = 10; s < townStreet.length; s += 22) {
    const p = townStreet.offset(s, s % 44 < 22 ? 5.6 : -5.6);
    list.push([p.x, p.z]);
  }
  const q = quayRoad.offset(quayRoad.length * 0.6, 5.6);
  list.push([q.x, q.z]);
  for (const x of [1572, 1592]) list.push([x, inlet.z + inlet.half + 0.7]);
  list.push([1612, inlet.z - inlet.half - 10]);
  return list;
})();

/** The racks of fish drying: on the quay beside the factory and on the slope below the church. */
export const RACKS = [
  { x: FACTORY.x - FACTORY.halfX - 1.6, z: FACTORY.z - 2, rotation: Math.PI / 2 },
  { x: 1652, z: 427, rotation: 0 },
];

/** The boats tied up along the inlet's sides, out of the ferry's way. */
export const BOATS = (() => {
  const { inlet } = ISLAND;
  return [
    { x: 1572, z: inlet.z + inlet.half - 3.4, rotation: Math.PI / 2, hull: '#2f5f86' },
    { x: 1588, z: inlet.z + inlet.half - 3.4, rotation: Math.PI / 2, hull: '#c79a5a', roof: '#c2412f' },
    { x: 1580, z: inlet.z - inlet.half + 3.4, rotation: -Math.PI / 2, hull: '#3f6b4a' },
  ];
})();

export const buildIslandTown = (group, obstacles) => runToEnd(islandTownSlices(group, obstacles));

/** Builds the island's town as buildIslandTown does, yielding between its parts so it can be built a slice at a time (see core/slices.js). */
export function* islandTownSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.04 });
  const ribs = new PartsBuilder();
  const glow = new PartsBuilder();
  // The plot at the top of the street on the church's side is the churchyard's: the church fills it.
  for (const [k, site] of houses.entries()) {
    if (k === 2) continue;
    house(parts, ribs, glow, obstacles, site, k);
    if (k % 2 === 1) yield 'houses';
  }
  yield 'houses';
  buildChurch(parts, glow, obstacles);
  yield 'church';
  buildFactory(parts, ribs, glow, obstacles);
  yield 'factory';
  for (const spot of RACKS) rack(parts, obstacles, spot);
  for (const spot of BOATS) boat(parts, spot, spot.hull);
  for (const [x, z] of LAMPS) lamp(parts, glow, obstacles, x, z);
  // A few people: by the factory's door, and on the quay looking at the boats.
  const folk = [
    { at: { x: FACTORY.x - 8, z: FACTORY.z + FACTORY.halfZ + 0.9 }, ry: 0.4, jacket: '#e0a030' },
    { at: { x: 1580, z: ISLAND.inlet.z + ISLAND.inlet.half + 0.8 }, ry: Math.PI, jacket: '#c2412f' },
    { at: { x: 1582, z: ISLAND.inlet.z + ISLAND.inlet.half + 0.8 }, ry: Math.PI - 0.5, jacket: '#2f5f86' },
  ];
  for (const { at, ry, jacket } of folk) {
    place(parts, person({ jacket, hat: '#3a3f3a' }).geometry(), { ...at, y: terrainHeight(at.x, at.z), ry });
    obstacles.push({ ...at, radius: 0.5 });
  }
  yield 'folk';
  group.add(parts.mesh());
  group.add(ribs.mesh({ castShadow: false }));
  const lit = createGlowMaterial();
  group.add(glow.mesh({ material: lit, castShadow: false }));
  return {
    update(time, night = 0) {
      lit.emissiveIntensity = smoothstep(night, 0.3, 0.7) * 1.4;
    },
  };
}
