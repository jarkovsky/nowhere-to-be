// The waterfall in the corner of the rainforest: a cliff in beds of dark stone, green along every ledge,
// with a cave worn in under its lip, which the loop runs through behind the falling water, and the pool in
// front of it. The cliff is a mesh of
// its own over the ground's slope, which is too coarse to stand so steep (see FALLS in rainforest.js,
// whose metres along the loop, `u`, and out towards the cliff, `v`, are used all through here).
import * as THREE from 'three';
import { clamp, createRandom, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { triangleGeometry } from '../build.js';
import { rockMaterial, softenRockSlices } from '../rocks.js';
import { roofAlong } from '../roofs.js';
import { haze } from '../sight.js';
import { terrainHeight } from '../terrain.js';
import { Craft } from './rainforest-craft.js';

const [ROCK, PALE, RUST] = ['#93805c', '#b7a27a', '#8a5f3a'].map(tone => new THREE.Color(tone));
const DAMP = new THREE.Color('#51472f');
const MOSS = new THREE.Color('#587533');
const BRIGHT_MOSS = new THREE.Color('#7a9540');

/** How far to either side of the falls the cliff runs. */
const WIDTH = 130;
/** The ferns and creepers on it are drawn this near to its middle. */
const GARDEN_RANGE = 200;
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

/** How far each bed of stone in the cliff stands out from the one over it, and each block in a bed from the next. */
const BED = 1.5;

/** Builds the cliff, the cave behind the water, the water and its spray. Gives back where trees stand on its top and creepers hang. */
export function* fallsSlices(kit) {
  const { land, obstacles } = kit;
  const { falls, riverLevel } = land;
  const foot = land.levelOn(land.ways[1], falls.s);
  yield 'cliff';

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

  // The cliff as it is drawn goes by that shape, but in beds of stone, each a step in or out from the next
  // and broken across into blocks: two rows of corners to a bed, at its foot and its top, `k` as in cliffAt.
  const beds = [];
  for (let k = 0; k < FACE.length - 1; k++) {
    const count = Math.max(1, Math.round(((FACE[k + 1][1] - FACE[k][1]) * falls.height) / 1.3));
    for (let i = 0; i < count; i++) beds.push([k + i / count, k + (i + 1) / count]);
  }
  const rows = beds.flatMap(([from, to], bed) => [
    { k: lerp(from, to, 0.04), bed },
    { k: lerp(from, to, 0.9), bed },
  ]);
  rows.push(...[FACE.length - 1, FACE.length - 0.5, FACE.length, FACE.length + 1].map(k => ({ k, bed: beds.length })));
  const fine = [];
  for (let u = -WIDTH; u < WIDTH; u += Math.abs(u) < 42 ? 1.35 : 3) fine.push(u);
  fine.push(WIDTH);

  /** Which block of a bed is there, `u` metres along. */
  const blockAt = (u, bed) => Math.floor(u / (2 + 2.8 * valueNoise(bed * 5.1, 1.7, 8179)) + bed * 0.37);
  /** How much further out than cliffAt a bed stands, `u` metres along. */
  const stepOut = (u, bed) => {
    if (bed >= beds.length) return 0;
    const block = blockAt(u, bed);
    const hidden = 1 - smoothstep(Math.abs(u), ...CAVE);
    const own = valueNoise(block * 3.7 + 0.5, bed * 2.3 + 0.5, 8191) - 0.5;
    const whole = valueNoise(u / 19, bed * 1.9, 8209) - 0.5;
    return (own * 0.95 + whole * 0.7) * BED * lerp(1, 0.6, hidden) * (bed === 0 ? 0.3 : 1);
  };
  /** Whether it is the cave's roof. */
  const inside = (u, k) => k > 2.6 && k < 6 && Math.abs(u) < CAVE[1] - 3;
  const shaped = [];
  for (const u of fine) {
    if (shaped.length % 24 === 23) yield 'cliff';
    const known = Array.from({ length: FACE.length + 2 }, (_, k) => cliffAt(u, k));
    shaped.push(
      rows.map(({ k, bed }) => {
        const [low, high] = [known[Math.floor(k)], known[Math.min(known.length - 1, Math.floor(k) + 1)]];
        const t = k - Math.floor(k);
        const out = stepOut(u, bed) + (valueNoise(u * 0.9, k * 7.7, 8221) - 0.5) * 0.4;
        return [
          lerp(low[0], high[0], t) - falls.out.x * out,
          lerp(low[1], high[1], t) - (bed < beds.length ? out * (inside(u, k) ? 0.7 : 0.25) : 0),
          lerp(low[2], high[2], t) - falls.out.z * out,
        ];
      }),
    );
  }
  yield 'cliff';

  const cliff = yield* kit.stand('falls-cliff', function* (group) {
    const positions = [];
    const colors = [];
    const [color, tone] = [new THREE.Color(), new THREE.Color()];
    const [a, b, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const triangle = (p, q, r, u, k, own) => {
      n.crossVectors(a.fromArray(q).sub(b.fromArray(p)), a.clone().fromArray(r).sub(b)).normalize();
      // Whether it is a ledge is the face's own, and the rest runs on from corner to corner.
      const lies = smoothstep(n.y, 0.4, 0.75);
      const under = smoothstep(-n.y, 0.1, 0.6);
      // `k` is each corner's row: the foot of a bed lies in the shade of what stands out over it, or dirty on a ledge.
      for (const [i, [x, y, z]] of [p, q, r].entries()) {
        const wet = 1 - smoothstep(Math.abs(u), 7, 24);
        const patch = valueNoise(x / 5 + y / 9, z / 5 - y / 7, 8131);
        const grain = valueNoise(x * 0.7 + z * 0.5, y * 0.9, 8133);
        const bed = valueNoise(y / 1.7 + x / 60, 2.2, 8137);
        // Beds of pale stone and of brown between the grey, dark where the water keeps them wet and where
        // the rain has run down them.
        color
          .copy(ROCK)
          .lerp(PALE, smoothstep(bed, 0.55, 0.85) * 0.75)
          .lerp(RUST, smoothstep(patch, 0.6, 0.85) * 0.4);
        const streak = smoothstep(valueNoise(x * 0.8 + z * 0.8, y * 0.09, 8139), 0.5, 0.78);
        color
          .lerp(DAMP, clamp(wet * 0.6 + streak * 0.5, 0, 0.8))
          .multiplyScalar((0.8 + grain * 0.4) * (k[i] % 2 ? 1.1 : 0.74) * own);
        // Under its roof what light there is comes up from the ground.
        color.lerp(RUST, under * 0.35).multiplyScalar(1 + under * 1.1);
        const creeps =
          smoothstep(patch + wet * 0.12, 0.5, 0.75) *
          smoothstep(n.y, -0.3, 0.1) *
          lerp(0.35, 0.7, smoothstep(Math.abs(u), ...CAVE));
        color.lerp(
          tone.copy(MOSS).lerp(BRIGHT_MOSS, smoothstep(grain, 0.3, 0.75)),
          Math.max(lies, creeps) * (1 - under) * 0.95,
        );
        colors.push(color.r, color.g, color.b);
      }
      positions.push(...p, ...q, ...r);
    };
    for (let i = 0; i + 1 < fine.length; i++) {
      for (let k = 0; k + 1 < rows.length; k++) {
        const [p, q, r, s] = [shaped[i][k], shaped[i + 1][k], shaped[i][k + 1], shaped[i + 1][k + 1]];
        // Each block is of its own tone, so the joints between them show.
        const { bed } = rows[k];
        const own = 0.84 + 0.34 * valueNoise(blockAt(fine[i], bed) * 2.9 + 0.5, bed * 3.1 + 0.5, 8219);
        triangle(p, r, q, fine[i], [k, k + 1, k], own);
        triangle(q, r, s, fine[i], [k, k + 1, k + 1], own);
      }
      yield 'cliff';
      if (i % 40 === 0) yield 'cliff';
    }
    yield 'cliff';
    const mesh = new THREE.Mesh(yield* softenRockSlices(triangleGeometry(positions, colors), 27), rockMaterial);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    // What grows on it is only drawn from where its leaves can be told from the moss.
    const garden = yield* cliffGarden({ falls, fine, rows, shaped, beds });
    const from = falls.at(0, 0);
    garden.position.set(-from.x, -riverLevel, -from.z);
    const seen = new THREE.LOD().addLevel(garden, 0).addLevel(new THREE.Group(), GARDEN_RANGE);
    seen.position.set(from.x, riverLevel, from.z);
    group.add(seen);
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
      const step = Math.max(
        0,
        stepOut(
          u,
          beds.findIndex(([, to]) => to >= k),
        ),
      );
      const long = k === 3 ? 0.45 : 0.55 + random() * 0.6;
      hanging.push({
        x: px - falls.out.x * (0.35 + step),
        y: y + 0.5,
        z: pz - falls.out.z * (0.35 + step),
        turn: turn + (random() - 0.5) * 0.4,
        long,
      });
    }
  }
  return { cliff, perches, hanging };
}

/**
 * What grows on the cliff but moss: ferns along its ledges and leaves in ragged sheets that hang from them,
 * thickest out of the way of the water. All of it is one mesh, seen from the front alone.
 */
function* cliffGarden({ falls, fine, rows, shaped, beds }) {
  const random = createRandom(8233);
  const craft = new Craft();
  const out = [-falls.out.x, 0, -falls.out.z];
  for (let bed = 1; bed < beds.length; bed++) {
    const row = rows.findIndex(one => one.bed === bed) + 1;
    for (let i = 1; i + 3 < fine.length; ) {
      const u = fine[i];
      const span = Math.abs(u) < 42 ? 3 : 2;
      const next = Math.min(fine.length - 1, i + span);
      const [p, q] = [shaped[i][row], shaped[next][row]];
      i = next;
      const roof = beds[bed][1] > 2.4 && beds[bed][1] < 8 && Math.abs(u) < CAVE[1];
      if (roof || Math.abs(u) > WIDTH - 14 || Math.abs(u) < 7) continue;
      const share = valueNoise(u / 9, bed * 1.3, 8237);
      if (share < 0.57) continue;
      // Finer leaves low down, where they are passed close by.
      const low = beds[bed][1] < 3 && Math.abs(u) < 42;
      yield 'cliff';
      if (low && Math.abs(u) < CAVE[1] && bed > 2) continue;
      yield 'cliff';
      const lip = point => [point[0] + out[0] * 0.12, point[1] + 0.12, point[2] + out[2] * 0.12];
      craft.creeper(lip(p), lip(q), out, {
        hang: (0.8 + smoothstep(share, 0.55, 0.75) * 2.6) * (low ? 0.6 : 1),
        every: low ? 0.27 : 0.42,
        size: low ? 0.4 : 0.64,
        random,
      });
      if (random() < (low ? 0.5 : 0.2))
        craft.fern(lip(p), 0.9 + random() * 0.7, random, { count: 6, pairs: 4, lean: [out[0] * 0.8, out[2] * 0.8] });
    }
    if (bed % 4 === 0) yield 'cliff';
  }
  yield 'cliff';
  const mesh = new THREE.Mesh(yield* craft.geometrySlices(), rockMaterial);
  mesh.receiveShadow = true;
  return mesh;
}

/** The strands the water comes down in: how far along the middle of each is, how wide it is and how far in front of the main sheet. */
const STRANDS = [
  { u: -0.6, wide: 9.2, front: 0, thick: 1 },
  { u: -2.3, wide: 2.9, front: 0.55, thick: 0.8 },
  { u: 1.7, wide: 3.4, front: 0.7, thick: 0.85 },
  { u: -7.6, wide: 1.9, front: 0.1, thick: 0.75 },
  { u: 7.7, wide: 2.8, front: 0.1, thick: 0.8 },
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
  const at = (u, t, front) => {
    const f = clamp(t, 0, 0.9999) * (PATH.length - 1);
    const k = Math.floor(f);
    const v = lerp(PATH[k][0], PATH[k + 1][0], f - k) - front;
    const { x, z } = falls.at(u, v);
    return [x, lip + lerp(PATH[k][1], PATH[k + 1][1], f - k), z];
  };

  // The water itself: sheets of it one in front of another, gathered into folds as they fall, pale and a
  // little blue over the lip and white at the foot.
  const positions = [];
  const colors = [];
  const flows = [];
  const index = [];
  const [white, blue] = [new THREE.Color('#eef8f6'), new THREE.Color('#b4dcda')];
  const tone = new THREE.Color();
  for (const { u, wide, front, thick } of STRANDS) {
    const strips = Math.max(5, Math.round(wide / 0.42));
    const down = 18;
    const first = positions.length / 3;
    for (let k = 0; k <= down; k++) {
      const t = k / down;
      for (let i = 0; i <= strips; i++) {
        const across = i / strips - 0.5;
        // Its folds run all the way down, deeper the further it has come, and its edges wander.
        const fold = valueNoise(i * 0.75 + u * 3, k * 0.13, 8171) - 0.5;
        const spread =
          1 + 0.2 * smoothstep(t, 0.4, 1) + (valueNoise(Math.sign(across) * 9 + u, k * 0.7, 8167) - 0.5) * 0.12;
        positions.push(
          ...at(u + across * wide * spread, t, front * smoothstep(t, 0.3, 0.6) + fold * 0.6 * smoothstep(t, 0.25, 0.8)),
        );
        tone.copy(blue).lerp(white, clamp(0.45 + fold * 1.5 + smoothstep(t, 0.3, 1) * 0.5, 0, 1));
        const edge = smoothstep(0.5 - Math.abs(across), 0, 0.3);
        // A sheet in front starts from nothing, out of the one behind it.
        const begins = front > 0.5 ? smoothstep(t, 0.3, 0.55) : 1;
        colors.push(tone.r, tone.g, tone.b, clamp(0.86 + fold * 0.35, 0.6, 1) * thick * edge * begins);
        // Metres across it, and how long that bit of it has been falling, in the pattern's own measure.
        flows.push(u + across * wide, Math.sqrt(Math.max(0, t - 0.3)) * 7 + t * 2 + front * 3);
      }
    }
    for (let k = 0; k < down; k++)
      for (let i = 0; i < strips; i++) {
        const a = first + k * (strips + 1) + i;
        index.push(a, a + strips + 1, a + 1, a + 1, a + strips + 1, a + strips + 2);
      }
  }
  const sheet = new THREE.BufferGeometry();
  sheet.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  sheet.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  sheet.setAttribute('flow', new THREE.Float32BufferAttribute(flows, 2));
  sheet.setIndex(index);
  // Lit as one soft body of water, only a little darker in its folds.
  sheet.computeVertexNormals();
  const { normal } = sheet.attributes;
  const lit = new THREE.Vector3();
  for (let i = 0; i < normal.count; i++) {
    lit.fromBufferAttribute(normal, i).multiplyScalar(0.35);
    lit.x -= falls.out.x * 0.45;
    lit.z -= falls.out.z * 0.45;
    lit.y += 0.7;
    lit.normalize().toArray(normal.array, i * 3);
  }
  const fallen = { value: 0 };
  const water = new THREE.Mesh(sheet, fallingWater(fallen));
  water.renderOrder = 2;
  group.add(water);

  // Spray over the pool, soft discs of it that swell and thin, and foam going out over it from under the falls.
  const puff = softDisc(9);
  const sprayMaterial = new THREE.MeshBasicMaterial({
    color: '#eef2ea',
    vertexColors: true,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const spray = new THREE.InstancedMesh(puff, sprayMaterial, 18);
  spray.renderOrder = 4;
  const base = falls.at(0, -13);
  spray.boundingSphere = new THREE.Sphere(new THREE.Vector3(base.x, riverLevel + 4, base.z), 17);
  group.add(spray);
  const foam = new THREE.InstancedMesh(
    softDisc(9).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false }),
    20,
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
      fallen.value = time * 1.5;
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
        const p = falls.at(Math.sin(i * 2.4) * (i % 2 ? 3 + t * 5 : 5 + t), -10.9 - t * (i % 2 ? 9 : 2.5));
        dummy.position.set(p.x, riverLevel + 0.05 + i * 0.005, p.z);
        dummy.rotation.set(0, facing + i, 0);
        const size = smoothstep(t, 0, 0.12) * (1 - smoothstep(t, 0.4, 1)) + 0.001;
        dummy.scale.set((2 + t * 3) * size, 1, (1.2 + t * 2.4) * size);
        dummy.updateMatrix();
        foam.setMatrixAt(i, dummy.matrix);
      }
      foam.instanceMatrix.needsUpdate = true;
      const clear = 1 - smoothstep(haze.density, 0.0013, 0.0022);
      bow.material.opacity = 0.24 * clear * (1 - smoothstep(night, 0.02, 0.25));
      bow.visible = bow.material.opacity > 0.01;
    },
    floor: foot,
  };
}

/** The falling water's material: whiter bands slide down it, broken across, as it goes by `fallen`. */
function fallingWater(fallen) {
  const material = new THREE.MeshLambertMaterial({
    vertexColors: true,
    emissive: '#7fa6a6',
    emissiveIntensity: 0.2,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    forceSinglePass: true,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.fallen = fallen;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 flow;\nvarying vec2 vFlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlow = flow;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float fallen;
        varying vec2 vFlow;
        float dropAt(vec2 p) { return fract(sin(dot(mod(p, 61.0), vec2(12.9898, 78.233))) * 4375.5453); }
        float drops(vec2 p) {
          vec2 i = floor(p);
          vec2 f = smoothstep(0.0, 1.0, p - i);
          return mix(mix(dropAt(i), dropAt(i + vec2(1.0, 0.0)), f.x),
            mix(dropAt(i + vec2(0.0, 1.0)), dropAt(i + vec2(1.0, 1.0)), f.x), f.y);
        }`,
      )
      // As bright from the cave behind it as from the front.
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float broad = drops(vec2(vFlow.x * 1.1, vFlow.y - fallen));
        float narrow = drops(vec2(vFlow.x * 3.1 + 7.0, vFlow.y * 1.7 - fallen * 1.7));
        float band = smoothstep(0.35, 0.8, broad * 0.6 + narrow * 0.4);
        diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.76, 0.9, 0.92), vec3(0.92, 0.985, 0.99), band);
        diffuseColor.a *= mix(0.7, 1.0, band);`,
      );
  };
  material.customProgramCacheKey = () => 'rainforest-falls';
  return material;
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
