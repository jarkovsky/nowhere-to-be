// How the models are kept for the game: each mesh with its numbers cut down to what the eye can
// tell apart, so that every model there is fits in one small file the page fetches before it
// builds anything (see scripts/modelpack.mjs, which makes the file, and models.js, which reads
// it). In Node a model read from its own file goes through the same two steps, so the tests see
// exactly the shapes the page draws.
//
// A corner's place is kept as 16 bits along each side of its mesh's box (a hundredth of a
// millimetre on a car), its normal as 8 bits a direction, its base colour as the 8 bits of each
// of red, green and blue that a colour written '#rrggbb' has, and its shade as 8 bits. A skin that
// bends has the number of each corner's joint too, in 1024ths. The
// triangles stay a list of corners, and are spread out only when a mesh is first wanted. In the
// file itself the places and the triangles are written as steps from the one before, which are
// small numbers and compress to an eighth less, and put back as they were when it is read.
import { pack, unpack } from './pack.js';

/** Changes with the layout below, so a page never reads a file made for another. */
export const PACK_VERSION = 2;

/** How many steps there are from one joint to the next. */
const JOINT_STEPS = 1024;

const encoded = value => (value <= 0.0031308 ? value * 12.92 : 1.055 * Math.pow(value, 1 / 2.4) - 0.055);
const byte = value => Math.max(0, Math.min(255, Math.round(value * 255)));

/** A model as readGlb gives it (see glb.js), as it is kept. */
export function packModel({ kind, joints, nodes, meshes }) {
  return {
    kind,
    ...(joints && { joints }),
    nodes: nodes.map(node => ({ ...node })),
    meshes: meshes.map(mesh => {
      const count = mesh.shade.length;
      const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (let i = 0; i < count * 3; i++) {
        const k = i % 3;
        box[k] = Math.min(box[k], mesh.position[i]);
        box[k + 3] = Math.max(box[k + 3], mesh.position[i]);
      }
      const position = new Uint16Array(count * 3);
      const normal = new Int8Array(count * 3);
      const color = new Uint8Array(count * 3);
      const shade = new Uint8Array(count);
      for (let i = 0; i < count * 3; i++) {
        const k = i % 3;
        const span = box[k + 3] - box[k];
        position[i] = span > 0 ? Math.round(((mesh.position[i] - box[k]) / span) * 65535) : 0;
        normal[i] = Math.round(Math.max(-1, Math.min(1, mesh.normal[i])) * 127);
        color[i] = byte(encoded(mesh.color[i]));
      }
      for (let i = 0; i < count; i++) shade[i] = byte(mesh.shade[i]);
      const index = count > 65536 ? Uint32Array.from(mesh.index) : Uint16Array.from(mesh.index);
      const joint = mesh.joint && Uint16Array.from(mesh.joint, at => Math.round(at * JOINT_STEPS));
      return { box, position, normal, color, shade, ...(joint && { joint }), index };
    }),
  };
}

/**
 * A kept mesh spread out for drawing, each triangle with three corners of its own: their places
 * and normals (three numbers a corner), their shade (one) and their colour, which is the base
 * colour times the shade. `linear` gives the linear value of each of the 256 levels a base
 * colour is kept in.
 */
export function expandMesh({ box, position, normal, color, shade, index }, linear) {
  const corners = index.length;
  const out = {
    position: new Float32Array(corners * 3),
    normal: new Float32Array(corners * 3),
    color: new Float32Array(corners * 3),
    shade: new Float32Array(corners),
  };
  const span = [(box[3] - box[0]) / 65535, (box[4] - box[1]) / 65535, (box[5] - box[2]) / 65535];
  for (let i = 0; i < corners; i++) {
    const from = index[i] * 3;
    const to = i * 3;
    const [x, y, z] = [normal[from], normal[from + 1], normal[from + 2]];
    const shorten = 1 / (Math.hypot(x, y, z) || 1);
    const dim = shade[index[i]] / 255;
    out.shade[i] = dim;
    for (let k = 0; k < 3; k++) {
      out.position[to + k] = box[k] + position[from + k] * span[k];
      out.normal[to + k] = normal[from + k] * shorten;
      out.color[to + k] = linear[color[from + k]] * dim;
    }
  }
  return out;
}

/** The number of the joint each corner of a kept mesh moves with, spread out as expandMesh does, or null. */
export function expandJoints({ joint, index }) {
  return joint ? Float32Array.from(index, corner => joint[corner] / JOINT_STEPS) : null;
}

/** The base colours of a kept mesh on their own, three numbers a corner, spread out as expandMesh does. */
export function expandBase({ color, index }, linear) {
  const base = new Float32Array(index.length * 3);
  for (let i = 0; i < index.length; i++) {
    for (let k = 0; k < 3; k++) base[i * 3 + k] = linear[color[index[i] * 3 + k]];
  }
  return base;
}

/**
 * A list of threes (x, y, z, or a triangle's corners) as all its firsts, then its seconds, then
 * its thirds, each as the step from the one before: up as an even number, down as an odd one, so
 * a small step either way is a small number.
 */
function toSteps(list) {
  const steps = new list.constructor(list.length);
  const bits = 32 - list.BYTES_PER_ELEMENT * 8;
  let to = 0;
  for (let k = 0; k < 3; k++) {
    let last = 0;
    for (let i = k; i < list.length; i += 3) {
      const step = ((list[i] - last) << bits) >> bits;
      steps[to++] = (step << 1) ^ (step >> 31);
      last = list[i];
    }
  }
  return steps;
}

/** The list toSteps made these steps of. */
function fromSteps(steps) {
  const list = new steps.constructor(steps.length);
  let from = 0;
  for (let k = 0; k < 3; k++) {
    let last = 0;
    for (let i = k; i < list.length; i += 3) {
      const step = steps[from++];
      list[i] = last + ((step >>> 1) ^ -(step & 1));
      last = list[i];
    }
  }
  return list;
}

/** Every model with the lists of its meshes that are written as steps put through `change`. */
const changed = (models, change) =>
  Object.fromEntries(
    Object.entries(models).map(([name, model]) => [
      name,
      {
        ...model,
        meshes: model.meshes.map(mesh => ({
          ...mesh,
          position: change(mesh.position),
          index: change(mesh.index),
        })),
      },
    ]),
  );

/**
 * Kept models by name ({ name: packModel(...) }) as they are written in a file. `elsewhere` says of
 * those that are not in it, because they come with a far land, which lands' packs they are in, and `later`
 * of those that come with a place built after the start, which of those packs (see placepacks.js).
 */
export const modelsFile = (models, elsewhere = {}, later = {}) => ({
  version: PACK_VERSION,
  elsewhere,
  later,
  models: changed(models, toSteps),
});

/** The same as the bytes of a file of their own. */
export const packModels = (models, elsewhere, later) => pack(modelsFile(models, elsewhere, later));

/** The kept models by name, from what the file holds once unpacked (see pack.js). */
export function modelsIn({ version, models }) {
  if (version !== PACK_VERSION) throw new Error(`Models packed as version ${version}, not ${PACK_VERSION}`);
  return changed(models, fromSteps);
}

/** The kept models by name, from the bytes of the file. */
export const unpackModels = bytes => modelsIn(unpack(bytes));

/**
 * Kept models by name as they are written in a pack that arrives while the game is played (see placepacks.js):
 * each packed by itself, one after the other in `bytes`, model `k` from `at[k]` to `at[k + 1]`, so that a page can
 * read them one at a time, and no frame waits for all of them.
 */
export function modelsApart(models) {
  const names = Object.keys(models).sort();
  const parts = names.map(name => pack(changed({ [name]: models[name] }, toSteps)[name]));
  const at = new Uint32Array(names.length + 1);
  parts.forEach((part, k) => (at[k + 1] = at[k] + part.length));
  const bytes = new Uint8Array(at[names.length]);
  parts.forEach((part, k) => bytes.set(part, at[k]));
  return { version: PACK_VERSION, names, at, bytes };
}

/** What modelsApart wrote, looked at before any of it is read: throws if it was made for another page. */
export function namesApart({ version, names }) {
  if (version !== PACK_VERSION) throw new Error(`Models packed as version ${version}, not ${PACK_VERSION}`);
  return names;
}

/** The kept model `k` of those modelsApart wrote. */
export const modelApart = ({ names, at, bytes }, k) =>
  changed({ [names[k]]: unpack(bytes.subarray(at[k], at[k + 1])) }, fromSteps)[names[k]];
