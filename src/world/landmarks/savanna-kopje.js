// The savanna's bare rock: the granite domes, drawn finer than the ground they are part of, with the skins that are coming off
// them and the marks the rain leaves; the slabs and the boulders at their feet; the rock that is balanced beside the hard trail and
// rings; and the red cliff along the top of the escarpment, with what has fallen from it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, createRandom, fractalNoise, smoothstep, valueNoise } from '../../core/math.js';
import { detailMap, wetsWithGround } from '../detail.js';
import { rockMaterial } from '../rocks.js';
import { SAVANNA, SAVANNA_LIE } from '../savanna.js';
import { terrainHeight } from '../terrain.js';
import { RINGING_ROCK, graniteSlabGeometry, kopjeBoulderGeometry, ringingRockGeometry } from './savanna-rocks.js';

const { foot, graniteTone, kopje, lions, pastScarp, redrock, rockOut, soil } = SAVANNA_LIE;
const TRAIL = SAVANNA.ways.find(way => way.id === 'savanna-trail').path;

/** How far apart the corners of the granite are, and how near the trail's middle it is left out. */
const GRAIN = 1.45;
const TRACK = 3.4;
/** The skins on the domes, one over another: where each lies is a noise of its own over `over`, and how thick it is. */
const SKINS = [
  { seed: 7771, size: 31, over: 0.47, thick: 0.34 },
  { seed: 7773, size: 23, over: 0.55, thick: 0.42 },
  { seed: 7775, size: 17, over: 0.6, thick: 0.3 },
];
const skinAt = ({ seed, size }, x, z) => fractalNoise(x / size + seed / 90, z / size, 2, seed);
const lie = { h: 0, edge: 0, out: 0 };

/** From 0 by the trail, where wheels go and the rock lies just as the ground does, to 1. */
const beside = (x, z) => (TRAIL.isNear(x, z, 12) ? smoothstep(TRAIL.nearest(x, z).distance, 5, 11) : 1);
/** How far the rock stands out of the soil at (x, z): below 0 off it. */
const standsOut = (x, z) => rockOut(x, z, foot * beside(x, z));

/** How high the granite's own surface lies at (x, z), into `lie`, how near under the edge of a skin that is, and how far out of the soil. */
function skinned(x, z) {
  const free = beside(x, z);
  const out = rockOut(x, z, foot * free);
  lie.out = out;
  lie.edge = 0;
  const base = Math.max(terrainHeight(x, z), SAVANNA.ground(x, z));
  // None by the trail, nor low down, where the rock comes out of the ground.
  const amount = free * smoothstep(out, 1.5, 4.5);
  let lift = 0.05 + 0.42 * free * smoothstep(out, 0.2, 1.4);
  for (const skin of SKINS) {
    const n = skinAt(skin, x, z);
    lift += skin.thick * smoothstep(n, skin.over, skin.over + 0.025) * amount;
    lie.edge = Math.max(lie.edge, (1 - Math.min(1, Math.abs(n - skin.over + 0.018) / 0.026)) * amount);
  }
  // It flares out at its foot, over the ground's own faces, which are larger than the rock's and begin to climb before it does.
  const [rock, flare] = [base + lift, soil(x, z) + Math.min(out, 1.6 + out * 0.62)];
  // The one goes over into the other in a hollow, with no ledge between them.
  lie.h =
    Math.max(rock, flare) + 0.7 * free * Math.max(0, 1 - Math.abs(rock - flare) / 3) ** 2 * smoothstep(out, 0.8, 3);
  return lie;
}

/**
 * What is finer on granite than its corners are: the dark lines the rain leaves down its sides, the edges of the skins
 * that come off it, lichen in spots, and its grain.
 */
const GRANITE_DETAIL = /* glsl */ `
  #include <color_fragment>
  {
    vec3 stoneUp = normalize( vStoneNormal );
    float stoneSteep = 1.0 - stoneUp.y;
    vec2 stoneSide = stoneUp.xz * stoneUp.xz;
    float stoneTurn = stoneSide.x / max( stoneSide.x + stoneSide.y, 0.0001 );
    // Down the rock, by how far round it a dot is: along the one way or the other, as it faces.
    vec2 runs = mix(
      texture2D( groundDetail, vec2( vStone.x / 21.0, vStone.y / 95.0 ) ).rg,
      texture2D( groundDetail, vec2( vStone.z / 21.0, vStone.y / 95.0 + 0.37 ) ).rg,
      smoothstep( 0.3, 0.7, stoneTurn )
    );
    float wetLine = smoothstep( 0.55, 0.66, runs.r ) * smoothstep( 0.1, 0.3, stoneSteep );
    float thinLine = smoothstep( 0.62, 0.68, runs.g ) * smoothstep( 0.16, 0.36, stoneSteep );
    diffuseColor.rgb *= 1.0 - vec3( 0.36, 0.35, 0.31 ) * max( wetLine, thinLine * 0.7 );
    vec2 stoneFlat = vStone.xz + vStone.y * vec2( 0.55, 0.38 );
    vec4 broad = texture2D( groundDetail, stoneFlat / 38.0 );
    // Where a skin has come off, the rock under it is a little darker, and darkest close under the edge of what is left.
    float bare = broad.r - 0.52;
    diffuseColor.rgb *= 1.0 - smoothstep( 0.0, 0.006, bare ) * ( 0.07 + 0.13 * ( 1.0 - smoothstep( 0.0, 0.03, bare ) ) );
    // Lichen in small spots, thick in some places and nowhere else.
    vec4 spots = texture2D( groundDetail, stoneFlat / 2.7 );
    float lichen = smoothstep( 0.55, 0.68, spots.r ) * smoothstep( 0.5, 0.66, broad.g );
    float rust = smoothstep( 0.58, 0.7, spots.g ) * smoothstep( 0.52, 0.66, broad.a );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.4, 0.42, 0.32 ), lichen * 0.4 );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.47, 0.25, 0.12 ), rust * 0.3 );
    float grain = texture2D( groundDetail, stoneFlat / 1.9 ).a;
    diffuseColor.rgb *= 0.86 + 0.28 * grain;
  }
`;

/** The domes' and the boulders' own rock, that gets wet as other rock does. Made once, for every visit. */
const graniteMaterial = (() => {
  const material = wetsWithGround(new THREE.MeshLambertMaterial({ vertexColors: true, name: 'granite' }), {
    darken: 0.4,
    gloss: 0.18,
  });
  const wetten = material.onBeforeCompile;
  const detail = detailMap();
  material.onBeforeCompile = shader => {
    shader.uniforms.groundDetail = detail;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStone;\nvarying vec3 vStoneNormal;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vStone = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
        vStoneNormal = mat3( modelMatrix ) * normal;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D groundDetail;\nvarying vec3 vStone;\nvarying vec3 vStoneNormal;',
      )
      .replace('#include <color_fragment>', GRANITE_DETAIL);
    wetten(shader);
  };
  return material;
})();

/** The point between (x, z), off the rock, and (ix, iz), on it, where the rock ends. */
function edgeOf(x, z, ix, iz) {
  let [off, on] = [0, 1];
  for (let k = 0; k < 7; k++) {
    const t = (off + on) / 2;
    if (standsOut(x + (ix - x) * t, z + (iz - z) * t) > 0) on = t;
    else off = t;
  }
  return [x + (ix - x) * on, z + (iz - z) * on];
}

/** The skin of rock over the domes round `place`, `reach` metres about it, and what stops a car along the steep part of its foot. */
function* graniteSlices(group, obstacles, { x: cx, z: cz }, reachX, reachZ) {
  const [columns, rows] = [Math.ceil((2 * reachX) / GRAIN), Math.ceil((2 * reachZ) / GRAIN)];
  const [x0, z0] = [cx - (columns * GRAIN) / 2, cz - (rows * GRAIN) / 2];
  const wide = columns + 1;
  const [xs, zs, outs] = [0, 1, 2].map(() => new Float32Array(wide * (rows + 1)));
  for (let j = 0; j <= rows; j++) {
    if (j % 4 === 3) yield 'granite';
    for (let i = 0; i <= columns; i++) {
      // The rows are shifted by half, and every corner by a little, so that no edge of it runs straight.
      const [wx, wz] = [valueNoise(i * 0.9, j * 0.9, 7781) - 0.5, valueNoise(i * 0.9, j * 0.9, 7783) - 0.5];
      const n = j * wide + i;
      xs[n] = x0 + (i + (j % 2) * 0.5 + wx * 0.6) * GRAIN;
      zs[n] = z0 + (j + wz * 0.6) * GRAIN;
      outs[n] = standsOut(xs[n], zs[n]);
    }
  }
  const at = new Int32Array(wide * (rows + 1)).fill(-1);
  const positions = [];
  const colors = [];
  const open = [];
  const rim = [];
  const stops = [];
  const color = new THREE.Color();
  const dark = new THREE.Color('#4d463f');
  const near = [0, 0];
  for (let j = 0; j <= rows; j++) {
    if (j % 3 === 2) yield 'granite';
    for (let i = 0; i <= columns; i++) {
      const n = j * wide + i;
      let [x, z] = [xs[n], zs[n]];
      const edge = outs[n] <= 0;
      if (edge) {
        // The corners just off it are drawn in to where it ends, so that it goes into the ground along one smooth line.
        const beyond = [
          [i - 1, j],
          [i + 1, j],
          ...[j - 1, j + 1].flatMap(k => [
            [i - 1 + (j % 2), k],
            [i + (j % 2), k],
          ]),
        ]
          .filter(([a, b]) => a >= 0 && a <= columns && b >= 0 && b <= rows && outs[b * wide + a] > 0)
          .map(([a, b]) => b * wide + a);
        if (!beyond.length) continue;
        near[0] = beyond.reduce((sum, m) => sum + xs[m], 0) / beyond.length;
        near[1] = beyond.reduce((sum, m) => sum + zs[m], 0) / beyond.length;
        if (standsOut(...near) <= 0) [near[0], near[1]] = [xs[beyond[0]], zs[beyond[0]]];
        const long = Math.hypot(near[0] - x, near[1] - z);
        const [ux, uz] = [(near[0] - x) / long, (near[1] - z) / long];
        [x, z] = edgeOf(x, z, ...near);
        const [sx, sz] = [x + ux * 1.7, z + uz * 1.7];
        if (
          !TRAIL.isNear(sx, sz, 7) &&
          skinned(x + ux * 2.4, z + uz * 2.4).h - terrainHeight(x + ux * 2.4, z + uz * 2.4) > 0.8 &&
          stops.every(one => Math.hypot(one.x - sx, one.z - sz) > 2.2)
        )
          stops.push({ x: sx, z: sz, radius: 1.6 });
      }
      const { h, edge: under, out } = skinned(x, z);
      const y = edge ? Math.max(terrainHeight(x, z), SAVANNA.ground(x, z)) - 0.4 : h;
      at[n] = positions.length / 3;
      positions.push(x, y, z);
      rim.push(edge ? 1 : 0);
      open.push(TRAIL.isNear(x, z, TRACK) ? 0 : 1);
      graniteTone(x, z, h, color);
      color.lerp(dark, 0.62 * under);
      // Dust and roots where it comes out of the ground.
      color.lerp(redrock.pale, 0.3 * (1 - smoothstep(out, 0.3, 3)));
      colors.push(color.r, color.g, color.b);
    }
  }
  obstacles.push(...stops);
  const index = [];
  const face = (a, b, c) => {
    if (a < 0 || b < 0 || c < 0 || open[a] + open[b] + open[c] < 3 || rim[a] + rim[b] + rim[c] > 2) return;
    index.push(a, b, c);
  };
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const [a, b] = [at[j * wide + i], at[j * wide + i + 1]];
      const [c, d] = [at[(j + 1) * wide + i], at[(j + 1) * wide + i + 1]];
      if (j % 2) {
        face(a, d, b);
        face(a, c, d);
      } else {
        face(a, c, b);
        face(b, c, d);
      }
    }
  }
  yield 'granite';
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, graniteMaterial);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'granite';
  group.add(mesh);
  yield 'granite';
}

/** How high the bare rock's own surface is at (x, z), for what lies on it. */
export const rockAt = (x, z) => (standsOut(x, z) > 0 ? skinned(x, z).h : terrainHeight(x, z));
/** Whether (x, z) is on the bare rock, or within a step of it. */
export const onRock = (x, z) => standsOut(x, z) > -0.2;

const dummy = new THREE.Object3D();
/** `geometry` where it stands: at (x, z), sunk by `sink`, turned and tipped, and `scale` its size (one number, or three). */
function set(geometry, x, z, { turn = 0, tip = 0, lean = 0, scale = 1, sink = 0, y = null } = {}) {
  dummy.position.set(x, (y ?? terrainHeight(x, z)) - sink, z);
  dummy.rotation.set(tip, turn, lean, 'YXZ');
  if (Array.isArray(scale)) dummy.scale.set(...scale);
  else dummy.scale.setScalar(scale);
  dummy.updateMatrix();
  return geometry.clone().applyMatrix4(dummy.matrix);
}

/** Boulders in heaps, as [x, z, size, seed]: at the foot of the domes, between them, and three that sit on top. */
const HEAPS = [
  [-2592, -466, 2.6, 0],
  [-2588.6, -469.4, 1.5, 1],
  [-2594.6, -462.8, 1.7, 2],
  [-2578, -497, 2.2, 3],
  [-2580.4, -493.6, 1.2, 4],
  [-2628, -512, 1.6, 5],
  [-2612, -511, 2.4, 1],
  [-2608.8, -513, 1.3, 2],
  [-2700, -472, 3, 3],
  [-2704.6, -469, 1.9, 0],
  [-2697.6, -476.6, 1.5, 5],
  [-2706, -473.4, 1.3, 4],
  [-2739, -428, 2.3, 1],
  [-2736.4, -432, 1.4, 2],
  [-2716, -396, 2.7, 0],
  [-2711.8, -394, 1.6, 3],
  [-2719.4, -392.8, 1.2, 4],
  [-2664, -400, 2, 5],
  [-2660.8, -397.4, 1.3, 1],
  [-2620, -396, 2.4, 3],
  [-2616.6, -393.2, 1.4, 2],
  [-2580, -424, 2.1, 0],
  [-2577.4, -420.8, 1.3, 5],
  [-2662, -478.6, 2.2, 4],
  [-2658.6, -481.4, 1.4, 1],
  // Left standing on the domes, where all round them has gone.
  [-2674, -450, 2.5, 3],
  [-2669.6, -448, 1.7, 0],
  [-2709, -420, 1.8, 2],
  [-2606, -487, 1.9, 5],
  // About the lions' rocks.
  [-2886, -541, 1.9, 1],
  [-2889, -544, 1.2, 2],
  [-2918, -512, 2.2, 0],
  [-2915, -508.6, 1.3, 4],
  [-2902, -553, 1.7, 5],
];

/** How far from the middle of them the boulders are drawn plainer: so far that none is less than a hundred metres off. */
const PLAINER = { domes: 230, lions: 130 };

const joined = pieces => mergeGeometries(pieces.map(piece => (piece.index ? piece.toNonIndexed() : piece)));

function* heapSlices(group, obstacles) {
  const pieces = [];
  const heaps = { domes: [], lions: [] };
  const random = createRandom(8231);
  const shapes = [];
  for (let seed = 0; seed < 6; seed++) {
    shapes.push(['mid', 'far'].map(distance => kopjeBoulderGeometry(seed, distance)));
    yield 'boulders';
  }
  for (const [x, z, size, seed] of HEAPS) {
    const lies = {
      turn: random() * 6.3,
      tip: (random() - 0.5) * 0.3,
      lean: (random() - 0.5) * 0.3,
      scale: [size, size * (0.85 + random() * 0.3), size],
      sink: 0.1 * size,
      y: standsOut(x, z) > 0.3 ? skinned(x, z).h : null,
    };
    heaps[x < -2800 ? 'lions' : 'domes'].push(shapes[seed].map(shape => set(shape, x, z, lies)));
    obstacles.push({ x, z, radius: size * 0.92 });
  }
  yield 'boulders';
  for (const [where, stones] of Object.entries(heaps)) {
    const lod = new THREE.LOD();
    for (const level of [0, 1]) {
      const geometry = joined(stones.map(shapesOf => shapesOf[level]));
      if (!level) {
        geometry.computeBoundingSphere();
        lod.position.copy(geometry.boundingSphere.center);
      }
      geometry.translate(-lod.position.x, -lod.position.y, -lod.position.z);
      const mesh = new THREE.Mesh(geometry, graniteMaterial);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.name = 'boulders';
      lod.addLevel(mesh, level * PLAINER[where], 0.05);
      yield 'boulders';
    }
    group.add(lod);
  }
  // Slabs, on the slopes they are sliding down and piled where they came to rest.
  const slabs = [];
  for (let seed = 0; seed < 4; seed++) {
    slabs.push(graniteSlabGeometry(seed));
    yield 'slabs';
  }
  for (let k = 0, tries = 0; k < 46 && tries < 900; tries++) {
    const [x, z] = [kopje.x + (random() - 0.5) * 190, kopje.z + (random() - 0.5) * 130];
    const out = standsOut(x, z);
    if (out < 0.6 || out > 13 || TRAIL.isNear(x, z, 7.5)) continue;
    const { h } = skinned(x, z);
    const [dx, dz] = [skinned(x + 0.8, z).h - h, skinned(x, z + 0.8).h - h];
    const steep = Math.hypot(dx, dz) / 0.8;
    if (steep < 0.25 || steep > 1.1) continue;
    k++;
    const down = Math.atan2(-dx, -dz);
    pieces.push(
      set(slabs[k % 4], x, z, {
        y: Math.max(h, terrainHeight(x, z)) + 0.12,
        turn: down + (random() - 0.5) * 0.6,
        tip: Math.atan(steep) * (0.75 + random() * 0.4),
        lean: (random() - 0.5) * 0.25,
        scale: [0.9 + random() * 1.3, 1 + random() * 0.5, 0.9 + random() * 1.1],
      }),
    );
  }
  yield 'slabs';
  const mesh = new THREE.Mesh(joined(pieces), graniteMaterial);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'slabs';
  group.add(mesh);
  yield 'slabs';
}

/** Builds all the granite. */
export function* buildGranite(group, obstacles) {
  yield* graniteSlices(group, obstacles, kopje, 94, 66);
  yield* graniteSlices(group, obstacles, lions, 34, 42);
  yield* heapSlices(group, obstacles);
}

/** Where the ringing rock stands, by the top of the hard trail, and how it is turned. */
export const RINGING = { x: -2626.5, z: -475.5, turn: 0.5 };

/** Builds the ringing rock. It trembles for as long as it rings when a horn is blown near it; `ring(x, z)`, if the land is given one, is its bell. */
export function buildRingingRock(group, obstacles, ring = null) {
  const { x, z, turn } = RINGING;
  const y = skinned(x, z).h - 0.25;
  const { seat, rock } = ringingRockGeometry();
  const about = new THREE.Group();
  about.position.set(x, y, z);
  about.rotation.y = turn;
  const [foot, block] = [new THREE.Mesh(seat, graniteMaterial), new THREE.Mesh(rock, graniteMaterial)];
  block.position.y = RINGING_ROCK.seat * 0.97;
  for (const mesh of [foot, block]) mesh.castShadow = mesh.receiveShadow = true;
  about.add(foot, block);
  group.add(about);
  obstacles.push({ x, z, radius: 2.1 });
  let left = 0;
  let clock = 0;
  let due = -1;
  return {
    block,
    hearHorn(hx, hz) {
      const off = Math.hypot(hx - x, hz - z);
      // It answers a moment after the horn, and only one that is close by.
      if (off < 60) due = 0.35 + off / 340;
    },
    update(dt) {
      if (due > 0 && (due -= dt) <= 0) {
        left = 5;
        clock = 0;
        ring?.(x, z);
      }
      if (left <= 0) return;
      left -= dt;
      clock += dt;
      const shiver = Math.max(0, left / 5) ** 2 * 0.006;
      block.rotation.set(Math.sin(clock * 41) * shiver, 0, Math.cos(clock * 37) * shiver);
    },
  };
}

/**
 * The red cliff along the top of the escarpment: a wall in beds, some that stand out and some that are worn back, open
 * where the road comes through; and the blocks that have fallen from it.
 */
export function* buildScarp(group, obstacles) {
  const { road } = SAVANNA;
  const [from, to] = [SAVANNA.z - SAVANNA.half.z + 8, SAVANNA.z + SAVANNA.half.z - 8];
  const step = 3.4;
  /** The x at which the edge of the escarpment lies at `z`. */
  const edgeAt = z => pastScarp(0, z);
  const BEDS = 10;
  const positions = [];
  const colors = [];
  const index = [];
  const color = new THREE.Color();
  const count = Math.floor((to - from) / step);
  let last = -1;
  for (let k = 0; k <= count; k++) {
    if (k % 12 === 11) yield 'scarp';
    const z = from + k * step;
    const x = edgeAt(z);
    const off = road.isNear(x, z, 60) ? road.nearest(x, z).distance : 60;
    // It sinks into the slope towards the gap and stands up again beyond it.
    const stands = smoothstep(off, 15, 34) * (0.62 + 0.38 * smoothstep(valueNoise(z / 47, 3.3, 7791), 0.25, 0.6));
    if (stands < 0.06) {
      last = -1;
      continue;
    }
    const [top, foot] = [terrainHeight(x + 11, z), terrainHeight(x - 21, z)];
    const high = (top - foot) * stands;
    // Buttresses that stand out, with gullies between them.
    const bulge =
      5.5 * (Math.abs(valueNoise(z / 15, 1.7, 7793) - 0.5) * 2 - 0.35) + 2.2 * (valueNoise(z / 5.2, 6.1, 7795) - 0.5);
    const first = positions.length / 3;
    // At the gap it comes up out of the slope, all of it: cut off there it would stand on edge beside the road.
    const risen = smoothstep(off, 17, 46);
    for (let b = 0; b <= BEDS + 1; b++) {
      const t = Math.min(b / BEDS, 1);
      const y = top - 0.2 - high * (b > BEDS ? 1.12 : t);
      // Hard beds stand out over soft ones, the same all along.
      const hard = b % 3 === 1 ? 0.9 : b % 3 === 2 ? -0.5 : 0.1;
      // The ground behind it goes up in a slope: it stands in front of all of that, with a shelf of rock back to the top.
      const out = b === 0 ? -8 : b > BEDS ? 24 : 15.5 + bulge * (0.5 + 0.5 * t) + hard + t * 3.4;
      const px = x - out;
      const ground = terrainHeight(px, z);
      const stood = b === 0 ? ground - 0.15 : b > BEDS ? Math.min(y, ground - 0.8) : y;
      positions.push(
        px,
        ground - 0.7 + (stood - ground + 0.7) * risen,
        z + (valueNoise(k * 1.3, b * 1.7, 7797) - 0.5) * 1.6,
      );
      SAVANNA.stone(px, z, y + 0.4 * hard, color);
      color.lerp(redrock.dark, b % 3 === 2 ? 0.1 : 0.02).multiplyScalar(0.92 + 0.2 * valueNoise(z / 3, b * 3.1, 7799));
      // Black where the rain comes over the edge.
      color.lerp(redrock.dark, 0.5 * smoothstep(valueNoise(z / 4.4, 9.2, 7801), 0.66, 0.8));
      colors.push(color.r, color.g, color.b);
    }
    if (last >= 0)
      for (let b = 0; b <= BEDS; b++)
        index.push(last + b, last + b + 1, first + b, last + b + 1, first + b + 1, first + b);
    last = first;
  }
  yield 'scarp';
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  const wall = new THREE.Mesh(geometry.toNonIndexed(), rockMaterial);
  wall.geometry.computeVertexNormals();
  wall.castShadow = wall.receiveShadow = true;
  wall.name = 'cliff';
  group.add(wall);
  yield 'scarp';
  // What has fallen from it lies on the slope below, the largest furthest down.
  const random = createRandom(8233);
  const shapes = [1, 2, 4, 5].map(seed => ['far', 'mid'].map(distance => kopjeBoulderGeometry(seed, distance)));
  const pieces = [];
  const red = new THREE.Color();
  const ways = SAVANNA.ways.map(way => way.path);
  for (let tries = 0; pieces.length < 90 && tries < 400; tries++) {
    const z = from + random() * (to - from);
    const down = 25 + random() ** 1.6 * 46;
    const x = edgeAt(z) - down;
    if (ways.some(path => path.isNear(x, z, 8)) || SAVANNA_LIE.elephants.isNear(x, z, 9)) continue;
    const size = 0.5 + random() * 0.9 + (random() < 0.16 ? 0.7 : 0);
    const piece = set(shapes[pieces.length % 4][size > 1.5 ? 1 : 0], x, z, {
      turn: random() * 6.3,
      tip: (random() - 0.5) * 0.7,
      lean: (random() - 0.5) * 0.7,
      scale: [size, size * (0.7 + random() * 0.3), size * (0.8 + random() * 0.4)],
      sink: size * 0.25,
    });
    SAVANNA.stone(x, z, terrainHeight(x, z) + random() * 8, red);
    red.lerp(redrock.pale, 0.65);
    const tones = piece.attributes.color;
    for (let i = 0; i < tones.count; i++) {
      const light = clamp((tones.getX(i) + tones.getY(i)) * 1.7, 0.75, 1.35);
      tones.setXYZ(i, red.r * light, red.g * light, red.b * light);
    }
    pieces.push(piece);
    if (
      size > 0.9 &&
      obstacles.every(one => {
        const d = Math.hypot(one.x - x, one.z - z) - one.radius - size;
        return d < 1 || d > 5.5;
      })
    )
      obstacles.push({ x, z, radius: size * 0.9 });
  }
  // In stretches, so that what lies behind the camera or off to its side isn't drawn.
  const stretches = Array.from({ length: 5 }, () => []);
  for (const piece of pieces) {
    piece.computeBoundingBox();
    const along = (piece.boundingBox.min.z - from) / (to - from);
    stretches[clamp(Math.floor(along * 5), 0, 4)].push(piece.index ? piece.toNonIndexed() : piece);
  }
  for (const stretch of stretches) {
    if (!stretch.length) continue;
    const blocks = new THREE.Mesh(mergeGeometries(stretch), rockMaterial);
    blocks.geometry.computeVertexNormals();
    blocks.castShadow = blocks.receiveShadow = true;
    blocks.name = 'fallen';
    group.add(blocks);
  }
}
