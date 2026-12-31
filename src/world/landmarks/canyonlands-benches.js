// Low faces of rock in the canyonlands: the treads that the bare slope before the view goes down in, and ledges that come
// out of the floor here and there with sage and fallen blocks about them. Each has a slab on top that juts out over a dark
// hollow, broken straight across into blocks, and what has broken off lies before it.
import * as THREE from 'three';
import { clamp, createRandom, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { CANYONLANDS, CANYONLANDS_LIE } from '../canyonlands.js';
import { rockMaterial } from '../rocks.js';
import { block } from './canyonlands-edge.js';
import { GATHERED } from './canyonlands-laid.js';
import { gridSlices, wallLine } from './canyonlands-rock.js';
import { fromMiddle, lies } from './canyonlands-walls.js';

const { middle, treads, floor } = CANYONLANDS_LIE;

const [SLAB, DUSTY, FACE, HOLLOW] = ['#d9a06d', '#e7b98a', '#b9633f', '#6d392c'].map(tone => new THREE.Color(tone));

/**
 * A low face of rock along `line`, [x, z] points with the rock on the left of the way they run, a slice at a time: gives back its geometry.
 * `high(s, share)` is how high its top lies at the metre `s`, `share` of the way along it, and `back` how far in it goes to its end under the ground.
 */
function* faceSlices({ line, high, back = 4.6, seed = 1 }) {
  const way = wallLine(line);
  const random = createRandom(seed * 6143 + 5);
  // It is broken across into blocks, each standing a little further out or in than the next.
  const columns = [];
  let out = 0;
  for (let s = 0; s < way.length - 0.6; ) {
    const long = Math.min(1.4 + random() ** 1.4 * 4.4, way.length - s);
    const next = (random() - 0.5) * 1.5;
    columns.push({ s: s + 0.02, out: next, own: 0.92 + random() * 0.16 });
    if (long > 3) columns.push({ s: s + long * 0.5, out: next + (random() - 0.5) * 0.3, own: 1 });
    columns.push({ s: s + long - 0.06, out: next, own: 0.92 + random() * 0.16 });
    out = next;
    s += long;
  }
  columns.push({ s: way.length, out, own: 1 });
  const ROWS = 10;
  const places = new Float32Array(columns.length * ROWS * 3);
  for (const [i, column] of columns.entries()) {
    const [x, z, ox, oz] = way.at(column.s);
    const foot = lies(x + ox * 1.4, z + oz * 1.4);
    const wanted = high(column.s, column.s / way.length);
    // Where there is hardly a step it goes under the ground, and well under: no edge of it may come through.
    const top = wanted - foot < 0.35 ? foot - 1.6 : wanted;
    const tall = Math.max(0.3, top - foot);
    const thick = Math.min(tall * 0.55, 0.5 + 0.7 * valueNoise(x / 6, z / 6 + seed, 6181));
    const worn = Math.min(0.9, tall * 0.4) * (0.6 + 0.6 * valueNoise(x / 4 + seed, z / 4, 6183));
    const put = (row, reach, y) => {
      const at = (row * columns.length + i) * 3;
      // On top the blocks lie close; only their broken edge steps in and out.
      const by = column.out * (row > 7 ? 0 : row > 4 ? 1 : 0.45) + reach;
      places[at] = x + ox * by;
      places[at + 1] = y;
      places[at + 2] = z + oz * by;
    };
    put(0, 0.7, Math.min(foot, top) - 1);
    put(1, 0.35, Math.min(foot + tall * 0.12, top));
    put(2, 0, Math.min(lerp(foot, top - thick, 0.6), top));
    put(3, -worn, top - thick - tall * 0.12);
    put(4, -worn - 0.05, top - thick - 0.03);
    put(5, 0.3, top - thick);
    put(6, 0.36, top - 0.14);
    put(7, 0.16, top);
    put(8, -1.1 - 0.9 * valueNoise(x / 2.7, z / 2.7, 6193), top + 0.04);
    const [bx, bz] = [x - ox * back, z - oz * back];
    put(9, -back, Math.min(lies(bx, bz) - 0.3, top));
  }
  return yield* gridSlices(places, columns.length, ROWS, (i, j, band, up, tone) => {
    const at = (j * columns.length + i) * 3;
    const [x, y, z] = [places[at], places[at + 1], places[at + 2]];
    if (band === 3 || band === 4) tone.copy(HOLLOW);
    else if (band < 3) tone.copy(FACE).lerp(HOLLOW, band === 2 ? 0.4 : 0.15 * valueNoise(x, y, 6187));
    else tone.copy(SLAB).lerp(DUSTY, smoothstep(up, 0.6, 0.95) * 0.6 * valueNoise(x / 3, z / 3, 6189));
    // On top it goes over into the ground behind it.
    if (j > 7 && band > 6) CANYONLANDS.color(x + middle.x, z + middle.z, y + floor, 1, tone);
    tone.multiplyScalar(columns[i].own * (0.93 + 0.14 * valueNoise(x / 2.2, z / 2.2 + y, 6191)));
  });
}

/** Blocks that have broken off `line`, lying before it: put into `out`, and what is large enough to stop a car into `obstacles`. */
function fallen(out, line, { every = 3.4, reach = 5, most = 1.5, seed, obstacles }) {
  const way = wallLine(line);
  const random = createRandom(seed * 7159 + 3);
  for (let s = 1; s < way.length; s += every * (0.4 + random() * 1.2)) {
    const [x, z, ox, oz] = way.at(s);
    const size = 0.45 + random() ** 2 * most;
    const away = 1.2 + size + random() ** 1.6 * reach;
    const [px, pz] = [x + ox * away, z + oz * away];
    const turn = random() * 6.3;
    const high = size * (0.4 + random() * 0.4);
    const y = lies(px, pz) - high * 0.12;
    block(out, [px, pz, y], [Math.cos(turn), Math.sin(turn)], [size * (1.1 + random()), size, high], random);
    if (obstacles && high > 0.35) obstacles.push({ x: px + middle.x, z: pz + middle.z, radius: size * 0.7 });
  }
}

/** `out`, { positions, colors }, and a face of rock as one mesh in `group`, drawn up to `sight` metres off. */
function show(group, face, out, sight) {
  const rocks = new THREE.BufferGeometry();
  for (const name of ['position', 'color']) {
    const more = name === 'position' ? out.positions : out.colors;
    const { array } = face.attributes[name];
    const all = new Float32Array(array.length + more.length);
    all.set(array);
    all.set(more, array.length);
    rocks.setAttribute(name, new THREE.BufferAttribute(all, 3));
  }
  const blocks = new THREE.BufferGeometry();
  blocks.setAttribute('position', new THREE.Float32BufferAttribute(out.positions, 3));
  blocks.computeVertexNormals();
  const normals = new Float32Array(rocks.attributes.position.array.length);
  normals.set(face.attributes.normal.array);
  if (out.positions.length) normals.set(blocks.attributes.normal.array, face.attributes.normal.array.length);
  rocks.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  rocks.computeBoundingSphere();
  const at = rocks.boundingSphere.center.clone();
  rocks.translate(-at.x, -at.y, -at.z);
  const mesh = new THREE.Mesh(rocks, rockMaterial);
  mesh.castShadow = mesh.receiveShadow = true;
  const shown = new THREE.LOD().addLevel(mesh, 0).addLevel(new THREE.Object3D(), sight);
  shown.position.copy(at);
  group.add(shown);
}

/** Where the slope before the view comes down to `height`: [x, z] points from west to east, the open air on their right. */
function contour(height) {
  const at = (x, z) => treads.slope(x, z).dip - height;
  // From the east, where the slope is even, westward along its own bends a step at a time.
  let [x, z] = [64, -280];
  while (z < -244 && at(x, z) > 0) z += 0.5;
  const points = [];
  while (x > -132 && z < -240 && z > -340 && points.length < 260) {
    points.push([x, z]);
    const slope = () => [(at(x + 0.5, z) - at(x - 0.5, z)) / 1, (at(x, z + 0.5) - at(x, z - 0.5)) / 1];
    let [gx, gz] = slope();
    const long = Math.hypot(gx, gz) || 1;
    x += (gz / long) * 1.6;
    z -= (gx / long) * 1.6;
    for (let k = 0; k < 3; k++) {
      [gx, gz] = slope();
      const by = clamp(at(x, z) / (gx * gx + gz * gz + 0.02), -2, 2);
      x -= gx * by;
      z -= gz * by;
    }
  }
  return points.reverse();
}

/** The treads from the view on the rim down to the edge. */
export function* treadsSlices(group) {
  const own = fromMiddle(group);
  const { heights, riser } = treads;
  for (let k = heights.length - 2; k >= 0; k--) {
    const [low, high] = [heights[k], heights[k + 1]];
    const line = contour(lerp(low, high, riser[0] - 0.13));
    yield 'treads';
    const way = wallLine(line);
    const face = yield* faceSlices({
      line,
      high: s => {
        const [x, z, ox, oz] = way.at(s);
        return Math.max(lies(x - ox * 5, z - oz * 5), lies(x - ox * 3, z - oz * 3)) + 0.12;
      },
      seed: 41 + k,
    });
    const out = { positions: [], colors: [] };
    fallen(out, line, { every: 4.4, reach: 5.5, most: 1.9, seed: 51 + k });
    show(own, face, out, 520);
    yield 'treads';
  }
}

/** The low ledges out on the floor, each with what has broken off it. */
export function* gatheredSlices(group, obstacles) {
  const own = fromMiddle(group);
  for (const [
    k,
    {
      at,
      out: [ox, oz],
      long,
      high,
    },
  ] of GATHERED.entries()) {
    const random = createRandom(8111 + k * 17);
    // It bends a little, with its rock on the left: to its right it looks at the track.
    const bend = (random() - 0.5) * 5;
    const spot = (along, ahead) => [at[0] + oz * along + ox * ahead, at[1] - ox * along + oz * ahead];
    const line = [-0.5, -0.2, 0.15, 0.5].map((share, n) =>
      spot(share * long, (n % 3 ? bend : 0) + (random() - 0.5) * 2),
    );
    const way = wallLine(line);
    const face = yield* faceSlices({
      line,
      high(s, share) {
        const [x, z] = way.at(s);
        const steps = valueNoise(s / 5, k * 3.7, 6197) > 0.55 ? 0.72 : 1;
        return lies(x, z) - 0.5 + (high * steps + 0.5) * smoothstep(share, 0, 0.18) * smoothstep(share, 1, 0.8);
      },
      back: 8,
      seed: 61 + k,
    });
    const rocks = { positions: [], colors: [] };
    fallen(rocks, line, { every: 2.6, reach: 4.5, most: 1.3, seed: 71 + k, obstacles });
    // And two or three larger ones together at one end of it.
    const end = random() < 0.5 ? -1 : 1;
    for (let n = 0; n < 3; n++) {
      const size = 1.9 - n * 0.4;
      const [x, z] = spot(end * (long * 0.5 + 1 + n * 0.7), 1.5 - n * 2.2);
      const turn = random() * 6.3;
      block(
        rocks,
        [x, z, lies(x, z) - 0.2],
        [Math.cos(turn), Math.sin(turn)],
        [size * 1.5, size * 1.1, size * 0.8],
        random,
      );
      obstacles.push({ x: x + middle.x, z: z + middle.z, radius: size * 0.75 });
    }
    show(own, face, rocks, 330);
    // What stops a car: along its face, and along its back where it is still high.
    for (const [ahead, half] of [
      [-0.7, 0.42],
      [-3.4, 0.36],
    ]) {
      const [a, b] = [spot(-half * long, ahead), spot(half * long, ahead)];
      obstacles.push({ ax: a[0] + middle.x, az: a[1] + middle.z, bx: b[0] + middle.x, bz: b[1] + middle.z, radius: 1 });
    }
    yield 'ledge';
  }
}
