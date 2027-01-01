// The white range that stands far beyond the northwoods, from the west round by the north to the east:
// peaks of rock and snow, softly rounded as the world's own mountains are, out past the end of the land's own ground, too far off to
// ever be reached. It is one mesh, with the sides that face away left out. The same peaks are painted
// once into a small picture of the skyline, which the land's still water mirrors (see
// northwoods-water.js), and over them on a clear night hang the northern lights.
import * as THREE from 'three';
import { fractalNoise, smoothstep, valueNoise } from '../../core/math.js';
import { auroraLook, createAurora } from '../aurora.js';
import { haze } from '../sight.js';

/** The middle the range stands round, and how far out from it it begins and ends. */
export const ROUND = { x: 800, z: -2560, from: 640, to: 1230 };
/** Between these angles from due east round towards the south, in degrees: from the south-west by way of the north to the south-east. */
const ARC = { from: 146, to: 394 };

/** Each peak: which way it lies, in degrees as for ARC, how far off, and how high it stands. */
const PEAKS = [
  [150, 960, 236],
  [160, 860, 204],
  [169, 1040, 258],
  [178, 900, 205],
  [190, 1020, 240],
  [199, 870, 205],
  [208, 1040, 262],
  [216, 900, 222],
  [225, 1060, 268],
  [232, 880, 200],
  [241, 1000, 272],
  [249, 890, 232],
  [257, 1080, 318],
  [262, 930, 246],
  [270, 1060, 290],
  [277, 900, 214],
  [284, 1010, 352],
  [291, 920, 262],
  [299, 1070, 296],
  [306, 880, 210],
  [314, 1000, 264],
  [322, 900, 216],
  [331, 1040, 282],
  [339, 880, 206],
  [347, 1010, 252],
  [356, 900, 208],
  [365, 1010, 236],
  [375, 890, 214],
  [386, 1000, 246],
].map(([degrees, away, height], k) => {
  const a = (degrees * Math.PI) / 180;
  return {
    x: ROUND.x + Math.cos(a) * away,
    z: ROUND.z + Math.sin(a) * away,
    height: height * 0.9,
    reach: 150 + height * 0.62,
    ribs: 3 + (k % 3),
    turn: k * 1.7,
  };
});

/** How high the range stands at a point. */
function rangeHeight(x, z) {
  let h = 66 + 40 * fractalNoise(x / 130, z / 130, 2, 7501);
  for (const { x: px, z: pz, height, reach, ribs, turn } of PEAKS) {
    const [dx, dz] = [x - px, z - pz];
    const from = Math.hypot(dx, dz);
    // Ribs run down from each top, so it falls faster between them.
    const rib = 1 + 0.2 * Math.cos(Math.atan2(dz, dx) * ribs + turn);
    const t = 1 - (from * rib) / reach;
    if (t > 0) h = Math.max(h, 62 + height * t ** 1.32);
  }
  // Spurs and gullies down their sides, sharp along their tops, and more of them the higher it is.
  const spur = 1 - Math.abs(fractalNoise(x / 84 + 3.1, z / 84 + 7.7, 3, 7509) * 2 - 1) * 2;
  const high = smoothstep(h, 80, 170);
  return h + (valueNoise(x / 58, z / 58, 7507) - 0.5) * 20 + spur * (8 + 26 * high) - 12 * high;
}

const SNOW = new THREE.Color('#e9f1fb');
const SHADE = new THREE.Color('#d9e6f6');
const ROCK = new THREE.Color('#737a92');
const FOOT = new THREE.Color('#8d9593');

/** The colour of the range at height `y`, facing as far up as `up`, into `out`; `chance` tells one place from the next. */
function facetColor(y, up, chance, out) {
  const snow = smoothstep(y + chance * 34, 116, 152) * smoothstep(up + chance * 0.14, 0.66, 0.8);
  out
    .copy(FOOT)
    .lerp(ROCK, smoothstep(y, 100, 150))
    .multiplyScalar(0.9 + chance * 0.2);
  return out.lerp(SHADE, 0.06 + 0.94 * snow).lerp(SNOW, snow * (0.3 + 0.7 * chance));
}

/** How many lines the range is laid in round the land and out from it: closest at the front, where its shape shows most. */
const ACROSS = 320;
const OUT = 30;

/** The range as one mesh, a slice of it at a time. */
export function* rangeSlices(group) {
  const corners = (ACROSS + 1) * (OUT + 1);
  const [positions, normals, colors] = [0, 0, 0].map(() => new Float32Array(corners * 3));
  const tone = new THREE.Color();
  const facing = new THREE.Vector3();
  const hidden = new Uint8Array(corners);
  for (let i = 0; i <= ACROSS; i++) {
    for (let j = 0; j <= OUT; j++) {
      const a = ((ARC.from + ((ARC.to - ARC.from) * i) / ACROSS) * Math.PI) / 180;
      const r = ROUND.from + (ROUND.to - ROUND.from) * (j / OUT) ** 1.12;
      const [x, z] = [ROUND.x + Math.cos(a) * r, ROUND.z + Math.sin(a) * r];
      const h = rangeHeight(x, z);
      const k = i * (OUT + 1) + j;
      positions.set([x, j === 0 ? 40 : h, z], k * 3);
      // Over a stretch about as long as the mesh is fine, so that each slope is lit as one.
      facing.set(rangeHeight(x - 9, z) - rangeHeight(x + 9, z), 18, rangeHeight(x, z - 9) - rangeHeight(x, z + 9));
      facing.normalize().toArray(normals, k * 3);
      // The snow lies in fields and gullies, with ribs of rock between them.
      const chance = fractalNoise(x / 52, z / 52, 3, 7511) * 1.3 - 0.15;
      facetColor(h, facing.y, Math.min(1, Math.max(0, chance)), tone).toArray(colors, k * 3);
      // What faces away from everywhere the car can be is never seen.
      hidden[k] = facing.x * Math.cos(a) + facing.z * Math.sin(a) - facing.y * 0.05 > 0.42 ? 1 : 0;
    }
    if (i % 6 === 5) yield 'range';
    yield 'range';
  }
  const faces = [];
  for (let i = 0; i < ACROSS; i++) {
    for (let j = 0; j < OUT; j++) {
      const a = i * (OUT + 1) + j;
      const [b, c, d] = [a + 1, a + OUT + 1, a + OUT + 2];
      if (hidden[a] && hidden[b] && hidden[c] && hidden[d]) continue;
      // Split along the way that bends less, so the ridges run clean.
      const y = k => positions[k * 3 + 1];
      if (Math.abs(y(b) - y(c)) < Math.abs(y(a) - y(d))) faces.push(a, c, b, c, d, b);
      else faces.push(a, c, d, a, d, b);
    }
    yield 'range';
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(faces);
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, clearAir());
  mesh.name = 'range';
  group.add(mesh);
  yield 'range';
}

/**
 * The range's material. In clear weather it stands out of the haze more than its distance would let it,
 * as mountains do in cold air; in rain and snow it is lost in it like anything else.
 */
function clearAir() {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, name: 'range' });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <fog_fragment>',
      /* glsl */ `
      vec3 inClearAir = gl_FragColor.rgb;
      #include <fog_fragment>
      // More of it towards the tops than down in the haze at their feet.
      float above = smoothstep( 0.0, 190.0, cameraPosition.y + vFogOffset.y - 96.0 );
      gl_FragColor.rgb = mix( gl_FragColor.rgb, inClearAir, ( 0.05 + 0.3 * above ) * ( 1.0 - smoothstep( 0.0026, 0.004, fogDensity ) ) );
      `,
    );
  };
  return material;
}

/** The skyline's picture: how many ways round, how many up, and how high its top edge is at ROUND.at metres. */
export const SKYLINE = { across: 512, up: 48, top: 330, at: 900 };

/**
 * Paints the range as it is seen from the middle of the land, all the way round, into a texture: for every
 * way, what is seen at each height above the water at `level`, as far off as SKYLINE.at. Its alpha is 0 in the sky.
 */
export function* skylineSlices(level) {
  const { across, up, top, at } = SKYLINE;
  const data = new Uint8Array(across * up * 4);
  // The sky's dots are as pale as snow, so that none darker shows along the range's edge.
  for (let k = 0; k < data.length; k += 4) data.set([200, 212, 226, 0], k);
  const tone = new THREE.Color();
  for (let i = 0; i < across; i++) {
    const degrees = ((i + 0.5) / across) * 360;
    const within = degrees + 360 <= ARC.to ? degrees + 360 : degrees;
    if (within >= ARC.from && within <= ARC.to) {
      const a = (degrees * Math.PI) / 180;
      let done = 0;
      yield 'range';
      for (let r = ROUND.from + 30; r < ROUND.to && done < up; r += 14) {
        const [x, z] = [ROUND.x + Math.cos(a) * r, ROUND.z + Math.sin(a) * r];
        const h = rangeHeight(x, z);
        const reached = Math.min(up, Math.round((((h - level) * at) / r / top) * up));
        if (reached <= done) continue;
        const steep = Math.hypot(rangeHeight(x + 9, z) - h, rangeHeight(x, z + 9) - h) / 9;
        facetColor(h, 1 / Math.hypot(1, steep), valueNoise(x / 23, z / 23, 7523), tone);
        for (; done < reached; done++) {
          const k = (done * across + i) * 4;
          data.set([tone.r * 255, tone.g * 255, tone.b * 255, 255], k);
        }
      }
    }
    if (i % 24 === 23) yield 'skyline';
  }
  const texture = new THREE.DataTexture(data, across, up, THREE.RGBAFormat);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.wrapS = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

/** What they are drawn with, kept from one visit to the next: the renderer holds on to every material with a shader of its own. */
let lights = null;
/** How far their sky is turned, for them to hang in the north here, over the range: they are made for a coast that looks another way. */
const TURN = 2.05;

/** The northern lights, on nights clear enough for them. */
export function buildAurora(group) {
  const aurora = createAurora(group, (lights ??= auroraLook()));
  // Hung over the middle of the land to begin with, for how far it reaches to be measured from there.
  aurora.update(0, ROUND, 1, TURN);
  let time = 0;
  return {
    update(dt, night) {
      time += dt;
      const clear = 1 - smoothstep(haze.density, 0.0013, 0.0024);
      aurora.update(time, haze.eye, smoothstep(night, 0.45, 0.85) * clear, TURN);
    },
  };
}
