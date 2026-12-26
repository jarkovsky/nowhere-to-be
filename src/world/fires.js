// The fires for the fire engine to put out (see core/fires.js for what happens when): the flames,
// soft and flickering, the column of smoke that rises high above each so it can be seen from far
// off, the glow under it at night, what burns (a patch of dry grass, heather or scrub, a car or a
// van by the road, a cottage, a house or a fishing hut that is already there), the people watching from well back,
// the ring and the bobbing arrow beside each, the water that arcs from the fire engine's monitor
// onto the flames and the spray where it lands, and what burned left dark and wet afterwards. Only
// while the fire engine is driven is any of it drawn, and their places shown on the maps.
import * as THREE from 'three';
import { clamp, createRandom, smoothstep } from '../core/math.js';
import { REACH, RING, STEAM, createFires, douse, guided, stepFires } from '../core/fires.js';
import { createVehicle, deliveryVan, pickup, saloon } from '../vehicles/traffic.js';
import { addBonnet, buildBayMarks, openBonnet } from './breakdown.js';
import { PartsBuilder, baseColorAt, localFrame, paintBaseAt } from './build.js';
import { FIRE_SPOTS } from './firespots.js';
import { arm, person } from './landmarks/footfolk.js';
import { drivingHeight, terrainHeight } from './terrain.js';

/** How far off what burns, the flames, the people and the ring are drawn, and the smoke. */
const NEAR = 420;
const SMOKE_FAR = 1900;
/** The ring and its arrow show while the fire engine is this near. */
const RING_SEEN = 110;
/** Further than this from the player, a burning car and the people aren't solid. */
const SOLID = 120;
/** How many flames, puffs, drops of water and splashes there are at most. */
const MAX_FLAMES = 160;
const MAX_PUFFS = 280;
const DROPS = 40;
const SPLASHES = 22;
/** The jet of water: how many rings it is made of along its length and how many sides it has, and how far through its flight it begins to break into drops. */
const JET_RINGS = 40;
const JET_SIDES = 6;
const BREAK = 0.7;
/** How many puffs make up each column of smoke. */
const PUFFS = 48;
/** Which way the wind carries the smoke, as the chimneys' smoke goes (see createSmoke in build.js). */
const WIND = new THREE.Vector3(0.9, 0, -0.44).normalize();
const GRAVITY = 9.8;
/** The colours of the smoke: grey from grass, darker from a car, and the white of steam. */
const SMOKE = { grass: '#a3a19a', heather: '#9b978f', scrub: '#97948c', car: '#7b7874', building: '#8d8a84' };
const STEAM_COLOR = new THREE.Color('#f1f3f1');
/** The water, pale blue-white. */
const WATER = new THREE.Color('#e2f1fc');
const TOP_COLOR = new THREE.Color('#bdbcb6');
/** The foot of the smoke lit by the fire at night: brighter than white, as the night's light is dim. */
const EMBER = new THREE.Color(5, 2.4, 1.1);
/** What burned, dark, and the soot on a car or a wall. */
const SCORCH = '#3b342e';
const SOOT = '#26221f';
/** The people watching: a jacket, trousers and hat each. */
const FOLK = [
  { jacket: '#4f7ea8', trousers: '#38465a', hat: '#c9a23c' },
  { jacket: '#c27a2c', trousers: '#4d4a40', hat: '#6b4f35' },
  { jacket: '#6f8f3a', trousers: '#38465a', hat: '#b5402f' },
];
/** The cars that burn, by name, and where their engine is: how high the bonnet's top is, and how far its front and back are from the middle. */
const CARS = {
  saloon: { build: saloon, paint: '#e9e2cf', bay: { y: 1.26, front: -2.02, back: -0.95, half: 0.75 }, bonnet: true },
  van: { build: deliveryVan, paint: '#eeece4', bay: { y: 1.45, front: -2.24, back: -1.2, half: 0.85 } },
  pickup: { build: pickup, paint: '#b5533c', bay: { y: 1.4, front: -2.4, back: -1.55, half: 0.9 } },
};

const tint = new THREE.Color();

/** One flame: a low teardrop of five sides, deep orange at its foot and yellow at its tip, its faces shaded a little apart. */
function flameGeometry() {
  const ring = [
    [0, 0],
    [0.3, 0.08],
    [0.36, 0.34],
    [0.26, 0.64],
    [0.12, 0.88],
    [0, 1.15],
  ];
  const sides = 5;
  const positions = [];
  const colors = [];
  const foot = new THREE.Color('#e4521b');
  const middle = new THREE.Color('#ff8a24');
  const tip = new THREE.Color('#ffd447');
  const colorAt = y => (y < 0.45 ? foot.clone().lerp(middle, y / 0.45) : middle.clone().lerp(tip, (y - 0.45) / 0.7));
  const light = new THREE.Vector3(0.5, 0.4, 0.75).normalize();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const normal = new THREE.Vector3();
  for (let k = 0; k < ring.length - 1; k++) {
    const [r0, y0] = ring[k];
    const [r1, y1] = ring[k + 1];
    for (let s = 0; s < sides; s++) {
      // Each ring turned a little on the one below, so the flame looks twisted.
      const t0 = ((s + k * 0.35) / sides) * Math.PI * 2;
      const t1 = ((s + 1 + k * 0.35) / sides) * Math.PI * 2;
      const u0 = ((s + (k + 1) * 0.35) / sides) * Math.PI * 2;
      const u1 = ((s + 1 + (k + 1) * 0.35) / sides) * Math.PI * 2;
      const quad = [
        [Math.cos(t0) * r0, y0, Math.sin(t0) * r0],
        [Math.cos(u0) * r1, y1, Math.sin(u0) * r1],
        [Math.cos(u1) * r1, y1, Math.sin(u1) * r1],
        [Math.cos(t1) * r0, y0, Math.sin(t1) * r0],
      ];
      for (const [i, j, l] of [
        [0, 1, 2],
        [0, 2, 3],
      ]) {
        a.fromArray(quad[i]);
        b.fromArray(quad[j]);
        c.fromArray(quad[l]);
        if (a.distanceTo(b) < 1e-6 || a.distanceTo(c) < 1e-6 || b.distanceTo(c) < 1e-6) continue;
        normal.subVectors(c, b).cross(a.clone().sub(b)).normalize();
        const shade = 0.82 + 0.18 * Math.abs(normal.dot(light));
        for (const p of [a, b, c]) {
          positions.push(p.x, p.y, p.z);
          tint.copy(colorAt(p.y)).multiplyScalar(shade);
          colors.push(tint.r, tint.g, tint.b);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** The jet of water: a tube of rings along its length, its points, shading and colours set each frame as it is bent along the arc. */
function jetGeometry() {
  const count = (JET_RINGS + 1) * JET_SIDES;
  const geometry = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const attribute = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    attribute.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, attribute);
  }
  const index = [];
  for (let r = 0; r < JET_RINGS; r++) {
    for (let k = 0; k < JET_SIDES; k++) {
      const a = r * JET_SIDES + k;
      const b = r * JET_SIDES + ((k + 1) % JET_SIDES);
      index.push(a, a + JET_SIDES, b, b, a + JET_SIDES, b + JET_SIDES);
    }
  }
  geometry.setIndex(index);
  return geometry;
}

/** The smoke's material: each puff as thick as its own `fade` says (as the wake's marks, see wake.js). */
function fadingMaterial() {
  const material = new THREE.MeshLambertMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float fade;\nvarying float vFade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = fade;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFade;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vFade;');
  };
  material.customProgramCacheKey = () => 'fire smoke';
  return material;
}

/** A number from 0 to 1 that looks random but is always the same for the same `i` and `k`. */
const hash = (i, k) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/** The glow under a fire at night: a flat disc, warm in the middle and fading to nothing at its edge, added onto what is under it. */
function glowGeometry() {
  const around = 20;
  const positions = [0, 0, 0];
  const colors = [1, 0.62, 0.3];
  for (let i = 0; i <= around; i++) {
    const angle = (i / around) * Math.PI * 2;
    for (const [r, k] of [
      [0.45, 0.42],
      [1, 0],
    ]) {
      positions.push(Math.cos(angle) * r, 0, Math.sin(angle) * r);
      colors.push(1 * k, 0.62 * k, 0.3 * k);
    }
  }
  const index = [];
  for (let i = 0; i < around; i++) {
    const [m0, o0, m1, o1] = [1 + i * 2, 2 + i * 2, 3 + i * 2, 4 + i * 2];
    index.push(0, m1, m0, m0, m1, o1, m0, o1, o0);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  return geometry;
}

/** A dark patch on the ground `radius` across at (x, z), its edge ragged, following the ground just above it. */
function scorchGeometry(x, z, radius, random) {
  const around = 18;
  const edge = Array.from({ length: around }, () => radius * (0.78 + random() * 0.32));
  const positions = [];
  const at = (lx, lz) => [x + lx, terrainHeight(x + lx, z + lz) + 0.09, z + lz];
  for (let i = 0; i < around; i++) {
    const [a0, a1] = [(i / around) * Math.PI * 2, ((i + 1) / around) * Math.PI * 2];
    const [r0, r1] = [edge[i], edge[(i + 1) % around]];
    const [m0, m1] = [r0 * 0.5, r1 * 0.5];
    const inner0 = at(Math.cos(a0) * m0, Math.sin(a0) * m0);
    const inner1 = at(Math.cos(a1) * m1, Math.sin(a1) * m1);
    const outer0 = at(Math.cos(a0) * r0, Math.sin(a0) * r0);
    const outer1 = at(Math.cos(a1) * r1, Math.sin(a1) * r1);
    positions.push(...at(0, 0), ...inner1, ...inner0);
    positions.push(...inner0, ...inner1, ...outer1, ...inner0, ...outer1, ...outer0);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** The dry tufts, heather or scrub of a patch in nature: a few low bushes in the patch, in the dull colours of dry plants. */
function plantsOf(spot, random) {
  const parts = new PartsBuilder({ bevel: 0.05 });
  const colors = {
    grass: ['#b9a46a', '#a8945c', '#c4b27a'],
    heather: ['#8a6a78', '#7d6470', '#94806a'],
    scrub: ['#7f7a52', '#8c8458', '#6f6c4a'],
  }[spot.kind];
  const count = spot.kind === 'grass' ? 9 : 7;
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2;
    const r = Math.sqrt(random()) * spot.size * 1.1;
    const [x, z] = [spot.x + Math.cos(angle) * r, spot.z + Math.sin(angle) * r];
    const y = terrainHeight(x, z);
    const color = colors[i % colors.length];
    if (spot.kind === 'grass') {
      for (let k = 0; k < 4; k++) {
        const lean = (k - 1.5) * 0.3;
        parts.box(0.08, 0.7 + random() * 0.3, 0.08, color, { x, y: y + 0.35, z, rz: lean, ry: random() * 3 });
      }
    } else {
      const s = 0.55 + random() * 0.4;
      parts.add(new THREE.IcosahedronGeometry(s, 0), color, { x, y: y + s * 0.45, z, sy: 0.7 });
    }
  }
  return parts;
}

/** Where each flame of a fire stands, how big it is and how it flickers: in the world, as for the fire's kind. */
function flamesOf(spot, frame, random) {
  const flames = [];
  const add = (x, y, z, size) =>
    flames.push({
      x,
      y,
      z,
      size,
      phase: random() * Math.PI * 2,
      // The heat below which it goes out: they go out one by one as the water puts the fire out.
      level: 0.14 + random() * 0.72,
      yellow: random() < 0.35,
    });
  if (spot.kind === 'car' || spot.kind === 'building') {
    for (const [x, y, z, size] of frame.flames) add(x, y, z, size);
    return flames;
  }
  const count = Math.round(spot.size * 3.6);
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2;
    const r = Math.sqrt(random()) * spot.size;
    const [x, z] = [spot.x + Math.cos(angle) * r, spot.z + Math.sin(angle) * r];
    add(x, terrainHeight(x, z) + 0.02, z, (0.95 + random() * 0.9) * (1 - (r / spot.size) * 0.35));
  }
  return flames;
}

/** A building's window, the roof over it and where its flames are, in the world, from what its spot says of it. */
function buildingFrame(spot) {
  const at = localFrame(spot.x, spot.z, spot.rotation);
  const ground = terrainHeight(spot.x, spot.z);
  const [nx, nz] = { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] }[spot.window];
  // Along the wall: its own X for a wall facing ±Z, its own Z for one facing ±X.
  const [ax, az] = [nz !== 0 ? 1 : 0, nx !== 0 ? 1 : 0];
  const local = (along, out, y) => {
    const p = at(ax * along + nx * out, az * along + nz * out);
    return new THREE.Vector3(p.x, ground + y, p.z);
  };
  const normal = local(0, 1, 0)
    .sub(local(0, 0, 0))
    .normalize();
  const { along = 0, wall, sill = 0.9, eave, ridge, slope } = spot;
  // The roof over the window: its slope down to the eaves when the wall runs along the ridge, its
  // edge at the end of the ridge over a gable. How far the roof comes down from the ridge, across.
  const longWall = (spot.ridgeAxis === 'x') === (nz !== 0);
  const half = Math.min((ridge - eave) / slope, longWall ? wall + 0.3 : Infinity);
  const windowTop = local(along, wall + 0.08, sill + 0.95);
  // A small hut has smaller flames, closer together.
  const small = clamp(wall / 3, 0.6, 1);
  const flames = [];
  // Out of the window, round it and up the wall above it.
  for (const [offset, out, y, size] of [
    [-0.4, 0.3, sill + 0.45, 1.1],
    [0.38, 0.32, sill + 0.4, 1.05],
    [0, 0.45, sill + 0.7, 1.5],
    [-0.2, 0.3, sill + 1.1, 1.05],
    [0.25, 0.28, sill + 1.2, 0.95],
    [-0.55, 0.22, sill + 0.95, 0.75],
    [0.55, 0.22, sill + 0.85, 0.7],
    [0.05, 0.25, sill + 1.65, 0.85],
  ]) {
    const p = local(along + offset * small, wall + out, y);
    flames.push([p.x, p.y, p.z, size * (0.65 + 0.35 * small)]);
  }
  // On the roof: along the eaves over the window and up its slope, or along the gable's edge and in
  // from it, tallest at the ridge.
  const onSlope = (offset, t) => local(along + offset * small, t, ridge - slope * t + 0.05);
  const onGable = (across, inward) => local(across, wall - inward * small, ridge - slope * Math.abs(across) + 0.05);
  const roof = longWall
    ? [
        [-2.1, 0.92, 1.4],
        [-1.3, 0.96, 1.7],
        [-0.45, 0.9, 1.9],
        [0.45, 0.94, 1.85],
        [1.3, 0.9, 1.6],
        [2.1, 0.95, 1.3],
        [-1, 0.55, 2],
        [0.2, 0.5, 2.3],
        [1.2, 0.6, 1.9],
        [-0.4, 0.18, 1.6],
        [0.7, 0.22, 1.4],
      ].map(([offset, t, size]) => [onSlope(offset, t * half), size])
    : [
        [-0.85, 0.3, 1.3],
        [-0.6, 0.35, 1.6],
        [-0.3, 0.3, 1.9],
        [0, 0.35, 2.2],
        [0.3, 0.3, 1.9],
        [0.6, 0.35, 1.6],
        [0.85, 0.3, 1.3],
        [-0.45, 1.3, 1.8],
        [0.1, 1.5, 2.1],
        [0.55, 1.2, 1.7],
      ].map(([across, inward, size]) => [onGable(across * half, inward), size]);
  for (const [p, size] of roof) flames.push([p.x, p.y, p.z, size * (0.5 + 0.75 * small)]);
  const roofMiddle = longWall ? onSlope(0, half * 0.5) : onGable(0, 1.2);
  return {
    flames,
    normal,
    window: local(along, wall + 0.05, sill + 0.45),
    windowTop,
    longWall,
    local,
    smoke: roofMiddle.clone().add(new THREE.Vector3(0, 1.2, 0)),
    // A tap anywhere on the burning end of the building.
    middle: local(along, wall * 0.5, (sill + ridge) / 2),
    extent: Math.max(3.5, wall * 0.8),
    target: (sweep, out) => out.lerpVectors(windowTop, roofMiddle, 0.35 + 0.4 * sweep),
  };
}

/** A building's window lit by the fire, and the soot left above it and on its roof, as their own meshes. */
function buildingMarks(spot, frame) {
  const group = new THREE.Group();
  const look = new THREE.Matrix4().lookAt(new THREE.Vector3(), frame.normal, new THREE.Vector3(0, 1, 0));
  // lookAt points -Z at the target; the window faces out along +Z.
  const facing = new THREE.Quaternion()
    .setFromRotationMatrix(look)
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI));
  const windowMaterial = new THREE.MeshBasicMaterial({
    color: '#ffb04a',
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.95), windowMaterial);
  pane.position.copy(frame.window).addScaledVector(frame.normal, 0.1);
  pane.quaternion.copy(facing);
  const sootMaterial = new THREE.MeshLambertMaterial({
    color: SOOT,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const { sill = 0.9, eave, ridge } = spot;
  const top = frame.longWall ? eave - 0.1 : eave + (ridge - eave) * 0.45;
  const height = top - sill;
  const streak = new THREE.Mesh(new THREE.PlaneGeometry(1.6, height), sootMaterial);
  streak.position.copy(frame.local(spot.along ?? 0, spot.wall + 0.08, sill + height / 2));
  streak.quaternion.copy(facing);
  group.add(streak, pane);
  if (frame.longWall) {
    // A patch on the roof's slope over the window, a little above it.
    const along = spot.along ?? 0;
    const corners = [
      [-1.5, spot.wall + 0.25],
      [1.5, spot.wall + 0.25],
      [1.3, 0.3],
      [-1.3, 0.3],
    ].map(([o, t]) => frame.local(along + o, t, ridge - spot.slope * t + 0.09));
    const geometry = new THREE.BufferGeometry().setFromPoints([
      corners[0],
      corners[1],
      corners[2],
      corners[0],
      corners[2],
      corners[3],
    ]);
    geometry.computeVertexNormals();
    const patch = new THREE.Mesh(geometry, sootMaterial);
    patch.material.side = THREE.DoubleSide;
    group.add(patch);
  }
  return { group, windowMaterial, sootMaterial };
}

/** A car's flames, from under its bonnet and out of its grille, and where the smoke and the water go, in the car's own frame turned into the world. */
function carFrame(spot, car) {
  const { bay } = CARS[spot.model];
  const at = localFrame(spot.x, spot.z, spot.heading);
  const ground = drivingHeight(spot.x, spot.z) + 0.06;
  const local = (x, y, z) => {
    const p = at(x, z);
    return new THREE.Vector3(p.x, ground + y, p.z);
  };
  const mid = (bay.front + bay.back) / 2;
  const flames = [];
  for (const [x, y, z, size] of [
    [-bay.half * 0.55, bay.y - 0.05, bay.front + 0.25, 0.7],
    [bay.half * 0.5, bay.y - 0.05, bay.front + 0.3, 0.65],
    [0, bay.y + 0.05, mid, 0.85],
    [-bay.half * 0.35, bay.y, mid + 0.3, 0.6],
    [bay.half * 0.4, bay.y, mid + 0.25, 0.55],
    [0, bay.y - 0.45, bay.front - 0.12, 0.5],
  ]) {
    const p = local(x, y, z);
    flames.push([p.x, p.y, p.z, size]);
  }
  const middle = local(0, bay.y, mid);
  return {
    flames,
    local,
    smoke: local(0, bay.y + 0.6, mid),
    middle: local(0, 1, 0),
    extent: car.length / 2 + 0.5,
    target: (sweep, out) => out.copy(middle).add(local(bay.half * (sweep - 0.5), 0, 0).sub(local(0, 0, 0))),
  };
}

/** A patch's smoke and where the water goes on it. */
function patchFrame(spot) {
  const ground = terrainHeight(spot.x, spot.z);
  const middle = new THREE.Vector3(spot.x, ground + 0.4, spot.z);
  const across = new THREE.Vector3(spot.ring.z - spot.z, 0, spot.x - spot.ring.x).normalize();
  return {
    smoke: new THREE.Vector3(spot.x, ground + 1.4, spot.z),
    middle: new THREE.Vector3(spot.x, ground + 0.8, spot.z),
    extent: spot.size + 1,
    target: (sweep, out) => out.copy(middle).addScaledVector(across, (sweep - 0.5) * spot.size * 1.2),
  };
}

/** The car at a fire, built from the traffic's model in its own muted colour, and its body's material, to darken it. */
function buildCar(spot) {
  const entry = CARS[spot.model];
  const model = entry.build();
  const swap = new THREE.Color(entry.paint);
  const to = new THREE.Color(spot.paint);
  for (const part of [...model.parts.parts, ...(model.far ? [model.far] : [])]) {
    const colors = part.attributes.color;
    for (let i = 0; i < colors.count; i++) {
      // By the colour it was painted: a part of a model has its shade baked in on top, and keeps it.
      baseColorAt(part, i, tint);
      if (Math.abs(tint.r - swap.r) + Math.abs(tint.g - swap.g) + Math.abs(tint.b - swap.b) < 0.01)
        paintBaseAt(part, i, to);
    }
  }
  const vehicle = createVehicle(model);
  vehicle.body.material = vehicle.body.material.clone();
  if (entry.bonnet) {
    addBonnet(vehicle);
    vehicle.lid.traverse(part => {
      if (!part.geometry) return;
      const colors = part.geometry.attributes.color;
      for (let i = 0; i < colors.count; i++) {
        tint.fromArray(colors.array, i * 3);
        if (tint.r > 0.85 && tint.g > 0.83) to.toArray(colors.array, i * 3);
      }
      part.material = vehicle.body.material;
    });
    openBonnet(vehicle, 0.16);
  }
  vehicle.lamps.emissiveIntensity = 0;
  const pose = { x: spot.x, z: spot.z, heading: spot.heading };
  vehicle.root.position.set(pose.x, drivingHeight(pose.x, pose.z) + 0.06, pose.z);
  vehicle.root.rotation.y = pose.heading;
  return vehicle;
}

/** The people watching from well back, facing the fire, each with an arm of its own to wave once it is out. */
function buildWatchers(spot, toward, random) {
  const group = new THREE.Group();
  const arms = [];
  const parts = new PartsBuilder();
  (spot.watchers ?? []).forEach(({ x, z }, k) => {
    const folk = FOLK[(k + Math.floor(random() * FOLK.length)) % FOLK.length];
    const y = terrainHeight(x, z);
    const ry = Math.atan2(toward.x - x, toward.z - z);
    const body = person({ ...folk, arms: 'left' }).geometry();
    body.applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z));
    parts.parts.push(body);
    const limb = arm(folk.jacket).mesh();
    const shoulder = new THREE.Group();
    shoulder.add(limb);
    const cos = Math.cos(ry);
    const sin = Math.sin(ry);
    shoulder.position.set(x + 0.37 * cos, y + 1.42, z - 0.37 * sin);
    shoulder.rotation.y = ry;
    group.add(shoulder);
    arms.push({ shoulder, phase: random() * Math.PI * 2 });
  });
  if (!parts.isEmpty) group.add(parts.mesh());
  return { group, arms };
}

/**
 * `marks` are the places for the maps, one for each fire, which this keeps up to date.
 */
export function createFireWorld(scene, { marks = [], random = createRandom(9127), spots = FIRE_SPOTS } = {}) {
  const set = createFires(spots, { random });
  const root = new THREE.Group();
  root.name = 'fires';
  root.visible = false;
  scene.add(root);

  // --- The shared meshes: every fire's flames, puffs, glows and the water, in one draw each ----------
  const flames = new THREE.InstancedMesh(
    flameGeometry(),
    new THREE.MeshBasicMaterial({ vertexColors: true }),
    MAX_FLAMES,
  );
  flames.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_FLAMES * 3).fill(1), 3);
  // Each puff of smoke has a colour and how thick it is of its own, thinning away as it rises.
  const puffGeometry = new THREE.IcosahedronGeometry(1, 1);
  // Shaded as if each puff faced up more than it does, so the light falls softly across the column
  // rather than picking out each ball.
  const normals = puffGeometry.attributes.normal;
  const bent = new THREE.Vector3();
  for (let i = 0; i < normals.count; i++) {
    bent.fromBufferAttribute(puffGeometry.attributes.position, i).multiplyScalar(0.55);
    bent.y += 0.8;
    bent.normalize();
    normals.setXYZ(i, bent.x, bent.y, bent.z);
  }
  const fades = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PUFFS).fill(1), 1);
  puffGeometry.setAttribute('fade', fades);
  const smoke = new THREE.InstancedMesh(puffGeometry, fadingMaterial(), MAX_PUFFS);
  smoke.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PUFFS * 3).fill(1), 3);
  const glows = new THREE.InstancedMesh(
    glowGeometry(),
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    spots.length,
  );
  glows.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(spots.length * 3).fill(1), 3);
  // The water: one tube bent along the arc each frame, and the drops it breaks into and the spray
  // where it lands, together.
  const stream = new THREE.Mesh(
    jetGeometry(),
    new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#9cc6e8', emissiveIntensity: 0.32 }),
  );
  stream.visible = false;
  const drops = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshLambertMaterial({
      color: '#e6f4ff',
      emissive: '#a8cfee',
      emissiveIntensity: 0.35,
      flatShading: true,
    }),
    DROPS + SPLASHES,
  );
  for (const mesh of [flames, smoke, glows, drops, stream]) {
    mesh.frustumCulled = false;
    if (mesh.isInstancedMesh) mesh.count = 0;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    root.add(mesh);
  }
  smoke.renderOrder = 3;
  glows.renderOrder = 1;

  // --- Each place: what burns, the people, the ring ----------------------------------------------
  const views = spots.map(spot => {
    const group = new THREE.Group();
    group.visible = false;
    root.add(group);
    const view = { group, spot, colliders: [] };
    if (spot.kind === 'car') {
      view.car = buildCar(spot);
      group.add(view.car.root);
      view.frame = carFrame(spot, view.car);
      view.paint = view.car.body.material.color.clone();
      const f = { x: -Math.sin(spot.heading), z: -Math.cos(spot.heading) };
      view.colliders = view.car.along.map(along => ({
        x: spot.x - f.x * along,
        z: spot.z - f.z * along,
        radius: Math.max(1.05, view.car.half),
      }));
    } else if (spot.kind === 'building') {
      view.frame = buildingFrame(spot);
      Object.assign(view, buildingMarks(spot, view.frame));
      group.add(view.group);
      view.group = group;
    } else {
      view.frame = patchFrame(spot);
      view.scorchMaterial = new THREE.MeshLambertMaterial({
        color: SCORCH,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const scorch = new THREE.Mesh(scorchGeometry(spot.x, spot.z, spot.size * 1.25, random), view.scorchMaterial);
      scorch.receiveShadow = true;
      group.add(scorch, plantsOf(spot, random).mesh({ castShadow: false }));
    }
    view.flames = flamesOf(spot, view.frame, random);
    const watchers = buildWatchers(spot, view.frame.middle, random);
    group.add(watchers.group);
    view.arms = watchers.arms;
    for (const { x, z } of spot.watchers ?? []) view.colliders.push({ x, z, radius: 0.45 });
    const bay = buildBayMarks(RING);
    bay.group.visible = false;
    root.add(bay.group);
    view.bay = bay;
    view.ringGround = drivingHeight(spot.ring.x, spot.ring.z);
    // The glow at night lies on the ground under the fire, as wide as it.
    view.glow = {
      x: view.frame.smoke.x,
      y: (spot.kind === 'car' ? drivingHeight(spot.x, spot.z) : terrainHeight(spot.x, spot.z)) + 0.12,
      z: view.frame.smoke.z,
      size: spot.kind === 'car' || spot.kind === 'building' ? 6 : spot.size * 2.2,
    };
    view.smokeColor = new THREE.Color(SMOKE[spot.kind]);
    // Each column's puffs are at their own place in the rise.
    view.offset = random();
    return view;
  });

  // --- The monitor and the water ---------------------------------------------------------------
  const nozzle = new THREE.Vector3();
  const barrel = new THREE.Vector3();
  const target = new THREE.Vector3();
  const velocity = new THREE.Vector3();
  const point = new THREE.Vector3();
  const along = new THREE.Vector3();
  const landing = new THREE.Vector3();
  const dummy = new THREE.Object3D();
  const forward = new THREE.Vector3(0, 0, 1);
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const inverse = new THREE.Matrix4();
  /** The jet as it is now: from where, how fast, and how long its water is in the air. */
  const jet = { flight: 1.2, speed: 0, shown: false };
  /** How the monitor is turned now, and towards what it turns while the water is on. */
  const monitorPose = { yaw: 0, pitch: 0 };
  let clock = 0;
  let duty = false;
  /** How dark it is, for the smoke lit from below at night. */
  let darkness = 0;
  const colliders = [];

  /** The world's pitch and yaw that lands the water on `target` from `from`: a believable arc, higher for further off. */
  function aimAt(from, to) {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const distance = Math.max(1, Math.hypot(dx, dz));
    const pitch = clamp(Math.atan2(to.y - from.y, distance) + 0.4 + distance * 0.007, 0.15, 0.95);
    return { yaw: Math.atan2(-dx, -dz), pitch, distance };
  }

  /** Works out the arc of the water from the nozzle at `from` pointing along `direction` to come down at `to`'s distance: its speed and how long it is in the air. */
  function solveJet(from, direction, to) {
    const flat = Math.hypot(direction.x, direction.z) || 1e-6;
    const distance = Math.max(1, ((to.x - from.x) * direction.x + (to.z - from.z) * direction.z) / flat);
    const cos = flat;
    const tan = direction.y / flat;
    const rise = to.y - from.y;
    const below = Math.max(0.4, distance * tan - rise);
    const speed = Math.min(40, Math.sqrt((GRAVITY * distance * distance) / (2 * cos * cos * below)));
    jet.speed = speed;
    jet.flight = distance / (speed * cos);
  }

  /** Where the water is `time` seconds after leaving the nozzle. */
  const waterAt = (time, out) =>
    out
      .copy(nozzle)
      .addScaledVector(barrel, jet.speed * time)
      .add(point.set(0, (-GRAVITY * time * time) / 2, 0));

  /** Turns the monitor (or a point over the cab's front, for a vehicle without one) towards the fire, as far as `set.aim` says, and finds where the water leaves it. */
  function aim(car, fire) {
    const monitor = car.monitor;
    const view = fire ? views[set.fires.indexOf(fire)] : null;
    if (view) view.frame.target(0.5 + 0.5 * Math.sin(clock * 0.55), target);
    const ease = smoothstep(set.aim, 0, 1);
    if (monitor) {
      monitor.nozzle.updateWorldMatrix(true, false);
      monitor.nozzle.getWorldPosition(nozzle);
      if (view) {
        // The way the water should leave, seen from what the monitor stands on, so the body's lean on
        // its springs and the slope it stands on are taken off.
        const wanted = aimAt(nozzle, target);
        const parent = monitor.yaw.parent;
        parent.updateWorldMatrix(true, false);
        along
          .set(
            -Math.sin(wanted.yaw) * Math.cos(wanted.pitch),
            Math.sin(wanted.pitch),
            -Math.cos(wanted.yaw) * Math.cos(wanted.pitch),
          )
          .transformDirection(inverse.copy(parent.matrixWorld).invert());
        monitorPose.yaw = Math.atan2(-along.x, -along.z);
        monitorPose.pitch = Math.atan2(along.y, Math.hypot(along.x, along.z));
      }
      monitor.yaw.rotation.y = monitorPose.yaw * ease;
      monitor.pitch.rotation.x = monitorPose.pitch * ease;
      monitor.nozzle.updateWorldMatrix(true, false);
      monitor.nozzle.getWorldPosition(nozzle);
      barrel.set(0, 0, -1).transformDirection(monitor.nozzle.matrixWorld);
    } else {
      // Without a monitor of its own, over the middle of the front of the cab.
      const roof = car.spec?.tent?.[1] ?? 2;
      const front = car.size?.front ?? 2;
      nozzle.set(0, roof + 0.45, -front + 1.1);
      car.root.localToWorld(nozzle);
      if (view) {
        const wanted = aimAt(nozzle, target);
        barrel.set(
          -Math.sin(wanted.yaw) * Math.cos(wanted.pitch),
          Math.sin(wanted.pitch),
          -Math.cos(wanted.yaw) * Math.cos(wanted.pitch),
        );
      }
    }
    if (view) solveJet(nozzle, barrel, target);
  }

  /**
   * Bends the jet along its arc between `tail` and `head`, seconds after leaving the nozzle: as
   * wide as its mouth as it leaves, swelling thick and whole, then thinning as it goes, with ripples
   * running out along it. Over its last few metres it breaks into drops, and where it lands (once
   * it has, `landed`) it splashes.
   */
  function drawJet(tail, head, landed) {
    const flight = jet.flight;
    const end = Math.min(head, flight * 0.95);
    // Across the arc: it stays in one upright plane, so the tube never twists.
    side.set(barrel.z, 0, -barrel.x);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize();
    const { position, normal, color } = stream.geometry.attributes;
    stream.visible = end > tail;
    if (stream.visible) {
      for (let r = 0; r <= JET_RINGS; r++) {
        const time = tail + ((end - tail) * r) / JET_RINGS;
        const u = time / flight;
        waterAt(time, along);
        velocity.copy(barrel).multiplyScalar(jet.speed);
        velocity.y -= GRAVITY * time;
        velocity.normalize();
        up.crossVectors(side, velocity);
        // A gentle sway, growing towards the end, and ripples running outwards.
        along.addScaledVector(side, Math.sin(time * 9 - clock * 7) * 0.05 * u);
        const ripple = Math.sin(time * 34 - clock * 15);
        // As wide as the barrel's mouth where it leaves, it swells over its first few metres.
        const swell = 0.2 + 0.8 * smoothstep(u, 0, 0.2);
        let radius = (0.21 - 0.13 * u) * swell * (1 - smoothstep(u, BREAK - 0.15, 0.95)) + 0.012;
        radius *= 1 + 0.12 * ripple;
        // The first of it to leave, and the last, come to a point.
        if (r === JET_RINGS && head < flight * 0.95) radius *= 0.35;
        if (r === 0 && tail > 0) radius *= 0.35;
        const shade = 0.9 + 0.1 * Math.sin(time * 26 - clock * 18);
        tint.copy(WATER).multiplyScalar(shade);
        for (let k = 0; k < JET_SIDES; k++) {
          const angle = (k / JET_SIDES) * Math.PI * 2;
          point.copy(side).multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle));
          const i = r * JET_SIDES + k;
          normal.setXYZ(i, point.x, point.y, point.z);
          position.setXYZ(i, along.x + point.x * radius, along.y + point.y * radius, along.z + point.z * radius);
          color.setXYZ(i, tint.r, tint.g, tint.b);
        }
      }
      position.needsUpdate = normal.needsUpdate = color.needsUpdate = true;
    }
    // The drops it breaks into, flowing on along the arc and spreading as they go.
    let n = 0;
    const rate = 1 / ((1 - BREAK) * flight);
    for (let k = 0; k < DROPS; k++) {
      const age = (k / DROPS + clock * rate * 0.7 + hash(k, 1)) % 1;
      const time = flight * (BREAK + (1 - BREAK) * age);
      if (time < tail || time > head) continue;
      waterAt(time, dummy.position);
      velocity.copy(barrel).multiplyScalar(jet.speed);
      velocity.y -= GRAVITY * time;
      up.crossVectors(side, velocity).normalize();
      const spread = 0.15 + age * 0.75;
      dummy.position.addScaledVector(side, (hash(k, 2) - 0.5) * spread);
      dummy.position.addScaledVector(up, (hash(k, 3) - 0.5) * spread * 0.6);
      dummy.quaternion.setFromUnitVectors(forward, velocity.normalize());
      const size = 0.075 * (1 - 0.35 * age) * (0.7 + 0.6 * hash(k, 4));
      dummy.scale.set(size, size, size * 2.6);
      dummy.updateMatrix();
      drops.setMatrixAt(n++, dummy.matrix);
    }
    // The spray where it comes down: drops thrown up and out, falling back.
    if (landed) {
      waterAt(flight, landing);
      for (let k = 0; k < SPLASHES; k++) {
        const age = (clock / 0.75 + k / SPLASHES) % 1;
        const angle = k * 2.399 + Math.floor(clock / 0.75 + k / SPLASHES) * 1.3;
        const out = 1.1 + (k % 3) * 0.45;
        dummy.position.set(
          landing.x + Math.cos(angle) * out * age,
          landing.y + 0.1 + 2.4 * age - 3.2 * age * age,
          landing.z + Math.sin(angle) * out * age,
        );
        dummy.quaternion.identity();
        dummy.scale.setScalar(0.08 + 0.05 * (1 - age));
        dummy.updateMatrix();
        drops.setMatrixAt(n++, dummy.matrix);
      }
    }
    drops.count = n;
    drops.instanceMatrix.needsUpdate = true;
  }

  /**
   * Lays one fire's column of smoke into the puffs from `start`, as big as `amount` (0 to 1),
   * turning to steam as `steam` goes from 0 to 1. Each puff is of its own size and shape and a
   * little to one side, so they never line up; they spread, widen and thin away as they rise, and
   * the wind carries the top of the column off to one side. Returns where it got to.
   */
  function layColumn(view, start, amount, steam) {
    const { spot, frame } = view;
    const height = (spot.kind === 'building' ? 64 : spot.kind === 'car' ? 46 : 52) * (0.35 + 0.65 * amount);
    const wide = spot.kind === 'building' ? 1.25 : spot.kind === 'car' ? 0.95 : 1.1;
    const base = frame.smoke;
    const rise = 22 - steam * 6;
    let n = start;
    const count = Math.round(PUFFS * Math.max(0.3, amount));
    for (let i = 0; i < count && n < MAX_PUFFS; i++) {
      const seed = i + view.offset * 97;
      // Evenly up the column, each a little ahead of or behind its place, so there are no gaps.
      const u = (((clock / rise + (i + 0.7 * hash(seed, 2)) / PUFFS + view.offset) % 1) + 1) % 1;
      const angle = hash(seed, 3) * Math.PI * 2;
      const out = (0.2 + 3.8 * u) * Math.sqrt(hash(seed, 4)) * wide;
      const lean = u ** 1.7 * height * 0.42;
      const sway = Math.sin(clock * 0.3 + i * 1.7) * (0.2 + 1.4 * u);
      dummy.position.set(
        base.x + WIND.x * lean + Math.cos(angle) * out + WIND.z * sway,
        base.y + u * height,
        base.z + WIND.z * lean + Math.sin(angle) * out - WIND.x * sway,
      );
      const size =
        (0.8 + 4.6 * u ** 0.8) *
        (0.6 + 0.75 * hash(seed, 5)) *
        wide *
        Math.min(1, 0.35 + u * 8) *
        (0.55 + 0.45 * amount);
      dummy.scale.set(
        size * (0.8 + 0.4 * hash(seed, 6)),
        size * (0.65 + 0.25 * hash(seed, 7)),
        size * (0.8 + 0.4 * hash(seed, 8)),
      );
      dummy.rotation.set(hash(seed, 9) * 3, clock * 0.04 + hash(seed, 10) * 6, 0);
      dummy.updateMatrix();
      smoke.setMatrixAt(n, dummy.matrix);
      // Thick low down, thinning away towards the top.
      fades.setX(n, Math.min(1, u * 18) * (1 - smoothstep(u, 0.4, 1)) * (0.7 + 0.3 * hash(seed, 11)));
      tint
        .copy(view.smokeColor)
        .lerp(TOP_COLOR, u * 0.6)
        .lerp(STEAM_COLOR, steam);
      // At night the fire lights the foot of its smoke from below.
      const lit = darkness * (1 - steam) * Math.max(0, 1 - u / 0.5) * 0.8 * amount;
      if (lit > 0) tint.lerp(EMBER, lit);
      smoke.setColorAt(n, tint);
      n++;
    }
    return n;
  }

  /** The mist where the water comes down: white puffs that swell, drift up and thin away. */
  function layMist(start) {
    let n = start;
    for (let k = 0; k < 6 && n < MAX_PUFFS; k++) {
      const age = (clock / 2.2 + k / 6) % 1;
      dummy.position.set(
        landing.x + Math.cos(k * 2.1) * 1.1 + WIND.x * age * 2.5,
        landing.y + 0.3 + age * 3.4,
        landing.z + Math.sin(k * 2.1) * 1.1 + WIND.z * age * 2.5,
      );
      dummy.scale.setScalar((0.35 + age * 1.1) * Math.min(1, age * 6));
      dummy.rotation.set(k, k * 0.5, 0);
      dummy.updateMatrix();
      smoke.setMatrixAt(n, dummy.matrix);
      smoke.setColorAt(n, STEAM_COLOR);
      fades.setX(n, 1 - age);
      n++;
    }
    return n;
  }

  /** Hides everything, the maps' places too: off duty. */
  function hideAll() {
    root.visible = false;
    colliders.length = 0;
    flames.count = smoke.count = glows.count = drops.count = 0;
    stream.visible = false;
    for (const mark of marks) mark.shown = false;
  }

  return {
    set,
    /** Circles round the burning cars and the people watching near the player, for collisions. */
    colliders,
    /**
     * Moves things on after the car has been driven and drawn for the frame. `state` is the car's
     * driving state and `car` the car (for its monitor). `duty` is true while it is the fire
     * engine, `free` false while it can't stop for a fire, `night` how dark it is and `eye` where
     * the camera is. `eased` is as for stepFires.
     */
    update(dt, state, car, { duty: onDuty = false, free = true, night = 0, eye = state, eased = true } = {}) {
      clock += dt;
      darkness = night;
      const was = duty;
      duty = onDuty;
      stepFires(set, dt, state, { duty, free, flight: jet.flight, random, eased });
      if (!duty) {
        if (was || root.visible) hideAll();
        // Off duty, a monitor turned towards a fire goes back to rest.
        if (was && car.monitor) car.monitor.yaw.rotation.y = car.monitor.pitch.rotation.x = 0;
        monitorPose.yaw = monitorPose.pitch = 0;
        return;
      }
      root.visible = true;
      colliders.length = 0;
      let flameCount = 0;
      let puffCount = 0;
      let glowCount = 0;
      set.fires.forEach((fire, index) => {
        const view = views[index];
        const { spot } = view;
        const shown = fire.status !== 'away';
        const away = Math.hypot(spot.x - eye.x, spot.z - eye.z);
        const near = shown && away < NEAR;
        view.group.visible = near;
        const mark = marks[index];
        if (mark) {
          mark.shown = fire.status === 'burning';
          mark.x = spot.x;
          mark.z = spot.z;
        }
        // The ring and its arrow beside a fire that burns, while the fire engine is near and not at it.
        const ringShown =
          fire.status === 'burning' &&
          set.busy !== fire &&
          Math.hypot(spot.ring.x - state.x, spot.ring.z - state.z) < RING_SEEN;
        view.bay.group.visible = ringShown;
        if (ringShown) {
          view.bay.ring.position.set(spot.ring.x, view.ringGround + 0.2, spot.ring.z);
          view.bay.arrow.position.set(spot.ring.x, view.ringGround + 4.6 + Math.sin(clock * 2.4) * 0.45, spot.ring.z);
        }
        if (!shown) return;
        if (near && Math.hypot(spot.x - state.x, spot.z - state.z) < SOLID) colliders.push(...view.colliders);
        const burning = fire.status === 'burning';
        const heat = burning ? fire.heat : 0;
        // The flames, each going out as the heat falls below its own level.
        if (near && heat > 0) {
          for (const flame of view.flames) {
            if (flameCount >= MAX_FLAMES) break;
            const size = flame.size * smoothstep(heat, flame.level - 0.12, flame.level + 0.12) * (0.55 + 0.45 * heat);
            if (size < 0.02) continue;
            const t = clock + flame.phase;
            const tall = size * (1 + 0.16 * Math.sin(t * 5.3) + 0.08 * Math.sin(t * 8.7));
            const wide = size * (1 + 0.07 * Math.sin(t * 6.1 + 1));
            dummy.position.set(flame.x, flame.y, flame.z);
            dummy.rotation.set(0.1 * Math.sin(t * 2.3), t * 0.4, 0.1 * Math.sin(t * 1.9));
            dummy.scale.set(wide, tall, wide);
            dummy.updateMatrix();
            flames.setMatrixAt(flameCount, dummy.matrix);
            flames.setColorAt(flameCount, tint.setRGB(1, flame.yellow ? 1.12 : 1, flame.yellow ? 0.8 : 1));
            flameCount++;
          }
          // The glow under it, at night.
          dummy.position.set(view.glow.x, view.glow.y, view.glow.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(view.glow.size * (0.6 + 0.4 * heat));
          dummy.updateMatrix();
          glows.setMatrixAt(glowCount, dummy.matrix);
          const level = 0.4 * night * heat * (0.92 + 0.08 * Math.sin(clock * 6.3 + index));
          glows.setColorAt(glowCount, tint.setRGB(level, level, level));
          glowCount++;
        }
        // The smoke, seen from far off: grey while it burns, white steam once the water is on it, thinning away once it is out.
        const steamLeft = burning ? 1 : Math.max(0, 1 - fire.time / STEAM);
        if (away < SMOKE_FAR && steamLeft > 0) {
          const amount = burning ? 0.45 + 0.55 * heat : 0.45 * steamLeft;
          const steam = burning ? (set.busy === fire ? 1 - heat : 0) : 1;
          puffCount = layColumn(view, puffCount, amount, Math.min(1, steam * 1.4));
        }
        if (!near) return;
        // What burned, dark while it burns and wet once it is out, fading back.
        const dark = burning ? 0.5 + 0.3 * (1 - heat) : 0.8 * fire.wet;
        if (view.scorchMaterial) view.scorchMaterial.opacity = dark;
        if (view.car) {
          const body = view.car.body.material.color;
          body.copy(view.paint).lerp(tint.set(SOOT), burning ? 0.25 + 0.3 * (1 - heat) : 0.55 * fire.wet);
        }
        if (view.sootMaterial) {
          view.sootMaterial.opacity = burning ? 0.5 + 0.4 * (1 - heat) : 0.85 * fire.wet;
          view.windowMaterial.color.set(burning ? '#ffb04a' : '#2a2522');
          view.windowMaterial.color.lerp(tint.set('#3a2c22'), burning ? 1 - heat : 0);
          view.windowMaterial.opacity = burning ? 0.35 + 0.65 * heat : fire.wet;
        }
        // Once it is out, the people watching wave for a little while.
        const waving = !burning && fire.time < 9 ? Math.min(1, fire.time * 2, (9 - fire.time) * 1.5) : 0;
        for (const { shoulder, phase } of view.arms) {
          shoulder.rotation.z = waving * (2.5 + 0.35 * Math.sin(clock * 7 + phase));
        }
      });
      // The mist and the spray where the water lands, and the arc itself.
      const fire = set.busy;
      const spraying = set.phase === 'spraying';
      const returning = set.phase === 'returning';
      if (fire && (set.phase === 'aiming' || spraying || returning)) aim(car, fire);
      else if (car.monitor && (monitorPose.yaw || monitorPose.pitch)) {
        monitorPose.yaw = monitorPose.pitch = 0;
        car.monitor.yaw.rotation.y = 0;
        car.monitor.pitch.rotation.x = 0;
      }
      const head = spraying ? set.time : returning ? jet.flight : 0;
      const tail = returning ? set.time : 0;
      const landed = (spraying && set.time > jet.flight) || (returning && set.time < jet.flight);
      jet.shown = spraying || (returning && set.time < jet.flight);
      if (jet.shown) drawJet(tail, Math.min(head, jet.flight), landed);
      else {
        drops.count = 0;
        stream.visible = false;
      }
      if (landed) puffCount = layMist(puffCount);
      flames.count = flameCount;
      smoke.count = puffCount;
      glows.count = glowCount;
      for (const mesh of [flames, smoke, glows]) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      fades.needsUpdate = true;
    },
    /** The driver's input as the fires allow it: held still while the water is on, and eased into a ring. */
    guide: (input, state) => guided(set, input, state),
    /** True while the fire engine is held still for the water. */
    holding: () => set.held,
    /** The most speed the fire engine is eased to just now. */
    cap: () => set.cap,
    /** A tap's ray (a Ray): true if it is on a fire near enough to the fire engine, which then puts it out. */
    tap(ray, state) {
      if (!duty) return false;
      let best = null;
      let bestDistance = Infinity;
      set.fires.forEach((fire, index) => {
        if (fire.status !== 'burning') return;
        const { spot, frame } = views[index];
        if (Math.hypot(spot.x - state.x, spot.z - state.z) > REACH) return;
        const sphere = new THREE.Sphere(frame.middle, frame.extent + 1);
        const hit = ray.intersectSphere(sphere, point);
        if (!hit) return;
        const distance = hit.distanceTo(ray.origin);
        if (distance < bestDistance) [best, bestDistance] = [fire, distance];
      });
      return Boolean(best) && douse(set, best, state);
    },
    /** Starts the fire `id` of FIRE_SPOTS now, or puts it out at once with `out` (for the screenshots and the browser tests). */
    force(id, out = false) {
      const fire = set.fires.find(entry => entry.id === id);
      if (!fire) return false;
      if (set.busy === fire) Object.assign(set, { busy: null, phase: 'idle', aim: 0 });
      Object.assign(
        fire,
        out ? { status: 'out', heat: 0, wet: 1, time: 0 } : { status: 'burning', heat: 1, wet: 0, time: 0 },
      );
      return true;
    },
    getState: () => ({
      duty,
      fires: set.fires.map(({ id, status, heat, wet }) => ({
        id,
        status,
        heat: +heat.toFixed(2),
        wet: +wet.toFixed(2),
      })),
      burning: set.fires.filter(fire => fire.status === 'burning').length,
      busy: set.busy?.id ?? null,
      phase: set.phase,
      aim: +set.aim.toFixed(2),
      held: set.held,
      cap: set.cap,
      timer: set.timer,
      jet: {
        shown: jet.shown,
        flight: +jet.flight.toFixed(2),
        drops: drops.count,
        // Where the water comes down.
        landing: jet.shown
          ? waterAt(jet.flight, new THREE.Vector3())
              .toArray()
              .map(v => +v.toFixed(2))
          : null,
      },
      flames: flames.count,
      puffs: smoke.count,
      marks: marks.filter(mark => mark.shown).length,
      colliders: colliders.length,
      monitor: { yaw: +monitorPose.yaw.toFixed(3), pitch: +monitorPose.pitch.toFixed(3) },
      nozzle: nozzle.toArray().map(v => +v.toFixed(2)),
    }),
  };
}
