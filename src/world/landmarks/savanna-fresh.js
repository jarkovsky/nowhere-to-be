// Where the grass burned and has come up green again: white egrets and a few storks step about on it after what the fire
// has left them. When somebody drives up the egrets rise without hurry, go round once, and come down further on.
import * as THREE from 'three';
import { createRandom, damp, lerp, smoothstep } from '../../core/math.js';
import { smoothColorMaterial } from '../build.js';
import { SAVANNA, SAVANNA_LIE } from '../savanna.js';
import { terrainHeight } from '../terrain.js';
import { Shape } from '../trees.js';
import { createFlock } from './savanna-birds.js';
import { addLimb } from './savanna-trees.js';
import { carFrom, walkTo } from './savanna-walk.js';

const paint = tone => {
  const { r, g, b } = new THREE.Color(tone);
  return [r, g, b];
};
const both = tone => [paint(tone), paint(tone)];

/** A standing bird, facing -z: its legs, its body, the bend of its neck and its bill, in the colours given. */
function standingBird({ tall, legs, body, wing, bill }) {
  const shape = new Shape();
  const at = spots => spots.map(([x, y, z, r]) => [x, y * tall, z * tall, r * tall]);
  for (const side of [-1, 1])
    addLimb(
      shape,
      at([
        [side * 0.05, 0.52, 0.02, 0.016],
        [side * 0.05, 0.27, 0.05, 0.013],
        [side * 0.05, 0.02, 0.01, 0.012],
        [side * 0.05, 0.005, -0.1, 0],
      ]),
      4,
      both(legs),
    );
  addLimb(
    shape,
    at([
      [0, 0.63, -0.2, 0.05],
      [0, 0.6, -0.1, 0.1],
      [0, 0.56, 0.05, 0.108],
      [0, 0.5, 0.2, 0.07],
      [0, 0.45, 0.36, 0],
    ]),
    8,
    [paint(body), paint(wing)],
    true,
  );
  addLimb(
    shape,
    at([
      [0, 0.6, -0.15, 0.055],
      [0, 0.72, -0.25, 0.036],
      [0, 0.83, -0.2, 0.027],
      [0, 0.93, -0.2, 0.028],
      [0, 0.98, -0.26, 0.036],
      [0, 0.97, -0.33, 0],
    ]),
    6,
    both(body),
  );
  addLimb(
    shape,
    at([
      [0, 0.975, -0.29, 0.02],
      [0, 0.955, -0.38, 0.013],
      [0, 0.93, -0.5, 0],
    ]),
    5,
    both(bill),
  );
  return shape.geometry();
}

const KINDS = [
  { count: 13, tall: 0.86, legs: '#3b372f', body: '#fbf9f2', wing: '#f1eee4', bill: '#e0a63a', flies: true },
  { count: 5, tall: 1.2, legs: '#c4513a', body: '#f6f3ea', wing: '#26221f', bill: '#c9482f', flies: false },
];

export function buildFresh(group) {
  const { burnt, burntOut } = SAVANNA_LIE;
  const random = createRandom(8901);
  const somewhere = (from = null, least = 0) => {
    for (let k = 0; k < 60; k++) {
      const [a, r] = [random() * Math.PI * 2, Math.sqrt(random()) * 30];
      const spot = { x: burnt.x + Math.cos(a) * r, z: burnt.z + Math.sin(a) * r * 0.8 };
      if (burntOut(spot.x, spot.z) > -3 || SAVANNA.wayAt(spot.x, spot.z, 5)) continue;
      if (!from || Math.hypot(spot.x - from.x, spot.z - from.z) > least) return spot;
    }
    return { x: burnt.x, z: burnt.z };
  };
  const place = new THREE.Object3D();
  place.rotation.order = 'YXZ';
  const flying = createFlock(group, KINDS[0].count, {
    size: 1.15,
    colors: ['#fbf9f2', '#f3efe4', '#fbf9f2'],
    long: 1.1,
    rate: 2.6,
    seed: 8903,
    around: { x: burnt.x, z: burnt.z, reach: 80 },
  });
  const flocks = KINDS.map(({ count, flies, ...look }) => {
    const mesh = new THREE.InstancedMesh(standingBird(look), smoothColorMaterial, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(burnt.x, terrainHeight(burnt.x, burnt.z), burnt.z), 60);
    mesh.castShadow = true;
    mesh.name = 'wading birds';
    group.add(mesh);
    const birds = Array.from({ length: count }, (_, i) => ({
      ...somewhere(),
      heading: random() * 6.3,
      going: 0,
      goal: null,
      clock: random() * 8,
      dips: 0,
      air: -1,
      from: { x: 0, z: 0 },
      to: { x: 0, z: 0 },
      delay: random() * 1.6,
      wing: flies ? flying.birds[i] : null,
    }));
    return { mesh, birds };
  });

  /** One that is in the air: up, once round, and down where it is going. */
  function fly(bird, dt) {
    bird.air += dt / 7;
    const { wing, from, to } = bird;
    const t = bird.air;
    if (t >= 1) {
      Object.assign(bird, { x: to.x, z: to.z, air: -1 });
      wing.hidden = true;
      return;
    }
    if (t < 0) return;
    const k = smoothstep(t, 0, 1);
    const out = Math.sin(t * Math.PI);
    const x = lerp(from.x, to.x, k) + Math.sin(t * Math.PI * 2 + bird.delay) * 11 * out;
    const z = lerp(from.z, to.z, k) - out * 12;
    if (Math.hypot(x - wing.x, z - wing.z) > 0.001) wing.heading = Math.atan2(-(x - wing.x), -(z - wing.z));
    Object.assign(wing, { x, z, y: terrainHeight(x, z) + 0.5 + out * 7, hidden: false, flaps: t > 0.75 ? 0.6 : 1 });
    [bird.x, bird.z, bird.heading] = [x, z, wing.heading];
  }

  for (const wing of flying.birds) wing.hidden = true;
  return {
    flocks,
    update(dt, night, player) {
      for (const { mesh, birds } of flocks) {
        let n = 0;
        for (const bird of birds) {
          if (bird.air > -1) {
            fly(bird, dt);
            if (bird.air >= 0) continue;
          }
          const off = carFrom(player, bird.x, bird.z);
          if (bird.wing && off < 13 && night < 0.6 && bird.air === -1) {
            // One after another, each when it has thought about it.
            bird.air = -0.05 - bird.delay / 7;
            Object.assign(bird.from, { x: bird.x, z: bird.z });
            Object.assign(bird.to, somewhere(player, 26));
            Object.assign(bird.wing, { x: bird.x, z: bird.z });
          }
          bird.clock -= dt;
          if (bird.clock < 0) {
            bird.clock = 2 + random() * 6;
            bird.goal = random() < 0.6 ? { x: bird.x + (random() - 0.5) * 6, z: bird.z + (random() - 0.5) * 6 } : null;
            if (bird.goal && burntOut(bird.goal.x, bird.goal.z) > 0) bird.goal = null;
          }
          if (!bird.wing && off < 7 && player)
            bird.goal = { x: bird.x + ((bird.x - player.x) / off) * 4, z: bird.z + ((bird.z - player.z) / off) * 4 };
          if (bird.goal && walkTo(bird, bird.goal.x, bird.goal.z, 0.55, dt, { rate: 2, close: 0.3 }) < 0.4)
            bird.goal = null;
          // It leans down for a moment now and then.
          const dips = !bird.goal && bird.clock % 3.1 < 0.8 ? 1 : 0;
          bird.dips = damp(bird.dips, dips, 6, dt);
          place.position.set(bird.x, terrainHeight(bird.x, bird.z), bird.z);
          place.rotation.set(-bird.dips * 0.62, bird.heading, 0);
          place.updateMatrix();
          place.matrix.toArray(mesh.instanceMatrix.array, n++ * 16);
        }
        mesh.count = n;
        mesh.visible = n > 0;
        mesh.instanceMatrix.needsUpdate = true;
      }
      flying.update(dt);
    },
  };
}
