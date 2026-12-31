// What rain does to the canyonlands. While the ground is wet, water comes over the rim in thin threads,
// a brown stream a hand deep runs down the bed of the wash, slot and all, and the hollows in the slickrock stand
// full. When it has soaked in, the flat in the south flowers, and goes on flowering for some minutes.
import * as THREE from 'three';
import { clamp, createRandom, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { CANYONLANDS, CANYONLANDS_LIE } from '../canyonlands.js';
import { WETNESS } from '../detail.js';
import { HAZE } from '../sky.js';
import { offWays, rayOnto } from './canyonlands-laid.js';
import { wallLine } from './canyonlands-rock.js';
import { fromMiddle, lies, rimLine } from './canyonlands-walls.js';

const { middle, wash, washHalf } = CANYONLANDS_LIE;

/** How much water runs, from 0 to 1, how far the flowers are open, and the time it all moves by. */
const FLOW = { value: 0 };
const OPEN = { value: 0 };
const CLOCK = { value: 0 };

const NOISE = /* glsl */ `
  float speck( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
  float ripple( vec2 p ) {
    vec2 i = floor( p );
    vec2 f = fract( p );
    f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( speck( i ), speck( i + vec2( 1.0, 0.0 ) ), f.x ),
      mix( speck( i + vec2( 0.0, 1.0 ) ), speck( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
  }
`;

/** Water lit as anything else is, `lies` where in it a corner is, how far it rises as it comes and how deep it then is; `into` is put in once its colour is known. */
function wet(into, { side = THREE.FrontSide } = {}) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, side });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { running: FLOW, clock: CLOCK, zenith: { value: HAZE.zenith } });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 lies;\nvarying vec4 vLies;\nuniform float running;\nvarying vec3 vUp;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvLies = lies;\ntransformed.y += lies.z * running;\nvUp = normalMatrix * vec3( 0.0, 1.0, 0.0 );',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec4 vLies;\nvarying vec3 vUp;\nuniform float running;\nuniform float clock;\nuniform vec3 zenith;\n${NOISE}`,
      )
      .replace('#include <emissivemap_fragment>', into);
  };
  // The two are changed by the same words, but not to the same end.
  material.customProgramCacheKey = () => into;
  return material;
}

/** What falls: threads that run down it, thinner and paler towards its sides and its foot. */
const fallMaterial = wet(
  /* glsl */ `
    float thread = ripple( vec2( vLies.x * 3.4, vLies.y * 0.24 - clock * 2.6 ) );
    float fine = ripple( vec2( vLies.x * 11.0 + 7.0, vLies.y * 0.6 - clock * 5.4 ) );
    float edge = 1.0 - smoothstep( 0.35, 1.0, abs( vLies.x ) + 0.3 * thread );
    diffuseColor.a = running * edge * ( 0.3 + 0.7 * smoothstep( 0.2, 0.8, 0.6 * thread + 0.4 * fine ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.93, 0.86, 0.8 ), 0.6 * fine );
  `,
  { side: THREE.DoubleSide },
);
/** What runs or stands on the ground: brown with silt, and the flatter it is looked along the more of the sky is in it. */
const streamMaterial = wet(/* glsl */ `
  float wave = ripple( vec2( vLies.x * 5.0, vLies.y * 0.8 - clock * 1.7 ) )
    + 0.5 * ripple( vec2( vLies.x * 11.0 + 3.0, vLies.y * 2.1 - clock * 2.6 ) );
  float along = 1.0 - clamp( abs( dot( normalize( vViewPosition ), normalize( vUp ) ) ), 0.0, 1.0 );
  // Thinner towards its edge, and wherever it is shallow, or the ground would cut it off along its own triangles.
  float deep = vLies.w - vLies.z * ( 1.0 - running );
  float shore = ( 1.0 - smoothstep( 0.72, 1.0, abs( vLies.x ) ) ) * smoothstep( 0.01, 0.1, deep );
  diffuseColor.rgb *= 0.86 + 0.24 * wave;
  diffuseColor.a = shore * smoothstep( 0.02, 0.3, running ) * mix( 0.72, 0.94, along );
  totalEmissiveRadiance += zenith * ( 0.08 + 0.62 * pow( along, 3.0 ) ) * ( 0.8 + 0.3 * wave );
`);

/** Corners and triangles of one water, `at(k, i)` giving [x, y, z, lies…, normal…, tone] for each of `rows` by `across`. */
function sheet(rows, across, at) {
  const [positions, lie, normals, colors, index] = [[], [], [], [], []];
  for (let k = 0; k < rows; k++)
    for (let i = 0; i < across; i++) {
      const { place, where, normal, tone } = at(k, i);
      positions.push(...place);
      lie.push(...where);
      normals.push(...normal);
      colors.push(tone.r, tone.g, tone.b);
    }
  for (let k = 0; k < rows - 1; k++)
    for (let i = 0; i < across - 1; i++) {
      const a = k * across + i;
      index.push(a, a + 1, a + across, a + 1, a + across + 1, a + across);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('lies', new THREE.Float32BufferAttribute(lie, 4));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}

/** Where water comes over the rim: metres along it, and how broad it is. */
const FALLS = [
  [22, 1.5],
  [93, 2.3],
  [139, 1.3],
  [176, 1.8],
];
const SILVER = new THREE.Color('#d9b9a2');
const SILT = new THREE.Color('#8b6c4a');
const DEEP = new THREE.Color('#6a523a');

/** The falls over the rim, down the face of `walls`: free of it where it stands in, over it where it stands out. */
function* fallsSlices(own, walls) {
  const way = wallLine(rimLine);
  const shapes = [];
  for (const [s, broad] of FALLS) {
    const [x, z, ox, oz] = way.at(s);
    const [brow, foot] = [lies(x - ox * 19, z - oz * 19) + 2, lies(x + ox * 9, z + oz * 9) - 0.3];
    const hits = rayOnto(walls, [x, (brow + foot) / 2, z], (brow - foot) / 2 + 8);
    yield 'falls';
    /** How far out from the wall's line the rock is at height `y`, or null over the top of it. */
    const outAt = y => {
      const hit = hits([x + ox * 26, y, z + oz * 26], [-ox, 0, -oz], 46);
      return hit === null ? null : 26 - hit;
    };
    // It begins where the rock does.
    let top = brow;
    while (top > brow - 12 && (outAt(top) ?? -20) < -6) top -= 0.5;
    yield 'falls';
    const rows = Math.max(6, Math.round((top - foot) / 2.2));
    // How far out the rock stands at each height; the water never comes back in.
    const outs = [];
    let out = -6;
    for (let k = 0; k <= rows; k++) {
      out = Math.max(out, (outAt(lerp(top, foot, k / rows)) ?? -20) + 0.35);
      outs.push(k ? out : out - 0.8);
      if (k % 4 === 3) yield 'falls';
    }
    const across = 5;
    const geometry = sheet(rows + 1, across, (k, i) => {
      const u = (i / (across - 1)) * 2 - 1;
      const y = lerp(top, foot, k / rows);
      const wide = broad * (0.75 + 0.6 * (k / rows)) * 0.5;
      const o = outs[k] + (1 - u * u) * 0.25;
      return {
        place: [x + ox * o - oz * u * wide, y, z + oz * o + ox * u * wide],
        where: [u, top - y, 0, 1],
        normal: [ox * 0.6, 0.8, oz * 0.6],
        tone: SILVER,
      };
    });
    shapes.push(geometry);
    yield 'falls';
  }
  const mesh = new THREE.Mesh(merged(shapes), fallMaterial);
  mesh.renderOrder = 2;
  own.add(mesh);
}

/** How deep the stream is in the middle of the bed when it runs full. */
const DEEPEST = 0.24;
/** How many corners it has from side to side. */
const ACROSS = 7;
function streamGeometry() {
  const { path } = wash;
  const [from, to] = [10, path.length - 60];
  const rows = Math.round((to - from) / 4);
  return sheet(rows + 1, ACROSS, (k, i) => {
    const s = lerp(from, to, k / rows);
    const u = (i / (ACROSS - 1)) * 2 - 1;
    // It wanders about in its bed and is never as broad.
    const half = washHalf(s) * (0.5 + 0.2 * valueNoise(s / 19, 4.4, 6421));
    const aside = (valueNoise(s / 23, 8.1, 6427) - 0.5) * washHalf(s) * 0.5;
    const { x, z } = path.offset(s, aside + u * half);
    const bed = [-0.6, 0, 0.6].map(v => {
      const p = path.offset(s, aside + v * half);
      return lies(p.x - middle.x, p.z - middle.z);
    });
    // Level from side to side, just under the sand while there is none.
    const y = (bed[0] + bed[1] + bed[2]) / 3 - 0.06;
    const rises = DEEPEST + 0.06;
    return {
      place: [x - middle.x, y, z - middle.z],
      where: [u, s, rises, y + rises - lies(x - middle.x, z - middle.z)],
      normal: [0, 1, 0],
      tone: SILT,
    };
  });
}

/** The hollows in the bare rock that stand full after rain, [x, z] and how large: beside the hard trail, where the rock is level. */
function poolsGeometry() {
  const trail = CANYONLANDS.ways.find(({ id }) => id === 'canyonlands-slickrock').path;
  const random = createRandom(6451);
  const found = [];
  for (let s = 40; s < trail.length - 20; s += 5) {
    for (const side of [-1, 1]) {
      const p = trail.offset(s, side * (4 + random() * 7));
      const [x, z] = [p.x - middle.x, p.z - middle.z];
      const r = 0.7 + random() * 1.1;
      const heights = [0, 1, 2, 3, 4, 5].map(k => lies(x + Math.cos(k * 1.05) * r, z + Math.sin(k * 1.05) * r));
      const [low, high] = [Math.min(...heights), Math.max(...heights)];
      if (high - low < 0.09 * r && offWays(x, z, r + 1.2) && found.every(o => Math.hypot(o.x - x, o.z - z) > 6))
        found.push({ x, z, r, y: high + 0.02, turn: random() * 6 });
    }
  }
  // A ring round a middle: three rows, the last of them pulled together there.
  const shapes = found.map(({ x, z, r, y, turn }) =>
    sheet(3, 15, (k, i) => {
      const a = turn - (i / 14) * Math.PI * 2;
      const reach = [1, 0.72, 0][k];
      const uneven = 0.78 + 0.4 * valueNoise(Math.cos(a) * 1.4 + turn * 3, Math.sin(a) * 1.4 + 5, 6469);
      const out = r * reach * uneven;
      return {
        place: [x + Math.cos(a) * out * 1.25, y, z + Math.sin(a) * out],
        where: [reach, a + turn * 9, 0.02, 1],
        normal: [0, 1, 0],
        tone: DEEP,
      };
    }),
  );
  return { geometry: merged(shapes), found };
}

function merged(shapes) {
  const geometry = new THREE.BufferGeometry();
  const index = [];
  let first = 0;
  for (const shape of shapes) {
    for (const i of shape.index.array) index.push(first + i);
    first += shape.attributes.position.count;
  }
  for (const name of Object.keys(shapes[0].attributes)) {
    const all = shapes.flatMap(shape => Array.from(shape.attributes[name].array));
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(all, shapes[0].attributes[name].itemSize));
  }
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}

// --- The flowers -------------------------------------------------------------------------------------

/** Where the flat flowers: [x, z, how far across, how many, the colours]. */
const [GOLD, WHITE, PINK, VIOLET] = ['#f6c23c', '#fbf1e2', '#e2508c', '#9a68c9'].map(tone => new THREE.Color(tone));
const BEDS = [
  [128, 186, 30, 280, [GOLD, GOLD, WHITE]],
  [42, 176, 26, 250, [PINK, VIOLET, PINK]],
  [-62, 190, 32, 280, [GOLD, WHITE, GOLD]],
  [-128, 168, 26, 220, [VIOLET, PINK, WHITE]],
  [186, 176, 22, 190, [WHITE, PINK, GOLD]],
  [-20, 232, 20, 160, [GOLD, VIOLET, GOLD]],
];

/** One tuft: leaves close to the ground and five flowers over them, their petals white for the tint. */
function tuftGeometry() {
  const random = createRandom(6473);
  const [positions, colors, normals] = [[], [], []];
  const face = (corners, tone) => {
    for (const corner of corners) {
      positions.push(...corner);
      colors.push(...tone);
      normals.push(0, 1, 0);
    }
  };
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + random() * 0.4;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    face(
      [
        [-s * 0.04, 0, c * 0.04],
        [s * 0.04, 0, -c * 0.04],
        [c * 0.26, 0.16, s * 0.26],
      ],
      // Marked by its blue, so that the tint leaves it alone.
      [0.3, 0.42, 0],
    );
  }
  for (let k = 0; k < 5; k++) {
    const a = k * 2.4 + random();
    const reach = k ? 0.1 + random() * 0.16 : 0;
    const [x, y, z] = [Math.cos(a) * reach, 0.24 + random() * 0.16, Math.sin(a) * reach];
    const size = 0.085 + random() * 0.04;
    face(
      [
        [x * 0.3 - 0.012, 0, z * 0.3],
        [x * 0.3 + 0.012, 0, z * 0.3],
        [x, y, z],
      ],
      [0.36, 0.46, 0],
    );
    for (let p = 0; p < 5; p++) {
      const [b, d] = [(p / 5) * Math.PI * 2 + a, ((p + 0.8) / 5) * Math.PI * 2 + a];
      face(
        [
          [x, y, z],
          [x + Math.cos(d) * size, y + size * 0.55, z + Math.sin(d) * size],
          [x + Math.cos(b) * size, y + size * 0.55, z + Math.sin(b) * size],
        ],
        [1, 1, 1],
      );
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}

/** The flowers, as tall as they are open; each opens at a moment of its own. */
const flowerMaterial = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
flowerMaterial.onBeforeCompile = shader => {
  shader.uniforms.opened = OPEN;
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      '#include <common>\nuniform float opened;\nattribute vec3 color;\nvarying vec3 vTint;',
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float late = fract( sin( float( gl_InstanceID ) * 12.9898 ) * 43758.5453 ) * 0.5;
      transformed *= smoothstep( late, late + 0.5, opened );
      vTint = color.b > 0.5 ? instanceColor : color;`,
    )
    .replace('#include <color_vertex>', '');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vTint;')
    .replace('#include <color_fragment>', 'diffuseColor.rgb *= vTint;');
};

/** How far off they are drawn, in metres. */
const FLOWERS_SEEN = 190;
function* flowersSlices(own) {
  const tuft = tuftGeometry();
  const dummy = new THREE.Object3D();
  const meshes = [];
  for (const [n, [cx, cz, across, count, tones]] of BEDS.entries()) {
    const random = createRandom(6481 + n * 7);
    const mesh = new THREE.InstancedMesh(tuft, flowerMaterial, count);
    mesh.position.set(cx, 0, cz);
    let k = 0;
    // They stand in drifts, thick in the middle, and not in the way.
    for (let tries = 0; tries < count * 6 && k < count; tries++) {
      const [a, r] = [random() * Math.PI * 2, random() ** 0.7 * across];
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r * 0.7];
      if (!offWays(cx + x, cz + z, 0.6)) continue;
      if (valueNoise((cx + x) / 5, (cz + z) / 5, 6491) < 0.42) continue;
      const size = 1.3 + random() * 1.1;
      dummy.position.set(x, lies(cx + x, cz + z) - 0.02, z);
      dummy.rotation.set(0, random() * 6.3, 0);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      mesh.setMatrixAt(k, dummy.matrix);
      mesh.setColorAt(k, tones[Math.floor(random() * tones.length)]);
      k++;
    }
    mesh.count = k;
    mesh.computeBoundingSphere();
    mesh.receiveShadow = true;
    // Further off they are too small to be told from the ground.
    const shown = new THREE.LOD().addLevel(mesh, 0).addLevel(new THREE.Object3D(), FLOWERS_SEEN + across);
    shown.position.copy(mesh.position);
    mesh.position.set(0, 0, 0);
    meshes.push(shown);
    own.add(shown);
    yield 'flowers';
  }
  return meshes;
}

// --- All of it ---------------------------------------------------------------------------------------

/** How long the rain takes to set the water running, the ground to soak and the flowers to go again, in seconds. */
const [RISING, SOAKING, FADING] = [14, 26, 260];

/** The falls, the stream, the pools and the flowers. `walls` is the group with the walls, for the falls to know their face. */
export function* rainSlices(group, walls) {
  const own = fromMiddle(group);
  const before = own.children.length;
  yield* fallsSlices(own, walls);
  const running = streamGeometry();
  yield 'stream';
  const { geometry, found } = poolsGeometry();
  yield 'pools';
  const stream = new THREE.Mesh(merged([running, geometry]), streamMaterial);
  stream.renderOrder = 1;
  stream.receiveShadow = true;
  own.add(stream);
  const waters = own.children.slice(before);
  yield 'pools';
  const flowers = yield* flowersSlices(own);
  /** What the ground has drunk, from 0 to 1. */
  let drunk = 0;
  const show = () => {
    for (const water of waters) water.visible = FLOW.value > 0.01;
    for (const bed of flowers) bed.visible = OPEN.value > 0.01;
  };
  show();
  return {
    pools: found,
    waters,
    flowers,
    update(dt) {
      CLOCK.value = (CLOCK.value + dt) % 600;
      const wanted = smoothstep(WETNESS.value, 0.3, 0.85);
      FLOW.value += clamp(wanted - FLOW.value, -dt / RISING, dt / RISING);
      drunk = clamp(drunk + (WETNESS.value > 0.45 ? dt / SOAKING : -dt / FADING), 0, 1);
      // They open once it is on the wane, or late in a long rain, and close as it dries out.
      const opens = smoothstep(drunk, 0.12, 0.5) * (1 - 0.75 * FLOW.value);
      OPEN.value += clamp(opens - OPEN.value, -dt / 30, dt / 12);
      show();
    },
  };
}
