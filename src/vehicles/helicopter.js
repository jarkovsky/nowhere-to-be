// Rescue helicopters. Each waits on its pad until the horn sounds beside it, or its next
// flight is due, then starts up, lifts off, flies its round and lands again. The red and
// white one flies round the valley from the helipad on the flat-topped hill. Kryštof, the
// yellow air ambulance, is based at the airfield: it flies low along the outer road and under
// the rock arch, over the northern hills and in along the fjord, then home.
import * as THREE from 'three';
import { angleDelta, clamp, damp, smoothstep } from '../core/math.js';
import { HELIPAD, KRYSTOF } from '../world/layout.js';
import { terrainHeight, waterLevel } from '../world/terrain.js';
import { FAR_SHAPE, fileOf, glassMaterial, satinMaterial } from './modelled.js';

const SPIN_UP = 5;
const CLIMB = 7;
const DESCEND = 8;
const SPIN_DOWN = 6;
const CRUISE = 26;
const HOVER = 22; // how high above the pad the round starts and ends

/** The red and white one: round the valley, high above the hills. Heights are above sea level. */
export const VALLEY_RESCUE = {
  pad: HELIPAD,
  file: 'mountainheli',
  route: [
    [-232, -60, 78],
    [-120, -200, 92],
    [40, -232, 100],
    [168, -176, 110],
    [240, -30, 88],
    [200, 140, 80],
    [60, 222, 78],
    [-100, 205, 74],
    [-220, 118, 72],
  ],
};

/** Highest ground or water within `reach` metres of a point. */
function highestNear(x, z, reach) {
  let top = Math.max(terrainHeight(x, z), waterLevel(x, z));
  for (let k = 0; reach > 0 && k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    for (const r of [reach / 2, reach]) top = Math.max(top, terrainHeight(x + Math.cos(a) * r, z + Math.sin(a) * r));
  }
  return top;
}

/** Kryštof, after the air ambulance of that name: yellow, with blue trim and a shrouded tail rotor. */
export const AIR_AMBULANCE = {
  pad: KRYSTOF.pad,
  file: 'airambulance',
  route: KRYSTOF.route.map(({ x, z, above, reach = 0 }) => [x, z, highestNear(x, z, reach) + above]),
  every: KRYSTOF.every,
};

/** The glass of a cabin one can look into, with the seats behind it: the sky shows in it all the same. */
const CABIN_GLASS = Object.assign(glassMaterial.clone(), {
  transparent: true,
  opacity: 0.5,
  depthWrite: false,
  onBeforeCompile: glassMaterial.onBeforeCompile,
  // Which a clone leaves behind, and the shader does not compile without.
  defines: { ...glassMaterial.defines },
});

/**
 * The helicopter in the model called `name` (see models/README.md), standing on its skids, facing -Z, each part that turns in a group at its hinge:
 * `rotor` turns about Y and `tailRotor` about X. Far off each part is drawn as its own simple
 * shape, so that the blades are seen to turn from there as well.
 */
export function buildHelicopter(name) {
  const file = fileOf(name);
  const drawn = (name, material, castShadow = true) => {
    const mesh = new THREE.Mesh(file.node(name).geometry, material);
    Object.assign(mesh, { castShadow, receiveShadow: castShadow });
    return mesh;
  };
  const nearOrFar = (near, name) => {
    const far = drawn(name, satinMaterial);
    // Only one of the two is ever to be seen, from the start.
    far.visible = false;
    return new THREE.LOD().addLevel(near, 0).addLevel(far, FAR_SHAPE);
  };
  const whole = new THREE.Group();
  whole.add(drawn('trim', satinMaterial), drawn('glass', CABIN_GLASS, false));
  const root = new THREE.Group();
  root.add(nearOrFar(whole, 'far'));
  const turning = name => {
    const part = new THREE.Group();
    part.position.copy(file.node(name).modelPosition);
    part.add(nearOrFar(drawn(name, satinMaterial), `far.${name}`));
    root.add(part);
    return part;
  };
  return { root, rotor: turning('rotor'), tailRotor: turning('tailrotor') };
}

export function createHelicopter(scene, { pad: spot, file, route: points, every = null }) {
  const { root, rotor, tailRotor } = buildHelicopter(file);
  scene.add(root);
  const ground = terrainHeight(spot.x, spot.z) + 0.12;
  const pad = new THREE.Vector3(spot.x, ground, spot.z);
  const above = pad.clone().setY(ground + HOVER);
  const route = new THREE.CatmullRomCurve3(
    [above, ...points.map(([x, z, y]) => new THREE.Vector3(x, y, z)), above.clone()],
    false,
    'centripetal',
  );
  const routeLength = route.getLength();

  let phase = 'parked'; // 'parked' | 'starting' | 'climbing' | 'flying' | 'landing' | 'stopping'
  let timer = 0;
  let along = 0;
  let spin = 0; // rotor speed, 0 to 1
  let heading = spot.heading;
  let bank = 0;
  let pitch = 0;
  let nextFlight = every ?? Infinity;
  const point = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const colliders = [];

  function setParked() {
    root.position.copy(pad);
    root.rotation.set(0, spot.heading, 0, 'YXZ');
    heading = spot.heading;
  }
  setParked();

  return {
    /** Circles round the helicopter while it sits on the pad. */
    colliders,
    update(dt) {
      timer += dt;
      if (phase === 'parked' && (nextFlight -= dt) <= 0) [phase, timer] = ['starting', 0];
      if (phase === 'starting') {
        spin = clamp(timer / SPIN_UP, 0, 1);
        if (timer > SPIN_UP) [phase, timer] = ['climbing', 0];
      } else if (phase === 'climbing') {
        root.position.lerpVectors(pad, above, smoothstep(timer, 0, CLIMB));
        if (timer > CLIMB) [phase, timer, along] = ['flying', 0, 0];
      } else if (phase === 'flying') {
        along += CRUISE * dt;
        const u = Math.min(1, along / routeLength);
        route.getPointAt(u, point);
        route.getTangentAt(u, tangent);
        root.position.copy(point);
        // Turn to face the way it's going, leaning into the turns and dipping its nose.
        const target = Math.atan2(-tangent.x, -tangent.z);
        const turn = angleDelta(heading, target);
        heading += turn * Math.min(1, dt * 2.5);
        bank = damp(bank, clamp(turn * 2.2, -0.45, 0.45), 2, dt);
        pitch = damp(pitch, u < 0.97 ? -0.12 : 0, 1.5, dt);
        if (u >= 1) [phase, timer] = ['landing', 0];
      } else if (phase === 'landing') {
        root.position.lerpVectors(above, pad, smoothstep(timer, 0, DESCEND));
        heading += angleDelta(heading, spot.heading) * Math.min(1, dt * 1.5);
        bank = damp(bank, 0, 3, dt);
        pitch = damp(pitch, 0, 3, dt);
        if (timer > DESCEND) [phase, timer] = ['stopping', 0];
      } else if (phase === 'stopping') {
        spin = clamp(1 - timer / SPIN_DOWN, 0, 1);
        if (timer > SPIN_DOWN) {
          [phase, timer, spin] = ['parked', 0, 0];
          nextFlight = every ?? Infinity;
          setParked();
        }
      }
      if (phase !== 'parked') root.rotation.set(pitch, heading, bank, 'YXZ');
      rotor.rotation.y += spin * 30 * dt;
      tailRotor.rotation.x += spin * 45 * dt;

      colliders.length = 0;
      if (root.position.y < ground + 1) {
        const sin = Math.sin(heading);
        const cos = Math.cos(heading);
        // From its nose, over its skids, to the end of its tail.
        for (const [along, radius] of [
          [-2.4, 1],
          [0, 1.6],
          [3.4, 0.9],
          [6.2, 0.9],
        ]) {
          colliders.push({ x: root.position.x + sin * along, z: root.position.z + cos * along, radius });
        }
      }
    },
    /** A honk beside the pad sends it off on its round. */
    hearHorn(point) {
      if (phase !== 'parked' || Math.hypot(point.x - pad.x, point.z - pad.z) > 40) return false;
      [phase, timer] = ['starting', 0];
      return true;
    },
    /** How loud the rotor is from a point, 0 to 1, how fast the blades beat, and `at`, where it is. */
    rotorSound(point) {
      const distance = root.position.distanceTo(point);
      return { level: spin * Math.max(0, 1 - distance / 320), rate: 4 + spin * 14, at: root.position };
    },
    getState: () => ({ phase, x: root.position.x, y: root.position.y, z: root.position.z }),
  };
}
