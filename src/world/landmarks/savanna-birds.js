// Small birds on the wing, all of a flock in two draws: their bodies, and their wings, that beat.
import * as THREE from 'three';
import { createRandom } from '../../core/math.js';
import { PartsBuilder, smoothColorMaterial } from '../build.js';
import { model } from '../models.js';
import { terrainHeight } from '../terrain.js';

/** The shapes of a bird on the wing (see models/kit/bush/flight.py), a metre across: its body, and its right wing from the shoulder. */
function birdShapes(kind) {
  const found = model(kind);
  return found && ['body', 'wing.r'].map(name => new PartsBuilder().add(found.node(name).geometry, null).geometry());
}

/**
 * How the right wing and the left lie on a bird that sits: closed along its back, the front edge outward and leaning down its
 * flank. A closed wing is shorter than one spread.
 */
const FOLDED = [1, -1].map(side => {
  const turn = ([x, y, z]) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z));
  return new THREE.Matrix4()
    .makeTranslation(side * 0.035, 0.05, -0.05)
    .multiply(turn([0, 0, side * -0.75]))
    .multiply(turn([-0.03, side * -1.46, 0]))
    .multiply(turn([0, 0, side > 0 ? 0 : Math.PI]))
    .scale(new THREE.Vector3(0.76, 1, 0.6));
});

/**
 * `count` birds in `group`, of the model `kind`, `size` metres across the wings, that stay within `around.reach` metres of (x, z). Each of
 * `birds` is `{ x, y, z, heading, pitch, bank, flaps, hidden }`: `flaps` from 0, gliding, to 1; `folded` has its wings
 * lie along its back. `rate` is how many times a second they beat.
 */
export function createFlock(group, count, { kind, size = 1, rate = 5, seed = 1, around }) {
  const random = createRandom(seed);
  const [bodies, wings] = (birdShapes(kind) ?? []).map((shape, i) => {
    const mesh = new THREE.InstancedMesh(shape, smoothColorMaterial, count * (i + 1));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.boundingSphere = new THREE.Sphere(
      new THREE.Vector3(around.x, around.y ?? terrainHeight(around.x, around.z) + 4, around.z),
      around.reach,
    );
    mesh.count = 0;
    mesh.name = 'birds';
    group.add(mesh);
    return mesh;
  });
  const birds = Array.from({ length: count }, () => ({
    x: around.x,
    y: 0,
    z: around.z,
    heading: 0,
    pitch: 0,
    bank: 0,
    flaps: 1,
    folded: false,
    hidden: false,
    beat: random() * 6.3,
    size: size * (0.9 + random() * 0.2),
  }));
  const [place, own, turned] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
  const angles = new THREE.Euler(0, 0, 0, 'YXZ');
  const [turn, at, scale] = [new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];
  return {
    birds,
    update(dt) {
      if (!bodies) return;
      let n = 0;
      for (const bird of birds) {
        if (bird.hidden) continue;
        bird.beat += dt * rate * 6.3 * (0.25 + 0.75 * bird.flaps);
        angles.set(bird.pitch, bird.heading, bird.bank);
        place.compose(at.set(bird.x, bird.y, bird.z), turn.setFromEuler(angles), scale.setScalar(bird.size));
        place.toArray(bodies.instanceMatrix.array, n * 16);
        const up = 0.12 + Math.sin(bird.beat) * 0.75 * bird.flaps;
        for (const side of [0, 1]) {
          // The left one is the right one gone half round about the bird's own length.
          angles.set(0, 0, side ? Math.PI - up : up);
          own.makeRotationFromEuler(angles).setPosition(side ? -0.05 : 0.05, 0.03, 0);
          if (bird.folded) own.copy(FOLDED[side]);
          turned.multiplyMatrices(place, own).toArray(wings.instanceMatrix.array, (n * 2 + side) * 16);
        }
        n++;
      }
      bodies.count = n;
      wings.count = n * 2;
      bodies.visible = wings.visible = n > 0;
      if (n) bodies.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true;
    },
  };
}
