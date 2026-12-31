// Where the grass burned and has come up green again: white egrets and a few storks step about on it after what the fire
// has left them. When somebody drives up the egrets rise without hurry, go round once, and come down further on.
import * as THREE from 'three';
import { createRandom, damp, lerp, smoothstep } from '../../core/math.js';
import { PartsBuilder, smoothColorMaterial } from '../build.js';
import { model } from '../models.js';
import { SAVANNA, SAVANNA_LIE } from '../savanna.js';
import { terrainHeight } from '../terrain.js';
import { createFlock } from './savanna-birds.js';
import { carFrom, walkTo } from './savanna-walk.js';

const KINDS = [
  { kind: 'cattleegret', count: 13, flies: true },
  { kind: 'whitestork', count: 5, flies: false },
];
/** Further from the car than this, in metres, they are drawn as simply as they can be. */
const NEAR = 70;

export function* buildFresh(group) {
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
    kind: 'flyingegret',
    size: 1.15,
    rate: 2.6,
    seed: 8903,
    around: { x: burnt.x, z: burnt.z, reach: 80 },
  });
  const flocks = [];
  for (const { kind, count, flies } of KINDS) {
    yield 'birds';
    const found = model(kind);
    if (!found) continue;
    // From near by and from afar, one or the other of them drawn, and both where the birds are.
    const [mesh, far] = [found.node('body'), found.far[0]].map(({ geometry }) => {
      const drawn = new THREE.InstancedMesh(
        new PartsBuilder().add(geometry, null).geometry(),
        smoothColorMaterial,
        count,
      );
      drawn.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      drawn.boundingSphere = new THREE.Sphere(new THREE.Vector3(burnt.x, terrainHeight(burnt.x, burnt.z), burnt.z), 60);
      drawn.castShadow = true;
      drawn.name = 'wading birds';
      group.add(drawn);
      return drawn;
    });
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
    flocks.push({ mesh, far, birds });
  }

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
      const near = carFrom(player, burnt.x, burnt.z) < NEAR;
      for (const { mesh, far, birds } of flocks) {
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
        const [shown, other] = near ? [mesh, far] : [far, mesh];
        if (shown === far) far.instanceMatrix.array.set(mesh.instanceMatrix.array);
        mesh.count = far.count = n;
        shown.visible = n > 0;
        other.visible = false;
        shown.instanceMatrix.needsUpdate = true;
      }
      flying.update(dt);
    },
  };
}
