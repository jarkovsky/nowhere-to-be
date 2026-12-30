// Creatures that are made of pieces turning on each other, a place's worth of them in one mesh and one draw
// call: as createPosedMesh does for trains, but with normals that turn with the pieces, for the round shapes of
// models made in Blender, and with no more sent to the graphics card in a frame than has moved.
import * as THREE from 'three';
import { smoothColorMaterial } from '../build.js';
import { gathered } from '../corners.js';
import { model } from '../models.js';
import { moveVertices } from '../posed.js';

const world = new THREE.Matrix4();
const turned = new THREE.Quaternion();
const point = new THREE.Vector3();

/** Turns the normals `from` to `to` of `base` by the matrix whose elements are `m`, into `out`: near enough for pieces stretched a little. */
function turnNormals(base, out, from, to, m) {
  for (let k = from * 3; k < to * 3; k += 3) {
    const [x, y, z] = [base[k], base[k + 1], base[k + 2]];
    const nx = m[0] * x + m[4] * y + m[8] * z;
    const ny = m[1] * x + m[5] * y + m[9] * z;
    const nz = m[2] * x + m[6] * y + m[10] * z;
    const long = Math.hypot(nx, ny, nz) || 1;
    out[k] = nx / long;
    out[k + 1] = ny / long;
    out[k + 2] = nz / long;
  }
}

/** What of `geometry` a creature is drawn with, each corner kept once, however many triangles meet in it. */
function drawnOf(geometry) {
  const plain = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) plain.setAttribute(name, geometry.attributes[name]);
  return gathered(plain);
}

/**
 * A place's creatures, in a group set down at `middle`. `add(parent, at, geometry)` puts in a piece at `at` on
 * the piece `parent`, or on its own if that is null, and gives it back to be moved by its `at`, `turn` and
 * `size`; without a geometry it is only a frame for others. `done(reach)` makes the mesh, which is seen within
 * `reach` metres of the middle, and `pose()` moves the mesh to where the pieces have been put.
 */
export function createTroupe(group, middle) {
  group.position.set(middle.x, middle.y, middle.z);
  const pieces = [];
  let [position, normal] = [];
  let [base, facing] = [];
  return {
    add(parent, at, geometry = null) {
      const piece = {
        parent,
        at: new THREE.Vector3(...at),
        turn: new THREE.Euler(0, 0, 0, 'YXZ'),
        size: new THREE.Vector3(1, 1, 1),
        world: new THREE.Matrix4(),
        held: new Float64Array(16),
        geometry: geometry && !geometry.index ? drawnOf(geometry) : geometry,
        first: 0,
        last: 0,
      };
      pieces.push(piece);
      return piece;
    },
    done(reach) {
      shapes.clear();
      let [corners, index] = [0, []];
      const drawn = pieces.filter(piece => piece.geometry);
      for (const piece of drawn) {
        piece.first = corners;
        for (const k of piece.geometry.index.array) index.push(k + corners);
        corners += piece.geometry.attributes.position.count;
        piece.last = corners;
      }
      const all = name => {
        const values = new Float32Array(corners * 3);
        for (const piece of drawn) values.set(piece.geometry.attributes[name].array, piece.first * 3);
        return values;
      };
      [base, facing] = [all('position'), all('normal')];
      const geometry = new THREE.BufferGeometry();
      position = new THREE.BufferAttribute(base.slice(), 3).setUsage(THREE.DynamicDrawUsage);
      normal = new THREE.BufferAttribute(facing.slice(), 3).setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('position', position);
      geometry.setAttribute('normal', normal);
      geometry.setAttribute('color', new THREE.BufferAttribute(all('color'), 3));
      geometry.setIndex(index);
      geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), reach);
      for (const piece of drawn) piece.geometry = null;
      const mesh = new THREE.Mesh(geometry, smoothColorMaterial);
      mesh.castShadow = true;
      this.pose();
      group.add(mesh);
      return mesh;
    },
    pose() {
      let [from, to] = [Infinity, -1];
      for (const piece of pieces) {
        world.compose(piece.at, turned.setFromEuler(piece.turn), piece.size);
        if (piece.parent) piece.world.multiplyMatrices(piece.parent.world, world);
        else piece.world.copy(world);
        const { elements } = piece.world;
        if (piece.last === piece.first || elements.every((value, k) => value === piece.held[k])) continue;
        piece.held.set(elements);
        moveVertices(base, position.array, piece.first, piece.last, elements);
        turnNormals(facing, normal.array, piece.first, piece.last, elements);
        from = Math.min(from, piece.first);
        to = Math.max(to, piece.last);
      }
      if (to < 0) return;
      for (const attribute of [position, normal]) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(from * 3, (to - from) * 3);
        attribute.needsUpdate = true;
      }
    },
  };
}

/** A part of a model with some of its colours changed: `paints` is [what it was, what it is to be], as '#rrggbb'. */
export function repainted(node, paints) {
  const geometry = node.geometry.clone();
  const [{ array }, { base, shade }] = [geometry.attributes.color, node];
  const pairs = paints.map(pair => pair.map(tone => new THREE.Color(tone)));
  for (let i = 0; i < shade.length; i++) {
    const [r, g, b] = [base[i * 3], base[i * 3 + 1], base[i * 3 + 2]];
    const pair = pairs.find(([was]) => Math.abs(was.r - r) + Math.abs(was.g - g) + Math.abs(was.b - b) < 0.012);
    if (pair)
      pair[1]
        .clone()
        .multiplyScalar(shade[i])
        .toArray(array, i * 3);
  }
  return geometry;
}

/** The shapes of the models that are being put into a troupe, by the model, its part and how it is looked at: every bird of a flock is of the same ones. */
const shapes = new Map();

/** The shape of the part `node` of the model `name` as `look` has it (see addModel). */
function shapeOf(name, node, { turn = Math.PI, turns = {}, paints = null }) {
  const own = turns[node.name] ?? turn;
  const key = `${name} ${node.name} ${own} ${paints}`;
  if (!shapes.has(key)) {
    const geometry = paints ? repainted(node, paints) : node.geometry.clone();
    shapes.set(key, drawnOf(geometry.applyMatrix4(world.makeRotationY(own))));
  }
  return shapes.get(key);
}

/** Gets the shapes of the model `name` ready for addModel with the same `look`, a slice for each of its parts (see core/slices.js). */
export function* modelReady(name, look = {}) {
  for (const node of model(name)?.parts ?? []) {
    if (look.without?.includes(node.name)) continue;
    shapeOf(name, node, look);
    yield name;
  }
}

/**
 * Puts the model `name` into a troupe, one piece for each of its parts, turned by `turn` from facing -z, with the
 * point `high` metres up it as its origin. `turns` gives a part another turn of its own, `paints` changes
 * its colours (see repainted) and `without` leaves parts out. Gives back the pieces by their parts' names, each
 * with `rest`, where it is when nothing has moved it; or null if there is no such model.
 */
export function addModel(troupe, name, parent = null, look = {}) {
  const { turn = Math.PI, high = 0, without = [] } = look;
  const made = model(name);
  if (!made) return null;
  const pieces = {};
  const around = new THREE.Matrix4().makeRotationY(turn);
  const origin = new THREE.Vector3(0, high, 0);
  for (const node of made.parts) {
    if (without.includes(node.name)) continue;
    const on = node.parent && pieces[node.parent.name];
    // Its first part is the one the rest hang from.
    const root = Object.keys(pieces).length === 0;
    let geometry = shapeOf(name, node, look);
    const from = on && on !== pieces[made.parts[0].name] ? node.parent.modelPosition : origin;
    point.copy(node.modelPosition).sub(from).applyMatrix4(around);
    if (root) geometry = geometry.clone().translate(point.x, point.y, point.z);
    const at = root ? [0, 0, 0] : point.toArray();
    const piece = troupe.add(root ? parent : (on ?? pieces[made.parts[0].name]), at, geometry);
    piece.rest = piece.at.clone();
    pieces[node.name] = piece;
  }
  return pieces;
}
