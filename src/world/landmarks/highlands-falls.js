// The horseshoe of basalt in the east of the highlands and the fall that comes over it. The track goes round under its wall, below a
// ceiling of columns that hang by nothing, and behind the falling water. The columns are in highlands-columns.js, and
// where the wall and the pool lie in ../highlands.js. From far off all of it is one plain skin with the water before it.
import * as THREE from 'three';
import { clamp, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { vertexColorMaterial } from '../build.js';
import { HIGHLANDS, HIGHLANDS_LIE } from '../highlands.js';
import { roofAlong } from '../roofs.js';
import { haze } from '../sight.js';
import { terrainHeight } from '../terrain.js';
import { fallenColumns, fallenGeometry, layColumns, layFarColumns, wetBeside } from './highlands-columns.js';
import { Faces } from './highlands-faces.js';
import { softDisc } from './highlands-kit.js';

const { cliff, hollow, pool, plateauAt } = HIGHLANDS_LIE;
const WAY = HIGHLANDS.ways.find(({ id }) => id === 'highlands-fall');

/** Where along the wall the water comes over it. */
const FALL = cliff.nearest(pool.x + 40, pool.z).s;
/** How far the wall stands out over its foot there, over the track, and how high its hanging ends are over that. */
const BRINK = 12.4;
const UNDER = 7.2;
/** From here to there along it the columns stand close and are seen from near by; to either side they are broader and fewer. */
const [NEAR_FROM, NEAR_TO] = [
  [330, 82],
  [338, 178],
].map(at => cliff.nearest(...HIGHLANDS_LIE.place(at)).s);

const brinkAt = s =>
  Math.max(0, (BRINK + 1.6) * Math.exp(-(((s - FALL) / 15) ** 2)) - 1.6 + (valueNoise(s / 5, 2, 7901) - 0.5) * 1.6);

/** The wall from `from` to `to` metres along the cliff, as highlands-columns.js wants to be told of it. */
function wallOf(from, to, more) {
  return {
    length: to - from,
    at(s) {
      const p = cliff.at(from + s);
      return { x: p.x, z: p.z, nx: -p.dz, nz: p.dx };
    },
    top: plateauAt,
    // What the ground is at its foot, not where it comes up behind.
    foot(x, z) {
      const { s } = cliff.nearest(x, z);
      const p = cliff.at(s);
      return terrainHeight(p.x - p.dz * 2.2, p.z + p.dx * 2.2);
    },
    wet: s => wetBeside(from + s - FALL),
    ...more,
  };
}

/** The turf over it: from the heads of the columns back to where the ground is as high as they are. */
function layBrow(faces) {
  const tones = ['#8e9b38', '#7d7a49', '#a3ab3d'].map(tone => new THREE.Color(tone));
  const [silt, stone] = [new THREE.Color('#6d7274'), new THREE.Color('#4b4749')];
  const across = [0, 2.2, 5, 9, 14, 20, 27];
  let before = null;
  for (let s = 8; s <= cliff.length - 8; s += 4) {
    const p = cliff.at(s);
    const bed = 1 - smoothstep(Math.abs(s - FALL), 3, 7);
    const row = across.map((back, k) => {
      const from = brinkAt(s) > 1 && k < 2 ? -brinkAt(s) * (1 - k * 0.5) : back;
      const [x, z] = [p.x + p.dz * from, p.z - p.dx * from];
      const low = k === 0 ? 1 : k === 1 ? 0.45 : 0;
      const y = Math.max(plateauAt(x, z) - low - bed * 0.7, k > 3 ? terrainHeight(x, z) + 0.12 : -Infinity);
      const color = tones[0]
        .clone()
        .lerp(tones[1], valueNoise(x / 9, z / 9, 7903))
        .lerp(tones[2], valueNoise(x / 5, z / 5, 7905) * 0.5);
      return { x, y, z, color: color.lerp(silt, bed).lerp(stone, low * 0.7) };
    });
    if (before)
      for (let k = 0; k < across.length - 1; k++) {
        const [a, b, c, d] = [before[k], row[k], row[k + 1], before[k + 1]];
        faces.quad(a, b, c, d, [a.color, b.color, c.color, d.color], { x: 0, y: 1, z: 0 });
      }
    before = row;
  }
}

export function* fallsSlices(kit) {
  const { obstacles } = kit;
  yield* kit.stand('basalt', function* (group) {
    const near = new THREE.Group();
    const [fine, far] = [new Faces(), new Faces()];
    for (const wall of [
      wallOf(NEAR_FROM, NEAR_TO, {
        brink: s => brinkAt(NEAR_FROM + s),
        under: (s, out) => UNDER + (out / BRINK) * 1.6,
        rows: 3,
        seed: 7,
      }),
      wallOf(6, NEAR_FROM, { rows: 2, size: 1.5, seed: 9 }),
      wallOf(NEAR_TO, cliff.length - 6, { rows: 2, size: 1.5, seed: 12 }),
    ]) {
      const columns = yield* layColumns(wall, fine);
      layFarColumns(wall, columns, far);
      yield 'basalt';
    }
    layBrow(fine);
    layBrow(far);
    const mesh = new THREE.Mesh(fine.geometry(), vertexColorMaterial);
    yield 'basalt';
    // What has come down lies along its foot, and in the hollow round the pool.
    const shape = fallenGeometry();
    const dummy = new THREE.Object3D();
    const pieces = fallenColumns(wallOf(NEAR_FROM - 20, NEAR_TO + 20, { seed: 5 }), {
      count: 90,
      reach: 27,
      clear: (x, z) =>
        HIGHLANDS.wayAt(x, z, 3.2) !== null ||
        Math.hypot(x - pool.x, z - pool.z) < pool.radius - 1 ||
        HIGHLANDS_LIE.rill.path.isNear(x, z, 4),
    });
    const heap = new THREE.InstancedMesh(shape, vertexColorMaterial, pieces.length);
    for (const [k, { x, z, long, turn, tip, size }] of pieces.entries()) {
      dummy.position.set(x, terrainHeight(x, z) - 0.15, z);
      dummy.rotation.set(0, turn, tip * 0.7);
      dummy.scale.set(long * 1.2, size, size);
      dummy.updateMatrix();
      heap.setMatrixAt(k, dummy.matrix);
      obstacles.push({ x, z, radius: 0.55 + long * 0.25 });
    }
    heap.computeBoundingSphere();
    for (const one of [mesh, heap]) {
      one.castShadow = true;
      one.receiveShadow = true;
      near.add(one);
    }
    mesh.name = 'columns';
    const skin = new THREE.Mesh(far.geometry(), vertexColorMaterial);
    skin.name = 'columns from afar';
    skin.receiveShadow = true;
    const lod = new THREE.LOD().addLevel(near, 0).addLevel(skin, 235);
    // How far off it is is told from here, so it has to be as high up as the ground.
    const high = terrainHeight(hollow.x, hollow.z);
    for (const one of [near, skin]) one.position.set(-hollow.x, -high, -hollow.z);
    lod.position.set(hollow.x, high, hollow.z);
    group.add(lod);
    for (let s = 6; s + 4 <= cliff.length - 6; s += 4) {
      const [p, q] = [cliff.at(s), cliff.at(s + 4)];
      if (HIGHLANDS.outside(p.x, p.z) < 12)
        obstacles.push({ ax: p.x + p.dz, az: p.z - p.dx, bx: q.x + q.dz, bz: q.z - q.dx, radius: 1.8 });
    }
    const s = WAY.path.nearest(...HIGHLANDS_LIE.place([342, 126])).s;
    return {
      occluders: [mesh],
      roofs: [
        roofAlong(WAY.path, {
          from: s - 15,
          to: s + 15,
          half: 7,
          floor: along => HIGHLANDS.levelOn(WAY, along),
          height: () => UNDER - 0.6,
        }),
      ],
    };
  });
  yield* kit.stand('fall', pourWater, { sight: 900 });
}

/** The strands the water comes down in: how far to the side of its middle each is, how wide, and how far in front of the main sheet. */
const STRANDS = [
  { u: -0.4, wide: 8.4, front: 0, thick: 1 },
  { u: -2.2, wide: 2.6, front: 0.6, thick: 0.85 },
  { u: 1.9, wide: 3, front: 0.75, thick: 0.9 },
  { u: -7.2, wide: 1.5, front: 0.1, thick: 0.7 },
  { u: 6.6, wide: 1.9, front: 0.1, thick: 0.75 },
];

/** How far all of the falling water has slid down by now. */
const fallen = { value: 0 };
/** One for every visit, as all that have a shader of their own are. */
const fallMaterial = new THREE.MeshLambertMaterial({
  vertexColors: true,
  emissive: '#8aa6b0',
  emissiveIntensity: 0.22,
  transparent: true,
  side: THREE.DoubleSide,
  depthWrite: false,
  forceSinglePass: true,
  name: 'highlands fall',
});
fallMaterial.onBeforeCompile = shader => {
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
        return mix(mix(dropAt(i), dropAt(i + vec2(1.0, 0.0)), f.x), mix(dropAt(i + vec2(0.0, 1.0)), dropAt(i + vec2(1.0, 1.0)), f.x), f.y);
      }`,
    )
    // As bright from behind it as from the front.
    .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float broad = drops(vec2(vFlow.x * 1.2, vFlow.y - fallen));
      float narrow = drops(vec2(vFlow.x * 3.4 + 7.0, vFlow.y * 1.8 - fallen * 1.8));
      float band = smoothstep(0.34, 0.8, broad * 0.55 + narrow * 0.45);
      diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.72, 0.87, 0.94), vec3(0.95, 0.985, 1.0), band);
      diffuseColor.a *= mix(0.55, 1.0, band);`,
    );
};

/** The water over the brink, the mist where it comes down and the bow in that. */
function pourWater(group) {
  const p = cliff.at(FALL);
  const lip = plateauAt(p.x - p.dz * BRINK, p.z + p.dx * BRINK) - 1.1;
  const drop = lip - pool.level;
  /** A place `u` metres along the wall and `out` metres from it. */
  const spot = (u, out) => [p.x - p.dz * out + p.dx * u, p.z + p.dx * out + p.dz * u];
  const PATH = [
    [BRINK - 5, 0.3],
    [BRINK - 0.4, 0.16],
    [BRINK + 0.7, -0.05 * drop],
    [BRINK + 1.4, -0.2 * drop],
    [BRINK + 1.9, -0.45 * drop],
    [BRINK + 2.3, -0.72 * drop],
    [BRINK + 2.5, -drop - 0.3],
  ];
  const [positions, colors, flows, index] = [[], [], [], []];
  const [white, blue] = [new THREE.Color('#f2f9fb'), new THREE.Color('#aed3e0')];
  const tone = new THREE.Color();
  for (const { u, wide, front, thick } of STRANDS) {
    const strips = Math.max(4, Math.round(wide / 0.5));
    const down = 16;
    const first = positions.length / 3;
    for (let k = 0; k <= down; k++) {
      const t = k / down;
      const f = clamp(t, 0, 0.9999) * (PATH.length - 1);
      const i0 = Math.floor(f);
      for (let i = 0; i <= strips; i++) {
        const across = i / strips - 0.5;
        // Its folds run all the way down, deeper the further it has come, and its edges wander.
        const fold = valueNoise(i * 0.75 + u * 3, k * 0.13, 7911) - 0.5;
        const spread =
          1 + 0.25 * smoothstep(t, 0.4, 1) + (valueNoise(Math.sign(across) * 9 + u, k * 0.7, 7913) - 0.5) * 0.16;
        const out =
          lerp(PATH[i0][0], PATH[i0 + 1][0], f - i0) +
          front * smoothstep(t, 0.3, 0.6) +
          fold * 0.6 * smoothstep(t, 0.25, 0.8);
        const [x, z] = spot(u + across * wide * spread, out);
        positions.push(x, lip + lerp(PATH[i0][1], PATH[i0 + 1][1], f - i0), z);
        tone.copy(blue).lerp(white, clamp(0.45 + fold * 1.5 + smoothstep(t, 0.3, 1) * 0.5, 0, 1));
        const edge = smoothstep(0.5 - Math.abs(across), 0, 0.3);
        const begins = front > 0.5 ? smoothstep(t, 0.3, 0.55) : 1;
        colors.push(tone.r, tone.g, tone.b, clamp(0.86 + fold * 0.4, 0.55, 1) * thick * edge * begins);
        flows.push(u + across * wide, Math.sqrt(Math.max(0, t - 0.25)) * 7 + t * 2 + front * 3);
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
  // Lit as one soft body of water, facing out and up.
  const facing = new THREE.Vector3(-p.dz * 0.55, 0.75, p.dx * 0.55).normalize();
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < normals.length; i += 3) facing.toArray(normals, i);
  sheet.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  const water = new THREE.Mesh(sheet, fallMaterial);
  water.name = 'falling water';
  water.renderOrder = 2;
  group.add(water);

  const mist = new THREE.InstancedMesh(
    softDisc(9),
    new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.32, depthWrite: false }),
    16,
  );
  mist.renderOrder = 4;
  const [mx, mz] = spot(0, BRINK + 3);
  mist.boundingSphere = new THREE.Sphere(new THREE.Vector3(mx, pool.level + 4, mz), 17);
  group.add(mist);
  // The bow stands in the mist while the sun is on it, from noon until it sets.
  const bow = rainbow();
  const [bx, bz] = spot(-1, BRINK + 5);
  bow.position.set(bx, pool.level - 2, bz);
  const [lx, lz] = spot(-14, BRINK + 60);
  bow.lookAt(lx, pool.level - 2, lz);
  bow.renderOrder = 5;
  group.add(bow);
  const dummy = new THREE.Object3D();
  let time = 0;
  return {
    update(dt, night) {
      time += dt;
      fallen.value = (time * 1.5) % 610;
      const light = 1 - night * 0.75;
      mist.material.color.setRGB(0.92 * light, 0.95 * light, 0.98 * light);
      for (let k = 0; k < mist.count; k++) {
        const t = (k / mist.count + time * 0.08) % 1;
        const u = ((k * 7.3) % 12) - 6;
        const out = BRINK + 2 + ((k * 3.1) % 4) + t * 5;
        dummy.position.set(
          p.x - p.dz * out + p.dx * u * (0.8 + t * 0.6),
          pool.level + 0.4 + t * 6,
          p.z + p.dx * out + p.dz * u * (0.8 + t * 0.6),
        );
        dummy.lookAt(haze.eye.x, haze.eye.y, haze.eye.z);
        dummy.scale.setScalar((1.8 + t * 5) * smoothstep(t, 0, 0.15) * (1 - smoothstep(t, 0.5, 1)) + 0.001);
        dummy.updateMatrix();
        mist.setMatrixAt(k, dummy.matrix);
      }
      mist.instanceMatrix.needsUpdate = true;
      const clear = 1 - smoothstep(haze.density, 0.0013, 0.0022);
      bow.material.opacity = 0.3 * clear * (1 - smoothstep(night, 0.02, 0.25));
      bow.visible = bow.material.opacity > 0.01;
    },
  };
}

/** Half a ring of the rainbow's colours, one running into the next, fading at its feet and its edges. */
function rainbow() {
  const tones = ['#a86ad0', '#5a7fe0', '#57c08a', '#e6dc62', '#eda24e', '#e0604e'].map(tone => new THREE.Color(tone));
  const [positions, colors, index] = [[], [], []];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const a = lerp(0.03, 0.97, i / steps) * Math.PI;
    for (const [k, { r, g, b }] of tones.entries()) {
      const radius = 10.8 + k * 0.38;
      positions.push(Math.cos(a) * radius, Math.sin(a) * radius, 0);
      colors.push(r, g, b, k === 0 || k === tones.length - 1 ? 0 : smoothstep(Math.sin(a), 0.08, 0.5));
      if (i && k) {
        const at = i * tones.length + k;
        index.push(at - tones.length - 1, at - 1, at - tones.length, at - tones.length, at - 1, at);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(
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
  mesh.name = 'bow';
  return mesh;
}
