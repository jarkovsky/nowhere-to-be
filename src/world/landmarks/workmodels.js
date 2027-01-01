// The machines that work at the roadworks, in the pits and on the building sites, where they are
// models made in Blender (see models/README.md). Each comes as a tree of plain objects, one for every
// part that turns or slides, named and hung from each other as in the file: whoever works the machine
// turns those. What is drawn is one mesh for the
// whole of it and one for its glass, whose points follow the parts they belong to on the graphics chip
// (three.js calls it a skeleton: here its bones are the parts, and every point follows just one). So a
// machine of thirty parts takes two draw calls however it is posed, and a simple shape of a few hundred
// triangles, posed the same way, takes their place further off.
//
// The rams and the links that would drive the parts are worked out from where the parts are, just
// before the machine is drawn (see `follow`), so nobody needs to think of them.
import * as THREE from 'three';
import { fileOf, glassMaterial, satinPaint } from '../../vehicles/modelled.js';
import { PartsBuilder } from '../build.js';

/** Further from the camera than this, in metres, a machine is drawn as its far shape. */
const FAR = 90;

/** The parts that move on their own, by their names in the files. Everything else goes with the part it hangs from. */
const MOVES = /^(upper|boom|stick|bucket|bed|gate|arms|forks|load|drum|wheel\..+|ram\..+|link\..+)$/;
/** Those of them that only follow the rest: they are worked out, never set. */
const FOLLOWS = /^(ram|link|gate)\b/;

/** The room each machine moves about in, however it is posed: the middle of a ball, up from the ground, and how big it is. */
const ROOM = {
  excavator: { up: 3, radius: 9.8 },
  dumper: { up: 2.4, radius: 6.3 },
  skidsteer: { up: 1.6, radius: 3.7 },
  roller: { up: 1.5, radius: 3.4 },
  grader: { up: 1.6, radius: 5.6 },
  // A loader is hung on a tractor, and is level with the ground the tractor stands on.
  baleloader: { up: 2, radius: 5.4 },
  paver: { up: 1.5, radius: 3.4 },
  mixerlorry: { up: 1.8, radius: 4.8 },
  // Its forks go up to the top of its mast.
  forklift: { up: 1.2, radius: 3.6 },
};

// What every machine is drawn with. Its points move by its parts, which is a shader of its own, so
// nothing else may share these (see separateMeshKinds in build.js).
const paint = satinPaint('#ffffff', { own: true });
const glazing = Object.assign(glassMaterial.clone(), {
  onBeforeCompile: glassMaterial.onBeforeCompile,
  // Which a clone leaves behind, and the shader does not compile without.
  defines: { ...glassMaterial.defines },
});
const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });

/** The shapes of each machine in each paint, made once and shared by all that are drawn. */
const shapes = new Map();

/** The nearest part that moves at or above `node`, or null for what stays with the machine itself. */
function carrierOf(node) {
  let at = node;
  while (at && !MOVES.test(at.name)) at = at.parent;
  return at;
}

const relative = new THREE.Matrix4();
/** Where `node` is in the frame of the part that carries it, as the file has them at rest. */
const within = (node, carrier) =>
  carrier ? relative.copy(carrier.modelMatrix).invert().multiply(node.modelMatrix) : relative.copy(node.modelMatrix);

/** One shape of `list`, [node, the part that carries it, its colour or null], each point following its part. */
function follower(list, index) {
  const parts = new PartsBuilder();
  const counts = [];
  for (const [node, carrier, color] of list) {
    parts.add(node.geometry, color, within(node, carrier));
    counts.push(parts.parts.at(-1).attributes.position.count);
  }
  const geometry = parts.geometry();
  const total = geometry.attributes.position.count;
  const bones = new Uint8Array(total * 4);
  const weights = new Uint8Array(total * 4);
  let at = 0;
  list.forEach(([, carrier], i) => {
    const bone = index.get(carrier);
    for (const end = at + counts[i]; at < end; at++) {
      bones[at * 4] = bone;
      weights[at * 4] = 255;
    }
  });
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(bones, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4, true));
  geometry.userData.shared = true;
  return geometry;
}

/** The parts that move of the machine in `file`, and its three shapes, painted `colors` by the names of its painted parts. */
function shapesOf(file, found, colors, crewed) {
  const key = `${file} ${crewed} ${JSON.stringify(colors)}`;
  if (shapes.has(key)) return shapes.get(key);
  const moving = [...found.nodes.values()].filter(node => !node.isFar && MOVES.test(node.name));
  /** Which bone each part is: the first is the machine itself. */
  const index = new Map([null, ...moving].map((node, i) => [node, i]));
  const colorOf = name => (/^painted\b/.test(name) ? (colors[name] ?? colors.painted) : null);
  const near = found.parts
    .filter(node => node.name !== 'glass' && (crewed || node.name !== 'driver'))
    .map(node => [node, carrierOf(node), colorOf(node.name)]);
  const glass = found.parts.filter(node => node.name === 'glass').map(node => [node, carrierOf(node), null]);
  const far = found.far.map(node => {
    // `far.stick` goes with the stick; `far` alone with the machine.
    const name = node.name.slice('far.'.length);
    return [node, name ? carrierOf(found.node(name)) : null, colorOf(name)];
  });
  const made = {
    moving,
    near: follower(near, index),
    glass: glass.length ? follower(glass, index) : null,
    far: follower(far, index),
    /** For the check that nothing passes through anything (see dev/motion.js): what goes with each part. */
    solids: [null, ...moving]
      .filter(part => !part || !FOLLOWS.test(part.name))
      .map(part => ({ part, list: near.filter(([, carrier]) => carrier === part) }))
      .filter(({ list }) => list.length),
  };
  const { up, radius } = ROOM[file];
  for (const geometry of [made.near, made.glass, made.far]) {
    if (!geometry) continue;
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, up, 0), radius);
    geometry.boundingBox = geometry.boundingSphere.getBoundingBox(new THREE.Box3());
  }
  shapes.set(key, made);
  return made;
}

const target = new THREE.Vector3();
const pin = new THREE.Vector3();
const inverse = new THREE.Matrix4();

/** Turns `node`, which lies along its own -Z, about its X axis to point at a place in the world. */
function aim(node, at) {
  pin.copy(at).applyMatrix4(inverse.copy(node.parent.matrixWorld).invert());
  node.rotation.x = Math.atan2(pin.y - node.position.y, node.position.z - pin.z);
  node.updateWorldMatrix(false, true);
}

/** What puts a machine's rams, links and tailgate where its other parts have them. */
function linkage(nodes) {
  const place = name => target.setFromMatrixPosition(nodes[name].matrixWorld);
  const rams = Object.keys(nodes)
    .filter(name => /^ram\..+\.body$/.test(name))
    .map(name => [name, name.replace('.body', '.rod')]);
  const { bed, gate } = nodes;
  const guide = nodes['link.guide'];
  const tip = nodes['link.tip'];
  // The two links between the stick and the bucket meet at a pin, the knuckle, which the bucket's ram pushes.
  const knuckle = nodes['ram.bucket.rod'];
  const [long, short] = guide ? [knuckle.position.length(), tip.userData.length] : [0, 0];
  return () => {
    if (gate) {
      // It hangs plumb from the top of the bed's back, and lets the load out under it.
      gate.rotation.x = -bed.rotation.x;
      gate.updateWorldMatrix(false, true);
    }
    if (guide) {
      place('link.tip').applyMatrix4(inverse.copy(guide.parent.matrixWorld).invert());
      const ahead = guide.position.z - target.z;
      const up = target.y - guide.position.y;
      const apart = Math.hypot(ahead, up);
      const a = (long * long - short * short + apart * apart) / (2 * apart);
      const h = Math.sqrt(Math.max(0, long * long - a * a));
      guide.rotation.x = Math.atan2(up * a + ahead * h, ahead * a - up * h);
      guide.updateWorldMatrix(false, true);
      aim(tip, place('ram.bucket.rod'));
    }
    for (const [body, rod] of rams) {
      aim(nodes[body], place(rod));
      aim(nodes[rod], place(body));
    }
  };
}

/** A machine's parts as three.js wants them, which has the rams follow before it looks where they are. */
class Parts extends THREE.Skeleton {
  constructor(bones, follow) {
    super(
      bones,
      bones.map(() => new THREE.Matrix4()),
    );
    this.follow = follow;
  }

  update() {
    this.follow();
    super.update();
  }
}

/**
 * The machine in the file called `file`. `colors` are its paint,
 * by the name of each painted part in the file, `painted` for those not named. One with an open seat has
 * somebody at work in it, unless it is not `crewed`: it then stands parked. It has:
 *
 *   root      a group to put in a scene and to stand on the ground, its nose to -Z
 *   nodes     every part that moves and every point of the file, by name, to be turned
 *   follow()  puts the rams and the links where the parts have them: called by itself as it is drawn
 *   parts()   what the check that machines move as they do wants (see dev/motion.js): the parts that
 *             move, without the rams, the links and the tailgate, which go where the rest have them
 */
export function workMachine(file, colors, { crewed = true } = {}) {
  const found = fileOf(file);
  const { moving, near, glass, far, solids } = shapesOf(file, found, colors, crewed);
  const root = new THREE.Group();
  const nodes = {};
  for (const node of [...moving, ...found.points]) {
    const carrier = carrierOf(node.isPoint ? node.parent : (node.parent ?? null));
    const object = new THREE.Object3D();
    object.name = node.name;
    within(node, carrier).decompose(object.position, object.quaternion, object.scale);
    (carrier ? nodes[carrier.name] : root).add(object);
    nodes[node.name] = object;
  }
  if (nodes['link.tip']) {
    // How far it is from the bucket to the knuckle, which the file has them stand at.
    nodes['link.tip'].userData.length = found
      .node('link.tip')
      .modelPosition.distanceTo(found.node('ram.bucket.rod').modelPosition);
  }
  const follow = linkage(nodes);
  const skeleton = new Parts([root, ...moving.map(node => nodes[node.name])], follow);
  const drawn = (geometry, material) => {
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.bind(skeleton, new THREE.Matrix4());
    // However it is posed it is somewhere in here, so three.js needn't work it out from its points.
    mesh.boundingSphere = geometry.boundingSphere;
    mesh.boundingBox = geometry.boundingBox;
    mesh.customDepthMaterial = depth;
    mesh.castShadow = mesh.receiveShadow = material === paint;
    return mesh;
  };
  const whole = new THREE.Group();
  whole.add(drawn(near, paint));
  if (glass) whole.add(drawn(glass, glazing));
  const simple = drawn(far, paint);
  simple.visible = false;
  root.add(new THREE.LOD().addLevel(whole, 0).addLevel(simple, FAR));
  return {
    root,
    nodes,
    follow,
    parts() {
      const list = solids.map(({ part, list: held }) => {
        const shape = new PartsBuilder();
        for (const [node, carrier] of held) shape.add(node.geometry, null, within(node, carrier));
        return { name: part?.name ?? 'body', node: part ? nodes[part.name] : root, geometry: shape.geometry() };
      });
      // And what has been put in its bucket or on its bed.
      root.traverse(mesh => {
        if (mesh.isMesh && !mesh.isSkinnedMesh) list.push({ name: mesh.name, node: mesh, geometry: mesh.geometry });
      });
      return list;
    },
  };
}

const bone = new THREE.Matrix4();

/** The shape of a mesh whose points follow its bones, each just one, as it stands in the world now. */
export function asItStands({ geometry, skeleton }) {
  const { skinIndex, position } = geometry.attributes;
  const shape = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) shape.setAttribute(name, geometry.attributes[name].clone());
  shape.userData.shade = geometry.userData.shade;
  const [point, normal, turned] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix3()];
  let last = -1;
  for (let i = 0; i < position.count; i++) {
    if (skinIndex.getX(i) !== last) {
      last = skinIndex.getX(i);
      bone.multiplyMatrices(skeleton.bones[last].matrixWorld, skeleton.boneInverses[last]);
      turned.getNormalMatrix(bone);
    }
    point.fromBufferAttribute(position, i).applyMatrix4(bone);
    shape.attributes.position.setXYZ(i, point.x, point.y, point.z);
    normal.fromBufferAttribute(geometry.attributes.normal, i).applyMatrix3(turned).normalize();
    shape.attributes.normal.setXYZ(i, normal.x, normal.y, normal.z);
  }
  return shape;
}

/**
 * What a bucket or a bed is full of: heaped earth or stone of one `color`, from its foot up through
 * `rings`, each [how high, half its width, half its length, how far back its middle is], and closed
 * over the top. Its corners are cut, and no two sides of it are quite alike.
 */
export function heaped(rings, color) {
  const corners = rings.map(([y, x, z, back = 0], k) =>
    Array.from({ length: 8 }, (_, i) => {
      // Round the ring: two corners to each corner of the box it fills, the upper rings a little uneven.
      const [sx, sz] = [[1, 1, 1, 1, -1, -1, -1, -1][i], [-1, -1, 1, 1, 1, 1, -1, -1][i]];
      const [cx, cz] = i % 4 === 0 || i % 4 === 3 ? [0.62, 1] : [1, 0.7];
      const uneven = k < rings.length / 2 ? 0 : (((i * 5 + k * 3) % 7) / 6 - 0.5) * 0.16;
      return [sx * cx * x * (1 + uneven), y + uneven * 0.3, back + sz * cz * z * (1 - uneven)];
    }),
  );
  const positions = [];
  const face = (a, b, c) => positions.push(...a, ...b, ...c);
  for (let k = 0; k + 1 < corners.length; k++) {
    for (let i = 0; i < 8; i++) {
      const [a, b] = [corners[k][i], corners[k][(i + 1) % 8]];
      const [c, d] = [corners[k + 1][(i + 1) % 8], corners[k + 1][i]];
      face(a, c, b);
      face(a, d, c);
    }
  }
  const [foot, top] = [corners[0], corners.at(-1)];
  for (let i = 1; i < 7; i++) {
    face(foot[0], foot[i], foot[i + 1]);
    face(top[0], top[i + 1], top[i]);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return new PartsBuilder().add(shape, color).mesh();
}
