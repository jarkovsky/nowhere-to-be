// The white range that stands far beyond the northwoods, from the west round by the north to the east:
// peaks of rock and snow in flat facets, out past the end of the land's own ground, too far off to
// ever be reached. It is one mesh, with the sides that face away left out. The same peaks are painted
// once into a small picture of the skyline, which the land's still water mirrors (see
// northwoods-water.js), and over them on a clear night hang the northern lights.
import * as THREE from 'three';
import { createRandom, fractalNoise, smoothstep, valueNoise } from '../../core/math.js';
import { createAurora } from '../aurora.js';
import { triangleGeometry } from '../build.js';
import { colorAsGround } from '../groundcolor.js';
import { NORTHWOODS, NORTHWOODS_LIE } from '../northwoods.js';
import { haze } from '../sight.js';
import { terrainHeight } from '../terrain.js';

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
  return h + (valueNoise(x / 58, z / 58, 7507) - 0.5) * 20;
}

const SNOW = new THREE.Color('#e9f1fb');
const SHADE = new THREE.Color('#d9e6f6');
const ROCK = new THREE.Color('#7f8ba3');
const FOOT = new THREE.Color('#8d9593');

/** The colour of a facet at height `y`, facing as far up as `up`, into `out`; `chance` tells one from the next. */
function facetColor(y, up, chance, out) {
  const snow = smoothstep(y + chance * 26, 118, 150) * smoothstep(up + chance * 0.1, 0.55, 0.66);
  out.copy(FOOT).lerp(ROCK, smoothstep(y, 100, 150));
  return out.lerp(chance > 0.5 ? SNOW : SHADE, 0.12 + 0.88 * snow);
}

const ACROSS = 208;
const OUT = 21;

/** The range as one mesh, a slice of it at a time. */
export function* rangeSlices(group) {
  const random = createRandom(7517);
  const points = [];
  for (let i = 0; i <= ACROSS; i++) {
    for (let j = 0; j <= OUT; j++) {
      const edge = i === 0 || i === ACROSS;
      const a =
        ((ARC.from + ((ARC.to - ARC.from) * (i + (edge ? 0 : (random() - 0.5) * 0.7))) / ACROSS) * Math.PI) / 180;
      const r = ROUND.from + ((ROUND.to - ROUND.from) * (j + (random() - 0.5) * 0.7)) / OUT;
      const [x, z] = [ROUND.x + Math.cos(a) * r, ROUND.z + Math.sin(a) * r];
      points.push(new THREE.Vector3(x, j === 0 ? 40 : rangeHeight(x, z), z));
    }
    if (i % 12 === 11) yield 'range';
  }
  const positions = [];
  const colors = [];
  const [ab, ac] = [new THREE.Vector3(), new THREE.Vector3()];
  const tone = new THREE.Color();
  const face = (a, b, c) => {
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    const across = ab.cross(ac).normalize();
    const [x, y, z] = [(a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3];
    // What faces away from everywhere the car can be is never seen.
    const away = Math.hypot(ROUND.x - x, ROUND.z - z);
    if ((across.x * (ROUND.x - x) + across.z * (ROUND.z - z)) / away + across.y * 0.05 < -0.42) return;
    facetColor(y, across.y, valueNoise(x / 60, z / 60, 7511) * 0.7 + random() * 0.3, tone);
    for (const p of [a, b, c]) {
      positions.push(p.x, p.y, p.z);
      colors.push(tone.r, tone.g, tone.b);
    }
  };
  for (let i = 0; i < ACROSS; i++) {
    for (let j = 0; j < OUT; j++) {
      const [a, b] = [points[i * (OUT + 1) + j], points[i * (OUT + 1) + j + 1]];
      const [c, d] = [points[(i + 1) * (OUT + 1) + j], points[(i + 1) * (OUT + 1) + j + 1]];
      if ((i + j) % 2) {
        face(a, c, b);
        face(c, d, b);
      } else {
        face(a, c, d);
        face(a, d, b);
      }
    }
    if (i % 24 === 23) yield 'range';
  }
  const mesh = new THREE.Mesh(triangleGeometry(positions, colors), clearAir());
  mesh.name = 'range';
  group.add(mesh);
  yield 'range';
}

/**
 * The range's material. In clear weather it stands out of the haze more than its distance would let it,
 * as mountains do in cold air; in rain and snow it is lost in it like anything else.
 */
function clearAir() {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, name: 'range' });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <fog_fragment>',
      /* glsl */ `
      vec3 inClearAir = gl_FragColor.rgb;
      #include <fog_fragment>
      // More of it towards the tops than down in the haze at their feet.
      float above = smoothstep( 0.0, 190.0, cameraPosition.y + vFogOffset.y - 96.0 );
      gl_FragColor.rgb = mix( gl_FragColor.rgb, inClearAir, ( 0.05 + 0.3 * above ) * ( 1.0 - smoothstep( 0.0012, 0.0026, fogDensity ) ) );
      `,
    );
  };
  return material;
}

/** The side of the squares the fells are laid over in, in metres. */
const FACET = 17;
const HEATH = new THREE.Color('#676a50');
const SCREE = new THREE.Color('#827f78');

/**
 * The fells round the land and the mountains the pass comes through, in the same flat facets as the
 * range: a skin laid just over their ground, down into it again before the fence, the walls of the pass and the river.
 */
export function* fellSlices(group) {
  const { box, road, neck } = NORTHWOODS;
  const { besideRiver, floorHalf } = NORTHWOODS_LIE;
  const random = createRandom(7541);
  const [columns, rows] = [Math.floor((box.x1 - box.x0 - 40) / FACET), Math.floor((box.z1 - box.z0 - 40) / FACET)];
  const points = [];
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      const x = box.x0 + 20 + (i + (random() - 0.5) * 0.62) * FACET;
      const z = box.z0 + 20 + (j + (random() - 0.5) * 0.62) * FACET;
      const out = NORTHWOODS.outside(x, z);
      if (out < 6) {
        points.push(null);
        continue;
      }
      const river = besideRiver(x, z);
      const from = road.isNear(x, z, 80) ? road.nearest(x, z).distance : 80;
      // The walls of the pass have a finer skin of their own (see passSlices).
      if (from < 56) {
        points.push(null);
        continue;
      }
      const over =
        smoothstep(out, 14, 44) *
        smoothstep(from, 56, 74) *
        smoothstep(river.distance, floorHalf(river.x) + 14, floorHalf(river.x) + 42);
      const h = terrainHeight(x, z);
      // Over every hump between its corners.
      const high = Math.max(h, ...[-6, 6].flatMap(d => [terrainHeight(x + d, z), terrainHeight(x, z + d)]));
      points.push({ x, y: over * (high + 1.2) + (1 - over) * (h - 7), z, over });
    }
    if (j % 3 === 2) yield 'fells';
  }
  const positions = [];
  const colors = [];
  const [ab, ac] = [new THREE.Vector3(), new THREE.Vector3()];
  const tone = new THREE.Color();
  const face = corners => {
    if (corners.some(p => !p) || corners.every(p => p.over < 0.4)) return;
    const [a, b, c] = corners;
    ab.set(b.x - a.x, b.y - a.y, b.z - a.z);
    ac.set(c.x - a.x, c.y - a.y, c.z - a.z);
    const up = ab.cross(ac).normalize().y;
    const [x, y, z] = [(a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3];
    const chance = valueNoise(x / 48, z / 48, 7549) * 0.65 + random() * 0.35;
    // Heath low down, bare stone where it is steep, and snow from the snow line up.
    const snow = smoothstep(y + chance * 22, 112, 130) * smoothstep(up + chance * 0.12, 0.6, 0.72);
    tone.copy(HEATH).lerp(SCREE, smoothstep(y + chance * 14, 96, 116));
    tone.lerp(ROCK, 1 - smoothstep(up, 0.66, 0.82)).multiplyScalar(0.86 + chance * 0.26);
    tone.lerp(chance > 0.5 ? SNOW : SHADE, snow);
    for (const p of corners) {
      positions.push(p.x, p.y, p.z);
      colors.push(tone.r, tone.g, tone.b);
    }
  };
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const at = j * (columns + 1) + i;
      const [a, b, c, d] = [points[at], points[at + 1], points[at + columns + 1], points[at + columns + 2]];
      if ((i + j) % 2) {
        face([a, c, b]);
        face([b, c, d]);
      } else {
        face([a, d, b]);
        face([a, c, d]);
      }
    }
    if (j % 16 === 15) yield 'fells';
  }
  const mesh = new THREE.Mesh(
    triangleGeometry(positions, colors),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, name: 'fells' }),
  );
  mesh.name = 'fells';
  group.add(mesh);
  yield 'fells';
}

/** How far out from the road the walls of the pass are laid over, from just behind its fence: closer where they curve. */
const WALL = [1, 4, 8, 13, 19, 26, 34, 43, 53, 64, 76, 88];

/** The walls of the pass, laid over in facets of their own along the road, in the colours of their ground. */
export function* passSlices(group) {
  const { road, neck, border } = NORTHWOODS;
  const random = createRandom(7559);
  const positions = [];
  const colors = [];
  const [ab, ac] = [new THREE.Vector3(), new THREE.Vector3()];
  const [tone, own] = [new THREE.Color(), new THREE.Color()];
  const face = (a, b, c, side) => {
    if (!a || !b || !c) return;
    if (side > 0) [b, c] = [c, b];
    ab.set(b.x - a.x, b.y - a.y, b.z - a.z);
    ac.set(c.x - a.x, c.y - a.y, c.z - a.z);
    const up = ab.cross(ac).normalize().y;
    if (up <= 0) return;
    colorAsGround((a.x + b.x + c.x) / 3, (a.z + b.z + c.z) / 3, (a.y + b.y + c.y) / 3, up, tone, random);
    // Coming out into the land it takes on the colours of the fells there.
    const near = 1 - smoothstep(NORTHWOODS.outside(a.x, a.z), 60, 230);
    own
      .copy(HEATH)
      .lerp(SCREE, smoothstep(a.y, 98, 122))
      .lerp(ROCK, 1 - smoothstep(up, 0.6, 0.8));
    tone.lerp(own, near * 0.85).multiplyScalar(0.9 + random() * 0.18);
    for (const p of [a, b, c]) {
      positions.push(p.x, p.y, p.z);
      colors.push(tone.r, tone.g, tone.b);
    }
  };
  for (const side of [-1, 1]) {
    let before = null;
    for (let s = border + 12; s < neck.to + 34; s += 9) {
      const row = WALL.map((out, k) => {
        const wide = neck.width + out + (k ? (random() - 0.5) * 0.5 * (out - WALL[k - 1]) : 0);
        const p = road.offset(s + (k ? (random() - 0.5) * 5 : 0), side * wide);
        // On the inside of a bend, where the rows would run over each other, and out on the land itself.
        if (road.nearest(p.x, p.z).distance < wide * 0.9 || NORTHWOODS.outside(p.x, p.z) < 6) return null;
        const sunk = k === 0 || k === WALL.length - 1 || s < border + 20;
        return { x: p.x, y: terrainHeight(p.x, p.z) + (sunk ? -1.5 : 0.35), z: p.z };
      });
      if (before) {
        for (let k = 1; k < row.length; k++) {
          face(before[k - 1], row[k - 1], before[k], side);
          face(before[k], row[k - 1], row[k], side);
        }
      }
      before = row;
      yield 'pass';
    }
  }
  const mesh = new THREE.Mesh(
    triangleGeometry(positions, colors),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, name: 'pass' }),
  );
  mesh.name = 'pass';
  mesh.receiveShadow = true;
  group.add(mesh);
  yield 'pass';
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

/** The northern lights, on nights clear enough for them. */
export function buildAurora(group) {
  const aurora = createAurora(group);
  // They hang in the north here, over the range.
  aurora.group.rotation.y = 2.05;
  // Hung over the middle of the land to begin with, for how far it reaches to be measured from there.
  aurora.update(0, ROUND, 1);
  let time = 0;
  return {
    update(dt, night) {
      time += dt;
      const clear = 1 - smoothstep(haze.density, 0.0013, 0.0024);
      aurora.update(time, haze.eye, smoothstep(night, 0.45, 0.85) * clear);
    },
  };
}
