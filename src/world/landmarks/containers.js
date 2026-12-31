// The shipping containers of the harbour: the stacks on the quay, those on the container ship, and the
// ones under the cranes. There are hundreds, so only the faces that can be seen are drawn. Near to,
// the walls that show are corrugated in shape, within a frame of posts and rails, and the ends are a pair
// of doors with their locking bars; walls close behind another container are plain, and further off all are.
import * as THREE from 'three';
import { vertexColorMaterial } from '../build.js';

/** A container's width, height and length. */
export const BOX = { width: 2.44, height: 2.6, length: 12.2 };
export const CONTAINERS = ['#9a4a3c', '#3f6688', '#5c7a52', '#b08a4a', '#7b8288', '#8a5a3e', '#4e5f73', '#a5643f'];

/** How deep the corrugation goes, how many waves a long wall and an end have, and how wide the posts and rails round it are. */
const DEEP = 0.09;
const WAVES = { side: 8, end: 2 };
const POST = 0.17;
/** How far the sheeting stands back from the frame, and how far it reaches behind it. */
const SET = 0.012;
const TUCK = 0.03;
const BARS = '#b9bcb6';

const tint = new THREE.Color();
const [corner, along, up, out] = [0, 1, 2, 3].map(() => new THREE.Vector3());

/** Collects the four-cornered faces of containers, each in one colour. */
class Faces {
  positions = [];
  colors = [];

  /** Lays the faces that follow on a wall: from `at` along `along`, up `up`, both of length 1, facing the way they turn. */
  wall(at, sideways) {
    corner.copy(at);
    along.copy(sideways);
    up.set(0, 1, 0);
    out.crossVectors(along, up);
    return this;
  }

  /** A face through four places on the wall, each [along, up, out from it], in the order they go round seen from in front. */
  face(places, color, shade = 1) {
    tint.set(color).multiplyScalar(shade);
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const [a, b, c] = places[k];
      this.positions.push(
        corner.x + along.x * a + up.x * b + out.x * c,
        corner.y + along.y * a + up.y * b + out.y * c,
        corner.z + along.z * a + up.z * b + out.z * c,
      );
      this.colors.push(tint.r, tint.g, tint.b);
    }
  }

  /** An upright face from (a0, b0) to (a1, b1) on the wall, `c` out from it. */
  flat(a0, a1, b0, b1, c, color, shade) {
    this.face(
      [
        [a0, b0, c],
        [a1, b0, c],
        [a1, b1, c],
        [a0, b1, c],
      ],
      color,
      shade,
    );
  }

  /** A corrugated wall, `wide` by `high`: its frame, and `waves` waves of sheeting set in behind it. */
  ribbed(wide, high, waves, color) {
    const [left, right, low, top] = [POST, wide - POST, POST, high - POST * 0.7];
    this.flat(0, left, 0, high, 0, color, 0.94);
    this.flat(right, wide, 0, high, 0, color, 0.94);
    this.flat(left, right, 0, low, 0, color, 0.86);
    this.flat(left, right, top, high, 0, color, 0.94);
    // The undersides and tops of the rails, over the hollows.
    this.face(
      [
        [left, low, 0],
        [right, low, 0],
        [right, low, -DEEP],
        [left, low, -DEEP],
      ],
      color,
    );
    this.face(
      [
        [left, top, -DEEP],
        [right, top, -DEEP],
        [right, top, 0],
        [left, top, 0],
      ],
      color,
      0.7,
    );
    // The sheeting reaches a little way behind the frame all round, so that no crack shows between them.
    const [foot, head] = [low - TUCK, top + TUCK];
    const step = (right - left) / waves;
    const slope = (from, to, c0, c1) =>
      this.face(
        [
          [from, foot, c0],
          [to, foot, c1],
          [to, head, c1],
          [from, head, c0],
        ],
        color,
        0.95,
      );
    for (let k = 0; k < waves; k++) {
      const a = left + k * step;
      slope(k ? a : a - TUCK, a + step * 0.16, -SET, -DEEP);
      this.flat(a + step * 0.16, a + step * 0.5, foot, head, -DEEP, color, 0.88);
      slope(a + step * 0.5, a + step * 0.66, -DEEP, -SET);
      this.flat(a + step * 0.66, k < waves - 1 ? a + step : right + TUCK, foot, head, -SET, color);
    }
  }

  /** The end with the doors: two leaves with two bars each. */
  doors(wide, high, color) {
    this.flat(0, wide, 0, high, 0, color, 0.94);
    this.flat(wide / 2 - 0.03, wide / 2 + 0.03, POST, high - POST, 0.012, color, 0.5);
    for (const a of [0.26, 0.41, 0.59, 0.74]) {
      this.flat(wide * a - 0.03, wide * a + 0.03, 0.08, high - 0.08, 0.035, BARS);
    }
  }

  geometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

const spot = new THREE.Vector3();
const sideways = new THREE.Vector3();

/**
 * The shape of the containers in `boxes`, each { x, y, z, color, length, doors, hidden }: its middle, how long it is along z,
 * which end its doors are at (1 or -1), and which of its walls stand close behind another's
 * ('east', 'west', 'north', 'south', 'top', 'bottom'). With `plain`, all their walls are flat.
 */
export function containerGeometry(boxes, { plain = false } = {}) {
  const faces = new Faces();
  for (const { x, y, z, color, length = BOX.length, doors = 1, hidden = [] } of boxes) {
    const { width, height } = BOX;
    const [w, h, l] = [width / 2, height / 2, length / 2];
    const walls = [
      ['east', 1, 0, length],
      ['west', -1, 0, length],
      ['south', 0, 1, width],
      ['north', 0, -1, width],
    ];
    for (const [name, nx, nz, wide] of walls) {
      // Along the wall to the right, for whoever looks at it, from its left end.
      sideways.set(nz, 0, -nx);
      spot.set(x + nx * w - (sideways.x * wide) / 2, y - h, z + nz * l - (sideways.z * wide) / 2);
      faces.wall(spot, sideways);
      if (plain || hidden.includes(name)) faces.flat(0, wide, 0, height, 0, color, 0.94);
      else if (nx) faces.ribbed(wide, height, WAVES.side, color);
      else if (nz === doors) faces.doors(wide, height, color);
      else faces.ribbed(wide, height, WAVES.end, color);
    }
    // The roof, and the floor of one that hangs from a crane: a level face is one on a wall laid down.
    for (const [name, side] of [
      ['top', 1],
      ['bottom', -1],
    ]) {
      if (hidden.includes(name)) continue;
      const level = side * h;
      spot.set(x, y + level, z);
      faces.wall(spot, sideways.set(1, 0, 0));
      const ring = [
        [-w, 0, l],
        [w, 0, l],
        [w, 0, -l],
        [-w, 0, -l],
      ];
      faces.face(side > 0 ? ring : ring.reverse(), color, side > 0 ? 1.04 : 0.7);
    }
  }
  return faces.geometry();
}

/**
 * Says which walls of each of a block's containers are close behind another. `key(box)` gives its
 * place in the block, [across, along, tier].
 */
export function hideInner(boxes, key) {
  const taken = new Set(boxes.map(box => key(box).join()));
  for (const box of boxes) {
    const [i, j, t] = key(box);
    const next = {
      east: [i + 1, j, t],
      west: [i - 1, j, t],
      south: [i, j + 1, t],
      north: [i, j - 1, t],
      top: [i, j, t + 1],
    };
    box.hidden = ['bottom', ...Object.keys(next).filter(way => taken.has(next[way].join()))];
  }
  return boxes;
}

const mesh = geometry => {
  const made = new THREE.Mesh(geometry, vertexColorMaterial);
  made.castShadow = made.receiveShadow = true;
  return made;
};

/** A block of containers, corrugated within `far` metres of its middle and plain beyond, made a slice at a time (see core/slices.js). */
export function* containerBlockSlices(boxes, far) {
  const middle = new THREE.Vector3();
  for (const { x, y, z } of boxes) middle.add(spot.set(x, y, z));
  middle.divideScalar(boxes.length);
  const made = [];
  for (const plain of [false, true]) {
    const geometry = containerGeometry(boxes, { plain });
    yield 'containers';
    made.push(mesh(geometry.translate(-middle.x, -middle.y, -middle.z)));
    yield 'containers';
  }
  const [near, plain] = made;
  plain.visible = false;
  const block = new THREE.LOD().addLevel(near, 0).addLevel(plain, far);
  block.position.copy(middle);
  return block;
}

/** One container as a mesh of its own, about its middle. */
export const container = box => mesh(containerGeometry([box]));
