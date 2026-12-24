// The waterfall in the corner of the rainforest: a mossy cliff with a cave worn in under its lip, which
// the loop runs through behind the falling water, and the pool in front of it. The cliff is a mesh of
// its own over the ground's slope, which is too coarse to stand so steep (see FALLS in rainforest.js,
// whose metres along the loop, `u`, and out towards the cliff, `v`, are used all through here).
import * as THREE from 'three';
import { clamp, createRandom, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { flatMaterial, triangleGeometry } from '../build.js';
import { rockMaterial, softenRock } from '../rocks.js';
import { roofAlong } from '../roofs.js';
import { haze } from '../sight.js';
import { terrainHeight } from '../terrain.js';

const ROCK = new THREE.Color('#77705f');
const DAMP = new THREE.Color('#4c4a41');
const MOSS = new THREE.Color('#5d7a34');
const BRIGHT_MOSS = new THREE.Color('#7f9a3f');

/** How far to either side of the falls the cliff runs. */
const WIDTH = 130;
/** The cave runs this far to either side, and has gone a little further on. */
const CAVE = [17, 28];
/** How high the cave's roof is over the loop, over its middle. */
const ROOF = 11;

/** How far out the cliff's foot is, `u` metres along. */
const footAt = u => 9 + 34 * smoothstep(Math.abs(u), 34, 120);

/**
 * Across the cliff from the ground up, over its top and back down into the slope behind: how far out from
 * its foot, and how high, as a share of its height. The first is of the plain cliff, the second of the cave.
 */
const FACE = [
  [-3, -0.08],
  [-2.7, 0.08],
  [-2.6, 0.19],
  [-1.6, 0.27],
  [-1.9, 0.34],
  [-2.1, 0.4],
  [-1.7, 0.47],
  [-0.4, 0.58],
  [-0.7, 0.7],
  [1, 0.86],
  [4, 1],
];
const HOLLOW = [
  [-3, -0.08],
  [-2.5, 0.09],
  [-3, 0.2],
  [-5.4, 0.29],
  [-9.5, 0.325],
  [-14.6, 0.325],
  [-16.8, 0.36],
  [-15.6, 0.5],
  [-16.2, 0.66],
  [-14.6, 0.84],
  [-13.4, 1],
];

/** Builds the cliff, the cave behind the water, the water and its spray. Gives back where trees stand on its top and creepers hang. */
export function* fallsSlices(kit) {
  const { land, obstacles } = kit;
  const { falls, riverLevel } = land;
  const foot = land.levelOn(land.ways[1], falls.s);

  /** The cliff `k` steps up its face, `u` metres along, as [x, y, z]. */
  const cliffAt = (u, k) => {
    const cave = 1 - smoothstep(Math.abs(u), ...CAVE);
    const out = footAt(u);
    const low = Math.min(terrainHeight(...Object.values(falls.at(u, out - 4))), foot + 2);
    const behind = falls.at(u, out + 18);
    const past = terrainHeight(behind.x, behind.z);
    const high = past + 1.6 + 2.8 * valueNoise(u / 13, 3.3, 8111) + 9 * (1 - smoothstep(Math.abs(u), 26, 84));
    // It sinks into the hillside at either end.
    const sink = smoothstep(Math.abs(u), WIDTH - 26, WIDTH) * 9;
    let v;
    let y;
    if (k < FACE.length) {
      const [face, hollow] = [FACE[k], HOLLOW[k]];
      const share = lerp(face[1], hollow[1], cave);
      // The cave's roof is as high over the loop as it is, however high the cliff.
      const tall = high - low;
      const inside = k < 7 ? foot + (hollow[1] / 0.325) * ROOF : low + tall * hollow[1];
      const rock = share > 0 && share < 1 ? (valueNoise(u / 4.3 + k * 3.7, k * 1.9, 8117) - 0.5) * 2 : 0;
      v = out + lerp(face[0], hollow[0], cave) + rock * lerp(1.7, k > 6 ? 1.7 : 0.45, cave) * (k > 0 ? 1 : 0);
      y =
        lerp(low + tall * face[1], inside, cave) +
        (valueNoise(u / 7 + 9, k * 2.3, 8123) - 0.5) * 2.2 * (share > 0 && share < 1 ? 1 - cave * 0.7 : 0);
      // The notch in its lip that the river comes over.
      if (k > 8) y -= 1.5 * (1 - smoothstep(Math.abs(u), 5, 9));
      y -= sink;
    } else {
      const back = (k - FACE.length + 1) / 2;
      v = lerp(out + lerp(4, -13.4, cave), out + 23, back);
      const p = falls.at(u, v);
      y = lerp(high, terrainHeight(p.x, p.z) - 2.5, back ** 1.6) - (k === FACE.length ? 0 : 1);
      if (k === FACE.length) y -= sink + 1.5 * (1 - smoothstep(Math.abs(u), 5, 9));
    }
    const { x, z } = falls.at(u, v);
    return [x, y, z];
  };

  const columns = [];
  for (let u = -WIDTH; u < WIDTH; u += Math.abs(u) < 33 ? 2.7 : 6) columns.push(u);
  columns.push(WIDTH);
  const steps = FACE.length + 2;
  const grid = columns.map(u => Array.from({ length: steps }, (_, k) => cliffAt(u, k)));
  yield 'cliff';

  const cliff = yield* kit.stand('falls-cliff', function* (group) {
    const positions = [];
    const colors = [];
    const color = new THREE.Color();
    const [a, b, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const triangle = (p, q, r, u) => {
      n.crossVectors(a.fromArray(q).sub(b.fromArray(p)), a.clone().fromArray(r).sub(b)).normalize();
      const [x, y, z] = [0, 1, 2].map(i => (p[i] + q[i] + r[i]) / 3);
      const wet = 1 - smoothstep(Math.abs(u), 6, 26);
      const patch = valueNoise(x / 6 + y / 9, z / 6 - y / 7, 8131);
      // In bands, one bed of stone over another; darker where the water keeps it wet, and lighter under its
      // roof, where what light there is comes up from the ground.
      const bed = valueNoise(y / 2.1 + x / 60, 2.2, 8137);
      color
        .copy(ROCK)
        .lerp(DAMP, wet * 0.42)
        .multiplyScalar(0.7 + patch * 0.25 + bed * 0.4);
      if (n.y < -0.1) color.multiplyScalar(1 - n.y * 1.5);
      const lies = smoothstep(n.y, 0.42, 0.8);
      const creeps = smoothstep(patch + wet * 0.1, 0.52, 0.74) * smoothstep(n.y, -0.35, 0.15) * 0.8;
      color.lerp(patch > 0.6 ? BRIGHT_MOSS : MOSS, Math.max(lies, creeps) * 0.92);
      positions.push(...p, ...q, ...r);
      for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b);
    };
    for (let i = 0; i + 1 < columns.length; i++) {
      for (let k = 0; k + 1 < steps; k++) {
        const [p, q, r, s] = [grid[i][k], grid[i + 1][k], grid[i][k + 1], grid[i + 1][k + 1]];
        triangle(p, r, q, columns[i]);
        triangle(q, r, s, columns[i]);
      }
    }
    yield 'cliff';
    const mesh = new THREE.Mesh(softenRock(triangleGeometry(positions, colors), 42), rockMaterial);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    // All along its foot, so nothing drives up behind it: right out to the land's fence at either end.
    for (let i = 0; i + 1 < columns.length; i++) {
      const [p, q] = [columns[i], columns[i + 1]].map(u => falls.at(u, footAt(u) + 1));
      obstacles.push({ ax: p.x, az: p.z, bx: q.x, bz: q.z, radius: 3.8 });
    }
    return {
      occluders: [mesh],
      roofs: [
        roofAlong(land.ways[1].path, {
          from: falls.s - CAVE[0] - 3,
          to: falls.s + CAVE[0] + 3,
          half: 7.5,
          floor: s => land.levelOn(land.ways[1], s),
          height: across => ROOF - 1.6 - Math.max(0, across - 1.5) * 0.7,
        }),
      ],
      mesh,
    };
  });
  yield 'cliff';

  yield* kit.stand('falls-water', group => pourWater(group, { falls, foot, riverLevel, grid, columns }), {
    sight: 700,
  });

  // Trees stand along the top of the cliff, back from its edge.
  const random = createRandom(8147);
  const perches = [];
  for (let i = 2; i < columns.length - 3; i++) {
    const u = columns[i];
    if (Math.abs(u) < 8 || random() < 0.35) continue;
    const [p, q] = [grid[i][FACE.length - 1], grid[i][FACE.length]];
    const t = 0.35 + random() * 0.5;
    perches.push({ x: lerp(p[0], q[0], t), y: lerp(p[1], q[1], t) - 0.4, z: lerp(p[2], q[2], t), u });
  }
  // And creepers hang down the cliff from its lip and from under its beds, turned to face out from it.
  const hanging = [];
  const turn = Math.atan2(-falls.out.x, -falls.out.z);
  for (let i = 1; i < columns.length - 2; i++) {
    const u = columns[i];
    for (const k of [3, 6, 8, 10]) {
      if ((Math.abs(u) < 11 && k > 5) || random() < (k === 6 || k === 10 ? 0.35 : 0.72)) continue;
      if (k === 3 && Math.abs(u) < CAVE[1]) continue;
      const [px, y, pz] = grid[i][k];
      const long = k === 3 ? 0.45 : 0.55 + random() * 0.6;
      hanging.push({
        x: px - falls.out.x * 0.35,
        y: y + 0.5,
        z: pz - falls.out.z * 0.35,
        turn: turn + (random() - 0.5) * 0.4,
        long,
      });
    }
  }
  return { cliff, perches, hanging };
}

/** The strands the water comes down in: how far along the middle of each is, and how wide it is. */
const STRANDS = [
  { u: -0.6, wide: 8.4 },
  { u: -7.4, wide: 1.7 },
  { u: 7.6, wide: 2.6 },
];

function pourWater(group, { falls, foot, riverLevel, grid, columns }) {
  const random = createRandom(8161);
  const middle = grid[columns.findIndex(u => u > -1.5)];
  const lip = middle[FACE.length - 1][1];
  const drop = lip - riverLevel;
  // Out over the lip and down, clear of the nose of the rock.
  const PATH = [
    [2, 0.25],
    [-2, 0.3],
    [-5, 0.15],
    [-7.8, -0.04 * drop],
    [-9.4, -0.2 * drop],
    [-10.4, -0.45 * drop],
    [-11, -0.72 * drop],
    [-11.3, -drop - 0.3],
  ];
  const at = (u, t) => {
    const f = clamp(t, 0, 0.9999) * (PATH.length - 1);
    const k = Math.floor(f);
    const v = lerp(PATH[k][0], PATH[k + 1][0], f - k);
    const { x, z } = falls.at(u, v);
    return [x, lip + lerp(PATH[k][1], PATH[k + 1][1], f - k), z];
  };

  // The water itself: strips down each strand, white in ribs, thin at its edges and the thicker for its fall.
  const positions = [];
  const colors = [];
  const white = new THREE.Color('#f3f6ee');
  const brown = new THREE.Color('#b9a684');
  const tone = new THREE.Color();
  for (const { u, wide } of STRANDS) {
    const strips = Math.max(4, Math.round(wide / 0.75));
    const rows = 11;
    const corner = (i, k) => {
      const across = i / strips - 0.5;
      const t = k / rows;
      const spread = 1 + 0.16 * smoothstep(t, 0.4, 1) + (valueNoise(i * 1.7 + u, k * 0.9, 8167) - 0.5) * 0.1;
      const point = at(u + across * wide * spread, t);
      const rib = valueNoise(i * 2.3 + u * 3, k * 0.35, 8171);
      tone.copy(brown).lerp(white, clamp(0.3 + rib * 0.75 + t * 0.35, 0, 1));
      const edge = smoothstep(0.5 - Math.abs(across), 0, 0.12);
      return { point, color: [tone.r, tone.g, tone.b, (0.62 + rib * 0.3) * lerp(0.35, 1, edge)] };
    };
    for (let k = 0; k < rows; k++) {
      for (let i = 0; i < strips; i++) {
        const [a, b, c, d] = [corner(i, k), corner(i + 1, k), corner(i, k + 1), corner(i + 1, k + 1)];
        for (const p of [a, c, b, b, c, d]) {
          positions.push(...p.point);
          colors.push(...p.color);
        }
      }
    }
  }
  const sheet = new THREE.BufferGeometry();
  sheet.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  sheet.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  sheet.computeVertexNormals();
  const water = new THREE.Mesh(
    sheet,
    new THREE.MeshLambertMaterial({
      vertexColors: true,
      emissive: '#6d7f7c',
      emissiveIntensity: 0.3,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  water.renderOrder = 2;
  group.add(water);

  // Gouts of white sliding down it.
  const gouts = Array.from({ length: 64 }, (_, k) => {
    const strand = STRANDS[k % 8 === 0 ? 1 : k % 8 === 1 ? 2 : 0];
    return {
      start: random(),
      u: strand.u + (random() - 0.5) * strand.wide * 0.92,
      speed: 0.2 + random() * 0.07,
      long: 0.7 + random() * 0.8,
    };
  });
  const goutMesh = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(1, 0).scale(0.17, 1.5, 0.12),
    flatMaterial('#ffffff', { emissive: '#8fa09c', emissiveIntensity: 0.35, transparent: true, opacity: 0.75 }),
    gouts.length,
  );
  goutMesh.renderOrder = 3;
  const over = falls.at(0, -9);
  goutMesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(over.x, lip - drop / 2, over.z), drop / 2 + 10);
  group.add(goutMesh);

  // Spray over the pool, soft discs of it that swell and thin, and foam going out over it from under the falls.
  const puff = softDisc(9);
  const sprayMaterial = new THREE.MeshBasicMaterial({
    color: '#eef2ea',
    vertexColors: true,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  const spray = new THREE.InstancedMesh(puff, sprayMaterial, 16);
  spray.renderOrder = 4;
  const base = falls.at(0, -13);
  spray.boundingSphere = new THREE.Sphere(new THREE.Vector3(base.x, riverLevel + 4, base.z), 17);
  group.add(spray);
  const foam = new THREE.InstancedMesh(
    softDisc(9).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false }),
    11,
  );
  foam.boundingSphere = new THREE.Sphere(new THREE.Vector3(base.x, riverLevel, base.z), 15);
  foam.renderOrder = 1;
  group.add(foam);

  // A faint bow in the spray while the sun is on it.
  const bow = rainbow();
  const stands = falls.at(-3, -13);
  bow.position.set(stands.x, riverLevel - 1.5, stands.z);
  bow.lookAt(falls.pool.x - falls.out.x * 40, riverLevel - 1.5, falls.pool.z - falls.out.z * 40);
  bow.renderOrder = 5;
  group.add(bow);

  const dummy = new THREE.Object3D();
  const facing = Math.atan2(falls.along.x, falls.along.z) - Math.PI / 2;
  const puffs = Array.from({ length: spray.count }, (_, k) => ({
    start: k / spray.count,
    u: (random() - 0.5) * 13,
    v: random() * 5,
  }));
  let time = 0;
  return {
    update(dt, night) {
      time += dt;
      const light = 1 - night * 0.72;
      gouts.forEach(({ start, u, speed, long }, i) => {
        // Faster the further it has fallen.
        const t = ((start + time * speed) % 1) ** 1.45;
        dummy.position.set(...at(u, 0.38 + t * 0.62));
        dummy.rotation.set(0, facing, 0);
        dummy.scale.set(1, long * (0.1 + t * 1.1), 1);
        dummy.updateMatrix();
        goutMesh.setMatrixAt(i, dummy.matrix);
      });
      goutMesh.instanceMatrix.needsUpdate = true;
      puffs.forEach(({ start, u, v }, i) => {
        const t = (start + time * 0.085) % 1;
        const p = falls.at(u * (0.8 + t * 0.6), -12 - v - t * 4);
        dummy.position.set(p.x, riverLevel + 0.4 + t * 5.5, p.z);
        // Turned to the camera, as a disc is seen from one side only.
        dummy.lookAt(haze.eye.x, haze.eye.y, haze.eye.z);
        dummy.scale.setScalar((1.8 + t * 4.6) * smoothstep(t, 0, 0.15) * (1 - smoothstep(t, 0.55, 1)) + 0.001);
        dummy.updateMatrix();
        spray.setMatrixAt(i, dummy.matrix);
      });
      spray.instanceMatrix.needsUpdate = true;
      sprayMaterial.color.setScalar(0.94 * light);
      foam.material.color.setScalar(0.92 * light);
      for (let i = 0; i < foam.count; i++) {
        const t = (time * 0.07 + i / foam.count) % 1;
        const p = falls.at(Math.sin(i * 2.4) * (3 + t * 5), -11.6 - t * 9);
        dummy.position.set(p.x, riverLevel + 0.05 + i * 0.005, p.z);
        dummy.rotation.set(0, facing + i, 0);
        const size = smoothstep(t, 0, 0.12) * (1 - smoothstep(t, 0.4, 1)) + 0.001;
        dummy.scale.set((2 + t * 3) * size, 1, (1.2 + t * 2.4) * size);
        dummy.updateMatrix();
        foam.setMatrixAt(i, dummy.matrix);
      }
      foam.instanceMatrix.needsUpdate = true;
      const clear = 1 - smoothstep(haze.density, 0.0013, 0.0022);
      bow.material.opacity = 0.3 * clear * (1 - smoothstep(night, 0.02, 0.25));
      bow.visible = bow.material.opacity > 0.01;
    },
    floor: foot,
  };
}

/** A disc that fades out to its edge, 1 m across its half, with `sides` sides, facing +z. */
export function softDisc(sides, middle = 1) {
  const positions = [];
  const colors = [];
  const corner = (r, k) => [Math.cos((k / sides) * Math.PI * 2) * r, Math.sin((k / sides) * Math.PI * 2) * r, 0];
  const push = (point, alpha) => {
    positions.push(...point);
    colors.push(1, 1, 1, alpha);
  };
  for (let k = 0; k < sides; k++) {
    push([0, 0, 0], middle);
    push(corner(0.5, k), middle * 0.42);
    push(corner(0.5, k + 1), middle * 0.42);
    for (const [r, i, alpha] of [
      [0.5, k, 0.42],
      [1, k, 0],
      [0.5, k + 1, 0.42],
      [0.5, k + 1, 0.42],
      [1, k, 0],
      [1, k + 1, 0],
    ])
      push(corner(r, i), middle * alpha);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.computeBoundingSphere();
  return geometry;
}

/** Half a ring of the rainbow's colours, one running into the next, fading at its feet and its edges. */
function rainbow() {
  const BANDS = ['#c06ad0', '#5a7fe0', '#57c08a', '#e6dc62', '#eda24e', '#e0604e'];
  const tones = BANDS.map(band => new THREE.Color(band));
  const positions = [];
  const colors = [];
  const steps = 26;
  const corner = (i, k) => {
    const angle = lerp(0.04, 0.96, i / steps) * Math.PI;
    const r = 10.4 + k * 0.34;
    const { r: red, g, b } = tones[k];
    const alpha = (k === 0 || k === tones.length - 1 ? 0 : 1) * smoothstep(Math.sin(angle), 0.1, 0.55);
    return { point: [Math.cos(angle) * r, Math.sin(angle) * r, 0], color: [red, g, b, alpha] };
  };
  for (let i = 0; i < steps; i++) {
    for (let k = 0; k + 1 < tones.length; k++) {
      const [a, b, c, d] = [corner(i, k), corner(i + 1, k), corner(i, k + 1), corner(i + 1, k + 1)];
      for (const p of [a, c, b, b, c, d]) {
        positions.push(...p.point);
        colors.push(...p.color);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  return new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    }),
  );
}
