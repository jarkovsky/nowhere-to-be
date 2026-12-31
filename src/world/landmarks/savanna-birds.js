// Small birds on the wing, all of a flock in two draws: their bodies, and their wings, that beat.
import * as THREE from 'three';
import { createRandom } from '../../core/math.js';
import { flatMaterial } from '../build.js';
import { terrainHeight } from '../terrain.js';

const material = flatMaterial('#ffffff', { vertexColors: true, side: THREE.DoubleSide });

/** A shape of flat triangles, each [a, b, c, colour]. */
function plates(triangles) {
  const geometry = new THREE.BufferGeometry();
  const tones = triangles.map(([, , , tone]) => new THREE.Color(tone));
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      triangles.flatMap(([a, b, c]) => [...a, ...b, ...c]),
      3,
    ),
  );
  geometry.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(
      tones.flatMap(({ r, g, b }) => [r, g, b, r, g, b, r, g, b]),
      3,
    ),
  );
  geometry.computeVertexNormals();
  return geometry;
}

const shapes = new Map();
/** A bird a metre across its wings and facing -z: its body in `colors[0]`, its head and wingtips in `colors[1]`, its wings in `colors[2]`. */
function birdShapes(colors, long) {
  const key = `${colors}|${long}`;
  if (shapes.has(key)) return shapes.get(key);
  const [body, dark, wing] = colors;
  const [beak, head, tail] = [
    [0, 0.02, -0.36 * long],
    [0, 0.06, -0.24 * long],
    [0, 0.02, 0.36],
  ];
  const ring = [
    [-0.075, 0, -0.04],
    [0, 0.085, -0.04],
    [0.075, 0, -0.04],
    [0, -0.075, -0.04],
  ];
  const triangles = ring.flatMap((p, i) => {
    const q = ring[(i + 1) % 4];
    return [
      [head, q, p, body],
      [p, q, tail, body],
    ];
  });
  triangles.push(
    [beak, [-0.03, 0.05, -0.22 * long], [0.03, 0.05, -0.22 * long], dark],
    [[0, 0.02, 0.26], [-0.09, 0.02, 0.46], [0.09, 0.02, 0.46], dark],
  );
  // The right wing, from the shoulder; the left is the same turned over.
  const wings = [
    [[0, 0, -0.12], [0, 0, 0.12], [0.26, 0, 0.1], wing],
    [[0, 0, -0.12], [0.26, 0, 0.1], [0.26, 0, -0.12], wing],
    [[0.26, 0, -0.12], [0.26, 0, 0.1], [0.5, 0, 0.07], dark],
  ];
  const made = { body: plates(triangles), wing: plates(wings) };
  shapes.set(key, made);
  return made;
}

/**
 * `count` birds in `group`, `size` metres across the wings, that stay within `around.reach` metres of (x, z). Each of
 * `birds` is `{ x, y, z, heading, pitch, bank, flaps, hidden }`: `flaps` from 0, gliding, to 1; `folded` has its wings
 * lie along its back. `rate` is how many times a second they beat.
 */
export function createFlock(group, count, { size = 1, colors, long = 1, rate = 5, seed = 1, around }) {
  const { body, wing } = birdShapes(colors, long);
  const random = createRandom(seed);
  const [bodies, wings] = [
    [body, count],
    [wing, count * 2],
  ].map(([shape, n]) => {
    const mesh = new THREE.InstancedMesh(shape, material, n);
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
    meshes: [bodies, wings],
    update(dt) {
      let n = 0;
      for (const bird of birds) {
        if (bird.hidden) continue;
        bird.beat += dt * rate * 6.3 * (0.25 + 0.75 * bird.flaps);
        angles.set(bird.pitch, bird.heading, bird.bank);
        place.compose(at.set(bird.x, bird.y, bird.z), turn.setFromEuler(angles), scale.setScalar(bird.size));
        place.toArray(bodies.instanceMatrix.array, n * 16);
        const up = bird.folded ? -0.5 : 0.12 + Math.sin(bird.beat) * 0.75 * bird.flaps;
        for (const side of [0, 1]) {
          // The left one is the right one gone half round about the bird's own length.
          angles.set(0, bird.folded ? (side ? 1.35 : -1.35) : 0, side ? Math.PI - up : up);
          own.makeRotationFromEuler(angles).setPosition(side ? -0.05 : 0.05, 0.03, 0);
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
