// The gorge's smaller sites: the chain ferry's two landings, each with its slipway of road slabs, the
// cable across the water and the ferryman's hut; the beavers' lodge and their dam of gnawed sticks at
// the head of the north arm, with the stumps they have felled; the lookout's parapet and bench
// over the bend; the landing stage below the campers' meadow; the boats anchored out on
// the water and a dinghy sailing slowly round; and the timber rails along the drops beside the
// ways. The dam, the power station and the castle are built in gorgedam.js and gorgecastle.js.
//
// The hut (models/ferryhut.py), the slipway and the cable's post (cableslip.py), the parapet (lookoutwall.py), the
// bench (parkbench.py), the landing stage (landingstage.py) and the rowing boats (rowingboat.py) are made in
// Blender; what is left here of them is where each stands and what it stops.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { createRandom } from '../../core/math.js';
import { GORGE } from '../layout.js';
import { GORGE_RAILS, gorgeIsClear } from '../gorge.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, bothSides, vertexColorMaterial } from '../build.js';
import { beaverDam } from '../critterparts.js';
import { framer } from './frame.js';
import { building } from './homes.js';

const CABLE = '#262a2c';
const TIMBER = '#8a6a48';
const PLANK = '#9c7d58';
const BARK = '#6d5a45';
const CUT = '#d6b98a';
const HULL_COLOURS = ['#e8e2d2', '#3e6a8a', '#a8402f'];

/** A point `along` metres out over the water from a landing and `across` to its left, looking out. */
const fromQuay = (quay, across, along) => ({
  x: quay.x + Math.sin(quay.rotation) * along + Math.cos(quay.rotation) * across,
  z: quay.z + Math.cos(quay.rotation) * along - Math.sin(quay.rotation) * across,
});

/**
 * The ferryman's hut as models/ferryhut.py makes it: where it stands from a landing's shore point (across to the
 * left and along out over the water, as fromQuay has them), half its width and depth with its plinth, where the
 * stone before its door lies from its middle, and how tall it is to its ridge.
 */
const HUT = { across: -9.5, along: -7, halfX: 1.85, halfZ: 1.5, door: [0.87, 1.9], tall: 3.7 };
/**
 * The slipway as models/cableslip.py makes it, from the shore point at the water's level: where its kerbs
 * begin, up on the bank, how far either side of its middle they run, and how high up its post the cable is made
 * fast.
 */
const SLIP = { back: -1.2, kerb: 3.25, fast: 0.67 };

/**
 * Each landing's slipway of road slabs between two kerbs with a rail on each, which keep a car on it, on a pier
 * that stands on the bed; the cable laid across the water between the landings, rising to a post on each bank;
 * and the ferryman's hut to one side of the way down.
 */
function ferryLandings(parts, obstacles) {
  const { quays, north, south } = GORGE.ferry;
  const slip = building('cableslip');
  const hut = building('ferryhut');
  for (const quay of quays) {
    const { to, rotation } = quay;
    slip.add(parts, { ...fromQuay(quay, 0, 0), y: GORGE.level, ry: rotation }, ['ramp']);
    for (const side of [-1, 1]) {
      const [a, b] = [fromQuay(quay, side * SLIP.kerb, SLIP.back), fromQuay(quay, side * SLIP.kerb, to)];
      obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.15 });
    }
    // The hut, well to one side of the way and back from the water, its door and window towards the water and
    // its sign towards the way. Its floor is a step above the ground before its door; its plinth goes down to
    // the ground wherever that lies lower.
    const at = fromQuay(quay, HUT.across, HUT.along);
    const ground = (across, along) => {
      const p = fromQuay(quay, HUT.across + across, HUT.along + along);
      return terrainHeight(p.x, p.z);
    };
    const corners = [-1, 1].flatMap(i => [-1, 1].map(j => ground(i * HUT.halfX, j * HUT.halfZ)));
    const y = Math.min(Math.max(ground(...HUT.door) + 0.05, Math.max(...corners) - 0.35), Math.min(...corners) + 1.3);
    hut.add(parts, { ...at, y, ry: rotation });
    obstacles.push({ ...at, halfX: HUT.halfX, halfZ: HUT.halfZ, rotation, radius: 0, tall: HUT.tall });
  }
  // The cable along the line the pontoon's pulleys follow, just at the water, and up to its posts.
  const [a, b] = quays.map(q => q.dock);
  const [ax, az] = [a.x - Math.cos(a.heading) * 3.06, a.z + Math.sin(a.heading) * 3.06];
  const [bx, bz] = [ax + (b.x - a.x), az + (b.z - a.z)];
  const level = GORGE.level + 0.04;
  parts.beam({ x: ax, y: level, z: az }, { x: bx, y: level, z: bz }, 0.06, CABLE);
  for (const [landing, end] of [
    [north, { x: ax, z: az }],
    [south, { x: bx, z: bz }],
  ]) {
    const quay = quays[landing === north ? 0 : 1];
    const side = Math.sign((end.x - quay.x) * Math.cos(quay.rotation) || 1);
    // On the hut's side the post stands at the hut's corner, leaving no gap between them to drive into.
    const post = side < 0 ? fromQuay(quay, HUT.across - 1.5, HUT.along + 2) : fromQuay(quay, 9.5, -1);
    const ground = terrainHeight(post.x, post.z);
    slip.addAlone(parts, 'post', { x: post.x, y: ground, z: post.z, ry: quay.rotation });
    const water = fromQuay(quay, side * 3.06, 3);
    parts.beam({ x: post.x, y: ground + SLIP.fast, z: post.z }, { x: water.x, y: level, z: water.z }, 0.05, CABLE);
    parts.beam({ x: water.x, y: level, z: water.z }, { x: end.x, y: level, z: end.z }, 0.05, CABLE);
    obstacles.push({ x: post.x, z: post.z, radius: 0.25 });
  }
}

/** The beavers' lodge on the bank, their dam of gnawed sticks across the arm's narrow head, and the pointed stumps of the trees they felled. */
function beavers(parts, obstacles) {
  const { beavers: home } = GORGE.wild;
  // The lodge: a low dome of mud and sticks on the bank, down to the lowest of the ground round it
  // or the water, with sticks laid over it each bedded into the mud.
  const round = Array.from({ length: 12 }, (_, k) => [
    Math.cos((k * Math.PI) / 6) * 2.6,
    Math.sin((k * Math.PI) / 6) * 2.6,
  ]);
  const bank = Math.max(GORGE.level, Math.min(...round.map(([dx, dz]) => terrainHeight(home.x + dx, home.z + dz))));
  const base = bank - 0.3;
  const lodge = new PartsBuilder().add(new THREE.IcosahedronGeometry(2.2, 3), '#6d5238', {
    x: home.x,
    y: base,
    z: home.z,
    sy: 0.6,
  });
  const sticks = ['#8c6c47', '#745a3c', '#a08058'];
  for (let k = 0; k < 36; k++) {
    const a = k * 2.399 + home.rotation;
    const r = 0.3 + (((k * 7) % 11) / 11) * 1.5;
    const h = 1.32 * Math.sqrt(1 - (r / 2.2) ** 2) - 0.08;
    const slope = Math.atan((1.32 * r) / (2.2 * 2.2 * Math.sqrt(1 - (r / 2.2) ** 2)));
    lodge.box(0.09, 0.08, 0.9, sticks[k % 3], {
      x: home.x + Math.cos(a) * r,
      y: base + h,
      z: home.z + Math.sin(a) * r,
      ry: -a + Math.PI / 2,
      rx: slope,
    });
  }
  const mesh = lodge.mesh();
  mesh.castShadow = true;
  obstacles.push({ x: home.x, z: home.z, radius: 2.1 });
  const [from, to] = [
    { x: -91, z: 1181 },
    { x: -75, z: 1181 },
  ];
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const dam = new THREE.Mesh(beaverDam(length, 0.6), vertexColorMaterial);
  dam.position.set((from.x + to.x) / 2, GORGE.level, (from.z + to.z) / 2);
  dam.rotation.y = Math.atan2(-(to.z - from.z), to.x - from.x) + Math.PI / 2;
  dam.castShadow = true;
  obstacles.push({ ax: from.x, az: from.z, bx: to.x, bz: to.z, radius: 0.5 });
  // Stumps gnawed to a point, on the bank round the lodge, too low to stop a car.
  const random = createRandom(6451);
  for (let k = 0; k < 7; k++) {
    const a = random() * Math.PI * 2;
    const r = 5 + random() * 7;
    const [x, z] = [home.x + Math.cos(a) * r, home.z + Math.sin(a) * r];
    if (GORGE.waterOut(x, z) < 0.5 || !gorgeIsClear(x, z, 0)) continue;
    const y = terrainHeight(x, z);
    const radius = 0.12 + random() * 0.08;
    parts.add(new THREE.CylinderGeometry(radius, radius * 1.1, 0.3, 7), BARK, { x, y: y + 0.12, z });
    parts.add(new THREE.ConeGeometry(radius * 0.95, 0.24, 7), CUT, { x, y: y + 0.39, z });
  }
  return [mesh, dam];
}

/**
 * A parapet of squared stone round the lookout's edge (models/lookoutwall.py), from beside the way in round the
 * side where the hillside falls away to the water, past the view to the castle, and on to where the ground rises,
 * with a pier at each end; the rail along the way's edge runs on to the first pier where it comes near, so there
 * is no gap between them. Its top is level all the way: where the ground falls away under it, its foot goes down.
 * A bench stands against it facing the castle.
 */
function lookout(parts, obstacles) {
  const { lookout: spot, castle } = GORGE;
  const toward = Math.atan2(castle.x - spot.x, castle.z - spot.z);
  const radius = spot.radius + 1.2;
  const way = GORGE.tracks.lookout;
  const inward = way.at(way.length - 6);
  const arrive = Math.atan2(inward.x - spot.x, inward.z - spot.z);
  // A length of the wall is the chord of a quarter of a radian of this round.
  const points = [];
  for (let a = 0.55; a <= 4.0501; a += 0.25) {
    const angle = arrive - a;
    points.push({ x: spot.x + Math.sin(angle) * radius, z: spot.z + Math.cos(angle) * radius });
  }
  const wall = building('lookoutwall');
  const y = terrainHeight(spot.x, spot.z);
  for (let k = 1; k < points.length; k++) {
    const [p, q] = [points[k - 1], points[k]];
    const middle = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 };
    // Its face with the smaller stones looks in to the lookout; every other length is the mirror image of the one before.
    const ry = Math.atan2(spot.x - middle.x, spot.z - middle.z);
    wall.add(parts, { ...middle, y, ry }, ['wall'], k % 2 === 0);
    obstacles.push({ ax: p.x, az: p.z, bx: q.x, bz: q.z, radius: 0.35 });
  }
  for (const [end, next] of [
    [points[0], points[1]],
    [points.at(-1), points.at(-2)],
  ]) {
    // The wall runs off along the pier's own -X.
    wall.add(parts, { ...end, y, ry: Math.atan2(next.z - end.z, end.x - next.x) }, ['pier']);
    obstacles.push({ x: end.x, z: end.z, radius: 0.45 });
  }
  const posts = GORGE_RAILS.flatMap(line => [line[0], line.at(-1)]);
  const tie = posts.find(post => Math.hypot(post.x - points[0].x, post.z - points[0].z) < 4);
  if (tie) {
    const [from, to] = [terrainHeight(tie.x, tie.z), y];
    for (const height of [0.92, 0.5])
      parts.beam(
        { x: tie.x, y: from + height, z: tie.z },
        { x: points[0].x, y: to + height, z: points[0].z },
        0.1,
        PLANK,
        0.14,
      );
    obstacles.push({ ax: tie.x, az: tie.z, bx: points[0].x, bz: points[0].z, radius: 0.12 });
  }
  // The bench, facing the view, right up against the parapet, so nothing could be caught between them.
  const seat = framer({
    x: spot.x + Math.sin(toward) * (radius - 0.95),
    z: spot.z + Math.cos(toward) * (radius - 0.95),
    rotation: toward,
  });
  building('parkbench').add(parts, seat.at(0, 0, 0));
  obstacles.push({ ...seat.local(0, -0.03), halfX: 1.0, halfZ: 0.27, rotation: toward, radius: 0 });
}

/**
 * The landing stage as models/landingstage.py makes it: how long a bay is, how far in from a bay's edge its piles
 * stand and the post of its rail, how far over the water its planks are, and half its width with the rail.
 */
const STAGE = { bay: 2.2, piles: 0.18, post: 0.06, over: 0.6, halfX: 1.1 };

/**
 * The landing stage out from the shore below the campers' meadow: bays of planks on piles, with a rail down one
 * side, from where the bank comes down to the height of its planks out to its head over deep water.
 */
function jetty(parts, obstacles) {
  const { jetty: pier } = GORGE;
  const { local, rotation } = framer({ x: pier.x, z: pier.z, rotation: pier.heading + Math.PI });
  const stage = building('landingstage');
  const deck = GORGE.level + STAGE.over;
  const bank = lz => Math.max(...[-1, 0, 1].map(lx => terrainHeight(local(lx, lz).x, local(lx, lz).z)));
  let from = 2;
  while (from < pier.length - STAGE.bay && bank(from) > deck) from += 0.1;
  const bays = Math.round((pier.length - from) / STAGE.bay);
  /** Sets pieces down with the middle of a bay's near edge at `lz` along the stage. */
  const set = (names, lz, mirrored = false) =>
    stage.add(parts, { ...local(0, lz), y: deck, ry: rotation }, names, mirrored);
  /** A pile is the left one of a pair: its mirror image is the right one. */
  const piles = lz => [false, true].forEach(mirrored => set(['pile'], lz, mirrored));
  for (let k = 0; k < bays; k++) {
    const lz = from + k * STAGE.bay;
    set(['bay', 'rail'], lz);
    // A post is modelled where a stretch of rail ends: one stands as far in from where each begins.
    set(['post'], lz + 2 * STAGE.post);
    piles(lz);
  }
  const head = from + bays * STAGE.bay;
  set(['end', 'bollard', 'line', 'post'], head);
  set(['bollard'], head, true);
  // The last pair stands as far in from the end as the others do from the near edge of their bays.
  piles(head - 2 * STAGE.piles);
  obstacles.push({
    ...local(0, (from + head) / 2),
    halfX: STAGE.halfX,
    halfZ: (head - from) / 2,
    rotation,
    radius: 0.1,
  });
}

/** How far up a rowing boat's side (models/rowingboat.py) the water comes from under its keel when it is afloat. */
const AFLOAT = 0.17;

/** A small motor boat with a cuddy, in its own frame (bow to +X). */
function boatGeometry(colour) {
  const parts = new PartsBuilder();
  const [long, beam] = [5.2, 1.9];
  parts.box(long, 0.55, beam, colour, { y: 0.15 });
  parts.add(new THREE.ConeGeometry(beam / 2, 1.2, 4, 1), colour, {
    x: long / 2 + 0.5,
    y: 0.15,
    rz: -Math.PI / 2,
    ry: Math.PI / 4,
    sz: 0.72,
  });
  parts.box(long - 0.3, 0.06, beam - 0.25, PLANK, { y: 0.38 });
  parts.box(1.6, 0.8, beam - 0.3, '#e8e2d2', { x: 0.6, y: 0.8 });
  parts.box(1.62, 0.32, beam - 0.2, '#3d5459', { x: 0.6, y: 0.95 });
  parts.box(0.4, 0.6, 0.35, '#2a2d2e', { x: -long / 2 - 0.1, y: 0.3 });
  return parts.geometry();
}

/** A rowing boat afloat, its oars shipped, as a mesh of its own with its bow to +X and its keel's underside at the mesh's own level. */
function rowingBoat(colour) {
  const parts = new PartsBuilder();
  building('rowingboat').add(parts, { ry: Math.PI / 2 }, undefined, false, { painted: colour });
  return parts.mesh();
}

/** A sailing dinghy, bow to +X, with its sail drawn in and a helmsman. */
function dinghyGeometry() {
  const parts = new PartsBuilder();
  parts.box(3.6, 0.45, 1.5, '#f1ede2', { y: 0.12 });
  parts.add(new THREE.ConeGeometry(0.75, 1, 4, 1), '#f1ede2', {
    x: 2.3,
    y: 0.12,
    rz: -Math.PI / 2,
    ry: Math.PI / 4,
    sz: 0.6,
  });
  parts.box(0.1, 5.2, 0.1, '#c9c3b4', { x: 0.7, y: 2.9 });
  parts.box(2.6, 0.08, 0.08, '#c9c3b4', { x: -0.55, y: 1.05 });
  const sail = new THREE.BufferGeometry();
  sail.setAttribute('position', new THREE.Float32BufferAttribute([0.65, 1.1, 0, 0.65, 5.4, 0, -1.8, 1.1, 0], 3));
  sail.computeVertexNormals();
  parts.add(bothSides(sail), '#f4efe3');
  parts.box(0.45, 0.7, 0.4, '#d9762f', { x: -1.1, y: 0.75, z: 0.35 });
  parts.box(0.3, 0.3, 0.3, '#e0b89a', { x: -1.1, y: 1.25, z: 0.35 });
  return parts.geometry();
}

/**
 * The setts of the castle's way, from the saddle up the steep last stretch to its gate and through
 * it into the courtyard: grey and brown stones in rows across the way, set into the ground with a
 * narrow joint between them, their tops just proud of it.
 */
function cobbles(parts) {
  const way = GORGE.tracks.castle;
  const { from } = GORGE.cobbles;
  const to = way.length - GORGE.castle.radius + 2;
  const random = createRandom(6457);
  const shades = ['#8e8a82', '#7d7972', '#9a948a', '#857a6c', '#a19a8e'];
  const [long, wide] = [0.62, 0.6];
  for (let s = from; s < to; s += long) {
    const p = way.at(s + long / 2);
    const [a, b] = [way.at(s), way.at(s + long)];
    const pitch = Math.atan2(terrainHeight(b.x, b.z) - terrainHeight(a.x, a.z), long);
    const row = Math.round((s - from) / long) % 2 ? wide / 2 : 0;
    for (let across = -1.8 + row; across < 1.8; across += wide) {
      const q = way.offset(s + long / 2, across + wide / 2);
      const y = terrainHeight(q.x, q.z);
      parts.box(long - 0.05, 0.16, wide - 0.05, shades[Math.floor(random() * shades.length)], {
        x: q.x,
        y: y - 0.04,
        z: q.z,
        ry: Math.atan2(-p.dx, -p.dz),
        rx: pitch,
      });
    }
  }
}

/** The rails along the steep banks beside the ways (see GORGE_RAILS): timber posts with two rails along them, solid all the way. */
function rails(parts, obstacles) {
  for (const line of GORGE_RAILS) {
    const ground = line.map(p => terrainHeight(p.x, p.z));
    line.forEach((p, k) => {
      parts.box(0.16, 1.15, 0.16, TIMBER, { x: p.x, y: ground[k] + 0.42, z: p.z });
      if (k === 0) return;
      const q = line[k - 1];
      for (const height of [0.92, 0.5])
        parts.beam(
          { x: q.x, y: ground[k - 1] + height, z: q.z },
          { x: p.x, y: ground[k] + height, z: p.z },
          0.1,
          PLANK,
          0.14,
        );
      obstacles.push({ ax: q.x, az: q.z, bx: p.x, bz: p.z, radius: 0.12 });
    });
  }
}

export const buildGorgeSites = (group, obstacles) => runToEnd(gorgeSitesSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* gorgeSitesSlices(group, obstacles) {
  const parts = new PartsBuilder();
  ferryLandings(parts, obstacles);
  cobbles(parts);
  const homes = beavers(parts, obstacles);
  lookout(parts, obstacles);
  jetty(parts, obstacles);
  rails(parts, obstacles);
  const mesh = parts.mesh();
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh, ...homes);

  // The boats: anchored ones swinging a little on the water, and the dinghy sailing its circle.
  const boats = GORGE.boats.map((boat, i) => {
    const colour = HULL_COLOURS[i % HULL_COLOURS.length];
    const rowing = boat.kind === 'rowing';
    const hull = rowing ? rowingBoat(colour) : new THREE.Mesh(boatGeometry(colour), vertexColorMaterial);
    hull.castShadow = true;
    group.add(hull);
    // Out on deep water, where no car can go; a ring round where it swings at anchor.
    obstacles.push({ x: boat.x, z: boat.z, radius: rowing ? 2.6 : 3.2 });
    return { hull, ...boat, draught: rowing ? AFLOAT : 0.12 };
  });
  const dinghy = new THREE.Mesh(dinghyGeometry(), vertexColorMaterial);
  dinghy.castShadow = true;
  group.add(dinghy);
  const { sail } = GORGE;
  const update = time => {
    for (const [i, boat] of boats.entries()) {
      const swing = Math.sin(time * 0.05 + i * 2.1) * 0.25;
      boat.hull.position.set(boat.x, GORGE.level - boat.draught + Math.sin(time * 0.9 + i) * 0.03, boat.z);
      boat.hull.rotation.set(
        Math.sin(time * 0.7 + i) * 0.03,
        boat.rotation + swing,
        Math.sin(time * 0.5 + i) * 0.02,
        'YXZ',
      );
    }
    // Round once in about four minutes, heeled over in the breeze.
    const a = (time / 240) * Math.PI * 2;
    dinghy.position.set(sail.x + Math.cos(a) * sail.radius, GORGE.level - 0.1, sail.z + Math.sin(a) * sail.radius);
    dinghy.rotation.set(0.25 + Math.sin(time * 0.6) * 0.03, -a - Math.PI, 0, 'YXZ');
  };
  update(0);
  return { update };
}
