// The chateau on the knoll above the village square, a country house and not a fortress: two storeys
// of ochre plaster with white corners and red mansard roofs round a courtyard, with a gatehouse
// across the front under a clock tower with an onion cap and an arched gateway that the track from
// the square drives through, to a round fountain in the courtyard that a car drives round and out
// again the same way. Behind the house is a formal garden of clipped hedges in a pattern with a
// statue. It is all inside a balustrade round the knoll's top. Peacocks walk the courtyard, and one
// fans its tail when a car stops near. Windows and two lamps at the gate light at night.
import * as THREE from 'three';
import { angleDelta, damp, smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { createChickens } from '../chickens.js';
import { FOOTHILLS, FOOT_TOWN } from '../layout.js';
import { PartsBuilder, hipRoof } from '../build.js';
import { terrainHeight } from '../terrain.js';
import { framer } from './frame.js';
import { archAt, roofOverBox } from '../roofs.js';
import { STONE, createGlowMaterial, plantTrees, window } from './footkit.js';
import { createRig, pose } from './rig.js';

const OCHRE = '#dcb86e';
const WHITE = '#f3eee0';
const MANSARD = '#9c3b2b';
const MANSARD_TOP = '#ad4630';
const COPPER = '#5f8a74';
const GOLD = '#d8a93a';
const HEDGE = '#4a6f3a';
const LAWN = '#86aa5e';

const { centre, court, fountain, gate, gateHeight, front, rear, wall } = FOOT_TOWN.chateau;
/** Where the ranges stand: the front across the gate, the wings down each side and the rear, in the frame's metres. */
const RANGE = { eave: 7, outer: court + front, rearOuter: court + rear };
const GARDEN = { z0: -RANGE.rearOuter, z1: wall.back + 0.5, half: RANGE.outer };

/** A roof of two pitches over walls `w` by `d` at the middle (x, z) of a frame, rising from height `y0`: steep, then shallow under a flat top. */
function mansard(parts, at, x, z, w, d, y0, turn = 0) {
  const [lower, upper] = [1.9, 0.9];
  const [w1, d1] = [Math.max(w - 3.2, 0.8), Math.max(d - 3.2, 0.8)];
  parts.add(hipRoof(w + 1, d + 1, y0, w - 1.6, d - 1.6, y0 + lower), MANSARD, at(x, 0, z, { ry: turn }));
  parts.add(hipRoof(w - 1.6, d - 1.6, y0 + lower, w1, d1, y0 + lower + upper), MANSARD_TOP, at(x, 0, z, { ry: turn }));
  parts.box(w1, 0.1, d1, MANSARD_TOP, at(x, y0 + lower + upper, z, { ry: turn }));
  return y0 + lower + upper;
}

/** The facade's windows: two rows of tall ones at `positions` along a wall facing `facing` (radians from the frame's +Z). */
function windows(parts, glow, frame, positions, line, facing, { rows = [1.9, 5.3], width = 1.0, height = 1.7 } = {}) {
  for (const along of positions) {
    for (const y of rows) {
      const [lx, lz] = facing % Math.PI === 0 ? [along, line] : [line, along];
      const p = { ...frame.local(lx, lz), y: frame.at(0, y, 0).y };
      window(parts, glow, p, frame.rotation + facing, { width, height });
    }
  }
}

function* house(parts, glow, frame, obstacles) {
  const { at, local, rotation } = frame;
  const eave = RANGE.eave;
  const { outer, rearOuter } = RANGE;
  const range = (x0, z0, x1, z1, color = OCHRE) => {
    parts.box(x1 - x0, eave, z1 - z0, color, at((x0 + x1) / 2, eave / 2, (z0 + z1) / 2));
    obstacles.push({
      ...local((x0 + x1) / 2, (z0 + z1) / 2),
      halfX: (x1 - x0) / 2,
      halfZ: (z1 - z0) / 2,
      rotation,
      radius: 0,
    });
  };
  // The front range is cut through by the gateway: a round-headed arch 4.5 m high.
  const frontZ = [court, outer];
  const shape = new THREE.Shape();
  shape.moveTo(-outer, 0);
  shape.lineTo(outer, 0);
  shape.lineTo(outer, eave);
  shape.lineTo(-outer, eave);
  shape.lineTo(-outer, 0);
  const hole = new THREE.Path();
  hole.moveTo(-gate, 0);
  hole.lineTo(-gate, gateHeight - gate);
  hole.absarc(0, gateHeight - gate, gate, Math.PI, 0, true);
  hole.lineTo(gate, 0);
  hole.lineTo(-gate, 0);
  shape.holes.push(hole);
  parts.add(
    new THREE.ExtrudeGeometry(shape, { depth: front, bevelEnabled: false, curveSegments: 10 }),
    OCHRE,
    at(0, 0, frontZ[0]),
  );
  for (const side of [-1, 1]) {
    const [x0, x1] = side < 0 ? [-outer, -gate] : [gate, outer];
    obstacles.push({
      ...local((x0 + x1) / 2, (frontZ[0] + frontZ[1]) / 2),
      halfX: (x1 - x0) / 2,
      halfZ: front / 2,
      rotation,
      radius: 0,
    });
  }
  yield 'gate';
  // The wings down each side of the courtyard, and the rear range across the back of it.
  range(-outer, -court, -court, court);
  range(court, -court, outer, court);
  range(-outer, -rearOuter, outer, -court);

  // White corners in alternate stones, a string course between the storeys.
  for (const [cx, cz] of [
    [-outer, outer],
    [outer, outer],
    [-outer, -rearOuter],
    [outer, -rearOuter],
  ]) {
    for (let k = 0; k < 7; k++) {
      const long = k % 2 ? 0.55 : 0.85;
      const [sx, sz] = [Math.sign(cx), Math.sign(cz)];
      parts.box(long, 0.95, 0.08, WHITE, at(cx - sx * (long / 2 - 0.04), 0.5 + k, cz + sz * 0.04));
      parts.box(0.08, 0.95, long, WHITE, at(cx + sx * 0.04, 0.5 + k, cz - sz * (long / 2 - 0.04)));
    }
  }
  // The string course on the front stops at the gateway.
  for (const side of [-1, 1]) {
    parts.box(outer - gate - 0.05, 0.25, 0.06, WHITE, at((side * (outer + gate + 0.05)) / 2, 3.55, outer + 0.03));
  }
  parts.box(2 * outer + 0.1, 0.25, 0.06, WHITE, at(0, 3.55, -rearOuter - 0.03));
  parts.box(0.06, 0.25, outer + rearOuter, WHITE, at(-outer - 0.03, 3.55, (outer - rearOuter) / 2));
  parts.box(0.06, 0.25, outer + rearOuter, WHITE, at(outer + 0.03, 3.55, (outer - rearOuter) / 2));
  yield 'ranges';

  // The roofs: a mansard over each part, and the clock tower between the two halves of the front.
  const towerHalf = 4.4;
  mansard(parts, at, -(outer + towerHalf) / 2, (court + outer) / 2, outer - towerHalf, front, eave);
  mansard(parts, at, (outer + towerHalf) / 2, (court + outer) / 2, outer - towerHalf, front, eave);
  mansard(parts, at, -(outer + court) / 2, 0, outer - court, 2 * court - 0.4, eave, 0);
  mansard(parts, at, (outer + court) / 2, 0, outer - court, 2 * court - 0.4, eave, 0);
  mansard(parts, at, 0, -(court + rearOuter) / 2, 2 * outer, rearOuter - court, eave);
  yield 'roofs';

  // The windows: out to the square and the garden, and in on the courtyard. The front's, either side of the tower and the arch.
  const side = [-1, 1];
  windows(parts, glow, frame, [-13.2, -10.2, -7.2, 7.2, 10.2, 13.2], outer, 0);
  windows(parts, glow, frame, [-13.2, -10.2, -7.2, 7.2, 10.2, 13.2], court, Math.PI);
  for (const s of side) {
    const along = [-8.4, -4.2, 0, 4.2, 8.4];
    windows(parts, glow, frame, along, s * court, -s * (Math.PI / 2));
    windows(parts, glow, frame, [-13, -8, -3, 2, 7, 12], s * outer, s * (Math.PI / 2));
  }
  windows(parts, glow, frame, [-13.5, -10.5, -7.5, -4.5, 4.5, 7.5, 10.5, 13.5], -court, 0);
  windows(parts, glow, frame, [-13.5, -10.5, -7.5, -4.5, 4.5, 7.5, 10.5, 13.5], -rearOuter, Math.PI);
  yield 'windows';

  // The main door in the middle of the rear range, on the courtyard: pilasters, a lintel and a pediment, a step.
  const dz = -court;
  parts.box(2.2, 3.2, 0.12, '#4a3626', at(0, 1.6, dz + 0.04));
  for (const s of side) parts.box(0.4, 3.6, 0.3, WHITE, at(s * 1.5, 1.8, dz + 0.1));
  parts.box(3.8, 0.4, 0.4, WHITE, at(0, 3.8, dz + 0.1));
  parts.add(
    new THREE.CylinderGeometry(1.3, 1.3, 0.3, 3).rotateX(Math.PI / 2).rotateZ(Math.PI),
    WHITE,
    at(0, 4.4, dz + 0.1, { rz: 0 }),
  );
  parts.box(3.2, 0.14, 0.9, STONE, at(0, 0.0, dz + 0.5));
  glow.box(0.9, 0.5, 0.05, '#ffffff', at(0, 3.45, dz + 0.12));
  yield 'door';

  // The clock tower over the gate: a square tower with a clock face each way, a cornice, an onion cap in copper, a lantern, a ball and a spire.
  const [tz0, tz1] = [court + 0.2, outer - 0.2];
  const tower = { top: 12.4, z: (tz0 + tz1) / 2 };
  parts.box(towerHalf * 2, tower.top - eave, tz1 - tz0, OCHRE, at(0, (tower.top + eave) / 2, tower.z));
  parts.box(towerHalf * 2 + 0.7, 0.4, tz1 - tz0 + 0.7, WHITE, at(0, tower.top + 0.2, tower.z));
  for (const s of side) {
    const z = s > 0 ? tz1 : tz0;
    const clock = at(0, 9.8, z + s * 0.05);
    parts.add(new THREE.CylinderGeometry(1.2, 1.2, 0.12, 14).rotateX(Math.PI / 2), '#2a2a2e', clock);
    parts.add(
      new THREE.CylinderGeometry(1.05, 1.05, 0.14, 14).rotateX(Math.PI / 2),
      '#f4efe0',
      at(0, 9.8, z + s * 0.06),
    );
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      parts.box(
        0.08,
        k % 3 ? 0.12 : 0.22,
        0.04,
        '#2a2a2e',
        at(Math.sin(a) * 0.88, 9.8 + Math.cos(a) * 0.88, z + s * 0.14, { rz: -a * s }),
      );
    }
    parts.box(0.1, 0.8, 0.04, '#2a2a2e', at(0, 10.1, z + s * 0.14));
    parts.box(0.6, 0.1, 0.04, '#2a2a2e', at(0.25 * s, 9.8, z + s * 0.14));
    // The tower's openings above the clock.
    glow.box(0.9, 1.2, 0.05, '#ffffff', at(0, 11.4, z + s * 0.03));
  }
  const dome = tower.top + 0.4;
  parts.add(new THREE.SphereGeometry(2.4, 10, 7), COPPER, {
    ...local(0, tower.z),
    y: at(0, dome + 1.9, 0).y,
    sx: 1.5,
    sy: 1.25,
    sz: 0.85,
    ry: rotation,
  });
  parts.add(new THREE.CylinderGeometry(0.45, 0.6, 0.8, 8), COPPER, at(0, dome + 4.3, tower.z));
  parts.add(new THREE.ConeGeometry(0.55, 1.6, 8), COPPER, at(0, dome + 5.5, tower.z));
  parts.add(new THREE.IcosahedronGeometry(0.22, 0), GOLD, at(0, dome + 6.4, tower.z));
  parts.box(0.06, 0.9, 0.06, GOLD, at(0, dome + 6.9, tower.z));
  yield 'tower';
  // Two lamps at the gate, on brackets either side of the arch, lit at night.
  for (const s of side) {
    parts.box(0.1, 0.1, 0.6, '#2f3331', at(s * 4.0, 3.9, outer + 0.3));
    parts.box(0.3, 0.1, 0.3, '#2f3331', at(s * 4.0, 4.3, outer + 0.6));
    glow.box(0.24, 0.34, 0.24, '#ffffff', at(s * 4.0, 4.05, outer + 0.6));
  }
}

/** The courtyard: cobbles with a paler ring round a round fountain, which the car drives round. */
function courtyard(parts, at, local, obstacles) {
  parts.box(2 * court, 1.0, 2 * court, '#bcb193', at(0, -0.47, 0));
  parts.add(new THREE.CylinderGeometry(5.6, 5.6, 1.0, 28), '#d6ccb2', at(0, -0.46, 0));
  // The basin of stone with the water in it, the pedestal and its bowl.
  parts.add(new THREE.CylinderGeometry(fountain, fountain + 0.1, 0.65, 18), STONE, at(0, 0.3, 0));
  parts.add(new THREE.CylinderGeometry(fountain - 0.25, fountain - 0.25, 0.1, 18), '#6aa5c0', at(0, 0.62, 0));
  parts.add(new THREE.CylinderGeometry(0.28, 0.36, 1.5, 8), STONE, at(0, 1.1, 0));
  parts.add(new THREE.CylinderGeometry(0.8, 0.4, 0.3, 12), STONE, at(0, 1.9, 0));
  parts.add(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 12), '#6aa5c0', at(0, 2.06, 0));
  parts.add(new THREE.IcosahedronGeometry(0.2, 0), '#9cd0e6', at(0, 2.25, 0));
  obstacles.push({ ...local(0, 0), radius: fountain });
}

/** A balustrade: a rail on squared balusters along the line from (x0, z0) to (x1, z1) in the frame, following the ground, with a pier at each end. */
function balustrade(parts, local, [x0, z0], [x1, z1]) {
  const length = Math.hypot(x1 - x0, z1 - z0);
  const count = Math.max(1, Math.round(length / 1.15));
  const turn = Math.atan2(local(x1, z1).x - local(x0, z0).x, local(x1, z1).z - local(x0, z0).z);
  const top = k => {
    const p = local(x0 + ((x1 - x0) * k) / count, z0 + ((z1 - z0) * k) / count);
    return { ...p, y: terrainHeight(p.x, p.z) };
  };
  for (let k = 0; k <= count; k++) {
    const p = top(k);
    const pier = k === 0 || k === count;
    if (pier) parts.box(0.55, 1.55, 0.55, '#bdb7a8', { x: p.x, y: p.y + 0.6, z: p.z, ry: turn });
    else parts.box(0.18, 0.8, 0.18, '#cfcabb', { x: p.x, y: p.y + 0.45, z: p.z, ry: turn });
    if (k < count) {
      const q = top(k + 1);
      parts.beam({ x: p.x, y: p.y + 0.95, z: p.z }, { x: q.x, y: q.y + 0.95, z: q.z }, 0.2, '#bdb7a8', 0.16);
    }
  }
}

/** The formal garden: gravel paths, four beds with clipped hedges round them, a ring of hedge round a statue, topiary, and a hedge along the back. */
function* garden(parts, frame, obstacles) {
  const { at, local, rotation } = frame;
  const { z0, z1, half } = GARDEN;
  const depth = z0 - z1;
  const middle = (z0 + z1) / 2;
  parts.box(2 * half, 1.0, depth, '#d8c9a6', at(0, -0.47, middle));
  const beds = [-1, 1].flatMap(sx => [0, 1].map(k => ({ x: sx * 6.8, z: z0 - 3.6 - k * 6.2 })));
  beds.forEach(({ x, z }, n) => {
    parts.box(5.6, 0.2, 4.8, LAWN, at(x, 0, z));
    for (const [w, d, ox, oz] of [
      [6.2, 0.6, 0, 2.7],
      [6.2, 0.6, 0, -2.7],
      [0.6, 5.4, 3.1, 0],
      [0.6, 5.4, -3.1, 0],
    ])
      parts.box(w, 0.95, d, HEDGE, at(x + ox, 0.47, z + oz));
    ['#c8452e', '#e5b52a', '#f0ece0', '#6a4a9a', '#c8452e', '#e5b52a'].forEach((color, k) =>
      parts.box(0.5, 0.3, 0.5, color, at(x - 1.6 + (k % 3) * 1.6, 0.3, z - 0.9 + Math.floor(k / 3) * 1.8)),
    );
    if (n % 2 === 0) parts.add(new THREE.ConeGeometry(0.7, 1.8, 8), '#3f6334', at(x, 0.95, z));
  });
  yield 'beds';
  // The statue: a pedestal, a figure in pale stone with its arm out, in a ring of clipped hedge.
  const [sx, sz] = [0, z0 - 6.7];
  const ringHedges = 14;
  for (let k = 0; k < ringHedges; k++) {
    const a = (k / ringHedges) * Math.PI * 2;
    parts.box(
      1.25,
      0.9,
      0.55,
      HEDGE,
      at(sx + Math.cos(a) * 3.1, 0.45, sz + Math.sin(a) * 3.1, { ry: rotation - a + Math.PI / 2 }),
    );
  }
  parts.box(1.1, 1.6, 1.1, '#cfcabb', at(sx, 0.7, sz));
  parts.box(1.3, 0.2, 1.3, '#bdb7a8', at(sx, 1.6, sz));
  parts.box(0.5, 1.0, 0.3, '#e4dfd2', at(sx, 2.2, sz));
  parts.box(0.34, 0.34, 0.3, '#e4dfd2', at(sx, 2.9, sz));
  parts.box(0.14, 0.8, 0.14, '#e4dfd2', at(sx + 0.45, 2.6, sz, { rz: -0.6 }));
  parts.box(0.14, 0.7, 0.14, '#e4dfd2', at(sx - 0.38, 2.1, sz));
  yield 'fountain';
  // Topiary at the corners: a cone on a ball, and the back hedge.
  for (const [tx, tz] of [
    [-13.4, z0 - 1.5],
    [13.4, z0 - 1.5],
    [-13.4, z1 + 1.2],
    [13.4, z1 + 1.2],
  ]) {
    parts.add(new THREE.IcosahedronGeometry(0.7, 1), '#3f6334', at(tx, 0.75, tz));
    parts.add(new THREE.ConeGeometry(0.55, 1.6, 8), '#3f6334', at(tx, 2.0, tz));
  }
  parts.box(2 * half - 1, 1.7, 0.8, HEDGE, at(0, 0.75, z1 + 0.6));
  // Two peacocks standing on the lawns, as still as the statue.
  for (const [px, pz, turn] of [
    [-11.5, -22.5, 0.6],
    [0, -17.4, -2.2],
  ]) {
    const peacock = peacockGeometry().clone();
    const { x, z } = local(px, pz);
    peacock.applyMatrix4(new THREE.Matrix4().makeRotationY(rotation + turn).setPosition(x, at(0, 0.1, 0).y, z));
    parts.parts.push(peacock);
  }
  // The garden is solid all through, as one block: no car can reach it, and none can be caught in it.
  obstacles.push({ ...local(0, middle), halfX: half, halfZ: depth / 2, rotation, radius: 0 });
}

/** The peacock, facing +X: a blue breast and neck, a crested head, and a train of green and bronze trailing behind. */
function peacockGeometry() {
  const parts = new PartsBuilder({ bevel: 0.06 })
    .add(new THREE.IcosahedronGeometry(0.3, 0), '#2f6f9a', { y: 0.55, sx: 1.3, sy: 0.95, sz: 0.8 })
    .box(0.14, 0.5, 0.14, '#2f6f9a', { x: 0.36, y: 0.88, rz: -0.15 })
    .box(0.2, 0.15, 0.15, '#2f6f9a', { x: 0.42, y: 1.16 })
    .box(0.12, 0.05, 0.06, '#d9b34a', { x: 0.56, y: 1.14 })
    .box(0.06, 0.16, 0.2, '#3f8f9a', { x: 0.38, y: 1.3 })
    .box(1.1, 0.06, 0.34, '#3f7a4a', { x: -0.9, y: 0.34, rz: 0.3 })
    .box(1.0, 0.06, 0.2, '#b58a3a', { x: -0.95, y: 0.4, z: 0.14, rz: 0.1 })
    .box(1.0, 0.06, 0.2, '#b58a3a', { x: -0.95, y: 0.4, z: -0.14, rz: 0.1 });
  for (const z of [-0.08, 0.08]) parts.box(0.04, 0.3, 0.04, '#a8a090', { y: 0.15, z });
  return parts.geometry();
}

/** The one that shows off, in two parts: the bird, and its tail in a fan of green with blue eyes, round a joint at its base. */
function showGeometries() {
  const bird = new PartsBuilder({ bevel: 0.06 })
    .add(new THREE.IcosahedronGeometry(0.3, 0), '#2f6f9a', { y: 0.55, sx: 1.3, sy: 0.95, sz: 0.8 })
    .box(0.14, 0.5, 0.14, '#2f6f9a', { x: 0.36, y: 0.88, rz: -0.15 })
    .box(0.2, 0.15, 0.15, '#2f6f9a', { x: 0.42, y: 1.16 })
    .box(0.12, 0.05, 0.06, '#d9b34a', { x: 0.56, y: 1.14 })
    .box(0.06, 0.16, 0.2, '#3f8f9a', { x: 0.38, y: 1.3 });
  for (const z of [-0.08, 0.08]) bird.box(0.04, 0.3, 0.04, '#a8a090', { y: 0.15, z });
  // The tail: feathers of green with a blue eye at the tip, in a fan standing in the plane across the bird.
  const fan = new PartsBuilder();
  const feathers = 11;
  for (let k = 0; k < feathers; k++) {
    const a = ((k / (feathers - 1)) * 2 - 1) * 1.15;
    const [cos, sin] = [Math.cos(a), Math.sin(a)];
    fan.box(0.03, 1.9, 0.15, k % 2 ? '#3f8a52' : '#2f7a46', { y: 0.95 * cos, z: 0.95 * sin, rx: a });
    fan.box(0.05, 0.22, 0.17, '#2f5fa8', { y: 1.78 * cos, z: 1.78 * sin, rx: a });
  }
  // The folded train lying behind, which shows when the fan is shut.
  bird.box(1.1, 0.06, 0.34, '#3f7a4a', { x: -0.9, y: 0.34, rz: 0.3 });
  return { bird: bird.geometry(), fan: fan.geometry() };
}

/** Builds it all at once (see footChateauSlices). */
export const buildFootChateau = (group, obstacles) => runToEnd(footChateauSlices(group, obstacles));

/** Builds the chateau, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* footChateauSlices(group, obstacles) {
  const chateau = FOOTHILLS.chateau;
  // The courtyard's middle, a little behind the end of the track; everything is placed from there.
  const middle = framer(chateau).local(0, centre);
  const frame = framer({ ...middle, rotation: chateau.rotation });
  const { at, local } = frame;
  const parts = new PartsBuilder();
  const glow = new PartsBuilder();

  yield* house(parts, glow, frame, obstacles);
  yield 'house';
  courtyard(parts, at, local, obstacles);
  yield 'courtyard';
  yield* garden(parts, frame, obstacles);
  yield 'garden';

  // The balustrade round the knoll's top, meeting the front range at both ends: the garden and the lawns inside it can't be reached.
  const { x: ex, front: ef, back: eb } = wall;
  const lines = [
    [
      [-RANGE.outer, ef],
      [-ex, ef],
    ],
    [
      [RANGE.outer, ef],
      [ex, ef],
    ],
    [
      [-ex, ef],
      [-ex, eb],
    ],
    [
      [ex, ef],
      [ex, eb],
    ],
    [
      [-ex, eb],
      [ex, eb],
    ],
  ];
  for (const [from, to] of lines) {
    balustrade(parts, local, from, to);
    const [a, b] = [local(...from), local(...to)];
    obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.35 });
  }
  yield 'walls';
  // Trees on the lawns either side of the house.
  const lawnTrees = [
    [-21.5, 8, '#d2ae3a'],
    [-22, -5, '#c0702c'],
    [21.5, 9, '#c0702c'],
    [22, -4, '#d2ae3a'],
    [-22, -20, '#b8452e'],
    [22.5, -21, '#d2ae3a'],
  ].map(([tx, tz, leaves]) => {
    const { x, z } = local(tx, tz);
    return { x, y: terrainHeight(x, z), z, height: 6.5, leaves };
  });
  plantTrees(group, lawnTrees);
  yield 'trees';

  group.add(parts.mesh());
  const lit = createGlowMaterial();
  group.add(glow.mesh({ material: lit, castShadow: false }));
  yield 'lit';

  // --- Peacocks. Those walking go where the hens go, in a flock of their own across the courtyard's back; the one that shows off is a rig of two parts. ---
  const walkers = createChickens(group, {
    yards: [
      {
        x: middle.x,
        z: middle.z,
        rotation: chateau.rotation,
        x0: -9,
        x1: 9,
        z0: -9,
        z1: -5.5,
        hens: 3,
      },
    ],
    hen: peacockGeometry(),
    rooster: null,
    seed: 9043,
  });
  // The peacocks are put where they start, with nobody near enough to frighten them, for the chateau's reach to be measured from.
  walkers.update(0, { x: middle.x + 100, z: middle.z });
  const { bird, fan } = showGeometries();
  const show = createRig([bird, fan], {
    reach: { x: middle.x, y: terrainHeight(middle.x, middle.z) + 2, z: middle.z, radius: 30 },
  });
  group.add(show.mesh);
  yield 'chickens';
  const home = local(5.4, -3.4);
  const homeY = terrainHeight(home.x, home.z);
  let spread = 0;
  let facing = frame.rotation;
  const place = () => {
    show.set(0, pose({ x: home.x, y: homeY, z: home.z, ry: facing }));
    // The fan stands up behind the body as it opens, wide and tall as the bird's own height.
    const open = smoothstep(spread, 0, 1);
    show.set(
      1,
      pose({
        x: home.x - Math.cos(facing) * 0.35,
        y: homeY + 0.35,
        z: home.z + Math.sin(facing) * 0.35,
        ry: facing,
        sx: 1,
        sy: 0.1 + open * 0.9,
        sz: 0.1 + open * 0.9,
      }),
    );
  };
  yield 'show';
  place();
  show.settle();

  // The roof the camera keeps under: the gateway's arch, through the front range under the tower.
  const floor = at(0, 0, 0).y;
  const arch = archAt(gate, gateHeight - gate);
  const passage = roofOverBox({
    ...local(0, (court + RANGE.outer) / 2),
    halfX: gate,
    halfZ: (RANGE.outer - court) / 2 + 0.1,
    rotation: frame.rotation,
    floor,
    height: lx => floor + arch(lx),
  });

  return {
    roofs: [passage],
    update(dt, night, player) {
      lit.emissiveIntensity = smoothstep(night, 0.3, 0.7) * 1.6;
      if (player) {
        walkers.update(dt, player);
        const away = Math.hypot(player.x - home.x, player.z - home.z);
        const stopped = Math.abs(player.speed ?? 0) < 1.2 && away < 16;
        spread = damp(spread, stopped ? 1 : 0, 1.4, dt);
        // It turns to face the car while it shows off.
        if (stopped) {
          const towards = Math.atan2(-(player.z - home.z), player.x - home.x) + Math.PI;
          facing += angleDelta(facing, towards) * (1 - Math.exp(-1.5 * dt));
        }
      }
      place();
      show.flush();
    },
    hearHorn: (x, z) => walkers.hearHorn(x, z),
    getState: () => ({ spread }),
  };
}
