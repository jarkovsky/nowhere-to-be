// Birds and seals made of a few stiff pieces that turn on joints: what animals.js has no legs to walk with, or
// what flies. Each piece of a kind is one instanced mesh, so a colony of terns costs no more calls than one tern.
import * as THREE from 'three';
import { angleDelta, clamp, smoothstep } from '../../core/math.js';
import { PartsBuilder } from '../build.js';
import { critterMaterial } from '../critterparts.js';
import { model } from '../models.js';
import { terrainHeight } from '../terrain.js';

/** The key of the piece that is the whole animal as it is drawn far away. */
const PLAIN = 'far';
const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0);
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const turn = new THREE.Matrix4();
const root = new THREE.Matrix4();
const joint = new THREE.Matrix4();
const outer = new THREE.Matrix4();
const place = new THREE.Vector3();
const size = new THREE.Vector3();
const quaternion = new THREE.Quaternion();
const euler = new THREE.Euler(0, 0, 0, 'YXZ');

/** Where the front of a model in a file looks once it is turned by this: the way (dx, dz). */
export const yawTo = (dx, dz) => Math.atan2(-dx, -dz);

/**
 * `count` of the model `name` in `group`, cut into `pieces`: { key: { nodes, on } }, `nodes` being those of the model that move as one
 * and `on` the node whose joint they turn about, if any. With `simple`, they can be drawn as the model's far shape instead (see
 * `plain`). Null if there is no such model.
 */
export function createPuppets(group, name, count, pieces, { shadows = false, reach = 40, simple = false } = {}) {
  const from = model(name);
  if (!from) return null;
  const sphere = new THREE.Sphere(new THREE.Vector3(), reach);
  const made = {};
  const draw = (key, nodes, on) => {
    const parts = new PartsBuilder();
    for (const part of nodes) parts.add(part.geometry, null, part.modelMatrix);
    const pivot = on ? from.node(on).modelPosition.clone() : new THREE.Vector3();
    const geometry = parts.geometry().translate(-pivot.x, -pivot.y, -pivot.z);
    const mesh = new THREE.InstancedMesh(geometry, critterMaterial(geometry), count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.boundingSphere = sphere;
    mesh.castShadow = shadows;
    for (let i = 0; i < count; i++) mesh.setMatrixAt(i, NOWHERE);
    group.add(mesh);
    made[key] = { mesh, pivot };
  };
  for (const [key, { nodes, on }] of Object.entries(pieces))
    draw(
      key,
      from.parts.filter(part => nodes.includes(part.name)),
      on,
    );
  if (simple) draw(PLAIN, from.far);
  return {
    sphere,
    /** Says where the next pieces go: the middle of the animal, the way it looks, and how it is tipped. */
    stand(x, y, z, yaw, scale = 1, pitch = 0, roll = 0) {
      quaternion.setFromEuler(euler.set(pitch, yaw, roll));
      root.compose(place.set(x, y, z), quaternion, size.setScalar(scale));
    },
    /** Puts a piece of number `i` in its place, turned about its joint by `angle` round `axis` and by `more` round the upright. */
    set(key, i, angle = 0, axis = X, more = 0) {
      const { mesh, pivot } = made[key];
      joint.copy(root).multiply(turn.makeTranslation(pivot.x, pivot.y, pivot.z));
      if (more) joint.multiply(turn.makeRotationAxis(Y, more));
      if (angle) joint.multiply(turn.makeRotationAxis(axis, angle));
      mesh.setMatrixAt(i, joint);
    },
    /** The same for a wing: `up` is how far it is lifted, and `bent` how much further its outer half is. */
    wing(side, i, up, bent) {
      const inner = made[`wing.${side}`];
      const hand = made[`hand.${side}`];
      const way = side === 'r' ? 1 : -1;
      joint
        .copy(root)
        .multiply(turn.makeTranslation(inner.pivot.x, inner.pivot.y, inner.pivot.z))
        .multiply(turn.makeRotationAxis(Z, up * way));
      inner.mesh.setMatrixAt(i, joint);
      outer
        .copy(joint)
        .multiply(
          turn.makeTranslation(
            hand.pivot.x - inner.pivot.x,
            hand.pivot.y - inner.pivot.y,
            hand.pivot.z - inner.pivot.z,
          ),
        )
        .multiply(turn.makeRotationAxis(Z, bent * way));
      hand.mesh.setMatrixAt(i, outer);
    },
    hide(key, i) {
      made[key].mesh.setMatrixAt(i, NOWHERE);
    },
    /** Draws all of number `i` as the simple far shape, or, if not `on`, none of it: its pieces are put one by one again. */
    plain(i, on) {
      if (on) for (const key in made) this.hide(key, i);
      if (on) this.set(PLAIN, i);
      else this.hide(PLAIN, i);
    },
    done() {
      for (const key in made) made[key].mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

const FLYER = {
  perched: { nodes: ['body', 'fold', 'leg.l', 'leg.r', 'tail'] },
  aloft: { nodes: ['body', 'tail'] },
  head: { nodes: ['head'], on: 'head' },
  'wing.l': { nodes: ['wing.l'], on: 'wing.l' },
  'wing.r': { nodes: ['wing.r'], on: 'wing.r' },
  'hand.l': { nodes: ['hand.l'], on: 'hand.l' },
  'hand.r': { nodes: ['hand.r'], on: 'hand.r' },
};

/** `count` birds that perch and fly (raven, tern, snowyowl), `scale` times the size of their model. */
export function createFlyers(group, name, count, { scale, reach, shadows = true }) {
  const puppets = createPuppets(group, name, count, FLYER, { reach, shadows });
  if (!puppets) return null;
  const birds = Array.from({ length: count }, () => ({
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    beat: 0,
    look: 0,
    from: new THREE.Vector3(),
    to: new THREE.Vector3(),
    way: 1,
    long: 1,
    gone: 1,
    pace: 9,
    arc: 2,
  }));
  return {
    birds,
    sphere: puppets.sphere,
    done: puppets.done,
    /** Draws number `i` where it sits, with its head turned by `look` and lowered by `nod`. */
    sit(i, look = 0, nod = 0) {
      const { x, y, z, yaw } = birds[i];
      puppets.stand(x, y, z, yaw, scale);
      puppets.set('perched', i);
      puppets.set('head', i, -nod, X, look);
      for (const key of ['aloft', 'wing.l', 'wing.r', 'hand.l', 'hand.r']) puppets.hide(key, i);
    },
    /** Draws it on the wing: `up` is how high its wings are at the middle of the beat, `wide` how far they go, and `pitch` and `roll` how it lies. */
    fly(i, { up = 0.1, wide = 0.5, pitch = 0, roll = 0 } = STEADY) {
      const { x, y, z, yaw, beat } = birds[i];
      puppets.stand(x, y - Math.sin(beat) * wide * 0.07 * scale, z, yaw, scale, pitch, roll);
      puppets.set('aloft', i);
      puppets.set('head', i, -pitch * 0.6);
      puppets.hide('perched', i);
      const lift = up + Math.sin(beat) * wide;
      // The outer half follows the inner a little later, and folds on the way up.
      const hand = Math.sin(beat - 1.1) * wide * 0.7 - 0.12;
      puppets.wing('l', i, lift, hand);
      puppets.wing('r', i, lift, hand);
    },
    /** Sends it off to `x, y, z` in an arc. */
    send(i, x, y, z, pace = 9, arc = 2) {
      const bird = birds[i];
      bird.from.set(bird.x, bird.y, bird.z);
      bird.to.set(x, y, z);
      bird.long = Math.max(1, bird.from.distanceTo(bird.to));
      Object.assign(bird, { gone: 0, pace, arc });
    },
    /** Moves it on along that arc and draws it. True once it is there. */
    travel(i, dt, beats = 13) {
      const bird = birds[i];
      if (bird.gone >= 1) return true;
      const { from, to, long, pace } = bird;
      // It leaves slowly, and slows again before it lands.
      const quick = 0.45 + 0.55 * smoothstep(bird.gone * long, 0, 6) * smoothstep((1 - bird.gone) * long, -1, 7);
      bird.gone = Math.min(1, bird.gone + (dt * pace * quick) / long);
      const t = bird.gone;
      const [px, py, pz] = [bird.x, bird.y, bird.z];
      bird.x = from.x + (to.x - from.x) * t;
      bird.z = from.z + (to.z - from.z) * t;
      bird.y = from.y + (to.y - from.y) * smoothstep(t, 0, 1) + bird.arc * 4 * t * (1 - t);
      // And over whatever rise lies in between.
      bird.y = Math.max(bird.y, terrainHeight(bird.x, bird.z) + 2.2 * Math.min(1, 9 * t * (1 - t)));
      const [dx, dz] = [bird.x - px, bird.z - pz];
      if (Math.hypot(dx, dz) > 1e-4) {
        const off = angleDelta(bird.yaw, yawTo(dx, dz));
        bird.yaw += off * Math.min(1, dt * 6);
        bird.lean = clamp(off, -0.7, 0.7);
      }
      bird.beat += dt * beats;
      STEADY.pitch = clamp(Math.atan2(bird.y - py, Math.hypot(dx, dz) + 1e-4) * 0.6, -0.5, 0.5);
      STEADY.roll = bird.lean ?? 0;
      // Now and then it holds its wings still for a moment.
      STEADY.wide = 0.55 * (0.25 + 0.75 * smoothstep(Math.sin(bird.beat * 0.09), -0.5, -0.1)) + 0.12 * (1 - quick);
      this.fly(i, STEADY);
      return bird.gone >= 1;
    },
  };
}
const STEADY = { up: 0.12, wide: 0.5, pitch: 0, roll: 0 };
