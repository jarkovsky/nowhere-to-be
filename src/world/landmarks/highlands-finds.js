// What people have left in the highlands, and the rocks that look like someone: the cairns along the old way and the shelter by
// the road, the stakes through the ford, two trolls the sun caught, an aeroplane on the black sand, a footbridge over the river's gut,
// a sheepfold, a turf hut with a hot pool, and a truck that has stopped for the night by a tent. The things are
// modelled in Blender (see models/README.md); where each stands is here, in metres from the middle of the land.
import * as THREE from 'three';
import { clamp, createRandom, smoothstep, valueNoise } from '../../core/math.js';
import { satinMaterial } from '../../vehicles/modelled.js';
import { PartsBuilder, createSmoke, vertexColorMaterial } from '../build.js';
import { glowMaterial, glowPoints, setGlow } from '../glow.js';
import { HIGHLANDS, HIGHLANDS_LIE } from '../highlands.js';
import { model } from '../models.js';
import { terrainHeight } from '../terrain.js';
import { building } from './homes.js';
import { foldWalls, wallPieces } from './highlands-fold.js';
import { poolGeometry } from './highlands-geyser.js';
import { softDisc } from './highlands-kit.js';
import { sealsOn } from './highlands-wild.js';

const { place, river, floorHalf } = HIGHLANDS_LIE;
const LOOP = HIGHLANDS.ways.find(({ id }) => id === 'highlands-loop');

/** The glow of the lamps out here, one for all of them and every visit. */
const LAMPS = glowMaterial('#ffbe68');
/** The same for the hut's, which is lit when someone stops there. */
const WELCOME = glowMaterial('#ffb45c');

/** The way something faces, as a turn about the upright, from which way its front looks. */
const facing = (dx, dz) => Math.atan2(dx, dz);

/**
 * Sets `parts` down in `group` at a local place, turned `ry`, with the plain shape `far` drawn for it from `apart` metres. Gives back
 * { x, y, z, ry, mesh, at(lx, ly, lz) }, `at` being a place in the frame of the thing.
 */
function setDown(group, parts, [lx, lz], { ry = 0, y = null, far = null, apart = 150, sunk = 0 } = {}) {
  const [x, z] = place([lx, lz]);
  const stands = (y ?? terrainHeight(x, z)) - sunk;
  const mesh = parts.mesh();
  let root = mesh;
  if (far) {
    const plain = far.mesh();
    plain.castShadow = false;
    root = new THREE.LOD().addLevel(mesh, 0).addLevel(plain, apart);
  }
  root.position.set(x, stands, z);
  root.rotation.y = ry;
  group.add(root);
  const [c, s] = [Math.cos(ry), Math.sin(ry)];
  return {
    x,
    y: stands,
    z,
    ry,
    mesh,
    at: (px, py, pz) => new THREE.Vector3(x + px * c + pz * s, stands + py, z - px * s + pz * c),
  };
}
/**
 * Lets go of the plain colours of the model kept as `name`, which homes.js asks it for and it would keep for good: it works them out
 * again when they are next wanted.
 */
function forget(name) {
  for (const { shape } of model(name).nodes.values()) if (shape) shape.base = null;
}
/** A whole building model, and its plain shape. */
function whole(name, from) {
  const near = new PartsBuilder();
  from.add(near);
  const plain = new PartsBuilder();
  from.add(plain, {}, ['far']);
  forget(name);
  return { near, plain };
}
/** The shape `name` of a building model and its plain one, about their own origins, for a scatter. */
function nearAndFar(from, name) {
  const [geometry, far] = [name, 'far'].map(node => {
    const parts = new PartsBuilder();
    from.addAlone(parts, node);
    return parts.geometry();
  });
  return { geometry, far };
}
/** A round obstacle in the frame of something set down. */
const round = (one, x, z, radius) => {
  const at = one.at(x, 0, z);
  return { x: at.x, z: at.z, radius };
};

// --- The cairns and the shelter -----------------------------------------------------------

/** The small ones beside the track, as places on it: how far along, and to which side. They stand where the way turns. */
const BESIDE = [
  [36, 1],
  [168, -1],
  [330, 1],
  [566, -1],
  [700, 1],
  [905, -1],
  [1172, 1],
  [1515, -1],
  [1655, 1],
];

/** What a raven can sit on along the loop: the cairns, two of the stakes, and stones on the ground where there is neither for long. */
export function perchesAlong() {
  const cairns = model('cairns');
  if (!cairns) return [];
  const perches = [];
  const put = (s, side, off, up) => {
    const p = LOOP.path.at(s);
    const [x, z] = [p.x - p.dz * off * side, p.z + p.dx * off * side];
    perches.push({ s, x, y: terrainHeight(x, z) + up, z });
  };
  BESIDE.forEach(([s, side], k) => {
    const { geometry } = cairns.node(k % 3 === 1 ? 'heap' : 'small');
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    put(s, side, LOOP.half + 2.3, geometry.boundingBox.max.y * 1.15 - 0.08);
  });
  for (const s of [250, 480, 800, 1040, 1290, 1400]) put(s, 1, LOOP.half + 2.6, 0);
  return perches;
}

export function buildCairns(group, obstacles) {
  const cairns = building('cairns');
  if (!cairns) return {};
  const heaps = new PartsBuilder();
  const stand = (name, x, z, ry, size = 1) => {
    const origin = cairns.hinge(name);
    const [c, s] = [Math.cos(ry), Math.sin(ry)];
    const part = new PartsBuilder();
    cairns.addAlone(part, name);
    const at = new THREE.Matrix4().compose(
      new THREE.Vector3(x, terrainHeight(x, z) - 0.06, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry),
      new THREE.Vector3(size, size, size),
    );
    heaps.add(part.geometry(), null, at);
    return { origin, c, s };
  };
  BESIDE.forEach(([s, side], k) => {
    const p = LOOP.path.at(s);
    const off = LOOP.half + 2.3;
    const [x, z] = [p.x - p.dz * off * side, p.z + p.dx * off * side];
    if (HIGHLANDS.wayAt(x, z, 1.4)) return;
    stand(k % 3 === 1 ? 'heap' : 'small', x, z, k * 2.1, 1.15);
    obstacles.push({ x, z, radius: 0.6 });
  });
  // The tall one on the slope, with a hollow under its cap that looks down to the plain: on some nights a lamp burns in it.
  const [x, z] = place([-20, 325]);
  const ry = facing(0.15, -1);
  stand('tall', x, z, ry, 1.25);
  obstacles.push({ x, z, radius: 1.1 });
  forget('cairns');
  const mesh = heaps.mesh();
  group.add(mesh);
  const y = terrainHeight(x, z) + 1.22 * 1.25;
  group.add(
    glowPoints(
      [{ at: [x + Math.sin(ry) * 0.5, y, z + Math.cos(ry) * 0.5], size: 3.4, facing: [Math.sin(ry), 0, Math.cos(ry)] }],
      LAMPS,
    ),
  );
  return {
    occluders: [mesh],
    // One lamp for all of the land's: whoever is nearest sets it, and they burn alike.
    update: (_dt, night) => setGlow(LAMPS, smoothstep(night, 0.45, 0.8)),
  };
}

export function buildShelter(group, obstacles) {
  const shelter = building('emergencyhut');
  if (!shelter) return {};
  const { near, plain } = whole('emergencyhut', shelter);
  const hut = setDown(group, near, [97, 373], { ry: facing(-0.86, -0.5), far: plain, sunk: 0.1 });
  obstacles.push(round(hut, -0.9, 0, 2.3), round(hut, 0.9, 0, 2.3), round(hut, 0, 2.6, 0.8));
  const smoke = createSmoke(group, hut.at(...turned(shelter, 'smoke')), { count: 5, rise: 6, size: 0.4 });
  const lamp = hut.at(...turned(shelter, 'lamp'));
  group.add(glowPoints([{ at: lamp.toArray(), size: 3.6 }], LAMPS));
  let time = 0;
  return {
    occluders: [hut.mesh],
    update(dt, night) {
      time += dt;
      smoke.update(time);
      setGlow(LAMPS, smoothstep(night, 0.45, 0.8));
    },
  };
}
/** Where a point of a building's file is in the frame it is set down in. */
const turned = (one, name) => one.hinge(name).toArray();

// --- The stakes through the ford ----------------------------------------------------------

export function plantStakes({ scatter, obstacles }) {
  const stake = building('fordstake');
  if (!stake) return;
  const items = [];
  let last = -Infinity;
  for (const { s, x, z, dx, dz } of LOOP.path.samples) {
    const { distance, s: down } = river.nearest(x, z);
    // Where the loop goes over the bars and their branches, and a little way up either bank.
    if (distance > floorHalf(down) + 14 || s - last < 12 || s > 640) continue;
    last = s;
    const off = LOOP.half + 1.7;
    const [px, pz] = [x - dz * off, z + dx * off];
    // Each leans its own way: the ice and the floods have pushed them out of true.
    const k = items.length;
    const matrix = new THREE.Matrix4().makeRotationY(k * 2.4);
    matrix.scale(new THREE.Vector3(1, 0.94 + 0.16 * valueNoise(k * 1.7, 1, 3), 1));
    items.push({ matrix: matrix.setPosition(px, terrainHeight(px, pz), pz) });
    obstacles.push({ x: px, z: pz, radius: 0.2 });
  }
  scatter.add({ ...nearAndFar(stake, 'stake'), near: 45, range: 260, shadows: true, items });
}

// --- The posts to winch to ----------------------------------------------------------------

/** One by each of the places on the hard trail where a car is held: the winch puts its strap round it. */
export function plantWinchPosts({ land, scatter, obstacles }) {
  const post = building('winchpost');
  if (!post) return;
  const items = land.anchors.map(({ x, z }, k) => ({
    matrix: new THREE.Matrix4().makeRotationY(k * 1.9).setPosition(x, terrainHeight(x, z), z),
  }));
  scatter.add({ ...nearAndFar(post, 'post'), near: 60, range: 320, shadows: true, items });
  obstacles.push(...land.anchors.map(anchor => ({ ...anchor, radius: 0.62 })));
}

// --- The trolls ---------------------------------------------------------------------------

export function buildTrolls(group, obstacles) {
  const trolls = building('trolls');
  if (!trolls) return {};
  // Paler than the lava they stand on, or the evening finds nothing of their faces.
  const weathered = new THREE.Color(1.5, 1.4, 1.28);
  const [near, plain] = [undefined, ['far.one', 'far.two']].map(names => {
    const stone = new PartsBuilder();
    trolls.add(stone, {}, names);
    return new PartsBuilder().add(stone.geometry(), weathered);
  });
  forget('trolls');
  // They look north of west, so that the last of the sun, which goes down north-west of them, comes in under their brows from one side.
  const pair = setDown(group, near, [-231, 21], { ry: facing(-0.93, -0.37), far: plain, apart: 210, sunk: 0.15 });
  obstacles.push(round(pair, -1.7, 0, 2.3), round(pair, 2.45, 0.35, 1.8), round(pair, 0.4, 0.4, 1.7));
  return { occluders: [pair.mesh] };
}

// --- The aeroplane ------------------------------------------------------------------------

export function buildPlane(group, obstacles) {
  const plane = building('silverplane');
  if (!plane) return {};
  const { near, plain } = whole('silverplane', plane);
  const lies = setDown(group, near, [-70, 130], { ry: facing(0.82, 0.57), far: plain, apart: 170 });
  for (let k = 0; k < 7; k++) obstacles.push(round(lies, 0, 6.4 - k * 2.1, 1.35));
  for (const side of [-1, 1])
    for (const [x, z] of [
      [2.7, 2.3],
      [2.6, 0.6],
      [3.6, 0.8],
      [2.2, -0.9],
    ])
      obstacles.push(round(lies, side * x, z, 0.85));
  return { occluders: [lies.mesh] };
}

// --- The footbridge over the gut ----------------------------------------------------------

export function buildFootbridge(group, obstacles) {
  const bridge = building('cablebridge');
  if (!bridge) return {};
  // Straight across the river where it is narrowest, its deck as high as the lower bank.
  const [x, z] = place([-108, -92]);
  const p = river.at(river.nearest(x, z).s);
  const ry = facing(-p.dz, p.dx);
  const bank = side => terrainHeight(p.x - p.dz * 14 * side, p.z + p.dx * 14 * side);
  const y = Math.max(bank(-1), bank(1));
  const ends = new PartsBuilder();
  bridge.add(ends, {}, ['ends']);
  const plain = new PartsBuilder();
  bridge.add(plain, {}, ['far']);
  const local = [p.x - HIGHLANDS.x, p.z - HIGHLANDS.z];
  const still = setDown(group, ends, local, { ry, y });
  const deck = new PartsBuilder();
  bridge.addAlone(deck, 'span');
  forget('cablebridge');
  const span = deck.mesh();
  const hung = new THREE.Group();
  const far = plain.mesh();
  far.castShadow = false;
  hung.position.set(still.x, y, still.z);
  hung.rotation.y = ry;
  const lod = new THREE.LOD().addLevel(span, 0).addLevel(far, 120);
  const hinge = bridge.hinge('span');
  span.position.copy(hinge);
  hung.add(lod);
  group.add(hung);
  for (const end of [-1, 1]) obstacles.push(round(still, 0, end * 14.6, 1.5));
  let time = 0;
  return {
    update(dt) {
      time += dt;
      // It sways a little in the wind off the ice, more in some gusts than in others.
      const gust = 0.5 + 0.5 * Math.sin(time * 0.31) * Math.sin(time * 0.17 + 1);
      span.rotation.z = Math.sin(time * 1.5) * 0.03 * gust;
      span.position.x = hinge.x + Math.sin(time * 1.5 + 0.6) * 0.08 * gust;
    },
  };
}

// --- The sheepfold ------------------------------------------------------------------------

/** The pieces of its walls, for layWalls. */
export function foldPieces(obstacles) {
  const [x, z] = place([-190, 264]);
  const walls = foldWalls({ way: Math.PI / 2 + 0.2 }).map(ends => ends.map(end => ({ x: x + end.x, z: z + end.z })));
  for (const [a, b] of walls) obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.45 });
  return wallPieces(walls, { ground: terrainHeight });
}

// --- The turf hut and its hot pool --------------------------------------------------------

export function* buildTurfhut(group, obstacles) {
  const home = building('turfhut');
  if (!home) return {};
  const { near, plain } = whole('turfhut', home);
  // Its door is at its side, and looks to the track.
  const hut = setDown(group, near, [-331, 118], { ry: facing(0.1, 1), far: plain, apart: 160, sunk: 0.15 });
  obstacles.push(round(hut, -1.8, 0.2, 2.6), round(hut, 1.9, 0.2, 2.6), round(hut, 0, 0, 2.8));
  yield 'hut';
  const pool = place([-319.5, 124]);
  const level = terrainHeight(...pool);
  const { crust, water } = poolGeometry({ radius: 1.9, seed: 31, runs: 0.6, steps: 3, rise: 0.42 });
  for (const geometry of [crust, water]) {
    const mesh = new THREE.Mesh(geometry, vertexColorMaterial);
    mesh.position.set(pool[0], level + 0.08, pool[1]);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  obstacles.push({ x: pool[0], z: pool[1], radius: 2.3 });
  const smoke = createSmoke(group, hut.at(...turned(home, 'smoke')), { count: 5, rise: 6, size: 0.42 });
  const steam = new THREE.InstancedMesh(
    softDisc(8),
    new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.24, depthWrite: false }),
    7,
  );
  steam.boundingSphere = new THREE.Sphere(new THREE.Vector3(pool[0], level + 2, pool[1]), 5);
  group.add(steam);
  // Lamps on short posts from the track to the door: they are lit one after another when a car has stopped, by day as well as by night.
  const stop = LOOP.path.at(1391);
  const door = hut.at(...turned(home, 'door'));
  const post = building('pathlamp');
  const [posts, plainer] = [new PartsBuilder(), new PartsBuilder()];
  const spots = [];
  // They stand about the middle of the way, which is where the plain ones are told from.
  const middle = [(stop.x + door.x) / 2, (stop.z + door.z) / 2];
  const ground = terrainHeight(...middle);
  for (let k = 0; post && k < 4; k++) {
    const t = 0.24 + k * 0.2;
    const [x, z] = [stop.x + (door.x - stop.x) * t + (k % 2 ? 0.8 : -0.8), stop.z + (door.z - stop.z) * t];
    const y = terrainHeight(x, z);
    // Each looks to whoever comes up from the track, and a little across the way.
    const ry = facing(stop.x - x - (k % 2 ? 2 : -2), stop.z - z);
    const at = { x: x - middle[0], y: y - ground, z: z - middle[1], ry };
    post.add(posts, at, ['post']);
    post.add(plainer, at, ['far']);
    const [, up, out] = turned(post, 'lamp');
    spots.push({ at: [x + Math.sin(ry) * out, y + up, z + Math.cos(ry) * out], size: 1.9 });
  }
  if (post) {
    forget('pathlamp');
    const [near, far] = [posts.mesh(), plainer.mesh()];
    far.castShadow = false;
    const lamps = new THREE.LOD().addLevel(near, 0).addLevel(far, 60);
    lamps.position.set(middle[0], ground, middle[1]);
    group.add(lamps);
    for (const { at } of spots) obstacles.push({ x: at[0], z: at[2], radius: 0.12 });
  }
  group.add(glowPoints(spots, WELCOME));
  const dummy = new THREE.Object3D();
  let [time, lit] = [0, 0];
  return {
    occluders: [hut.mesh],
    stops: [{ id: 'highlands-hut', x: stop.x, z: stop.z, radius: 6 }],
    getState: () => ({ lit }),
    update(dt, night, player) {
      time += dt;
      smoke.update(time);
      const here = player && Math.hypot(player.x - stop.x, player.z - stop.z) < 13 && Math.abs(player.speed ?? 0) < 0.6;
      const gone = !player || Math.hypot(player.x - stop.x, player.z - stop.z) > 45;
      if (here) lit = Math.min(1, lit + dt * 0.5);
      else if (gone) lit = Math.max(0, lit - dt * 0.4);
      setGlow(WELCOME, lit * (0.45 + 0.55 * night));
      const light = 1 - night * 0.72;
      steam.material.color.setRGB(0.95 * light, 0.97 * light, light);
      for (let k = 0; k < steam.count; k++) {
        const t = (k / steam.count + time * 0.09) % 1;
        dummy.position.set(
          pool[0] + Math.sin(k * 2.4) * 0.8 - t * 1.6,
          level + 0.5 + t * 3.4,
          pool[1] + Math.cos(k * 2.4) * 0.8 + t,
        );
        if (player) dummy.rotation.y = Math.atan2(player.x - pool[0], player.z - pool[1]);
        dummy.scale.setScalar((0.7 + t * 1.6) * smoothstep(t, 0, 0.2) * (1 - smoothstep(t, 0.5, 1)) + 0.001);
        dummy.updateMatrix();
        steam.setMatrixAt(k, dummy.matrix);
      }
      steam.instanceMatrix.needsUpdate = true;
    },
  };
}

// --- The truck and the tent ---------------------------------------------------------------

export function buildTruck(group, obstacles) {
  const truck = model('icetruck');
  const tent = model('dometent');
  if (!truck || !tent) return {};
  const parts = new PartsBuilder();
  for (const node of truck.parts)
    parts.add(node.geometry, node.name === 'painted' ? '#b4532d' : null, node.modelMatrix);
  const plain = new PartsBuilder();
  for (const name of ['far', 'far.painted']) {
    const node = truck.node(name);
    plain.add(node.geometry, name === 'far.painted' ? '#b4532d' : null, node.modelMatrix);
  }
  // It stands with its back to the ice, and the tent in the lee of it.
  const stands = setDown(group, parts, [-292, -103], { ry: 2.5, far: plain, apart: 110, sunk: 0.05 });
  obstacles.push(round(stands, 0, -1.4, 1.25), round(stands, 0, 0.2, 1.25), round(stands, 0, 1.7, 1.25));
  const [lx, lz] = [-298.5, -96];
  const [x, z] = place([lx, lz]);
  const skin = new PartsBuilder();
  const cloth = tent.node('trim');
  skin.add(cloth.geometry, null, cloth.modelMatrix);
  const poles = setDown(group, skin, [lx, lz], { ry: 0.9 });
  const inside = tent.node('lamp.tent');
  const glowing = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ff9a3a', emissiveIntensity: 0 });
  const walls = new THREE.Mesh(inside.geometry.clone(), glowing);
  walls.position.set(x, poles.y, z);
  walls.rotation.y = 0.9;
  walls.castShadow = true;
  group.add(walls);
  obstacles.push({ x, z, radius: 1.8 });
  let time = 0;
  return {
    occluders: [stands.mesh],
    update(dt, night) {
      time += dt;
      // A lamp hung in it, that someone moves about by now and then.
      const moved = 0.9 + 0.1 * Math.sin(time * 0.7) * Math.sin(time * 1.9);
      glowing.emissiveIntensity = 0.85 * smoothstep(night, 0.35, 0.7) * moved;
    },
  };
}

// --- One lit window ----------------------------------------------------------------------

/** High up in the ring of mountains, where no way goes: a hut nobody ever gets to, and its one window at night. */
export function buildHighHut(group) {
  const shelter = building('emergencyhut');
  if (!shelter) return;
  const { near, plain } = whole('emergencyhut', shelter);
  // Its window is in its back, and looks down over the plain.
  const hut = setDown(group, near, [-432, 330], { ry: facing(-0.8, 0.6), far: plain, apart: 150, sunk: 0.3 });
  const pane = hut.at(0, 1.55, -2.2);
  group.add(glowPoints([{ at: pane.toArray(), size: 6, facing: [0.8, 0, -0.6] }], LAMPS));
}

// --- The mud pots -------------------------------------------------------------------------

const POTS = [
  { x: 118, z: -232, r: 2.1 },
  { x: 113.6, z: -228.4, r: 1.3 },
  { x: 121.6, z: -227, r: 1.6 },
  { x: 115.5, z: -237, r: 0.9 },
];

/** Grey mud on the boil: it heaves up in a slow bubble here and another there, and lets go with a plop. */
export function buildMudpots(group, obstacles) {
  const random = createRandom(613);
  const bubbles = [];
  for (const { x: lx, z: lz, r } of POTS) {
    const [x, z] = place([lx, lz]);
    const y = terrainHeight(x, z);
    const { crust, water } = poolGeometry({ radius: r, seed: 40 + r * 10, runs: 1, steps: 2, rise: 0.3 });
    const grey = new THREE.Color('#8c8a86');
    for (const [geometry, tone] of [
      [crust, 0.55],
      [water, 1],
    ]) {
      // The same rim as a clear pool has, in the grey of the clay.
      const { array } = geometry.attributes.color;
      for (let i = 0; i < array.length; i += 3) {
        const light = (array[i] + array[i + 1] + array[i + 2]) / 3;
        const shade = tone === 1 ? 0.8 : 0.75 + light * 0.5;
        array[i] += (grey.r * shade - array[i]) * (tone === 1 ? 1 : 0.85);
        array[i + 1] += (grey.g * shade - array[i + 1]) * (tone === 1 ? 1 : 0.85);
        array[i + 2] += (grey.b * shade - array[i + 2]) * (tone === 1 ? 1 : 0.85);
      }
      // Outside its lip it lies on the slope, down into the ground at its edge.
      const { position } = geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        const [dx, dz] = [position.getX(i), position.getZ(i)];
        const out = smoothstep(Math.hypot(dx, dz) / r, 1, 1.5);
        position.setY(i, position.getY(i) + (terrainHeight(x + dx, z + dz) - y - 0.1) * out);
      }
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, vertexColorMaterial);
      mesh.position.set(x, y + 0.06, z);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    obstacles.push({ x, z, radius: r * 1.2 });
    for (let k = 0; k < Math.ceil(r * 2.4); k++) {
      const [a, out] = [random() * 6.3, random() * r * 0.68];
      bubbles.push({
        x: x + Math.cos(a) * out,
        y: y + 0.3,
        z: z + Math.sin(a) * out,
        size: 0.2 + random() * 0.24,
        at: random() * 4,
        every: 1.6 + random() * 2.6,
      });
    }
  }
  const dome = new THREE.SphereGeometry(1, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.deleteAttribute('uv');
  const mesh = new THREE.InstancedMesh(dome, new THREE.MeshLambertMaterial({ color: '#8d8b87' }), bubbles.length);
  const [cx, cz] = place([118, -231]);
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, terrainHeight(cx, cz), cz), 11);
  group.add(mesh);
  const dummy = new THREE.Object3D();
  let time = 0;
  return {
    update(dt) {
      time += dt;
      bubbles.forEach(({ x, y, z, size, at, every }, k) => {
        const t = ((time + at) % every) / every;
        const grown = smoothstep(t, 0, 0.55) * (1 - smoothstep(t, 0.6, 0.66));
        dummy.position.set(x, y, z);
        dummy.scale.set(size * (0.5 + grown * 0.6), size * grown * 1.1 + 0.001, size * (0.5 + grown * 0.6));
        dummy.updateMatrix();
        mesh.setMatrixAt(k, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// --- The ice in the lagoon ----------------------------------------------------------------

/** Each piece: which it is, where, how it is turned and how big. Those with `rolls` turn over now and again. */
const AFLOAT = [
  { piece: 'fin', x: -214, z: -206, turn: 0.5, size: 1.35 },
  { piece: 'wedge', x: -252, z: -196, turn: 2.2, size: 1.25, rolls: true },
  { piece: 'floe', x: -198, z: -184, turn: 1.1, size: 1 },
  { piece: 'floe', x: -236, z: -176, turn: -0.4, size: 0.9 },
  { piece: 'wedge', x: -186, z: -214, turn: 4.4, size: 0.7 },
  { piece: 'fin', x: -276, z: -190, turn: 3.6, size: 0.75 },
  { piece: 'floe', x: -262, z: -168, turn: 2.6, size: 0.6 },
  { piece: 'wedge', x: -222, z: -166, turn: 0.2, size: 0.42 },
  { piece: 'fin', x: -170, z: -196, turn: 5.3, size: 0.4 },
];
/** How the seals lie on the two large flat ones, in the frame of the ice. */
const SEALS = [
  [
    { x: -0.9, z: 0.3, yaw: 0.5 },
    { x: 1.2, z: -0.5, yaw: 2.3 },
  ],
  [
    { x: 0.2, z: 0.4, yaw: 1.2 },
    { x: -1.6, z: -0.6, yaw: -0.7 },
  ],
];

export function buildBergs(group) {
  const bergs = model('bergs');
  if (!bergs) return {};
  const { level } = HIGHLANDS_LIE.lagoon;
  const pieces = AFLOAT.map((one, k) => {
    const [x, z] = place([one.x, one.z]);
    const node = bergs.node(one.piece);
    const near = new THREE.Mesh(node.geometry, satinMaterial);
    near.castShadow = true;
    const far = new THREE.Mesh(bergs.node(`far.${one.piece}`).geometry, satinMaterial);
    const lod = new THREE.LOD().addLevel(near, 0).addLevel(far, 170 * one.size);
    lod.position.set(x, level, z);
    lod.rotation.y = one.turn;
    lod.scale.setScalar(one.size);
    const holder = new THREE.Group();
    holder.add(lod);
    group.add(holder);
    return { ...one, lod, x, z, phase: k * 1.9, roll: 0, spin: 0, goal: 0 };
  });
  const seals = pieces
    .filter(({ piece, size }) => piece === 'floe' && size > 0.8)
    .map((one, k) => ({ one, lie: sealsOn(one.lod, bergs.node('floe').geometry, SEALS[k], one.size) }));
  let time = 0;
  let next = 70;
  return {
    pieces,
    /** Has the one that turns over do so in so many seconds. */
    set next(seconds) {
      next = seconds;
    },
    update(dt, _night, player) {
      time += dt;
      next -= dt;
      for (const { one, lie } of seals) lie.update(time, player, one);
      for (const one of pieces) {
        if (one.rolls && next <= 0) {
          // The water has eaten away its foot: it goes over, slowly and then all at once, and rocks until it lies still again.
          one.goal += 1.95;
          next = 170 + 90 * valueNoise(time, 2, 7927);
        }
        if (one.rolls) {
          const steps = Math.min(6, Math.ceil(dt / 0.05));
          for (let i = 0; i < steps; i++) {
            one.spin += (clamp(one.goal - one.roll, -0.9, 0.9) * 0.55 - one.spin * 0.34) * (dt / steps);
            one.roll += one.spin * (dt / steps);
          }
        }
        const slow = time * (0.5 / Math.sqrt(one.size));
        one.lod.rotation.set(
          one.roll + Math.sin(slow + one.phase) * 0.018,
          one.turn + Math.sin(time * 0.02 + one.phase) * 0.12,
          Math.cos(slow * 0.8 + one.phase) * 0.02,
          'YXZ',
        );
        one.lod.position.y =
          level + Math.sin(slow * 0.9 + one.phase * 2) * 0.05 + Math.min(0, -0.5 * Math.abs(one.spin));
      }
    },
  };
}
