// The foothills' quarry, at work. Steps of grey stone are cut into the faces round its floor and
// its upper terrace. On the floor an excavator digs a heap of blasted rock under the left-hand face
// and loads a dump truck; when the truck is full it drives to the yard, backs up to the hopper of a
// crusher, tips, and comes back, and a belt carries the crushed stone up to a cone of gravel. On the
// upper terrace a drilling rig works a little now and then beside the site hut, a siren post and a
// stack of cut blocks, and in the yard, beside the end of the old line, a crane lifts blocks between
// a stack and a flat wagon. Everything stands still at night, and stops for the car.
import * as THREE from 'three';
import { RATES, createArm, createDigging } from '../../core/arm.js';
import { clamp, createRandom, smoothstep, valueNoise } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { createCourse, moveAlong, ride, stand } from '../../core/standing.js';
import { FOOTWORK } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, vertexColorMaterial } from '../build.js';
import { wetsWithGround } from '../detail.js';
import { framer } from './frame.js';
import { building } from './homes.js';
import { dumpTruck, excavator, showBucketful, showLoad } from './roadworks.js';

const STEEL = '#8e918c';
const DARK = '#3b3f3c';
const RUBBER = '#2c302e';
const YELLOW = '#d6a53a';
const ORANGE = '#d9752e';
const GLASS = '#4f6f73';
/** The broken stone in the heap of blasted rock: how high and wide it is, and how far out from the heap's middle, under the face, it lies. */
const HEAP = { height: 1.9, radius: 2.5, out: 0.6 };
const STONE = ['#a39b8a', '#9a9384', '#aaa291', '#8f8979'];
const CUT = '#b9b09b';
/** The blasted rock in the excavator's bucket and on the truck. */
const BROKEN = '#8f8a7e';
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
      yield 'faces';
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
          yield 'faces';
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

/** Adds what `build` makes with no bevel on it: thin bars, whose edges are too small to see. */
function plainly(parts, build) {
  const { bevel } = parts;
  parts.bevel = 0;
  build();
  parts.bevel = bevel;
}

/** A crawler track along a frame's Z, its middle at (x, z): a belt round two wheels, with rollers in the frame between them. */
function crawler(parts, frame, x, z, length, width) {
  const r = 0.37;
  const across = { rz: Math.PI / 2 };
  const ends = length / 2 - r;
  parts.box(width, 2 * r, 2 * ends, RUBBER, frame.at(x, r, z));
  const belt = new THREE.CylinderGeometry(r, r, width, 12);
  const hub = new THREE.CylinderGeometry(0.2, 0.2, width + 0.08, 10);
  for (const end of [-ends, ends]) {
    parts.add(belt, RUBBER, frame.at(x, r, z + end, across));
    parts.add(hub, STEEL, frame.at(x, r, z + end, across));
  }
  parts.box(width + 0.05, 0.3, 2 * ends - 0.5, DARK, frame.at(x, r, z));
}

/**
 * A lattice of four posts `half` out from the middle of a frame, from y0 up to y1, with a tie and a brace on
 * each side of every one of its `panels`.
 */
function latticeTower(parts, frame, half, y0, y1, panels, color) {
  const corners = [
    [-half, -half],
    [half, -half],
    [half, half],
    [-half, half],
  ];
  const step = (y1 - y0) / panels;
  plainly(parts, () => {
    corners.forEach(([x, z], k) => {
      const [nx, nz] = corners[(k + 1) % 4];
      parts.box(0.13, y1 - y0, 0.13, color, frame.at(x, (y0 + y1) / 2, z));
      for (let i = 0; i < panels; i++) {
        const [a, b] = i % 2 ? [y0 + step * i, y0 + step * (i + 1)] : [y0 + step * (i + 1), y0 + step * i];
        parts.beam(frame.at(x, a, z), frame.at(nx, b, nz), 0.06, color);
        if (i) parts.beam(frame.at(x, y0 + step * i, z), frame.at(nx, y0 + step * i, nz), 0.07, color);
      }
    });
  });
}

/** The hopper, the crusher and its belt as they are built where their model can't be had. */
function* crusherInCode(parts, hop, cru, belt) {
  // The hopper: a steel box with a dark mouth and a rim, and a chute down to the crusher beside it.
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
  yield 'hopper';

  parts.box(3.6, 2.4, 4.2, YELLOW, cru.at(0, 1.5, 0));
  parts.box(3.7, 0.3, 4.3, DARK, cru.at(0, 2.8, 0));
  parts.box(2.2, 0.9, 2, '#c4912e', cru.at(-0.3, 3.4, -0.3));
  for (const x of [-1.5, 1.5]) for (const z of [-1.7, 1.7]) parts.box(0.35, 0.9, 0.35, DARK, cru.at(x, 0.45, z));
  parts.add(new THREE.CylinderGeometry(1.15, 1.15, 0.35, 12), '#59605b', cru.at(2, 2.2, 0, { rz: Math.PI / 2 }));
  parts.add(new THREE.CylinderGeometry(0.4, 0.4, 0.4, 8), STEEL, cru.at(2.15, 2.2, 0, { rz: Math.PI / 2 }));
  parts.box(1.2, 0.8, 0.9, DARK, cru.at(-1.2, 3.9, 1.1));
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
}

function* buildPlant(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.07 });
  // The blasted rock and the cut blocks, apart from the machines so that they get wet.
  const stone = new PartsBuilder({ bevel: 0.07 });
  const { hopper, crusher, belt, hut, siren, rig, blocks, wagon, crane, stack, cone, digger, pile } = FOOTWORK.quarry;

  // The hopper, with a chute down to the crusher beside it, and the belt that rises from the crusher's side to
  // over the cone of gravel.
  const [hop, cru] = [frameAt(hopper), frameAt(crusher)];
  yield 'faces';
  const model = building('crusher');
  yield 'faces';
  if (model) model.add(parts, hop.at(0, 0, 0, { ry: hop.rotation + Math.PI }));
  else yield* crusherInCode(parts, hop, cru, belt);
  obstacles.push(solidBox(hop, 0, 0, 2.5, 2.5), solidBox(hop, 0, 3.7, 2.1, 1.2));
  obstacles.push(solidBox(cru, 0, 0, 1.9, 2.2));
  obstacles.push({ ax: belt.from.x, az: belt.from.z, bx: belt.to.x, bz: belt.to.z, radius: 0.8 });
  obstacles.push({ x: cone.x, z: cone.z, radius: 3 });
  obstacles.push({ x: pile.x, z: pile.z, radius: pile.radius - 0.2 });
  yield 'belt';
  // The heap of blasted rock against the foot of the face: broken stone on the quarry's floor where
  // the excavator digs, with blocks lying on either side of it and up against the face behind.
  const heap = frameAt({ ...pile, heading: 0 });
  const away = Math.hypot(digger.x - pile.x, digger.z - pile.z);
  const [nearX, nearZ] = [(digger.x - pile.x) / away, (digger.z - pile.z) / away];
  const middle = terrainHeight(pile.x, pile.z);
  const floor = terrainHeight(digger.x, digger.z) - middle;
  /** A point `out` from the heap's middle towards the excavator and `aside` across, `up` above the stone or the ground there. */
  const onHeap = (out, aside, up, turn) => {
    const [px, pz] = [nearX * out - nearZ * aside, nearZ * out + nearX * aside];
    const stoneTop = floor + HEAP.height * Math.max(0, 1 - Math.hypot(out - HEAP.out, aside) / HEAP.radius);
    return heap.at(px, Math.max(stoneTop, terrainHeight(pile.x + px, pile.z + pz) - middle) + up, pz, turn);
  };
  stone.add(
    new THREE.CylinderGeometry(0.4, HEAP.radius, HEAP.height + 0.3, 11, 2),
    '#96907f',
    heap.at(nearX * HEAP.out, floor + HEAP.height / 2 - 0.15, nearZ * HEAP.out),
  );
  const heapRandom = createRandom(5);
  for (let k = 0; k < 11; k++) {
    const behind = k < 5;
    const size = (behind ? 0.9 : 0.7) + heapRandom() * 0.6;
    const out = behind ? -0.3 - heapRandom() * 0.4 : 0.3 + heapRandom() * 1.1;
    const aside = behind ? (k - 2) * 0.95 : (k % 2 ? 1 : -1) * (2.1 + heapRandom() * 0.4);
    const turn = { ry: heapRandom() * Math.PI * 2, rx: (heapRandom() - 0.5) * 0.6 };
    stone.box(size, size * 0.8, size * 0.9, STONE[k % 4], onHeap(out, aside, size * 0.22, turn));
  }
  yield 'heap';

  // The site hut on the terrace, with a door and a window facing the track, and a siren post.
  const cabin = frameAt(hut);
  parts.box(2.6, 2.5, 4.2, '#cdb98a', cabin.at(0, 1.35, 0));
  parts.box(2.9, 0.2, 4.5, '#6e6a62', cabin.at(0, 2.7, 0));
  parts.box(0.1, 1.9, 0.9, '#7a5636', cabin.at(1.32, 1.05, 1.1));
  parts.box(0.07, 0.96, 1.36, '#f1ead8', cabin.at(1.31, 1.7, -0.9));
  parts.box(0.1, 0.8, 1.2, GLASS, cabin.at(1.32, 1.7, -0.9));
  plainly(parts, () => {
    parts.box(0.12, 0.8, 0.06, '#f1ead8', cabin.at(1.325, 1.7, -0.9));
    // The seams of its walls, and a step up to the door.
    for (const z of [-2.05, -1.05, 0, 1.05, 2.05]) parts.box(2.66, 2.4, 0.09, '#bfab7d', cabin.at(0, 1.36, z));
    parts.box(0.6, 0.2, 1, '#8e8b7f', cabin.at(1.6, 0.08, 1.1));
  });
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

  // The drilling rig: tracks, an engine under its hood with a grille, a cab, and a tall mast of two rails with
  // rungs across them, down which the rod comes into the rock.
  const drill = frameAt(rig);
  for (const x of [-1.1, 1.1]) crawler(parts, drill, x, 0.2, 4, 0.6);
  parts.box(1.7, 0.4, 2.6, DARK, drill.at(0, 0.7, 0.2));
  parts.box(2.2, 0.35, 3.5, DARK, drill.at(0, 1, 0.25));
  parts.box(1.9, 1.05, 1.9, YELLOW, drill.at(0, 1.7, 1));
  parts.box(1.5, 0.12, 1.4, '#c4912e', drill.at(0, 2.26, 1));
  parts.add(new THREE.CylinderGeometry(0.08, 0.08, 0.7, 8), DARK, drill.at(-0.6, 2.6, 1.5));
  parts.box(1.1, 1.5, 1.2, YELLOW, drill.at(-0.5, 1.95, -0.7));
  parts.box(1.22, 0.1, 1.34, DARK, drill.at(-0.5, 2.73, -0.7));
  parts.box(0.92, 0.72, 1.24, GLASS, drill.at(-0.5, 2.25, -0.7));
  parts.box(1.14, 0.72, 0.94, GLASS, drill.at(-0.5, 2.25, -0.7));
  plainly(parts, () => {
    for (let k = 0; k < 5; k++) parts.box(1.94, 0.07, 1.1, DARK, drill.at(0, 1.4 + k * 0.15, 1.1));
    for (const x of [-0.27, 0.27]) parts.box(0.12, 8.2, 0.2, STEEL, drill.at(x, 4.85, -1.62));
    for (let y = 1.2; y < 8.8; y += 0.75) parts.box(0.5, 0.08, 0.08, STEEL, drill.at(0, y, -1.68));
  });
  parts.box(0.9, 0.32, 0.6, DARK, drill.at(0, 8.95, -1.6));
  parts.box(0.8, 0.14, 0.7, DARK, drill.at(0, 0.72, -1.6));
  // The arm that holds the mast up, and the two rams that lean it.
  parts.box(0.36, 0.36, 1.2, DARK, drill.at(0.45, 1.35, -1.05, { rx: 0.2 }));
  for (const x of [0.2, 0.62]) parts.beam(drill.at(x, 1.7, 0), drill.at(x * 0.5, 3.6, -1.6), 0.12, STEEL);
  obstacles.push({ ...drill.local(0, 0.2), radius: 2.1 }, { ...drill.local(0, -1.4), radius: 1.2 });
  yield 'blocks';

  // The flat wagon: a platform on two bogies beside the end of the old line, on a short length of its own track.
  const car = frameAt(wagon);
  for (const x of [-0.72, 0.72]) {
    parts.box(0.1, 0.12, 8, DARK, car.at(x, 0.12, 0));
  }
  for (let z = -3.8; z <= 3.8; z += 0.8) parts.box(2.2, 0.1, 0.22, '#6f5238', car.at(0, 0.05, z));
  // The deck, of planks across a steel frame, which rests on the middle of each bogie.
  parts.box(2.5, 0.2, 6.7, DARK, car.at(0, 0.98, 0));
  for (let k = 0; k < 9; k++)
    parts.box(2.6, 0.12, 0.72, k % 3 ? '#7a5436' : '#6d4a30', car.at(0, 1.13, (k - 4) * 0.755));
  for (const z of [-2.4, 2.4]) parts.box(0.7, 0.25, 0.7, STEEL, car.at(0, 0.8, z));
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
  // A buffer at each corner.
  for (const z of [-3.44, 3.44]) {
    for (const x of [-0.85, 0.85]) {
      parts.add(new THREE.CylinderGeometry(0.1, 0.1, 0.3, 8), DARK, car.at(x, 0.97, z, { rx: Math.PI / 2 }));
      yield 'blocks';
      const face = car.at(x, 0.97, z + Math.sign(z) * 0.15, { rx: Math.PI / 2 });
      parts.add(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 10), DARK, face);
    }
  }
  obstacles.push(solidBox(car, 0, 0, 1.4, 3.5));

  // The crane's base, with tracks, and its tower; the jib turns on top of it (see below).
  const pad = frameAt(crane, crane.heading);
  for (const x of [-1.05, 1.05]) crawler(parts, pad, x, 0, 2.9, 0.55);
  parts.box(1.7, 0.4, 1.8, DARK, pad.at(0, 0.7, 0));
  parts.box(2.3, 0.7, 2.5, YELLOW, pad.at(0, 1.2, 0));
  latticeTower(parts, pad, 0.4, 1.5, 6.9, 6, YELLOW);
  parts.box(1.1, 0.24, 1.1, DARK, pad.at(0, 6.98, 0));
  parts.add(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 14), STEEL, pad.at(0, 7.23, 0));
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

/** The crane's jib on its tower, its hook line and a block, and the blocks on the wagon. */
function craneJib() {
  const jib = new THREE.Group();
  const arm = new PartsBuilder({ bevel: 0.05 });
  // The jib, a lattice of two chords below and one above, on a frame that turns on the tower, with a mast on
  // it whose stay holds the far end up.
  const [root, tip] = [0.7, -5.75];
  arm.box(0.9, 0.24, 1.9, YELLOW, { y: -0.1, z: 0.5 });
  plainly(arm, () => {
    for (const x of [-0.27, 0.27]) arm.box(0.1, 0.1, root - tip, YELLOW, { x, y: -0.2, z: (root + tip) / 2 });
    arm.box(0.1, 0.1, -0.5 - tip, YELLOW, { y: 0.27, z: (tip - 0.5) / 2 });
    const bays = 6;
    for (let k = 0; k <= bays; k++) {
      const z = -0.5 + ((tip + 0.5) * k) / bays;
      arm.box(0.5, 0.07, 0.07, YELLOW, { y: -0.2, z });
      for (const x of [-0.27, 0.27]) {
        if (k < bays) arm.beam({ x, y: -0.2, z }, { x: 0, y: 0.27, z: z + (tip + 0.5) / bays / 2 }, 0.05, YELLOW);
        if (k) arm.beam({ x, y: -0.2, z }, { x: 0, y: 0.27, z: z - (tip + 0.5) / bays / 2 }, 0.05, YELLOW);
      }
    }
    for (const x of [-0.3, 0.3]) arm.beam({ x, y: 0, z: 0.2 }, { x: 0, y: 1.35, z: -0.1 }, 0.1, YELLOW);
    arm.beam({ x: 0, y: 1.3, z: -0.1 }, { x: 0, y: 0.3, z: -5.2 }, 0.04, DARK);
    arm.beam({ x: 0, y: 1.3, z: -0.1 }, { x: 0, y: 0.3, z: 1.2 }, 0.04, DARK);
  });
  arm.box(1.2, 0.9, 0.9, '#8d8a80', { y: -0.05, z: 1.35 }); // counterweight
  // The driver's cab, hung beside the mast.
  arm.box(0.8, 1, 0.95, '#e4dcc4', { x: 0.88, y: -0.3, z: -0.1 });
  arm.box(0.66, 0.55, 0.99, GLASS, { x: 0.88, y: -0.12, z: -0.1 });
  arm.box(0.84, 0.55, 0.7, GLASS, { x: 0.88, y: -0.12, z: -0.2 });
  jib.add(arm.mesh());
  jib.position.y = 7.6;
  return jib;
}

/**
 * How big the excavator is beside the roadworks' own, how many of its bucketfuls fill the truck, and
 * how fast the load is seen to rise under one, in truckfuls a second.
 */
const SCALE = 1.25;
const BUCKETS = 3;
const RISE = 0.25;
/** How the truck drives, forwards and backwards, how tightly it turns and how long it stands between the two. */
const TRUCK = {
  forward: { cruise: 2.8, pull: 0.7, brake: 1 },
  reverse: { cruise: 1.6, pull: 0.5, brake: 0.8 },
};
const TURN = 6;
const PAUSE = 0.8;
/**
 * Where the middle of the truck's back axles stands along the quarry's floor (its frame's first
 * measure) to be loaded, where it comes round to before it backs up to there, where it turns round
 * in the yard, and where it stands to tip.
 */
const ROUND = { loading: 23.7, back: 19.5, turn: 13, tip: 3.35 };

/** Builds it all at once (see quarrySlices). */
export const buildQuarry = (group, obstacles) => runToEnd(quarrySlices(group, obstacles));

/** Builds the quarry, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* quarrySlices(group, obstacles) {
  group.add(yield* rockFaces());
  yield 'faces';
  yield* buildPlant(group, obstacles);
  yield 'plant';
  const { digger: diggerAt, pile, heading: facing, cone: coneAt, rig, crane, wagon, stack } = FOOTWORK.quarry;
  /** What stood here before the machines came, for the check that they pass through none of it (see dev/motion.js). */
  const plant = [...group.children];

  // The truck's round, as the middle of its back axles goes: west from where it is loaded and round
  // to face east, backwards to the hopper, east again and round, and backwards up to the digger.
  const truck = dumpTruck({ fill: BROKEN });
  const place = (u, v, du, dv) => ({ ...Q(u, v), heading: facing(du, dv) });
  /** A course that ends at (u, v): of the two ways round, the one that gets there. */
  const course = (start, straight, [u, v]) => {
    const end = Q(u, v);
    const ways = [1, -1].map(side =>
      createCourse(start, [{ ahead: straight }, { turn: side * Math.PI, radius: TURN }]),
    );
    const off = way => Math.hypot(way.at(way.length).x - end.x, way.at(way.length).z - end.z);
    return off(ways[0]) < off(ways[1]) ? ways[0] : ways[1];
  };
  const { loading, back, turn, tip } = ROUND;
  const [forwards, backwards] = [
    { faces: 0, drive: TRUCK.forward },
    { faces: Math.PI, drive: TRUCK.reverse },
  ];
  const legs = [
    { course: course(place(loading, 16.2, -1, 0), loading - turn, [turn, 4.2]), ...forwards },
    { course: createCourse(place(turn, 4.2, -1, 0), [{ ahead: turn - tip }]), ...backwards },
    { course: course(place(tip, 4.2, 1, 0), back - tip, [back, 16.2]), ...forwards },
    { course: createCourse(place(back, 16.2, 1, 0), [{ ahead: loading - back }]), ...backwards },
  ];
  const spot = { x: 0, z: 0, heading: 0 };
  /** Where the truck's back axles are `s` metres along a leg, and the way it faces. */
  const pointOnLeg = (index, s, out = spot) => {
    const leg = legs[index];
    leg.course.at(s, out);
    out.heading += leg.faces;
    return out;
  };
  yield 'plant';

  // The excavator, scaled up a little, digging at the heap ahead of it and swinging round to the
  // truck on its left: its bucket is aimed at the heap and at the middle of the truck's bed.
  const dig = excavator({ fill: BROKEN });
  const { leans } = dig;
  dig.root.scale.setScalar(SCALE);
  stand(dig, diggerAt.x, diggerAt.z, diggerAt.heading, terrainHeight);
  group.add(dig.root);
  dig.root.updateMatrixWorld(true);
  const arm = createArm(dig);
  const parked = { ...pointOnLeg(3, legs[3].course.length) };
  ride(truck, parked, terrainHeight, 0);
  truck.root.updateMatrixWorld(true);
  const onTruck = (y, z) => new THREE.Vector3(0, y, z).applyMatrix4(truck.root.matrixWorld);
  const [bedAt, cabAt] = [onTruck(0, 1), onTruck(0, -2.9)];
  const level = terrainHeight(bedAt.x, bedAt.z);
  const away = Math.hypot(pile.x - diggerAt.x, pile.z - diggerAt.z);
  /** A point `out` metres from the excavator towards the heap and `aside` across, `y` above the ground. */
  const towardsHeap = (out, aside, y) => {
    const [dx, dz] = [(pile.x - diggerAt.x) / away, (pile.z - diggerAt.z) / away];
    const [x, z] = [diggerAt.x + dx * out - dz * aside, diggerAt.z + dz * out + dx * aside];
    return { x, y: terrainHeight(x, z) + y, z };
  };
  const heap = { x: pile.x, z: pile.z, radius: pile.radius, top: (x, z) => terrainHeight(x, z) + HEAP.height + 0.7 };
  const things = [
    heap,
    { x: bedAt.x, z: bedAt.z, halfX: 1.25, halfZ: 2.3, rotation: parked.heading, top: level + truck.top + 0.2 },
    { x: cabAt.x, z: cabAt.z, halfX: 1.25, halfZ: 0.95, rotation: parked.heading, top: level + truck.cab + 0.05 },
    {
      x: diggerAt.x,
      z: diggerAt.z,
      halfX: 1.63 * SCALE,
      halfZ: 2.1 * SCALE,
      rotation: diggerAt.heading,
      top: dig.root.position.y + 1.05 * SCALE,
    },
  ];
  // At rest its bucket is down on the open floor beside the heap: before it there is no room to fold the arm.
  const rest = arm.aim(towardsHeap(away - pile.radius - 0.5, 3.6, 0.1), leans.rest);
  const over = arm.aim(
    { x: bedAt.x, y: level + truck.top + 0.2 + (arm.sweep + 0.36) * SCALE, z: bedAt.z },
    leans.carry,
    Math.PI / 2,
    true,
  );
  yield 'plant';
  const digging = createDigging(arm, {
    rest,
    digs: [-0.9, 0.2, 1.1].map(aside => ({
      into: arm.aim(towardsHeap(away - pile.radius * 0.45, aside, 0.5), leans.dig - 0.3),
      full: arm.aim(towardsHeap(away - pile.radius * 0.95, aside, 1.3), leans.carry),
    })),
    over,
    tipped: { ...over, lean: leans.tip },
    things,
    heap,
    hold: { up: 5.4, out: 6 },
  });
  yield 'digger';
  group.add(truck.root);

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
    leg: 3,
    s: legs[3].course.length,
    speed: 0,
    pause: 0,
    mode: 'load',
    modeTime: 0,
    diggerTime: 0,
    fill: 1 / BUCKETS,
    /** How full it looks: a bucketful takes a moment to settle in. */
    heaped: 1 / BUCKETS,
    tips: 0,
    heading: parked.heading,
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

  /** Drives the truck along its round for `dt` seconds: it waits for the car in its way, and through the night. */
  function driveTruck(dt, player, working) {
    const leg = legs[state.leg];
    if (state.pause > 0 && working) {
      state.pause -= dt;
      return;
    }
    // It waits while the car is within 12 m of the way ahead of it.
    const waits =
      !working ||
      (Boolean(player) &&
        [3, 8, 13].some(d => {
          const p = leg.course.at(state.s + d, spot);
          return Math.hypot(player.x - p.x, player.z - p.z) < 12;
        }));
    if (!moveAlong(state, leg.course.length, leg.drive, dt, waits)) return;
    state.pause = PAUSE;
    if (state.leg === 1) {
      state.mode = 'tip';
      state.modeTime = 0;
    } else if (state.leg === 3) state.mode = 'load';
    else {
      state.leg += 1;
      state.s = 0;
    }
  }

  /** Whether the car is within `reach` of a place. */
  const near = (player, at, reach) => Boolean(player) && Math.hypot(player.x - at.x, player.z - at.z) < reach;

  function update(dt, night = 0, player = null) {
    const working = night <= 0.5;
    state.time += dt;
    colliders.length = 0;

    // The excavator: a bucketful after another into the truck while it stands there, and at rest
    // otherwise, with its arm held up out of the way while the car is by it.
    const loading = state.mode === 'load';
    const more = working && loading && state.fill < 1 - 1e-6;
    if (working && loading) state.diggerTime += dt;
    if (digging.step(dt, near(player, diggerAt, 9), more)) state.fill = Math.min(1, state.fill + 1 / BUCKETS);
    showBucketful(dig.load, digging.full);
    colliders.push({ x: diggerAt.x, z: diggerAt.z, radius: 2.6, kind: 'excavator' });

    // The truck: loaded by the digger, driven to the hopper, tipped, and back.
    if (loading) {
      // Full, and the bucket out of its way.
      const clear = digging.task === 'resting' || (digging.task === 'homing' && digging.work.progress > 0.5);
      if (working && state.fill >= 1 - 1e-6 && clear) {
        Object.assign(state, { mode: 'drive', leg: 0, s: 0, pause: PAUSE });
      }
    } else if (state.mode === 'tip') {
      if (working) state.modeTime += dt;
      state.fill = Math.min(state.fill, clamp(1 - (state.modeTime - 3) / 3, 0, 1));
      if (state.modeTime > 11) {
        Object.assign(state, { mode: 'drive', leg: 2, s: 0, pause: PAUSE, diggerTime: 0 });
        state.tips = Math.min(7, state.tips + 1);
      }
    } else driveTruck(dt, player, working);
    const at = pointOnLeg(state.leg, state.s);
    state.heading = at.heading;
    ride(truck, at, terrainHeight, dt);
    const tipping =
      state.mode === 'tip' ? smoothstep(state.modeTime, 0, 4) * (1 - smoothstep(state.modeTime, 7, 11)) : 0;
    truck.bed.rotation.x = 0.72 * tipping;
    state.heaped = Math.min(state.fill, state.heaped + RISE * dt);
    showLoad(truck.load, state.heaped, BUCKETS, 0.3);
    const forward = [-Math.sin(state.heading), -Math.cos(state.heading)];
    const { x, z } = truck.root.position;
    for (const along of [-2.6, 1, 2.4]) {
      colliders.push({ x: x - forward[0] * along, z: z - forward[1] * along, radius: 1.4, kind: 'truck' });
    }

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
  const hinges = (...list) => list.map(([name, node, axis, limit]) => ({ name, node, axis, limit }));
  return {
    colliders,
    update,
    getState: () => ({ ...state, task: digging.task, held: digging.work.held }),
    /** What moves here and what it may do, for the check that it moves as machines do (see dev/motion.js). */
    statics: plant.map(object => ({ name: 'quarry', object })),
    machines: [
      {
        name: 'excavator',
        root: dig.root,
        parts: dig.parts,
        joints: hinges(
          ['swing', dig.upper, 'y', RATES.swing],
          ['boom', dig.boom, 'x', RATES.boom],
          ['stick', dig.stick, 'x', RATES.stick],
          ['bucket', dig.bucket, 'x', RATES.bucket],
        ),
        digs: [{ ...towardsHeap(away - HEAP.out, 0, 0), radius: pile.radius, heap: 0.3 }],
      },
      {
        name: 'lorry',
        root: truck.root,
        parts: truck.parts,
        wheels: truck.wheels,
        pivot: truck.pivot,
        joints: hinges(['bed', truck.bed, 'x', 0.4]),
        speed: 3.3,
        turn: 0.6,
        pull: 1.8,
      },
    ],
  };
}
