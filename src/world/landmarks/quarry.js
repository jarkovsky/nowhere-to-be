// The foothills' quarry, at work. Steps of grey stone are cut into the faces round its floor and
// its upper terrace. On the floor an excavator digs a heap of blasted rock under the left-hand face
// and loads a dump truck; when the truck is full it drives to the yard, backs up to the hopper of a
// crusher, tips, and comes back, and a belt carries the crushed stone up to a cone of gravel. On the
// upper terrace a drilling rig works a little now and then beside the site hut, a siren post and a
// stack of cut blocks, and in the yard, beside the end of the old line, a crane lifts blocks between
// a stack and a flat wagon. Everything stands still at night, and stops for the car.
import * as THREE from 'three';
import { clamp, createRandom, smoothstep, valueNoise } from '../../core/math.js';
import { chassisPose } from '../../core/suspension.js';
import { runToEnd } from '../../core/slices.js';
import { FOOTWORK } from '../layout.js';
import { createPath, headingOf } from '../path.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, vertexColorMaterial } from '../build.js';
import { wetsWithGround } from '../detail.js';
import { framer } from './frame.js';
import { excavator } from './roadworks.js';

const STEEL = '#8e918c';
const DARK = '#3b3f3c';
const RUBBER = '#2c302e';
const YELLOW = '#d6a53a';
const ORANGE = '#d9752e';
const GLASS = '#4f6f73';
const STONE = ['#a39b8a', '#9a9384', '#aaa291', '#8f8979'];
const CUT = '#b9b09b';
const { Q } = FOOTWORK.quarry;
/** The stone of the faces, the heap of blasted rock and the cut blocks, which gets wet in the rain as the rough stretches' stones do. */
const WET_STONE = wetsWithGround(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), {
  darken: 0.4,
  gloss: 0.18,
});

/** Height of a bench in the faces, and how far a point in front of a face is from the car's reach (a metre or so). */
const BENCH = 3.4;
const STEP = 2;

/**
 * The faces round the floor and the terrace, each a line of points `from` to `to` on the quarry's
 * level ground in its own frame (u in from the mouth, v across) and the direction `rock` the ground
 * rises in. Benches of cut stone stand against the earth bank above each: a wall of grey stone
 * a bench high, its bedding lines and drill holes showing, with a narrow ledge on top of it.
 */
const WALLS = [
  { from: [3, 17], to: [37, 17], rock: [0, 1] },
  { from: [42, 21], to: [65, 21], rock: [0, 1] },
  { from: [30, -23], to: [30, 23], rock: [1, 0] },
  { from: [60, -31], to: [60, 27], rock: [1, 0] },
  { from: [44, -29], to: [64, -29], rock: [0, -1] },
  { from: [-4, -31], to: [40, -31], rock: [0, -1], lift: 1 },
];

const ground = (u, v) => {
  const p = Q(u, v);
  return terrainHeight(p.x, p.z);
};

function* rockFaces() {
  const positions = [];
  const colors = [];
  const tint = new THREE.Color();
  /** A quad of four [x, y, z] corners painted `hex`, turned to face `facing` ([x, y, z]). */
  const quad = (a, b, c, d, hex, facing) => {
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const dot = (uy * vz - uz * vy) * facing[0] + (uz * vx - ux * vz) * facing[1] + (ux * vy - uy * vx) * facing[2];
    const order = dot >= 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c];
    tint.set(hex);
    for (const p of order) {
      positions.push(...p);
      colors.push(tint.r, tint.g, tint.b);
    }
  };
  const random = createRandom(8123);
  for (const [w, wall] of WALLS.entries()) {
    const [r0, r1] = wall.rock;
    const length = Math.hypot(wall.to[0] - wall.from[0], wall.to[1] - wall.from[1]);
    const count = Math.round(length / STEP);
    const origin = Q(0, 0);
    const out = Q(r0, r1);
    const direction = [origin.x - out.x, 0, origin.z - out.z];
    const along = Q(wall.to[0] - wall.from[0], wall.to[1] - wall.from[1]);
    const alongBase = Q(0, 0);
    const wallDir = new THREE.Vector3(along.x - alongBase.x, 0, along.z - alongBase.z).normalize();
    /** One line of the wall at sample i: the benches' risers and tops. */
    const lines = [];
    for (let i = 0; i <= count; i++) {
      const u = wall.from[0] + ((wall.to[0] - wall.from[0]) * i) / count;
      const v = wall.from[1] + ((wall.to[1] - wall.from[1]) * i) / count;
      const profile = [];
      for (let s = -3; s <= 46; s += 0.25) profile.push([s, ground(u + r0 * s, v + r1 * s)]);
      const y0 = ground(u, v) + (wall.lift ?? 0);
      const contour = y => {
        for (let k = 1; k < profile.length; k++) {
          if (profile[k][1] >= y) {
            const [[sa, ha], [sb, hb]] = [profile[k - 1], profile[k]];
            return sa + ((y - ha) / (hb - ha || 1)) * (sb - sa);
          }
        }
        return null;
      };
      // The top of the face: where the ground eases off after rising steeply.
      const foot = profile.findIndex(([, h]) => h >= y0 + 0.45);
      let top = y0;
      for (let k = Math.max(foot, 0); k + 8 < profile.length; k++) {
        top = Math.max(top, profile[k][1]);
        if ((profile[k + 8][1] - profile[k][1]) / 2 < 0.5 && profile[k][1] - y0 > 3) break;
      }
      top = Math.min(top, y0 + 23);
      if (foot < 0 || top - y0 < 2.5) {
        lines.push(null);
        continue;
      }
      const benches = Math.max(1, Math.round((top - y0) / BENCH));
      const height = (top - y0) / benches;
      const heights = Array.from({ length: benches + 1 }, (_, k) => y0 + k * height);
      const at = (s, y) => {
        const p = Q(u + r0 * s, v + r1 * s);
        return [p.x, y, p.z];
      };
      lines.push({
        u,
        v,
        heights,
        risers: heights.map((y, k) => {
          const s = contour(y + 0.45);
          return s === null ? null : s - 0.1 + (valueNoise(i * 0.8 + w * 9, k * 1.7, 31) - 0.5) * 0.4;
        }),
        backs: heights.map(y => {
          const s = contour(y + 0.45);
          return s === null ? null : s + 0.25;
        }),
        at,
      });
    }
    for (let i = 0; i < count; i++) {
      const [a, b] = [lines[i], lines[i + 1]];
      if (!a || !b) continue;
      const benches = Math.min(a.heights.length, b.heights.length) - 1;
      for (let k = 0; k < benches; k++) {
        const [sa, sb, ta, tb] = [a.risers[k], b.risers[k], a.risers[k + 1], b.risers[k + 1]];
        if ([sa, sb, ta, tb].some(s => s === null)) continue;
        const tone = STONE[(w + k + i * 3 + Math.floor(random() * 3)) % STONE.length];
        const dark = new THREE.Color(tone).multiplyScalar(0.86).getStyle();
        const [ya0, yb0, ya1, yb1] = [a.heights[k], b.heights[k], a.heights[k + 1], b.heights[k + 1]];
        const mid = [(ya0 + ya1) / 2 - (ya1 - ya0) * 0.06, (yb0 + yb1) / 2 - (yb1 - yb0) * 0.06];
        // The lower part, a little darker, and the upper, where the bed ends.
        quad(a.at(sa, ya0), b.at(sb, yb0), b.at(sb, mid[1]), a.at(sa, mid[0]), dark, direction);
        quad(a.at(sa, mid[0]), b.at(sb, mid[1]), b.at(tb, yb1), a.at(ta, ya1), tone, direction);
        // The ledge on top, running back into the bank.
        const [ba, bb] = [a.backs[k + 1], b.backs[k + 1]];
        if (ba !== null && bb !== null && ba - ta > 0.05) {
          quad(a.at(ta, ya1), b.at(tb, yb1), b.at(bb, yb1), a.at(ba, ya1), '#847c6a', [0, 1, 0]);
        }
        // A drill hole every other step, a thin dark line down the bench.
        if (i % 2 === 0 && k < benches) {
          const s = sa - 0.03;
          const line = (dx, y) => {
            const p = a.at(s, y);
            return [p[0] + wallDir.x * dx, y, p[2] + wallDir.z * dx];
          };
          quad(
            line(0, ya0 + 0.4),
            line(0.12, ya0 + 0.4),
            line(0.12, ya1 - 0.5),
            line(0, ya1 - 0.5),
            '#4f4a40',
            direction,
          );
        }
      }
    }
    yield 'faces';
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, WET_STONE);
  mesh.receiveShadow = true;
  return mesh;
}

// --- The plant: hopper, crusher, belt, hut, siren post, stack of blocks, wagon, crane and rig ----

/** A place's frame turned to `rotation`, as framer. */
const frameAt = (spot, rotation = spot.heading) => framer({ x: spot.x, z: spot.z, rotation });

/** A box obstacle for a part of a frame: its middle (lx, lz), `halfX` and `halfZ` either side. */
const solidBox = ({ local, rotation }, lx, lz, halfX, halfZ) => ({
  ...local(lx, lz),
  halfX,
  halfZ,
  rotation,
  radius: 0,
});

function* buildPlant(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.07 });
  // The blasted rock and the cut blocks, apart from the machines so that they get wet.
  const stone = new PartsBuilder({ bevel: 0.07 });
  const { hopper, crusher, belt, hut, siren, rig, blocks, wagon, crane, stack, cone, pile } = FOOTWORK.quarry;

  // The hopper: a steel box with a dark mouth and a rim, and a chute down to the crusher beside it.
  const hop = frameAt(hopper);
  parts.box(4.8, 1.6, 4.8, '#6e7d62', hop.at(0, 0.8, 0));
  parts.box(5, 0.16, 0.3, YELLOW, hop.at(0, 1.68, -2.45));
  parts.box(5, 0.16, 0.3, YELLOW, hop.at(0, 1.68, 2.45));
  for (const x of [-2.45, 2.45]) parts.box(0.3, 0.16, 4.6, YELLOW, hop.at(x, 1.68, 0));
  parts.box(4.3, 0.1, 4.3, '#2f322f', hop.at(0, 1.62, 0));
  for (const [x, z, s] of [
    [-0.8, 0.4, 0.9],
    [0.7, -0.7, 0.7],
    [0.2, 1, 0.8],
    [-1.2, -1, 0.6],
  ])
    parts.box(s, s * 0.7, s, STONE[(Math.abs(x) * 7) % 4 | 0], hop.at(x, 1.75 + s * 0.3, z, { ry: x }));
  parts.box(4.2, 0.6, 3, '#59664f', hop.at(0, 1.1, 3.7, { rx: -0.12 }));
  obstacles.push(solidBox(hop, 0, 0, 2.5, 2.5), solidBox(hop, 0, 3.7, 2.1, 1.2));
  yield 'hopper';

  const cru = frameAt(crusher);
  parts.box(3.6, 2.4, 4.2, YELLOW, cru.at(0, 1.5, 0));
  parts.box(3.7, 0.3, 4.3, DARK, cru.at(0, 2.8, 0));
  parts.box(2.2, 0.9, 2, '#c4912e', cru.at(-0.3, 3.4, -0.3));
  for (const x of [-1.5, 1.5]) for (const z of [-1.7, 1.7]) parts.box(0.35, 0.9, 0.35, DARK, cru.at(x, 0.45, z));
  parts.add(new THREE.CylinderGeometry(1.15, 1.15, 0.35, 12), '#59605b', cru.at(2, 2.2, 0, { rz: Math.PI / 2 }));
  parts.add(new THREE.CylinderGeometry(0.4, 0.4, 0.4, 8), STEEL, cru.at(2.15, 2.2, 0, { rz: Math.PI / 2 }));
  parts.box(1.2, 0.8, 0.9, DARK, cru.at(-1.2, 3.9, 1.1));
  obstacles.push(solidBox(cru, 0, 0, 1.9, 2.2));
  yield 'crusher';

  // The belt rises from the crusher's side to over the cone of gravel.
  const rise = [1.6, 4.7];
  const top = { x: belt.to.x, y: terrainHeight(belt.to.x, belt.to.z) + rise[1], z: belt.to.z };
  const bottom = { x: belt.from.x, y: terrainHeight(belt.from.x, belt.from.z) + rise[0], z: belt.from.z };
  parts.beam(bottom, top, 0.9, DARK, 0.3);
  const length = Math.hypot(belt.to.x - belt.from.x, belt.to.z - belt.from.z);
  for (const side of [-0.5, 0.5]) {
    const [ox, oz] = [((belt.to.z - belt.from.z) / length) * side, (-(belt.to.x - belt.from.x) / length) * side];
    parts.beam(
      { ...bottom, x: bottom.x + ox, z: bottom.z + oz, y: bottom.y + 0.22 },
      { ...top, x: top.x + ox, z: top.z + oz, y: top.y + 0.22 },
      0.08,
      YELLOW,
      0.22,
    );
  }
  for (const t of [0.25, 0.55, 0.85]) {
    const [x, z] = [bottom.x + (top.x - bottom.x) * t, bottom.z + (top.z - bottom.z) * t];
    const y = bottom.y + (top.y - bottom.y) * t;
    const base = terrainHeight(x, z);
    parts.box(0.2, y - base - 0.2, 0.2, YELLOW, { x: x + 0.5, y: (y + base) / 2 - 0.1, z });
    parts.box(0.2, y - base - 0.2, 0.2, YELLOW, { x: x - 0.5, y: (y + base) / 2 - 0.1, z });
  }
  obstacles.push({ ax: belt.from.x, az: belt.from.z, bx: belt.to.x, bz: belt.to.z, radius: 0.8 });
  obstacles.push({ x: cone.x, z: cone.z, radius: 3 });
  obstacles.push({ x: pile.x, z: pile.z, radius: pile.radius - 0.2 });
  yield 'belt';
  // The heap of blasted rock under the face.
  const heap = frameAt({ ...pile, heading: 0 });
  const heapRandom = createRandom(5);
  for (let k = 0; k < 14; k++) {
    const a = heapRandom() * Math.PI * 2;
    const r = Math.sqrt(heapRandom()) * (pile.radius - 0.6);
    const size = 0.8 + heapRandom() * 1.1;
    const [px, pz] = [Math.cos(a) * r, Math.sin(a) * r];
    const high = 1.4 * (1 - r / pile.radius) + 0.2;
    stone.box(
      size,
      size * 0.8,
      size * 0.9,
      STONE[k % 4],
      heap.at(px, high + size * 0.2, pz, { ry: a, rx: heapRandom() - 0.5 }),
    );
  }
  yield 'heap';

  // The site hut on the terrace, with a door and a window facing the track, and a siren post.
  const cabin = frameAt(hut);
  parts.box(2.6, 2.5, 4.2, '#cdb98a', cabin.at(0, 1.35, 0));
  parts.box(2.9, 0.2, 4.5, '#6e6a62', cabin.at(0, 2.7, 0));
  parts.box(0.1, 1.9, 0.9, '#7a5636', cabin.at(1.32, 1.05, 1.1));
  parts.box(0.1, 0.8, 1.2, GLASS, cabin.at(1.32, 1.7, -0.9));
  for (const z of [-1.7, 1.7]) parts.box(2.7, 0.3, 0.4, '#8e8b7f', cabin.at(0, 0.15, z));
  obstacles.push(solidBox(cabin, 0, 0, 1.5, 2.3));
  const post = frameAt({ ...siren, heading: 0 });
  parts.box(0.3, 5, 0.3, '#59605b', post.at(0, 2.5, 0));
  parts.box(0.9, 0.5, 0.5, ORANGE, post.at(0, 5.2, 0));
  parts.add(new THREE.ConeGeometry(0.4, 0.6, 6), STEEL, post.at(0.55, 5.2, 0, { rz: -Math.PI / 2 }));
  obstacles.push({ x: siren.x, z: siren.z, radius: 0.4 });
  yield 'hut';

  // Cut blocks stacked on the terrace.
  const pileOfBlocks = frameAt(blocks);
  for (const [x, y, z, ry] of [
    [-1.1, 0.6, -0.7, 0],
    [1.1, 0.6, -0.7, 0.05],
    [-1.1, 0.6, 0.7, -0.04],
    [1.1, 0.6, 0.7, 0],
    [-1.1, 1.8, -0.7, 0.03],
    [1.1, 1.8, 0.7, 0],
  ])
    stone.box(2.1, 1.2, 1.3, CUT, pileOfBlocks.at(x, y, z, { ry }));
  obstacles.push(solidBox(pileOfBlocks, 0, 0, 2.3, 1.5));

  // The drilling rig: tracks, a cab and a tall mast whose rod comes down into the rock.
  const drill = frameAt(rig);
  for (const x of [-1.1, 1.1]) parts.box(0.7, 0.7, 4, RUBBER, drill.at(x, 0.4, 0.2));
  parts.box(2.2, 0.9, 3.4, YELLOW, drill.at(0, 1.1, 0.2));
  parts.box(1.5, 1.5, 1.4, '#c4912e', drill.at(0.2, 2.3, 1.1));
  parts.box(1.3, 0.9, 0.06, GLASS, drill.at(0.2, 2.5, 0.38));
  parts.box(0.5, 8, 0.5, STEEL, drill.at(0, 4.9, -1.5));
  parts.box(0.9, 0.3, 0.9, DARK, drill.at(0, 8.9, -1.5));
  parts.box(0.35, 0.35, 1.6, DARK, drill.at(0, 1.7, -0.7, { rx: 0.2 }));
  obstacles.push({ ...drill.local(0, 0.2), radius: 2.1 }, { ...drill.local(0, -1.4), radius: 1.2 });
  yield 'blocks';

  // The flat wagon: a platform on two bogies beside the end of the old line, on a short length of its own track.
  const car = frameAt(wagon);
  for (const x of [-0.72, 0.72]) {
    parts.box(0.1, 0.12, 8, DARK, car.at(x, 0.12, 0));
  }
  for (let z = -3.8; z <= 3.8; z += 0.8) parts.box(2.2, 0.1, 0.22, '#6f5238', car.at(0, 0.05, z));
  parts.box(2.6, 0.28, 6.8, '#7a5436', car.at(0, 1.05, 0));
  for (const z of [-2.4, 2.4]) {
    parts.box(2.2, 0.28, 1.8, DARK, car.at(0, 0.6, z));
    for (const x of [-0.72, 0.72]) {
      for (const dz of [-0.55, 0.55]) {
        parts.add(
          new THREE.CylinderGeometry(0.34, 0.34, 0.1, 10),
          RUBBER,
          car.at(x, 0.34, z + dz, { rz: Math.PI / 2 }),
        );
      }
    }
  }
  for (const z of [-3.2, 3.2]) for (const x of [-1.25, 1.25]) parts.box(0.1, 0.9, 0.1, DARK, car.at(x, 1.65, z));
  for (const z of [-3.5, 3.5]) parts.box(0.8, 0.2, 0.2, DARK, car.at(0, 0.9, z));
  obstacles.push(solidBox(car, 0, 0, 1.4, 3.5));

  // The crane's base, with tracks, and its tower; the jib turns on top of it (see below).
  const pad = frameAt(crane, crane.heading);
  for (const x of [-1.05, 1.05]) parts.box(0.6, 0.7, 2.8, RUBBER, pad.at(x, 0.4, 0));
  parts.box(2.3, 0.9, 2.5, YELLOW, pad.at(0, 1.15, 0));
  parts.box(0.8, 5.4, 0.8, YELLOW, pad.at(0, 4.2, 0));
  parts.box(1.1, 0.5, 1.1, DARK, pad.at(0, 7, 0));
  obstacles.push({ ...pad.local(0, 0), radius: 1.5 });

  // The stack the crane lifts from, beside it away from the wagon.
  const heapBlocks = frameAt(stack);
  for (const [x, y, z, ry] of [
    [0, 0.6, -0.7, 0.04],
    [0, 0.6, 0.7, -0.03],
    [0, 1.8, 0, 0.05],
  ])
    stone.box(1.9, 1.2, 1.3, CUT, heapBlocks.at(x, y, z, { ry }));
  obstacles.push(solidBox(heapBlocks, 0, 0, 1.1, 1.6));
  yield 'wagon';

  group.add(parts.mesh(), stone.mesh({ material: WET_STONE }));
}

// --- The machines ---------------------------------------------------------------------------------

/** The dump truck: one mesh for chassis and cab, one for the bed that tips, one for its load, and one for its wheels. */
function haulTruck() {
  const root = new THREE.Group();
  const parts = new PartsBuilder({ bevel: 0.06 });
  parts.box(1.2, 0.45, 7.2, DARK, { y: 0.95 });
  parts.box(2.45, 1.5, 1.8, ORANGE, { y: 2, z: -2.9 });
  parts.box(2.3, 0.7, 0.06, GLASS, { y: 2.35, z: -3.82 });
  for (const x of [-1.23, 1.23]) parts.box(0.06, 0.6, 1.1, GLASS, { x, y: 2.35, z: -2.95 });
  parts.box(2.5, 0.3, 0.3, DARK, { y: 0.9, z: -3.75 });
  for (const x of [-0.85, 0.85]) parts.box(0.32, 0.2, 0.06, '#fff3ce', { x, y: 1.4, z: -3.82 });
  for (const z of [-2.6, 1, 2.4]) parts.box(2.1, 0.16, 0.16, DARK, { y: 0.62, z });
  root.add(parts.mesh());
  // The bed hinges at its rear, over the back axle, and its front rises to tip.
  const bed = new THREE.Group();
  bed.position.set(0, 1.3, 3.3);
  bed.add(new PartsBuilder({ bevel: 0.06 }).box(2.5, 1.3, 4.6, STEEL, { y: 0.6, z: -2.3 }).mesh());
  const load = new PartsBuilder()
    .box(2.3, 0.35, 4.3, '#8f8a7e', { y: 1.4, z: -2.3 })
    .add(new THREE.ConeGeometry(1.3, 0.8, 7), '#9a9488', { y: 1.9, z: -2.0, sx: 0.9, sz: 1.6 })
    .mesh();
  bed.add(load);
  root.add(bed);
  const wheel = new PartsBuilder()
    .add(new THREE.CylinderGeometry(0.62, 0.62, 0.45, 10), RUBBER, { rz: Math.PI / 2 })
    .add(new THREE.CylinderGeometry(0.31, 0.31, 0.47, 8), YELLOW, { rz: Math.PI / 2 })
    .geometry();
  const places = [-2.6, 1, 2.4].flatMap(z => [-1.05, 1.05].map(x => [x, z]));
  const wheels = new THREE.InstancedMesh(wheel, vertexColorMaterial, places.length);
  wheels.castShadow = true;
  root.add(wheels);
  const matrix = new THREE.Matrix4();
  const spin = new THREE.Matrix4();
  return {
    root,
    bed,
    load,
    /** Turns the wheels to `angle`. */
    roll(angle) {
      places.forEach(([x, z], i) => {
        matrix.makeTranslation(x, 0.62, z);
        wheels.setMatrixAt(i, matrix.multiply(spin.makeRotationX(angle)));
      });
      wheels.instanceMatrix.needsUpdate = true;
    },
  };
}

/** The crane's jib on its tower, its hook line and a block, and the blocks on the wagon. */
function craneJib() {
  const jib = new THREE.Group();
  const arm = new PartsBuilder({ bevel: 0.05 });
  arm.box(0.5, 0.5, 6.6, YELLOW, { y: 0, z: -2.5 });
  arm.box(0.18, 1.1, 0.18, STEEL, { y: 0.8, z: -2 });
  arm.beam({ x: 0, y: 1.2, z: -2 }, { x: 0, y: 0.1, z: -5.6 }, 0.08, STEEL, 0.08);
  arm.box(1.2, 0.9, 1.2, DARK, { y: -0.1, z: 1.2 }); // counterweight
  arm.box(0.9, 0.8, 0.9, '#c4912e', { y: -0.9, z: 0.1 }); // the driver's cab
  arm.box(0.7, 0.5, 0.06, GLASS, { y: -0.85, z: -0.37 });
  jib.add(arm.mesh());
  jib.position.y = 7.6;
  return jib;
}

/** Builds it all at once (see quarrySlices). */
export const buildQuarry = (group, obstacles) => runToEnd(quarrySlices(group, obstacles));

/** Builds the quarry, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* quarrySlices(group, obstacles) {
  group.add(yield* rockFaces());
  yield 'faces';
  yield* buildPlant(group, obstacles);
  yield 'plant';
  const { digger: diggerAt, loop, cone: coneAt, rig, crane, wagon, stack } = FOOTWORK.quarry;

  // The excavator, scaled up a little, digging at the heap and swinging round to the truck on its left.
  const dig = excavator();
  dig.root.scale.setScalar(1.25);
  dig.root.position.set(diggerAt.x, terrainHeight(diggerAt.x, diggerAt.z), diggerAt.z);
  dig.root.rotation.y = diggerAt.heading;
  group.add(dig.root);
  yield 'digger';

  const truck = haulTruck();
  group.add(truck.root);
  const legs = loop.map(leg => ({ ...leg, path: createPath(leg.points.map(p => [p.x, p.z])) }));

  // The gravel cone, growing as loads are tipped, and the drill rod.
  const gravel = new THREE.Mesh(
    new PartsBuilder().add(new THREE.ConeGeometry(3.4, 2.8, 9), '#9c988e', { y: 1.35, ry: 0.3 }).geometry(),
    vertexColorMaterial,
  );
  gravel.position.set(coneAt.x, terrainHeight(coneAt.x, coneAt.z) - 0.1, coneAt.z);
  gravel.receiveShadow = true;
  group.add(gravel);
  yield 'truck';
  const rod = new THREE.Mesh(
    new PartsBuilder().box(0.22, 4.6, 0.22, '#c9c9c0', { y: 2.3 }).box(0.5, 0.35, 0.5, DARK, { y: 0.1 }).geometry(),
    vertexColorMaterial,
  );
  const driller = frameAt(rig);
  rod.position.set(driller.local(0, -1.5).x, 0, driller.local(0, -1.5).z);
  group.add(rod);
  const drillBase = terrainHeight(rig.x, rig.z);

  // The crane's jib, with the block it carries and the blocks on the wagon.
  const jib = craneJib();
  const slewHeading = crane.heading;
  jib.position.set(crane.x, terrainHeight(crane.x, crane.z) + 7.6, crane.z);
  jib.rotation.y = slewHeading;
  group.add(jib);
  yield 'drill';
  // The blocks on the wagon, and the one on the hook after them, are one instanced mesh.
  const blocks = new THREE.InstancedMesh(
    new PartsBuilder({ bevel: 0.07 }).box(1.7, 1, 1.1, CUT, { y: 0.5 }).geometry(),
    WET_STONE,
    4,
  );
  blocks.castShadow = true;
  blocks.count = 0;
  group.add(blocks);
  const line = new THREE.Mesh(new PartsBuilder().box(0.06, 1, 0.06, DARK, { y: 0.5 }).geometry(), vertexColorMaterial);
  group.add(line);
  yield 'crane';

  const wagonFrame = frameAt(wagon);
  const jibTop = terrainHeight(crane.x, crane.z) + 7.6;
  const wagonTop = terrainHeight(wagon.x, wagon.z) + 1.2;
  const stackTop = terrainHeight(stack.x, stack.z) + 2.4;
  /** Where the blocks lie on the wagon, as { x, z } in the world. */
  const wagonSlot = k => wagonFrame.local(0, (k - 1) * 2.2);
  const slotMatrix = new THREE.Matrix4();
  const slotAt = new THREE.Vector3();
  const slotTurn = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const UP = new THREE.Vector3(0, 1, 0);

  const colliders = [];
  const state = {
    time: 0,
    // The truck: which leg of its round it is on, how far along, and what it is doing: loading at
    // the digger, driving, or tipping into the hopper.
    leg: 2,
    s: legs[2].path.length,
    mode: 'load',
    modeTime: 0,
    diggerTime: 0,
    idleTime: 0,
    fill: 0,
    tips: 0,
    wheel: 0,
    heading: 0,
    // The crane's step in its round, its slew and how far the hook has come down, and what it carries.
    craneStep: 0,
    craneTime: 0,
    slew: Math.PI,
    hook: 0,
    carrying: false,
    onWagon: 0,
    drillTime: 0,
  };
  const CRANE_ROUND = [
    ['lower', 3],
    ['raise', 2.2],
    ['slew to wagon', 5],
    ['lower', 3],
    ['raise', 2.2],
    ['wait', 5],
    ['lower', 3],
    ['raise', 2.2],
    ['slew to stack', 5],
    ['lower', 3],
    ['raise', 2.2],
    ['wait', 5],
  ];

  const pointOnLeg = (index, s) => {
    const leg = legs[index];
    const p = leg.path.at(clamp(s, 0, leg.path.length));
    const forward = headingOf(p.dx, p.dz);
    return { x: p.x, z: p.z, heading: leg.reverse ? forward + Math.PI : forward };
  };
  state.heading = pointOnLeg(2, legs[2].path.length).heading;

  /** Drives the truck along its round for `dt` seconds, unless the car is in the way. */
  function driveTruck(dt, player) {
    const leg = legs[state.leg];
    const speed = leg.reverse ? 1.6 : 3;
    // It waits while the car is within 12 m of the way ahead of it.
    const ahead = [3, 8, 13].map(d => leg.path.at(clamp(state.s + d, 0, leg.path.length)));
    if (player && ahead.some(p => Math.hypot(player.x - p.x, player.z - p.z) < 12)) return;
    state.s += speed * dt;
    state.wheel += ((leg.reverse ? -1 : 1) * speed * dt) / 0.62;
    if (state.s < leg.path.length) return;
    state.s = 0;
    if (state.leg === 0) state.leg = 1;
    else if (state.leg === 1) {
      state.s = leg.path.length;
      state.mode = 'tip';
      state.modeTime = 0;
    } else {
      state.s = leg.path.length;
      state.mode = 'load';
      state.diggerTime = 0;
    }
  }

  /** Whether the car is within `reach` of a place. */
  const near = (player, at, reach) => Boolean(player) && Math.hypot(player.x - at.x, player.z - at.z) < reach;

  function update(dt, night = 0, player = null) {
    const working = night <= 0.5;
    state.time += dt;
    colliders.length = 0;

    // The truck: loaded by the digger, driven to the hopper, tipped, and back.
    const diggerBusy = near(player, diggerAt, 9);
    if (working) {
      if (state.mode === 'load' && !diggerBusy) {
        state.diggerTime += dt;
        state.fill = clamp(state.diggerTime / 42, 0, 1);
        if (state.diggerTime >= 42) {
          Object.assign(state, { mode: 'drive', leg: 0, s: 0 });
        }
      } else if (state.mode === 'tip') {
        state.modeTime += dt;
        state.fill = clamp(1 - (state.modeTime - 3) / 3, 0, 1);
        if (state.modeTime > 11) {
          Object.assign(state, { mode: 'drive', leg: 2, s: 0 });
          state.tips = Math.min(7, state.tips + 1);
        }
      } else if (state.mode === 'drive') driveTruck(dt, player);
      if (!diggerBusy) state.idleTime += dt;
    }
    const spot = pointOnLeg(state.leg, state.s);
    const turn = Math.atan2(Math.sin(spot.heading - state.heading), Math.cos(spot.heading - state.heading));
    state.heading += turn * Math.min(1, dt * 4);
    const pose = chassisPose(spot.x, spot.z, state.heading, terrainHeight);
    truck.root.position.set(spot.x, pose.height, spot.z);
    truck.root.rotation.set(pose.pitch, state.heading, pose.roll, 'YXZ');
    truck.roll(state.wheel);
    const tipping =
      state.mode === 'tip' ? smoothstep(state.modeTime, 0, 4) * (1 - smoothstep(state.modeTime, 7, 11)) : 0;
    truck.bed.rotation.x = 0.72 * tipping;
    truck.load.visible = state.fill > 0.02;
    truck.load.scale.set(1, 0.3 + state.fill * 0.7, 1);
    const forward = [-Math.sin(state.heading), -Math.cos(state.heading)];
    for (const z of [-2.6, 1, 2.4]) {
      colliders.push({ x: spot.x - forward[0] * z, z: spot.z - forward[1] * z, radius: 1.4, kind: 'truck' });
    }

    // The excavator: loading the truck while it is there, heaping the rock up on its own otherwise.
    const loading = state.mode === 'load';
    dig.update(loading ? state.diggerTime : state.idleTime);
    if (!loading) dig.upper.rotation.y *= 0.2;
    colliders.push({ x: diggerAt.x, z: diggerAt.z, radius: 2.6, kind: 'excavator' });

    // The gravel cone grows with each load, and starts again once nobody is near to see it go.
    if (state.tips >= 7 && !near(player, coneAt, 200)) state.tips = 0;
    const size = 0.5 + 0.5 * Math.min(1, state.tips / 6);
    gravel.scale.set(size, size, size);

    // The drilling rig works for twenty seconds in sixty, its rod coming down into the rock.
    if (working && !near(player, rig, 8)) state.drillTime += dt;
    const round = state.drillTime % 60;
    const depth = round < 22 ? Math.abs(Math.sin(round * 0.9)) : 0;
    rod.position.y = drillBase + 3.8 - depth * 2.6;

    // The crane: lower the hook to the stack, lift a block, turn it to the wagon, lower it on, and
    // the same again the other way, taking a block off and putting it back on the stack.
    if (working && !near(player, crane, 7)) {
      state.craneTime += dt;
      if (state.craneTime >= CRANE_ROUND[state.craneStep][1]) {
        state.craneTime = 0;
        if (state.craneStep === 0) state.carrying = true;
        if (state.craneStep === 3) {
          state.carrying = false;
          state.onWagon = Math.min(3, state.onWagon + 1);
        }
        if (state.craneStep === 6) {
          state.carrying = true;
          state.onWagon = Math.max(0, state.onWagon - 1);
        }
        if (state.craneStep === 9) state.carrying = false;
        state.craneStep = (state.craneStep + 1) % CRANE_ROUND.length;
      }
      const [name, length] = CRANE_ROUND[state.craneStep];
      const e = smoothstep(state.craneTime, 0, length);
      if (name === 'lower') state.hook = e;
      else if (name === 'raise') state.hook = 1 - e;
      else if (name === 'slew to wagon') state.slew = Math.PI * (1 - e);
      else if (name === 'slew to stack') state.slew = Math.PI * e;
    }
    const slew = slewHeading + state.slew;
    jib.rotation.y = slew;
    const hang = { x: crane.x - Math.sin(slew) * 2.9, z: crane.z - Math.cos(slew) * 2.9 };
    const over = state.slew < Math.PI / 2 ? wagonTop : stackTop;
    const hookY = jibTop - 1.2 - state.hook * (jibTop - 1.2 - over - 1);
    line.position.set(hang.x, hookY, hang.z);
    line.scale.y = Math.max(0.1, jibTop - hookY);
    for (let i = 0; i < state.onWagon; i++) {
      const slot = wagonSlot(i);
      slotMatrix.compose(slotAt.set(slot.x, wagonTop, slot.z), slotTurn.setFromAxisAngle(UP, slewHeading), one);
      blocks.setMatrixAt(i, slotMatrix);
    }
    if (state.carrying) {
      slotMatrix.compose(slotAt.set(hang.x, hookY - 1, hang.z), slotTurn.setFromAxisAngle(UP, slewHeading), one);
      blocks.setMatrixAt(state.onWagon, slotMatrix);
    }
    blocks.count = state.onWagon + (state.carrying ? 1 : 0);
    blocks.instanceMatrix.needsUpdate = true;
  }

  // Everything is put in its place now, so the landmark's reach is where it stands and not the world's origin.
  update(0.001, 0, null);
  return { colliders, update, getState: () => ({ ...state }) };
}
