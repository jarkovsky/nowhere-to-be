// The highlands' weather: squalls of fine snow that blow over and are gone again, some of them seen from afar as grey curtains
// trailing over the coloured hills, and on clear nights the northern lights over the ice, which the lagoon
// mirrors (see highlands-water.js).
import * as THREE from 'three';
import { clamp, createRandom, smoothstep, valueNoise } from '../../core/math.js';
import { auroraLook, createAurora } from '../aurora.js';
import { HIGHLANDS, HIGHLANDS_LIE } from '../highlands.js';
import { haze } from '../sight.js';
import { terrainHeight } from '../terrain.js';
import { LIGHTS } from './highlands-kit.js';

const { place, iceAt, overCliff } = HIGHLANDS_LIE;
const MIDDLE = { x: HIGHLANDS.x, z: HIGHLANDS.z };

/** What the lights are drawn with, kept from one visit to the next. */
let lights = null;
/** They are made for a coast: here they hang over a plain that lies high, and stand taller and brighter, over the ice and the mountains. */
const SKY = { up: 150, tall: 1.5, bright: 1.9 };
/**
 * The parts of aurora.js's shader that are different here: a leafier green with the violet along the top, and rays of
 * every width and strength, in loose bunches with quiet stretches between them, where a coast has them all alike.
 */
const SOFTER = [
  ['vec3(0.22, 0.95, 0.52)', `vec3(${LIGHTS.green})`],
  ['vec3(0.55, 0.38, 0.95)', `vec3(${LIGHTS.violet})`],
  ['smoothstep(0.25, 0.9, v)', 'smoothstep(0.3, 0.8, v)'],
  [
    'sin(vUv.x * 160.0 + sin(vUv.x * 17.0 + time * 0.2 + seed) * 4.0 + v * 3.0)',
    `(0.6 * sin(vUv.x * 57.0 + sin(vUv.x * 13.0 + time * 0.06 + seed) * 4.5 + v * 1.5)
      + 0.4 * sin(vUv.x * 141.0 - time * 0.05 + sin(vUv.x * 29.0 + seed) * 3.5 + v * 2.0))
      * smoothstep(-0.7, 0.8, sin(vUv.x * 21.0 + seed * 2.3 - time * 0.04))`,
  ],
  ['* bright * edge', `* bright * ${LIGHTS.strength('vUv.x', 'time')} * edge`],
];

function softerLook() {
  const look = auroraLook();
  for (const material of look.materials)
    for (const [was, is] of SOFTER) {
      if (!material.fragmentShader.includes(was)) throw new Error(`the northern lights have no ${was} any more`);
      material.fragmentShader = material.fragmentShader.replace(was, is);
    }
  return look;
}

/** The northern lights: over the glacier here, for whoever stands at the lagoon or by the tent. */
export function buildAurora(group) {
  const sky = new THREE.Group();
  sky.position.y = SKY.up;
  sky.scale.y = SKY.tall;
  group.add(sky);
  const aurora = createAurora(sky, (lights ??= softerLook()));
  aurora.update(0, MIDDLE, 1, LIGHTS.turn);
  let time = 0;
  return {
    update(dt, night) {
      time += dt;
      const clear = 1 - smoothstep(haze.density, 0.0013, 0.0024);
      const amount = smoothstep(night, 0.45, 0.85) * clear;
      aurora.update(time, haze.eye, amount * SKY.bright, LIGHTS.turn);
      LIGHTS.time.value = time;
      LIGHTS.amount.value = amount;
    },
  };
}

// --- The squalls --------------------------------------------------------------------------

/** One squall comes over in every so many seconds, and lasts so long. */
const EVERY = 170;
const LASTS = 42;
/** The box of air round the camera that the flakes are in, metres, and which way they are blown in a second. */
const [WIDE, HIGH] = [44, 18];
const WIND = new THREE.Vector3(5.2, -1.9, 3.4);

/** How hard it snows, 0 to 1, `time` seconds in: none for a long while, and then a squall that comes and goes in gusts. */
export function squallAt(time) {
  const t = time % EVERY;
  const over = smoothstep(t, EVERY - LASTS, EVERY - LASTS + 9) * (1 - smoothstep(t, EVERY - 12, EVERY));
  return over * (0.7 + 0.3 * valueNoise(time * 0.35, 1, 7583));
}

const flakes = { eye: { value: new THREE.Vector3() }, blown: { value: new THREE.Vector3() }, amount: { value: 0 } };
/** One for every visit, as all that have a shader of their own are. */
const flakeMaterial = new THREE.PointsMaterial({
  color: '#f4f7fa',
  size: 0.095,
  transparent: true,
  opacity: 0.85,
  depthWrite: false,
  name: 'highlands snow',
});
flakeMaterial.onBeforeCompile = shader => {
  shader.uniforms.flakeEye = flakes.eye;
  shader.uniforms.flakeBlown = flakes.blown;
  shader.uniforms.flakeAmount = flakes.amount;
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      '#include <common>\nuniform vec3 flakeEye;\nuniform vec3 flakeBlown;\nuniform float flakeAmount;\nattribute vec2 flake;',
    )
    .replace(
      '#include <begin_vertex>',
      `vec3 box = vec3(${WIDE.toFixed(1)}, ${HIGH.toFixed(1)}, ${WIDE.toFixed(1)});
      vec3 swirl = vec3(sin(flakeBlown.x * 0.3 + flake.x * 40.0), sin(flakeBlown.x * 0.23 + flake.x * 71.0) * 0.4, cos(flakeBlown.x * 0.27 + flake.x * 53.0)) * 0.9;
      vec3 transformed = flakeEye + mod(position * box + flakeBlown * (0.8 + 0.4 * flake.y) + swirl - flakeEye, box) - box * 0.5;`,
    )
    // One after another they are let into the picture as it snows harder, and none right before the camera.
    .replace(
      '#include <fog_vertex>',
      `#include <fog_vertex>
      gl_PointSize *= step(flake.x, flakeAmount) * (0.6 + 0.8 * flake.y) * smoothstep(1.2, 3.0, -mvPosition.z);`,
    );
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <clipping_planes_fragment>',
    '#include <clipping_planes_fragment>\nif (length(gl_PointCoord - 0.5) > 0.5) discard;',
  );
};

/** A curtain of falling snow as it is seen from far off: thick under its cloud and gone before it is down, in slanting strands. */
function curtainGeometry(seed) {
  const [across, up] = [14, 5];
  const [positions, colors, index] = [[], [], []];
  for (let j = 0; j <= up; j++)
    for (let i = 0; i <= across; i++) {
      const [u, v] = [i / across, j / up];
      positions.push((u - 0.5) * 230 + (1 - v) * 42, v * 120, 0);
      const strands = 0.35 + 0.65 * valueNoise(u * 9, seed, 7589);
      const edges = Math.sin(u * Math.PI) ** 0.8;
      colors.push(1, 1, 1, strands * edges * smoothstep(v, 0.02, 0.45) * (1 - smoothstep(v, 0.62, 1)));
    }
  for (let j = 0; j < up; j++)
    for (let i = 0; i < across; i++) {
      const a = j * (across + 1) + i;
      index.push(a, a + 1, a + across + 1, a + 1, a + across + 2, a + across + 1);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setIndex(index);
  return geometry;
}

export function buildSqualls(group) {
  const COUNT = 1500;
  const random = createRandom(7577);
  const [places, own] = [new Float32Array(COUNT * 3), new Float32Array(COUNT * 2)];
  for (let i = 0; i < places.length; i++) places[i] = random();
  for (let i = 0; i < own.length; i++) own[i] = random();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(places, 3));
  geometry.setAttribute('flake', new THREE.BufferAttribute(own, 2));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(MIDDLE.x, 0, MIDDLE.z), 600);
  const snow = new THREE.Points(geometry, flakeMaterial);
  snow.frustumCulled = false;
  snow.visible = false;
  group.add(snow);

  const curtains = [
    { x: 250, z: -330, way: 1 },
    { x: 60, z: -420, way: -1 },
  ].map(({ x, z, way }, k) => {
    const material = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
    });
    const mesh = new THREE.Mesh(curtainGeometry(k * 3 + 1), material);
    const [px, pz] = place([x, z]);
    mesh.position.set(px, terrainHeight(px, pz) - 6, pz);
    mesh.visible = false;
    group.add(mesh);
    return { mesh, material, px, pz, way };
  });
  let time = 40;
  return {
    /** For looking at one, and for the tests: how far on in the round of them it is, seconds. */
    set time(seconds) {
      time = seconds;
    },
    getState: () => ({ snows: flakes.amount.value }),
    update(dt, night) {
      time += dt;
      const { eye } = haze;
      const clear = 1 - smoothstep(haze.density, 0.0016, 0.0028);
      // Over the shoulder a little of it is always on the wind. None falls in the ice, nor under the brink of the fall.
      const high = 0.3 * smoothstep(eye.z - MIDDLE.z, 330, 385) * smoothstep(HIGHLANDS.outside(eye.x, eye.z), 200, 90);
      const near = 1 - smoothstep(HIGHLANDS.outside(eye.x, eye.z), 90, 160);
      const covered = Math.max(iceAt(eye.x, eye.z), smoothstep(overCliff(eye.x, eye.z), -16, -9));
      const amount = Math.max(squallAt(time) * near, high) * clear * (1 - covered);
      flakes.amount.value = amount;
      snow.visible = amount > 0.01;
      const light = 1 - night * 0.7;
      if (snow.visible) {
        flakes.eye.value.set(eye.x, eye.y, eye.z);
        flakes.blown.value.set(WIND.x * time, WIND.y * time, WIND.z * time);
        flakeMaterial.color.setRGB(0.9 * light, 0.93 * light, 0.97 * light);
      }
      curtains.forEach(({ mesh, material, px, pz, way }, k) => {
        // They come over the hills while there is none down here, first one and then the other.
        const t = (time / EVERY + k * 0.45) % 1;
        const [x, z] = [px + (t - 0.4) * 260 * way, pz + Math.sin(t * 5) * 26];
        const away = Math.hypot(eye.x - x, eye.z - z);
        const shown = smoothstep(t, 0.1, 0.25) * (1 - smoothstep(t, 0.55, 0.75)) * smoothstep(away, 150, 260) * clear;
        mesh.visible = shown > 0.01;
        if (!mesh.visible) return;
        mesh.position.x = x;
        mesh.position.z = z;
        mesh.rotation.y = Math.atan2(eye.x - x, eye.z - z);
        material.opacity = clamp(shown, 0, 1) * 0.5;
        material.color.setRGB(0.78 * light, 0.82 * light, 0.87 * light);
      });
    },
  };
}
