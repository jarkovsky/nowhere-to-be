// The savanna's animals. Each is one skin, modelled in Blender (see models/kit/savanna/beast.py), that bends at
// its joints: the shoulders and the knees, the neck, and all along an elephant's trunk. Whoever owns some of them
// says where each one is, which way it faces and how its head is held; from that its stride is worked out here,
// by the ground it covers, so that a foot that is down stays where it was put. All of one kind are drawn in one
// call near by and in one more, as a simple shape, further off, and never more than a few near.
//
// Where the joints are is kept in one picture for all of them, a row to an animal, and there is one material for
// all of them too, made once and used on every visit: the renderer holds on to a material with a shader of its
// own until it is disposed of, and a land's materials never are (see onCard in farbuild.js).
import * as THREE from 'three';
import { clamp, createRandom, damp, lerp, smoothstep } from '../../core/math.js';
import { model } from '../models.js';
import { terrainHeight } from '../terrain.js';

const TAU = Math.PI * 2;

/** How many animals can be drawn near at once in all, and the most joints one of them has. */
const ROWS = 96;
const JOINTS = 32;
/** Three dots for each joint: the rows of its matrix but the last. */
const ACROSS = JOINTS * 3;
const places = new Float32Array(ACROSS * ROWS * 4);
const picture = new THREE.DataTexture(places, ACROSS, ROWS, THREE.RGBAFormat, THREE.FloatType);
/** How many of its rows are given out. */
let given = 0;

/**
 * Eyes in the light of the headlamps: `lit` is whether it is dark enough for them to shine, which whoever draws them
 * sets (see savanna-night.js), and each of `herds` has where the eyes of its animals are, `at`, which way they look,
 * `facing`, three numbers an eye, and how many there are, `count`.
 */
export const SHINE = { lit: false, herds: [] };
/** Where the eyes are in each model whose eyes shine: how high, and how far along it (forward is less). */
const EYES = {
  zebra: [1.58, -1.075],
  wildebeest: [1.235, -0.915],
  giraffe: [4.49, -1.36],
  hippo: [1.2, -1.45],
  rhino: [0.83, -1.5],
  lion: [0.89, -0.95],
  lioness: [0.75, -0.86],
};

/** Called when the land is begun: all the rows are free again, as whoever had them was let go of. */
export function gatherBeasts() {
  given = 0;
  SHINE.herds.length = 0;
}

const BENDS = /* glsl */ `
  attribute float joint;
  attribute float row;
  uniform highp sampler2D beastJoints;
  mat4 beastJoint( int which ) {
    ivec2 at = ivec2( which * 3, int( row + 0.5 ) );
    vec4 a = texelFetch( beastJoints, at, 0 );
    vec4 b = texelFetch( beastJoints, at + ivec2( 1, 0 ), 0 );
    vec4 c = texelFetch( beastJoints, at + ivec2( 2, 0 ), 0 );
    return mat4( a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0 );
  }
  mat4 beastBend() {
    int which = int( joint + 0.0005 );
    float next = joint - float( which );
    mat4 bent = beastJoint( which );
    if ( next > 0.001 ) bent = bent * ( 1.0 - next ) + beastJoint( which + 1 ) * next;
    return bent;
  }
`;
const uniform = { value: picture };

/** `material` made to bend a skin at its joints. */
function bending(material) {
  material.onBeforeCompile = shader => {
    shader.uniforms.beastJoints = uniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${BENDS}`)
      .replace(
        '#include <beginnormal_vertex>',
        '#include <beginnormal_vertex>\nobjectNormal = mat3( beastBend() ) * objectNormal;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed = ( beastBend() * vec4( transformed, 1.0 ) ).xyz;',
      );
  };
  material.customProgramCacheKey = () => 'savanna-beasts';
  return material;
}
const skinMaterial = bending(new THREE.MeshLambertMaterial({ vertexColors: true, name: 'savanna beasts' }));
const skinDepth = bending(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
/** What the simple shapes far off are drawn with, and whatever of the savanna's stands still. */
export const hideMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, name: 'savanna hides' });

/**
 * How each kind walks: `swing`, how far a leg goes forward and back at a full walk, in radians; `lift`, how far it
 * bends in between; `down`, the share of a stride a foot is on the ground; `pace`, how fast a full walk is, in m/s;
 * `trots`, whether its legs go in pairs; `bob`, how far its head nods at each step; and `near`, how far off it is
 * still drawn as itself, in metres.
 */
const GAITS = {
  elephant: { swing: 0.4, lift: 0.55, down: 0.68, pace: 1.35, bob: 0.03, near: 120, stout: true },
  calf: { swing: 0.44, lift: 0.6, down: 0.64, pace: 1.2, bob: 0.05, near: 70, stout: true },
  giraffe: { swing: 0.34, lift: 0.7, down: 0.64, pace: 1.3, bob: 0.05, near: 110 },
  grazer: { swing: 0.38, lift: 0.85, down: 0.62, pace: 1.1, bob: 0.05, near: 60 },
  heavy: { swing: 0.36, lift: 0.6, down: 0.66, pace: 1, bob: 0.04, near: 80, stout: true },
  trotter: { swing: 0.6, lift: 1, down: 0.48, pace: 2.4, bob: 0.02, near: 45, trots: true },
  strider: { swing: 0.5, lift: 1.1, down: 0.6, pace: 1.3, bob: 0.06, near: 60 },
  wader: { swing: 0.42, lift: 1.2, down: 0.62, pace: 0.4, bob: 0.08, near: 42 },
  still: { swing: 0, lift: 0, down: 0.6, pace: 1, bob: 0, near: 60 },
};
/** When in a stride each foot comes down, for a walk, a trot and on two legs. */
const BEATS = {
  walk: { rl: 0, fl: 0.24, rr: 0.5, fr: 0.74 },
  trot: { fl: 0, rr: 0.02, fr: 0.5, rl: 0.52 },
  two: { l: 0, r: 0.5 },
};

const kits = new Map();

/** Where on its skin the eye of `name` is, on its right side, or null if its eyes don't shine. */
function eyesOf(name, position) {
  if (!EYES[name]) return null;
  const [y, z] = EYES[name];
  let [x, nearest] = [0, Infinity];
  for (let i = 0; i < position.count; i++) {
    const off = Math.hypot(position.getY(i) - y, position.getZ(i) - z) - Math.min(position.getX(i), 0.4) * 0.12;
    if (off < nearest) [x, nearest] = [position.getX(i), off];
  }
  return new THREE.Vector3(x + 0.015, y, z);
}

/**
 * What the colours of a far shape are multiplied by, red, green and blue, for it to look the colour its near one does as
 * a whole: a giraffe's pale lines are too thin to be in its far shape, and so are the gaps between a leopard's spots.
 */
const SEEN = {
  giraffe: [1.2, 1.47, 1.72],
  leopard: [1.46, 1.46, 1.45],
  wildebeest: [0.88, 0.87, 0.87],
  vulture: [0.8, 0.79, 0.79],
  crownedcrane: [0.89, 0.9, 0.91],
  ostrich: [0.96, 0.89, 0.85],
};
/** Has `far`, the simple shape of the model `name`, look from afar as the near one does. */
function matched(name, far) {
  far.userData = {};
  const by = SEEN[name];
  if (!by) return far;
  const { color } = far.attributes;
  const colors = Float32Array.from(
    { length: color.count * 3 },
    (_, i) => color.getComponent((i / 3) | 0, i % 3) * by[i % 3],
  );
  far.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return far;
}

/** What is kept of the model called `name` for as long as it is drawn, or null if it can't be had. */
function kitOf(name) {
  const kept = kits.get(name)?.deref();
  const made = model(name);
  if (kept && kept.model === made) return kept;
  if (!made) return null;
  const body = made.parts.find(node => node.joint) ?? made.parts[0];
  const near = body.geometry.clone();
  near.userData = {};
  near.setAttribute(
    'joint',
    new THREE.BufferAttribute(body.joint ?? new Float32Array(near.attributes.position.count), 1),
  );
  const far = made.far[0] ? matched(name, made.far[0].geometry.clone()) : null;
  /** Its joints, each parent before its children, and by which of them each of the skin's numbers goes. */
  const nodes = [...made.nodes.values()].filter(node => !node.isFar);
  const at = Object.fromEntries(nodes.map((node, i) => [node.name, i]));
  const legs = nodes
    .filter(({ name: id }) => id.startsWith('leg.'))
    .map(node => {
      const side = node.name.slice(4);
      return {
        side,
        leg: at[node.name],
        knee: at[`knee.${side}`],
        foot: at[`foot.${side}`] ?? -1,
        hind: side.startsWith('r') && side.length > 1,
      };
    });
  const kit = {
    model: made,
    near,
    far,
    at,
    legs,
    height: near.boundingBox.max.y,
    reach: legs.length ? nodes[legs[0].leg].modelPosition.y : 1,
    /** From its middle to its fore feet and its hind ones. */
    fore: Math.max(0.1, ...legs.filter(one => !one.hind).map(one => -nodes[one.leg].modelPosition.z)),
    back: Math.max(0.1, ...legs.map(one => nodes[one.leg].modelPosition.z)),
    joints: nodes.map(node => ({
      parent: node.parent ? at[node.parent.name] : -1,
      place: node.position.clone(),
      rest: node.modelPosition.clone(),
    })),
    eyes: eyesOf(name, near.attributes.position),
    order: (made.joints ?? ['body']).map(joint => at[joint]),
  };
  kits.set(name, new WeakRef(kit));
  return kit;
}

/**
 * The simple shape of `kit` with its head down at the grass, `neck` and `head` as far as those joints are bent for it:
 * so a herd that grazes does so from afar too. Made once for each kind.
 */
function lowered(kit, [neck, head]) {
  if (kit.low) return kit.low;
  const [n, h] = [kit.joints[kit.at.neck].rest, kit.joints[kit.at.head].rest];
  const low = kit.far.clone();
  const { position } = low.attributes;
  const [up, ahead] = [h.y - n.y, h.z - n.z];
  const about = (p, joint, angle) => {
    const [y, z] = [p.y - joint.y, p.z - joint.z];
    p.y = joint.y + y * Math.cos(angle) - z * Math.sin(angle);
    p.z = joint.z + y * Math.sin(angle) + z * Math.cos(angle);
  };
  for (let i = 0; i < position.count; i++) {
    spot.fromBufferAttribute(position, i);
    // How far it is from the root of the neck to the head.
    const t = ((spot.y - n.y) * up + (spot.z - n.z) * ahead) / (up * up + ahead * ahead);
    about(spot, h, head * smoothstep(t, 0.75, 1.05));
    about(spot, n, neck * smoothstep(t, -0.1, 0.3));
    position.setXYZ(i, spot.x, spot.y, spot.z);
  }
  low.computeVertexNormals();
  low.computeBoundingSphere();
  low.computeBoundingBox();
  kit.low = low;
  return low;
}

const root = new THREE.Matrix4();
const turn = new THREE.Quaternion();
const angles = new THREE.Euler(0, 0, 0, 'YXZ');
const size = new THREE.Vector3();
const spot = new THREE.Vector3();
const ahead = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);
const local = new THREE.Matrix4();
const worlds = Array.from({ length: JOINTS }, () => new THREE.Matrix4());
const WHITE = new THREE.Color(1, 1, 1);

/**
 * `count` animals of the model `name`, in `group`, that walk as `gait` says. No more than `most` of them are drawn
 * near at once, the nearest ones. Gives back `{ beasts, joint, update(dt, eye) }`: each of `beasts` has
 *   x, z, y (set, or null for the ground's own height), heading (as a car's), size, coat (a grey its colours are
 *   multiplied by), and `bend`, three angles for each joint: up and down, to the left, and leaning. `joint` is
 * where in it each one's are, by name. `hidden` leaves one out. With `low`, how far its neck and head are bent to graze,
 * one whose `grazes` is true is drawn so far off as well. `tint` is what all their colours are multiplied by: red, green and blue. Null if the model can't be had.
 */
export function createBeasts(
  group,
  name,
  count,
  { gait = 'grazer', most = count, near = null, seed = 1, shadows = true, low = null, tint = null, young = null } = {},
) {
  const kit = kitOf(name);
  if (!kit) return null;
  const walk = { ...GAITS[gait] };
  if (near) walk.near = near;
  const random = createRandom(seed);
  const first = given;
  given += most;
  if (given > ROWS) throw new Error(`No room for ${most} more of ${name}`);
  const bounds = new THREE.Sphere(new THREE.Vector3(), 1);
  const drawn = (shape, material, n) => {
    const mesh = new THREE.InstancedMesh(shape, material, n);
    mesh.setColorAt(0, WHITE);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = shadows;
    mesh.boundingSphere = bounds;
    mesh.count = 0;
    mesh.visible = false;
    mesh.name = name;
    group.add(mesh);
    return mesh;
  };
  // The skin is shared by all that are made of this model, and which rows of the picture are theirs is not.
  const skin = new THREE.BufferGeometry();
  for (const [id, attribute] of Object.entries(kit.near.attributes)) skin.setAttribute(id, attribute);
  // The young of some have no more than the beginnings of what the old ones carry.
  if (young) skin.setAttribute('position', (kit.young ??= young(kit.near)));
  skin.setIndex(kit.near.index);
  skin.boundingBox = kit.near.boundingBox;
  skin.boundingSphere = kit.near.boundingSphere;
  const close = drawn(skin, skinMaterial, most);
  close.customDepthMaterial = skinDepth;
  const rows = new THREE.InstancedBufferAttribute(
    Float32Array.from({ length: most }, (_, i) => first + i),
    1,
  );
  skin.setAttribute('row', rows);
  const away = kit.far ? drawn(kit.far, hideMaterial, count) : null;
  const down = away && low ? drawn(lowered(kit, low), hideMaterial, count) : null;
  /** Where it is all looked at from: the camera that last drew any of it, or the car until then. */
  const eye = { x: Infinity, z: Infinity, seen: 0 };
  const look = (_renderer, _scene, camera) => {
    eye.x = camera.matrixWorld.elements[12];
    eye.z = camera.matrixWorld.elements[14];
    eye.seen = 1;
  };
  close.onBeforeRender = look;
  if (away) away.onBeforeRender = look;
  if (down) down.onBeforeRender = look;

  const beasts = Array.from({ length: count }, () => ({
    x: 0,
    z: 0,
    y: null,
    heading: 0,
    size: 1,
    coat: 0.92 + random() * 0.14,
    hidden: false,
    grazes: false,
    bend: new Float32Array(kit.joints.length * 3),
    /** How far into its stride it is, how fast it goes, and what is worked out of them. */
    stride: random(),
    speed: 0,
    lastX: NaN,
    lastZ: NaN,
    near: false,
    distance: 0,
    /** How high it stands and how it is tipped, kept while it stands still, and whether that was worked out near by. */
    stood: NaN,
    pitch: 0,
    level: false,
    flick: random() * 20,
  }));
  /** Where the eyes of those that have the light on them are. */
  const eyes = { at: new Float32Array(count * 6), facing: new Float32Array(count * 6), count: 0 };
  if (kit.eyes) SHINE.herds.push(eyes);
  /** Has the eyes of `one` shine, which stands as `root` says, near by with its head as it holds it. */
  function shine(one) {
    const head = kit.at.head;
    for (const side of [-1, 1]) {
      spot.set(kit.eyes.x * side, kit.eyes.y, kit.eyes.z);
      ahead.set(0.5 * side, 0, -1).add(spot);
      for (const point of [spot, ahead]) {
        if (one.near && head !== undefined) point.sub(kit.joints[head].rest).applyMatrix4(worlds[head]);
        point.applyMatrix4(root);
      }
      const to = eyes.count++ * 3;
      spot.toArray(eyes.at, to);
      ahead.sub(spot).normalize().toArray(eyes.facing, to);
    }
  }
  const sorted = new Float32Array(count);
  const beats = kit.legs.length === 2 ? BEATS.two : walk.trots ? BEATS.trot : BEATS.walk;
  const steps = kit.legs.map(leg => beats[leg.side]);
  let time = random() * 100;

  /** The angles of its legs, `walking` from 0 to 1, into `bend`; gives how much lower its body is for them. */
  function step(one, walking) {
    const { bend, stride } = one;
    const swing = walk.swing * walking;
    let high = 0;
    for (let k = 0; k < kit.legs.length; k++) {
      const { leg, knee, foot, hind } = kit.legs[k];
      const at = (stride + 1 - steps[k]) % 1;
      let hip;
      let flex = 0;
      if (at < walk.down) {
        hip = swing * (1 - (2 * at) / walk.down);
        high = Math.max(high, Math.cos(hip));
      } else {
        const t = (at - walk.down) / (1 - walk.down);
        hip = -swing * Math.cos(t * Math.PI);
        flex = Math.sin(t * Math.PI) * walk.lift * walking;
      }
      // A fore leg folds back at the wrist, a hind one forward at the hock; a stout one folds back at the knee in both.
      const forward = hind && !walk.stout ? 1 : -1;
      bend[leg * 3] = hip - forward * flex * 0.42;
      bend[knee * 3] = forward * flex;
      if (foot >= 0) bend[foot * 3] = at < walk.down ? -hip : flex * 0.5;
    }
    return (1 - high) * kit.reach * (walking > 0.01 ? 1 : 0);
  }

  /** Where each of its joints is, into the row `slot` of the picture. */
  function bendInto(one, slot) {
    const { bend } = one;
    for (let i = 0; i < kit.joints.length; i++) {
      const { parent, place } = kit.joints[i];
      angles.set(bend[i * 3], bend[i * 3 + 1], bend[i * 3 + 2]);
      local.compose(place, turn.setFromEuler(angles), ONE);
      if (parent < 0) worlds[i].copy(local);
      else worlds[i].multiplyMatrices(worlds[parent], local);
    }
    let to = (first + slot) * ACROSS * 4;
    for (const i of kit.order) {
      const m = worlds[i].elements;
      const { x, y, z } = kit.joints[i].rest;
      for (let r = 0; r < 3; r++) {
        places[to++] = m[r];
        places[to++] = m[4 + r];
        places[to++] = m[8 + r];
        places[to++] = m[12 + r] - m[r] * x - m[4 + r] * y - m[8 + r] * z;
      }
    }
  }

  return {
    beasts,
    joint: kit.at,
    kit,
    meshes: [close, away, down].filter(Boolean),
    /** Works out all of them and draws them: `dt` since the last time, and the car, which stands in for the camera at first. */
    update(dt, player) {
      time += dt;
      if (!eye.seen) {
        eye.x = player?.x ?? Infinity;
        eye.z = player?.z ?? Infinity;
      }
      let [x0, x1, y0, y1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
      for (let i = 0; i < count; i++) {
        const one = beasts[i];
        one.distance = one.hidden ? Infinity : Math.hypot(one.x - eye.x, one.z - eye.z);
        sorted[i] = one.distance;
      }
      let limit = walk.near;
      if (most < count) {
        sorted.sort();
        limit = Math.min(limit, sorted[most]);
      }
      let [closer, further, lower] = [0, 0, 0];
      eyes.count = 0;
      for (let i = 0; i < count; i++) {
        const one = beasts[i];
        if (one.hidden) continue;
        // One at the edge doesn't go to and fro.
        one.near = !away || (closer < most && one.distance < limit * (one.near ? 1.04 : 0.97));
        // Its stride goes on by the ground it has covered.
        const covered = Number.isNaN(one.lastX) ? 0 : Math.hypot(one.x - one.lastX, one.z - one.lastZ);
        const moved = covered < 4 ? covered : 0;
        one.lastX = one.x;
        one.lastZ = one.z;
        if (dt > 0) one.speed = damp(one.speed, moved / dt, 6, dt);
        const walking = Math.min(1, Math.sqrt(one.speed / walk.pace));
        const length = (2 * kit.reach * one.size * Math.sin(Math.max(0.06, walk.swing * walking))) / walk.down;
        one.stride = (one.stride + moved / length) % 1;
        const [fx, fz] = [-Math.sin(one.heading), -Math.cos(one.heading)];
        let y = one.y;
        let pitch = 0;
        if (y === null) {
          if (covered > 1e-4 || one.near !== one.level || Number.isNaN(one.stood)) {
            one.level = one.near;
            if (one.near) {
              const fore = terrainHeight(one.x + fx * kit.fore * one.size, one.z + fz * kit.fore * one.size);
              const hind = terrainHeight(one.x - fx * kit.back * one.size, one.z - fz * kit.back * one.size);
              one.stood = lerp(fore, hind, kit.fore / (kit.fore + kit.back));
              one.pitch = clamp(Math.atan2(fore - hind, (kit.fore + kit.back) * one.size), -0.4, 0.4);
            } else one.stood = terrainHeight(one.x, one.z);
          }
          y = one.stood;
          pitch = one.near ? one.pitch : 0;
        }
        const roll = Math.sin(one.stride * TAU) * walk.bob * walking * 0.6;
        const sinks = one.near && kit.legs.length ? step(one, walking) : 0;
        spot.set(one.x, y - sinks * one.size, one.z);
        angles.set(pitch, one.heading, roll);
        root.compose(spot, turn.setFromEuler(angles), size.setScalar(one.size));
        const grazes = !one.near && down && one.grazes;
        const mesh = one.near ? close : grazes ? down : away;
        const slot = one.near ? closer++ : grazes ? lower++ : further++;
        root.toArray(mesh.instanceMatrix.array, slot * 16);
        const tints = mesh.instanceColor.array;
        for (let k = 0; k < 3; k++) tints[slot * 3 + k] = one.coat * (tint ? tint[k] : 1);
        if (one.near) {
          const { tail, 'tail.tip': tip } = kit.at;
          if (tail !== undefined && gait !== 'trotter') {
            // Its tail hangs, and flicks once in a while.
            const now = (time + one.flick) % 9;
            const flick = now < 2.4 ? Math.sin(now * 6.5) * Math.sin((now / 2.4) * Math.PI) : 0;
            one.bend[tail * 3 + 2] = flick * 0.42 + roll * 2;
            if (tip !== undefined) one.bend[tip * 3 + 2] = flick * 0.5;
          }
          bendInto(one, slot);
        }
        if (SHINE.lit && kit.eyes) shine(one);
        x0 = Math.min(x0, one.x);
        x1 = Math.max(x1, one.x);
        z0 = Math.min(z0, one.z);
        z1 = Math.max(z1, one.z);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y + kit.height * one.size);
      }
      if (x1 >= x0) {
        bounds.center.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
        bounds.radius = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + kit.height * 1.5;
      }
      close.count = closer;
      close.visible = closer > 0;
      if (closer) {
        close.instanceMatrix.needsUpdate = close.instanceColor.needsUpdate = true;
        picture.needsUpdate = true;
      }
      if (away) {
        away.count = further;
        away.visible = further > 0;
        if (further) away.instanceMatrix.needsUpdate = away.instanceColor.needsUpdate = true;
      }
      if (down) {
        down.count = lower;
        down.visible = lower > 0;
        if (lower) down.instanceMatrix.needsUpdate = down.instanceColor.needsUpdate = true;
      }
    },
  };
}

/** Turns a joint of `one` towards three angles, as quickly as `rate` says. */
export function ease(one, joint, x, y, z, rate, dt) {
  if (joint === undefined) return;
  const { bend } = one;
  const k = 1 - Math.exp(-rate * dt);
  bend[joint * 3] += (x - bend[joint * 3]) * k;
  bend[joint * 3 + 1] += (y - bend[joint * 3 + 1]) * k;
  bend[joint * 3 + 2] += (z - bend[joint * 3 + 2]) * k;
}

/** Where corner `i` of a skin made by createBeasts is as it is bent now, by row `k` of its own, into `into`: what the picture card works out. */
export function bentCorner({ attributes: { position, joint, row } }, i, into, k = 0) {
  const by = joint.getX(i) + 0.0005;
  const [first, between] = [Math.floor(by), by % 1 < 0.002 ? 0 : by % 1];
  const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
  into.set(0, 0, 0);
  for (const [which, share] of [
    [first, 1 - between],
    [first + 1, between],
  ]) {
    if (!share) continue;
    const at = (row.getX(k) * ACROSS + which * 3) * 4;
    const along = r => places[at + r] * x + places[at + r + 1] * y + places[at + r + 2] * z + places[at + r + 3];
    into.x += share * along(0);
    into.y += share * along(4);
    into.z += share * along(8);
  }
  return into;
}
