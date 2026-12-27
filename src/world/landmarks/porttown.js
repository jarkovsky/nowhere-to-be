// The port town and the fish quay (see HARBOUR.town, HARBOUR.fish and HARBOUR.lighthouse in
// layout.js): the lighthouse on the breakwater's head, red and white, its lamp turning at night
// with a soft beam, and its keeper's house; three trawlers tied up along the fish quay and a tug off the end of it, rocking
// gently, with nets and floats on deck; the fish market with boxes stacked by its wall; the
// warehouses and sheds; the harbour office with its tower; and the houses and the church up the
// slope, their windows lit at night.
import * as THREE from 'three';
import { createRandom } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { HARBOUR, SEA } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, gableEnds, gableRoof, vertexColorMaterial } from '../build.js';
import { fileOf } from '../../vehicles/modelled.js';
import { drawCraft, lightsOf, pointOf } from './craft.js';
import { gullFlock } from './fields.js';
import { HULL_RED, ROPE, WHITE, bollard, clearOfRoads, hall, hull, inFrame, rope } from './port.js';

const GLASS = '#3c4a52';
const STEEL = '#5b6266';
const ROOFS = ['#6b3a32', '#4c5357', '#5a4434', '#3f4a52'];
const WALLS = ['#a8473a', '#d8c27a', '#e6e0d2', '#6f8fa6', '#8a5a3e', '#c9b79a', '#7e9a7a'];

/** Further from the camera than this, in metres, the lighthouse and the boats are drawn plainer. */
const LIGHT_FAR = 170;
const BOAT_FAR = 110;
/**
 * The keeper's house beside the lighthouse, as models/lighthouse.py has it: how far it stands from the middle of
 * the tower (to the west, and back towards the road), how far it is turned to face the middle of the pier head, and half its size.
 */
const KEEPER = { west: 6.17, back: 2.25, turn: THREE.MathUtils.degToRad(46.5), halfX: 2.6, halfZ: 2.05, tall: 4.6 };

/** The lighthouse and its keeper's house on the round head at the breakwater's end, solid. Answers how high its lamp is. */
function lighthouse(group, parts, lit, obstacles) {
  const { x, z } = HARBOUR.lighthouse;
  obstacles.push({ x, z, radius: 3.4 });
  const found = fileOf('lighthouse');
  if (!found) return lighthouseInCode(parts, lit);
  const tower = drawCraft(found, { far: LIGHT_FAR });
  // Its door looks back along the breakwater.
  tower.position.set(x, HARBOUR.mole.level, z);
  tower.rotation.y = Math.PI;
  group.add(tower);
  lightsOf(found, tower, lit);
  const { west, back, turn, halfX, halfZ, tall } = KEEPER;
  obstacles.push({ x: x - west, z: z + back, halfX, halfZ, rotation: turn, radius: 0.1, tall });
  return pointOf(found, tower, 'lamp').y;
}

/** The lighthouse in code, for want of the model: a tower in red and white bands, a gallery, the lantern and its cap. */
function lighthouseInCode(parts, lit) {
  const { x, z } = HARBOUR.lighthouse;
  const y = HARBOUR.mole.level;
  parts.add(new THREE.CylinderGeometry(3.3, 3.5, 1.2, 12), '#a9a69c', { x, y: y + 0.6, z });
  const tower = 15;
  const bands = 5;
  for (let k = 0; k < bands; k++) {
    const [r0, r1] = [2.6 - (k / bands) * 0.9, 2.6 - ((k + 1) / bands) * 0.9];
    parts.add(new THREE.CylinderGeometry(r1, r0, tower / bands, 12), k % 2 ? WHITE : '#b8352a', {
      x,
      y: y + 1.2 + (tower / bands) * (k + 0.5),
      z,
    });
  }
  const top = y + 1.2 + tower;
  parts.add(new THREE.CylinderGeometry(2.5, 1.9, 0.5, 12), '#3b3a38', { x, y: top + 0.25, z });
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    parts.box(0.08, 1, 0.08, '#3b3a38', { x: x + Math.cos(a) * 2.35, y: top + 1, z: z + Math.sin(a) * 2.35 });
  }
  lit.add(new THREE.CylinderGeometry(1.15, 1.15, 1.8, 10), '#f4dd96', { x, y: top + 1.4, z });
  parts.add(new THREE.ConeGeometry(1.6, 1.4, 10), '#b8352a', { x, y: top + 3, z });
  parts.add(new THREE.SphereGeometry(0.3, 6, 4), '#3b3a38', { x, y: top + 3.8, z });
  parts.box(0.9, 1.8, 0.2, '#7d2a20', { x, y: y + 2.1, z: z - 2.5 });
  return top + 1.4;
}

/**
 * A trawler or a tug at its berth, its middle at the waterline and +Z its bow, as an object of its own so it can rock.
 * As a model a trawler takes `color`; the tug has its own.
 */
function boat(berth, kind, color) {
  const found = fileOf(kind);
  if (!found) return { mesh: boatInCode(berth, kind, color) };
  const craft = drawCraft(found, { paint: ({ name }) => (/painted/.test(name) ? color : null), far: BOAT_FAR });
  craft.rotation.y = Math.PI;
  const mesh = new THREE.Group().add(craft);
  return { mesh, line: end => pointOf(found, craft, end > 0 ? 'moor.bow' : 'moor.stern') };
}

/** The same in code, for want of the model. */
function boatInCode({ length, beam }, kind, color) {
  const parts = new PartsBuilder({ bevel: 0.04 });
  const frame = inFrame(parts, 0, 0, 0, 0);
  const tug = kind === 'tug';
  const freeboard = tug ? 2.2 : 2.6;
  hull(
    frame,
    [
      { y: -2.6, length: length - 6, beam: beam * 0.45, bow: 6, stern: 3, shift: 1 },
      { y: -0.9, length: length - 2, beam: beam * 0.9, bow: 8, stern: 2 },
      { y: 0.3, length, beam, bow: 9, stern: 1.6 },
      { y: freeboard, length: length + 1.2, beam: beam + 0.2, bow: 10, stern: 1.6, shift: 0.6 },
    ],
    [HULL_RED, HULL_RED, color],
    '#8a7a62',
  );
  // A white rubbing strake round the top, and a bulwark rail.
  frame.box(beam + 0.3, 0.25, length * 0.62, '#e6e0d2', { y: freeboard - 0.3, z: -length * 0.12 });
  if (tug) {
    // Fenders of old tyres round the bow, the wheelhouse amidships, a towing hook aft.
    frame.box(beam - 1.6, 2.2, length * 0.32, WHITE, { y: freeboard + 1.1, z: 1 });
    frame.box(beam - 2.4, 2, length * 0.2, WHITE, { y: freeboard + 3.2, z: 2 });
    frame.box(beam - 2.3, 0.7, length * 0.2 + 0.1, GLASS, { y: freeboard + 3.5, z: 2 });
    frame.box(1.2, 3, 1.6, '#c4c0b4', { y: freeboard + 3.7, z: -2 });
    frame.box(1.25, 0.6, 1.65, '#2b2b2a', { y: freeboard + 5, z: -2 });
    frame.box(beam * 0.5, 0.6, 0.6, '#2b2b2a', { y: 0.5, z: length / 2 + 0.2 });
    frame.box(0.8, 1, 0.8, STEEL, { y: freeboard + 0.5, z: -length / 2 + 4 });
  } else {
    // The wheelhouse forward, a gantry over the working deck aft, a net drum and orange floats.
    frame.box(beam - 1.4, 2.4, 6, WHITE, { y: freeboard + 1.2, z: length * 0.16 });
    frame.box(beam - 2, 1.6, 4.2, WHITE, { y: freeboard + 3.2, z: length * 0.18 });
    frame.box(beam - 1.9, 0.6, 4.3, GLASS, { y: freeboard + 3.4, z: length * 0.18 });
    frame.box(0.25, 5, 0.25, STEEL, { y: freeboard + 5.5, z: length * 0.16 });
    frame.box(2, 0.15, 0.15, STEEL, { y: freeboard + 7, z: length * 0.16 });
    for (const side of [-1, 1]) {
      frame.beam(
        { x: side * (beam / 2 - 0.4), y: freeboard, z: -length / 2 + 1.2 },
        { x: side * 1.2, y: freeboard + 5.5, z: -length / 2 + 1.8 },
        0.35,
        '#c8952f',
      );
    }
    frame.box(2.8, 0.35, 0.35, '#c8952f', { y: freeboard + 5.5, z: -length / 2 + 1.8 });
    frame.add(new THREE.CylinderGeometry(1, 1, beam - 2.4, 10), '#3f5f4f', {
      y: freeboard + 1,
      z: -length * 0.18,
      rz: Math.PI / 2,
    });
    for (let k = 0; k < 6; k++) {
      frame.add(new THREE.SphereGeometry(0.32, 6, 4), '#d9752e', {
        x: -beam / 2 + 1 + (k % 3) * 0.7,
        y: freeboard + 0.3,
        z: -length / 2 + 4 + Math.floor(k / 3) * 0.7,
      });
    }
    frame.box(beam - 2.6, 0.5, 4, '#56705e', { y: freeboard + 0.25, z: -length / 2 + 5 });
  }
  return parts.mesh();
}

/** A house on its plot facing the road: walls, a steep roof, a door, windows that glow, a chimney. */
function house(parts, lit, obstacles, spot, k, random) {
  const { x, z, rotation } = spot;
  const y = terrainHeight(x, z);
  const [width, depth, eave] = [6.4, 7.6, 4.6 + (k % 3 === 0 ? 2.4 : 0)];
  const frame = inFrame(parts, x, y, z, rotation);
  const glow = inFrame(lit, x, y, z, rotation);
  const wall = WALLS[Math.floor(random() * WALLS.length)];
  const roof = ROOFS[Math.floor(random() * ROOFS.length)];
  const ridge = eave + 2.6;
  frame.box(width + 0.4, 1.4, depth + 0.4, '#8f8a80', { y: -0.5 });
  frame.box(width, eave, depth, wall, { y: eave / 2 });
  frame.add(gableEnds(depth, width, eave, ridge), wall, { ry: Math.PI / 2 });
  frame.add(gableRoof(depth, width, eave, ridge, 0.4, 0.2), roof, { ry: Math.PI / 2 });
  frame.box(1.1, 2.1, 0.12, '#4f3b2c', { y: 1.05, z: depth / 2 + 0.06 });
  for (const wx of [-1.9, 1.9]) glow.box(1, 1.1, 0.1, GLASS, { x: wx, y: 2.2, z: depth / 2 + 0.05 });
  if (eave > 5) for (const wx of [-1.9, 0, 1.9]) glow.box(1, 1, 0.1, GLASS, { x: wx, y: 5, z: depth / 2 + 0.05 });
  for (const wz of [-1.8, 1.8]) glow.box(0.1, 1.1, 1, GLASS, { x: width / 2 + 0.05, y: 2.2, z: wz });
  frame.box(0.7, 2, 0.7, '#7b5a48', { x: 1.6, y: ridge - 0.2, z: -1.2 });
  obstacles.push({ x, z, halfX: width / 2 + 0.2, halfZ: depth / 2 + 0.2, rotation, radius: 0.1, tall: ridge });
}

/** The church on its shelf above the street: a white nave under a dark roof, a tower with a spire at its west end. */
function church(parts, lit, obstacles) {
  const { x, z, rotation } = HARBOUR.town.church;
  const y = terrainHeight(x, z);
  const frame = inFrame(parts, x, y, z, rotation);
  const glow = inFrame(lit, x, y, z, rotation);
  const [width, depth, eave, ridge] = [7, 12, 5.5, 9.5];
  frame.box(width + 0.6, 1.6, depth + 0.6, '#8f8a80', { y: -0.6 });
  frame.box(width, eave, depth, WHITE, { y: eave / 2, z: -1.5 });
  frame.add(gableEnds(width, depth, eave, ridge), WHITE, { z: -1.5 });
  frame.add(gableRoof(width, depth, eave, ridge, 0.4, 0.25), '#3f4a52', { z: -1.5 });
  for (const side of [-1, 1]) {
    for (const wz of [-5, -1.5, 2]) glow.box(0.1, 2, 0.9, GLASS, { x: side * (width / 2 + 0.05), y: 3, z: wz });
  }
  // The tower at the end facing the street.
  frame.box(3.6, 10, 3.6, WHITE, { y: 5, z: depth / 2 + 0.3 });
  frame.add(new THREE.ConeGeometry(2.7, 7, 4), '#3f4a52', { y: 13.5, z: depth / 2 + 0.3, ry: Math.PI / 4 });
  frame.box(1.2, 2.2, 0.15, '#4f3b2c', { y: 1.1, z: depth / 2 + 2.15 });
  obstacles.push({ x, z, halfX: width / 2 + 0.3, halfZ: depth / 2 + 0.5, rotation, radius: 0.1, tall: ridge });
}

/** The harbour office at the gate to the container quay: two storeys and a square tower with a pyramid roof, and no clock. */
function office(parts, lit, obstacles) {
  const { x, z, rotation } = HARBOUR.town.office;
  const y = terrainHeight(x, z);
  const frame = inFrame(parts, x, y, z, rotation);
  const glow = inFrame(lit, x, y, z, rotation);
  const [width, depth, eave] = [12, 7.5, 6.6];
  frame.box(width + 0.6, 1.6, depth + 0.6, '#8f8a80', { y: -0.6 });
  frame.box(width, eave, depth, '#c9b79a', { y: eave / 2 });
  frame.add(gableEnds(depth, width, eave, eave + 2.4), '#c9b79a', { ry: Math.PI / 2 });
  frame.add(gableRoof(depth, width, eave, eave + 2.4, 0.4, 0.2), '#6b3a32', { ry: Math.PI / 2 });
  for (const wx of [-4, -1.5, 1.5, 4]) {
    for (const wy of [2, 4.9]) glow.box(1.1, 1.2, 0.1, GLASS, { x: wx, y: wy, z: depth / 2 + 0.05 });
  }
  frame.box(1.4, 2.4, 0.15, '#4f3b2c', { x: 0, y: 1.2, z: depth / 2 + 0.06 });
  // The tower at one end, with a lookout room near its top.
  frame.box(3.6, 14, 3.6, '#c9b79a', { x: width / 2 - 1, y: 7, z: 0 });
  frame.box(3.8, 2, 3.8, '#e6e0d2', { x: width / 2 - 1, y: 13, z: 0 });
  glow.box(3.9, 1, 3.9, GLASS, { x: width / 2 - 1, y: 13.1, z: 0 });
  frame.add(new THREE.ConeGeometry(3, 3, 4), '#6b3a32', { x: width / 2 - 1, y: 15.5, z: 0, ry: Math.PI / 4 });
  obstacles.push({ x, z, halfX: width / 2 + 0.6, halfZ: depth / 2 + 0.3, rotation, radius: 0.1, tall: eave + 2.4 });
}

/** The fish market: an open hall along the fish quay, with stacks of fish boxes by its wall on the quay's side. */
function fishMarket(parts, lit, obstacles) {
  const market = HARBOUR.fish.market;
  hall(parts, lit, obstacles, {
    ...market,
    eave: 6.5,
    door: 'east',
    wall: '#c9c3b2',
    roof: '#5d666b',
    doors: '#3f6688',
  });
  const random = createRandom(818);
  for (let k = 0; k < 9; k++) {
    const bz = market.z - market.halfZ + 4 + k * 6;
    const tiers = 2 + Math.floor(random() * 3);
    for (let t = 0; t < tiers; t++) {
      parts.box(0.8, 0.32, 0.55, t % 2 ? '#3f6f9a' : '#e6e0d2', {
        x: market.x + market.halfX + 0.1,
        y: SEA.quay + 0.16 + t * 0.33,
        z: bz,
      });
    }
  }
  // The boxes stand within a metre of the wall: the market's solid shape takes them in.
  obstacles.push({
    x: market.x + market.halfX + 0.1,
    z: market.z,
    halfX: 0.6,
    halfZ: market.halfZ,
    rotation: 0,
    radius: 0.05,
  });
}

/** A gull sitting with its wings folded, facing +X, as the flying ones in fields.js do. */
function sittingGull() {
  return new PartsBuilder()
    .box(0.46, 0.2, 0.2, '#f4f3ec', { y: 0.2 })
    .box(0.4, 0.08, 0.24, '#9aa09d', { x: -0.05, y: 0.31 })
    .box(0.14, 0.13, 0.13, '#f4f3ec', { x: 0.24, y: 0.36 })
    .box(0.1, 0.04, 0.05, '#e0b649', { x: 0.34, y: 0.35 })
    .box(0.04, 0.12, 0.04, '#e0b649', { y: 0.06 })
    .geometry();
}

/**
 * The gulls on the fish quay's bollards and along the fish market's ridge. Each lifts off when a
 * car comes within a few car lengths and wheels slowly overhead, and settles again on its perch a
 * while after the car has gone.
 */
function gulls(group, posts) {
  const market = HARBOUR.fish.market;
  const ridge = SEA.quay + 6.5 + (Math.min(market.halfX, market.halfZ) * 2 - 0.8) * 0.16;
  const perches = [
    ...posts.map(p => ({ x: p.x, y: SEA.quay + 0.78, z: p.z })),
    ...[-20, -7, 6, 19].map(dz => ({ x: market.x, y: ridge, z: market.z + dz })),
  ].map((p, i) => ({ ...p, turn: i * 2.3, lift: 0, away: 0 }));
  const sitting = new THREE.InstancedMesh(sittingGull(), vertexColorMaterial, perches.length);
  const flying = gullFlock(group, perches.length);
  for (const mesh of [sitting, flying]) {
    mesh.frustumCulled = false;
    mesh.castShadow = false;
  }
  group.add(sitting);
  const dummy = new THREE.Object3D();
  const place = (time = 0) => {
    perches.forEach((perch, i) => {
      const { lift } = perch;
      // Sitting: on the perch. Flying: up and round in a slow circle above it.
      dummy.position.set(perch.x, perch.y, perch.z);
      dummy.rotation.set(0, perch.turn, 0);
      dummy.scale.setScalar(lift > 0 ? 0 : 1);
      dummy.updateMatrix();
      sitting.setMatrixAt(i, dummy.matrix);
      const a = time * (0.35 + (i % 3) * 0.05) + i * 1.9;
      const radius = 4 + (i % 4) * 1.5;
      dummy.position.set(
        perch.x + Math.cos(a) * radius * lift,
        perch.y + lift * (9 + (i % 3) * 2) + Math.sin(time * 1.1 + i) * 0.4 * lift,
        perch.z + Math.sin(a) * radius * lift,
      );
      dummy.rotation.set(0.3 * lift, -a - Math.PI / 2, 0, 'YXZ');
      dummy.scale.setScalar(lift > 0 ? 1 : 0);
      dummy.updateMatrix();
      flying.setMatrixAt(i, dummy.matrix);
    });
    sitting.instanceMatrix.needsUpdate = true;
    flying.instanceMatrix.needsUpdate = true;
  };
  place();
  return {
    update(dt, time, player) {
      for (const perch of perches) {
        const near = player && Math.hypot(player.x - perch.x, player.z - perch.z) < 16;
        perch.away = near ? 0 : perch.away + dt;
        // Up in a couple of seconds; down again slowly once the car has been gone a while.
        const want = near || perch.away < 8 ? (perch.lift > 0 || near ? 1 : 0) : 0;
        perch.lift = Math.max(0, Math.min(1, perch.lift + (want ? dt / 2 : -dt / 5)));
      }
      place(time);
    },
  };
}

/** Everything of the port town (see the top of this file), into `group`, with its solid parts added to `obstacles`. */
export const buildPortTown = (group, obstacles) => runToEnd(portTownSlices(group, obstacles));

/** Builds the port town as buildPortTown does, yielding between its parts so it can be built a slice at a time (see core/slices.js). */
export function* portTownSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.05 });
  const lit = new PartsBuilder();
  const random = createRandom(4471);
  const lampY = lighthouse(group, parts, lit, obstacles);
  fishMarket(parts, lit, obstacles);
  yield 'market';
  for (const spot of [...HARBOUR.town.warehouses, ...HARBOUR.town.sheds]) {
    const toQuay = spot.x > 1190 ? 'east' : 'west';
    hall(parts, lit, obstacles, {
      ...clearOfRoads(spot),
      eave: spot.halfZ > 15 ? 9 : 6,
      door: toQuay,
      wall: '#a5643f',
    });
    yield 'halls';
  }
  office(parts, lit, obstacles);
  church(parts, lit, obstacles);
  yield 'church';
  for (const [k, spot] of HARBOUR.town.houses.entries()) {
    house(parts, lit, obstacles, spot, k, random);
    if (k % 4 === 3) yield 'houses';
  }
  // The trawlers' and the tug's lines to the bollards along the quay.
  const boats = [];
  const colors = ['#4577a3', '#6b9160', '#b8473a'];
  for (const [k, berth] of HARBOUR.fish.berths.entries()) {
    boats.push({ berth, ...boat(berth, 'trawler', colors[k % 3]), phase: k * 1.7 });
    yield 'boats';
  }
  for (const tug of HARBOUR.fish.tugs) {
    // It lies with its stern to the end of the quay, clear of the wall and of the breakwater's rocks.
    const berth = { ...tug, x: Math.max(tug.x, HARBOUR.front + tug.length / 2 + 1.6), z: tug.z - 1 };
    boats.push({ berth, ...boat(berth, 'tug', '#2f3a44'), phase: 0.9 });
  }
  for (const { berth, mesh } of boats) {
    mesh.position.set(berth.x, SEA.level, berth.z);
    mesh.rotation.y = berth.rotation;
    group.add(mesh);
  }
  yield 'boats';
  const posts = [];
  for (const { berth, mesh, line } of boats.slice(0, HARBOUR.fish.berths.length)) {
    for (const end of [-1, 1]) {
      const at = { x: berth.x - berth.beam / 2 + 0.4, y: SEA.level + 2.4, z: berth.z + end * (berth.length / 2 - 2) };
      const post = { x: HARBOUR.fishFront - 1.05, z: at.z + end * 4 };
      // A model says itself where its lines come out: on the side that lies to the quay.
      if (line) {
        mesh.updateMatrix();
        const eye = line(end).applyMatrix4(mesh.matrix);
        Object.assign(at, { x: eye.x, y: eye.y, z: eye.z });
      }
      bollard(parts, obstacles, post.x, post.z);
      posts.push(post);
      // Over the rail along the quay's edge, a little in from it, and down to the boat.
      const over = { x: HARBOUR.fishFront - 0.4, y: SEA.quay + 0.6 };
      over.z = post.z + ((at.z - post.z) * (over.x - post.x)) / (at.x - post.x);
      parts.beam({ ...post, y: SEA.quay + 0.6 }, over, 0.12, ROPE);
      rope(parts, over, at);
    }
  }
  // The tug's, from either side of its stern over the quay's edge to one bollard.
  for (const { berth, mesh } of boats.slice(HARBOUR.fish.berths.length)) {
    mesh.updateMatrix();
    const post = { x: HARBOUR.front - 1.05, z: berth.z + 0.6 };
    bollard(parts, obstacles, post.x, post.z);
    for (const side of [-1, 1]) {
      const at = new THREE.Vector3(side * 3.3, 2.15, 0.2 - berth.length / 2).applyMatrix4(mesh.matrix);
      const over = { x: HARBOUR.front - 0.4, y: SEA.quay + 0.6, z: post.z + (at.z - post.z) * 0.2 };
      parts.beam({ ...post, y: SEA.quay + 0.6 }, over, 0.12, ROPE);
      parts.beam(over, at, 0.12, ROPE);
    }
  }
  yield 'ropes';
  group.add(parts.mesh());
  const lamps = new THREE.MeshLambertMaterial({ color: '#4a5660', emissive: '#ffd890', emissiveIntensity: 0 });
  group.add(lit.mesh({ material: lamps, castShadow: false }));
  // The lighthouse's beam: two long soft cones turning slowly about the lamp, seen only at night,
  // each fading out along its length.
  const beamMaterial = new THREE.MeshBasicMaterial({
    color: '#fff1c8',
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  const reach = 60;
  const cone = new THREE.ConeGeometry(4, reach, 16, 4, true).translate(0, -reach / 2, 0).rotateZ(Math.PI / 2);
  const fade = [];
  const corners = cone.attributes.position;
  for (let i = 0; i < corners.count; i++) {
    const t = Math.max(0, 1 - corners.getX(i) / reach) ** 1.6;
    fade.push(t, t, t);
  }
  cone.setAttribute('color', new THREE.Float32BufferAttribute(fade, 3));
  const beam = new THREE.Group();
  for (const turn of [0, Math.PI]) {
    const mesh = new THREE.Mesh(cone, beamMaterial);
    mesh.rotation.y = turn;
    mesh.castShadow = false;
    mesh.frustumCulled = false;
    beam.add(mesh);
  }
  beam.position.set(HARBOUR.lighthouse.x, lampY, HARBOUR.lighthouse.z);
  beam.visible = false;
  group.add(beam);
  const birds = gulls(group, posts);
  let time = 0;
  return {
    update(dt, night = 0, player = null) {
      time += dt;
      birds.update(dt, time, player);
      for (const { berth, mesh, phase } of boats) {
        mesh.position.y = SEA.level + Math.sin(time * 0.55 + phase) * 0.07;
        mesh.rotation.z = Math.sin(time * 0.42 + phase) * 0.018;
        mesh.rotation.x = Math.sin(time * 0.31 + phase * 2) * 0.008;
        mesh.rotation.y = berth.rotation;
      }
      lamps.emissiveIntensity = night * 1.4;
      beam.visible = night > 0.3;
      beamMaterial.opacity = Math.max(0, night - 0.3) * 0.12;
      beam.rotation.y = time * 0.45;
    },
  };
}
