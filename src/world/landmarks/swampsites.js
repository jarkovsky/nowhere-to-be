// What people have left in the swamp, and the two or three places that are its own: a cabin on stilts
// at the edge of the lagoon with a lantern on its porch and a jetty out to it, airboats, a pickup long
// sunk in the shallows with things growing out of it, a skiff that some flood hung up in a tree, the
// oldest cypress of all in its glade, and the blue spring.
import * as THREE from 'three';
import { createRandom, smoothstep } from '../../core/math.js';
import { ANIMAL_BEVEL, PartsBuilder, bothSides, localFrame, prism, profile, vertexColorMaterial } from '../build.js';
import { reflectSky } from '../reflection.js';
import { terrainHeight } from '../terrain.js';
import { LAGOON, SPRING, SWAMP, WATER } from '../swamp.js';
import { gabledHouse } from './house.js';
import { framer } from './frame.js';
import { BARK, MOSS, addLimb, addMoss, addSpray, trunkGeometry } from './swampplants.js';
import { imageOf } from './swampwater.js';

const loop = SWAMP.ways.find(way => way.id === 'swamp-loop').path;

// --- The cabin on stilts ------------------------------------------------------------------------

const WOOD = '#8f8371';
const OLD_BOARDS = ['#968a77', '#8a7f6d', '#9f927e', '#857a69'];
const PILE = '#5d5347';
const TIN = '#a3aaa5';
const RUST = '#a4654a';
const TEAL = '#4f8a86';
const PAINT = '#d9d2bd';
const DARK = '#2b2a26';

/** The cabin: its middle, the way its porch looks (local +Z), and its floor over the water. */
export const CABIN = { x: 1006, z: 2541, rotation: 2.2, floor: 1.35 };

/** A row of boards `long` metres along local X from (x0, z), each a little different. */
function boards(parts, at, random, { x0, x1, z, y, deep, pitch = 0.42 }) {
  for (let x = x0 + pitch / 2; x < x1; x += pitch)
    parts.box(pitch - 0.04, 0.09, deep + random() * 0.12, OLD_BOARDS[Math.floor(random() * 4)], at(x, y, z));
}

/** Piles in the water under (x, z), from the bed up to `top` over the water. */
function pile(parts, x, z, top, thick = 0.24, turn = 0) {
  const bed = terrainHeight(x, z) - 0.6;
  parts.box(thick, WATER + top - bed, thick, PILE, { x, y: (WATER + top + bed) / 2, z, ry: turn });
}

/** The cabin, its porch, the jetty to it from the causeway, and its lamps, which are lit at night. */
export function* cabinSlices(group, obstacles) {
  const random = createRandom(7501);
  const parts = new PartsBuilder({ bevel: 0.03 });
  const { floor } = CABIN;
  const frame = framer(CABIN, WATER);
  const { at, local } = frame;
  const [width, depth] = [5.4, 4];
  const front = depth / 2;

  // The deck it stands on, out to a porch in front, on its piles.
  boards(parts, at, random, { x0: -3.4, x1: 3.4, z: 0.95, y: floor - 0.05, deep: depth + 2.6 });
  for (const lx of [-3.1, 0, 3.1])
    for (const lz of [-2.1, 0.9, 4]) {
      const p = local(lx, lz);
      pile(parts, p.x, p.z, floor - 0.1, 0.26, CABIN.rotation);
    }
  for (const lz of [-2.1, 0.9, 4]) parts.box(6.7, 0.2, 0.18, PILE, at(0, floor - 0.2, lz));
  yield 'deck';

  const eave = floor + 2.35;
  const ridge = floor + 3.75;
  gabledHouse(parts, frame, {
    width,
    depth,
    base: floor - 0.02,
    eave,
    ridge,
    walls: WOOD,
    roof: TIN,
    overhang: 0.45,
    ridgeAlong: 'x',
    margin: 0,
  });
  // Upright boards over the walls, no two quite alike.
  for (let k = 0; k < 13; k++) {
    const lx = -width / 2 + 0.21 + k * ((width - 0.42) / 12);
    for (const side of [-1, 1])
      parts.box(
        0.3,
        2.3,
        0.05,
        OLD_BOARDS[(k * 3 + (side > 0 ? 1 : 0)) % 4],
        at(lx, floor + 1.16, side * (front + 0.01)),
      );
  }
  for (let k = 0; k < 9; k++) {
    const lz = -front + 0.24 + k * ((depth - 0.48) / 8);
    for (const side of [-1, 1])
      parts.box(
        0.05,
        2.3,
        0.34,
        OLD_BOARDS[(k * 5 + (side > 0 ? 2 : 0)) % 4],
        at(side * (width / 2 + 0.01), floor + 1.16, lz),
      );
  }
  yield 'walls';
  // The tin on the roof, in sheets, some of them rusty; and the porch's own roof running on from it.
  const pitch = Math.atan2(ridge - eave, front);
  const slope = Math.hypot(front + 0.45, (ridge - eave) * (1 + 0.45 / front));
  for (let k = 0; k < 8; k++) {
    const lx = -width / 2 - 0.12 + k * ((width + 0.24) / 7);
    for (const side of [-1, 1]) {
      const rusty = (k * 7 + (side > 0 ? 3 : 0)) % 5 < 2;
      const middle = (front + 0.45) / 2;
      parts.box(0.66, 0.05, slope, rusty ? RUST : k % 2 ? '#969d98' : TIN, {
        ...at(lx, eave + (ridge - eave) * (1 - middle / front) + 0.2, side * middle),
        rx: side * pitch,
      });
    }
  }
  parts.box(width + 0.95, 0.09, 0.4, '#8b918c', at(0, ridge + 0.21, 0));
  const porch = { from: front + 0.35, to: 4.35 };
  for (let k = 0; k < 9; k++) {
    const lx = -3.25 + k * 0.8125;
    parts.box(0.83, 0.05, porch.to - porch.from + 0.1, (k * 5) % 7 < 2 ? RUST : k % 2 ? '#969d98' : TIN, {
      ...at(lx, eave - 0.2 + (k % 2) * 0.012, (porch.from + porch.to) / 2),
      rx: 0.16,
    });
  }
  for (const lx of [-3.1, -1.1, 1.1, 3.1]) parts.box(0.14, 2.05, 0.14, WOOD, at(lx, floor + 1.0, 4.02));
  parts.box(6.5, 0.16, 0.14, WOOD, at(0, eave - 0.42, 4.02));
  // Its rail, with a way through it on to the jetty.
  for (const [a, b] of [
    [-3.1, -1.1],
    [1.1, 3.1],
  ]) {
    parts.box(b - a, 0.08, 0.1, WOOD, at((a + b) / 2, floor + 0.85, 4.02));
    for (let lx = a + 0.33; lx < b - 0.1; lx += 0.33) parts.box(0.05, 0.8, 0.05, WOOD, at(lx, floor + 0.42, 4.02));
  }
  for (const side of [-1, 1]) parts.box(0.1, 0.08, 1.9, WOOD, at(side * 3.1, floor + 0.85, 3.05));
  yield 'roof';

  // The door, standing a little open on the dark inside, the shutters, and what hangs about the place.
  parts.box(0.95, 1.95, 0.08, DARK, at(0.35, floor + 0.98, front + 0.03));
  parts.box(0.92, 1.9, 0.07, TEAL, { ...at(0.95, floor + 0.98, front + 0.32), ry: CABIN.rotation - 0.95 });
  for (const lx of [-1.95, -0.75]) parts.box(0.32, 0.95, 0.07, TEAL, at(lx, floor + 1.35, front + 0.07));
  parts.box(1.0, 0.95, 0.07, PAINT, at(-1.35, floor + 1.35, front + 0.035));
  for (const [k, color] of ['#c2553f', PAINT, '#d8a83f'].entries())
    parts.add(
      new THREE.CapsuleGeometry(0.1, 0.16, 2, 7),
      color,
      at(1.7 + k * 0.32, floor + 1.35 - (k % 2) * 0.18, front + 0.12),
    );
  // A rocking chair, a barrel for the rain, and a rod leaning on the rail.
  const chair = (dx, y, dz, w, h, d, rx = 0) => {
    const p = local(-2.1 + dx, 3 + dz);
    parts.box(w, h, d, '#7a5f45', { ...p, y: WATER + floor + y, ry: CABIN.rotation + 0.25, rx });
  };
  chair(0, 0.42, 0, 0.56, 0.06, 0.52);
  chair(0.05, 0.82, -0.3, 0.54, 0.8, 0.06, -0.22);
  for (const side of [-0.27, 0.27]) {
    chair(side, 0.06, 0, 0.06, 0.06, 0.95);
    chair(side, 0.24, 0.2, 0.05, 0.36, 0.05);
    chair(side, 0.24, -0.2, 0.05, 0.36, 0.05);
    chair(side, 0.64, 0.05, 0.07, 0.05, 0.5);
  }
  parts.add(new THREE.CylinderGeometry(0.4, 0.36, 1.0, 9), '#6f7f86', at(3.02, floor + 0.5, 0.9));
  parts.add(new THREE.CylinderGeometry(0.09, 0.09, 1.5, 6), '#4d4c48', at(-1.6, ridge + 0.1, -0.9));
  parts.add(new THREE.ConeGeometry(0.2, 0.16, 6), '#4d4c48', at(-1.6, ridge + 0.92, -0.9));
  const [rod, tip] = [local(2.4, 3.7), local(2.7, 4.6)];
  parts.beam({ ...rod, y: WATER + floor }, { ...tip, y: WATER + floor + 2.3 }, 0.035, '#4a3a2a');
  yield 'porch';

  // The jetty: a run of boards on pairs of piles from the causeway's bank to the porch.
  const start = local(0, 4.3);
  const { s } = loop.nearest(start.x + 26, start.z + 6);
  const middle = loop.at(s);
  const side = Math.sign((start.x - middle.x) * -middle.dz + (start.z - middle.z) * middle.dx);
  const bank = loop.offset(s, side * 5.6);
  const long = Math.hypot(bank.x - start.x, bank.z - start.z);
  const [ux, uz] = [(bank.x - start.x) / long, (bank.z - start.z) / long];
  const yaw = Math.atan2(ux, uz);
  const deck = WATER + floor - 0.1;
  for (let d = 0.2, k = 0; d < long; d += 0.4, k++)
    parts.box(1.45 + random() * 0.16, 0.08, 0.35, OLD_BOARDS[Math.floor(random() * 4)], {
      x: start.x + ux * d,
      y: deck - 0.02 + (k % 2) * 0.006,
      z: start.z + uz * d,
      ry: yaw + (random() - 0.5) * 0.05,
    });
  for (const edge of [-0.55, 0.55])
    parts.beam(
      { x: start.x - uz * edge, y: deck - 0.14, z: start.z + ux * edge },
      { x: bank.x - uz * edge, y: deck - 0.14, z: bank.z + ux * edge },
      0.14,
      PILE,
    );
  // Every other pile on one side stands up over the boards, for tying up at and for pelicans.
  const posts = [];
  for (let d = 2.4, k = 0; d < long - 1; d += 3.6, k++)
    for (const edge of [-0.72, 0.72]) {
      const [px, pz] = [start.x + ux * d - uz * edge, start.z + uz * d + ux * edge];
      const top = floor + (k % 2 && edge > 0 ? 0.75 : -0.1);
      pile(parts, px, pz, top, 0.18, yaw);
      if (top > floor) posts.push({ x: px, y: WATER + top, z: pz });
    }
  // A post with a lamp where it leaves the bank.
  const post = { x: bank.x - ux * 0.6 - uz * 0.95, z: bank.z - uz * 0.6 + ux * 0.95 };
  pile(parts, post.x, post.z, floor + 1.9, 0.14, yaw);
  yield 'jetty';

  const mesh = parts.mesh();
  group.add(mesh, imageOf(mesh));
  yield 'cabin';

  // The lamps: a lantern hung under the porch's roof, one on the jetty's post, and the window.
  const lit = new THREE.MeshLambertMaterial({ color: '#f1d9a0', emissive: '#ffb84a', emissiveIntensity: 0 });
  const lamps = new PartsBuilder();
  const hung = local(0, 3.75);
  const spots = [
    { ...hung, y: WATER + eave - 0.85 },
    { ...post, y: WATER + floor + 2.05 },
  ];
  for (const { x, y, z } of spots) {
    lamps.add(new THREE.CylinderGeometry(0.11, 0.13, 0.26, 6), '#ffffff', { x, y, z });
  }
  lamps.box(0.72, 0.68, 0.09, '#ffffff', at(-1.35, floor + 1.35, front + 0.045));
  const lights = new THREE.Mesh(lamps.geometry(), lit);
  const caps = new PartsBuilder();
  for (const { x, y, z } of spots) {
    caps.add(new THREE.ConeGeometry(0.17, 0.12, 6), DARK, { x, y: y + 0.19, z });
    caps.add(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 6), DARK, { x, y: y - 0.15, z });
  }
  caps.box(0.05, 0.75, 0.04, WOOD, at(-1.35, floor + 1.35, front + 0.1));
  caps.box(0.78, 0.05, 0.04, WOOD, at(-1.35, floor + 1.35, front + 0.1));
  group.add(caps.mesh({ castShadow: false }), lights);
  const glows = addGlows(group, spots);

  const house = { ...local(0, 1), halfX: 3.4, halfZ: 3.4, rotation: CABIN.rotation, radius: 0, tall: ridge };
  obstacles.push(house, { ax: start.x, az: start.z, bx: bank.x - ux * 0.5, bz: bank.z - uz * 0.5, radius: 0.85 });
  // An airboat tied up along the jetty, on the side without the tall posts, lifting a little on the water.
  const moored = new THREE.Mesh(airboat(false), vertexColorMaterial);
  const [bx, bz] = [start.x + ux * 9 + uz * 2.15, start.z + uz * 9 - ux * 2.15];
  moored.position.set(bx, WATER, bz);
  moored.rotation.y = yaw + Math.PI / 2;
  moored.castShadow = true;
  const still = new THREE.Mesh(propeller(), vertexColorMaterial);
  still.position.set(...PROPELLER_AT);
  still.rotation.x = 0.4;
  moored.add(still);
  group.add(moored, imageOf(moored));
  let time = 0;

  return {
    posts,
    occluders: [mesh],
    update(dt, night) {
      time += dt;
      moored.position.y = WATER + 0.02 * Math.sin(time * 1.2);
      moored.rotation.x = 0.012 * Math.sin(time * 0.9);
      const on = smoothstep(night, 0.25, 0.6);
      lit.emissiveIntensity = on * 1.5;
      glows.update(on);
    },
  };
}

/**
 * The glow round each lamp and the long broken streak of it on the water below: soft patches of
 * light, drawn only when they are lit.
 */
function addGlows(group, spots) {
  const positions = [];
  const kinds = [];
  for (const { x, y, z } of spots) {
    for (const under of [0, 1])
      for (const [u, v] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        positions.push(x, y, z);
        kinds.push(u, v, under);
      }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('corner', new THREE.Float32BufferAttribute(kinds, 3));
  const material = new THREE.ShaderMaterial({
    name: 'lamp glow',
    uniforms: { lit: { value: 0 }, waterLevel: { value: WATER } },
    vertexShader: /* glsl */ `
      attribute vec3 corner;
      uniform float waterLevel;
      varying vec3 vCorner;
      void main() {
        vCorner = corner;
        vec3 at = position;
        if ( corner.z > 0.5 ) {
          // On the water, where the lamp's image lies for this eye, drawn out towards it.
          float eyeOver = max( cameraPosition.y - waterLevel, 0.1 );
          float lampOver = at.y - waterLevel;
          vec3 image = vec3( at.x, waterLevel - lampOver, at.z );
          at = cameraPosition + ( image - cameraPosition ) * ( eyeOver / ( eyeOver + lampOver ) );
          at.y = waterLevel + 0.05;
          vec2 away = normalize( at.xz - cameraPosition.xz );
          at.xz += away * corner.y * 3.2 + vec2( - away.y, away.x ) * corner.x * 0.42;
          gl_Position = projectionMatrix * viewMatrix * vec4( at, 1.0 );
        } else {
          vec4 seen = viewMatrix * vec4( at, 1.0 );
          seen.xy += corner.xy * 1.9;
          seen.z += 0.3;
          gl_Position = projectionMatrix * seen;
        }
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float lit;
      varying vec3 vCorner;
      void main() {
        float out_ = length( vCorner.xy );
        float bright = exp( - out_ * out_ * 4.0 ) * ( 1.0 - smoothstep( 0.6, 1.0, out_ ) ) * ( vCorner.z > 0.5 ? 0.5 : 0.6 );
        gl_FragColor = vec4( vec3( 1.0, 0.6, 0.24 ) * bright * lit, 1.0 );
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  group.add(mesh);
  return {
    update(on) {
      mesh.visible = on > 0.01;
      material.uniforms.lit.value = on;
    },
  };
}

// --- Airboats -----------------------------------------------------------------------------------

/** An airboat, facing +X with the water at its origin: a flat hull, a high seat and a big caged propeller behind it. */
export function airboat(driver) {
  const p = new PartsBuilder({ bevel: 0.03 });
  const hull = profile(
    [
      [-2.5, -0.12],
      [1.7, -0.12],
      [2.75, 0.42],
      [2.7, 0.52],
      [1.6, 0.34],
      [-2.5, 0.34],
    ],
    2.05,
  ).rotateY(Math.PI / 2);
  p.add(hull, (_x, y) => (y > 0.33 ? '#8d9896' : '#5f8f8c'));
  for (const side of [-1, 1]) p.box(4.2, 0.07, 0.09, '#dcd6c4', { x: -0.42, y: 0.37, z: side * 0.99 });
  // The stand, two seats one before the other, and the engine behind them.
  for (const [x, z] of [
    [-0.75, -0.5],
    [-0.75, 0.5],
    [0.1, -0.5],
    [0.1, 0.5],
  ])
    p.box(0.07, 0.95, 0.07, DARK, { x, y: 0.78, z });
  p.box(1.0, 0.07, 1.15, DARK, { x: -0.33, y: 1.25 });
  p.box(0.46, 0.1, 1.05, '#b5674a', { x: -0.35, y: 1.36 });
  p.box(0.1, 0.55, 1.05, '#b5674a', { x: -0.62, y: 1.66, rz: 0.12 });
  p.box(0.42, 0.1, 1.1, '#b5674a', { x: 0.85, y: 0.62 });
  p.box(0.09, 0.4, 1.1, '#b5674a', { x: 0.62, y: 0.86, rz: 0.12 });
  p.box(0.7, 0.55, 0.62, '#47494a', { x: -1.25, y: 1.12 });
  p.box(0.8, 0.12, 0.85, '#6b6e6e', { x: -1.25, y: 1.42 });
  p.box(0.12, 0.75, 0.12, DARK, { x: -1.3, y: 0.6, z: -0.3 });
  p.box(0.12, 0.75, 0.12, DARK, { x: -1.3, y: 0.6, z: 0.3 });
  // The cage: two rings and the bars between them.
  for (const x of [-1.62, -2.12])
    p.add(new THREE.TorusGeometry(1.02, 0.035, 3, 18), '#c9cfca', { x, y: 1.42, ry: Math.PI / 2 });
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2;
    p.box(0.52, 0.035, 0.035, '#c9cfca', { x: -1.87, y: 1.42 + Math.sin(a) * 1.02, z: Math.cos(a) * 1.02 });
  }
  for (const turn of [0, Math.PI / 3, -Math.PI / 3])
    p.box(0.03, 2.04, 0.03, '#c9cfca', { x: -2.14, y: 1.42, rx: turn });
  for (const z of [-0.42, 0.42]) p.box(0.5, 1.5, 0.05, '#dcd6c4', { x: -2.5, y: 1.15, z });
  // A whip with a scrap of orange cloth, to be seen over the sawgrass.
  p.box(0.025, 3.2, 0.025, DARK, { x: -0.9, y: 2.6, z: 0.72 });
  p.box(0.42, 0.26, 0.02, '#d9762f', { x: -1.12, y: 4.05, z: 0.72 });
  if (driver) {
    // Someone in a straw hat, one hand on the long rudder lever.
    p.box(0.3, 0.6, 0.44, '#c8b98e', { x: -0.38, y: 1.72 });
    p.box(0.52, 0.17, 0.4, '#5a6470', { x: -0.14, y: 1.46 });
    for (const z of [-0.12, 0.12]) p.box(0.15, 0.5, 0.15, '#5a6470', { x: 0.13, y: 1.18, z });
    p.box(0.26, 0.27, 0.25, '#c99872', { x: -0.36, y: 2.17 });
    p.add(new THREE.CylinderGeometry(0.33, 0.35, 0.04, 9), '#dcc583', { x: -0.36, y: 2.31 });
    p.add(new THREE.CylinderGeometry(0.16, 0.18, 0.16, 8), '#dcc583', { x: -0.36, y: 2.4 });
    p.box(0.5, 0.11, 0.11, '#c8b98e', { x: -0.14, y: 1.84, z: 0.28, rz: -0.35 });
    p.box(0.42, 0.11, 0.11, '#c8b98e', { x: -0.18, y: 1.72, z: -0.27, rz: -0.6 });
  }
  p.box(0.05, 0.85, 0.05, DARK, { x: 0.1, y: 1.52, z: 0.4, rz: 0.1 });
  return p.geometry();
}

/** Its propeller, turning about X at its own middle. */
export function propeller() {
  const p = new PartsBuilder();
  p.box(0.05, 1.85, 0.17, '#7a5638', { ry: 0.3 });
  p.add(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 7), DARK, { rz: Math.PI / 2 });
  return p.geometry();
}
const PROPELLER_AT = [-1.87, 1.42, 0];

/** Where the other airboat goes round the island in the lagoon, and how long it lies still between, in seconds. */
export const AIRBOAT = { x: LAGOON.x, z: LAGOON.z, rx: 61, rz: 84, first: 25, rest: 150, speed: 7.5 };

/**
 * The airboat that is out on the lagoon: someone in a straw hat sits in it under the island's trees, and
 * every few minutes takes it once round the island, leaning into the turns with its bow up, and comes to
 * rest where it set off from.
 */
export function addAirboat(group) {
  const { x, z, rx, rz, first, rest, speed: most } = AIRBOAT;
  const boat = new THREE.Mesh(airboat(true), vertexColorMaterial);
  boat.castShadow = true;
  const blades = new THREE.Mesh(propeller(), vertexColorMaterial);
  blades.position.set(...PROPELLER_AT);
  boat.add(blades);
  const image = imageOf(boat);
  const foam = [];
  for (const side of [-1, 1]) {
    const arm = [
      [-1.5, 0, side * 0.9],
      [-15, 0, side * 3.4],
      [-13.5, 0, side * 4.3],
    ];
    const inner = [
      [-2.4, 0, side * 0.1],
      [-10, 0, side * 0.12],
      [-2.4, 0, side * 0.95],
    ];
    foam.push(...(side > 0 ? [...arm, ...inner] : [...arm.toReversed(), ...inner.toReversed()]));
  }
  const wake = new THREE.Mesh(
    bothSides(prism(foam)),
    new THREE.MeshLambertMaterial({ color: '#e4f0ec', transparent: true, opacity: 0, depthWrite: false }),
  );
  group.add(boat, image, wake);
  boat.rotation.order = image.rotation.order = 'YXZ';
  // It sets off from the west of its round and comes back to it: `a` radians of the round done.
  let [a, speed, wait, time] = [0, 0, first, 0];
  const settle = () => {
    const at = Math.PI + a;
    const [dx, dz] = [-Math.sin(at) * rx, Math.cos(at) * rz];
    const fast = speed / most;
    boat.position.set(x + Math.cos(at) * rx, WATER + 0.02 * Math.sin(time * 1.3) + 0.06 * fast, z + Math.sin(at) * rz);
    boat.rotation.set(0.07 * fast, Math.atan2(-dz, dx), 0.07 * fast + 0.012 * Math.sin(time * 5) * fast);
    image.position.copy(boat.position);
    image.rotation.copy(boat.rotation);
    wake.position.set(boat.position.x, WATER + 0.06, boat.position.z);
    wake.rotation.y = boat.rotation.y;
    wake.visible = fast > 0.05;
    wake.scale.x = 0.3 + 0.7 * fast;
    wake.material.opacity = 0.42 * fast;
    return Math.hypot(dx, dz);
  };
  settle();
  return {
    update(dt) {
      time += dt;
      wait -= dt;
      const round = Math.hypot(rx, rz) * 4.44;
      const left = ((Math.PI * 2 - a) / (Math.PI * 2)) * round;
      // It slows down in good time, and drifts the last of the way in.
      const wanted = wait > 0 ? 0 : Math.min(most, 0.35 + left * 0.16);
      speed += Math.max(-dt * 1.6, Math.min(dt * 1.1, wanted - speed));
      a += (speed * dt) / settle();
      if (a >= Math.PI * 2) [a, speed, wait] = [0, 0, rest];
      blades.rotation.x += dt * (wait > 0 ? 0 : 6 + speed * 3.4);
    },
    getState: () => ({ x: boat.position.x, z: boat.position.z, speed, wait }),
  };
}

// --- A bench on the mound -----------------------------------------------------------------------

/** On top of the shell mound, under its oak: a plank bench looking out over all of the swamp. */
export function buildBench(group, obstacles) {
  const [x, z] = BENCH;
  const p = new PartsBuilder({ bevel: 0.03 });
  const { at } = framer({ x, z, rotation: Math.PI / 2 });
  p.box(1.9, 0.09, 0.42, '#9a8b74', at(0, 0.5, 0));
  p.box(1.9, 0.3, 0.07, '#8d7f6a', at(0, 0.88, -0.24, { rx: -0.12 }));
  for (const side of [-0.72, 0.72]) {
    p.box(0.12, 0.7, 0.36, PILE, at(side, 0.12, 0));
    p.box(0.1, 0.62, 0.08, PILE, at(side, 0.75, -0.22, { rx: -0.12 }));
  }
  group.add(p.mesh());
  obstacles.push({ x, z, radius: 0.9 });
}
const BENCH = [478, 2609];

// --- The sunken pickup --------------------------------------------------------------------------

export const PICKUP = { x: 955, z: 2794, rotation: 0.95 };

/** A pickup from long ago, its nose down in the water, rusted through its paint, with ferns, moss and a young tree growing out of it. */
export function* pickupSlices(group, obstacles) {
  const { x, z, rotation } = PICKUP;
  const random = createRandom(7531);
  const p = new PartsBuilder({ bevel: 0.07 });
  const paint = (px, py, pz) => {
    const worn = Math.abs(Math.sin(px * 7.3 + py * 11.1 + pz * 5.7) * 43.7) % 1;
    return worn < 0.36 ? '#93583d' : worn < 0.48 ? '#7b4a35' : '#6f9a94';
  };
  // Built facing +X. The bonnet, its round nose and wings, the cab, and the bed behind it.
  p.box(1.35, 0.62, 1.1, paint, { x: 1.25, y: 1.0 });
  p.box(0.3, 0.5, 0.95, paint, { x: 1.98, y: 0.95 });
  p.box(0.08, 0.3, 0.72, '#4a4038', { x: 2.13, y: 0.95 });
  for (const side of [-1, 1]) {
    p.add(new THREE.CylinderGeometry(0.56, 0.56, 0.42, 9, 1, false, 0, Math.PI), paint, {
      x: 1.5,
      y: 0.62,
      z: side * 0.76,
      rx: Math.PI / 2,
      ry: 0,
      rz: 0,
    });
    p.add(new THREE.CylinderGeometry(0.15, 0.15, 0.14, 8), '#cfc9b4', {
      x: 2.02,
      y: 1.05,
      z: side * 0.62,
      rz: Math.PI / 2,
    });
    p.box(0.95, 0.42, 0.34, paint, { x: -1.45, y: 0.82, z: side * 0.83 });
    p.add(new THREE.CylinderGeometry(0.4, 0.4, 0.24, 9), '#2f2c29', {
      x: -1.45,
      y: 0.42,
      z: side * 0.8,
      rx: Math.PI / 2,
    });
    p.box(1.15, 0.09, 0.3, '#7b4a35', { x: 0.05, y: 0.55, z: side * 0.82 });
  }
  p.box(1.2, 0.68, 1.38, paint, { x: 0.1, y: 1.0 });
  // The cab's top: posts and a roof, with nothing left in the windows.
  for (const px of [-0.42, 0.52])
    for (const side of [-1, 1])
      p.box(0.1, 0.6, 0.1, paint, { x: px, y: 1.6, z: side * 0.6, rz: px > 0 ? 0.18 : -0.06 });
  p.box(1.1, 0.13, 1.36, paint, { x: 0.02, y: 1.93 });
  p.box(0.06, 0.5, 1.15, '#38342f', { x: -0.3, y: 1.35 });
  for (const side of [-1, 1]) p.box(1.75, 0.46, 0.09, paint, { x: -1.5, y: 1.12, z: side * 0.65 });
  p.box(0.09, 0.46, 1.3, paint, { x: -0.63, y: 1.12 });
  p.box(1.75, 0.09, 1.3, '#5b4332', { x: -1.5, y: 0.9 });
  p.box(0.08, 0.42, 1.25, paint, { x: -2.62, y: 0.86, rz: 1.2 });
  yield 'pickup';
  // What has made itself at home: earth and ferns in the bed and on the bonnet, moss, and a sapling.
  p.box(1.5, 0.16, 1.1, '#54502f', { x: -1.5, y: 1.0 });
  const fern = (fx, fy, fz, size) => {
    for (let k = 0; k < 7; k++) {
      const [a, up] = [k * 0.9 + fx, 0.75 + (k % 2) * 0.35];
      const leaf = bothSides(
        prism([
          [0, 0, 0],
          [size * 0.55, size * 0.12, -size * 0.13],
          [size * 0.55, size * 0.12, size * 0.13],
          [size * 0.55, size * 0.12, size * 0.13],
          [size * 0.55, size * 0.12, -size * 0.13],
          [size, -size * 0.12, 0],
        ]),
      );
      p.add(leaf, k % 2 ? '#6f8a45' : '#5d7a3c', { x: fx, y: fy, z: fz, ry: a, rz: up });
    }
  };
  for (const [fx, fy, fz, size] of [
    [-1.1, 1.05, 0.35, 0.8],
    [-1.9, 1.05, -0.3, 0.9],
    [-1.15, 1.05, -0.4, 0.65],
    [0.9, 1.3, 0.3, 0.6],
    [0.1, 1.05, -0.1, 0.7],
    [-2.2, 1.05, 0.42, 0.6],
  ])
    fern(fx, fy, fz, size);
  p.box(0.8, 0.05, 0.75, '#7e8a4c', { x: -0.05, y: 2.0, z: 0.1, ry: 0.3 });
  p.box(0.7, 0.05, 0.6, '#7e8a4c', { x: 1.2, y: 1.32, z: -0.15, ry: -0.2 });
  for (let k = 0; k < 9; k++)
    addMoss(p, -0.45 + random() * 1.0, 1.9, (k % 2 ? 1 : -1) * 0.68, 0.35 + random() * 0.5, 0.09, random() * 0.6);
  addLimb(p, [-1.6, 0.9, 0.05], [-1.75, 3.3, 0.2], 0.09, BARK);
  addLimb(p, [-1.75, 3.0, 0.2], [-2.2, 3.9, -0.2], 0.05, BARK);
  for (const [r, sx, sy, sz] of [
    [1.0, -1.7, 4.3, 0.3],
    [0.85, -2.3, 3.8, -0.3],
    [0.75, -1.1, 3.7, 0.7],
  ])
    addSpray(p, r, '#6e8347', { x: sx, y: sy, z: sz });
  const mesh = p.mesh();
  // Nose down, and over on one side.
  mesh.position.set(x, terrainHeight(x, z) - 0.28, z);
  mesh.rotation.set(0.09, rotation, -0.13, 'YXZ');
  group.add(mesh, imageOf(mesh));
  const at = localFrame(x, z, rotation);
  const [a, b] = [at(-1.9, 0), at(1.5, 0)];
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 1.15 });
  return { occluders: [] };
}

// --- The boat in the tree -----------------------------------------------------------------------

export const BOAT_TREE = { x: 724, z: 2434 };

/** An old skiff wedged in the fork of a big leaning oak, high over the shallows, where a flood once left it. */
export function* boatTreeSlices(group, obstacles) {
  const { x, z } = BOAT_TREE;
  const p = new PartsBuilder();
  const random = createRandom(7541);
  const OAK = '#776b5d';
  p.add(
    trunkGeometry(
      [
        [-1, 1.25, 0.22],
        [0.5, 1.0, 0.16],
        [2.2, 0.72, 0.06, 0.1],
        [3.4, 0.74, 0, 0.15],
      ],
      9,
    ),
    OAK,
  );
  // Two great limbs, one to each side, and what grows from them.
  const limbs = [
    [[0.3, 3.0, 0], [2.7, 5.2, 0.5], 0.5],
    [[2.6, 5.1, 0.5], [3.7, 8.6, 1.3], 0.33],
    [[2.6, 5.1, 0.5], [5.4, 6.4, -1.0], 0.24],
    [[-0.1, 3.0, 0], [-2.3, 5.4, -0.5], 0.48],
    [[-2.2, 5.3, -0.5], [-2.7, 9.0, -1.0], 0.3],
    [[-2.2, 5.3, -0.5], [-5.0, 7.0, 0.8], 0.24],
    [[0.1, 3.1, -0.2], [0.5, 5.2, -2.7], 0.34],
    [[0.5, 5.1, -2.6], [0.9, 8.4, -3.7], 0.22],
  ];
  for (const [from, to, thick] of limbs) addLimb(p, from, to, thick, OAK, 5);
  for (const [r, sx, sy, sz] of [
    [2.5, 3.9, 9.2, 1.3],
    [2.2, 5.9, 7.1, -1.1],
    [2.6, -2.8, 9.6, -1.0],
    [2.3, -5.4, 7.6, 0.9],
    [2.4, 1.0, 9.0, -3.9],
    [2.3, 0.6, 10.6, -0.8],
    [1.8, 2.2, 8.4, 3.0],
    [1.7, -1.4, 8.3, 2.6],
  ]) {
    addSpray(p, r, random() < 0.5 ? '#667a41' : '#728549', { x: sx, y: sy, z: sz });
    for (let k = 0; k < 4; k++) {
      const a = random() * 6.3;
      addMoss(
        p,
        sx + Math.cos(a) * r * 0.7,
        sy - 0.2,
        sz + Math.sin(a) * r * 0.7,
        1 + random() * 2,
        0.17,
        random() * 3,
      );
    }
  }
  yield 'tree';
  // The skiff, lying in the fork across the limbs with its bow a little down.
  const skiff = new THREE.Matrix4().compose(
    new THREE.Vector3(0.15, 4.15, 0.35),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0.16, 0.5, 0.13, 'YXZ')),
    new THREE.Vector3(1, 1, 1),
  );
  const [HULL, GUNWALE] = ['#8fc0c4', '#f3ecda'];
  const inside = [];
  const outside = [];
  // Its sections from stern to bow: [along, half its width at the top, at the bottom, the height of its rim].
  const sections = [
    [-2.1, 0.62, 0.45, 0.62],
    [-1.0, 0.82, 0.58, 0.58],
    [0.4, 0.8, 0.52, 0.6],
    [1.6, 0.48, 0.26, 0.72],
    [2.35, 0.03, 0.02, 0.92],
  ];
  for (let k = 0; k + 1 < sections.length; k++) {
    const [[sa, ta, ba, ha], [sb, tb, bb, hb]] = [sections[k], sections[k + 1]];
    const low = k > 1 ? 0.12 : 0;
    const quad = (a, b, c, d) => outside.push(a, b, c, a, c, d);
    for (const side of [-1, 1]) {
      const face = [
        [sa, 0, side * ba],
        [sb, low, side * bb],
        [sb, hb, side * tb],
        [sa, ha, side * ta],
      ];
      quad(...(side > 0 ? face : face.toReversed()));
    }
    quad([sa, 0, -ba], [sb, low, -bb], [sb, low, bb], [sa, 0, ba]);
    for (const side of [-1, 1]) inside.push({ from: [sa, ha, side * ta], to: [sb, hb, side * tb] });
  }
  outside.push(
    [-2.1, 0, -0.45],
    [-2.1, 0, 0.45],
    [-2.1, 0.62, 0.62],
    [-2.1, 0, -0.45],
    [-2.1, 0.62, 0.62],
    [-2.1, 0.62, -0.62],
  );
  const worn = (px, py, pz) => (Math.abs(Math.sin(px * 9.1 + py * 5.3 + pz * 7.7) * 91.7) % 1 < 0.3 ? '#8d8172' : HULL);
  p.add(bothSides(prism(outside)), worn, skiff);
  const boat = new PartsBuilder();
  for (const { from, to } of inside)
    boat.beam({ x: from[0], y: from[1], z: from[2] }, { x: to[0], y: to[1], z: to[2] }, 0.09, GUNWALE, 0.07);
  for (const along of [-1.2, 0.3]) boat.box(0.28, 0.06, 1.5, '#a08c6c', { x: along, y: 0.42 });
  boat.box(2.6, 0.05, 0.08, '#b39b74', { x: -0.2, y: 0.66, z: 0.35, ry: 0.12 });
  boat.box(0.55, 0.04, 0.17, '#b39b74', { x: 1.3, y: 0.66, z: 0.2, ry: 0.12 });
  p.add(boat.geometry(), GUNWALE, skiff);
  const mesh = p.mesh();
  mesh.position.set(x, terrainHeight(x, z), z);
  mesh.rotation.y = -0.5;
  group.add(mesh, imageOf(mesh));
  obstacles.push({ x, z, radius: 1.2 });
}

// --- The giant cypress --------------------------------------------------------------------------

export const GIANT = { x: 703, z: 2546 };

/** The oldest tree in the swamp, seven metres round its foot, with a hollow a child could stand in, and its top long gone in some storm. */
export function* giantSlices(group, obstacles) {
  const { x, z } = GIANT;
  const random = createRandom(7551);
  const p = new PartsBuilder();
  const bark = (px, py, pz) => {
    if (py < 0.75) return '#57504a';
    // Long pale streaks down it.
    const streak = Math.sin(Math.atan2(pz, px) * 9 + py * 0.15);
    return streak > 0.45 ? '#a39d93' : streak < -0.5 ? '#7a746b' : BARK;
  };
  const rings = [
    [-1, 3.3, 0.24],
    [0.7, 3.2, 0.24],
    [2.2, 2.35, 0.22, 0.05],
    [4.5, 1.65, 0.14, 0.12],
    [9, 1.28, 0.06, 0.3],
    [16, 1.02, 0.03, 0.45],
    [23.5, 0.7, 0, 0.9],
  ];
  p.add(trunkGeometry(rings, 18), bark);
  // Its broken top.
  p.add(new THREE.ConeGeometry(0.72, 1.9, 5), BARK, { x: 1.0, y: 24.2, rz: 0.12 });
  // The hollow, facing the track: a dark tall arch set into its foot.
  const hollow = new THREE.Shape();
  hollow.moveTo(-0.75, 0);
  hollow.quadraticCurveTo(-0.7, 1.9, 0, 3.1);
  hollow.quadraticCurveTo(0.7, 1.9, 0.75, 0);
  const mouth = new THREE.ShapeGeometry(hollow, 5);
  p.add(mouth, '#1d1a17', { x: 2.72, y: 0, z: 0, ry: Math.PI / 2, rx: -0.24 });
  p.add(mouth, '#6b645a', { x: 2.66, y: -0.05, z: 0, ry: Math.PI / 2, rx: -0.24, sx: 1.25, sy: 1.08 });
  yield 'giant';
  // Great limbs held out level, some of them bare, and its leaves in plates high up.
  const boughs = [
    [12.5, 0.3, 5.6, 1.4],
    [14.6, 2.6, 5.2, 1.6],
    [16.2, 4.4, 5.8, 1.2],
    [18.2, 1.4, 5.0, 1.8],
    [19.4, 5.6, 4.6, 1.6],
    [21.0, 3.4, 4.2, 1.7],
    [22.4, 0.4, 3.4, 1.9],
  ];
  boughs.forEach(([y, turn, out, rise], k) => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const lean = (y / 24) * 0.8;
    const elbow = [lean + c * out * 0.6, y + rise * 0.35, s * out * 0.6];
    const end = [lean + c * out, y + rise, s * out];
    addLimb(p, [lean, y, 0], elbow, 0.36, BARK, 5);
    addLimb(p, elbow, end, 0.22, BARK, 4);
    const tone = ['#6f8449', '#647a42', '#7b8d50'][k % 3];
    addSpray(p, 2.5, tone, { x: end[0], y: end[1] + 0.3, z: end[2] });
    addSpray(p, 1.9, tone, { x: elbow[0] + s * 1.2, y: elbow[1] + 1, z: elbow[2] - c * 1.2 });
    for (let m = 0; m < 9; m++) {
      const t = 0.35 + random() * 0.65;
      addMoss(
        p,
        lean + c * out * t + (random() - 0.5) * 1.6,
        y + rise * t * 0.9 - 0.05,
        s * out * t + (random() - 0.5) * 1.6,
        1.6 + random() * 3.4,
        0.2 + random() * 0.12,
        random() * 3,
      );
    }
  });
  addSpray(p, 2.6, '#7b8d50', { x: 0.9, y: 24.6, z: 0.2 });
  yield 'giant';
  // Its knees, standing round it in a ring, taller than anyone else's.
  for (let k = 0; k < 26; k++) {
    const a = k * 2.399;
    const r = 3.7 + random() * 2.1;
    if (Math.abs(Math.sin(a / 2)) < 0.28) continue;
    const high = 0.7 + random() * 1.1;
    p.add(new THREE.ConeGeometry(0.2 + high * 0.08, high + 0.6, 5, 1, true), k % 2 ? BARK : '#7d756b', {
      x: Math.cos(a) * r,
      y: (high - 0.6) / 2,
      z: Math.sin(a) * r,
      rz: (random() - 0.5) * 0.2,
    });
  }
  const mesh = p.mesh();
  mesh.position.set(x, Math.min(terrainHeight(x, z), WATER) - 0.1, z);
  // Its hollow to the track.
  mesh.rotation.y = -0.1;
  group.add(mesh, imageOf(mesh));
  obstacles.push({ x, z, radius: 4.4 });
}

// --- The spring ---------------------------------------------------------------------------------

/** The colours of the spring from its middle out. */
const SPRING_BLUES = ['#1d6d8c', '#2b8ea3', '#46b0b4', '#86cdbd', '#b9dcc0'].map(hex => new THREE.Color(hex));

function springDisc(over) {
  const [rings, sides] = [9, 28];
  const reach = SPRING.radius * 1.18;
  const [positions, colors, index] = [[], [], []];
  const tone = new THREE.Color();
  for (let r = 0; r <= rings; r++) {
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const out = (r / rings) * reach;
      positions.push(SPRING.x + Math.cos(a) * out, WATER + over, SPRING.z + Math.sin(a) * out);
      const uneven = 1 + 0.12 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 5);
      const t = Math.min(1, Math.max(0, (out / SPRING.radius) * uneven - 0.12)) * (SPRING_BLUES.length - 1.001);
      tone.copy(SPRING_BLUES[Math.floor(t)]).lerp(SPRING_BLUES[Math.floor(t) + 1], t % 1);
      colors.push(tone.r, tone.g, tone.b);
      if (r === rings) continue;
      const [i, j] = [r * sides + k, r * sides + ((k + 1) % sides)];
      index.push(i, j, i + sides, j, j + sides, i + sides);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const MANATEE = '#8b918c';

/** A manatee, facing +X: a great round body, a small blunt head, two flippers and a paddle of a tail. */
export function manateeGeometry() {
  const p = new PartsBuilder({ bevel: ANIMAL_BEVEL });
  p.add(new THREE.IcosahedronGeometry(1, 2), MANATEE, { sx: 1.45, sy: 0.55, sz: 0.68 });
  p.add(new THREE.IcosahedronGeometry(0.42, 1), '#959b95', { x: 1.42, y: -0.02, sx: 1.1, sy: 0.85, sz: 0.95 });
  p.add(new THREE.IcosahedronGeometry(0.24, 1), '#a7a79c', { x: 1.84, y: -0.1, sy: 0.85, sz: 1.25 });
  p.add(new THREE.IcosahedronGeometry(0.5, 1), MANATEE, { x: -1.5, y: -0.02, sx: 1.8, sy: 0.5, sz: 0.95 });
  p.add(new THREE.CylinderGeometry(0.62, 0.62, 0.12, 9), '#7f8580', { x: -2.35, y: 0, sx: 1.05 });
  for (const side of [-1, 1]) {
    p.add(new THREE.IcosahedronGeometry(0.36, 1), '#7f8580', {
      x: 0.75,
      y: -0.2,
      z: side * 0.82,
      sx: 0.65,
      sy: 0.3,
      sz: 1.3,
      ry: side * 0.6,
    });
    p.box(0.05, 0.05, 0.04, DARK, { x: 1.62, y: 0.12, z: side * 0.3 });
    p.box(0.05, 0.04, 0.05, DARK, { x: 2.0, y: 0.06, z: side * 0.07 });
  }
  return p.geometry();
}

/**
 * The spring: its water over white sand, blue in the middle and pale round the edge, with a manatee
 * and her calf drifting slowly round under the surface, coming up now and then to breathe.
 */
export function buildSpring(group) {
  const blue = reflectSky(
    new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#0d4a58', emissiveIntensity: 0.14 }),
    {
      strength: 0.55,
      saturation: 1.2,
      dark: 0.95,
      band: 0,
    },
  );
  const bed = new THREE.Mesh(springDisc(0.03), blue);
  const veil = new THREE.Mesh(
    springDisc(0.11),
    reflectSky(
      new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.42, depthWrite: false }),
      {
        strength: 0.7,
        saturation: 1.2,
        dark: 0.95,
        band: 0,
      },
    ),
  );
  veil.renderOrder = 1;
  group.add(bed, veil);

  // Each is seen twice: flat under the surface, and its back and nose where they come up through it.
  const shape = manateeGeometry();
  const ring = new THREE.RingGeometry(0.9, 1, 28).rotateX(-Math.PI / 2);
  const swimmers = [
    { scale: 1, reach: 7.5, phase: 0, breath: 9 },
    { scale: 0.52, reach: 6.1, phase: -0.42, breath: 4 },
  ].map(own => {
    const under = new THREE.Mesh(shape, vertexColorMaterial);
    const back = new THREE.Mesh(shape, vertexColorMaterial);
    const ripple = new THREE.Mesh(
      ring,
      new THREE.MeshLambertMaterial({ color: '#e6f4ee', transparent: true, opacity: 0, depthWrite: false }),
    );
    ripple.renderOrder = 2;
    under.scale.set(own.scale, 0.02, own.scale);
    back.scale.setScalar(own.scale);
    group.add(under, back, ripple);
    return { ...own, under, back, ripple, time: own.breath, at: { x: 0, z: 0 } };
  });
  let time = 0;
  const place = () => {
    for (const one of swimmers) {
      // A slow round that is never quite the same twice.
      const a = time * 0.055 + one.phase;
      const at = t => ({
        x: SPRING.x + Math.cos(t) * one.reach * (1 + 0.18 * Math.sin(t * 2.3)),
        z: SPRING.z + Math.sin(t) * one.reach * (0.82 + 0.15 * Math.sin(t * 1.7 + 1)),
      });
      const [here, on] = [at(a), at(a + 0.05)];
      const yaw = Math.atan2(-(on.z - here.z), on.x - here.x);
      // Up for a breath every so often, for a few seconds.
      const cycle = (time + one.breath * 3) % 26;
      const up = smoothstep(cycle, 0, 2.2) * (1 - smoothstep(cycle, 4.5, 7.5));
      one.under.position.set(here.x, WATER + 0.06, here.z);
      one.under.rotation.y = yaw;
      one.back.position.set(here.x, WATER + 0.11 - one.scale * (0.72 - 0.36 * up), here.z);
      one.back.rotation.set(0, yaw, 0.05 * up);
      one.back.visible = up > 0.02;
      const spread = smoothstep(cycle, 1.5, 7);
      one.ripple.visible = cycle > 1.5 && cycle < 7;
      const nose = 1.7 * one.scale;
      one.ripple.position.set(here.x + Math.cos(yaw) * nose, WATER + 0.13, here.z - Math.sin(yaw) * nose);
      one.ripple.scale.setScalar(0.5 + spread * 2.8);
      one.ripple.material.opacity = 0.42 * (1 - spread);
    }
  };
  place();
  return {
    update(dt) {
      time += dt;
      place();
    },
  };
}
