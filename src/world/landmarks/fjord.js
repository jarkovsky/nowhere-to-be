// The fjord in the north-west: still, deep water between walls of rock with waterfalls
// down them, and at its head a small village of wooden houses with grass growing on their
// roofs, red boathouses at the water's edge, a stave church up the slope, and the quay where
// the car ferry ties up (the ferry itself is in ../ferry.js). At the top of the road down, a
// sign warns of trolls.
import * as THREE from 'three';
import { HULL } from '../../core/ferry.js';
import { FERRY_QUAY, FJORD, FJORD_VILLAGE, TRACKS, winterness } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, createSmoke, flatMaterial, prism } from '../build.js';
import { framer } from './frame.js';
import { building } from './homes.js';
import { moved, setDown } from './setdown.js';
import { WATER_MIRROR, reflectSky } from '../reflection.js';

/**
 * The village's three houses, each traced from one that stands (see models/<its name>.py), in the house's own frame:
 * x to the right as you face its front, z out of that front. `walls` are the oblongs it takes up on the ground, each
 * [x, z, half its length, half its depth, how tall], and `smoke` is where its chimney ends.
 *
 * turfhouse    the small one, its door up stone steps round its right end
 * longhouse    a farmer's long house, its door at the left end, off a railed landing of planks
 * leantohouse  tall windows, and along its back a lean-to with the door in it; a stove pipe at its ridge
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
  leantohouse: {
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
  { model: 'leantohouse', x: 0.6, z: 1 },
  { model: 'turfhouse' },
  { model: 'longhouse', mirrored: true, x: -1 },
  { model: 'longhouse' },
];

/**
 * Stands the modelled building `home`, as building() gives it, on a spot: as its mirror image if `mirrored`, `x` to
 * the right and `z` to the front of the spot's middle, its nodes painted as `paint` says. `walls` are the oblongs it takes up on the ground in
 * its own frame, each [x, z, half its length, half its depth, how tall], and `smoke` is where its chimney ends there.
 * Returns where its smoke rises, if it has a chimney that smokes.
 */
export function stand(parts, obstacles, spot, home, { walls, smoke }, { mirrored = false, x = 0, z = 0, paint } = {}) {
  const { at, local, rotation } = framer(spot);
  home?.add(parts, at(x, 0, z), undefined, mirrored, paint);
  const side = mirrored ? -1 : 1;
  for (const [lx, lz, halfX, halfZ, tall] of walls)
    obstacles.push({ ...local(x + side * lx, z + lz), halfX, halfZ, rotation, radius: 0, ...(tall && { tall }) });
  return smoke && at(x + side * smoke.x, smoke.y, z + smoke.z);
}

/** A wooden house with its long side to the water: lapped boards in the colour its spot gives it, a roof of turf. */
const house = (parts, obstacles, spot, { model, ...how }) =>
  stand(parts, obstacles, spot, building(model), HOUSES[model], { ...how, paint: { walls: spot.paint } });

/**
 * The two boathouses, each traced from a naust that stands (see models/<its name>.py), on the spots of
 * FJORD_VILLAGE.boathouses: the one with wide doors, and the long, low one with a door left open, which is set `back`
 * from the bank by what it is longer. `halfX`, `halfZ` and `tall` are the oblong each takes up, `slip` is how far
 * to the right of its middle its slip of poles runs down to the water, and `run` how far out from the doors the
 * slip goes before the water covers it.
 */
const BOATHOUSES = [
  { model: 'naust', halfX: 2.45, halfZ: 3.6, tall: 3.8, back: 0, slip: 0, run: 3.4 },
  { model: 'longnaust', halfX: 2.35, halfZ: 4.4, tall: 3.75, back: 0.8, slip: -0.15, run: 2.6 },
];

/** A boathouse at the water's edge, in the red its spot gives it, its doors and its slip to the water. */
function boathouse(parts, obstacles, spot, { model, halfX, halfZ, tall, back, slip, run }) {
  const { at, local, rotation } = framer(spot);
  building(model)?.add(parts, at(0, 0, -back), undefined, false, { walls: spot.paint });
  obstacles.push(
    { ...local(0, -back), halfX, halfZ, rotation, radius: 0, tall },
    { ...local(slip, halfZ - back + run / 2), halfX: 1.3, halfZ: run / 2, rotation, radius: 0 },
  );
}

/** What a boat laid up ashore is painted, unless it is told otherwise. */
const BOAT_PAINT = '#e7e2d3';

/**
 * How a rowing boat lies ashore (see models/rowingboat.py): its keel is on the ground this far aft and forward of
 * its middle, a little way into the turf, and it heels until the turn of its bilge is down as well.
 */
const KEEL = { aft: 1.9, fore: 1.3, heel: 0.2, sunk: 0.03 };

/**
 * A rowing boat laid up on the grass `lx` to the right and `lz` to the front of a spot, its bow inland and `yaw`
 * off the way the spot's back faces, lying along the ground as it falls there, painted `hull`. Its oars are indoors.
 */
export function laidUp(parts, obstacles, spot, lx, lz, yaw, hull = BOAT_PAINT) {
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
    ['painted', hull],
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
 * How high over the water the hinge of the quay's model and the far end of its ramp are: as the fjord's own quay
 * has them (see models/ferryquay.py).
 */
const MODELLED = { low: FERRY_QUAY.low - FERRY_QUAY.level, high: FERRY_QUAY.high - FERRY_QUAY.level };

/** A model's front is along its -Z as it comes from its file (see homes.js). */
const HALF_TURN = new THREE.Matrix4().makeRotationY(Math.PI);
const UPRIGHT = new THREE.Vector3(0, 1, 0);

/** How far into the bed a pile, a tower or a footing goes. */
const DRIVEN = 0.6;

/**
 * Adds the node `name` of a quay, which is the metre of its piles, its towers or its abutment below where the model
 * stops under the water, drawn out downwards until all of it is in the bed, however deep that lies here. `place`
 * and `mirrored` are those its upper part was added with.
 */
function sunk(parts, made, name, { x, y, z, ry }, mirrored = false) {
  const frame = new THREE.Matrix4()
    .compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(UPRIGHT, ry),
      new THREE.Vector3(mirrored ? -1 : 1, 1, 1),
    )
    .multiply(HALF_TURN)
    .multiply(made.file.node(name).modelMatrix);
  const shape = made.shape(name);
  const corners = shape.getAttribute('position');
  const top = new THREE.Vector3().applyMatrix4(frame).y;
  const corner = new THREE.Vector3();
  let deep = DRIVEN;
  for (let i = 0; i < corners.count; i++) {
    corner.fromBufferAttribute(corners, i).applyMatrix4(frame);
    deep = Math.max(deep, top - terrainHeight(corner.x, corner.z) + DRIVEN);
  }
  parts.add(shape, null, frame.scale(new THREE.Vector3(1, deep, 1)));
}

/**
 * A ferry quay (one of FERRY_QUAYS; models/ferryquay.py): a concrete abutment, and hinged on it a steel ramp out over
 * the water to where the ferry ties up, hung at its far end between two towers that stand in the water, with timber
 * piles either side of the berth to guide the ferry in. A barrier stands open at one side of the hinge and a
 * lifebuoy hangs at the other. The model is the fjord's quay; one that lies higher over its water has its ramp tipped
 * to its own two heights and its towers raised with the far end, and one for a broader ferry its piles further apart.
 * The ramp is as wide as the ferries' five lanes, which is the only width there is.
 */
export function ferryQuay(parts, obstacles, spec = FERRY_QUAY) {
  const { at, local, rotation } = framer(spec, 0);
  const { from, to, width, low, high } = spec;
  // On the fjord, or on whatever water the quay was laid out on (see ferryQuay in layout.js).
  const level = spec.level ?? FJORD.level;
  const made = building('ferryquay');
  if (made) {
    made.add(parts, at(0, low - MODELLED.low, 0), ['abutment']);
    made.add(parts, at(0, high - MODELLED.high, 0), ['towers']);
    // Under the water each goes on down to the bed, which lies deeper at a harbour wall than at the fjord's head.
    sunk(parts, made, 'abutment.under', at(0, low - MODELLED.low, 0));
    sunk(parts, made, 'towers.under', at(0, high - MODELLED.high, 0));
    // The ramp turns about its hinge, from how the model's lies to how this one does.
    const tip = Math.atan2(high - low, to - from) - Math.atan2(MODELLED.high - MODELLED.low, to - from);
    const hinge = at(0, low, from);
    const hung = made.hinge('ramp');
    const laid = new THREE.Matrix4()
      .compose(
        new THREE.Vector3(hinge.x, hinge.y, hinge.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(-tip, rotation, 0, 'YXZ')),
        new THREE.Vector3(1, 1, 1),
      )
      .multiply(moved(-hung.x, -hung.y, -hung.z));
    setDown(parts, made, laid, ['ramp']);
    // A row of piles a little out from each side of the ferry: the model's is the right one.
    const row = (spec.halfBeam ?? HULL.halfBeam) + 0.65 - made.hinge('piles').x;
    for (const side of [-1, 1]) {
      made.add(parts, at(side * row, level, 0), ['piles'], side < 0);
      sunk(parts, made, 'piles.under', at(side * row, level, 0), side < 0);
    }
  }
  for (const side of [-1, 1]) {
    // The girder along each side of the ramp, with its rail.
    const x = side * (width / 2 + 0.15);
    const [a, b] = [local(x, from - 0.4), local(x, to)];
    obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.25 });
    // The tower in the water at its far end, and the block beside its hinge with what stands on that.
    obstacles.push({ ...local(side * (width / 2 + 1.2), to - 0.4), radius: 0.7 });
    obstacles.push({ ...local(side * (width / 2 + 0.69), from - 0.34), halfX: 0.42, halfZ: 0.97, rotation, radius: 0 });
  }
}

/**
 * A blue sign with a white ferry on it, where the road comes down to the quay, facing the way down: the shared road
 * sign, with the ferry's sheet on its plate.
 */
function ferrySign(parts) {
  const { path } = TRACKS.find(track => track.id === 'fjord');
  const p = path.offset(path.length - 22, 3.2);
  const place = { x: p.x, y: terrainHeight(p.x, p.z), z: p.z, ry: Math.atan2(p.dx, p.dz) + Math.PI };
  building('roadsign')?.add(parts, place);
  building('ferrysign')?.add(parts, place);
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

/**
 * A red-bordered warning sign with a troll on it (models/trollsign.py), as at the top of the famous mountain roads:
 * by the road down to the fjord, facing those who set out on it.
 */
function trollSign(parts, obstacles) {
  const { path } = TRACKS.find(track => track.id === 'fjord');
  const p = path.offset(14, 3.4);
  building('trollsign')?.add(parts, {
    x: p.x,
    y: terrainHeight(p.x, p.z),
    z: p.z,
    ry: Math.atan2(p.dx, p.dz) + Math.PI,
  });
  // Its post stops a car; the boulder at its foot, on the side away from the road, does not.
  obstacles.push({ x: p.x, z: p.z, radius: 0.1 });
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
  trollSign(parts, obstacles);
  ferrySign(parts);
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
