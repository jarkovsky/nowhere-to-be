// Boulders: blocks of stone with rounded edges, a flat top and a few flat faces where they have
// split, shaded smoothly, with an edge only where two of them meet sharply. They are warm grey, paler
// on top and darker towards the ground, with grass and moss on their tops. Each is a sphere pushed
// out towards a box, cut flat here and there and lumped a little, so it reads as stone from far off.
import * as THREE from 'three';
import { gathered } from './corners.js';
import { createRandom, smoothstep, valueNoise } from '../core/math.js';
import { runToEnd } from '../core/slices.js';
import { flatMaterial } from './build.js';
import { wetsWithGround } from './detail.js';

const STONE = ['#b1a898', '#a89f90', '#b7ae9e', '#a39b8e'];
/** What grows on the tops: grass gone gold, and moss. */
const MOSS = [new THREE.Color('#a08c4e'), new THREE.Color('#87864c')];
/** In the winter, the snow lying on their tops and the cold shade on their sides. */
const SNOW = new THREE.Color('#f4f8ff');
const SNOW_SHADE = new THREE.Color('#a9b8e0');

/**
 * Rocks are shaded smoothly, unlike most things, so their rounded edges show. In the rain they get
 * wet with the ground and dry with it, darkening a little and taking a little of its sheen, as the
 * stones of the rough stretches do (see wetsWithGround).
 */
export const rockMaterial = wetsWithGround(new THREE.MeshLambertMaterial({ vertexColors: true }), {
  darken: 0.4,
  gloss: 0.18,
});

/** The same rock where it is under cover, inside a tunnel, which stays dry in the rain. */
export const dryRockMaterial = flatMaterial('#ffffff', { vertexColors: true, flatShading: false });

/**
 * Splits rock built face by face (non-indexed) into the faces open to the sky and those under
 * cover, `covered(x, y, z)` being asked of the middle of each face, so that those under cover can
 * be drawn with dryRockMaterial. Gives back [open, covered].
 */
export function splitCovered(geometry, covered) {
  const source = geometry.index ? geometry.toNonIndexed() : geometry;
  const position = source.attributes.position;
  const names = Object.keys(source.attributes);
  const parts = [names.map(() => []), names.map(() => [])];
  for (let i = 0; i < position.count; i += 3) {
    const middle = k =>
      (position.getComponent(i, k) + position.getComponent(i + 1, k) + position.getComponent(i + 2, k)) / 3;
    const into = parts[covered(middle(0), middle(1), middle(2)) ? 1 : 0];
    names.forEach((name, n) => {
      const attribute = source.attributes[name];
      const size = attribute.itemSize;
      for (let k = i * size; k < (i + 3) * size; k++) into[n].push(attribute.array[k]);
    });
  }
  return parts.map(values => {
    const part = new THREE.BufferGeometry();
    names.forEach((name, n) =>
      part.setAttribute(name, new THREE.Float32BufferAttribute(values[n], source.attributes[name].itemSize)),
    );
    part.computeBoundingSphere();
    return part;
  });
}

/** How much of a boulder's height above its middle is left under its flat top, and how much of the rise above that is left in the top. */
const [TOP, DOME] = [0.84, 0.1];
/** How far under its middle a boulder is cut off flat. */
const FOOT = -0.32;
/** Faces of a boulder that meet at more than this many degrees have a crisp edge between them; under snow the edges are softer. */
const [EDGE, SNOWY_EDGE] = [44, 50];

const roundStones = new Map();

/** The round a boulder is cut from, a fresh copy of it. */
function roundStone(detail) {
  if (!roundStones.has(detail)) {
    const round = new THREE.IcosahedronGeometry(1, detail);
    round.deleteAttribute('normal');
    round.deleteAttribute('uv');
    roundStones.set(detail, gathered(round));
  }
  return roundStones.get(detail).clone();
}

/**
 * A boulder roughly 2 m across, flat underneath and on top, with vertex colours and smooth normals.
 * `detail` 2 is for big boulders near the camera, 1 for small stones and 0 for far off.
 * `moss` is how much grows on its top, from 0 to 1, and `snow` how much snow lies on it: a deep
 * cap over every face that looks up, with a ragged edge, and the stone below it cooled. `root` is
 * how much further its foot goes down, for one that may stand on a slope, where the ground falls
 * away from under its lower side.
 */
export function boulderGeometry(seed, { detail = 1, moss = 0.35, snow = 0, root = 0 } = {}) {
  const random = createRandom(seed * 7919 + 13);
  let geometry = roundStone(detail);
  const position = geometry.attributes.position;
  const stretch = [0.85 + random() * 0.35, 0.62 + random() * 0.25, 0.85 + random() * 0.35];
  const blocky = (0.45 + random() * 0.3) * (1 - 0.8 * snow);
  // Faces where it has split, flat across: mostly on the sides and the top.
  const cuts = Array.from({ length: 3 }, () => {
    const a = random() * Math.PI * 2;
    const up = random() * 0.9;
    const normal = new THREE.Vector3(Math.cos(a), up, Math.sin(a)).normalize();
    return { normal, depth: 0.62 + random() * 0.22 + 0.12 * snow };
  });
  const offset = random() * 50;
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).normalize();
    // Out towards a box round the sphere, keeping the corners round.
    const most = Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z));
    p.lerp(p.clone().divideScalar(most).multiplyScalar(0.82), blocky);
    // Lumps, smooth across the surface rather than a spike at each corner.
    const lump = 0.9 + 0.2 * valueNoise(p.x * 1.6 + offset, p.z * 1.6 + p.y * 1.1, 97);
    p.multiplyScalar(lump);
    for (const { normal, depth } of cuts) {
      const beyond = p.dot(normal) - depth;
      if (beyond > 0) p.addScaledVector(normal, -beyond * 0.9);
    }
    position.setXYZ(i, p.x * stretch[0], Math.max(p.y * stretch[1], FOOT), p.z * stretch[2]);
  }
  // Its top is pressed nearly level, a slab's, and what is left drawn up to the height it had: not
  // quite flat, or the tops of two stones set at one height would lie in each other and flicker.
  // Nothing else of its shape is touched: the tyres ride over the stones as they are drawn, and
  // the rough stretches are laid out for stones this wide and this high.
  geometry.computeBoundingBox();
  const [low, high] = [geometry.boundingBox.min.y, geometry.boundingBox.max.y];
  const knee = high * TOP;
  const drawn = high / (knee + (high - knee) * DOME);
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    if (y > 0) position.setY(i, (y > knee ? knee + (y - knee) * DOME : y) * drawn);
    else if (y < FOOT + 1e-4) position.setY(i, FOOT - root);
  }
  geometry.computeVertexNormals();

  // Grass and moss on the tops, darker undersides, and the stone a little patchy.
  const normal = geometry.attributes.normal;
  const base = new THREE.Color(STONE[seed % STONE.length]);
  const growth = MOSS[seed % MOSS.length];
  const color = new THREE.Color();
  const tone = new THREE.Color();
  const colors = new Float32Array(normal.count * 3);
  const mossy = moss > 0 ? 0.35 + moss : 0;
  for (let i = 0; i < normal.count; i++) {
    const up = normal.getY(i);
    const patch = valueNoise(position.getX(i) * 2.3 + offset, position.getZ(i) * 2.3 - position.getY(i), 31);
    // Paler above and darker towards the ground, as the light from the sky falls off.
    const height = smoothstep((position.getY(i) - low) / (high - low), 0.2, 0.85);
    color.copy(base).multiplyScalar((0.93 + patch * 0.1) * (0.8 + 0.2 * height) * (1 + 0.08 * Math.max(0, up)));
    color.lerp(growth, smoothstep(up, 0.5, 0.82) * mossy * smoothstep(patch, 0.25, 0.55));
    if (up < 0) color.multiplyScalar(1 + up * 0.25);
    if (snow > 0) {
      color.lerp(SNOW_SHADE, 0.25 * snow);
      const cap = smoothstep(up + (patch - 0.5) * 0.35, 0.28, 0.5);
      color.lerp(tone.copy(SNOW).lerp(SNOW_SHADE, smoothstep(up, 1, 0.55) * 0.5), cap * snow);
    }
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  // Smooth over each face it has split along, with an edge where two of them meet.
  geometry = gathered(softenRock(geometry.toNonIndexed(), snow > 0 ? SNOWY_EDGE : EDGE));
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * Softens rock built face by face (the tunnel's mountain, the waterfall's cliffs, the arch):
 * each corner takes the normal and colour of all the faces round it that meet at less than
 * `crease` degrees, so the light and the colour run smoothly over the rock while its sharp
 * ridges stay sharp. For non-indexed geometry with a colour on each corner. Draw it with
 * rockMaterial.
 */
export const softenRock = (geometry, crease) => runToEnd(softenRockSlices(geometry, crease));

/** The same, a slice at a time (see core/slices.js): a cliff is tens of thousands of corners. */
export function* softenRockSlices(geometry, crease = 50) {
  const position = geometry.attributes.position.array;
  const color = geometry.attributes.color.array;
  const count = position.length / 3;
  // Which way each corner's face looks, as long as twice its area, and that length; and the same one metre long.
  const normals = new Float32Array(count * 3);
  const faces = new Float32Array(count);
  const units = new Float64Array(count * 3);
  for (let i = 0; i < count; i += 3) {
    if (i % 9000 === 8997) yield 'soft';
    const at = i * 3;
    const ux = position[at + 3] - position[at];
    const uy = position[at + 4] - position[at + 1];
    const uz = position[at + 5] - position[at + 2];
    const vx = position[at + 6] - position[at];
    const vy = position[at + 7] - position[at + 1];
    const vz = position[at + 8] - position[at + 2];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (let k = i; k < i + 3; k++) {
      faces[k] = Math.sqrt(nx * nx + ny * ny + nz * nz);
      normals[k * 3] = nx;
      normals[k * 3 + 1] = ny;
      normals[k * 3 + 2] = nz;
      const [x, y, z] = [normals[k * 3], normals[k * 3 + 1], normals[k * 3 + 2]];
      const shorten = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
      units[k * 3] = x * shorten;
      units[k * 3 + 1] = y * shorten;
      units[k * 3 + 2] = z * shorten;
    }
  }
  // The corners that are at one place, to the millimetre, are a chain: the first of each by a number
  // made from the place, and the one after each.
  yield 'soft';
  const places = new Int32Array(count * 3);
  for (let i = 0; i < count * 3; i++) places[i] = Math.round(position[i] * 1000);
  const same = (i, j) =>
    places[i * 3] === places[j * 3] &&
    places[i * 3 + 1] === places[j * 3 + 1] &&
    places[i * 3 + 2] === places[j * 3 + 2];
  const keyOf = i =>
    Math.imul(places[i * 3], 73856093) ^
    Math.imul(places[i * 3 + 1], 19349663) ^
    Math.imul(places[i * 3 + 2], 83492791);
  const heads = new Map();
  const next = new Int32Array(count);
  for (let i = count - 1; i >= 0; i--) {
    if (i % 8000 === 7999) yield 'soft';
    const key = keyOf(i);
    next[i] = heads.get(key) ?? -1;
    heads.set(key, i);
  }
  const limit = Math.cos((crease * Math.PI) / 180);
  const smooth = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  yield 'soft';
  for (let i = 0; i < count; i++) {
    if (i % 4000 === 3999) yield 'soft';
    const [ox, oy, oz] = [units[i * 3], units[i * 3 + 1], units[i * 3 + 2]];
    let [sx, sy, sz, r, g, b, n] = [0, 0, 0, 0, 0, 0, 0];
    for (let j = heads.get(keyOf(i)); j !== -1; j = next[j]) {
      if (!same(i, j)) continue;
      if (faces[j] > 0 && units[j * 3] * ox + units[j * 3 + 1] * oy + units[j * 3 + 2] * oz < limit) continue;
      sx += normals[j * 3];
      sy += normals[j * 3 + 1];
      sz += normals[j * 3 + 2];
      r += color[j * 3];
      g += color[j * 3 + 1];
      b += color[j * 3 + 2];
      n++;
    }
    const long = sx * sx + sy * sy + sz * sz;
    const shorten = 1 / (Math.sqrt(long) || 1);
    smooth[i * 3] = long > 0 ? sx * shorten : ox;
    smooth[i * 3 + 1] = long > 0 ? sy * shorten : oy;
    smooth[i * 3 + 2] = long > 0 ? sz * shorten : oz;
    colors[i * 3] = n ? r / n : color[i * 3];
    colors[i * 3 + 1] = n ? g / n : color[i * 3 + 1];
    colors[i * 3 + 2] = n ? b / n : color[i * 3 + 2];
  }
  geometry.setAttribute('normal', new THREE.BufferAttribute(smooth, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}
