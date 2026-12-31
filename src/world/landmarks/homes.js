// The buildings made in Blender (see models/kit/house): the cabin, the farmhouse, the barn, its silo,
// the windmill, the fire station with all that stands round it and the depot. Each stands once, so its shape is worth a file;
// the houses there are dozens of are built in code (see house.js). Like the ones built in code they become part of the
// mesh of whatever they stand among, and cost nothing more to draw.
//
// A model has no way of saying that a pane lights up at night, so its colour does: the panes that do are in
// one of a few shades of glass that can't be told apart by eye, one for each turn the windows come on
// in, and the glass of a lamp has a colour of its own. Everything else about the light is as in windowlight.js.
import * as THREE from 'three';
import { fileOf } from '../../vehicles/modelled.js';
import { SHADE_BLUE } from '../build.js';
import { glowOf } from '../windowlight.js';

/** The glass of the panes that are lit, in the order of their turns, and that of the lamps (PANES and LAMP in models/kit/house). */
const PANES = ['#4f6d7a', '#4f6d7b', '#4f6d7c', '#4f6d7d'];
const LAMP = '#b9b29a';

/** How brightly a pane is lit at its foot, and at its top: the lamps in a room are low down. */
const FOOT = 0.9;
const TOP = 0.55;

const tone = new THREE.Color();
const turns = new Map([...PANES, LAMP].map((color, i) => [tone.set(color).getHex(), i]));

/** The turn each triangle of a node is lit in (4 for a lamp), or -1. */
function turnsOf(base) {
  return Array.from({ length: base.length / 9 }, (_, i) => turns.get(tone.fromArray(base, i * 9).getHex()) ?? -1);
}

/** The panes of a node, each as a list of its triangles: those lit in one turn that share a corner with each other. */
function panesOf(position, lit) {
  const panes = [];
  const key = i => [position.getX(i), position.getY(i), position.getZ(i)].map(v => v.toFixed(3)).join();
  lit.forEach((turn, triangle) => {
    if (turn < 0) return;
    const corners = [0, 1, 2].map(k => key(triangle * 3 + k));
    const touching = panes.filter(pane => pane.turn === turn && corners.some(corner => pane.corners.has(corner)));
    const pane = touching.shift() ?? { turn, corners: new Set(), triangles: [] };
    if (!pane.triangles.length) panes.push(pane);
    for (const other of touching) {
      other.triangles.forEach(t => pane.triangles.push(t));
      other.corners.forEach(corner => pane.corners.add(corner));
      panes.splice(panes.indexOf(other), 1);
    }
    pane.triangles.push(triangle);
    corners.forEach(corner => pane.corners.add(corner));
  });
  return panes;
}

/**
 * A copy of the shape of `node` ready for a PartsBuilder: its panes given their light at night, the triangles
 * of each following one another (which is how windowGlow in glow.js knows them), and its shade a little
 * blue, as that of the walls built in code is.
 */
function litShape(node) {
  const { geometry, base } = node;
  const { position, normal } = geometry.attributes;
  const { shade } = geometry.userData;
  const lit = turnsOf(base);
  const panes = panesOf(position, lit);
  const order = [...lit.keys()].filter(triangle => lit[triangle] < 0).concat(...panes.map(pane => pane.triangles));

  const glows = new Float32Array(position.count);
  for (const { turn, triangles } of panes) {
    const corners = triangles.flatMap(t => [t * 3, t * 3 + 1, t * 3 + 2]);
    const heights = corners.map(i => position.getY(i));
    const [low, high] = [Math.min(...heights), Math.max(...heights)];
    for (const i of corners) {
      const up = (position.getY(i) - low) / (high - low || 1);
      glows[i] = turn < PANES.length ? glowOf(FOOT + (TOP - FOOT) * up, turn) : glowOf(1, 0);
    }
  }

  const count = position.count;
  const shape = new THREE.BufferGeometry();
  const [positions, normals, colors] = [0, 0, 0].map(() => new Float32Array(count * 3));
  const [glow, shades] = [new Float32Array(count), new Float32Array(count)];
  order.forEach((triangle, to) => {
    for (let k = 0; k < 3; k++) {
      const [from, at] = [triangle * 3 + k, to * 3 + k];
      const open = shade[from];
      for (let axis = 0; axis < 3; axis++) {
        positions[at * 3 + axis] = position.array[from * 3 + axis];
        normals[at * 3 + axis] = normal.array[from * 3 + axis];
        colors[at * 3 + axis] = base[from * 3 + axis] * (axis === 2 ? open + (1 - open) * SHADE_BLUE : open);
      }
      glow[at] = glows[from];
      shades[at] = open;
    }
  });
  shape.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  shape.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  if (panes.length) shape.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
  shape.userData.shade = shades;
  return shape;
}

const HALF_TURN = new THREE.Matrix4().makeRotationY(Math.PI);
const placed = new THREE.Matrix4();
const quaternion = new THREE.Quaternion();
const upright = new THREE.Vector3(0, 1, 0);
const spot = new THREE.Vector3();
const size = new THREE.Vector3();

class Building {
  constructor(file) {
    this.file = file;
    this.shapes = new Map();
  }

  shape(name) {
    if (!this.shapes.has(name)) this.shapes.set(name, litShape(this.file.node(name)));
    return this.shapes.get(name);
  }

  /** Where the node called `name` has its origin (a hinge, a hub) in the building's frame, with its front along +Z. */
  hinge(name) {
    return this.file.node(name).modelPosition.clone().applyMatrix4(HALF_TURN);
  }

  /**
   * Adds the nodes called `names`, or all of them, to `parts` with the building's frame at the place given
   * ({ x, y, z, ry }, its front facing `ry`), as its own mirror image if `mirrored`. `paint` gives a colour to the
   * nodes it names, each of which is white in the file for it: { walls: '#8f2f23', roof: '#4d4f4c' } for a house
   * that stands in numbers, each in colours of its own.
   */
  add(
    parts,
    { x = 0, y = 0, z = 0, ry = 0 } = {},
    names = this.file.parts.map(node => node.name),
    mirrored = false,
    paint = {},
  ) {
    for (const name of names) {
      placed
        .compose(spot.set(x, y, z), quaternion.setFromAxisAngle(upright, ry), size.set(mirrored ? -1 : 1, 1, 1))
        .multiply(HALF_TURN)
        .multiply(this.file.node(name).modelMatrix);
      parts.add(this.shape(name), paint[name] ?? null, placed);
    }
    return this;
  }

  /**
   * Adds one node alone, about its own origin, to the `parts` of something that moves (a door, a set of
   * sails), or with that origin at a place of its own ({ x, y, z, ry }), as one of several alike.
   */
  addAlone(parts, name, { x = 0, y = 0, z = 0, ry = 0 } = {}) {
    placed.compose(spot.set(x, y, z), quaternion.setFromAxisAngle(upright, ry), size.set(1, 1, 1)).multiply(HALF_TURN);
    parts.add(this.shape(name), null, placed);
    return this;
  }
}

/** The building made in Blender that is kept as `name`, or null if there is none to be had, and it is built in code. */
export function building(name) {
  const file = fileOf(name);
  return file && new Building(file);
}
