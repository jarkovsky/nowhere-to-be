// What runs on rails, where it is modelled in Blender (see models/README.md): a whole train of
// vehicles, each from a file of its own, drawn as one mesh, with one more for its glass. Its points
// follow the vehicles and the wheels and rods they belong to on the graphics chip (three.js calls it a
// skeleton: here its bones are the vehicles and their moving parts, and every point follows just one), so
// a train takes two draw calls however long it is, and nothing is worked out again on the way there. Further
// off a simple shape of a few hundred triangles a vehicle takes their place, in one.
//
// A vehicle here has its front to its own +Z, as the trains have always set them down; the files
// have it to -Z, and each vehicle's bone turns it about.
import * as THREE from 'three';
import { sheenOfSky } from '../world/reflection.js';
import { PartsBuilder } from '../world/build.js';
import { fileOf, glassMaterial } from './modelled.js';

/** Further from the camera than this, in metres from its middle, a train is drawn as its far shape. */
const FAR = 120;

// What every train is drawn with. Its points move by its vehicles, which is a shader of its own, so nothing
// else may share these (see separateMeshKinds in build.js). The paint is that of the cars but for the
// black of an engine, which shines as its other colours do: it is painted, not trim.
const paint = sheenOfSky(
  new THREE.MeshPhongMaterial({ color: '#ffffff', vertexColors: true, shininess: 34, specular: '#3d3a33' }),
  { facing: 0.012, glance: 0.17, wet: 0.9, dark: [0.006, 0.024] },
);
const glazing = Object.assign(glassMaterial.clone(), {
  onBeforeCompile: glassMaterial.onBeforeCompile,
  // Which a clone leaves behind, and the shader does not compile without.
  defines: { ...glassMaterial.defines },
});
const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });

/** The parts that move on their own, by their names in the files. */
const MOVES = /^(wheel|rod|crosshead|crank|link)\./;
const isLamp = node => node.name.startsWith('lamp.');
/** From the way the trains set a vehicle down, its front to +Z, to the way the files have it, to -Z. */
const turned = new THREE.Matrix4().makeRotationY(Math.PI);
const ACROSS = new THREE.Vector3(1, 0, 0);
/** How much of what a lamp gains by night goes to its red, green and blue: it burns warm, so it loses some of the moon's blue. */
const FLAME = [1, 0.5, -0.2];

/**
 * One shape of `list`, each {node, bone, matrix, color}: every point follows its bone. `lamps` tells
 * which corners of a node belong to a lamp, whose places in the shape are kept with it.
 */
function follower(list, lamps) {
  const parts = new PartsBuilder();
  const counts = list.map(({ node, matrix, color }) => {
    parts.add(node.geometry, color, matrix);
    return parts.parts.at(-1).attributes.position.count;
  });
  const geometry = parts.geometry();
  const total = geometry.attributes.position.count;
  const bones = new Uint8Array(total * 4);
  const weights = new Uint8Array(total * 4);
  /** The runs of corners that are lamps, as [the first, the one after the last]. */
  const lit = [];
  let at = 0;
  list.forEach(({ node, bone }, i) => {
    const isLit = lamps(node);
    for (let k = 0; k < counts[i]; k++, at++) {
      bones[at * 4] = bone;
      weights[at * 4] = 255;
      if (!isLit(k)) continue;
      if (lit.at(-1)?.[1] === at) lit.at(-1)[1] = at + 1;
      else lit.push([at, at + 1]);
    }
  });
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(bones, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4, true));
  // It says it is shared so that its colours are kept once it is drawn: the lamps change theirs.
  geometry.userData.shared = true;
  const { array } = geometry.attributes.color;
  geometry.userData.lamps = lit.map(([a, b]) => ({ from: a * 3, colors: array.slice(a * 3, b * 3) }));
  return geometry;
}

/** For the far shape of `file`: a test for the corners of `node` that have the colour of one of the file's lamps. */
function farLamps(file) {
  const lenses = file.parts.filter(isLamp).map(node => [...node.base.slice(0, 3)]);
  return node => {
    const { base } = node;
    return k => lenses.some(lens => lens.every((value, i) => Math.abs(value - base[k * 3 + i]) < 1e-4));
  };
}

/**
 * A train of `vehicles`, from its front back, each the name of its `file` and the `color` of its painted
 * part if it has one; or null if any of the files is missing, and the train is then to be built in
 * code. `radius` is how far from its middle any of it can be. It has:
 *
 *   root           what to put in a scene
 *   mesh           the mesh of the whole train as it is drawn from near, without its glass
 *   vehicles       for each vehicle its `nodes`, every moving part and point of its file by name, and
 *                  `file`, the model itself, with the places they have at rest
 *   place(i, matrix)   sets a vehicle down, its front to the matrix's +Z
 *   roll(i, metres)    turns its wheels, and its rods if it has any, to where they are after so far
 *   settle(middle)     to be called when all is in its place, with the middle of the train
 *   light(glow)        how much brighter than by day the lamps are
 */
export function rollingStock(vehicles, { radius }) {
  const files = vehicles.map(({ file }) => fileOf(file));
  if (files.some(file => !file)) return null;
  const root = new THREE.Group();
  const bones = [];
  const lists = { near: [], glass: [], far: [] };
  const still = new THREE.Matrix4();
  const made = files.map((file, i) => {
    const { color = null } = vehicles[i];
    const colorOf = name => (/^(far\.)?painted$/.test(name) ? color : null);
    const body = new THREE.Object3D();
    body.matrixAutoUpdate = false;
    root.add(body);
    const own = bones.push(body) - 1;
    const nodes = {};
    for (const node of [...file.nodes.values()]) {
      if (node.isFar) {
        lists.far.push({ node, bone: own, matrix: node.modelMatrix, color: colorOf(node.name), file });
        continue;
      }
      const moves = MOVES.test(node.name) && !node.isPoint;
      if (moves || node.isPoint) {
        const object = new THREE.Object3D();
        object.name = node.name;
        object.position.copy(node.position);
        object.quaternion.copy(node.quaternion);
        (nodes[node.parent?.name] ?? body).add(object);
        nodes[node.name] = object;
        if (moves) bones.push(object);
        if (node.isPoint) continue;
      }
      lists[node.name === 'glass' ? 'glass' : 'near'].push({
        node,
        bone: moves ? bones.length - 1 : own,
        matrix: moves ? still : node.modelMatrix,
        color: colorOf(node.name),
      });
    }
    return { file, body, nodes, roll: runningGear(file, nodes) };
  });

  const skeleton = new THREE.Skeleton(
    bones,
    bones.map(() => new THREE.Matrix4()),
  );
  const ball = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), radius);
  const none = () => () => false;
  const whole = node => () => isLamp(node);
  const drawn = (list, material, lamps) => {
    const geometry = follower(list, lamps);
    geometry.boundingSphere = ball;
    geometry.boundingBox = ball.getBoundingBox(new THREE.Box3());
    const mesh = new THREE.SkinnedMesh(geometry, material);
    mesh.bind(skeleton, new THREE.Matrix4());
    // Wherever its vehicles are it is somewhere in here, so three.js needn't work it out from its points.
    mesh.boundingSphere = geometry.boundingSphere;
    mesh.boundingBox = geometry.boundingBox;
    mesh.customDepthMaterial = depth;
    mesh.castShadow = mesh.receiveShadow = material === paint;
    return mesh;
  };
  const mesh = drawn(lists.near, paint, whole);
  const near = new THREE.Group();
  near.add(mesh, drawn(lists.glass, glazing, none));
  const testers = new Map(files.map(file => [file, farLamps(file)]));
  const owners = new Map(lists.far.map(({ node, file }) => [node, file]));
  const simple = drawn(lists.far, paint, node => testers.get(owners.get(node))(node));
  simple.visible = false;
  const lod = new THREE.LOD().addLevel(near, 0).addLevel(simple, FAR);
  root.add(lod);

  let shining = 1;
  return {
    root,
    mesh,
    vehicles: made,
    place(i, matrix) {
      const { body } = made[i];
      body.matrix.copy(matrix).multiply(turned);
      body.matrixWorldNeedsUpdate = true;
    },
    roll(i, metres) {
      made[i].roll(metres);
    },
    settle(middle) {
      lod.position.copy(middle);
      root.updateMatrixWorld(true);
    },
    light(glow) {
      if (glow === shining) return;
      shining = glow;
      for (const { geometry } of [mesh, simple]) {
        const { color } = geometry.attributes;
        for (const { from, colors } of geometry.userData.lamps) {
          for (let k = 0; k < colors.length; k++) color.array[from + k] = colors[k] * (1 + (glow - 1) * FLAME[k % 3]);
          color.addUpdateRange(from, colors.length);
        }
        color.needsUpdate = true;
      }
    },
  };
}

/**
 * What turns the wheels of a vehicle as it rolls, and works its rods if it has them: a function of how
 * far it has gone, in metres. Every length is read from where the file has the parts at rest, with
 * all the crank pins at the top. In the file forward is -Z, so a wheel that rolls forward turns about -X.
 */
function runningGear(file, nodes) {
  const wheels = file.parts
    .filter(node => node.name.startsWith('wheel.'))
    .map(node => ({
      object: nodes[node.name],
      rest: node.quaternion,
      radius: node.modelPosition.y,
      right: node.modelPosition.x > 0,
    }));
  const turn = new THREE.Quaternion();
  const rods = file.node('rod.main.r') ? ['r', 'l'].map(side => rodsOf(file, nodes, side)) : [];
  // The cranks of the two sides are a quarter turn apart, so that it can never stop with both at a dead end.
  const lead = right => (rods.length && right ? Math.PI / 2 : 0);
  return metres => {
    for (const { object, rest, radius, right } of wheels) {
      turn.setFromAxisAngle(ACROSS, -((metres / radius) % (Math.PI * 2)) - lead(right));
      object.quaternion.multiplyQuaternions(turn, rest);
    }
    rods.forEach((work, i) => work(((metres / wheels[0].radius) % (Math.PI * 2)) + lead(i === 0)));
  };
}

/** What sets the rods of one side of an engine where they are with its crank pins `phase` past the top. */
function rodsOf(file, nodes, side) {
  const part = name => nodes[`${name}.${side}`];
  const at = name => file.node(`${name}.${side}`).modelPosition;
  const axle = file.node(`wheel.m${side}`).modelPosition;
  const pin = at('rod.main');
  const throwOf = pin.y - axle.y;
  const cross = at('crosshead');
  const long = Math.hypot(pin.y - cross.y, pin.z - cross.z);
  // The small crank on the pin, its own pin, the rod from there to the foot of the link, and the link.
  const small = { y: at('rod.link').y - pin.y, z: at('rod.link').z - pin.z };
  const hinge = at('link');
  const foot = file.node('link.foot').modelPosition;
  const hang = Math.hypot(foot.y - hinge.y, foot.z - hinge.z);
  const thrust = Math.hypot(foot.y - at('rod.link').y, foot.z - at('rod.link').z);
  const down = Math.hypot(at('rod.valve').y - hinge.y, at('rod.valve').z - hinge.z);
  return phase => {
    const [cos, sin] = [Math.cos(phase), Math.sin(phase)];
    const y = axle.y + throwOf * cos;
    const z = axle.z - throwOf * sin;
    // The coupling rod goes round without turning; the main rod reaches from its pin to the crosshead, which slides.
    Object.assign(part('rod.coupling').position, { y, z });
    const main = part('rod.main');
    Object.assign(main.position, { y, z });
    main.rotation.set(Math.asin((cross.y - y) / long), 0, 0);
    part('crosshead').position.z = z - Math.sqrt(long * long - (cross.y - y) ** 2);
    const crank = part('crank');
    Object.assign(crank.position, { y, z });
    crank.rotation.set(-phase, 0, 0);
    // The small crank's pin, and where the link hangs with its foot at the end of the rod from there.
    const sy = y + small.y * cos + small.z * sin;
    const sz = z - small.y * sin + small.z * cos;
    const [dy, dz] = [sy - hinge.y, sz - hinge.z];
    const apart = Math.hypot(dy, dz);
    const inner = Math.acos(
      THREE.MathUtils.clamp((hang * hang + apart * apart - thrust * thrust) / (2 * hang * apart), -1, 1),
    );
    // From straight down, ahead: the pin is behind the hinge, and the foot is ahead of the line to it.
    const swing = inner - Math.atan2(dz, -dy);
    part('link').rotation.set(swing, 0, 0);
    const fy = hinge.y - hang * Math.cos(swing);
    const rod = part('rod.link');
    Object.assign(rod.position, { y: sy, z: sz });
    rod.rotation.set(Math.asin(THREE.MathUtils.clamp((fy - sy) / thrust, -1, 1)), 0, 0);
    part('rod.valve').position.z = hinge.z - down * Math.sin(swing);
  };
}
