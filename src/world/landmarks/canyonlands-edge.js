// What keeps a car from going over the edges in the canyonlands: a low broken lip of rock, blocks that lie end to
// end with a boulder among them here and there, along the drop side of the shelf road, round the view on
// the rim and along the tops of the walls wherever a car can come near them.
import * as THREE from 'three';
import { createRandom, lerp, smoothstep } from '../../core/math.js';
import { CANYONLANDS_LIE } from '../canyonlands.js';
import { createPath } from '../path.js';
import { rockMaterial } from '../rocks.js';
import { wallLine } from './canyonlands-rock.js';
import { alcove, fromMiddle, lies, overShelf, rimLine } from './canyonlands-walls.js';

const { middle, edges, shelf, wash, bowl, slotEnds } = CANYONLANDS_LIE;

/** How long the pieces are it is drawn in, and how far off one is no longer drawn. */
const PIECE = 84;
const SIGHT = 260;
/** How far out from the middle of the shelf road it lies. */
const BESIDE = 5.45;
/** How far in from a wall's edge the ground is level again (see PROFILE in canyonlands.js). */
const BEHIND = 19.5;

/** The points `side` metres to the right of a path between two places along it, [x, z] from the land's middle. */
function beside(path, side, from, to) {
  const points = [];
  for (let s = from; s <= to; s += 3) {
    const { x, z } = path.offset(s, side);
    points.push([x - middle.x, z - middle.z]);
  }
  return points;
}
/** A line of points, `by` metres into the rock from the edge of a wall. */
function inFrom(edge, by, from = 0, to = Infinity) {
  const way = wallLine(edge);
  const points = [];
  for (let s = from; s <= Math.min(to, way.length); s += 6) {
    const [x, z, ox, oz] = way.at(s);
    // Behind the hollow with the village the ground is level only further back.
    const back = by + 10.5 * (1 - smoothstep(Math.hypot(x - alcove.edge[0], z - alcove.edge[1]), 18, 38));
    points.push([x - ox * back, z - oz * back]);
  }
  return points;
}

/** The lines it lies along. */
export function edgeLines() {
  const { path } = shelf;
  const at = (x, z) => path.nearest(x + middle.x, z + middle.z).s;
  // Over the slot the rock stands lower, and the ground goes down to it from further back.
  const slot = beside(createPath(wash.path.samples.map(({ x, z }) => [x, z])), -58, 0, slotEnds - 24);
  const [bx, bz] = bowl;
  const [sx, sz] = slot[0];
  const from = Math.atan2(sz - bz, sx - bx);
  const reach = Math.hypot(sx - bx, sz - bz);
  const round = Array.from({ length: 10 }, (_, k) => {
    const a = from - (9 - k) * 0.14;
    return [bx + Math.cos(a) * reach, bz + Math.sin(a) * reach];
  });
  return [
    // From the view down to the first hairpin, on the side of the drop, and on from there to inside the second.
    [...beside(path, BESIDE, 0, at(196, -234.5)), ...beside(path, 10, at(188, -233.5), at(188, -233.5))],
    // It begins and ends against the rock, so that there is no way round behind it.
    [...beside(path, -9.5, at(200, -270), at(200, -270)), ...beside(path, -BESIDE, at(207, -268), at(76, -194))],
    [
      ...round,
      ...slot,
      ...inFrom([...rimLine, ...edges.shelf.slice(1)], BEHIND, 12, 412),
      ...beside(path, BESIDE, at(204, -269), at(204, -269)),
    ],
    [...inFrom(overShelf, 1, 32, 32), ...inFrom(overShelf, BEHIND, 38), ...inFrom(edges.east, BEHIND, 30)],
  ];
}

const TONES = ['#d99765', '#e2a878', '#cf8a59', '#c98256', '#dba06c'].map(tone => new THREE.Color(tone));
const FACE = new THREE.Color('#b5603f');

/** One block: [x, z, y] its middle and foot, the way it lies, how long, broad and high it is; put into `out`, { positions, colors }. */
export function block(out, [x, z, y], [dx, dz], [long, broad, high], random) {
  const corner = (along, across, up, inset) => {
    const a = along * (long / 2 - inset);
    const b = across * (broad / 2 - inset);
    return [x + dx * a - dz * b, y + up, z + dz * a + dx * b];
  };
  // Tipped a little, as each came to lie, and no corner of it square.
  const [lean, roll] = [(random() - 0.5) * 0.4 * high, (random() - 0.5) * 0.3 * high];
  const tilt = [-lean - roll, -lean + roll, lean + roll, lean - roll].map(by => by + (random() - 0.5) * 0.2 * high);
  const corners = [
    [-1, -1],
    [-1, 1],
    [1, 1],
    [1, -1],
  ];
  const wear = [0, 1, 2, 3].map(() => random() ** 2 * 0.42);
  const foot = corners.map(([a, b], k) => corner(a, b, -0.9, -0.06 - wear[k] * 0.4));
  const shoulder = corners.map(([a, b], k) => corner(a, b, high * 0.72 + tilt[k], wear[k]));
  const top = corners.map(([a, b], k) => corner(a, b, high + tilt[k], 0.16 + wear[k]));
  const tone = TONES[Math.floor(random() * TONES.length)];
  const shade = 0.92 + random() * 0.16;
  const quad = (a, b, c, d, color, bright) => {
    for (const p of [a, b, c, a, c, d]) {
      out.positions.push(...p);
      out.colors.push(color.r * bright, color.g * bright, color.b * bright);
    }
  };
  const side = tone.clone().lerp(FACE, 0.55);
  for (let k = 0; k < 4; k++) {
    const n = (k + 1) % 4;
    quad(foot[k], foot[n], shoulder[n], shoulder[k], side, shade * 0.92);
    quad(shoulder[k], shoulder[n], top[n], top[k], tone, shade * 0.98);
  }
  quad(top[0], top[1], top[2], top[3], tone, shade * 1.06);
}

export function* edgesSlices(group, obstacles) {
  const own = fromMiddle(group);
  for (const [k, line] of edgeLines().entries()) {
    const random = createRandom(7727 + k * 13);
    const way = wallLine(line);
    let out = { positions: [], colors: [] };
    let began = 0;
    let next = 9 + random() * 8;
    const finish = to => {
      if (!out.positions.length) return;
      const [x, z] = way.at((began + to) / 2);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(out.positions, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(out.colors, 3));
      geometry.translate(-x, 0, -z);
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, rockMaterial);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const shown = new THREE.LOD().addLevel(mesh, 0).addLevel(new THREE.Object3D(), SIGHT);
      shown.position.set(x, 0, z);
      own.add(shown);
      out = { positions: [], colors: [] };
      began = to;
    };
    for (let s = 0; s < way.length; ) {
      // A boulder now and then, and between them blocks of every length.
      const large = s > next;
      if (large) next = s + 9 + random() * 15;
      const long = large ? 1.7 + random() * 0.9 : 1.3 + random() ** 1.5 * 2.6;
      const high = large ? 0.95 + random() * 0.55 : 0.42 + random() * 0.4;
      const broad = large ? 1.5 + random() * 0.6 : 0.95 + random() * 0.5;
      const at = Math.min(s + long / 2, way.length);
      const [x, z] = way.at(at);
      const [a, b] = [way.at(Math.max(0, at - long / 2)), way.at(Math.min(way.length, at + long / 2))];
      const turn = Math.atan2(b[1] - a[1], b[0] - a[0]) + (random() - 0.5) * (large ? 1.1 : 0.34);
      const aside = (random() - 0.5) * 0.5;
      const y = Math.min(lies(a[0], a[1]), lies(b[0], b[1]), lies(x, z) + 0.1);
      block(
        out,
        [x - Math.sin(turn) * aside, z + Math.cos(turn) * aside, y],
        [Math.cos(turn), Math.sin(turn)],
        [long, broad, high],
        random,
      );
      s += long + lerp(-0.1, 0.55, random() ** 2);
      if (s - began > PIECE) {
        finish(s);
        yield 'edge';
      }
    }
    finish(way.length);
    // What holds a car: one line behind the blocks' faces, with no gap in it.
    const steps = Math.ceil(way.length / 3);
    for (let i = 0; i < steps; i++) {
      const [a, b] = [way.at((i / steps) * way.length), way.at(((i + 1) / steps) * way.length)];
      obstacles.push({
        ax: a[0] + middle.x,
        az: a[1] + middle.z,
        bx: b[0] + middle.x,
        bz: b[1] + middle.z,
        radius: 0.55,
      });
    }
    yield 'edge';
  }
}
