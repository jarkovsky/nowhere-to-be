// The foothills' fish ponds (FOOTHILLS.ponds): three carp ponds in a chain, one below the next, the
// track running along the bunds between them. Reeds and bulrushes stand round the rims, a timber
// sluice box sits in each bund, old oaks stand along one bund well off the track, and by the top
// pond is a fisherman's hut with nets drying on a frame. A punt lies at the edge of the middle pond,
// an angler sits on a stool by each pond, and now and then a carp rises and leaves a ring on the
// water that spreads and is gone. (The heron that stands at the ponds is the critters'; see
// POND_HERON in critterplaces.js.)
import * as THREE from 'three';
import { createRandom, lerp } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { FOOTHILLS, TRACKS } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, gableEnds, gableRoof, localFrame } from '../build.js';

const { ponds } = FOOTHILLS;
const TRACK = TRACKS.find(track => track.id === 'foot-ponds').path;
const TIMBER = '#6b4d38';
const WOOD = ['#8b6446', '#7f5a3f', '#946b4a'];
const OAK = ['#7f7a2e', '#9a8a2e', '#a8742c', '#8c6a28'];

/** How far from the middle of pond `p` along the angle `angle`, as [a, c]: `k` times its outline. */
function outline(p, angle, k) {
  const [cos, sin] = [Math.cos(p.turn), Math.sin(p.turn)];
  const [u, v] = [Math.cos(angle) * p.along * k, Math.sin(angle) * p.across * k];
  return [p.a + u * cos - v * sin, p.c + u * sin + v * cos];
}
const world = (a, c) => FOOTHILLS.spot(a, c);
const groundAt = (a, c) => {
  const p = world(a, c);
  return terrainHeight(p.x, p.z);
};
/** The track's distance from (a, c). */
const wayFrom = (a, c) => {
  const p = world(a, c);
  return TRACK.nearest(p.x, p.z).distance;
};

/** Where the water ends going out from the middle of pond `p` along `angle`: `k` of its outline, and the point there. */
function shore(p, angle) {
  for (let k = 0.5; k < 2.4; k += 0.02) {
    const [a, c] = outline(p, angle, k);
    if (groundAt(a, c) > p.level + 0.12) return { k, a, c };
  }
  const [a, c] = outline(p, angle, 2.4);
  return { k: 2.4, a, c };
}

/** True if (a, c) is dry, off the track by `room`, and more than `edge` from every pond's shore. */
function dry(a, c, room, edge = 0) {
  if (wayFrom(a, c) < room) return false;
  for (const p of ponds) {
    if (groundAt(a, c) < p.level + 0.15) return false;
    if (edge > 0) {
      const out = FOOTHILLS.ovalOut(a, c, p);
      if (out < edge) return false;
    }
  }
  return true;
}

/** A person on a stool at (x, z), turned to face `yaw`, with a rod held out over the water. */
function addAngler(parts, x, z, yaw, shirt, water) {
  const y = terrainHeight(x, z);
  const at = (lx, ly, lz) => ({
    x: x + lx * Math.cos(yaw) + lz * Math.sin(yaw),
    y: y + ly,
    z: z - lx * Math.sin(yaw) + lz * Math.cos(yaw),
    ry: yaw,
  });
  for (const [lx, lz] of [
    [-0.18, -0.18],
    [0.18, -0.18],
    [0, 0.2],
  ])
    parts.box(0.05, 0.42, 0.05, TIMBER, at(lx, 0.21, lz));
  parts.box(0.42, 0.06, 0.42, WOOD[0], at(0, 0.43, 0));
  parts.box(0.36, 0.5, 0.24, shirt, at(0, 0.75, -0.02));
  parts.box(0.3, 0.14, 0.4, '#5a5a4a', at(0, 0.5, 0.2));
  parts.box(0.22, 0.22, 0.22, '#e8c8a4', at(0, 1.15, 0));
  parts.box(0.34, 0.07, 0.34, '#7c6a3c', at(0, 1.3, 0));
  parts.box(0.22, 0.2, 0.2, '#5a5a4a', at(0, 0.2, 0.34));
  // The rod, up and out over the water, and its line dropping.
  const tip = { ...at(0.1, 2.0, 2.6) };
  parts.beam({ ...at(0.1, 0.9, 0.3) }, tip, 0.03, '#5a4a38', 0.03);
  // The line drops to the water, where a red float sits.
  const down = water - y;
  parts.beam(tip, { ...at(0.1, down + 0.02, 2.7) }, 0.01, '#e8e1cf', 0.01);
  parts.box(0.08, 0.1, 0.08, '#c8302a', at(0.1, down, 2.7));
}

/** An oak: a thick trunk and a heap of leaves in autumn colours. */
function addOak(parts, random, x, z) {
  const y = terrainHeight(x, z);
  parts.add(new THREE.CylinderGeometry(0.4, 0.62, 5.0, 7), '#5b4636', { x, y: y + 2.1, z });
  for (const [dx, dy, dz, r] of [
    [0, 5.4, 0, 3.0],
    [2.7, 4.5, 1.0, 2.0],
    [-2.5, 4.6, -1.0, 2.1],
    [0.3, 7.1, 0.8, 1.8],
    [-1.0, 4.4, 2.7, 1.8],
  ]) {
    const colour = OAK[Math.floor(random() * OAK.length)];
    parts.add(new THREE.IcosahedronGeometry(r, 0), colour, {
      x: x + dx,
      y: y + dy,
      z: z + dz,
      ry: random() * 6,
      sy: 0.8,
    });
  }
}

/** Builds it all at once (see footPondsSlices). */
export const buildFootPonds = (group, obstacles) => runToEnd(footPondsSlices(group, obstacles));

/** Builds the ponds, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* footPondsSlices(group, obstacles) {
  const random = createRandom(4129);
  const parts = new PartsBuilder();

  // Reeds and bulrushes round each rim, in clumps, none where the track runs by.
  let clumps = 0;
  for (const p of ponds) {
    for (let angle = 0; angle < Math.PI * 2; angle += 0.09) {
      if (random() < 0.45) continue;
      const rim = shore(p, angle + random() * 0.05);
      const [a, c] = outline(p, angle, rim.k + 0.05 + random() * 0.04);
      if (wayFrom(a, c) < 3.4) continue;
      const w = world(a, c);
      const stalks = 3 + Math.floor(random() * 3);
      for (let k = 0; k < stalks; k++) {
        const height = 1.0 + random() * 1.1;
        const green = new THREE.Color().setHSL(0.17 + random() * 0.05, 0.4, 0.3 + random() * 0.12);
        const [ox, oz] = [(random() - 0.5) * 0.6, (random() - 0.5) * 0.6];
        const root = terrainHeight(w.x + ox, w.z + oz);
        parts.box(0.05, height, 0.03, green, {
          x: w.x + ox,
          y: root + height / 2 - 0.2,
          z: w.z + oz,
          ry: random() * 3,
          rz: (random() - 0.5) * 0.3,
        });
        if (k === 0 && random() < 0.5)
          parts.box(0.09, 0.3, 0.09, '#5b3d22', { x: w.x + ox, y: root + height - 0.1, z: w.z + oz });
      }
      if (++clumps % 8 === 0) yield 'reeds';
    }
  }
  yield 'ponds';

  // A sluice box in each bund, on the rim of the pond nearest the next, a little off the track.
  ponds.forEach((p, i) => {
    const next = ponds[i + 1] ?? { a: p.a - 38, c: p.c + 34 };
    const toward = Math.atan2(next.c - p.c, next.a - p.a);
    let best = null;
    for (let angle = 0; angle < Math.PI * 2; angle += 0.05) {
      const rim = shore(p, angle);
      const [a, c] = outline(p, angle, rim.k + 0.08);
      const gap = wayFrom(a, c);
      if (gap < 4.6) continue;
      const aim = Math.abs(Math.atan2(c - p.c, a - p.a) - toward);
      const turn = Math.min(aim, Math.PI * 2 - aim);
      if (!best || turn < best.turn) best = { a, c, turn, k: rim.k };
    }
    if (!best) return;
    const w = world(best.a, best.c);
    const yaw = Math.atan2(...FOOTHILLS.along(best.a - p.a, best.c - p.c));
    const base = terrainHeight(w.x, w.z);
    parts.box(1.5, 1.4, 1.0, TIMBER, { x: w.x, y: base + 0.05, z: w.z, ry: yaw });
    parts.box(1.7, 0.1, 1.2, WOOD[1], { x: w.x, y: base + 0.8, z: w.z, ry: yaw });
    parts.box(0.1, 0.7, 0.1, '#2e2926', { x: w.x, y: base + 1.15, z: w.z });
    parts.box(0.5, 0.06, 0.06, '#2e2926', { x: w.x, y: base + 1.5, z: w.z, ry: yaw });
    obstacles.push({ x: w.x, z: w.z, radius: 1.0 });
  });
  yield 'sluices';

  // Old oaks along the bund below the middle pond, well off the track.
  {
    let placed = 0;
    const oaks = [];
    for (let s = 110; s < 250 && placed < 5; s += 3) {
      const side = placed % 2 ? 1 : -1;
      const q = TRACK.offset(s, side * (6 + random() * 2.5));
      const l = FOOTHILLS.local(q.x, q.z);
      if (!dry(l.a, l.c, 5.2, 2.5)) continue;
      if (oaks.some(o => Math.hypot(o.x - q.x, o.z - q.z) < 9)) continue;
      addOak(parts, random, q.x, q.z);
      obstacles.push({ x: q.x, z: q.z, radius: 0.8 });
      oaks.push(q);
      placed++;
      yield 'oaks';
    }
  }
  yield 'oaks';

  // The fisherman's hut and the net frame beside it, on dry ground by the top pond, off the track.
  {
    let site = null;
    for (let angle = 0; angle < Math.PI * 2 && !site; angle += 0.15) {
      for (const more of [0.25, 0.35, 0.5]) {
        const rim = shore(ponds[0], 5.2 + angle);
        const [a, c] = outline(ponds[0], 5.2 + angle, rim.k + more);
        if (!dry(a, c, 12, 3.5)) continue;
        let flat = 0;
        for (const [da, dc] of [
          [-3, -3],
          [3, 3],
          [3, -3],
          [-3, 3],
        ])
          flat = Math.max(flat, Math.abs(groundAt(a + da, c + dc) - groundAt(a, c)));
        if (flat < 0.8) {
          site = { a, c, angle: 5.2 + angle, k: rim.k };
          break;
        }
      }
    }
    if (site) {
      const w = world(site.a, site.c);
      const [toward] = [FOOTHILLS.along(...outline(ponds[0], site.angle, 0.4).map((v, i) => v - [site.a, site.c][i]))];
      const rotation = Math.atan2(toward[0], toward[1]);
      const frame = localFrame(w.x, w.z, rotation);
      const base = groundAt(site.a, site.c);
      const [width, depth] = [3.6, 2.8];
      let low = Infinity;
      for (const lx of [-1, 1])
        for (const lz of [-1, 1])
          low = Math.min(low, terrainHeight(frame(lx * 1.8, lz * 1.4).x, frame(lx * 1.8, lz * 1.4).z));
      const floor = Math.max(base, low) + 0.1;
      const at = (lx, ly, lz, more = {}) => ({ ...frame(lx, lz), y: ly, ry: rotation, ...more });
      parts.box(width + 0.3, floor - low + 0.4, depth + 0.3, '#8f8b7b', at(0, (floor + low) / 2 - 0.1, 0));
      parts.box(width, 2.1, depth, '#8b6a4a', at(0, floor + 1.05, 0));
      for (let k = -4; k <= 4; k++) parts.box(0.05, 2.1, depth + 0.04, '#6f5238', at(k * 0.4, floor + 1.05, 0));
      parts.add(gableEnds(width, depth, 2.1, 3.6), '#8b6a4a', { ...frame(0, 0), y: floor, ry: rotation });
      parts.add(gableRoof(width, depth, 2.1, 3.6, 0.4, 0.15), '#7a5c3a', { ...frame(0, 0), y: floor, ry: rotation });
      parts.box(0.9, 1.7, 0.1, '#4a3626', at(-0.7, floor + 0.85, depth / 2 + 0.03));
      parts.box(0.6, 0.6, 0.1, '#2f3b42', at(0.9, floor + 1.3, depth / 2 + 0.03));
      parts.box(0.5, 1.5, 0.5, '#9a5a45', at(1.2, floor + 3.2, -0.6));
      obstacles.push({ ...frame(0, 0), halfX: width / 2 + 0.2, halfZ: depth / 2 + 0.2, rotation, radius: 0 });
      // The net frame: two posts and a bar across, with nets hung over it, to one side of the hut's front.
      const [f0, f1] = [frame(-5.2, 3.8), frame(-2.2, 3.8)];
      const gy = base;
      for (const f of [f0, f1]) parts.box(0.14, 2.3, 0.14, TIMBER, { x: f.x, y: gy + 1.1, z: f.z });
      parts.beam({ ...f0, y: gy + 2.2 }, { ...f1, y: gy + 2.2 }, 0.12, TIMBER, 0.12);
      for (let k = 0; k < 3; k++) {
        const t = (k + 0.5) / 3;
        const [nx, nz] = [lerp(f0.x, f1.x, t), lerp(f0.z, f1.z, t)];
        parts.box(0.9, 1.4, 0.04, ['#5f6d4a', '#6d5f4a', '#59664c'][k], {
          x: nx,
          y: gy + 1.45,
          z: nz,
          ry: rotation + 1.5708,
        });
        for (let row = 0; row < 4; row++)
          parts.box(0.92, 0.02, 0.06, '#33372a', { x: nx, y: gy + 0.9 + row * 0.3, z: nz, ry: rotation + 1.5708 });
      }
      obstacles.push({ ax: f0.x, az: f0.z, bx: f1.x, bz: f1.z, radius: 0.5 });
    }
  }
  yield 'hut';

  // The punt, lying at the edge of the middle pond.
  {
    const p = ponds[1];
    let best = null;
    for (let angle = 0; angle < Math.PI * 2; angle += 0.05) {
      const rim = shore(p, angle);
      const [a, c] = outline(p, angle, rim.k - 0.07);
      if (wayFrom(a, c) < 8) continue;
      const side = Math.abs(Math.sin(angle));
      if (!best || side > best.side) best = { a, c, angle, side };
    }
    if (best) {
      const w = world(best.a, best.c);
      const yaw = Math.atan2(...FOOTHILLS.along(Math.cos(best.angle), Math.sin(best.angle))) + 1.4;
      const at = (lx, ly, lz) => {
        const f = localFrame(w.x, w.z, yaw)(lx, lz);
        return { x: f.x, y: p.level + ly, z: f.z, ry: yaw };
      };
      parts.box(0.95, 0.1, 3.8, '#6a7a58', at(0, 0.02, 0));
      for (const side of [-1, 1]) parts.box(0.08, 0.34, 3.8, '#6a7a58', at(side * 0.45, 0.2, 0));
      for (const end of [-1, 1]) parts.box(0.95, 0.3, 0.1, '#6a7a58', at(0, 0.2, end * 1.85));
      parts.box(0.06, 0.06, 3.4, '#5a4a38', at(0.2, 0.13, 0));
      obstacles.push({ x: w.x, z: w.z, radius: 1.3 });
    }
  }
  yield 'punt';

  // An angler on a stool by each pond, off the track and well up on dry ground.
  for (const [i, p] of ponds.entries()) {
    let best = null;
    for (let angle = 0; angle < Math.PI * 2; angle += 0.06) {
      const rim = shore(p, angle);
      const [a, c] = outline(p, angle, rim.k + 0.07);
      if (wayFrom(a, c) < 6.2) continue;
      const dist = Math.hypot(...FOOTHILLS.along(a - p.a, c - p.c));
      // Spread them round: the first on the far side, the others on the near.
      const aim = [0.4, 3.0, 1.6][i];
      const turn = Math.abs(Math.sin((angle - aim) / 2));
      if (!best || turn < best.turn) best = { a, c, angle, turn, dist };
    }
    if (!best) continue;
    const w = world(best.a, best.c);
    const toward = FOOTHILLS.along(p.a - best.a, p.c - best.c);
    addAngler(parts, w.x, w.z, Math.atan2(toward[0], toward[1]), ['#4f7a8a', '#b0603a', '#6a8a52'][i], p.level);
    obstacles.push({ x: w.x, z: w.z, radius: 0.55 });
    yield 'anglers';
  }
  yield 'anglers';

  const mesh = parts.mesh();
  mesh.name = 'ponds';
  group.add(mesh);

  // The rings of rising carp: flat thin rings on the water that open out and are gone, each pond in its own time.
  const RINGS = 6;
  const rings = new THREE.InstancedMesh(
    new THREE.RingGeometry(0.34, 0.46, 14).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#e8f0ec' }),
    RINGS,
  );
  rings.frustumCulled = false;
  rings.castShadow = rings.receiveShadow = false;
  group.add(rings);
  const spots = Array.from({ length: RINGS }, (_, i) => {
    const p = ponds[i % 3];
    const angle = random() * Math.PI * 2;
    const [a, c] = outline(p, angle, 0.3 + random() * 0.4);
    return { ...world(a, c), level: p.level, period: 9 + random() * 9, phase: random() * 20 };
  });
  const dummy = new THREE.Object3D();
  const update = time => {
    spots.forEach((spot, i) => {
      const t = ((time + spot.phase) % spot.period) / 2.4;
      const size = t < 1 ? 0.5 + t * 2.4 : 0;
      dummy.position.set(spot.x, spot.level + 0.03, spot.z);
      dummy.scale.setScalar(Math.max(size, 0.0001));
      dummy.updateMatrix();
      rings.setMatrixAt(i, dummy.matrix);
    });
    rings.instanceMatrix.needsUpdate = true;
  };
  update(0);

  return { update };
}
