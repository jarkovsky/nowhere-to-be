// The gorge's smaller sites: the chain ferry's two landings, each with its steel ramp, the cable
// across the water and the ferryman's hut; the beavers' lodge and their dam of gnawed sticks at
// the head of the north arm, with the stumps they have felled; the lookout's parapet and bench
// over the bend; the jetty below the campers' meadow with its boats; the boats anchored out on
// the water and a dinghy sailing slowly round; and the timber rails along the drops beside the
// ways. The dam, the power station and the castle are built in gorgedam.js and gorgecastle.js.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { createRandom } from '../../core/math.js';
import { GORGE } from '../layout.js';
import { GORGE_RAILS, gorgeIsClear } from '../gorge.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, bothSides, gableEnds, gableRoof, vertexColorMaterial } from '../build.js';
import { beaverDam } from '../critterparts.js';

const CONCRETE = '#a9a69c';
const STEEL = '#5e676b';
const DECK = '#6f746f';
const RAIL = '#d9d3c3';
const CABLE = '#262a2c';
const TIMBER = '#8a6a48';
const PLANK = '#9c7d58';
const DARK_TIMBER = '#5f4a35';
const STONE = '#9d968a';
const ROOF = '#7c3328';
const SHUTTERS = '#3f6248';
const BARK = '#6d5a45';
const CUT = '#d6b98a';
const HULL_COLOURS = ['#e8e2d2', '#3e6a8a', '#a8402f'];

/** A point `along` metres out over the water from a landing and `across` to its left, looking out. */
const fromQuay = (quay, across, along) => ({
  x: quay.x + Math.sin(quay.rotation) * along + Math.cos(quay.rotation) * across,
  z: quay.z + Math.cos(quay.rotation) * along - Math.sin(quay.rotation) * across,
});

/**
 * Each landing's steel ramp, with girders either side, which keep a car on it, and a pile under the
 * end of each standing on the bed; the cable laid across the water between the landings, rising to a post on each bank;
 * and the ferryman's hut, a little timber cabin to one side of the way down.
 */
function ferryLandings(parts, obstacles) {
  const { quays, north, south } = GORGE.ferry;
  for (const quay of quays) {
    const { from, to, width, low, high, rotation } = quay;
    const at = (across, y, along) => ({ ...fromQuay(quay, across, along), y });
    parts.beam(at(0, low - 0.06, from), at(0, high - 0.06, to), width, DECK, 0.12);
    for (const side of [-1, 1]) {
      const x = side * (width / 2 + 0.15);
      parts.beam(at(x, low - 0.02, from - 1.6), at(x, high - 0.02, to), 0.3, STEEL, 0.6);
      parts.beam(at(x, low + 0.9, from - 1.6), at(x, high + 0.9, to), 0.08, RAIL);
      for (let k = 0; k <= 3; k++) {
        const along = from - 1.6 + ((to - from + 1.6) * k) / 3;
        parts.box(0.08, 0.9, 0.08, RAIL, { ...at(x, low + 0.45 + ((high - low) * k) / 3, along), ry: rotation });
      }
      const [a, b] = [fromQuay(quay, x, from - 1.6), fromQuay(quay, x, to)];
      obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.25 });
      const pile = fromQuay(quay, x, to - 0.1);
      const bed = terrainHeight(pile.x, pile.z) - 0.3;
      parts.box(0.34, high - 0.2 - bed, 0.34, CONCRETE, { ...pile, y: (high - 0.2 + bed) / 2, ry: rotation });
    }
    // The ferryman's hut, well to one side of the way and back from the water.
    const hut = fromQuay(quay, -9.5, -7);
    const y = terrainHeight(hut.x, hut.z);
    const turn = rotation + Math.PI;
    // Its stone footing reaches down to the lowest of the ground under its corners.
    const corners = [-1, 1].flatMap(i => [-1, 1].map(j => fromQuay(quay, -9.5 + i * 1.7, -7 + j * 1.4)));
    const foot = Math.min(...corners.map(c => terrainHeight(c.x, c.z))) - 0.3;
    parts.box(3.4, y + 0.2 - foot, 2.8, STONE, { x: hut.x, y: (y + 0.2 + foot) / 2, z: hut.z, ry: turn });
    parts.box(3, 2.3, 2.4, TIMBER, { x: hut.x, y: y + 1.35, z: hut.z, ry: turn });
    parts.add(gableEnds(3, 2.4, 0, 1.1), TIMBER, { x: hut.x, y: y + 2.5, z: hut.z, ry: turn });
    const roof = gableRoof(3, 2.4, 0, 1.1, 0.35);
    parts.add(roof, ROOF, { x: hut.x, y: y + 2.5, z: hut.z, ry: turn });
    const front = (across, up, extra = {}) => ({
      ...fromQuay(quay, -9.5 + across, -7 + 1.2),
      y: y + up,
      ry: turn,
      ...extra,
    });
    parts.box(0.9, 1.8, 0.06, DARK_TIMBER, front(0.6, 1.1));
    // Its window shuttered while the ferryman is out on the water.
    for (const side of [-1, 1]) parts.box(0.38, 0.75, 0.06, SHUTTERS, front(-0.8 + side * 0.2, 1.6));
    obstacles.push({ x: hut.x, z: hut.z, halfX: 1.7, halfZ: 1.4, rotation: turn, radius: 0 });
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
    const post = side < 0 ? fromQuay(quay, -11, -5) : fromQuay(quay, 9.5, -1);
    const ground = terrainHeight(post.x, post.z);
    parts.box(0.32, 1.3, 0.32, DARK_TIMBER, { x: post.x, y: ground + 0.5, z: post.z });
    const water = fromQuay(quay, side * 3.06, 3);
    parts.beam({ x: post.x, y: ground + 1, z: post.z }, { x: water.x, y: level, z: water.z }, 0.05, CABLE);
    parts.beam({ x: water.x, y: level, z: water.z }, { x: end.x, y: level, z: end.z }, 0.05, CABLE);
    obstacles.push({ x: post.x, z: post.z, radius: 0.3 });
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
 * A low stone parapet round the lookout's edge, from beside the way in round the side where the
 * hillside falls away to the water, past the view to the castle, and on to where the ground rises;
 * tied in to the rail along the way's edge where that comes near, so there is no gap between them.
 * A bench stands against it facing the castle.
 */
function lookout(parts, obstacles) {
  const { lookout: spot, castle } = GORGE;
  const toward = Math.atan2(castle.x - spot.x, castle.z - spot.z);
  const radius = spot.radius + 1.2;
  const way = GORGE.tracks.lookout;
  const inward = way.at(way.length - 6);
  const arrive = Math.atan2(inward.x - spot.x, inward.z - spot.z);
  const points = [];
  for (let a = 0.55; a <= 4.0501; a += 0.25) {
    const angle = arrive - a;
    points.push({ x: spot.x + Math.sin(angle) * radius, z: spot.z + Math.cos(angle) * radius });
  }
  const posts = GORGE_RAILS.flatMap(line => [line[0], line.at(-1)]);
  const tie = posts.find(post => Math.hypot(post.x - points[0].x, post.z - points[0].z) < 4);
  if (tie) points.unshift(tie);
  for (let k = 1; k < points.length; k++) {
    const [p, q] = [points[k - 1], points[k]];
    const ground = Math.min(terrainHeight(p.x, p.z), terrainHeight(q.x, q.z));
    parts.beam({ x: p.x, y: ground + 0.2, z: p.z }, { x: q.x, y: ground + 0.2, z: q.z }, 0.6, STONE, 1.4);
    obstacles.push({ ax: p.x, az: p.z, bx: q.x, bz: q.z, radius: 0.35 });
  }
  // The bench, facing the view, right up against the parapet, so nothing could be caught between them.
  const bench = { x: spot.x + Math.sin(toward) * (radius - 0.9), z: spot.z + Math.cos(toward) * (radius - 0.9) };
  const y = terrainHeight(bench.x, bench.z);
  parts.box(1.8, 0.08, 0.45, PLANK, { x: bench.x, y: y + 0.45, z: bench.z, ry: toward + Math.PI / 2 });
  for (const side of [-1, 1]) {
    const leg = { x: bench.x - Math.sin(toward) * side * 0.75, z: bench.z - Math.cos(toward) * side * 0.75 };
    parts.box(0.1, 0.45, 0.4, DARK_TIMBER, { x: leg.x, y: y + 0.22, z: leg.z, ry: toward + Math.PI / 2 });
  }
  obstacles.push({ x: bench.x, z: bench.z, halfX: 0.95, halfZ: 0.28, rotation: toward + Math.PI / 2, radius: 0 });
}

/** The jetty on piles out from the shore below the campers' meadow. */
function jetty(parts, obstacles) {
  const { jetty: pier } = GORGE;
  const dir = { x: -Math.sin(pier.heading), z: -Math.cos(pier.heading) };
  const deck = GORGE.level + 0.9;
  const start = 4;
  const [a, b] = [
    { x: pier.x + dir.x * start, z: pier.z + dir.z * start },
    { x: pier.x + dir.x * pier.length, z: pier.z + dir.z * pier.length },
  ];
  parts.beam({ ...a, y: deck }, { ...b, y: deck }, 2.2, PLANK, 0.16);
  for (const k of [
    ...Array.from({ length: Math.floor((pier.length - start) / 2.5) }, (_, i) => start + i * 2.5),
    pier.length - 0.1,
  ]) {
    for (const side of [-1, 1]) {
      const [x, z] = [pier.x + dir.x * k - dir.z * side * 1.16, pier.z + dir.z * k + dir.x * side * 1.16];
      const bed = Math.min(terrainHeight(x, z), deck - 0.4);
      parts.box(0.24, deck - bed + 0.6, 0.24, DARK_TIMBER, { x, y: (deck + bed) / 2 - 0.3, z });
    }
  }
  // A step down to it from the bank.
  const ground = terrainHeight(a.x, a.z);
  parts.box(2.4, Math.max(0.3, ground - deck + 0.6), 1.2, STONE, {
    ...a,
    y: (ground + deck) / 2 - 0.2,
    ry: pier.heading,
  });
  obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 1.2 });
}

/** A boat's hull, in its own frame (bow to +X): a rowing boat with its oars shipped, or a small motor boat with a cuddy. */
function boatGeometry(kind, colour) {
  const parts = new PartsBuilder();
  const long = kind === 'motor' ? 5.2 : 3.8;
  const beam = kind === 'motor' ? 1.9 : 1.4;
  parts.box(long, 0.55, beam, colour, { y: 0.15 });
  parts.add(new THREE.ConeGeometry(beam / 2, 1.2, 4, 1), colour, {
    x: long / 2 + 0.5,
    y: 0.15,
    rz: -Math.PI / 2,
    ry: Math.PI / 4,
    sz: 0.72,
  });
  parts.box(long - 0.3, 0.06, beam - 0.25, PLANK, { y: 0.38 });
  if (kind === 'motor') {
    parts.box(1.6, 0.8, beam - 0.3, '#e8e2d2', { x: 0.6, y: 0.8 });
    parts.box(1.62, 0.32, beam - 0.2, '#3d5459', { x: 0.6, y: 0.95 });
    parts.box(0.4, 0.6, 0.35, '#2a2d2e', { x: -long / 2 - 0.1, y: 0.3 });
  } else {
    for (const x of [-0.6, 0.5]) parts.box(0.25, 0.06, beam - 0.15, PLANK, { x, y: 0.45 });
    for (const side of [-1, 1]) parts.box(2.6, 0.05, 0.08, PLANK, { y: 0.5, z: side * 0.3 });
  }
  return parts.geometry();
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
    const hull = new THREE.Mesh(boatGeometry(boat.kind, HULL_COLOURS[i % HULL_COLOURS.length]), vertexColorMaterial);
    hull.castShadow = true;
    group.add(hull);
    // Out on deep water, where no car can go; a ring round where it swings at anchor.
    obstacles.push({ x: boat.x, z: boat.z, radius: boat.kind === 'motor' ? 3.2 : 2.6 });
    return { hull, ...boat };
  });
  const dinghy = new THREE.Mesh(dinghyGeometry(), vertexColorMaterial);
  dinghy.castShadow = true;
  group.add(dinghy);
  const { sail } = GORGE;
  const update = time => {
    for (const [i, boat] of boats.entries()) {
      const swing = Math.sin(time * 0.05 + i * 2.1) * 0.25;
      boat.hull.position.set(boat.x, GORGE.level - 0.12 + Math.sin(time * 0.9 + i) * 0.03, boat.z);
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
