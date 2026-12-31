// What there is to find in the savanna that stands still: the hollow baobab the loop goes through, the thatched hide at
// the waterhole, the termites' city, the old elephant's bones, the acacia the weaver birds have hung with nests, and
// the painted rock over its pool.
import * as THREE from 'three';
import { createRandom, smoothstep } from '../../core/math.js';
import { PartsBuilder, flatMaterial, smoothColorMaterial } from '../build.js';
import { foliageMaterial } from '../detail.js';
import { model } from '../models.js';
import { rockMaterial } from '../rocks.js';
import { roofAlong } from '../roofs.js';
import { SAVANNA, SAVANNA_LIE, SAVANNA_PLACES } from '../savanna.js';
import { terrainHeight } from '../terrain.js';
import { drawModel } from './onemodel.js';
import { createFlock } from './savanna-birds.js';
import { kopjeBoulderGeometry, termiteMoundGeometry } from './savanna-rocks.js';
import { ACACIAS, acaciaShade, acaciaSlices, weaverNestGeometry, weaverNests } from './savanna-trees.js';
import { poolMesh } from './savanna-water.js';

const LOOP = SAVANNA.ways.find(way => way.id === 'savanna-loop').path;
const { city, hole } = SAVANNA_LIE;

/** Where a model stands: at (x, z), facing as a car with that heading does, `sink` metres into the ground. */
export function standing(x, z, heading, { sink = 0, scale = 1, pitch = 0, roll = 0 } = {}) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, terrainHeight(x, z) - sink, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, heading, roll, 'YXZ')),
    new THREE.Vector3(scale, scale, scale),
  );
}
/** `found` drawn where `at` has it, standing still. */
function still(group, found, at, options) {
  // Placed as a whole, so that how far off it is is measured from where it stands.
  const drawn = drawModel(found, { material: smoothColorMaterial, ...options });
  drawn.applyMatrix4(at);
  group.add(drawn);
  return drawn;
}

/** The baobab is this many times the size it is modelled in, so that the widest there is goes through it with a hand's breadth to spare. */
const GREAT = 1.26;

export function buildBaobab(group, obstacles) {
  const found = model('baobab');
  if (!found) return {};
  const at = LOOP.nearest(SAVANNA_PLACES.hollow.x, SAVANNA_PLACES.hollow.z);
  const { x, z, dx, dz } = LOOP.at(at.s);
  const drawn = still(group, found, standing(x, z, Math.atan2(-dx, -dz), { sink: 0.1, scale: GREAT }), { far: 170 });
  // Its two halves, either side of the way.
  for (const side of [-1, 1])
    for (const [across, along, radius] of [
      [5.6, -2.7, 2.4],
      [5.4, 1.2, 2.3],
      [5.7, 4.2, 2.3],
      [7.6, 0.4, 1.5],
    ])
      obstacles.push({ x: x - dz * across * side + dx * along, z: z + dx * across * side + dz * along, radius });
  const floor = () => terrainHeight(x, z);
  const inside = roofAlong(LOOP, {
    from: at.s - 5.6,
    to: at.s + 5.6,
    half: 2.9,
    floor,
    height: across => 6 - Math.abs(across) * 0.55,
  });
  return { roofs: [inside], occluders: [drawn.levels[1].object] };
}

/** The log lies across the way, as the ground under its two ends has it. */
function drawLog(found, x, z, heading) {
  const [ax, az] = [Math.cos(heading) * 1.8, -Math.sin(heading) * 1.8];
  const roll = Math.atan2(terrainHeight(x + ax, z + az) - terrainHeight(x - ax, z - az), 3.6);
  const at = standing(x, z, heading, { sink: 0.04, roll });
  return new PartsBuilder().add(found.node('body').geometry, null, at).mesh();
}

/** The hide stands beside the place a car stops at, looking the same way: over the water. */
export function buildHide(group, obstacles) {
  const found = model('thatchhide');
  if (!found) return {};
  const { x, z } = SAVANNA_PLACES.hide;
  const away = Math.hypot(hole.x - x, hole.z - z);
  const [fx, fz] = [(hole.x - x) / away, (hole.z - z) / away];
  const [hx, hz] = [x + fz * 7.6 + fx * 1.5, z - fx * 7.6 + fz * 1.5];
  still(group, found, standing(hx, hz, Math.atan2(-fx, -fz), { sink: 0.12 }), { far: 90 });
  for (const across of [-1.9, 0, 1.9]) obstacles.push({ x: hx - fz * across, z: hz + fx * across, radius: 1.75 });
  // A log to mark where the wheels stop.
  const log = model('stoplog');
  if (log) group.add(drawLog(log, x + fx * 4.4, z + fz * 4.4, Math.atan2(-fx, -fz)));
  return {};
}

/** Where the termites have built: `{ x, z, high, seed }`, the tallest in their city, that the loop winds through, and some about the plain. */
export const TOWERS = (() => {
  const random = createRandom(8311);
  const towers = [];
  const place = (x, z, high) => {
    const wide = high * 0.34;
    if (SAVANNA.outside(x, z) > -6 || SAVANNA.wayAt(x, z, 3.4 + wide) || SAVANNA.offCamp(x, z) < 6) return;
    if (SAVANNA_LIE.graniteAt(x, z) > 0 || SAVANNA_LIE.elephants.isNear(x, z, 12)) return;
    if (SAVANNA_LIE.river.isNear(x, z, SAVANNA_LIE.bed + 6) || SAVANNA_LIE.holeOut(x, z) < 26) return;
    if (SAVANNA_LIE.panOut(x, z) < 12 || SAVANNA_LIE.stripOut(x, z) < 14) return;
    for (const one of towers) {
      const between = Math.hypot(one.x - x, one.z - z) - one.high * 0.34 - wide;
      // A car goes between two of them, or can't begin to.
      if (between > -0.4 && between < 5.6) return;
      if (between <= -0.4 && between < -wide) return;
    }
    towers.push({ x, z, high, seed: towers.length % 6 });
  };
  for (let tries = 0; tries < 260; tries++) {
    const [a, r] = [random() * Math.PI * 2, Math.sqrt(random()) * 45];
    // The tallest in the middle.
    const high = 1.1 + (1 - r / 45) * 3.2 * (0.4 + random() * 0.8) + random() * 0.8;
    place(city.x + Math.cos(a) * r, city.z + Math.sin(a) * r, high);
  }
  const { x, z, half } = SAVANNA;
  const inTown = towers.length;
  for (let tries = 0; towers.length < inTown + 26 && tries < 400; tries++)
    place(x + (random() * 2 - 1) * half.x, z + (random() * 2 - 1) * half.z, 0.9 + random() * 1.7);
  return towers;
})();

export function* termiteSlices(kit) {
  const random = createRandom(8313);
  const shapes = [];
  for (let seed = 1; seed < 7; seed++) {
    shapes.push(termiteMoundGeometry(seed, { high: 3 }));
    yield 'termites';
  }
  const items = TOWERS.map(({ x, z, high, seed }) => {
    kit.obstacles.push({ x, z, radius: high * 0.3 });
    const stands = standing(x, z, random() * 6.3, { sink: 0.1, scale: high / 3, pitch: (random() - 0.5) * 0.08 });
    return { matrix: stands, shape: seed, color: new THREE.Color().setScalar(0.92 + random() * 0.2) };
  });
  yield* kit.scatter.addSlices({
    geometry: shapes,
    far: termiteMoundGeometry(2, { high: 3, distance: 'far' }),
    near: 75,
    shadows: true,
    plainly: false,
    material: rockMaterial,
    items,
  });
  yield 'termites';
}

/** Where an old elephant came to lie, and a second, long before it, of which little is left. */
export function buildBones(group, obstacles) {
  const found = model('elephantbones');
  if (!found) return {};
  const { x, z } = SAVANNA_PLACES.bones;
  still(group, found, standing(x, z, 2.2, { sink: 0.1, scale: 1.25 }), { far: 85 });
  still(group, found, standing(x + 9.5, z + 8, -0.6, { sink: 0.7, scale: 1, roll: 0.12 }), { far: 60 });
  for (const [across, along, radius] of [
    [0, 0.5, 1.3],
    [0.3, -2.9, 1],
  ])
    obstacles.push({
      x: x + Math.cos(2.2) * across + Math.sin(2.2) * along,
      z: z - Math.sin(2.2) * across + Math.cos(2.2) * along,
      radius,
    });
  return {};
}

const nestMaterial = foliageMaterial('boughs');

/** An acacia hung with weavers' nests by the hundred, and its builders going to and fro. */
export function* buildWeavers(group, obstacles) {
  const { x, z } = SAVANNA_PLACES.weavers;
  const size = 1.12;
  const at = standing(x, z, 0.7, { sink: 0.12, scale: size });
  const tree = new THREE.LOD();
  const crown = [];
  for (const [distance, from] of [
    ['near', 0],
    ['mid', 80],
    ['far', 200],
  ]) {
    const mesh = new THREE.InstancedMesh(yield* acaciaSlices('umbrella', distance), foliageMaterial('boughs'), 1);
    mesh.setMatrixAt(0, at);
    mesh.setColorAt(0, new THREE.Color().setHSL(0.21, 0.3, 0.36));
    mesh.castShadow = mesh.receiveShadow = true;
    tree.addLevel(mesh, from);
    crown.push(mesh);
  }
  tree.position.set(0, 0, 0);
  // The levels hold a place in the world, so what they are chosen by is put there too.
  const holder = new THREE.Vector3(x, terrainHeight(x, z), z);
  tree.position.copy(holder);
  for (const mesh of crown) mesh.position.copy(holder).negate();
  group.add(tree);
  obstacles.push({ x, z, radius: ACACIAS.umbrella.trunk * size * 1.1 });

  const nests = weaverNests('umbrella', 230);
  const look = new THREE.LOD();
  look.position.copy(holder);
  const place = new THREE.Object3D();
  const tint = new THREE.Color();
  for (const [far, from] of [
    [false, 0],
    [true, 38],
  ]) {
    const mesh = new THREE.InstancedMesh(weaverNestGeometry(far), nestMaterial, nests.length);
    nests.forEach((nest, i) => {
      place.position.set(nest.x, nest.y, nest.z);
      place.rotation.set(0, nest.turn, 0);
      place.scale.setScalar(nest.scale * 1.15);
      place.updateMatrix();
      mesh.setMatrixAt(i, place.matrix.premultiply(at));
      mesh.setColorAt(i, tint.setScalar(0.88 + (i % 7) * 0.045));
    });
    mesh.position.copy(holder).negate();
    mesh.castShadow = !far;
    look.addLevel(mesh, from);
  }
  look.addLevel(new THREE.Object3D(), 190);
  group.add(look);

  const top = terrainHeight(x, z);
  const birds = createFlock(group, 12, {
    kind: 'weaverbird',
    size: 0.17,
    seed: 5,
    around: { x, z, reach: 18 },
  });
  const random = createRandom(8317);
  const flights = birds.birds.map((bird, i) => {
    const nest = nests[(i * 17) % nests.length];
    const home = new THREE.Vector3(nest.x, nest.y - 0.45, nest.z).applyMatrix4(at);
    return { bird, home, clock: random() * 9, turn: random() * 6.3, reach: 5 + random() * 8 };
  });
  return {
    update(dt, night) {
      for (const one of flights) {
        one.clock += dt;
        const round = one.clock % 9;
        const { bird, home } = one;
        // It hangs at its door for a while, and then goes out for more straw.
        bird.hidden = night > 0.6;
        if (round < 4.2) {
          bird.x = home.x;
          bird.y = home.y;
          bird.z = home.z;
          bird.flaps = round % 1.4 < 0.5 ? 1 : 0.1;
          bird.heading = one.turn;
          bird.pitch = 0.7;
          continue;
        }
        const t = (round - 4.2) / 4.8;
        const away = Math.sin(t * Math.PI) * one.reach;
        const a = one.turn + t * 2.4;
        const [px, pz] = [home.x + Math.cos(a) * away, home.z + Math.sin(a) * away];
        bird.heading = Math.atan2(bird.x - px, bird.z - pz);
        bird.x = px;
        bird.z = pz;
        bird.y = home.y - Math.sin(t * Math.PI) * (home.y - top - 0.6) * 0.8 + Math.sin(t * 30) * 0.06;
        bird.pitch = 0;
        bird.flaps = 1;
      }
      birds.update(dt);
    },
  };
}

// --- The painted rock ---------------------------------------------------------------------

/** Where the rock pool lies, beside the hard trail as it comes down from the rocks, and which way the painted face looks: at the trail. */
export const PAINTED = (() => {
  const trail = SAVANNA.ways.find(way => way.id === 'savanna-trail').path;
  const [p, { x, z }] = [trail.at(500), SAVANNA_LIE.pool];
  return { x, z, heading: Math.atan2(p.x - x, p.z - z) };
})();

const OCHRE = ['#8c3a22', '#a4502c', '#6d2a1a'];
/** What is painted, each an outline in metres, x along and y up, its foot at the origin. */
const FIGURES = {
  eland: [
    [0, 0],
    [0.04, 0.36],
    [0.02, 0.52],
    [0.1, 0.62],
    [0.44, 0.64],
    [0.54, 0.72],
    [0.66, 0.92],
    [0.62, 1.1],
    [0.68, 0.96],
    [0.7, 1.12],
    [0.72, 0.94],
    [0.84, 0.86],
    [0.82, 0.8],
    [0.7, 0.8],
    [0.6, 0.56],
    [0.52, 0.42],
    [0.54, 0],
    [0.48, 0],
    [0.44, 0.36],
    [0.14, 0.36],
    [0.06, 0],
  ],
  elephant: [
    [0, 0],
    [-0.02, 0.62],
    [0.08, 0.86],
    [0.5, 0.94],
    [0.84, 0.86],
    [1.02, 0.9],
    [1.2, 0.76],
    [1.26, 0.4],
    [1.24, 0.1],
    [1.32, 0.04],
    [1.18, 0.04],
    [1.16, 0.44],
    [1.08, 0.5],
    [0.92, 0.42],
    [0.92, 0],
    [0.74, 0],
    [0.72, 0.4],
    [0.24, 0.4],
    [0.2, 0],
  ],
  giraffe: [
    [0, 0],
    [0.04, 0.6],
    [0, 0.82],
    [0.08, 0.92],
    [0.32, 1.02],
    [0.58, 1.72],
    [0.56, 1.8],
    [0.62, 1.78],
    [0.76, 1.7],
    [0.66, 1.66],
    [0.5, 1],
    [0.46, 0.8],
    [0.48, 0],
    [0.42, 0],
    [0.38, 0.66],
    [0.12, 0.62],
    [0.06, 0],
  ],
  // One of those who dance.
  dancer: [
    [0, 0],
    [0.1, 0.3],
    [0.14, 0.5],
    [0.12, 0.72],
    [-0.08, 0.92],
    [-0.05, 0.96],
    [0.12, 0.82],
    [0.16, 0.86],
    [0.13, 0.94],
    [0.18, 1.02],
    [0.24, 0.94],
    [0.21, 0.86],
    [0.38, 1],
    [0.4, 0.96],
    [0.25, 0.74],
    [0.24, 0.5],
    [0.4, 0.3],
    [0.34, 0.02],
    [0.28, 0.02],
    [0.32, 0.28],
    [0.19, 0.42],
    [0.15, 0.28],
    [0.06, 0],
  ],
};
/** [what, along, up, size, which ochre, turned round] on the face. */
const PAINTING = [
  ['elephant', -2.3, 0.75, 0.8, 0, false],
  ['eland', -0.9, 0.9, 0.72, 1, false],
  ['eland', -0.25, 1.05, 0.56, 0, false],
  ['eland', 0.25, 0.7, 0.5, 2, false],
  ['giraffe', 0.95, 0.78, 0.78, 1, false],
  ['giraffe', 1.6, 0.9, 0.56, 0, false],
  ...[0, 1, 2, 3, 4, 5].map(k => ['dancer', -1.5 + k * 0.46, 1.86 + Math.sin(k * 1.1) * 0.06, 0.5, k % 3, k % 2 === 1]),
];

const paint = flatMaterial('#ffffff', { vertexColors: true, flatShading: false });

export function buildPainted(group, obstacles) {
  const { x, z, heading } = PAINTED;
  const ground = terrainHeight(x, z);
  const own = new THREE.Group();
  own.position.set(x, ground, z);
  own.rotation.y = heading;
  group.add(own);
  // The face: a great flake of granite on edge that leans over a little, so that no rain has ever run down it.
  const [wide, high] = [6.6, 3.5];
  const face = new THREE.BoxGeometry(wide, high + 1.4, 1.5, 14, 8, 3);
  const { position } = face.attributes;
  const colors = new Float32Array(position.count * 3);
  const [stone, pale, dark] = ['#b8aa95', '#cdbfa8', '#837767'].map(tone => new THREE.Color(tone));
  const tone = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const [px, py, pz] = [position.getX(i), position.getY(i) + (high - 1.4) / 2, position.getZ(i)];
    const u = px / (wide / 2);
    const t = py / high;
    // Rounded over its top and its ends, flat where it is painted.
    const round = 1 - 0.26 * smoothstep(Math.abs(u), 0.72, 1) - 0.12 * smoothstep(t, 0.75, 1);
    const back = pz < 0 ? 1 + Math.sin(px * 1.7) * 0.2 : 1;
    position.setXYZ(
      i,
      px * (1 - 0.2 * smoothstep(t, 0.55, 1)),
      py * (1 - 0.24 * u * u * smoothstep(t, 0.3, 1)) + Math.sin(px * 1.3) * 0.1 * t,
      pz * round * back + t * 0.42,
    );
    tone.copy(stone).lerp(pale, 0.5 + 0.5 * Math.sin(px * 2.3 + py * 1.1));
    tone.lerp(
      dark,
      0.5 * smoothstep(t, 0.86, 1) +
        0.35 * smoothstep(Math.sin(px * 5.1 + 1), 0.6, 1) * smoothstep(Math.abs(u), 0.5, 0.9),
    );
    tone.toArray(colors, i * 3);
  }
  face.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  face.computeVertexNormals();
  // It is one mesh with the boulders at its ends and the pool's rim.
  const parts = new PartsBuilder();
  parts.add(face, null, new THREE.Matrix4().makeTranslation(0, 0, -2.6));
  // The paint lies on it, a finger's breadth clear.
  const shapes = [];
  for (const [what, along, up, size, which, turned] of PAINTING) {
    const points = FIGURES[what].map(([a, b]) => new THREE.Vector2((turned ? -a : a) * size, b * size));
    const flat = new THREE.ShapeGeometry(new THREE.Shape(points));
    flat.translate(along, up, 0);
    const at = flat.attributes.position;
    for (let i = 0; i < at.count; i++)
      at.setZ(i, 0.75 * (1 - 0.12 * smoothstep(at.getY(i) / high, 0.75, 1)) + (at.getY(i) / high) * 0.42 + 0.035);
    const tint = new THREE.Color(OCHRE[which]);
    const tints = new Float32Array(at.count * 3);
    for (let i = 0; i < at.count; i++) tint.toArray(tints, i * 3);
    flat.setAttribute('color', new THREE.BufferAttribute(tints, 3));
    shapes.push(flat);
  }
  const painted = new PartsBuilder();
  for (const shape of shapes) painted.add(shape, null, new THREE.Matrix4().makeTranslation(0, 0, -2.6));
  own.add(painted.mesh({ material: paint, castShadow: false }));
  // Boulders at its ends, and the pool at its foot in a rim of worn stone.
  const [stones, small] = ['mid', 'far'].map(shape => [0, 1, 2, 3].map(seed => kopjeBoulderGeometry(seed, shape)));
  const boulder = (seed, bx, bz, size, deep = 0.3) => {
    parts.add(
      (size > 0.6 ? stones : small)[seed],
      null,
      new THREE.Matrix4().compose(
        new THREE.Vector3(bx, -deep * size, bz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, seed * 1.7 + bx, 0)),
        new THREE.Vector3(size, size, size),
      ),
    );
  };
  boulder(0, -3.9, -2.4, 1.5);
  boulder(1, 3.8, -2.7, 1.7);
  boulder(2, 4.3, -0.6, 0.8);
  for (let k = 0; k < 13; k++) {
    const a = (k / 13) * Math.PI * 2;
    boulder(k % 4, Math.cos(a) * 2.45, -0.3 + Math.sin(a) * 1.3, 0.34 + (k % 3) * 0.07, 0.62);
  }
  own.add(parts.mesh({ material: rockMaterial }));
  const water = poolMesh(2.45, 1.3);
  water.position.set(0, 0.16, -0.3);
  own.add(water);
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  for (const [px, pz, radius] of [
    [-3.4, -2.6, 1.5],
    [0, -2.7, 1.5],
    [3.4, -2.7, 1.5],
    [-1.2, -0.3, 1.4],
    [1.2, -0.3, 1.4],
  ])
    obstacles.push({ x: x + px * c + pz * s, z: z - px * s + pz * c, radius });
  return {};
}
