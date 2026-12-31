// The models made in Blender (see models/README.md): vehicles, machines and animals whose shapes
// are too round or too many to type in as boxes. `model(name)` hands one over at once, wherever
// it is asked for: in a page the models have arrived in one file before anything is built (see
// scripts/modelpack.mjs), but for those only a far land uses, which come in that land's pack before
// any of it is built (see landpacks.js), and those only places built after the start use, which come
// in packs of their own before those places are built (see placepacks.js); and in Node, for the tests
// and the scripts, each is read from models/ the first time it is wanted. Where there is no such
// model, or the file could not be fetched, it gives null, and whoever asked builds the thing in code
// as before.
//
// A model is a tree of named nodes. A node with a shape has a geometry in its own frame, its
// origin at the hinge it turns about; a node without one is a point (where a number plate goes,
// the tip of a bucket). Each geometry is made the first time it is asked for and then shared by
// everything that draws it, on any number of meshes: so nobody may move its points, dispose of
// it or let go of its numbers. Take a copy (`geometry.clone()`) for any of those; adding it to a
// PartsBuilder copies it already.
import * as THREE from 'three';
import { smoothColorMaterial } from './build.js';
import { readGlb } from './glb.js';
import { expandBase, expandMesh, modelsIn, packModel } from './modelpack.js';
import { fetchPacked } from './pack.js';

/* global __MODEL_PACK__, process */

/** Where a page fetches the models from, set when it is built or served: there is none in Node. */
const ADDRESS = typeof __MODEL_PACK__ === 'undefined' ? null : __MODEL_PACK__;

/** What the file of models holds (see modelpack.js), or null if it can't be had or read. */
async function fetchModels(address) {
  try {
    const file = await fetchPacked(address);
    return { models: modelsIn(file), elsewhere: file.elsewhere, later: file.later ?? {} };
  } catch (error) {
    console.warn('The models could not be loaded, so everything is built in code:', error);
    return null;
  }
}

const fetched = ADDRESS ? await fetchModels(ADDRESS) : null;
/** The models in hand in a page, as kept, by the pack they came in: the page's own, each far land's while it is here, and those of the places built after the start. */
const packs = new Map([['', fetched?.models ?? {}]]);

// The folder is named apart from this file's own address, so the build doesn't take it for a file to ship.
const here = import.meta.url;
const folder = () => new URL('../../models/', here);
const files = () => process.getBuiltinModule('node:fs');

/** A model's file read from models/ in Node, as kept, or null if there is none of that name. */
function readModel(name) {
  if (!/^[a-z0-9]+$/.test(name)) return null;
  const file = new URL(`${name}.glb`, folder());
  if (!files().existsSync(file)) return null;
  return packModel(readGlb(files().readFileSync(file), `models/${name}.glb`));
}

/** The linear value of each of the 256 levels a base colour is kept in: what a Color set from '#rrggbb' holds. */
const LINEAR = Float32Array.from(
  { length: 256 },
  (_, level) => new THREE.Color().setRGB(level / 255, 0, 0, THREE.SRGBColorSpace).r,
);

const position = new THREE.Vector3();
const quaternion = new THREE.Quaternion();
const scale = new THREE.Vector3();

class ModelNode {
  constructor(kept, parent, shapes) {
    /** Its name in the file: 'trim', 'wheel.fl', 'plate.front'. */
    this.name = kept.name;
    /** The node it hangs from and moves with, or null, and those that hang from it. */
    this.parent = parent;
    this.children = [];
    parent?.children.push(this);
    /** Its place in its parent, and the same as one matrix. Not to be changed. */
    this.position = new THREE.Vector3(...kept.translation);
    this.quaternion = new THREE.Quaternion(...kept.rotation);
    this.scale = new THREE.Vector3(...kept.scale);
    this.matrix = new THREE.Matrix4().compose(this.position, this.quaternion, this.scale);
    /** Its place in the model as it stands at rest: one matrix, and where it is and how it is turned. */
    this.modelMatrix = parent ? parent.modelMatrix.clone().multiply(this.matrix) : this.matrix.clone();
    this.modelMatrix.decompose(position, quaternion, scale);
    this.modelPosition = position.clone();
    this.modelQuaternion = quaternion.clone();
    /** A point has no shape, only a place. */
    this.isPoint = kept.mesh < 0;
    /** Whether it is the simple shape drawn in place of the whole model far away. */
    this.isFar = kept.name === 'far' || kept.name.startsWith('far.');
    this.shape = this.isPoint ? null : shapes[kept.mesh];
    /** How many triangles its shape has. */
    this.triangles = this.shape ? this.shape.kept.index.length / 3 : 0;
  }

  /**
   * Its shape in its own frame: every triangle with corners of its own, each with a position, a
   * normal and a colour, the colour being its base colour times its baked shade. Shared: see the
   * top of this file. `geometry.userData.shade` is the shade of each corner. Null for a point.
   * It is kept only for as long as something draws it: many are wanted just once, to be made part
   * of a bigger shape, and spread out they take several times the room they do in the file.
   */
  get geometry() {
    const { shape } = this;
    if (!shape) return null;
    let geometry = shape.geometry?.deref();
    if (!geometry) {
      const spread = expandMesh(shape.kept, LINEAR);
      geometry = new THREE.BufferGeometry();
      for (const name of ['position', 'normal', 'color']) {
        geometry.setAttribute(name, new THREE.BufferAttribute(spread[name], 3));
      }
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
      geometry.userData = { shared: true, shade: spread.shade };
      shape.geometry = new WeakRef(geometry);
    }
    return geometry;
  }

  /** The base colour of each corner of its shape on its own, three numbers a corner, as the geometry orders them. */
  get base() {
    const { shape } = this;
    if (!shape) return null;
    return (shape.base ??= expandBase(shape.kept, LINEAR));
  }

  /** The baked shade of each corner of its shape, from 1 in the open down to about a half. */
  get shade() {
    return this.geometry?.userData.shade ?? null;
  }
}

class Model {
  constructor(name, kept) {
    this.name = name;
    /** What the file says it is, which sets its budget: 'garage', 'livery', 'traffic', 'machine', 'animal', 'landmark', 'prop'. */
    this.kind = kept.kind;
    // Nodes that draw the same mesh (the four wheels) share one shape, and so one geometry.
    const shapes = kept.meshes.map(mesh => ({ kept: mesh, geometry: null, base: null }));
    /** Every node by its name, each parent before its children. */
    this.nodes = new Map();
    const made = [];
    for (const node of kept.nodes) {
      made.push(new ModelNode(node, made[node.parent] ?? null, shapes));
      this.nodes.set(node.name, made.at(-1));
    }
    /** The nodes with a shape, without the far shape; the points; and the far shape's nodes, if it has one. */
    this.parts = made.filter(node => !node.isPoint && !node.isFar);
    this.points = made.filter(node => node.isPoint);
    this.far = made.filter(node => node.isFar);
    /** How many triangles the whole model has, drawn near. */
    this.triangles = this.parts.reduce((sum, node) => sum + node.triangles, 0);
  }

  /** The node called `name`, or null. */
  node(name) {
    return this.nodes.get(name) ?? null;
  }

  /**
   * The model as objects to put in a scene: a new Group each time, with a Mesh for every node
   * that has a shape and an empty Object3D for every point, named and nested as in the file,
   * each at its place in its parent, standing at rest. The meshes share the model's
   * geometries. `material` is the material for every mesh, or a function that is given a
   * node and returns its material. The far shape is left out unless `far` is true, in which case
   * only it is made.
   */
  group(material = smoothColorMaterial, { far = false } = {}) {
    const root = new THREE.Group();
    root.name = this.name;
    const objects = new Map();
    for (const node of this.nodes.values()) {
      if (far ? !node.isFar : node.isFar) continue;
      const drawn = (typeof material === 'function' ? material(node) : material) ?? smoothColorMaterial;
      const object = node.isPoint ? new THREE.Object3D() : new THREE.Mesh(node.geometry, drawn);
      object.name = node.name;
      object.position.copy(node.position);
      object.quaternion.copy(node.quaternion);
      object.scale.copy(node.scale);
      if (object.isMesh) object.castShadow = object.receiveShadow = true;
      objects.set(node, object);
      (objects.get(node.parent) ?? root).add(object);
    }
    return root;
  }
}

const models = new Map();

/** Takes the models that came in the pack called `id`, a far land's or a place's ({ name: kept }). */
export function takeModels(id, kept) {
  packs.set(id, kept);
  for (const name in kept) models.delete(name);
}

/** Lets go of them again. What was already made of them stays as it is. */
export function letGoOfModels(id) {
  for (const name in packs.get(id)) models.delete(name);
  packs.delete(id);
}

/** Who is told the name of every model asked for, if anybody. */
let heard = null;

/**
 * Has `listener(name)` told of every model asked for from now on, whether there is one of that name or not, and
 * gives back who was told until now, to be put back after. It is how the game, as it is built, finds out which
 * place wants which models (see landmarkCensus in landmarks/index.js).
 */
export function hearModels(listener) {
  const before = heard;
  heard = listener;
  return before;
}

/** A model that has arrived, as kept, or null. */
function arrived(name) {
  for (const kept of packs.values()) if (Object.hasOwn(kept, name)) return kept[name];
  // Nobody is to ask for a land's own, or a waiting place's, before its pack is here: they would draw blocks in its place.
  const comesIn = fetched?.elsewhere?.[name] ?? fetched?.later[name];
  if (comesIn) console.error(`The model ${name} was asked for before the pack it comes in (${comesIn.join(', ')})`);
  return null;
}

/**
 * The packs of the places built after the start that the model called `name` comes in, by their ids (see
 * placepacks.js). None for one that was fetched before anything was built or comes with a far land, and none in Node.
 */
export const packsOf = name => fetched?.later[name] ?? [];

/** The ids of all those packs, in order. */
export const laterPacks = () => [...new Set(Object.values(fetched?.later ?? {}).flat())].sort();

/**
 * The model called `name`, or null if there is none. It answers at once, and the same model
 * every time:
 *
 *   model.name, model.kind
 *   model.node(name)    a node, or null; model.nodes is all of them by name
 *   model.parts         the nodes with a shape; model.points those without; model.far the far shape's
 *   model.triangles     how many triangles it has, drawn near
 *   model.group(material)   the whole of it as a new Group of meshes (see Model.group)
 *
 * and of a node:
 *
 *   node.name, node.parent, node.children
 *   node.position, node.quaternion, node.scale, node.matrix     its place in its parent
 *   node.modelPosition, node.modelQuaternion, node.modelMatrix  its place in the model
 *   node.geometry       its shape, shared (see the top of this file), or null for a point
 *   node.base, node.shade   its corners' base colours and baked shade on their own
 *   node.isPoint, node.isFar, node.triangles
 */
export function model(name) {
  heard?.(name);
  if (!models.has(name)) {
    const kept = ADDRESS ? arrived(name) : readModel(name);
    // One that isn't here may still come, with a land.
    if (!kept) return null;
    models.set(name, new Model(name, kept));
  }
  return models.get(name);
}

/** The names of all the models there are, in order; in a page, of those that are here. */
export function modelNames() {
  if (ADDRESS) return [...new Set([...packs.values()].flatMap(Object.keys))].sort();
  return files()
    .readdirSync(folder())
    .filter(file => file.endsWith('.glb'))
    .map(file => file.slice(0, -4))
    .sort();
}
