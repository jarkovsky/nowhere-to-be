// The shipping containers of the harbour: the stacks on the quay, those on the container ship, and the ones under the cranes.
// There are hundreds, all from one model (models/container.py), so each is a place in a few instanced meshes and none is a copy
// of its shape. From far off a container is a plain box in its colour, all of them in one mesh, or two with those that have
// bands painted round them. Near to, the walls of it that show are drawn over that box as they are, folded steel and doors with
// their bars, each kind of wall in a mesh of its own; and the box, a little smaller there, stands in for those that are close
// behind another container.
import * as THREE from 'three';
import { PartsBuilder, smoothColorMaterial } from '../build.js';
import { TINTED_COLOR } from '../detail.js';
import { building } from './homes.js';

/** A container's width, height and length. */
export const BOX = { width: 2.44, height: 2.6, length: 12.2 };

/** What the containers are painted, the commoner ones more than once. */
const LIVERIES = [
  ...['#8c3f35', '#8c3f35', '#8a5843', '#8a5843', '#35608a', '#35608a', '#6f93a8', '#4f7560'],
  ...['#b58a3a', '#ad6434', '#85898b', '#85898b', '#3d4b5f', '#d6d5cc'],
];
/** The one of them that those for cold goods have, which have a machine at one end. */
const COLD = '#d6d5cc';

/**
 * How the next container that `random` gives looks: its `color`, whether it is `banded` or `cold`, and the way it is rusty, 0
 * if it isn't.
 */
export function dressed(random) {
  const color = LIVERIES[Math.floor(random() * LIVERIES.length)];
  const [painted, rust] = [random(), random()];
  const cold = color === COLD;
  return { color, cold, banded: !cold && painted < 0.16, rust: cold || rust > 0.34 ? 0 : rust > 0.17 ? 2 : 1 };
}

/** Nearer to the camera than this, in metres, a container's walls are drawn as they are, unless it is this far behind it. */
const WHOLE_WITHIN = 55;
const BEHIND = 8;
/** How much of its size the box of one that is near has: just behind the hollows of the folds. */
const CORE = new THREE.Vector3(0.925, 0.977, 0.987);

/**
 * The walls of a container near to, as a place of [the nodes of the model, the first of which takes its colour; the ways it is
 * turned for each wall it can be].
 */
const WALLS = {
  side: [['side', 'marks'], { east: 0, west: Math.PI }],
  banded: [['side', 'bands', 'marks'], { east: 0, west: Math.PI }],
  rusty: [['side', 'marks', 'rust.a'], { east: 0, west: Math.PI }],
  streaked: [['side', 'marks', 'rust.b'], { east: 0, west: Math.PI }],
  doors: [['doors', 'gear'], { south: 0 }],
  'rusty doors': [['doors', 'gear', 'rust.doors'], { south: 0 }],
  end: [['end'], { north: 0 }],
  cooler: [['cooler'], { north: 0 }],
  roof: [['roof'], { top: 0 }],
};

/** Which of them the wall called `way` of `box` is, the way it lies with its doors to +Z. */
function wallOf(box, way) {
  if (way === 'top') return 'roof';
  if (way === 'north') return box.cold ? 'cooler' : 'end';
  if (way === 'south') return box.rust ? 'rusty doors' : 'doors';
  return box.banded ? 'banded' : ['side', 'rusty', 'streaked'][box.rust];
}

/** The material of the models, with each container's own colour where its `tinted` corners are. */
const paint = smoothColorMaterial.clone();
paint.name = 'containers';
paint.onBeforeCompile = shader => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float tinted;')
    .replace('#include <color_vertex>', TINTED_COLOR);
};
paint.customProgramCacheKey = () => 'containers';

const upright = new THREE.Vector3(0, 1, 0);
const [still, outwards] = [new THREE.Matrix4(), new THREE.Vector3()];

/** Adds the node `name` of the model to `parts`, which takes the container's colour or not. */
function addNode(parts, name, tinted, at = still) {
  building('container').addAt(parts, name, at);
  const part = parts.parts.at(-1);
  const all = new Float32Array(part.attributes.position.count).fill(tinted ? 1 : 0);
  part.setAttribute('tinted', new THREE.BufferAttribute(all, 1));
}

/** Leaves of the last of the `parts`, a board, only the face that looks along (x, y, z). */
function faceOnly(parts, x, y, z) {
  const part = parts.parts.at(-1);
  const { normal } = part.attributes;
  const kept = [];
  for (let i = 0; i < normal.count; i++) {
    if (outwards.fromBufferAttribute(normal, i).dot({ x, y, z }) > 0.9) kept.push(i);
  }
  for (const [name, { array, itemSize }] of Object.entries(part.attributes)) {
    const values = kept.flatMap(i => [...array.subarray(i * itemSize, (i + 1) * itemSize)]);
    part.setAttribute(name, new THREE.Float32BufferAttribute(values, itemSize));
  }
  part.userData.shade = Float32Array.from(kept, i => part.userData.shade[i]);
}

/** A container from far off: the outer faces of its boards, and of its bands if it is `banded`. */
function plainBox(banded) {
  const parts = new PartsBuilder();
  const about = new THREE.Matrix4().makeRotationY(Math.PI);
  for (const [at, x] of [
    [still, 1],
    [about, -1],
  ]) {
    addNode(parts, 'far.side', true, at);
    faceOnly(parts, x, 0, 0);
    if (!banded) continue;
    addNode(parts, 'far.bands', false, at);
    faceOnly(parts, x, 0, 0);
  }
  for (const [name, ...way] of [
    ['far.doors', 0, 0, 1],
    ['far.end', 0, 0, -1],
    ['far.roof', 0, 1, 0],
  ]) {
    addNode(parts, name, true);
    faceOnly(parts, ...way);
  }
  return parts.geometry();
}

/** The shapes of the walls and of the plain boxes, made for the first place that has containers. */
let shapes = null;

function* shapeSlices() {
  const made = new Map();
  for (const [kind, [nodes]] of Object.entries(WALLS)) {
    const parts = new PartsBuilder();
    nodes.forEach((name, k) => addNode(parts, name, k === 0 && name !== 'cooler'));
    made.set(kind, parts.geometry());
    yield 'containers';
  }
  for (const banded of [false, true]) made.set(banded ? 'banded box' : 'box', plainBox(banded));
  yield 'containers';
  return made;
}

/**
 * Says which walls of each of a block's containers are close behind another. `key(box)` gives its
 * place in the block, [across, along, tier].
 */
export function hideInner(boxes, key) {
  const taken = new Set(boxes.map(box => key(box).join()));
  for (const box of boxes) {
    const [i, j, t] = key(box);
    const next = {
      east: [i + 1, j, t],
      west: [i - 1, j, t],
      south: [i, j + 1, t],
      north: [i, j - 1, t],
      top: [i, j, t + 1],
    };
    box.hidden = Object.keys(next).filter(way => taken.has(next[way].join()));
  }
  return boxes;
}

/** The wall on the other side: what a wall is called on a container turned half round. */
const ACROSS = { east: 'west', west: 'east', south: 'north', north: 'south', top: 'top' };

/** Every container of a place, near and far. It is a LOD that sees to its containers one by one. */
class ContainerYard extends THREE.LOD {
  constructor(boxes) {
    super();
    const sphere = new THREE.Box3().setFromPoints(boxes.map(({ at }) => at)).getBoundingSphere(new THREE.Sphere());
    sphere.radius += BOX.length * 0.6;
    const mesh = (kind, count, near) => {
      const made = new THREE.InstancedMesh(shapes.get(kind), paint, count);
      made.name = kind;
      made.setColorAt(0, boxes[0].tint);
      // Near to, its shadow is that of its plain box, which costs a small part of what its own would.
      made.castShadow = !near;
      made.receiveShadow = true;
      made.boundingSphere = sphere;
      return made;
    };
    // All of them are there all the time: what each of them holds is seen to below.
    const all = new THREE.Group();
    this.boxes = boxes;
    this.plain = [false, true].map(banded => {
      const list = boxes.filter(box => box.banded === banded);
      const made = mesh(banded ? 'banded box' : 'box', Math.max(1, list.length), false);
      list.forEach((box, k) => made.setColorAt(k, box.tint));
      made.count = list.length;
      all.add(made);
      return { list, mesh: made };
    });
    /** For each kind of wall, its mesh, and every wall of that kind: which container's it is, and where. */
    this.walls = Object.keys(WALLS).flatMap(kind => {
      const list = boxes.flatMap(box => box.walls.filter(wall => wall.kind === kind));
      if (!list.length) return [];
      const made = mesh(kind, list.length, true);
      all.add(made);
      return [{ list, mesh: made }];
    });
    this.addLevel(all, 0);
    this.sort(() => false);
  }

  /** Draws the walls of those containers that are near, as `isNear(box)` says. */
  sort(isNear) {
    let changed = false;
    for (const box of this.boxes) {
      const near = isNear(box);
      changed ||= box.near !== near;
      box.near = near;
    }
    if (!changed) return;
    for (const { list, mesh } of this.plain) {
      list.forEach((box, k) => mesh.setMatrixAt(k, box.near ? box.core : box.matrix));
      mesh.instanceMatrix.needsUpdate = true;
    }
    for (const { list, mesh } of this.walls) {
      mesh.count = 0;
      for (const { box, matrix } of list) {
        if (!box.near) continue;
        mesh.setMatrixAt(mesh.count, matrix);
        mesh.setColorAt(mesh.count, box.tint);
        mesh.count += 1;
      }
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
  }

  /** Called as the scene is drawn (see THREE.LOD). A yard in the port is not moved, so its containers are where they say. */
  update(camera) {
    const e = camera.matrixWorld.elements;
    this.sort(({ at }) => {
      const [x, y, z] = [at.x - e[12], at.y - e[13], at.z - e[14]];
      // The camera looks along its own -z.
      return x * x + y * y + z * z < WHOLE_WITHIN ** 2 && x * e[8] + y * e[9] + z * e[10] < BEHIND;
    });
  }
}

/** Puts a container down: works out where it and each of its walls are, for the meshes. */
function setDown({ x, y, z, length = BOX.length, doors = 1, hidden = [], ...look }) {
  const turn = new THREE.Quaternion().setFromAxisAngle(upright, doors > 0 ? 0 : Math.PI);
  const size = new THREE.Vector3(1, 1, length / BOX.length);
  const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), turn, size);
  const box = {
    ...look,
    matrix,
    at: new THREE.Vector3(x, y + BOX.height / 2, z),
    tint: new THREE.Color(look.color),
    core: matrix.clone().scale(CORE),
  };
  box.walls = Object.keys(ACROSS)
    .filter(way => !hidden.includes(doors > 0 ? way : ACROSS[way]))
    .map(way => {
      const kind = wallOf(box, way);
      const about = new THREE.Matrix4().makeRotationY(WALLS[kind][1][way]);
      return { box, kind, matrix: matrix.clone().multiply(about) };
    });
  return box;
}

/**
 * All the containers of a place, to add to the scene, made a slice at a time (see core/slices.js). `boxes` are
 * { x, y, z, length, doors, hidden } each, with how it looks (see dressed): the middle of its floor, how long it is along z,
 * which end its doors are at (1 or -1), and which of its walls are close behind another's ('east', 'west', 'north', 'south',
 * 'top').
 */
export function* containerYardSlices(boxes) {
  shapes ??= yield* shapeSlices();
  yield 'containers';
  const placed = boxes.map(setDown);
  yield 'containers';
  return new ContainerYard(placed);
}

/** One container that is moved about, in a mesh of its own about the middle of its roof: as it is, and from `far` metres on a plain box. */
export function container({ color, rust = 0 }, far) {
  const model = building('container');
  const [near, plain] = [false, true].map(isPlain => {
    const parts = new PartsBuilder();
    // A model's front looks the other way.
    const add = (name, tint, turn = Math.PI) =>
      parts.add(model.shape(isPlain ? `far.${name}` : name), tint, { y: -BOX.height, ry: turn });
    for (const turn of [Math.PI, 0]) {
      add('side', color, turn);
      if (isPlain) continue;
      add('marks', null, turn);
      if (rust) add('rust.a', null, turn);
    }
    for (const name of ['doors', 'end', 'roof']) add(name, color);
    if (!isPlain) add('floor', color);
    if (!isPlain) add('gear', null);
    return parts.mesh();
  });
  return new THREE.LOD().addLevel(near, 0).addLevel(plain, far);
}
