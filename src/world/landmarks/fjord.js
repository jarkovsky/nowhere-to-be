// The fjord in the north-west: still, deep water between walls of rock with waterfalls
// down them, and at its head a small village of wooden houses with grass growing on their
// roofs, red boathouses at the water's edge, a stave church up the slope, and the quay where
// the car ferry ties up (the ferry itself is in ../ferry.js). At the top of the road down, a
// sign warns of trolls.
import * as THREE from 'three';
import { lerp } from '../../core/math.js';
import { HULL } from '../../core/ferry.js';
import { FERRY_QUAY, FJORD, FJORD_VILLAGE, TRACKS, winterness } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, createSmoke, flatMaterial, prism } from '../build.js';
import { canvasTexture } from './signs.js';
import { framer } from './frame.js';
import { building } from './homes.js';
import { WATER_MIRROR, reflectSky } from '../reflection.js';

const CONCRETE = '#a7a59b';
const STEEL = '#5e676b';
const DECK = '#7d817d';
const RAIL = '#d8b23c';
const PILE = '#5d4a39';

/**
 * The village's three houses, each traced from one that stands (see models/<its name>.py), in the house's own frame:
 * x to the right as you face its front, z out of that front. `walls` are the oblongs it takes up on the ground, each
 * [x, z, half its length, half its depth, how tall], and `smoke` is where its chimney ends.
 *
 * turfhouse    the small one, its door up stone steps round its right end
 * longhouse    a farmer's long house, its door at the left end, off a railed landing of planks
 * schoolhouse  tall windows, and along its back a lean-to with the door in it; a stove pipe at its ridge
 */
const HOUSES = {
  turfhouse: {
    walls: [
      [0, 0, 3.75, 2.65, 4.3],
      [4.2, -0.6, 0.55, 0.75],
    ],
  },
  longhouse: {
    walls: [
      [0, 0, 4.95, 2.55, 5.5],
      [-5.4, -0.95, 0.65, 1.55],
    ],
  },
  schoolhouse: {
    walls: [
      [0, 0, 4.35, 2.75, 4.9],
      [-1.55, -3.65, 2.7, 1.2, 2.7],
    ],
    smoke: { x: 2.6, y: 5.75, z: -0.45 },
  },
};

/**
 * Which house stands on each spot of FJORD_VILLAGE.houses, and how: as its mirror image if `mirrored`, and `x` to
 * the right and `z` to the front of the middle of the spot. No two neighbours are alike, each has its door on the
 * side of the quay, and the long ones keep clear of the house next to them.
 */
const STANDING = [
  { model: 'turfhouse', mirrored: true },
  { model: 'schoolhouse', x: 0.6, z: 1 },
  { model: 'turfhouse' },
  { model: 'longhouse', mirrored: true, x: -1 },
  { model: 'longhouse' },
];

/**
 * A wooden house with its long side to the water: lapped boards in the colour its spot gives it, a roof of turf.
 * Returns where its smoke rises, if it has a chimney that smokes.
 */
function house(parts, obstacles, spot, { model, mirrored = false, x = 0, z = 0 }) {
  const { at, local, rotation } = framer(spot);
  const { walls, smoke } = HOUSES[model];
  building(model)?.add(parts, at(x, 0, z), undefined, mirrored, { walls: spot.paint });
  const side = mirrored ? -1 : 1;
  for (const [lx, lz, halfX, halfZ, tall] of walls)
    obstacles.push({ ...local(x + side * lx, z + lz), halfX, halfZ, rotation, radius: 0, ...(tall && { tall }) });
  return smoke && at(x + side * smoke.x, smoke.y, z + smoke.z);
}

/**
 * The two boathouses, each traced from a naust that stands (see models/<its name>.py), on the spots of
 * FJORD_VILLAGE.boathouses: the one with wide doors, and the long, low one with a door left open, which is set `back`
 * from the bank by what it is longer. `halfX`, `halfZ` and `tall` are the oblong each takes up, and `slip` is how far
 * to the right of its middle its slip of poles runs down to the water.
 */
const BOATHOUSES = [
  { model: 'naust', halfX: 2.45, halfZ: 3.6, tall: 3.8, back: 0, slip: 0 },
  { model: 'longnaust', halfX: 2.35, halfZ: 4.4, tall: 3.75, back: 0.8, slip: -0.15 },
];

/** How far a slip runs out from the doors before the water covers it. */
const SLIP = 2.6;

/** A boathouse at the water's edge, in the red its spot gives it, its doors and its slip to the water. */
function boathouse(parts, obstacles, spot, { model, halfX, halfZ, tall, back, slip }) {
  const { at, local, rotation } = framer(spot);
  building(model)?.add(parts, at(0, 0, -back), undefined, false, { walls: spot.paint });
  obstacles.push(
    { ...local(0, -back), halfX, halfZ, rotation, radius: 0, tall },
    { ...local(slip, halfZ - back + SLIP / 2), halfX: 1.3, halfZ: SLIP / 2, rotation, radius: 0 },
  );
}

/** What a boat laid up ashore is painted. */
const BOAT_PAINT = '#e7e2d3';

/**
 * How a rowing boat lies ashore (see models/rowingboat.py): its keel is on the ground this far aft and forward of
 * its middle, a little way into the turf, and it heels until the turn of its bilge is down as well.
 */
const KEEL = { aft: 1.9, fore: 1.3, heel: 0.2, sunk: 0.03 };

/**
 * A rowing boat laid up on the grass `lx` to the right and `lz` to the front of a spot, its bow inland and `yaw`
 * off the way the spot's back faces, lying along the ground as it falls there. Its oars are indoors.
 */
function laidUp(parts, obstacles, spot, lx, lz, yaw) {
  const skiff = building('rowingboat');
  if (!skiff) return;
  const { x, z } = framer(spot).local(lx, lz);
  const heading = spot.rotation + Math.PI + yaw;
  const ground = k => terrainHeight(x + Math.sin(heading) * k, z + Math.cos(heading) * k);
  const [stern, bow] = [ground(-KEEL.aft), ground(KEEL.fore)];
  const slope = (bow - stern) / (KEEL.aft + KEEL.fore);
  const base = new THREE.Matrix4().compose(
    new THREE.Vector3(x, stern + slope * KEEL.aft - KEEL.sunk, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.atan(slope), heading + Math.PI, KEEL.heel, 'YXZ')),
    new THREE.Vector3(1, 1, 1),
  );
  for (const [name, paint] of [
    ['painted', BOAT_PAINT],
    ['trim', null],
  ])
    parts.add(skiff.shape(name), paint, base.clone().multiply(skiff.file.node(name).modelMatrix));
  obstacles.push({ x, z, halfX: 0.85, halfZ: 2.25, rotation: heading, radius: 0 });
}

/** How far to the left of its spot the church is set down, which brings the middle of its length over it. */
const CHURCH_ALONG = -1.85;

/**
 * The stave church (models/stavechurch.py): tarred pine under roof upon roof of shingles, a gallery all round it,
 * dragons on its gables and a turret on its ridge. It lies along the slope with its south door to the water, its
 * west front on the left as you look up at it from there and its round apse on the right.
 */
function staveChurch(parts, obstacles, spot) {
  const { at, local, rotation } = framer(spot);
  // The model's west front is along its +Z and its south door along its +X: a quarter turn brings that door round.
  building('stavechurch')?.add(parts, at(CHURCH_ALONG, 0, 0, { ry: rotation - Math.PI / 2 }));
  const walls = (x, z, halfX, halfZ, tall) => ({
    ...local(CHURCH_ALONG + x, z),
    halfX,
    halfZ,
    rotation,
    radius: 0,
    tall,
  });
  obstacles.push(
    // The gallery round the nave, the narrower one round the chancel and the round one at the apse.
    walls(0.1, 0, 4.95, 4.2, 10),
    walls(6.1, 0, 1.1, 3.15, 8),
    { ...local(CHURCH_ALONG + 7.2, 0), radius: 3.15 },
    // The porches before the west door and the south one.
    walls(-5.7, 0, 0.85, 0.95),
    walls(-0.4, 5.05, 0.95, 0.85),
  );
}

/**
 * A ferry quay (one of FERRY_QUAYS): a concrete abutment, and from it a steel ramp out over the
 * water to where the ferry ties up, hung at its far end from a gantry on two towers, with timber
 * piles either side of the berth to guide the ferry in.
 */
export function ferryQuay(parts, obstacles, spec = FERRY_QUAY) {
  const { at, local } = framer(spec, 0);
  const { from, to, width, low, high } = spec;
  const point = (lx, y, lz) => ({ ...local(lx, lz), y });
  // On the fjord, or on whatever water the quay was laid out on (see ferryQuay in layout.js).
  const level = spec.level ?? FJORD.level;
  const bed = level - 3;
  const top = level + 7.5;
  // The ramp's land end rests on the abutment.
  parts.box(width + 1.6, low - 0.12 - bed, 3, CONCRETE, at(0, (low - 0.12 + bed) / 2, from - 1));
  parts.beam(point(0, low - 0.06, from), point(0, high - 0.06, to), width, DECK, 0.12);
  for (const side of [-1, 1]) {
    // A girder along each side of the ramp, with a rail along it.
    const x = side * (width / 2 + 0.15);
    parts.beam(point(x, low - 0.05, from), point(x, high - 0.05, to), 0.3, STEEL, 0.7);
    for (let k = 0; k <= 4; k++) {
      parts.box(0.08, 0.95, 0.08, RAIL, at(x, lerp(low, high, k / 4) + 0.75, lerp(from, to, k / 4)));
    }
    parts.beam(point(x, low + 1.2, from), point(x, high + 1.2, to), 0.1, RAIL);
    const [a, b] = [local(x, from - 0.4), local(x, to)];
    obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.25 });
    // The towers of the gantry, standing in the water, and the ropes from it down to the girders
    // at the end of the ramp, which hold it up.
    const tower = side * (width / 2 + 1.2);
    parts.box(0.9, top - bed, 0.9, STEEL, at(tower, (top + bed) / 2, to - 0.4));
    obstacles.push({ ...local(tower, to - 0.4), radius: 0.7 });
    const girder = high + 0.25;
    parts.box(0.06, top - girder + 0.1, 0.06, '#2f3430', at(x, (top + girder) / 2, to - 0.4));
    // Piles along the berth, with a timber along their tops, a little out from the ferry's side.
    const pile = side * ((spec.halfBeam ?? HULL.halfBeam) + 0.65);
    for (let lz = to + 1.5; lz <= to + 10; lz += 2.8)
      parts.box(0.42, top - 5 - bed, 0.42, PILE, at(pile, (top - 5 + bed) / 2, lz));
    parts.box(0.3, 0.4, 9.2, PILE, at(pile - side * 0.36, top - 5.6, to + 5.7));
  }
  parts.box(width + 3.3, 0.8, 1.1, STEEL, at(0, top + 0.4, to - 0.4));
  // The end of the ramp rests on a beam between the towers.
  parts.box(width + 2.4, 0.4, 0.8, STEEL, at(0, high - 0.32, to - 0.3));
  parts.box(1.6, 1.2, 1.4, '#e3dfd2', at(width / 2 - 0.4, top + 1.4, to - 0.4)); // the winch house
}

/** A blue sign with a white ferry on it, where the road comes down to the quay. */
function ferrySign(scene, parts) {
  const { path } = TRACKS.find(track => track.id === 'fjord');
  const p = path.offset(path.length - 22, 3.2);
  const y = terrainHeight(p.x, p.z);
  parts.box(0.12, 2.5, 0.12, '#8a8d88', { x: p.x, y: y + 1.25, z: p.z });
  const texture = canvasTexture(256, 256, ctx => {
    ctx.fillStyle = '#f5f1e6';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#2b5fa8';
    ctx.fillRect(10, 10, 236, 236);
    ctx.fillStyle = '#f5f1e6';
    // The hull, the cabin and the funnel, over two waves.
    ctx.beginPath();
    ctx.moveTo(40, 132);
    ctx.lineTo(216, 132);
    ctx.lineTo(194, 168);
    ctx.lineTo(62, 168);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(84, 100, 72, 32);
    ctx.fillRect(166, 92, 16, 40);
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#f5f1e6';
    for (const wy of [192, 216]) {
      ctx.beginPath();
      ctx.moveTo(40, wy);
      for (let k = 0; k < 4; k++) ctx.quadraticCurveTo(62 + k * 44, wy + (k % 2 ? 10 : -10), 84 + k * 44, wy);
      ctx.stroke();
    }
  });
  // Facing the way down, with a board behind it.
  const yaw = Math.atan2(p.dx, p.dz) + Math.PI;
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 1.1),
    new THREE.MeshLambertMaterial({ map: texture, side: THREE.DoubleSide }),
  );
  sign.position.set(p.x + Math.sin(yaw) * 0.13, y + 2.15, p.z + Math.cos(yaw) * 0.13);
  sign.rotation.y = yaw;
  scene.add(sign);
  parts.box(1.14, 1.14, 0.05, '#8a8d88', {
    x: p.x + Math.sin(yaw) * 0.085,
    y: y + 2.15,
    z: p.z + Math.cos(yaw) * 0.085,
    ry: yaw,
  });
}

/**
 * The water: a strip down the fjord, wider than the water itself so the walls hide its edges, a
 * disc at the head and another at the bay's far end. Colder and bluer in the Lofoten winter.
 */
function water(scene) {
  const positions = [];
  const colors = [];
  const tone = new THREE.Color();
  const warm = new THREE.Color('#4192a4');
  const cold = new THREE.Color('#35709c');
  const paint = (x, z) => tone.copy(warm).lerp(cold, winterness(x, z)).toArray();
  let previous = null;
  for (const { x, z, dx, dz, s } of FJORD.path.samples) {
    const half = FJORD.halfWidth(s) + 12;
    const left = [x + dz * half, FJORD.level, z - dx * half];
    const right = [x - dz * half, FJORD.level, z + dx * half];
    if (previous) {
      const corners = [previous[0], previous[1], left, previous[1], right, left];
      positions.push(...corners.flat());
      for (const [cx, , cz] of corners) colors.push(...paint(cx, cz));
    }
    previous = [left, right];
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const material = reflectSky(
    flatMaterial('#ffffff', { emissive: '#1d5560', emissiveIntensity: 0.3, vertexColors: true }),
    WATER_MIRROR,
  );
  const strip = new THREE.Mesh(geometry, material);
  const round = (centre, radius) => {
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(radius + 8, 40).rotateX(-Math.PI / 2),
      reflectSky(
        flatMaterial(`#${warm.clone().lerp(cold, winterness(centre.x, centre.z)).getHexString()}`, {
          emissive: '#1d5560',
          emissiveIntensity: 0.3,
        }),
        WATER_MIRROR,
      ),
    );
    disc.position.set(centre.x, FJORD.level, centre.z);
    return disc;
  };
  for (const mesh of [strip, round(FJORD_VILLAGE.head, FJORD.halfWidth(0)), round(FJORD.bay, FJORD.bay.reach)]) {
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
}

/**
 * Waterfalls down the walls, each from the lip of the cliff to the water: `side` is which
 * wall, `s` how far along the fjord and `width` how broad the fall is. Flecks of spray slide
 * down them.
 */
const FALLS = [
  { s: 110, side: 1, width: 3.2 },
  // Seven thin falls side by side.
  ...Array.from({ length: 7 }, (_, k) => ({ s: 150 + k * 6, side: -1, width: 0.9 })),
];

function waterfalls(scene) {
  const falls = FALLS.map(({ s, side, width }) => {
    const halfWidth = FJORD.halfWidth(s);
    const base = FJORD.path.offset(s, side * (halfWidth + 0.8));
    // Out from the water until the wall stops climbing: that is the lip.
    let d = halfWidth + 1;
    let top = FJORD.path.offset(s, side * d);
    for (; d < halfWidth + 60; d += 1) {
      const next = FJORD.path.offset(s, side * (d + 1));
      if (terrainHeight(next.x, next.z) - terrainHeight(top.x, top.z) < 0.6) break;
      top = next;
    }
    const from = new THREE.Vector3(top.x, terrainHeight(top.x, top.z) + 0.3, top.z);
    const to = new THREE.Vector3(base.x, FJORD.level, base.z);
    return { from, to, width };
  });
  const sheets = new PartsBuilder();
  const up = new THREE.Vector3(0, 1, 0);
  for (const { from, to, width } of falls) {
    const drop = new THREE.Vector3().subVectors(to, from);
    const across = drop.clone().cross(up).normalize();
    // A little out from the rock, so the sheet isn't lost in it.
    const out = drop.clone().setY(0).normalize().multiplyScalar(-0.35);
    const corner = (end, side) =>
      end
        .clone()
        .addScaledVector(across, (side * width) / 2)
        .add(out);
    const [a, b, c, d] = [corner(from, 1), corner(from, -1), corner(to, 1), corner(to, -1)];
    // Both faces, so it shows from either side.
    sheets.add(prism([a, b, c, b, d, c, a, c, b, b, c, d].map(v => v.toArray())), '#eef6f2');
  }
  const material = new THREE.MeshLambertMaterial({
    vertexColors: true,
    emissive: '#9fc4c0',
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.8,
  });
  scene.add(new THREE.Mesh(sheets.geometry(), material));

  // Spray sliding down each fall, and a ring of foam where it meets the water.
  const PER_FALL = 5;
  const spray = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 0.5),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6 }),
    falls.length * PER_FALL,
  );
  // Everywhere the spray goes, so it isn't drawn while the falls are out of view.
  spray.boundingSphere = new THREE.Sphere().setFromPoints(falls.flatMap(({ from, to }) => [from, to]));
  spray.boundingSphere.radius += 3;
  scene.add(spray);
  const foam = new PartsBuilder();
  for (const { to, width } of falls)
    foam.add(new THREE.RingGeometry(width * 0.4, width * 0.9 + 0.6, 12).rotateX(-Math.PI / 2), '#e8f3ef', {
      x: to.x,
      y: FJORD.level + 0.05,
      z: to.z,
    });
  scene.add(foam.mesh({ castShadow: false }));
  const dummy = new THREE.Object3D();
  const point = new THREE.Vector3();
  return time => {
    falls.forEach(({ from, to, width }, f) => {
      for (let k = 0; k < PER_FALL; k++) {
        const t = (time * 0.45 + k / PER_FALL + f * 0.37) % 1;
        point.lerpVectors(from, to, t * t);
        dummy.position.copy(point);
        dummy.lookAt(point.x + (to.x - from.x), point.y, point.z + (to.z - from.z));
        dummy.scale.set(width * 0.8, 1, 1);
        dummy.updateMatrix();
        spray.setMatrixAt(f * PER_FALL + k, dummy.matrix);
      }
    });
    spray.instanceMatrix.needsUpdate = true;
  };
}

/** A red-bordered warning sign with a troll on it, as at the top of the famous mountain roads. */
function trollSign(scene, parts) {
  const { path } = TRACKS.find(track => track.id === 'fjord');
  const p = path.offset(14, 3.4);
  const y = terrainHeight(p.x, p.z);
  const yaw = Math.atan2(p.dx, p.dz) + Math.PI;
  parts.box(0.12, 2.6, 0.12, '#8a8d88', { x: p.x, y: y + 1.3, z: p.z });
  const texture = canvasTexture(256, 232, ctx => {
    ctx.clearRect(0, 0, 256, 232);
    ctx.beginPath();
    ctx.moveTo(128, 8);
    ctx.lineTo(250, 224);
    ctx.lineTo(6, 224);
    ctx.closePath();
    ctx.fillStyle = '#c8302a';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(128, 46);
    ctx.lineTo(214, 200);
    ctx.lineTo(42, 200);
    ctx.closePath();
    ctx.fillStyle = '#f5f1e6';
    ctx.fill();
    // The troll: a round body, a big head with a long nose, short legs and a tail.
    ctx.fillStyle = '#1f1f1d';
    ctx.beginPath();
    ctx.ellipse(126, 158, 30, 26, 0, 0, Math.PI * 2);
    ctx.ellipse(118, 112, 20, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(140, 118, 16, 7, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(104, 176, 12, 20);
    ctx.fillRect(134, 176, 12, 20);
    ctx.beginPath();
    ctx.moveTo(98, 160);
    ctx.quadraticCurveTo(70, 170, 80, 190);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#1f1f1d';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(110, 92);
    ctx.lineTo(104, 80);
    ctx.moveTo(124, 91);
    ctx.lineTo(130, 79);
    ctx.stroke();
  });
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.36),
    new THREE.MeshLambertMaterial({ map: texture, transparent: true, side: THREE.DoubleSide, forceSinglePass: true }),
  );
  sign.position.set(p.x, y + 2.3, p.z);
  sign.rotation.y = yaw;
  scene.add(sign);
}

export function buildFjord(scene, obstacles) {
  water(scene);
  const parts = new PartsBuilder();
  const chimneys = FJORD_VILLAGE.houses.map((spot, i) => house(parts, obstacles, spot, STANDING[i]));
  FJORD_VILLAGE.boathouses.forEach((spot, i) => boathouse(parts, obstacles, spot, BOATHOUSES[i]));
  // A boat drawn up beside the first boathouse, on the side of the houses, its bow inland.
  laidUp(parts, obstacles, FJORD_VILLAGE.boathouses[0], -4.1, 0.6, 0.14);
  staveChurch(parts, obstacles, FJORD_VILLAGE.church);
  ferryQuay(parts, obstacles);
  trollSign(scene, parts);
  ferrySign(scene, parts);
  scene.add(parts.mesh());
  const smoke = createSmoke(scene, chimneys.find(Boolean), { rise: 7, size: 0.35 });
  const spray = waterfalls(scene);
  let time = 0;
  return {
    update(dt) {
      time += dt;
      smoke.update(time);
      spray(time);
    },
  };
}
