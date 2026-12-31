// The residents' cars that stand parked for good in the town: a saloon, a small off-roader and a
// longer one, each a model made in Blender that the garage and the traffic have too (see
// models/README.md). The ones near the camera are drawn whole, each kind in a mesh of its own, and
// all the rest in their far shapes in one mesh, so a full car park costs one mesh from far off and
// no more than four near to, and few of its cars are ever drawn whole.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import {
  FAR_GLASS,
  farPanes,
  fileOf,
  hasFarPanes,
  satinMaterial,
  satinPaint,
  wheelNodesOf,
} from '../../vehicles/modelled.js';
import { bakeModel, travellerSlices } from '../../vehicles/modelledtraveller.js';
import { PartsBuilder } from '../build.js';
import { TINTED_COLOR } from '../detail.js';
import { bakeCar, familyCar } from './newtownkit.js';

/** The file of each kind of car: they stand empty, with nothing on their roofs. */
const FILES = ['saloon', 'shorty', 'offroader'];
/** Nearer to the camera than this, in metres, a car is drawn whole, but only so many of them: the nearest. */
const WHOLE_WITHIN = 40;
const MOST_WHOLE = 5;
/** How far out its panes are set when it is drawn whole. */
const PROUD = 0.012;
/** A sphere this big holds any of them. */
const REACH = 3.2;

/** The satin paint of the other models, with each car's own colour where its `tinted` corners are. */
const paint = satinPaint('#ffffff', { own: true });
const sheen = paint.onBeforeCompile;
paint.name = 'parked cars';
paint.onBeforeCompile = (shader, renderer) => {
  sheen.call(paint, shader, renderer);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float tinted;')
    .replace('#include <color_vertex>', TINTED_COLOR);
};
paint.customProgramCacheKey = () => 'parked cars';

/** The shape in `parts`, whose first `corners` corners take the car's own colour. */
function tintable(geometry, corners) {
  const tinted = new Float32Array(geometry.attributes.position.count).fill(1, 0, corners);
  geometry.setAttribute('tinted', new THREE.BufferAttribute(tinted, 1));
  return geometry;
}

/**
 * The windows of a car as they are, with their own round normals, and no colour yet. They stand
 * out a little more than in the file, since the dark inside of a car comes through where a pane
 * curves: glass that is see-through hides that, and these are not.
 */
function darkPanes({ attributes: { position, normal } }) {
  const out = new Float32Array(position.count * 3);
  for (let i = 0; i < out.length; i++) out[i] = position.array[i] + normal.array[i] * PROUD;
  const panes = new THREE.BufferGeometry().setAttribute('normal', normal);
  panes.setAttribute('position', new THREE.BufferAttribute(out, 3));
  panes.setAttribute('color', new THREE.BufferAttribute(new Float32Array(position.count * 3).fill(1), 3));
  // It is what tells a PartsBuilder to keep them.
  panes.userData.shade = new Float32Array(position.count).fill(1);
  return panes;
}

/** Panes that stand proud of a car, with a back to each, as they are seen past the edge of it from behind. */
function bothFaces({ attributes: { position } }) {
  const corners = [];
  for (const order of [
    [0, 1, 2],
    [0, 2, 1],
  ])
    for (let i = 0; i < position.count; i += 3)
      for (const k of order) corners.push(position.getX(i + k), position.getY(i + k), position.getZ(i + k));
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
}

/** A kind of car standing over the origin and facing -Z: its shape near to, and what adds one as it is from far off to others, or null if there is no such model. */
function* shapesOf(file) {
  const model = yield* travellerSlices(file, { paint: '#ffffff', without: ['cargo'] });
  if (!model) return null;
  yield 'cars';
  const near = new PartsBuilder();
  bakeModel(near, { ...model, glass: null }, new THREE.Matrix4());
  near.add(darkPanes(model.glass), FAR_GLASS);
  yield 'cars';
  const found = fileOf(file);
  // A traveller stands with its middle over the origin, wherever that is in the file.
  const shift = model.wheelsAt[0].z - wheelNodesOf(found)[0].modelPosition.z;
  const panes = hasFarPanes(found) ? null : bothFaces(farPanes(found.node('glass').geometry));
  yield 'cars';
  /** Adds one in `color` to `parts`, standing where `place` has it. */
  const addFar = (parts, color, place) => {
    const from = place.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, shift));
    for (const node of found.far) parts.add(node.geometry, node.name === 'far.painted' ? color : null, from);
    if (panes) parts.add(panes, FAR_GLASS, from);
  };
  const shape = yield* near.geometrySlices();
  yield 'cars';
  return { near: tintable(shape, model.parts.parts[0].attributes.position.count), addFar };
}

/** Every car of a place, near and far. It is a LOD that sees to its cars one by one. */
class CarPark extends THREE.LOD {
  /** Of `kinds` of { shapes, spots }, with `far` the mesh of the far shapes of all of them (see farMeshSlices). */
  constructor(kinds, far) {
    super();
    /** Every car, and where its corners are in the mesh of the far shapes: `from` and up to `to`. */
    this.spots = kinds.flatMap(({ spots }) => spots);
    /** The same, the nearest to the camera first. */
    this.order = [...this.spots];
    const sphere = new THREE.Box3().setFromPoints(this.spots.map(({ at }) => at)).getBoundingSphere(new THREE.Sphere());
    sphere.radius += REACH;
    const near = new THREE.Group();
    this.kinds = kinds.map(({ shapes, spots }) => {
      const mesh = new THREE.InstancedMesh(shapes.near, paint, spots.length);
      mesh.setColorAt(0, spots[0].color);
      // Its shadow is that of its far shape, which costs a small part of what its own would.
      mesh.receiveShadow = true;
      mesh.boundingSphere = sphere;
      near.add(mesh);
      return { spots, mesh };
    });
    this.far = far;
    // Which of its corners are drawn is said by its index: those of the cars drawn whole come last,
    // and are only drawn for their shadows.
    this.far.onBeforeShadow = () => this.far.geometry.setDrawRange(0, Infinity);
    this.far.onAfterShadow = () => this.far.geometry.setDrawRange(0, this.shown);
    this.far.geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(far.geometry.attributes.position.count), 1));
    this.addLevel(near, 0);
    this.addLevel(this.far, WHOLE_WITHIN);
    this.sort(() => false);
  }

  /** Puts each car into the mesh of its kind or that of the far shapes, as `isNear(spot)` says. */
  sort(isNear) {
    let changed = false;
    for (const spot of this.spots) {
      const whole = isNear(spot);
      changed ||= spot.whole !== whole;
      spot.whole = whole;
    }
    if (!changed) return;
    for (const { spots, mesh } of this.kinds) {
      mesh.count = 0;
      for (const { whole, matrix, color } of spots) {
        if (!whole) continue;
        mesh.setMatrixAt(mesh.count, matrix);
        mesh.setColorAt(mesh.count, color);
        mesh.count += 1;
      }
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
    const { geometry } = this.far;
    let count = 0;
    for (const whole of [false, true]) {
      for (const spot of this.spots) {
        if (spot.whole === whole) for (let i = spot.from; i < spot.to; i++) geometry.index.array[count++] = i;
      }
      if (!whole) this.shown = count;
    }
    geometry.index.needsUpdate = true;
    geometry.setDrawRange(0, this.shown);
  }

  /** Called as the scene is drawn (see THREE.LOD). A place in the town is not moved, so its cars are where they say. */
  update(camera) {
    const eye = camera.matrixWorld.elements;
    for (const spot of this.spots) spot.away = Math.hypot(spot.at.x - eye[12], spot.at.z - eye[14]);
    this.order.sort((a, b) => a.away - b.away);
    const limit = Math.min(WHOLE_WITHIN, this.order[MOST_WHOLE]?.away ?? Infinity);
    this.sort(({ away }) => away < limit);
  }
}

/** One mesh of the far shapes of every car of `kinds`, each told where its corners are in it, a slice at a time (see core/slices.js). */
function* farMeshSlices(kinds) {
  const parts = new PartsBuilder();
  let corners = 0;
  for (const { shapes, spots } of kinds)
    for (const [k, spot] of spots.entries()) {
      if (k % 8 === 7) yield 'cars';
      const before = parts.parts.length;
      spot.from = corners;
      shapes.addFar(parts, spot.color, spot.matrix);
      for (const part of parts.parts.slice(before)) corners += part.attributes.position.count;
      spot.to = corners;
    }
  yield 'cars';
  return yield* parts.meshSlices({ material: satinMaterial });
}

/** The shape of each kind, made for the first place that has cars and shared by all of them. */
const shapes = new Map();

/**
 * The cars of a place, one after another: `park(paint, kind, { x, y, z, heading })` stands one
 * there, and `object()` is all of them, to add to the scene, or null for none. Where the models
 * could not be had they are built in code, into `parts` with the rest of the place.
 */
export const parkedCars = parts => runToEnd(parkedCarsSlices(parts));

/** The same, a slice at a time (see core/slices.js). */
export function* parkedCarsSlices(parts) {
  const kinds = [];
  for (const file of FILES) {
    if (fileOf(file) && !shapes.has(file)) shapes.set(file, yield* shapesOf(file));
    yield 'cars';
    kinds.push(fileOf(file) ? shapes.get(file) : null);
  }
  const spots = FILES.map(() => []);
  return {
    park(color, kind, at) {
      if (!kinds[kind]) return bakeCar(parts, familyCar(color, kind), at);
      const matrix = new THREE.Matrix4().makeRotationY(at.heading).setPosition(at.x, at.y, at.z);
      spots[kind].push({ at: new THREE.Vector3(at.x, at.y, at.z), matrix, color: new THREE.Color(color) });
    },
    object() {
      return runToEnd(this.objectSlices());
    },
    /** The same, a slice at a time. */
    *objectSlices() {
      const used = kinds.map((kind, i) => ({ shapes: kind, spots: spots[i] })).filter(kind => kind.spots.length);
      if (!used.length) return null;
      const far = yield* farMeshSlices(used);
      yield 'cars';
      return new CarPark(used, far);
    },
  };
}
