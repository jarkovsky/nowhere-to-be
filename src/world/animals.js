// Animals drawn from the models made in Blender (models/sheep.glb and the rest, see
// models/README.md), and moved the way an animal moves. A model is cut into the parts that turn
// on a joint of their own: the body, the head on its neck, each leg on its hip, and for some a
// tail or a pair of wings. A flock draws every animal of one kind near by in one go, whatever
// their number: one instanced mesh of all the parts, each corner moved by its own joint, whose
// place for each animal is kept in a texture. One more instanced mesh is the simple shape that
// stands in for an animal far away.
//
// Whoever owns the animals says only where each one is, which way it faces and what its head is
// doing. From that the stride is worked out here: it moves on by the ground the animal covers,
// so a foot that is down stays where it was put; each foot comes down on the ground under it,
// the legs bending at the knee or the hock by what the step and the slope ask for; the body
// follows the ground from its fore feet to its hind feet, and never leans to the side. Standing,
// an animal keeps its feet where they are, shifts one now and then, and swishes its tail once in
// a while.
import * as THREE from 'three';
import { angleDelta, clamp, createRandom, damp, lerp, smoothstep } from '../core/math.js';
import { TINTED_COLOR } from './detail.js';
import { model } from './models.js';
import { terrainHeight } from './terrain.js';

/** A model's file has its front along -Z and the animals here face +X: this is the one turn between them. */
const TURN = new THREE.Matrix4().makeRotationY(-Math.PI / 2);

/**
 * The material of every animal drawn here: lit by the model's own normals and colours, with
 * each animal's coat colour on the parts of the model made to take one (its `.coat` nodes).
 * As it is, it draws the simple shapes far away; each flock has a copy that moves the joints.
 */
export const coatMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, name: 'animals' });
coatMaterial.onBeforeCompile = shader => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float tinted;')
    .replace('#include <color_vertex>', TINTED_COLOR);
};
/** What draws their shadows where the joints move. */
const jointedDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });

// Each corner of an animal says which joint it moves with, and where every joint of every animal
// is comes in a texture: four dots across for each joint, one row down for each animal. A corner
// between two joints has a fraction to its number: 5.3 moves three parts in ten with joint 6 and
// the rest with joint 5. That is how a leg bends at the knee and stays one skin: the part of it
// below the knee is the joint after its own.
const JOINTS = /* glsl */ `
  attribute float tinted;
  attribute float joint;
  uniform highp sampler2D joints;
  mat4 jointAt( int which ) {
    int across = which * 4;
    return mat4(
      texelFetch( joints, ivec2( across, gl_InstanceID ), 0 ),
      texelFetch( joints, ivec2( across + 1, gl_InstanceID ), 0 ),
      texelFetch( joints, ivec2( across + 2, gl_InstanceID ), 0 ),
      texelFetch( joints, ivec2( across + 3, gl_InstanceID ), 0 )
    );
  }
  mat4 jointMatrix() {
    int which = int( joint + 0.001 );
    float next = joint - float( which );
    mat4 moved = jointAt( which );
    if ( next > 0.001 ) moved = moved * ( 1.0 - next ) + jointAt( which + 1 ) * next;
    return moved;
  }
`;

/** A copy of `material` for one flock, which moves each corner by its joint's matrix out of the texture `joints`. */
function jointed(material, joints) {
  const copy = material.clone();
  const uniform = { value: joints };
  // The same words for every flock, so that all of them are drawn by one program.
  copy.onBeforeCompile = shader => {
    shader.uniforms.joints = uniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${JOINTS}`)
      .replace('#include <color_vertex>', TINTED_COLOR)
      .replace(
        '#include <beginnormal_vertex>',
        '#include <beginnormal_vertex>\nobjectNormal = mat3( jointMatrix() ) * objectNormal;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed = ( jointMatrix() * vec4( transformed, 1.0 ) ).xyz;',
      );
  };
  return copy;
}

/**
 * What is particular to a kind: `tail`, if it moves on its own, with how far it swishes to
 * the side and how far it lifts at a run, in radians, and whether it wags while the animal
 * stands; `wings`, if they open; `bound`, for one that goes in hops; `step`, how high a foot
 * is lifted, in leg lengths; `tuck`, how much of a leg can go up into the body unseen.
 */
const MANNERS = {
  horse: { tail: { swish: 0.4, fly: 0.75 } },
  cow: { tail: { swish: 0.45, fly: 0.2 } },
  fox: { tail: { swish: 0.1, fly: 0.3 } },
  wolf: { tail: { swish: 0.08, fly: 0.25 } },
  dog: { tail: { swish: 0.5, fly: 0.2 } },
  hen: { wings: true, step: 0.3 },
  rooster: { wings: true, step: 0.3 },
  duck: { step: 0.16 },
  goose: { step: 0.16 },
  rabbit: { bound: 0.55, tuck: 0.45 },
  pig: { tuck: 0.4 },
  bear: { step: 0.13 },
  polarbear: { step: 0.13 },
  arcticfox: { tail: { swish: 0.1, fly: 0.25 } },
  snowleopard: { tail: { swish: 0.16, fly: 0.12 } },
  boar: { tail: { swish: 0.5, fly: 0.9 } },
  camel: { tail: { swish: 0.35, fly: 0.3 } },
};

const matrix = new THREE.Matrix4();
const shift = new THREE.Matrix4();
const normals = new THREE.Matrix3();
const corner = new THREE.Vector3();
const shapeIds = new WeakMap();
let shapes = 0;
/** A number for each shape there is, the same every time it is asked for. */
function shapeId(geometry) {
  if (!shapeIds.has(geometry)) shapeIds.set(geometry, shapes++);
  return shapeIds.get(geometry);
}

/** Which joint a node of a model moves with: itself, or the nearest above it that is one. */
function jointOf(node, moving, spare) {
  for (let at = node; at; at = at.parent) {
    const name = at.name.replace(/\.coat$/, '');
    if (name === 'body' || name === 'head' || name.startsWith('leg.') || spare.includes(name)) return name;
    if (name === 'tail' && moving.tail) return name;
    if (name.startsWith('wing.') && moving.wings) return name;
  }
  return 'body';
}

/**
 * The shapes of `nodes` as one, turned to face +X, about `pivot` (a place in the model's file):
 * the parts made to take a coat colour have `tinted` 1.
 */
function joined(nodes, pivot) {
  const count = nodes.reduce((sum, node) => sum + node.geometry.attributes.position.count, 0);
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const tinted = new Float32Array(count);
  const shade = new Float32Array(count);
  let from = 0;
  for (const node of nodes) {
    const { geometry } = node;
    matrix
      .copy(node.modelMatrix)
      .premultiply(shift.makeTranslation(-pivot.x, -pivot.y, -pivot.z))
      .premultiply(TURN);
    normals.getNormalMatrix(matrix);
    const corners = geometry.attributes.position.count;
    for (let i = 0; i < corners; i++) {
      corner
        .fromBufferAttribute(geometry.attributes.position, i)
        .applyMatrix4(matrix)
        .toArray(position, (from + i) * 3);
      corner
        .fromBufferAttribute(geometry.attributes.normal, i)
        .applyMatrix3(normals)
        .normalize()
        .toArray(normal, (from + i) * 3);
    }
    color.set(geometry.attributes.color.array, from * 3);
    shade.set(geometry.userData.shade, from);
    if (node.name.endsWith('.coat')) tinted.fill(1, from, from + corners);
    from += corners;
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(position, 3));
  shape.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  shape.setAttribute('color', new THREE.BufferAttribute(color, 3));
  shape.setAttribute('tinted', new THREE.BufferAttribute(tinted, 1));
  shape.computeBoundingBox();
  shape.computeBoundingSphere();
  // Kept and drawn by every flock of the kind, and copied from by whatever stands one somewhere.
  shape.userData = { shared: true, shade };
  return shape;
}

/** How far up a leg that is straight as it stands its knee is, as a part of its length. */
const KNEE = 0.54;
/** How far above and below the knee the skin is shared between the two halves of the leg, as a part of its length. */
const SKIN = 0.075;

/**
 * Where the leg drawn as `shape` bends: at the wrist of a fore leg, which goes forward, and at
 * the hock of a hind one, which goes back. A hind leg that is drawn with a hock has it where it
 * reaches furthest back; any other bends a little over half way up. All of it is measured from the
 * hip in the leg's own plane: `a` ahead of it and `h` above it (which is less than none), `upper`
 * and `lower`, how long the two halves are, `side`, 1 or -1 for the way the joint goes, and
 * `hip` and `foot`, the angle each half makes there with the straight line between them.
 */
function kneeOf(shape, length, hind) {
  const corners = shape.attributes.position;
  let a = 0;
  let h = (KNEE - 1) * length;
  if (hind) {
    for (let up = 0.36; up < 0.68; up += 0.02) {
      const at = (up - 1) * length;
      let [low, high] = [Infinity, -Infinity];
      for (let i = 0; i < corners.count; i++) {
        if (Math.abs(corners.getY(i) - at) > 0.06 * length) continue;
        low = Math.min(low, corners.getX(i));
        high = Math.max(high, corners.getX(i));
      }
      const middle = (low + high) / 2;
      if (middle < Math.min(a, -0.05 * length)) [a, h] = [middle, at];
    }
  }
  const upper = Math.hypot(a, h);
  const lower = Math.hypot(a, h + length);
  const side = hind ? -1 : 1;
  return { a, h, upper, lower, side, ...cornersOf(upper, lower, length) };
}

/** The angles at the hip and at the foot of a leg whose halves are `upper` and `lower` long, with its foot `apart` from its hip. */
function cornersOf(upper, lower, apart, target = {}) {
  const angle = (one, other) =>
    Math.acos(clamp((one * one + apart * apart - other * other) / (2 * one * apart), -1, 1));
  target.hip = angle(upper, lower);
  target.foot = angle(lower, upper);
  return target;
}

/** The kits animalKit has made, by name, for as long as something is drawn with them: an animal of a far land goes with the land. */
const kits = new Map();

/**
 * The animal modelled in models/`name`.glb as the game draws it, or null if there is no such
 * model. `without` leaves nodes of the model out by name (a hind is a deer without 'antlers'), and
 * `spare` names those that some of a flock have and others `hide` (see pose): its calves' antlers.
 *
 *   kit.parts    each part that moves as one: its `shape`, and the `joints` it is drawn at
 *                ({ kind: 'body' | 'head' | 'leg' | 'tail' | 'wing' | 'spare', index })
 *   kit.joints   every joint of every part, in the order a flock keeps them: a leg that bends is
 *                followed by its 'shank', which is what is below its knee
 *   kit.legs     each leg's hip, { a, h, b }: how far forward, how high and how far to the right
 *                of the model's middle it is; its length is `h`, as the model stands on y = 0.
 *                One that bends has a `knee` (see kneeOf)
 *   kit.far      the simple shape for far away
 *   kit.height, kit.reach   how tall it stands, and how long its legs are, in metres
 *   kit.span     the ground it takes up, { fore, hind, side }: how far it reaches ahead of its
 *                middle and behind it, and half its width
 */
export function animalKit(name, { without = [], spare = [] } = {}) {
  const key = `${name}|${without.join()}|${spare.join()}`;
  // Asked for before the kit is looked for, so that every place with such an animal is heard asking for its
  // model and not only the first (see hearModels in models.js).
  const source = model(name);
  const made = kits.get(key)?.deref();
  if (made) return made;
  let kit = null;
  if (source) {
    const manner = MANNERS[name] ?? {};
    const moving = { tail: Boolean(manner.tail), wings: Boolean(manner.wings) };
    const groups = new Map();
    let height = 0;
    for (const node of source.parts) {
      if (without.some(left => node.name === left || node.name.startsWith(`${left}.`))) continue;
      const joint = jointOf(node, moving, spare);
      if (!groups.has(joint)) groups.set(joint, []);
      groups.get(joint).push(node);
      height = Math.max(height, node.geometry.boundingBox.max.y + node.modelPosition.y);
    }
    // A place in the file as it is here: forward, up and to the right.
    const placed = joint => {
      const at = joint === 'body' ? new THREE.Vector3() : source.node(joint).modelPosition;
      return { at, a: -at.z, h: at.y, b: at.x };
    };
    const legNames = [...groups.keys()].filter(joint => joint.startsWith('leg.'));
    // Fore before hind, and left before right.
    legNames.sort((one, other) => placed(other).a - placed(one).a || placed(one).b - placed(other).b);
    const legs = legNames.map(joint => placed(joint));
    const middle = legs.reduce((sum, leg) => sum + leg.a, 0) / legs.length;
    const fore = legs.filter(leg => leg.a > middle + 0.05);
    const hind = legs.filter(leg => leg.a < middle - 0.05);
    const mean = (list, of) => list.reduce((sum, item) => sum + of(item), 0) / list.length;

    const parts = [];
    const add = (joint, kind, index) => {
      const nodes = groups.get(joint);
      if (!nodes) return;
      // Legs that are the same shapes hung at different hips are drawn as one part.
      const same = nodes.map(node => `${shapeId(node.geometry)}${node.name.endsWith('.coat') ? 'c' : ''}`).join();
      const part = parts.find(made => made.same === same && kind === 'leg');
      if (part) part.joints.push({ kind, index });
      else parts.push({ same, shape: joined(nodes, placed(joint).at), joints: [{ kind, index }] });
    };
    add('body', 'body', 0);
    add('head', 'head', 0);
    legNames.forEach((joint, index) => add(joint, 'leg', index));
    add('tail', 'tail', 0);
    const wingNames = [...groups.keys()].filter(joint => joint.startsWith('wing.')).sort();
    wingNames.forEach((joint, index) => add(joint, 'wing', index));
    const spares = spare.filter(joint => groups.has(joint));
    spares.forEach((joint, index) => add(joint, 'spare', index));

    // Beasts on four legs bend them. A bird's are too thin to show it, and one that hops goes with them folded.
    if (fore.length && hind.length && !manner.bound) {
      for (const { shape, joints } of parts) {
        if (joints[0].kind !== 'leg') continue;
        for (const { index } of joints) legs[index].knee = kneeOf(shape, legs[index].h, legs[index].a < middle);
        const { h, knee } = legs[joints[0].index];
        const { position } = shape.attributes;
        // How much each corner goes with the part below the knee.
        shape.userData.below = Float32Array.from({ length: position.count }, (_, i) =>
          smoothstep(knee.h - position.getY(i), -SKIN * h, SKIN * h),
        );
      }
    }

    kit = {
      name,
      parts,
      joints: parts.flatMap(part =>
        part.joints.flatMap(joint =>
          joint.kind === 'leg' && legs[joint.index].knee ? [joint, { kind: 'shank', index: joint.index }] : [joint],
        ),
      ),
      whole: null,
      legs,
      neck: groups.has('head') ? placed('head') : null,
      tail: groups.has('tail') ? { ...placed('tail'), ...manner.tail } : null,
      wings: wingNames.map(joint => placed(joint)),
      // What each spare part is called, and whether it goes with the head or with the body.
      spares: spares.map(name => ({ name, on: jointOf(source.node(name).parent, moving, []) })),
      far: source.far.length ? joined(source.far, new THREE.Vector3()) : null,
      height,
      reach: mean(legs, leg => leg.h),
      // Its shortest leg, as a part of that.
      short: Math.min(...legs.map(leg => leg.h)) / mean(legs, leg => leg.h),
      // Where the fore and the hind feet stand, for the slope between them: none for a bird.
      fore: fore.length && hind.length ? mean(fore, leg => leg.a) : 0,
      hind: fore.length && hind.length ? mean(hind, leg => leg.a) : 0,
      // How far from its middle its feet are, which is the ground they cover when it turns on the spot.
      turn: fore.length && hind.length ? (mean(fore, leg => leg.a) - mean(hind, leg => leg.a)) / 2 : 0.1,
      // The body turns about its middle at the height of its hips.
      pivot: { a: mean(legs, leg => leg.a), h: mean(legs, leg => leg.h) },
      graze: 0,
      bound: manner.bound ?? 0,
      step: manner.step ?? 0.1,
      tuck: manner.tuck ?? 0.3,
      triangles: source.triangles,
      span: null,
    };
  }
  if (kit) {
    kit.graze = grazeOf(kit);
    kit.span = spanOf(kit);
  }
  if (kit) kits.set(key, new WeakRef(kit));
  return kit;
}

/** How far a kit's head has to be lowered for its muzzle to be down in the grass, in radians: no further than looks right. */
function grazeOf(kit) {
  const head = kit.parts.find(part => part.joints[0].kind === 'head');
  if (!head || !kit.neck) return 0;
  const corners = head.shape.attributes.position;
  const grass = kit.height * 0.14;
  for (let nod = 0.3; nod < 1.05; nod += 0.05) {
    // Lowered by `nod`, a corner `x` ahead of the neck and `y` above it is this high.
    for (let i = 0; i < corners.count; i += 3) {
      if (kit.neck.h - corners.getX(i) * Math.sin(nod) + corners.getY(i) * Math.cos(nod) < grass) return nod;
    }
  }
  return 1.05;
}

/** The ground a kit's body and head take up. */
function spanOf(kit) {
  const span = { fore: 0, hind: 0, side: 0 };
  for (const { shape, joints } of kit.parts) {
    const { min, max } = shape.boundingBox;
    if (joints[0].kind === 'head') span.fore = Math.max(span.fore, kit.neck.a + max.x);
    if (joints[0].kind !== 'body') continue;
    span.fore = Math.max(span.fore, max.x);
    span.hind = Math.max(span.hind, -min.x);
    span.side = Math.max(span.side, max.z);
  }
  return span;
}

// --- How animals keep out of each other -----------------------------------------------------

/** How fast one gives way to another it stands against, in metres a second, on top of how fast they are going. */
const GIVE_WAY = 0.7;
const gap = { x: 0, z: 0, away: 0 };

/** The line along the middle of an animal's back, as where it starts and how far it runs: { x, z, dx, dz }. */
function backLine(kit, { x, z, heading, size = 1 }, line) {
  const { fore, hind, side } = kit.span;
  const [from, to] = [(side - hind) * size, (fore - side) * size];
  const [ch, sh] = [Math.cos(heading), -Math.sin(heading)];
  return Object.assign(line, { x: x + ch * from, z: z + sh * from, dx: ch * (to - from), dz: sh * (to - from) });
}
const lines = [
  { x: 0, z: 0, dx: 0, dz: 0 },
  { x: 0, z: 0, dx: 0, dz: 0 },
];

/** Keeps in `gap` the shortest way there is from the line `from` to (x, z), turned round if `back`. */
function nearer(from, x, z, back) {
  const t = clamp(((x - from.x) * from.dx + (z - from.z) * from.dz) / (from.dx ** 2 + from.dz ** 2 || 1), 0, 1);
  const [ox, oz] = [x - from.x - from.dx * t, z - from.z - from.dz * t];
  const away = Math.hypot(ox, oz);
  if (away >= gap.away) return;
  Object.assign(gap, { x: back ? -ox : ox, z: back ? -oz : oz, away });
}

/**
 * Moves two animals of a kind that stand in one another apart, each half of the way, as fast as
 * animals give way. Each is { x, z, heading, size, speed }. Returns whether they were touching.
 */
export function giveWay(kit, one, other, dt) {
  const sizes = (one.size ?? 1) + (other.size ?? 1);
  const reach = Math.max(kit.span.fore, kit.span.hind) * sizes;
  if (Math.abs(one.x - other.x) > reach || Math.abs(one.z - other.z) > reach) return false;
  const a = backLine(kit, one, lines[0]);
  const b = backLine(kit, other, lines[1]);
  const across = a.dx * b.dz - a.dz * b.dx;
  const s = ((b.x - a.x) * b.dz - (b.z - a.z) * b.dx) / across;
  const t = ((b.x - a.x) * a.dz - (b.z - a.z) * a.dx) / across;
  const room = kit.span.side * sizes;
  gap.away = Infinity;
  if (s > 0 && s < 1 && t > 0 && t < 1) {
    // Right across each other: out the way their middles lie.
    const [mx, mz] = [b.x + b.dx / 2 - a.x - a.dx / 2, b.z + b.dz / 2 - a.z - a.dz / 2];
    const middles = Math.hypot(mx, mz);
    Object.assign(gap, middles > 0.01 ? { x: mx / middles, z: mz / middles } : { x: 1, z: 0 }, { away: 0 });
  } else {
    nearer(a, b.x, b.z, false);
    nearer(a, b.x + b.dx, b.z + b.dz, false);
    nearer(b, a.x, a.z, true);
    nearer(b, a.x + a.dx, a.z + a.dz, true);
    if (gap.away >= room) return false;
    gap.x /= gap.away || 1;
    gap.z /= gap.away || 1;
  }
  const step = Math.min((room - gap.away) / 2, (GIVE_WAY + (one.speed ?? 0) + (other.speed ?? 0)) * dt);
  one.x -= gap.x * step;
  one.z -= gap.z * step;
  other.x += gap.x * step;
  other.z += gap.z * step;
  return true;
}

// --- How an animal stands and steps ---------------------------------------------------------

const GRAVITY = 9.81;
/** When each foot comes down, as a part of the stride: the legs are fore left, fore right, hind left, hind right. */
const WALK = [0.25, 0.75, 0, 0.5];
const TROT = [0.5, 1, 0, 0.5];
const GALLOP = [0.5, 0.62, 0, 0.12];
const BOUND = [0.5, 0.54, 0, 0.04];
const TWO_LEGS = [0, 0.5];
/** How far a foot may be put ahead of its hip or left behind it, in leg lengths. */
const FOOT_REACH = 0.62;
/** How fast a foot on the ground is eased to where the stride would have it, each second: slowly, so it is not seen to slide. */
const PLANTED = 2;
/** How fast a body comes back up to the height its legs allow, each second. */
const RISE = 5;
/** How far back a sitting animal leans, in radians. */
const SIT = 0.55;
/** The steepest its body tips with the ground, in radians: past this its legs take up the rest. */
const STEEPEST = 0.75;
/** How much of the slope under it an animal's head leaves out, to keep level. */
const HEAD_LEVEL = 0.6;
/** How much of what a leg that stands has too much of its shoulder takes up, in leg lengths, before the knee bends. */
const GIVE = 0.05;
/** The most a leg folds at the knee, as a part of its length: past this it goes up into the body. */
const FOLD = 0.55;
/** How long an animal that looks up from the grass keeps its head up, in seconds. */
const GLANCE = 4.2;

/** What is kept of one animal from one moment to the next. */
function createStance(kit, random) {
  return {
    x: null,
    z: 0,
    /** The way it faces, which follows the way it is told to face. */
    heading: null,
    /** How far through its stride it is, from 0 to 1, and how fast it has been going. */
    phase: random(),
    speed: 0,
    going: false,
    gait: 0,
    y: null,
    slope: 0,
    lean: 0,
    /** Each foot: how far ahead of its hip it is and how high off the ground, in leg lengths, and the step it is taking. */
    feet: kit.legs.map(() => {
      const at = (random() - 0.5) * 0.14;
      return { at, rest: at, lift: 0, from: 0, to: 0, t: 0, span: 0, down: true, off: 0 };
    }),
    /** Seconds until it next lifts its head from the grass to look about, and how long it has been looking. */
    glance: 4 + random() * 20,
    glancing: -1,
    /** Seconds until it next shifts a foot, and until it next swishes its tail; and how long it has been swishing. */
    shift: 2 + random() * 12,
    swish: 2 + random() * 10,
    swishing: -1,
    glanceTo: 0,
    fly: 0,
    far: false,
    /** Where it was last drawn and how much room it takes, for the sphere its flock is seen by. */
    seen: { x: 0, z: 0, size: 0, turn: -1 },
  };
}

const ease = t => t * t * (3 - 2 * t);

/**
 * Turns an animal to face the way it is told to, no faster than an animal turns, and moves its
 * stride on for the ground it has covered since it was last placed, putting each foot where
 * the stride has it. Returns how fast it is going for its size.
 */
function step(kit, stance, at, dt, random) {
  const scale = at.scale ?? 1;
  const reach = kit.reach * scale;
  let covered = 0;
  let dx = 0;
  let dz = 0;
  if (stance.x !== null) {
    dx = at.x - stance.x;
    dz = at.z - stance.z;
    covered = Math.hypot(dx, dz);
  }
  stance.x = at.x;
  stance.z = at.z;
  if (stance.heading === null || covered > 3) {
    // Put down somewhere else, not walked there.
    covered = 0;
    stance.y = null;
    stance.heading = at.heading;
  } else {
    // It turns faster the faster it is going, and a bird faster than a beast. Turning on the spot
    // its feet have ground to cover as well, so they step round.
    const quick = (2.6 + (6 * stance.speed) / Math.sqrt(GRAVITY * reach)) * (kit.legs.length === 2 ? 2 : 1);
    const turn = clamp(angleDelta(stance.heading, at.heading), -quick * dt, quick * dt);
    stance.heading += turn;
    // Stepping backwards, the stride runs backwards.
    if (dx * Math.cos(stance.heading) - dz * Math.sin(stance.heading) < -0.3 * covered) covered = -covered;
    else covered += Math.abs(turn) * kit.turn * scale;
  }
  stance.speed = damp(stance.speed, Math.abs(covered) / dt, 10, dt);
  // How fast it goes for its size: the same for a walking hen and a walking horse.
  const pace = stance.speed / Math.sqrt(GRAVITY * reach);
  const stride = Math.max(0.9, 2.3 * pace ** 0.6);
  stance.phase = (((stance.phase + covered / (stride * reach)) % 1) + 1) % 1;
  const going = pace > (stance.going ? 0.02 : 0.04);
  const stopped = stance.going && !going;
  stance.going = going;
  stance.gait = damp(stance.gait, going ? 1 : 0, 8, dt);

  // The faster it goes, the less of the stride each foot spends on the ground: never so much
  // that the ground would carry it further back than its leg reaches.
  const down = Math.min(clamp(0.72 - 0.24 * pace, 0.36, 0.68), (2 * FOOT_REACH * kit.short) / stride);
  const span = (down * stride) / 2;
  const trot = smoothstep(pace, 0.5, 0.75);
  const gallop = smoothstep(pace, 1.05, 1.35);
  const height = kit.step + 0.09 * Math.min(pace, 1.5);
  const feet = stance.feet;
  for (let i = 0; i < feet.length; i++) {
    const foot = feet[i];
    if (going) {
      const starts =
        feet.length === 2 ? TWO_LEGS[i] : kit.bound ? BOUND[i] : lerp(lerp(WALK[i], TROT[i], trot), GALLOP[i], gallop);
      const through = (stance.phase - starts + 2) % 1;
      // A shorter leg swings further, so that every foot takes a step of the same length.
      const even = kit.reach / kit.legs[i].h;
      if (through < down) {
        // On the ground it stays where it was put, and the body goes on over it: it is carried
        // back by the ground covered, and only eased towards where the stride would have it.
        const to = span * even * (1 - (2 * through) / down);
        foot.at = damp(foot.at - covered / (kit.legs[i].h * scale), to, PLANTED, dt);
        foot.lift = damp(foot.lift, 0, 40, dt);
        foot.down = true;
      } else {
        // In the air it is brought forward to where it will be put down, leaving the ground and
        // coming back to it as fast as the ground goes by, from wherever it was picked up.
        const swing = (through - down) / (1 - down);
        const trail = ((-2 * (1 - down)) / down) * swing * (swing - 1) * (2 * swing - 1);
        const to = span * even * (2 * ease(swing) - 1 + trail);
        if (foot.down) foot.off = foot.at - to;
        foot.down = false;
        foot.off = damp(foot.off, 0, 18, dt);
        foot.at = to + foot.off;
        foot.lift = damp(foot.lift, height * Math.sin(swing * Math.PI), 40, dt);
      }
      foot.span = 0;
      continue;
    }
    foot.down = true;
    if (stopped && (Math.abs(foot.at - foot.rest) > 0.04 || foot.lift > 0.01)) {
      // Come to a stand: each foot in turn is brought back under it.
      Object.assign(foot, { from: foot.at, to: foot.rest, t: -i * 0.16, span: 0.34 });
    }
    if (foot.span > 0) {
      foot.t += dt;
      const through = clamp(foot.t / foot.span, 0, 1);
      foot.at = lerp(foot.from, foot.to, ease(through));
      foot.lift = Math.max(damp(foot.lift, 0, 24, dt), Math.sin(through * Math.PI) * kit.step * 0.7);
      if (through === 1) foot.span = 0;
    } else foot.lift = damp(foot.lift, 0, 24, dt);
  }
  if (!going && (stance.shift -= dt) <= 0) {
    // Standing, it shifts a foot now and then.
    stance.shift = 5 + random() * 16;
    const foot = feet[Math.floor(random() * feet.length)];
    if (foot && foot.span === 0) {
      foot.rest = (random() - 0.5) * 0.2;
      Object.assign(foot, { from: foot.at, to: foot.rest, t: 0, span: 0.55 });
    }
  }

  // Grazing, it lifts its head to look about now and then.
  if ((stance.glance -= dt) <= 0) {
    stance.glance = 9 + random() * 24;
    stance.glancing = 0;
    stance.glanceTo = (random() - 0.5) * 1.1;
  }
  if (stance.glancing >= 0 && (stance.glancing += dt) > GLANCE) stance.glancing = -1;

  // The tail swishes once in a while, and streams out behind at a run.
  if (kit.tail) {
    if ((stance.swish -= dt) <= 0) {
      stance.swish = 4 + random() * 13;
      stance.swishing = 0;
    }
    if (stance.swishing >= 0 && (stance.swishing += dt) > 1.7) stance.swishing = -1;
    stance.fly = damp(stance.fly, Math.min(1, pace), 5, dt);
  }
  return pace;
}

const posed = {
  body: new THREE.Matrix4(),
  head: new THREE.Matrix4(),
  tail: new THREE.Matrix4(),
  leg: [0, 1, 2, 3].map(() => new THREE.Matrix4()),
  shank: [0, 1, 2, 3].map(() => new THREE.Matrix4()),
  wing: [0, 1].map(() => new THREE.Matrix4()),
  spare: [0, 1, 2].map(() => new THREE.Matrix4()),
};
/** Where a part goes that is not to be seen: all of it in one point. */
const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0);
const local = new THREE.Matrix4();
const euler = new THREE.Euler();
const hipAhead = [0, 0, 0, 0];
const hipUp = [0, 0, 0, 0];
const footAhead = [0, 0, 0, 0];
const footGround = [0, 0, 0, 0];
const bent = { hip: 0, foot: 0 };
const flat = () => 0;
/** Where the part drawn at `joint` has been posed. */
const partOf = joint => (Array.isArray(posed[joint.kind]) ? posed[joint.kind][joint.index] : posed[joint.kind]);

/** Turned by `heading` about the vertical and then `pitch` nose up, `scale` times the size, with its origin at (x, y, z). */
function turned(target, heading, pitch, scale, x, y, z) {
  const ch = Math.cos(heading) * scale;
  const sh = Math.sin(heading) * scale;
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  return target.set(ch * cp, -ch * sp, sh, x, sp * scale, cp * scale, 0, y, -sh * cp, sh * sp, ch, z, 0, 0, 0, 1);
}

/**
 * Works out where every part of an animal is, into `posed`. `at` says where it is and what
 * it is doing; all but the first three can be left out:
 *
 *   x, z, heading   where it stands and the way it faces: 0 is +X, and a quarter turn left is -Z
 *   scale           how much larger than its model it is
 *   nod             how far its head is lowered, in radians; `look` turns the head to its left,
 *                   and `tilt` cocks it
 *   pitch           how far its body is tipped nose up, on top of what the ground asks for
 *   sit             from 0 to 1, how far it sits back on its haunches
 *   drop            how far it crouches, in metres
 *   lift            how far off the ground it is, in metres, as it leaps
 *   afloat          the height of its middle when it swims, in place of the ground's
 *   steady          that its head stays where it is told: it does not look up from the grass by itself
 *   legs            how far each leg is swung forward, in radians, when its feet are off the ground
 *   wings           how far its wings are opened, in radians
 *   wag             how far its tail is swung to the side, on top of its own swishing
 *   hide            the names of the kit's spare parts that this one goes without
 *   ground          the height of what it stands on at (x, z), where that is not the land's own ground
 *
 * `far` leaves out the legs and the ground under each foot, for one too far off to tell.
 */
function pose(kit, stance, at, dt, random, far = false, ground = terrainHeight) {
  const scale = at.scale ?? 1;
  const pace = dt > 0 ? step(kit, stance, at, dt, random) : 0;
  const heading = dt > 0 ? stance.heading : at.heading;
  const ch = Math.cos(heading);
  const sh = Math.sin(heading);
  const afloat = at.afloat !== undefined;
  const bounding = kit.bound ? stance.gait : smoothstep(pace, 1.05, 1.35) * stance.gait;

  // The body follows the ground from its fore feet to its hind feet.
  let slope = 0;
  if (kit.fore !== kit.hind && !afloat) {
    const fore = kit.fore * scale;
    const hind = kit.hind * scale;
    const rise = ground(at.x + ch * fore, at.z - sh * fore) - ground(at.x + ch * hind, at.z - sh * hind);
    slope = clamp(Math.atan2(rise, fore - hind), -STEEPEST, STEEPEST);
  }
  // At a gallop, and in every hop, it rocks: nose up as it pushes off and down as it lands.
  const rock = bounding * (kit.bound ? 0.22 : 0.06) * Math.cos((stance.phase - 0.3) * Math.PI * 2);
  const lean = (at.pitch ?? 0) + (at.sit ?? 0) * SIT + rock;
  stance.slope = dt > 0 ? damp(stance.slope, slope, 9, dt) : slope;
  stance.lean = dt > 0 ? damp(stance.lean, lean, 14, dt) : lean;
  const pitch = stance.slope + stance.lean;
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const pa = kit.pivot.a * scale;
  const ph = kit.pivot.h * scale;

  // How high it stands: as high as its legs let it, each foot on its own bit of ground.
  /** The ground `ahead` of where it stands and `side` to its right. */
  const under = (ahead, side) => ground(at.x + ch * ahead + sh * side, at.z - sh * ahead + ch * side);
  let top = Infinity;
  const legs = far ? 0 : kit.legs.length;
  for (let i = 0; i < legs; i++) {
    const leg = kit.legs[i];
    const foot = stance.feet[i];
    const length = leg.h * scale;
    const ahead = pa + (leg.a * scale - pa) * cp - (length - ph) * sp;
    const up = ph + (leg.a * scale - pa) * sp + (length - ph) * cp;
    const out = clamp(foot.at, -FOOT_REACH, FOOT_REACH) * length;
    const side = leg.b * scale;
    const floor = afloat ? 0 : under(ahead + out, side) + foot.lift * length;
    hipAhead[i] = ahead;
    hipUp[i] = up;
    footAhead[i] = out;
    footGround[i] = floor;
    top = Math.min(top, floor + Math.sqrt(length * length - out * out) - up);
  }
  let y;
  if (afloat) y = at.afloat;
  else {
    if (far || !legs) top = ground(at.x, at.z);
    top -= (at.drop ?? 0) * scale;
    // Down it goes at once, so no foot is left in the air, and up it comes slowly: over a stride
    // it keeps to the height its legs allow at their widest, as legs that bend would hold it.
    stance.y = stance.y === null || dt <= 0 ? top : Math.min(top, damp(stance.y, top, RISE, dt));
    const hop = bounding * (kit.bound || 0.07) * kit.reach * scale;
    y = stance.y + (at.lift ?? 0) + hop * Math.max(0, Math.sin((stance.phase - 0.2) * Math.PI * 2));
  }

  // The body, turned about its middle at the height of its hips.
  turned(
    posed.body,
    heading,
    pitch,
    scale,
    at.x + ch * (pa * (1 - cp) + ph * sp),
    y + ph * (1 - cp) - pa * sp,
    at.z - sh * (pa * (1 - cp) + ph * sp),
  );
  if (far) return;

  for (let i = 0; i < legs; i++) {
    const leg = kit.legs[i];
    const { knee } = leg;
    const length = leg.h * scale;
    const hipY = y + hipUp[i];
    const room = hipY - footGround[i];
    const out = footAhead[i];
    let swing;
    let tucked = 0;
    let folded = 0;
    let short = 1;
    if (at.legs && (at.lift ?? 0) > 0) {
      swing = at.legs[i];
      if (knee) folded = 0.06 * length;
    } else if (afloat || room >= Math.sqrt(length * length - out * out)) {
      // Off the ground, or swimming: the leg hangs as the stride has it.
      swing = Math.asin(out / length);
    } else {
      // The foot goes down on its own bit of ground.
      const less = length - Math.hypot(out, room);
      swing = Math.atan2(out, Math.max(room, 1e-3));
      if (knee) {
        // A leg with too little room under its hip bends. One that stands only does so once its
        // shoulder has given all it has, so that an animal at rest stands on straight legs.
        const lifted = smoothstep(stance.feet[i].lift, 0, kit.step * 0.5);
        folded = clamp(less - GIVE * length * (1 - lifted), 0, FOLD * length);
        tucked = less - folded;
      } else {
        // One that can't goes a little way up into the body, and past that it is drawn that
        // much shorter, as a leg bent under it would be.
        tucked = Math.min(less, kit.tuck * length);
        short = Math.max(0.2, (length - less + tucked) / length);
      }
    }
    const side = leg.b * scale;
    const cs = Math.cos(swing);
    const ss = Math.sin(swing);
    /** Where the hip is, slid up along the leg by what is tucked away. */
    const hipA = hipAhead[i] - ss * tucked;
    const hipH = hipY + cs * tucked;
    if (knee) {
      cornersOf(knee.upper, knee.lower, leg.h - folded / scale, bent);
      const thigh = swing + knee.side * (bent.hip - knee.hip);
      const shank = swing - knee.side * (bent.foot - knee.foot);
      turned(posed.leg[i], heading, thigh, scale, at.x + ch * hipA + sh * side, hipH, at.z - sh * hipA + ch * side);
      // What is below the knee is drawn about the hip as well: put where its knee meets the other's.
      const [ct, st, cl, sl] = [Math.cos(thigh), Math.sin(thigh), Math.cos(shank), Math.sin(shank)];
      const kneeA = hipA + scale * (knee.a * (ct - cl) - knee.h * (st - sl));
      const kneeH = hipH + scale * (knee.a * (st - sl) + knee.h * (ct - cl));
      turned(
        posed.shank[i],
        heading,
        shank,
        scale,
        at.x + ch * kneeA + sh * side,
        kneeH,
        at.z - sh * kneeA + ch * side,
      );
      continue;
    }
    const drawn = turned(
      posed.leg[i],
      heading,
      swing,
      scale,
      at.x + ch * hipA + sh * side,
      hipH,
      at.z - sh * hipA + ch * side,
    ).elements;
    drawn[4] *= short;
    drawn[5] *= short;
    drawn[6] *= short;
  }

  if (kit.neck) {
    // Walking, the head nods with each step of the fore feet.
    const nodding = stance.gait * (1 - smoothstep(pace, 0.5, 0.75)) * 0.035 * Math.sin(stance.phase * Math.PI * 4);
    // And a head down in the grass comes up for a look about, and goes back down.
    const nod = at.nod ?? 0;
    const through = stance.glancing;
    const up =
      through < 0 || nod < 0.25 || at.steady
        ? 0
        : smoothstep(through, 0, 0.9) * (1 - smoothstep(through, GLANCE - 1.1, GLANCE));
    const lowered = nod * (1 - up) + nodding + stance.slope * HEAD_LEVEL;
    const look = (at.look ?? 0) + up * stance.glanceTo * Math.sin((through / GLANCE) * Math.PI);
    local.makeRotationFromEuler(euler.set(at.tilt ?? 0, look, -lowered, 'YZX'));
    posed.head.copy(posed.body).multiply(local.setPosition(kit.neck.a, kit.neck.h, kit.neck.b));
  }
  if (kit.tail) {
    const through = stance.swishing;
    const swish = through < 0 ? 0 : Math.sin(through * 7.4) * Math.sin((through / 1.7) * Math.PI) * kit.tail.swish;
    local.makeRotationFromEuler(euler.set(0, swish + (at.wag ?? 0), -stance.fly * kit.tail.fly, 'YZX'));
    posed.tail.copy(posed.body).multiply(local.setPosition(kit.tail.a, kit.tail.h, kit.tail.b));
  }
  for (let i = 0; i < kit.wings.length; i++) {
    const wing = kit.wings[i];
    // A wing opens out from the side it is on.
    local.makeRotationX(wing.b < 0 ? (at.wings ?? 0) : -(at.wings ?? 0));
    posed.wing[i].copy(posed.body).multiply(local.setPosition(wing.a, wing.h, wing.b));
  }
  kit.spares.forEach(({ name, on }, i) => posed.spare[i].copy(at.hide?.includes(name) ? NOWHERE : posed[on]));
}

/**
 * What stands in for an animal built from blocks when its kind is drawn from a model: the
 * handles its routine moves (its `root`, and the `body`, `head` and `legs` that turn on it),
 * with nothing of their own to draw, and `drawn`, what the model is told of it (see pose).
 */
export function standIn() {
  const handle = () => new THREE.Group();
  return {
    root: handle(),
    body: handle(),
    head: handle(),
    legs: [0, 1, 2, 3].map(handle),
    drawn: { x: 0, z: 0, heading: 0, nod: 0 },
  };
}

// --- A flock ----------------------------------------------------------------------------------

const WHITE = new THREE.Color(1, 1, 1);
/** An animal is its simple shape past this many times its own height, and no nearer than the first or further than the second of these. */
const FAR_HEIGHTS = 50;
const FAR_SPAN = [40, 140];

/** Every part of a kit as one shape, a copy of the part for each joint it is drawn at, each corner with its `joint`. */
function wholeOf(kit) {
  if (kit.whole) return kit.whole;
  const count = kit.parts.reduce((sum, part) => sum + part.shape.attributes.position.count * part.joints.length, 0);
  const whole = new THREE.BufferGeometry();
  const joint = new Float32Array(count);
  for (const [name, size] of [
    ['position', 3],
    ['normal', 3],
    ['color', 3],
    ['tinted', 1],
  ]) {
    const all = new Float32Array(count * size);
    let from = 0;
    for (const part of kit.parts) {
      for (const at of part.joints) {
        all.set(part.shape.attributes[name].array, from * size);
        const corners = part.shape.attributes.position.count;
        const first = kit.joints.indexOf(at);
        const { below } = part.shape.userData;
        // Kept just short of the next joint, so that all of it is still counted from this one.
        if (below) for (let i = 0; i < corners; i++) joint[from + i] = first + Math.min(below[i], 0.998);
        else joint.fill(first, from, from + corners);
        from += corners;
      }
    }
    whole.setAttribute(name, new THREE.BufferAttribute(all, size));
  }
  whole.setAttribute('joint', new THREE.BufferAttribute(joint, 1));
  whole.computeBoundingBox();
  whole.computeBoundingSphere();
  // Drawn by every flock of the kind.
  whole.userData = { shared: true };
  kit.whole = whole;
  return whole;
}

/**
 * Draws up to `count` animals of one kind (see animalKit) in `scene`, each with a coat colour
 * of its own. Every frame they are to be seen, call begin(eye), then place(i, at, dt) for each
 * animal (see pose for `at`, which may also have a `coat`), then end(); and hide() when they
 * are too far off to be drawn at all. `eye` is where they are looked at from, { x, z }: an
 * animal far from it is drawn as its simple shape. With `shadows` false they cast none.
 *
 * The mesh of those near by has no matrix for each animal worth the name: where they are is in
 * `joints`, its texture, and in the sphere it is seen by.
 */
export function createFlock(scene, kit, count, { seed = 1, shadows = true } = {}) {
  const random = createRandom(seed);
  /** Round all of them, so the flock is left out of the drawing while it is out of view. */
  const bounds = new THREE.Sphere();
  const drawn = (shape, material) => {
    const mesh = new THREE.InstancedMesh(shape, material, count);
    mesh.setColorAt(0, WHITE);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = shadows;
    mesh.boundingSphere = bounds;
    mesh.count = 0;
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, used: 0, owners: new Int16Array(count).fill(-1), recoloured: false };
  };
  const across = kit.joints.length * 16;
  const places = new Float32Array(across * count);
  const joints = new THREE.DataTexture(places, kit.joints.length * 4, count, THREE.RGBAFormat, THREE.FloatType);
  joints.needsUpdate = true;
  const near = drawn(wholeOf(kit), jointed(coatMaterial, joints));
  near.mesh.customDepthMaterial = jointed(jointedDepth, joints);
  near.mesh.userData.joints = joints;
  near.mesh.userData.textures = [joints];
  const far = kit.far ? drawn(kit.far, coatMaterial) : null;
  far?.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const layers = far ? [near, far] : [near];
  const stances = Array.from({ length: count }, () => createStance(kit, random));
  const farAt = scale => clamp(kit.height * scale * FAR_HEIGHTS, ...FAR_SPAN);
  const eye = { x: 0, z: 0 };
  let low = 0;
  let high = 0;
  let placed = 0;
  let turn = 0;

  /** Takes the next place of `layer` for animal `i` in the colour `coat`, and returns which it is. */
  function put(layer, i, coat) {
    const slot = layer.used++;
    if (layer.owners[slot] !== i) {
      layer.owners[slot] = i;
      layer.recoloured = true;
    }
    if (layer.recoloured) coat.toArray(layer.mesh.instanceColor.array, slot * 3);
    return slot;
  }

  return {
    kit,
    meshes: layers.map(layer => layer.mesh),
    begin(from) {
      eye.x = from.x;
      eye.z = from.z;
      for (const layer of layers) layer.used = 0;
      bounds.center.set(0, 0, 0);
      low = Infinity;
      high = -Infinity;
      placed = 0;
      turn++;
    },
    place(i, at, dt) {
      const stance = stances[i];
      const scale = at.scale ?? 1;
      const away = Math.hypot(at.x - eye.x, at.z - eye.z);
      // A little further out to turn simple than to turn back, so one at the edge doesn't flicker.
      stance.far = Boolean(far) && away > farAt(scale) * (stance.far ? 0.95 : 1.05);
      pose(kit, stance, at, dt, random, stance.far, at.ground);
      const coat = at.coat ?? WHITE;
      if (stance.far) posed.body.toArray(far.mesh.instanceMatrix.array, put(far, i, coat) * 16);
      else {
        const row = put(near, i, coat) * across;
        for (let j = 0; j < kit.joints.length; j++) partOf(kit.joints[j]).toArray(places, row + j * 16);
      }
      const y = posed.body.elements[13];
      bounds.center.x += at.x;
      bounds.center.z += at.z;
      low = Math.min(low, y);
      high = Math.max(high, y + kit.height * scale * 1.3);
      placed++;
      Object.assign(stance.seen, { x: at.x, z: at.z, size: kit.height * scale * 1.6, turn });
    },
    end() {
      bounds.center.x /= placed || 1;
      bounds.center.z /= placed || 1;
      bounds.center.y = (low + high) / 2;
      bounds.radius = 0;
      for (const { seen } of stances) {
        if (seen.turn !== turn) continue;
        const out = Math.hypot(seen.x - bounds.center.x, seen.z - bounds.center.z) + seen.size;
        bounds.radius = Math.max(bounds.radius, out);
      }
      bounds.radius = Math.hypot(bounds.radius, (high - low) / 2);
      for (const layer of layers) {
        const { mesh } = layer;
        mesh.count = layer.used;
        mesh.visible = layer.used > 0;
        if (!mesh.visible) continue;
        if (layer === near) joints.needsUpdate = true;
        else mesh.instanceMatrix.needsUpdate = true;
        if (layer.recoloured) mesh.instanceColor.needsUpdate = true;
        layer.recoloured = false;
      }
    },
    hide() {
      for (const layer of layers) layer.mesh.visible = false;
    },
  };
}

/** Moves the leg `shape` as the flock's shader does: each corner with the leg, with its shank, or with some of each. */
function bend(shape, leg, shank) {
  const { position, normal } = shape.attributes;
  const { below } = shape.userData;
  const blend = new THREE.Matrix4();
  for (let i = 0; i < position.count; i++) {
    for (let k = 0; k < 16; k++) blend.elements[k] = lerp(leg.elements[k], shank.elements[k], below[i]);
    corner
      .fromBufferAttribute(position, i)
      .applyMatrix4(blend)
      .toArray(position.array, i * 3);
    corner
      .fromBufferAttribute(normal, i)
      .transformDirection(blend)
      .toArray(normal.array, i * 3);
  }
}

// --- One standing still ---------------------------------------------------------------------

/**
 * The animal of `kit` standing still as one shape, facing +X on y = 0, to be built into
 * something else (see PartsBuilder.add) or looked at: its coat is painted `coat`, and `at`
 * poses it (see pose).
 */
export function standingShape(kit, { coat = WHITE, ...at } = {}) {
  const stance = createStance(kit, () => 0.5);
  pose(kit, stance, { x: 0, z: 0, heading: 0, ...at }, 0, null, false, flat);
  const tint = new THREE.Color(coat);
  const shapes = [];
  for (const part of kit.parts) {
    for (const joint of part.joints) {
      if (joint.kind === 'spare' && at.hide?.includes(kit.spares[joint.index].name)) continue;
      const shape = part.shape.clone();
      if (part.shape.userData.below) bend(shape, posed.leg[joint.index], posed.shank[joint.index]);
      else shape.applyMatrix4(partOf(joint));
      const colors = shape.attributes.color.array;
      const tinted = shape.attributes.tinted.array;
      for (let i = 0; i < tinted.length; i++) {
        if (!tinted[i]) continue;
        colors[i * 3] *= tint.r;
        colors[i * 3 + 1] *= tint.g;
        colors[i * 3 + 2] *= tint.b;
      }
      shape.deleteAttribute('tinted');
      shapes.push(shape);
    }
  }
  const count = shapes.reduce((sum, shape) => sum + shape.attributes.position.count, 0);
  const whole = new THREE.BufferGeometry();
  const shade = new Float32Array(count);
  let from = 0;
  for (const name of ['position', 'normal', 'color']) {
    const all = new Float32Array(count * 3);
    from = 0;
    for (const shape of shapes) {
      all.set(shape.attributes[name].array, from * 3);
      if (name === 'color') shade.set(shape.userData.shade, from);
      from += shape.attributes[name].count;
    }
    whole.setAttribute(name, new THREE.BufferAttribute(all, 3));
  }
  whole.computeBoundingSphere();
  whole.userData = { shade };
  return whole;
}
