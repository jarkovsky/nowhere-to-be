// Draws a contact sheet of a model, or of a place as the game builds it, here in Node: no browser, in seconds.
//
//   npm run sheet -- model farmhouse cabin      models/<name>.glb as the game reads it
//   npm run sheet -- place hut fjord.church     an id from src/dev/places.js, built where it stands, on its ground
//   npm run sheet -- places                     lists the ids
//
// A model's sheet has six tiles: front left, rear right, side, front, from above, and its far shape. A place's has
// its four sides from a little above, and two from where a driver's camera would be, from the sides where no hill
// stands in the way. Where there are panes that light up at night, a third row shows them lit, at dusk.
// The orange post in every picture is 1.75 m tall: a person, to judge sizes by.
//
//   --out <folder>    where the pictures go: artifacts/sheets unless said
//   --size <dots>     the side of one tile: 460 unless said
//   --before          keeps the picture as <name>.before.png, to set what comes later against
//   --beside <png>    writes <name>.pair.png too, with that picture above this one
//
// A sheet drawn where a .before.png of the same thing lies is set against it without being asked: before above,
// after below, in <name>.pair.png.
//
// The light is one sun and a sky, as in the game, without cast shadows, haze or glow, and a place stands on its
// ground alone, in the ground's own colours, without the roads, the water and the trees round it. So a sheet is for
// shapes, proportions and colours; the browser has the last word on the rest.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import '../tests/dom.js';
import { PartsBuilder } from '../src/world/build.js';
import { model } from '../src/world/models.js';
import { WINDOW_LIGHT } from '../src/world/windowlight.js';
import { pictureOf, png } from './png.mjs';

const here = fileURLToPath(import.meta.url);

/** Tiles to a row, and the white between them, in dots. */
const COLUMNS = 3;
const GAP = 4;
/** Each dot of a tile is the mean of this many by this many. */
const FINER = 2;
/** How tall the post is that stands in for a person, and its colour. */
const PERSON = 1.75;
const POST = '#ff7a1a';
/** How high a driver's camera is above the ground. */
const CAMERA_HEIGHT = 3.2;

// --- Gathering triangles -----------------------------------------------------------------------------------------

/**
 * Every triangle drawn near to under `root`, in the world: nine numbers for its corners (`p`), nine for their
 * normals (`n`, or null where it has none) and nine for their colours (`c`, linear), and how brightly each corner
 * is lit at night if it is part of a pane (`glow`, see windowlight.js, or null).
 */
export function gather(root, into = []) {
  root.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  const matrix = new THREE.Matrix4();
  const visit = (object, hidden) => {
    if (object.userData?.marker) return;
    const off = hidden || object.visible === false;
    if (object.isLOD) {
      // The nearest level is what is seen close by, whichever happens to be showing now.
      const near = object.levels[0]?.object;
      for (const child of object.children) if (child === near) visit(child, hidden);
      return;
    }
    const material = Array.isArray(object.material) ? object.material[0] : object.material;
    const opacity = material?.transparent ? (material.opacity ?? 1) : 1;
    if (object.isMesh && !off && opacity >= 0.35 && object.geometry?.attributes?.position) {
      const { position, normal, color, glow } = object.geometry.attributes;
      const index = object.geometry.index;
      const tint = material?.color ?? { r: 1, g: 1, b: 1 };
      // What it is set to draw of its shape: a place's mesh ends in far shapes that are not drawn from near (see farshapes.js).
      const { start, count: drawn } = object.geometry.drawRange;
      const count = Math.min(index ? index.count : position.count, start + drawn);
      const copies = object.isInstancedMesh ? object.count : 1;
      for (let copy = 0; copy < copies; copy++) {
        matrix.copy(object.matrixWorld);
        const own = [tint.r, tint.g, tint.b];
        if (object.isInstancedMesh) {
          object.getMatrixAt(copy, matrix);
          matrix.premultiply(object.matrixWorld);
          const colours = object.instanceColor;
          if (colours) [0, 1, 2].forEach(k => (own[k] *= colours.getComponent(copy, k)));
        }
        normalMatrix.getNormalMatrix(matrix);
        for (let t = start; t + 2 < count; t += 3) {
          const triangle = {
            p: new Float32Array(9),
            n: normal ? new Float32Array(9) : null,
            c: new Float32Array(9),
            glow: null,
          };
          for (let k = 0; k < 3; k++) {
            const i = index ? index.getX(t + k) : t + k;
            v.fromBufferAttribute(position, i)
              .applyMatrix4(matrix)
              .toArray(triangle.p, k * 3);
            if (normal)
              n.fromBufferAttribute(normal, i)
                .applyMatrix3(normalMatrix)
                .normalize()
                .toArray(triangle.n, k * 3);
            for (let axis = 0; axis < 3; axis++) {
              triangle.c[k * 3 + axis] = own[axis] * (color ? color.getComponent(i, axis) : 1);
            }
            if (glow && glow.getX(i) > 0) (triangle.glow ??= new Float32Array(3))[k] = glow.getX(i);
          }
          into.push(triangle);
        }
      }
    }
    for (const child of object.children) visit(child, off);
  };
  visit(root, false);
  return into;
}

/** A triangle of one colour, or of the three given, a corner each. */
function plain(corners, ...colours) {
  const c = new Float32Array(9);
  for (let k = 0; k < 3; k++) (colours[k] ?? colours[0]).toArray(c, k * 3);
  return { p: Float32Array.from(corners.flat()), n: null, c, glow: null };
}

/** A box as triangles of one colour: the person, the ground under a model. */
function box(x0, y0, z0, x1, y1, z1, colour, into) {
  const corners = [
    [x0, y0, z0],
    [x1, y0, z0],
    [x1, y1, z0],
    [x0, y1, z0],
    [x0, y0, z1],
    [x1, y0, z1],
    [x1, y1, z1],
    [x0, y1, z1],
  ];
  const faces = [
    [0, 3, 2, 1],
    [4, 5, 6, 7],
    [0, 1, 5, 4],
    [2, 3, 7, 6],
    [1, 2, 6, 5],
    [0, 4, 7, 3],
  ];
  const c = new THREE.Color(colour);
  for (const [a, b, d, e] of faces) {
    into.push(
      plain(
        [a, b, d].map(i => corners[i]),
        c,
      ),
      plain(
        [a, d, e].map(i => corners[i]),
        c,
      ),
    );
  }
}

// --- Drawing -----------------------------------------------------------------------------------------------------

const SUN = new THREE.Vector3(-0.45, 0.78, 0.44).normalize();
const encode = x =>
  Math.min(255, Math.max(0, Math.round(255 * (x < 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055))));

/** The sky at the top of a tile and at its foot, and what the sun and the sky give a surface, by day and at dusk. */
const DAY = { top: [0.52, 0.66, 0.8], foot: [0.72, 0.8, 0.86], sky: 0.4, up: 0.14, sun: 0.82, tint: [1, 1, 1] };
const DUSK = { top: [0.02, 0.03, 0.07], foot: [0.1, 0.08, 0.1], sky: 0.07, up: 0.03, sun: 0.05, tint: [0.8, 0.9, 1.2] };

/**
 * One tile: `triangles` seen from `eye` looking at `target`, `fov` degrees high, as `size` x `size` dots of three
 * bytes each. At `dusk` the light is nearly gone and the panes that light up at night are lit.
 */
export function draw(triangles, eye, target, fov, { size, dusk = false }) {
  const N = size * FINER;
  const light = dusk ? DUSK : DAY;
  const colour = new Float32Array(N * N * 3);
  const depth = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      for (let k = 0; k < 3; k++) colour[(y * N + x) * 3 + k] = light.top[k] + (light.foot[k] - light.top[k]) * (y / N);
    }
  }
  const forward = target.clone().sub(eye).normalize();
  const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(right, forward);
  const focal = N / 2 / Math.tan((fov * Math.PI) / 360);
  const s = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const lit = new Float32Array(9);
  const d = new THREE.Vector3();
  const face = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const nv = new THREE.Vector3();
  for (const { p, n, c, glow } of triangles) {
    let behind = false;
    for (let k = 0; k < 3 && !behind; k++) {
      d.set(p[k * 3] - eye.x, p[k * 3 + 1] - eye.y, p[k * 3 + 2] - eye.z);
      const z = d.dot(forward);
      behind = z < 0.3;
      s[k].set(N / 2 + (d.dot(right) / z) * focal, N / 2 - (d.dot(up) / z) * focal, 1 / z);
    }
    if (behind) continue;
    const [a, b, cc] = s;
    const area = (b.x - a.x) * (cc.y - a.y) - (cc.x - a.x) * (b.y - a.y);
    if (Math.abs(area) < 1e-9) continue;
    e1.set(p[3] - p[0], p[4] - p[1], p[5] - p[2]);
    e2.set(p[6] - p[0], p[7] - p[1], p[8] - p[2]);
    face.crossVectors(e1, e2).normalize();
    d.set(p[0] - eye.x, p[1] - eye.y, p[2] - eye.z);
    // Seen from behind, a face is lit as its other side.
    const turned = face.dot(d) > 0;
    for (let k = 0; k < 3; k++) {
      if (n) nv.fromArray(n, k * 3);
      else nv.copy(face);
      if (turned) nv.multiplyScalar(n && nv.dot(face) < 0 ? 1 : -1);
      const shine = light.sky + light.up * nv.y + light.sun * Math.max(0, nv.dot(SUN));
      // A pane that is lit shows its own light and hardly any of what falls on it, as in windowlight.js.
      const pane = dusk && glow ? Math.max(glow[k] - Math.floor(glow[k]) - 0.1, 0) * 1.25 : 0;
      for (let axis = 0; axis < 3; axis++) {
        const fallen = c[k * 3 + axis] * shine * light.tint[axis];
        lit[k * 3 + axis] = pane ? fallen * 0.15 + WINDOW_LIGHT.value.getComponent(axis) * pane : fallen;
      }
    }
    const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x, cc.x)));
    const x1 = Math.min(N - 1, Math.ceil(Math.max(a.x, b.x, cc.x)));
    const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y, cc.y)));
    const y1 = Math.min(N - 1, Math.ceil(Math.max(a.y, b.y, cc.y)));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const [px, py] = [x + 0.5, y + 0.5];
        const w0 = ((b.x - px) * (cc.y - py) - (cc.x - px) * (b.y - py)) / area;
        const w1 = ((cc.x - px) * (a.y - py) - (a.x - px) * (cc.y - py)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const near = w0 * a.z + w1 * b.z + w2 * cc.z;
        const at = y * N + x;
        if (near <= depth[at]) continue;
        depth[at] = near;
        for (let k = 0; k < 3; k++) colour[at * 3 + k] = w0 * lit[k] + w1 * lit[3 + k] + w2 * lit[6 + k];
      }
    }
  }
  const tile = new Uint8Array(size * size * 3);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      for (let k = 0; k < 3; k++) {
        let sum = 0;
        for (let dy = 0; dy < FINER; dy++) {
          for (let dx = 0; dx < FINER; dx++) sum += colour[((y * FINER + dy) * N + x * FINER + dx) * 3 + k];
        }
        tile[(y * size + x) * 3 + k] = encode(sum / (FINER * FINER));
      }
    }
  }
  return tile;
}

/** The tiles side by side, three to a row, with a thin white line between: a picture of four bytes a dot. */
function sheetOf(tiles, size) {
  const columns = Math.min(COLUMNS, tiles.length);
  const rows = Math.ceil(tiles.length / columns);
  const width = columns * size + (columns - 1) * GAP;
  const height = rows * size + (rows - 1) * GAP;
  const data = new Uint8Array(width * height * 4).fill(255);
  tiles.forEach((tile, i) => {
    const ox = (i % columns) * (size + GAP);
    const oy = Math.floor(i / columns) * (size + GAP);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++)
        data.set(tile.subarray((y * size + x) * 3, (y * size + x) * 3 + 3), ((oy + y) * width + ox + x) * 4);
    }
  });
  return { width, height, data };
}

/** Two pictures as one, the first above the second, with a grey line between them. */
export function pairOf(above, below) {
  const line = GAP * 3;
  const width = Math.max(above.width, below.width);
  const height = above.height + line + below.height;
  const data = new Uint8Array(width * height * 4).fill(255);
  for (let i = above.height * width * 4; i < (above.height + line) * width * 4; i += 4) data.set([96, 96, 96], i);
  for (const [picture, oy] of [
    [above, 0],
    [below, above.height + line],
  ]) {
    for (let y = 0; y < picture.height; y++) {
      data.set(picture.data.subarray(y * picture.width * 4, (y + 1) * picture.width * 4), (oy + y) * width * 4);
    }
  }
  return { width, height, data };
}

/** Where a camera stands to look at `centre` from `yaw` round it and `pitch` up, `distance` away. Yaw 0 looks from +Z. */
const from = (centre, yaw, pitch, distance) =>
  new THREE.Vector3(
    centre.x + Math.sin(yaw) * Math.cos(pitch) * distance,
    centre.y + Math.sin(pitch) * distance,
    centre.z + Math.cos(yaw) * Math.cos(pitch) * distance,
  );

// --- A model -----------------------------------------------------------------------------------------------------

/**
 * The model's parts with its panes given their light at night, as the game gives it to a building (see homes.js), or
 * nothing if it has no such panes. A model faces -Z and a building +Z, so it is turned back to face as the rest do.
 */
async function litPanes(name) {
  const { building } = await import('../src/world/landmarks/homes.js');
  const parts = new PartsBuilder();
  building(name)?.add(parts, { ry: Math.PI });
  if (parts.isEmpty) return [];
  const lit = gather(parts.mesh());
  return lit.some(triangle => triangle.glow) ? lit : [];
}

/**
 * The sheet of the model called `name`, as { picture, line }: the picture as four bytes a dot, and a line that says
 * what the model is and how big.
 */
export async function modelSheet(name, { size = 460 } = {}) {
  const found = model(name);
  if (!found) throw new Error(`There is no model called ${name}: models/${name}.glb is not there`);
  const near = gather(found.group());
  // A building's far shape is drawn with the building's glass on it, from as far off as it is rough (see homes.js).
  // The whole of it, or each piece of a kit that has a far shape of its own.
  const { building, farRowsOf, kitOf } = await import('../src/world/landmarks/homes.js');
  const stands = found.far.length && (['landmark', 'prop'].includes(found.kind) || kitOf(name)) ? farRowsOf(name) : [];
  let far = found.far.length ? gather(found.group(undefined, { far: true })) : [];
  if (stands.some(([, row]) => !row.why)) {
    const parts = new PartsBuilder();
    building(name).add(parts, { ry: Math.PI });
    const mesh = parts.mesh();
    const [thing] = mesh.geometry.userData.far;
    // What changes over as its far shape, and the pieces that have none as they are.
    mesh.geometry.setDrawRange(thing.near, mesh.geometry.userData.near - thing.near + thing.far);
    far = gather(mesh);
  }
  const bounds = new THREE.Box3();
  const v = new THREE.Vector3();
  for (const { p } of near) for (let k = 0; k < 9; k += 3) bounds.expandByPoint(v.fromArray(p, k));
  const extent = bounds.getSize(new THREE.Vector3());
  const centre = bounds.getCenter(new THREE.Vector3());
  const reach = Math.max(extent.x, extent.y, extent.z);
  // A patch of ground under it, and a person beside whatever is tall enough to be stood beside.
  const dressed = triangles => {
    const all = [...triangles];
    box(
      bounds.min.x - reach,
      -0.05,
      bounds.min.z - reach,
      bounds.max.x + reach,
      0,
      bounds.max.z + reach,
      '#8d9276',
      all,
    );
    if (extent.y > 2.2) {
      box(bounds.max.x + 0.6, 0, bounds.min.z - 0.2, bounds.max.x + 1.05, PERSON, bounds.min.z + 0.05, POST, all);
    }
    return all;
  };
  const fov = 16;
  const distance = (reach * 0.62) / Math.tan((fov * Math.PI) / 360);
  // A model faces -Z: its front left is seen from -X, -Z.
  const [frontLeft, rearRight, side, front, above] = [
    [Math.PI + 0.7, 0.3],
    [-0.7, 0.3],
    [Math.PI / 2, 0.06],
    [Math.PI, 0.06],
    [Math.PI + 0.5, 0.95],
  ];
  const seen = (triangles, [yaw, pitch], dusk = false) =>
    draw(dressed(triangles), from(centre, yaw, pitch, distance), centre, fov, { size, dusk });
  const tiles = [frontLeft, rearRight, side, front, above].map(view => seen(near, view));
  if (far.length) tiles.push(seen(far, frontLeft));
  const lit = await litPanes(name);
  if (lit.length) {
    // The third row starts under the first tile, whether or not there was a far shape to end the second with.
    while (tiles.length % COLUMNS) tiles.push(new Uint8Array(size * size * 3).fill(255));
    tiles.push(...[frontLeft, rearRight, front].map(view => seen(lit, view, true)));
  }
  const standsAs = stands
    .map(([row, stand]) => {
      const what = row === name ? 'its far shape' : `the far shape of its piece ${row.slice(name.length + 1)}`;
      if (stand.why) return `\n  set down as a building it is drawn near from any distance: ${stand.why}`;
      return (
        `\n  set down as a building ${what} takes over from ${stand.beyond.toFixed(0)} m` +
        (row === name ? '' : ` (${stand.triangles} triangles for ${stand.near})`) +
        `: it is ${stand.apart.toFixed(2)} m from the near shape at the most${stand.where ? ` (${stand.where})` : ''}, ` +
        `its outline ${stand.outline.toFixed(2)} m, ` +
        (stand.fit ? 'which is fit' : `and is to be within ${stand.within.toFixed(2)} m`)
      );
    })
    .join('');
  const line =
    `${name}: ${found.kind}, ${found.triangles} triangles near, ${far.length} far, ` +
    `${extent.x.toFixed(2)} wide x ${extent.y.toFixed(2)} high x ${extent.z.toFixed(2)} long${standsAs}`;
  return { picture: sheetOf(tiles, size), line };
}

// --- A place -----------------------------------------------------------------------------------------------------

/**
 * Whether the ground leaves the way clear from `eye` to `target`, both { x, y, z }: `heightAt(x, z)` is the ground's
 * height. The ends are left out, since both stand on it.
 */
export function clearWay(eye, target, heightAt) {
  for (let t = 0.05; t < 0.9; t += 0.05) {
    const [x, y, z] = ['x', 'y', 'z'].map(axis => eye[axis] + (target[axis] - eye[axis]) * t);
    if (heightAt(x, z) > y - 0.3) return false;
  }
  return true;
}

/**
 * Where a driver's camera stands to see the point `seen`, `distance` away from it and CAMERA_HEIGHT above the ground:
 * on the side nearest to `yaw` that no hill hides it from. Where a hill stands in the way all round, the camera is
 * raised until one side is clear. Gives { eye, yaw, raised }, `raised` being how far it was raised, in metres.
 */
export function driversView(seen, distance, yaw, heightAt) {
  const round = Array.from({ length: 24 }, (_, k) => yaw + (k * Math.PI) / 12);
  const apart = other => Math.abs(Math.atan2(Math.sin(other - yaw), Math.cos(other - yaw)));
  for (const raised of [0, 3, 7, 13, 22, 36, 60]) {
    const clear = round
      .map(at => {
        const eye = from(seen, at, 0, distance);
        eye.y = heightAt(eye.x, eye.z) + CAMERA_HEIGHT + raised;
        return { eye, yaw: at, raised };
      })
      .filter(({ eye }) => clearWay(eye, seen, heightAt));
    if (clear.length) return clear.reduce((best, one) => (apart(one.yaw) < apart(best.yaw) ? one : best));
  }
  return { eye: from(seen, yaw, 0.6, distance), yaw, raised: Infinity };
}

let world = null;
/** What a place is drawn from: the places, each landmark's builder, the ground's height and its colours. */
async function theWorld() {
  if (world) return world;
  const [{ PLACES }, { LANDMARKS }, { terrainHeight }, { groundColors, groundColorAt }, { runToEnd }] =
    await Promise.all([
      import('../src/dev/places.js'),
      import('../src/dev/landmarks.js'),
      import('../src/world/terrain.js'),
      import('../src/world/groundcolor.js'),
      import('../src/core/slices.js'),
    ]);
  const colours = groundColors();
  const built = new Map();
  let whole = null;
  /** The group the landmark called `name` is built in: on its own where it has a builder of its own, or with the whole world. */
  const landmark = async name => {
    if (built.has(name)) return built.get(name);
    let group = null;
    if (LANDMARKS[name]) {
      group = new THREE.Group();
      const made = LANDMARKS[name](group, []);
      // One built a slice at a time is run to its end.
      if (typeof made?.next === 'function') runToEnd(made);
    } else {
      const [{ buildScenery }, { buildLandmarks }] = await Promise.all([
        import('../src/world/scenery.js'),
        import('../src/world/landmarks/index.js'),
      ]);
      if (!whole) {
        const scene = new THREE.Scene();
        whole = buildLandmarks(scene, [...buildScenery(scene).obstacles]);
      }
      group = whole.places[name]?.group ?? null;
    }
    built.set(name, group);
    return group;
  };
  return (world = { PLACES, landmark, terrainHeight, groundColour: (x, z, out) => groundColorAt(colours, x, z, out) });
}

/** The ids of the places a sheet can be drawn of. */
export async function placeIds() {
  return (await import('../src/dev/places.js')).PLACES.map(place => place.id);
}

/** The sheet of the place called `id`, as { picture, line }. */
export async function placeSheet(id, { size = 460 } = {}) {
  const { PLACES, landmark, terrainHeight, groundColour } = await theWorld();
  const place = PLACES.find(one => one.id === id);
  if (!place) throw new Error(`There is no place called ${id}: npm run sheet -- places lists them`);
  const group = await landmark(place.landmark);
  if (!group) throw new Error(`${id}: its landmark, ${place.landmark}, was not built`);
  const { x, z, radius } = place;
  // Only what stands within the frame, so that a village does not hide the house that is looked at.
  const keep = radius * 2.2;
  const standing = gather(group).filter(({ p }) => Math.hypot(p[0] - x, p[2] - z) < keep);
  // The ground under it, in squares, each corner in the ground's colour there.
  const step = Math.max(1, radius / 14);
  const ground = [];
  const colourAt = (gx, gz) => {
    const colour = new THREE.Color();
    groundColour(gx, gz, colour);
    return colour;
  };
  for (let gx = x - keep; gx < x + keep; gx += step) {
    for (let gz = z - keep; gz < z + keep; gz += step) {
      const square = [
        [gx, gz],
        [gx + step, gz],
        [gx + step, gz + step],
        [gx, gz + step],
      ].map(([px, pz]) => ({ at: [px, terrainHeight(px, pz) - 0.03, pz], colour: colourAt(px, pz) }));
      for (const corners of [
        [0, 2, 1],
        [0, 3, 2],
      ]) {
        ground.push(
          plain(
            corners.map(i => square[i].at),
            ...corners.map(i => square[i].colour),
          ),
        );
      }
    }
  }
  const y = terrainHeight(x, z);
  let top = y;
  for (const { p } of standing) if (Math.hypot(p[0] - x, p[2] - z) < radius) top = Math.max(top, p[1], p[4], p[7]);
  const centre = new THREE.Vector3(x, (y + top) / 2, z);
  const all = [...standing, ...ground];
  const px = x + radius * 0.8;
  box(px, terrainHeight(px, z), z - 0.12, px + 0.45, terrainHeight(px, z) + PERSON, z + 0.12, POST, all);
  const fov = 38;
  const distance = (Math.max(radius, (top - y) * 0.7) * 0.95) / Math.tan((fov * Math.PI) / 360);
  const sides = [0.6, 0.6 + Math.PI / 2, 0.6 + Math.PI, 0.6 - Math.PI / 2].map(yaw => from(centre, yaw, 0.3, distance));
  const tiles = sides.map(eye => draw(all, eye, centre, fov, { size }));
  // Where a driver's camera would be, a little over three metres up: from far enough back for all of it to be in the
  // picture, and from another side a car's length or two away. Both look from where its foot can be seen.
  const foot = new THREE.Vector3(x, y + Math.max(0.5, (top - y) * 0.15), z);
  const back = driversView(foot, Math.max(radius * 2.1, 14), 0.2, terrainHeight);
  const close = driversView(foot, Math.max(radius * 1.15, 14), back.yaw + Math.PI * 0.8, terrainHeight);
  for (const { eye } of [back, close]) tiles.push(draw(all, eye, centre, 50, { size }));
  if (standing.some(triangle => triangle.glow)) {
    tiles.push(...[sides[0], sides[2]].map(eye => draw(all, eye, centre, fov, { size, dusk: true })));
    tiles.push(draw(all, close.eye, centre, 50, { size, dusk: true }));
  }
  const raised = Math.max(back.raised, close.raised);
  const hidden = raised ? `, a driver's camera raised ${raised} m to see over the hill in its way` : '';
  const line = `${id}: ${standing.length} triangles within ${keep.toFixed(0)} m of (${x.toFixed(0)}, ${z.toFixed(0)})${hidden}`;
  return { picture: sheetOf(tiles, size), line };
}

// --- From the command line ---------------------------------------------------------------------------------------

async function main(args) {
  const option = (name, otherwise) => {
    const i = args.indexOf(`--${name}`);
    return i < 0 ? otherwise : args.splice(i, 2)[1];
  };
  const flag = name => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 && args.splice(i, 1).length > 0;
  };
  const out = option('out', 'artifacts/sheets');
  const size = +option('size', 460);
  const beside = option('beside', null);
  const before = flag('before');
  const [what, ...names] = args;
  if (what === 'places') return console.log((await placeIds()).join('\n'));
  if (!['model', 'place'].includes(what) || !names.length || !(size > 0)) {
    return console.log(
      'npm run sheet -- model <name>... | place <id>... | places   [--out folder] [--size 460] [--before] [--beside picture.png]',
    );
  }
  mkdirSync(out, { recursive: true });
  for (const name of names) {
    const { picture, line } = await (what === 'model' ? modelSheet : placeSheet)(name, { size });
    const stem = join(out, `${what}-${name}`);
    const file = before ? `${stem}.before.png` : `${stem}.png`;
    writeFileSync(file, png(picture));
    console.log(`${line} -> ${file}`);
    if (before) continue;
    const earlier = beside ?? (existsSync(`${stem}.before.png`) ? `${stem}.before.png` : null);
    if (!earlier) continue;
    writeFileSync(`${stem}.pair.png`, png(pairOf(pictureOf(readFileSync(earlier)), picture)));
    console.log(`  with ${earlier} above it -> ${stem}.pair.png`);
  }
}

if (process.argv[1] === here) {
  await main(process.argv.slice(2));
  // What was built may have left timers running.
  process.exit(0);
}
