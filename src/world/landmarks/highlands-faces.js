// What the highlands' rock, ice and stone are laid with: a list of coloured triangles that a shape is written
// into, whose corners keep their colours, and which turns into one geometry at the end.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { triangleGeometry } from '../build.js';
import { softenRockSlices } from '../rocks.js';

const ab = new THREE.Vector3();
const ac = new THREE.Vector3();

/** Triangles written one after the other. A corner is { x, y, z }, and a colour a THREE.Color. */
export class Faces {
  constructor() {
    this.positions = [];
    this.colors = [];
  }

  get count() {
    return this.positions.length / 9;
  }

  /**
   * A triangle in one `color`, or in one of its own at each corner if that is a list of three. With `out`, a direction,
   * it is wound to face that way, whichever way round its corners come.
   */
  triangle(a, b, c, color, out = null) {
    if (out) {
      ab.subVectors(b, a);
      ac.subVectors(c, a);
      if (ab.cross(ac).dot(out) < 0) [b, c] = [c, b];
      if (Array.isArray(color) && ab.dot(out) < 0) color = [color[0], color[2], color[1]];
    }
    for (const p of [a, b, c]) this.positions.push(p.x, p.y, p.z);
    for (let k = 0; k < 3; k++) {
      const tone = Array.isArray(color) ? color[k] : color;
      this.colors.push(tone.r, tone.g, tone.b);
    }
  }

  /** Four corners in order round it, cut across the shorter way. */
  quad(a, b, c, d, color, out = null) {
    const each = Array.isArray(color) ? color : [color, color, color, color];
    const across = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2;
    if (across(a, c) <= across(b, d)) {
      this.triangle(a, b, c, [each[0], each[1], each[2]], out);
      this.triangle(a, c, d, [each[0], each[2], each[3]], out);
    } else {
      this.triangle(a, b, d, [each[0], each[1], each[3]], out);
      this.triangle(b, c, d, [each[1], each[2], each[3]], out);
    }
  }

  /**
   * One geometry of it all: every face flat, or lit smoothly across the edges that turn by less than `crease` degrees.
   * The colours stay as they were laid, so a thin line of ash keeps its edges.
   */
  geometry(crease = 0) {
    return runToEnd(this.geometrySlices(crease));
  }

  /** The same, a slice at a time (see core/slices.js). */
  *geometrySlices(crease = 0) {
    const flat = triangleGeometry(this.positions, this.colors);
    if (!crease) return flat;
    yield 'soft';
    const soft = yield* softenRockSlices(flat, crease);
    soft.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    return soft;
  }
}
