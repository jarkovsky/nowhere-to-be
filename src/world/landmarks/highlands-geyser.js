// The geyser and the hot pools round it. A pool is a bowl of clear blue water, going down into the dark in its
// middle, with rims of pale crust round it one below the other, stained orange and ochre where the hot water
// runs over. The geyser's own goes through the same turn again and again (see geyserAt): it breathes, sinks,
// heaves itself up into a blue dome, bursts, and is drawn back with a sigh.
import * as THREE from 'three';
import { createRandom, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { vertexColorMaterial } from '../build.js';
import { HIGHLANDS_LIE } from '../highlands.js';
import { haze } from '../sight.js';
import { terrainHeight } from '../terrain.js';
import { Faces } from './highlands-faces.js';
import { softDisc } from './highlands-kit.js';

const CRUST = new THREE.Color('#d8cfbd');
const GREY = new THREE.Color('#aaa69c');
const ORANGE = new THREE.Color('#a8703f');
const OCHRE = new THREE.Color('#b99a5c');
const SHALLOW = new THREE.Color('#8fd8d4');
const WATER = new THREE.Color('#2f9fc0');
const SHAFT = new THREE.Color('#0d3f5c');
const UP = new THREE.Vector3(0, 1, 0);

/** How high the geyser throws, metres, and the seconds of its turn: from the first swell to the last drop falling. */
export const THROW = 26;
export const RISING = 2.7;
export const SPOUT = 7.5;

/** For how long the dome stands, seconds. */
export const DOME = 1.1;

/**
 * What the geyser is doing `t` seconds after its water began to heave, `strong` (0 to 1) being how good a one this is:
 * { level, dome, height, wide, steam }: how high its water stands in the bowl, how high the dome over it is, how high the
 * column is thrown and how wide it is at its foot, metres, and how thick the steam, 0 to 1. Before 0 it breathes.
 */
export function geyserAt(t, strong = 1) {
  if (t < 0) {
    const breath = Math.sin(t * 1.3) * 0.6 + Math.sin(t * 0.47 + 1) * 0.4;
    // Just before it goes, the water sinks out of the bowl.
    const sinking = smoothstep(t, -5, -0.6);
    return { level: breath * 0.07 - sinking * 0.28, dome: 0, height: 0, wide: 0, steam: 0.16 + 0.05 * breath };
  }
  const top = THROW * lerp(0.55, 1, strong);
  // The dome comes up, stands there blue and trembling for a whole second, and bursts.
  const swell = smoothstep(t, 0, RISING - DOME - 0.3) * (1 - smoothstep(t, RISING - 0.3, RISING));
  const since = t - RISING;
  let height = 0;
  if (since > 0 && since < SPOUT) {
    // One great throw that is up in a second, and two or three lesser ones on its way down.
    const throwOf = (start, long, high) => {
      const u = (since - start) / long;
      return u > 0 && u < 1 ? high * (1 - (2 * Math.min(1, u * 0.86 + 0.07) - 1) ** 2) ** 0.8 : 0;
    };
    height = Math.max(throwOf(-0.15, 4.4, top), throwOf(1.9, 3.4, top * 0.62), throwOf(3.9, 2.9, top * 0.34));
  }
  const spent = smoothstep(since, 0.4, SPOUT * 0.7);
  return {
    level:
      since < 0
        ? lerp(-0.28, 0.1, smoothstep(t, 0, RISING))
        : lerp(0.1, -0.75, spent) * (1 - smoothstep(since, SPOUT, SPOUT + 14)),
    dome: swell * 1.5,
    height,
    wide: height > 0 ? 1.5 + 0.045 * height : 0,
    steam:
      since < 0
        ? 0.2 + swell * 0.2
        : Math.max(0.16, smoothstep(since, 0, 1) * (1 - smoothstep(since, SPOUT * 0.8, SPOUT + 16))),
  };
}

/** The dome of water just before it bursts: one metre high and one across from its middle, to be scaled, smooth and blue. */
export function domeGeometry() {
  const geometry = new THREE.SphereGeometry(1, 18, 7, 0, Math.PI * 2, 0, Math.PI / 2);
  const { position } = geometry.attributes;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++)
    WATER.clone()
      .lerp(SHALLOW, position.getY(i) ** 2)
      .toArray(colors, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.deleteAttribute('uv');
  return geometry;
}

/**
 * The clear water in the middle of the throw: one metre high, to be stretched, three sheets through each other and a ragged tube round
 * them, open at the top. Each corner has { flow }: how far round and how far up it is, for the shader that tears it to shreds.
 */
export function jetGeometry() {
  const [positions, flows, index] = [[], [], []];
  const [sides, levels] = [10, 9];
  for (let ring = 0; ring < 2; ring++) {
    const first = positions.length / 3;
    for (let k = 0; k <= levels; k++) {
      const t = k / levels;
      const wide = (ring ? 0.5 : 1) * (0.62 + 0.38 * Math.sin(Math.min(1, t * 1.25) * Math.PI) + 0.25 * t);
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * Math.PI * 2 + ring;
        const r = wide * (0.8 + 0.4 * valueNoise(Math.cos(a) * 2 + ring * 5, Math.sin(a) * 2 + t * 3, 7907));
        positions.push(Math.cos(a) * r, t * (ring ? 1 : 0.82), Math.sin(a) * r);
        flows.push((i / sides) * 9 + ring * 4.5, t);
      }
    }
    for (let k = 0; k < levels; k++)
      for (let i = 0; i < sides; i++) {
        const a = first + k * (sides + 1) + i;
        index.push(a, a + sides + 1, a + 1, a + 1, a + sides + 1, a + sides + 2);
      }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('flow', new THREE.Float32BufferAttribute(flows, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * The crust of a pool `radius` metres across from its middle to the water's edge, its middle at (0, 0) with the ground at 0: { crust, water }.
 * `runs` is the direction, in radians, that it spills over in, and `steps` how many rims it has. The crust stands `rise` high. The
 * water is a sheet 5 cm under the innermost rim, with its depth painted on it.
 */
export function poolGeometry({ radius, seed = 1, runs = 0, steps = 3, rise = 0.34 }) {
  const sides = Math.max(16, Math.round(radius * 7));
  const [crust, water] = [new Faces(), new Faces()];
  const edge = a => 1 + (valueNoise(Math.cos(a) * 1.4 + seed * 3.1, Math.sin(a) * 1.4, seed) - 0.5) * 0.42;
  /** How far this side of the pool is from the one it runs over on, 1 there and 0 away from it. */
  const spill = a => smoothstep(Math.cos(a - runs), 0.35, 0.95);
  // From the water outwards: up on to the rim, level, and down a step, and so on to the ground.
  const profile = [
    [0.9, -0.3],
    [1, 0],
    [1.07, 0.02],
  ];
  for (let k = 1; k <= steps; k++) {
    const [out, down] = [1.07 + (k / steps) * 0.85, -(k / steps)];
    profile.push([out - 0.2, down + 1 / steps - 0.1], [out - 0.16, down + 0.12], [out, down + 0.05]);
  }
  profile.push([2.1, -1.35]);
  const ring = ([out, up], k) =>
    Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2;
      const over = spill(a);
      const wobble = k > 2 ? 1 + (valueNoise(Math.cos(a) * 2.6 + k, Math.sin(a) * 2.6, seed + 3) - 0.5) * 0.16 : 1;
      const r = radius * edge(a) * (1 + (out - 1) * (1 + over * 0.9)) * wobble;
      const y = rise * (1 + up) + (k > 2 && k < profile.length - 1 ? (valueNoise(a * 5, k, seed + 4) - 0.5) * 0.05 : 0);
      const color = CRUST.clone().lerp(GREY, smoothstep(-up, 0.2, 1) * 0.75);
      // The hot water that runs over leaves its colours in threads, brown and ochre, with the pale crust between.
      const thread = valueNoise(a * radius * 2.6, k * 0.4, seed + 6);
      color.lerp(
        thread > 0.5 ? ORANGE : OCHRE,
        over * smoothstep(out, 1.02, 1.2) * smoothstep(Math.abs(thread - 0.5), 0.03, 0.2) * 0.75,
      );
      if (k === 0) color.lerp(SHALLOW, 0.6);
      return { x: Math.cos(a) * r, y, z: Math.sin(a) * r, color };
    });
  const rings = profile.map(ring);
  for (let k = 0; k < rings.length - 1; k++) {
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const [a, b, c, d] = [rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]];
      const out = k ? { x: a.x * 0.2, y: 1, z: a.z * 0.2 } : { x: -a.x, y: 1, z: -a.z };
      crust.quad(a, b, c, d, [a.color, b.color, c.color, d.color], out);
    }
  }
  const surface = rise - 0.05;
  const depths = [
    [0.99, SHALLOW],
    [0.72, WATER],
    [0.36, SHAFT.clone().lerp(WATER, 0.35)],
  ];
  const sheet = depths.map(([r, color]) =>
    Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2;
      return { x: Math.cos(a) * radius * edge(a) * r, y: surface, z: Math.sin(a) * radius * edge(a) * r, color };
    }),
  );
  const middle = { x: 0, y: surface, z: 0 };
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    for (let k = 0; k < 2; k++) {
      const [a, b, c, d] = [sheet[k][i], sheet[k][j], sheet[k + 1][j], sheet[k + 1][i]];
      water.quad(a, b, c, d, [a.color, b.color, c.color, d.color], UP);
    }
    const [a, b] = [sheet[2][i], sheet[2][j]];
    water.triangle(a, b, middle, [a.color, b.color, SHAFT], UP);
  }
  return { crust: crust.geometry(38), water: water.geometry() };
}

/** How far the water of the throw has run up it, metres, and how high it stands. */
const jet = { run: { value: 0 }, high: { value: 1 } };
/** One for every visit, as all that have a shader of their own are. */
const jetMaterial = new THREE.MeshLambertMaterial({
  color: '#d3e9f0',
  emissive: '#7fa3ae',
  emissiveIntensity: 0.3,
  transparent: true,
  side: THREE.DoubleSide,
  depthWrite: false,
  forceSinglePass: true,
  name: 'geyser water',
});
jetMaterial.onBeforeCompile = shader => {
  Object.assign(shader.uniforms, { jetRun: jet.run, jetHigh: jet.high });
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec2 flow;\nvarying vec2 vFlow;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlow = flow;');
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      uniform float jetRun;
      uniform float jetHigh;
      varying vec2 vFlow;
      float bitAt(vec2 p) { return fract(sin(dot(mod(p, 61.0), vec2(12.9898, 78.233))) * 4375.5453); }
      float bits(vec2 p) {
        vec2 i = floor(p);
        vec2 f = smoothstep(0.0, 1.0, p - i);
        return mix(mix(bitAt(i), bitAt(i + vec2(1.0, 0.0)), f.x), mix(bitAt(i + vec2(0.0, 1.0)), bitAt(i + vec2(1.0, 1.0)), f.x), f.y);
      }`,
    )
    .replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal = normalize(vec3(0.0, 0.8, 0.6));',
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float up = vFlow.y * jetHigh * 0.42 - jetRun;
      float torn = bits(vec2(vFlow.x, up)) * 0.6 + bits(vec2(vFlow.x * 2.7 + 5.0, up * 2.1)) * 0.4;
      // Clear and whole low down, all shreds and froth further up, and gone in points at the top.
      float holds = smoothstep(0.12 + vFlow.y * 0.62, 0.42 + vFlow.y * 0.58, torn);
      diffuseColor.rgb = mix(vec3(0.33, 0.6, 0.68), vec3(0.95, 0.98, 0.99), smoothstep(0.35, 0.75, torn + vFlow.y * 0.35));
      diffuseColor.a *= holds * mix(0.62, 0.8, vFlow.y) * (1.0 - smoothstep(0.86, 1.0, vFlow.y));`,
    );
};

/** The pools round the geyser, in metres from it: they lie downhill of each other, each running over towards the next. */
const POOLS = [
  { x: 0, z: 0, radius: 3.1, runs: 2.4, steps: 4, rise: 0.5, seed: 3 },
  { x: -13, z: 8, radius: 4.4, runs: 2.9, steps: 4, rise: 0.42, seed: 7 },
  { x: -4, z: 17, radius: 2.4, runs: 1.7, steps: 3, rise: 0.34, seed: 12 },
  { x: 12, z: 11, radius: 1.7, runs: 0.9, steps: 3, rise: 0.3, seed: 17 },
  { x: 8, z: -13, radius: 2.8, runs: 5.4, steps: 3, rise: 0.36, seed: 21 },
];
/** Which way the wind blows the steam: out over the plain, as [x, z]. */
const WIND = [-0.86, 0.5];
const DROPS = 130;
const PUFFS = 26;
/** Between one throw and the next, seconds, at the least, and how much more it can be. */
const EVERY = [125, 55];

/** The geyser with its pools, in the group of its stand. `solids` is given the rims that no car drives over. */
export function* buildGeyser(group, solids) {
  const { geyser } = HIGHLANDS_LIE;
  const [crusts, waters] = [[], []];
  for (const { x, z, ...pool } of POOLS) {
    const [px, pz] = [geyser.x + x, geyser.z + z];
    const { crust, water } = poolGeometry(pool);
    const level = Math.min(
      ...[0, 1, 2, 3].map(k =>
        terrainHeight(px + Math.cos(k * 1.57) * pool.radius, pz + Math.sin(k * 1.57) * pool.radius),
      ),
    );
    for (const [list, geometry] of [
      [crusts, crust],
      [waters, water],
    ]) {
      const mesh = new THREE.Mesh(geometry, vertexColorMaterial);
      mesh.position.set(px, level + 0.12, pz);
      mesh.receiveShadow = true;
      group.add(mesh);
      list.push(mesh);
    }
    solids.push({ x: px, z: pz, radius: pool.radius * 1.15 });
    yield 'geyser';
  }
  const [sheet] = waters;
  const base = sheet.position.y;
  const surface = base + POOLS[0].rise - 0.05;
  const dome = new THREE.Mesh(
    domeGeometry(),
    new THREE.MeshLambertMaterial({
      vertexColors: true,
      emissive: '#1d6f8c',
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.9,
    }),
  );
  dome.position.set(geyser.x, surface, geyser.z);
  const column = new THREE.Mesh(jetGeometry(), jetMaterial);
  column.position.set(geyser.x, surface - 0.4, geyser.z);
  column.renderOrder = 3;
  const white = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
  const spray = new THREE.InstancedMesh(softDisc(6), white(), DROPS);
  const steam = new THREE.InstancedMesh(softDisc(9), white(), PUFFS);
  spray.boundingSphere = new THREE.Sphere(new THREE.Vector3(geyser.x, surface + THROW / 2, geyser.z), THROW);
  steam.boundingSphere = new THREE.Sphere(
    new THREE.Vector3(geyser.x + WIND[0] * 14, surface + 16, geyser.z + WIND[1] * 14),
    38,
  );
  spray.renderOrder = 4;
  steam.renderOrder = 5;
  for (const one of [dome, column, spray]) one.visible = false;
  group.add(dome, column, spray, steam);
  yield 'geyser';

  const random = createRandom(977);
  // What each drop is thrown with: when, how hard, which way out and how big.
  const drops = Array.from({ length: DROPS }, (_, k) => ({
    start: ((k + random()) / DROPS) * 4.6,
    hard: 0.62 + random() * 0.4,
    way: random() * Math.PI * 2,
    out: random() ** 1.4 * 0.13 + 0.01,
    size: 0.7 + random() * 1.1,
  }));
  const dummy = new THREE.Object3D();
  let time = 0;
  let next = 40;
  let strong = 0.9;
  let turns = 0;
  let waited = false;
  return {
    /** How long until its water begins to heave, seconds, and how to have it do so. */
    get next() {
      return next;
    },
    set next(seconds) {
      next = seconds;
    },
    update(dt, night, player) {
      time += dt;
      next -= dt;
      if (next < -(RISING + SPOUT + 22)) {
        turns++;
        next = EVERY[0] + EVERY[1] * valueNoise(turns * 1.7, 3, 7919);
        strong = 0.55 + 0.45 * valueNoise(turns * 2.3, 9, 7921);
      }
      // Whoever comes to look at it for the first time does not wait long.
      if (!waited && player && Math.hypot(player.x - geyser.x, player.z - geyser.z) < 70) {
        waited = true;
        if (next > 14) next = 14;
      }
      const t = -next;
      const now = geyserAt(t, strong);
      sheet.position.y = base + now.level;
      const light = 1 - night * 0.74;
      dome.visible = now.dome > 0.01;
      if (dome.visible) {
        const tremble = 1 + 0.025 * Math.sin(time * 23) + 0.02 * Math.sin(time * 37);
        dome.scale.set(
          POOLS[0].radius * (0.62 + 0.13 * now.dome) * tremble,
          now.dome * 1.25 * tremble,
          (POOLS[0].radius * (0.62 + 0.13 * now.dome)) / tremble,
        );
        dome.position.y = surface + now.level - 0.03;
      }
      const since = t - RISING;
      column.visible = now.height > 0.4;
      if (column.visible) {
        column.scale.set(now.wide, now.height * 0.94, now.wide);
        jet.high.value = now.height;
        jet.run.value = since * 7;
      }
      spray.visible = since > 0 && since < SPOUT + 2.5;
      if (spray.visible) {
        spray.material.color.setRGB(0.95 * light, 0.98 * light, light);
        spray.material.opacity = 0.62;
        for (const [k, { start, hard, way, out, size }] of drops.entries()) {
          const flown = since - start;
          // Later ones are thrown less high, as the column sinks.
          const speed = Math.sqrt(2 * 9.8 * THROW * lerp(0.55, 1, strong)) * hard * lerp(1.02, 0.5, start / 4.6);
          const y = speed * flown - 4.9 * flown * flown;
          if (flown < 0 || y < -0.5) dummy.scale.setScalar(0.0001);
          else {
            const away = speed * out * flown;
            const drift = 0.09 * flown * flown * 4;
            dummy.position.set(
              geyser.x + Math.cos(way) * away + WIND[0] * drift,
              surface + y,
              geyser.z + Math.sin(way) * away + WIND[1] * drift,
            );
            dummy.lookAt(haze.eye.x, dummy.position.y, haze.eye.z);
            const rises = Math.abs(speed - 9.8 * flown) / 22;
            const grown = size * (0.55 + flown * 0.42);
            dummy.scale.set(grown, grown * (1 + rises * 2.4), grown);
          }
          dummy.updateMatrix();
          spray.setMatrixAt(k, dummy.matrix);
        }
        spray.instanceMatrix.needsUpdate = true;
      }
      // Steam: a little of it always, off every pool, and a great cloud after the water, leaning over with the wind as it goes up.
      steam.material.color.setRGB(0.94 * light, 0.96 * light, 0.98 * light);
      steam.material.opacity = lerp(0.2, 0.5, now.steam);
      const tall = lerp(5, 30, Math.max(0, now.steam - 0.16) / 0.84);
      for (let k = 0; k < PUFFS; k++) {
        const idle = k % 3 === 0;
        const pool = idle ? POOLS[(k / 3) % POOLS.length] : POOLS[0];
        const age = (k * 0.618 + time * (idle ? 0.11 : 0.075)) % 1;
        const up = (idle ? 4.5 : tall) * age;
        const lean = up * 0.35 + up * up * 0.018;
        const sway = Math.sin(k * 2.3 + time * 0.6) * (0.4 + up * 0.09);
        dummy.position.set(
          geyser.x + pool.x + WIND[0] * lean + sway,
          surface + 0.3 + up,
          geyser.z + pool.z + WIND[1] * lean + sway * 0.6,
        );
        dummy.lookAt(haze.eye.x, haze.eye.y, haze.eye.z);
        const size = idle ? pool.radius * 0.5 + up * 0.35 : 1.4 + up * 0.3;
        dummy.scale.setScalar(size * smoothstep(age, 0, 0.12) * (1 - smoothstep(age, 0.55, 1)) + 0.0001);
        dummy.updateMatrix();
        steam.setMatrixAt(k, dummy.matrix);
      }
      steam.instanceMatrix.needsUpdate = true;
    },
  };
}
