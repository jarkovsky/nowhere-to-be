// A natural arch of rock over the outer road, below the rocky hill: wide and high enough
// for the rescue helicopter to fly through. Its feet are sunk into the ground on either
// side of the road and its top is flat. A fin of the same rock runs out to it from the side of the hill and on down the other side, and the
// top of the fin is a rough causeway: the car can drive along it, over the top of the arch high
// above the road and down the far side to the gravel road, between rims of boulders that keep
// it from going over the edge. What is built here is plain, for it is seen from all over the
// land; near by, the arch has the face made for it in Blender (models/rockarch.py), which stands
// round it and waits till the car comes near.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, createRandom, fractalNoise, lerp, smoothstep } from '../../core/math.js';
import { ROCK_FIN, ROCK_GATE } from '../layout.js';
import { GATE_GROUND, finLevel, terrainHeight } from '../terrain.js';
import { model } from '../models.js';
import { boulderGeometry, rockMaterial, softenRock } from '../rocks.js';
import { sandstoneMaterial, stoneMesh } from './rockstone.js';

const BANDS = ['#bdb5a6', '#aea594', '#c4bdaf', '#a9a191'];
const TOP = new THREE.Color('#c9bea4');
/** The arch's own colour from far off: what its face near by comes to. */
const STONE = '#b4ac9d';
/** Half of how deep it is along the road, so its top is wide enough to drive on. */
const DEEP = 6;

/** Bands of paler and darker stone, as in sandstone, by height above the arch's ground. */
function band(y) {
  return BANDS[Math.floor((y - GATE_GROUND) / 1.6 + 40) % BANDS.length];
}

/** Paints each triangle by its height, darker underneath, and the level tops paler, like dusty rock. */
function paintRock(geometry, { level = Infinity } = {}) {
  const normal = geometry.attributes.normal;
  const corner = geometry.attributes.position;
  const colors = new Float32Array(corner.count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < corner.count; i += 3) {
    const y = (corner.getY(i) + corner.getY(i + 1) + corner.getY(i + 2)) / 3;
    if (normal.getY(i) > 0.92 && y > level) color.copy(TOP).multiplyScalar(0.94 + ((i * 0.618) % 1) * 0.1);
    else color.set(band(y));
    if (normal.getY(i) < -0.3) color.multiplyScalar(0.8);
    for (let k = 0; k < 3; k++) color.toArray(colors, (i + k) * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/**
 * The outline of the arch, a little inside the face it has near by (see models/rockarch.py): half of the outside from the
 * foot to the top, and the opening from one foot to the other, each [across the road, up from it].
 */
const OUTSIDE = [
  [22, -7],
  [21.6, 8],
  [20.6, 15.2],
  [18.4, 16.8],
  [17.6, 20.3],
  [16.6, 23.3],
  [15.7, 26.27],
];
const OPENING = [
  [12.9, -7],
  [12.6, 0],
  [11.8, 3.9],
  [10.2, 8],
  [8.5, 10.4],
  [6.8, 12.3],
  [3.6, 14.3],
  [0.2, 15.1],
  [-3.9, 14.2],
  [-6.9, 12.2],
  [-8.9, 10.1],
  [-10.3, 7.9],
  [-11.7, 4.2],
  [-12.6, 0],
  [-12.9, -7],
];

/** The arch, in the world: its own X across the road, its feet in the ground and its top cut flat. */
function archGeometry() {
  const { x, z, dx, dz } = ROCK_GATE;
  const left = OUTSIDE.map(([across, up]) => [-across, up]);
  const around = [...left, ...OUTSIDE.toReversed(), ...OPENING];
  const shape = new THREE.Shape(around.map(([across, up]) => new THREE.Vector2(across, up)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: DEEP * 2, bevelEnabled: false, curveSegments: 1 });
  geometry.deleteAttribute('uv');
  geometry.translate(0, 0, -DEEP);
  geometry.rotateY(Math.atan2(dx, dz));
  geometry.translate(x, GATE_GROUND, z);
  geometry.computeVertexNormals();
  const color = new THREE.Color(STONE);
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** Height of the outside of the arch, without its lumps, `u` metres across the road from its middle. */
function archTop(u) {
  const { span, height, thickness } = ROCK_GATE;
  const radius = span / 2 + thickness;
  const outer = radius + thickness;
  const rise = height / (radius - thickness);
  return GATE_GROUND + rise * Math.sqrt(Math.max(0, outer * outer - u * u)) - 3;
}

/**
 * The fin: cross-sections along the causeway, each a level top with rounded shoulders and sides
 * that lean out as they go down into the ground. Over the arch it narrows to the arch's width
 * and stops at the arch's back instead of going down to the ground, leaving the opening clear.
 */
function finGeometry() {
  const { path, width, arch, archEnd } = ROCK_FIN;
  const { x: gx, z: gz, dx, dz } = ROCK_GATE;
  const half = width / 2;
  // Across the cross-section: 0 and 1 are the bottoms of the two sides, the top in between.
  const profile = [
    [-1, 1],
    [-1, 0.72],
    [-1, 0.42],
    [-1, 0.16],
    [-0.97, 0.03],
    [-0.88, 0],
    [0, 0],
    [0.88, 0],
    [0.97, 0.03],
    [1, 0.16],
    [1, 0.42],
    [1, 0.72],
    [1, 1],
  ];
  const rows = [];
  for (let s = 0; s <= path.length + 0.01; s += 2) {
    const p = path.at(Math.min(s, path.length));
    const top = finLevel(p.s);
    // How far across the road from the arch's middle this is (positive on the hill's side).
    const u = (p.x - gx) * dz - (p.z - gz) * dx;
    const overArch = smoothstep(p.s, arch - 16, arch - 3) * (1 - smoothstep(p.s, archEnd + 3, archEnd + 16));
    // Out on the arch the sides only go down into its back; before it, into the ground.
    const ground = terrainHeight(p.x, p.z);
    const bottom = lerp(ground - 1.2, Math.max(ground - 1.2, Math.min(archTop(u) - 2.6, top - 1.6)), overArch);
    const flare = 0.42 * (1 - overArch);
    rows.push(
      profile.map(([across, down], k) => {
        const depth = (top - bottom) * down;
        const side = across * (half + depth * flare);
        // Lumps and ledges on the sides; the causeway itself stays smooth to drive on.
        const rough =
          down > 0.1
            ? (fractalNoise(p.s / 5 + k * 1.3, down * 4 + across, 3, 91) - 0.5) * (1.2 + 3 * down) * Math.sqrt(down)
            : 0;
        // Ledges: each row's points sit a little higher or lower, so the faces don't line up.
        const ledge = down > 0.1 && down < 1 ? (fractalNoise(p.s / 3 + 7.7, k * 2.1, 2, 93) - 0.5) * 1.6 : 0;
        // And upright clefts, each at a place of its own on either side.
        const cleft = down > 0.1 ? 1.5 * smoothstep(fractalNoise(p.s / 4.2 + across * 31, 5.5, 1, 97), 0.6, 0.8) : 0;
        const out = side + Math.sign(across) * (rough - cleft);
        return [p.x - p.dz * out, top - depth + ledge, p.z + p.dx * out];
      }),
    );
  }
  const positions = [];
  const quad = (a, b, c, d) => positions.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i + 1 < rows.length; i++) {
    for (let k = 0; k + 1 < profile.length; k++) quad(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]);
  }
  // The far end, where it comes down to the road, closed off.
  const last = rows.at(-1);
  for (let k = 1; k + 1 < profile.length; k++) positions.push(...last[0], ...last[k + 1], ...last[k]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return paintRock(geometry, { level: GATE_GROUND + 6 });
}

/**
 * Boulders along both edges of the causeway, where the fin stands high enough to fall from, and
 * the obstacles that go with them, which only something up on the causeway bumps into.
 */
function rims(obstacles) {
  const { path, width } = ROCK_FIN;
  const random = createRandom(5813);
  const shapes = [0, 1, 2, 3].map(seed => boulderGeometry(seed + 21, { moss: 0.1 }));
  const parts = [];
  const boulder = (x, z, y, size) => {
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y - size * 0.15, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, random() * 6.3, 0)),
      new THREE.Vector3(size, size * 0.8, size),
    );
    parts.push(shapes[Math.floor(random() * shapes.length)].clone().applyMatrix4(matrix));
  };
  const edge = width / 2 - 0.55;
  const high = s => {
    const p = path.at(s);
    return finLevel(s) - terrainHeight(p.x, p.z) > 1.4;
  };
  for (const side of [-1, 1]) {
    let previous = null;
    for (let s = 0; s <= path.length; s += 1.7 + random() * 0.8) {
      if (!high(s)) {
        previous = null;
        continue;
      }
      const p = path.offset(s, side * (edge + random() * 0.15));
      boulder(p.x, p.z, finLevel(s), 0.42 + random() * 0.3);
      if (previous) {
        obstacles.push({ ax: previous.x, az: previous.z, bx: p.x, bz: p.z, radius: 0.55, base: finLevel(s) - 1.2 });
      }
      previous = p;
    }
  }
  return mergeGeometries(parts);
}

/**
 * What the car bumps into from the ground: the arch's feet and the fin's sides, up to the top of
 * the fin, so that once up on it the car drives over them.
 */
function footings(obstacles) {
  const { x, z, dx, dz, span, thickness } = ROCK_GATE;
  const reach = span / 2 + thickness;
  const { path, width, arch, archEnd } = ROCK_FIN;
  // What stands under the causeway reaches past it either way, to where its top may be lower.
  const under = (from, to) => Math.min(finLevel(from), finLevel(to)) - 1;
  const radius = thickness + 0.8;
  for (const side of [-1, 1]) {
    const foot = { x: x - dz * side * reach, z: z + dx * side * reach };
    const { s } = path.nearest(foot.x, foot.z).sample;
    // As broad and as deep as the rock is there.
    const rotation = Math.atan2(dx, dz);
    obstacles.push({
      ...foot,
      halfX: radius,
      halfZ: DEEP + 0.7,
      rotation,
      radius: 0,
      top: under(s - radius, s + radius),
    });
  }
  for (let s = 0; s + 4 <= path.length; s += 4) {
    if (s + 4 > arch - 8 && s < archEnd + 8) continue;
    const [a, b] = [path.at(s), path.at(s + 4)];
    const level = Math.min(finLevel(s), finLevel(s + 4));
    const tall = Math.min(level - terrainHeight(a.x, a.z), level - terrainHeight(b.x, b.z));
    if (tall < 0.8) continue;
    const spread = clamp(width / 2 + tall * 0.42 * 0.8, width / 2, 14);
    obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: spread, top: under(s - spread, s + 4 + spread) });
  }
}

/** The arch's face near by, built once the car is not far from it (see ONLY_NEAR in index.js). */
export function buildRockArch(group) {
  const { x, z, dx, dz } = ROCK_GATE;
  const middle = new THREE.Vector3(x, GATE_GROUND, z);
  const { geometry } = model('rockarch').node('arch');
  const mesh = stoneMesh(
    [
      {
        geometry,
        place: new THREE.Matrix4().makeRotationY(Math.atan2(dx, dz)),
        tint: new THREE.Color(1.07, 1.025, 0.975),
      },
    ],
    middle,
  );
  mesh.position.copy(middle);
  group.add(mesh);
}

export function buildRockGate(scene, obstacles) {
  const gate = new THREE.Mesh(archGeometry(), sandstoneMaterial);
  const fin = new THREE.Mesh(softenRock(finGeometry()), sandstoneMaterial);
  const boulders = new THREE.Mesh(rims(obstacles), rockMaterial);
  for (const mesh of [gate, fin, boulders]) {
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }
  footings(obstacles);
  return { occluders: [gate, fin] };
}
