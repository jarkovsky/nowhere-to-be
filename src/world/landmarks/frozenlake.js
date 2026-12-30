// On the cirque's frozen lake (ICE_HUT and SKATING in alpine.js): a little wooden hut for fishing
// through the ice, with its hole, a stool and a rod beside it and a wisp from its stovepipe, the
// loops a skater has left, and the cracks a car's wheels make as it drives over: pale lines that
// spread a little round where the wheels went and slowly fade. The ice never breaks, and makes no
// sound. And above the lake's north shore, the ledge of rock on the wall the chamois stand on.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { createRandom, smoothstep } from '../../core/math.js';
import { MOUNTAINS } from '../layout.js';
import { PartsBuilder, bevelledBox } from '../build.js';
import { createSmokes } from './footkit.js';
import { ICE_HUT, SKATING, chamoisLedge, frameOf } from '../alpine.js';

const SNOW = '#eef4fb';
const PLANK = '#8a5a3a';
const PLANK_DARK = '#6e4630';
const ROCK = '#7f7b75';

const soft = (parts, width, height, depth, color, transform, cut = 0.12) =>
  parts.add(bevelledBox(width, height, depth, Math.min(cut, Math.min(width, height, depth) / 3)), color, transform);

/** How many cracks can be on the ice at once, how long one takes to spread and to fade. */
const CRACKS = 32;
const SPREAD = 1.4;
const FADE = 26;

/** The fishing hut, its hole and what is by it, on runners on the ground under the ice. */
function fishingHut(parts) {
  const { rotation, halfX, halfZ, hole, stool, at } = ICE_HUT;
  const base = MOUNTAINS.lake.level;
  const ice = base + 0.05;
  const put = (lx, ly, lz, extra = {}) => ({ ...at(lx, lz), y: base + ly, ry: rotation, ...extra });
  const [w, d] = [halfX * 2 - 0.2, halfZ * 2 - 0.2];
  // On runners, so it can be dragged off the ice in the spring.
  for (const side of [-1, 1]) parts.box(0.12, 0.16, d + 0.3, PLANK_DARK, put(side * (w / 2 - 0.15), 0.08, 0));
  parts.box(w, 2.0, d, PLANK, put(0, 1.16, 0));
  for (let k = 0; k < 6; k++)
    parts.box(0.05, 2.0, d + 0.02, PLANK_DARK, put(-w / 2 + 0.2 + k * ((w - 0.4) / 5), 1.16, 0));
  // A roof sloping to the back, under its snow.
  parts.box(w + 0.4, 0.1, d + 0.5, PLANK_DARK, put(0, 2.26, 0, { rx: 0.18 }));
  soft(parts, w + 0.3, 0.22, d + 0.4, SNOW, put(0, 2.42, -0.02, { rx: 0.18 }), 0.1);
  // The door, ajar, and a small window.
  parts.box(0.7, 1.6, 0.06, '#5a3a26', put(0.3, 1.0, d / 2 + 0.2, { ry: rotation + 0.6 }));
  parts.box(0.5, 0.4, 0.04, '#46595d', put(-w / 2 - 0.02, 1.44, 0.2, { ry: rotation - Math.PI / 2 }));
  // The stovepipe.
  parts.add(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 8), '#3a3a3c', put(-0.4, 2.74, -0.3));
  // The hole in the ice, dark water just under a ring of slush, the stool, the rod and the bucket.
  parts.add(new THREE.CylinderGeometry(0.42, 0.42, 0.07, 12), '#1f3446', { x: hole.x, y: base + 0.025, z: hole.z });
  parts.add(new THREE.TorusGeometry(0.46, 0.06, 4, 12), '#e9f1f8', {
    x: hole.x,
    y: ice + 0.01,
    z: hole.z,
    rx: Math.PI / 2,
  });
  parts.box(0.36, 0.06, 0.36, PLANK, { ...stool, y: base + 0.5, ry: rotation });
  for (const [ox, oz] of [
    [-0.12, -0.12],
    [0.12, -0.12],
    [0, 0.13],
  ])
    parts.box(0.05, 0.48, 0.05, PLANK_DARK, { x: stool.x + ox, y: base + 0.24, z: stool.z + oz });
  const rest = at(-0.45 + 0.75, 2.35 - 0.35);
  parts.beam({ ...rest, y: base }, { x: hole.x + 0.1, y: ice + 0.7, z: hole.z + 0.1 }, 0.03, '#c9a23a');
  parts.box(0.3, 0.36, 0.3, '#3a6a8a', { ...at(-1.0, 1.75), y: base + 0.18 });
  return { pipe: put(-0.4, 3.34, -0.3) };
}

/** The loops a skater left: pale lines on the ice, round and round and across. */
function skateMarks(parts) {
  // Down into the ground under the ice, and just showing above it.
  const y = MOUNTAINS.lake.level + 0.03;
  for (const { x, z, rx, rz, turn } of SKATING) {
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    const steps = 40;
    let last = null;
    for (let k = 0; k <= steps * 1.6; k++) {
      // Round more than once, each time a little wider: a figure that never quite closes.
      const a = (k / steps) * Math.PI * 2;
      const grow = 1 + k / (steps * 6);
      const [lx, lz] = [Math.cos(a) * rx * grow, Math.sin(a) * rz * grow];
      const p = { x: x + lx * cos + lz * sin, y, z: z - lx * sin + lz * cos };
      if (last) {
        // Each piece a little longer than the step, so the line runs on unbroken round the bends.
        const [dx, dz] = [p.x - last.x, p.z - last.z];
        const k = 0.03 / Math.hypot(dx, dz);
        parts.beam(
          { x: last.x - dx * k, y, z: last.z - dz * k },
          { x: p.x + dx * k, y, z: p.z + dz * k },
          0.07,
          '#f2f7fb',
          0.07,
        );
      }
      last = p;
    }
  }
}

/**
 * The ledge on the cirque's north wall the chamois stand on: blocks of rock standing out of the
 * slope, their level tops at the ledge, their fronts dropping into the slope below, with snow lying
 * along the back against the wall. Gives back the solid box it takes up, which no car comes near.
 */
function ledgeRock(parts) {
  const ledge = chamoisLedge();
  const frame = frameOf(ledge.x, ledge.z, Math.atan2(ledge.out.x, ledge.out.z));
  const SHAPES = [
    // Along the wall, out from it, how much taller, the turn, and the colour.
    [-3.4, 0.15, 0.4, -0.14, '#8a8680'],
    [-1.15, 0.45, 0, 0.08, ROCK],
    [1.1, 0.2, 0.3, -0.05, '#8a8680'],
    [3.35, 0.35, 0.1, 0.12, ROCK],
  ];
  for (const [t, out, taller, turn, color] of SHAPES) {
    const height = 3.8 + taller;
    soft(
      parts,
      2.4,
      height,
      1.9 + out,
      color,
      {
        ...frame.at(t, 0.2 + out / 2),
        y: ledge.y - height / 2,
        ry: frame.rotation + turn,
      },
      0.14,
    );
    // Snow along the back against the wall, banked up it.
    soft(
      parts,
      1.9,
      0.35,
      0.7,
      SNOW,
      { ...frame.at(t, -0.4), y: ledge.y + 0.12, ry: frame.rotation + turn, rx: -0.35 },
      0.1,
    );
  }
  return { ...frame.at(0, 0.4), halfX: ledge.length / 2 + 2.2, halfZ: 1.4, rotation: frame.rotation, radius: 0 };
}

/** One crack: lines out from where the wheel went, branching, laid flat; round its middle, a metre or so across. */
function crackGeometry() {
  const random = createRandom(9203);
  const positions = [];
  const line = (x0, z0, x1, z1, width) => {
    const [dx, dz] = [x1 - x0, z1 - z0];
    const length = Math.hypot(dx, dz) || 1;
    const [ox, oz] = [(-dz / length) * width, (dx / length) * width];
    positions.push(x0 - ox, 0, z0 - oz, x1 + ox, 0, z1 + oz, x1 - ox, 0, z1 - oz);
    positions.push(x0 - ox, 0, z0 - oz, x0 + ox, 0, z0 + oz, x1 + ox, 0, z1 + oz);
  };
  const branch = (x, z, angle, length, width, depth) => {
    let [px, pz] = [x, z];
    const steps = 3;
    for (let k = 0; k < steps; k++) {
      angle += (random() - 0.5) * 0.7;
      const step = length / steps;
      const [qx, qz] = [px + Math.cos(angle) * step, pz + Math.sin(angle) * step];
      line(px, pz, qx, qz, width * (1 - k * 0.25));
      if (depth > 0 && random() < 0.55)
        branch(
          qx,
          qz,
          angle + (random() < 0.5 ? -1 : 1) * (0.6 + random() * 0.5),
          length * 0.5,
          width * 0.7,
          depth - 1,
        );
      [px, pz] = [qx, qz];
    }
  };
  for (let k = 0; k < 6; k++) branch(0, 0, (k / 6) * Math.PI * 2 + random() * 0.6, 0.5 + random() * 0.4, 0.018, 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** The fishing hut, the skate marks, the cracks and the chamois' ledge. */
export const buildFrozenLake = (group, obstacles) => runToEnd(frozenLakeSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* frozenLakeSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.03 });
  const { pipe } = fishingHut(parts);
  const marks = new PartsBuilder({ bevel: 0 });
  skateMarks(marks);
  yield 'frozenlake';
  const ledge = ledgeRock(parts);
  const mesh = parts.mesh();
  mesh.name = 'frozen-lake';
  group.add(mesh);
  const skating = marks.mesh({ castShadow: false });
  skating.name = 'lake-skate-marks';
  group.add(skating);
  const smoke = createSmokes(group, [pipe], { puffs: 4, rate: 0.09, rise: 5, size: 0.25 });

  // The cracks: pale lines added onto the ice, each as bright as it is fresh, so a faded one is gone.
  const { lake, local, offLake } = MOUNTAINS;
  const material = new THREE.MeshBasicMaterial({
    color: '#7b8fa3',
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const cracks = new THREE.InstancedMesh(crackGeometry(), material, CRACKS);
  cracks.name = 'lake-cracks';
  cracks.castShadow = false;
  cracks.receiveShadow = false;
  const random = createRandom(9209);
  const pool = Array.from({ length: CRACKS }, () => ({
    age: Infinity,
    x: lake.x,
    z: lake.z,
    turn: 0,
    size: 0,
    stretch: 1,
  }));
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const y = lake.level + 0.075;
  const place = () => {
    pool.forEach((crack, i) => {
      const fade = 1 - smoothstep(crack.age, FADE * 0.25, FADE);
      const grown = 0.35 + 0.65 * smoothstep(crack.age, 0, SPREAD);
      dummy.position.set(crack.x, y, crack.z);
      dummy.rotation.set(0, crack.turn, 0);
      const size = fade > 0 ? crack.size * grown : 0;
      dummy.scale.set(size * crack.stretch, 1, size / crack.stretch);
      dummy.updateMatrix();
      cracks.setMatrixAt(i, dummy.matrix);
      cracks.setColorAt(i, color.setScalar(Math.max(0, fade)));
    });
    cracks.instanceMatrix.needsUpdate = true;
    cracks.instanceColor.needsUpdate = true;
  };
  place();
  cracks.boundingSphere = new THREE.Sphere(new THREE.Vector3(lake.x, lake.level, lake.z), lake.along + 6);
  group.add(cracks);

  // The hut, with the hole and the stool in front of it, and the chamois' ledge.
  const { halfX, halfZ } = ICE_HUT;
  obstacles.push(
    { ...ICE_HUT.at(0, 0.8), halfX: halfX + 0.1, halfZ: halfZ + 1.7, rotation: ICE_HUT.rotation, radius: 0 },
    ledge,
  );

  let time = 0;
  let next = 0;
  let last = null;
  return {
    /** How many cracks are showing, for the tests. */
    cracking: () => pool.filter(crack => crack.age < FADE).length,
    update(dt, player) {
      time += dt;
      smoke.update(time);
      for (const crack of pool) crack.age += dt;
      // Under a car going over the ice, a new crack every few metres, by one wheel or the other.
      if (player && Math.abs(player.speed ?? 0) > 1.2) {
        const { a, c } = local(player.x, player.z);
        const moved = last ? Math.hypot(player.x - last.x, player.z - last.z) : Infinity;
        if (offLake(a, c) < -1.5 && moved > 7 && time > next) {
          const crack = pool.reduce((oldest, one) => (one.age > oldest.age ? one : oldest));
          const side = random() < 0.5 ? -1 : 1;
          const heading = player.heading ?? 0;
          Object.assign(crack, {
            age: 0,
            x: player.x + Math.cos(heading) * side * 0.9,
            z: player.z - Math.sin(heading) * side * 0.9,
            turn: random() * Math.PI * 2,
            size: 2.2 + random() * 2.2,
            stretch: 0.8 + random() * 0.5,
          });
          last = { x: player.x, z: player.z };
          next = time + 0.35;
        }
      }
      place();
    },
  };
}
