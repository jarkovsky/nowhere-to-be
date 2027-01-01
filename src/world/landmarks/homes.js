// The buildings made in Blender (see models/kit/house): the cabin, the farmhouse, the barn, its silo,
// the windmill, the fire station with all that stands round it and the depot. Each becomes part of the mesh of whatever it
// stands among, and costs nothing more to draw.
//
// A model has no way of saying that a pane lights up at night, so its colour does: the panes that do are in
// one of a few shades of glass that can't be told apart by eye, one for each turn the windows come on
// in, and the glass of a lamp has a colour of its own. Everything else about the light is as in windowlight.js.
//
// From far off a building is drawn as its far shape (see farshapes.js), with the glass of its near shape set on
// that shape's walls: the same panes in the same places, so the windows are there by day and the same ones are
// lit at night, and a far shape has no windows of its own to model. How far off that is follows from how well the
// far shape is made (see farOf): a rough one takes over only from where it can't be told from its building.
import * as THREE from 'three';
import { fileOf } from '../../vehicles/modelled.js';
import { SHADE_BLUE } from '../build.js';
import { farFrom } from '../farshapes.js';
import { model } from '../models.js';
import { glowOf } from '../windowlight.js';
import MEASURED from '../../../models/far.json' with { type: 'json' };

/**
 * The glass of the panes that are lit, in the order of their turns, that of the panes that stay dark and that of
 * the lamps (PANES, DARK and LAMP in models/kit/house).
 */
const PANES = ['#4f6d7a', '#4f6d7b', '#4f6d7c', '#4f6d7d'];
const DARK = '#526e79';
const LAMP = '#b9b29a';

/** How brightly a pane is lit at its foot, and at its top: the lamps in a room are low down. */
const FOOT = 0.9;
const TOP = 0.55;

const tone = new THREE.Color();
const turns = new Map([...PANES, LAMP].map((color, i) => [tone.set(color).getHex(), i]));
const glass = new Set([...PANES, DARK, LAMP].map(color => tone.set(color).getHex()));

/** How deep a window may sit in its wall, in metres: what a far shape has before a pane within this is that wall. */
const REVEAL = 0.6;
/**
 * How far a pane set on the far shape stands proud of it at the least, in metres, so that the two don't flicker,
 * and by how much more for each metre the far shape is apart from its building: one that takes over further off
 * is told from its wall less finely by the graphics card, as the square of how far off it is.
 */
const PROUD = 0.02;
const PROUDER = 0.16;
/** A far shape is fit for its building within this of it, in metres, or within this share of the building's length from corner to corner if that is more. */
const FIT = 0.35;
const FIT_SHARE = 1 / 40;
/**
 * How finely the outline of a far shape is measured against its building's: both are drawn as shadows on a sheet
 * this many dots across for the building's length from corner to corner, and the widest square of dots in which
 * the two differ says how far apart they are.
 */
const DOTS = 200;
/** A pane further inside the far shape than this, in metres, or further before it, is not set on it. */
const REACH = 1.5;
/** How far apart two colours may be in red, green or blue, of 255, and still be taken for the same. */
const TONE = 26;
/**
 * From where the two are compared: the sides a sheet is seen from, before it and behind it, then the way to the
 * right and the way up on it, in the model's frame (y is up). Nobody sees a building from below.
 */
const SIDES = [
  [
    ['+z', '-z'],
    [1, 0, 0],
    [0, 1, 0],
  ],
  [
    ['-x', '+x'],
    [0, 0, 1],
    [0, 1, 0],
  ],
  [
    [null, 'above'],
    [1, 0, 0],
    [0, 0, 1],
  ],
  [
    ['-x+z', '+x-z'],
    [Math.SQRT1_2, 0, Math.SQRT1_2],
    [0, 1, 0],
  ],
  [
    ['+x+z', '-x-z'],
    [Math.SQRT1_2, 0, -Math.SQRT1_2],
    [0, 1, 0],
  ],
];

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

const [edge1, edge2, across, from, cross] = [0, 0, 0, 0, 0].map(() => new THREE.Vector3());

/**
 * How far along the ray from `origin` towards `direction` (of length 1) each of the triangles in `corners` is
 * crossed, from either side: the distances, in no order.
 */
function crossings(corners, origin, direction) {
  const hits = [];
  for (let i = 0; i < corners.length; i += 9) {
    edge1.set(corners[i + 3] - corners[i], corners[i + 4] - corners[i + 1], corners[i + 5] - corners[i + 2]);
    edge2.set(corners[i + 6] - corners[i], corners[i + 7] - corners[i + 1], corners[i + 8] - corners[i + 2]);
    across.crossVectors(direction, edge2);
    const facing = edge1.dot(across);
    if (Math.abs(facing) < 1e-9) continue;
    from.set(origin.x - corners[i], origin.y - corners[i + 1], origin.z - corners[i + 2]);
    const u = from.dot(across) / facing;
    if (u < 0 || u > 1) continue;
    cross.crossVectors(from, edge1);
    const v = direction.dot(cross) / facing;
    if (v < 0 || u + v > 1) continue;
    const along = edge2.dot(cross) / facing;
    if (along > 0) hits.push(along);
  }
  return hits;
}

/** The corners of the nodes in `nodes`, in the building's own frame, as one list of numbers. */
function cornersOf(nodes) {
  const corners = [];
  const corner = new THREE.Vector3();
  for (const node of nodes) {
    const { position } = node.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      corners.push(...corner.fromBufferAttribute(position, i).applyMatrix4(node.modelMatrix).toArray());
    }
  }
  return Float32Array.from(corners);
}

/** The colour each triangle of `nodes` is drawn in, shade and all, as the screen shows it: three numbers from 0 to 255 each. */
function tonesOf(nodes) {
  const tones = [];
  for (const { geometry, base } of nodes) {
    const { shade } = geometry.userData;
    for (let i = 0; i < base.length; i += 9) {
      const open = shade ? (shade[i / 3] + shade[i / 3 + 1] + shade[i / 3 + 2]) / 3 : 1;
      tone.setRGB(...[0, 1, 2].map(k => ((base[i + k] + base[i + 3 + k] + base[i + 6 + k]) / 3) * open));
      tones.push(
        ...tone
          .convertLinearToSRGB()
          .toArray()
          .map(part => Math.round(part * 255)),
      );
    }
  }
  return Uint8Array.from(tones);
}

/** The box that `corners` lie in. */
const boxOf = corners => new THREE.Box3().setFromArray(corners);

/**
 * What is seen of the triangles in `corners`, each in its colour of `tones`, on a sheet DOTS + 8 dots square whose
 * middle is at `middle`, with `right` and `up` the ways along it and `scale` dots to the metre, from before it
 * and from behind it: two lists with the colour at each dot as one number, or -1 where nothing is.
 */
function picturesOf(corners, tones, middle, right, up, scale) {
  const wide = DOTS + 8;
  const [front, back] = [0, 0].map(() => new Int32Array(wide * wide).fill(-1));
  const [nearest, furthest] = [
    new Float32Array(wide * wide).fill(-Infinity),
    new Float32Array(wide * wide).fill(Infinity),
  ];
  const toward = [0, 1, 2].map(k => right[(k + 1) % 3] * up[(k + 2) % 3] - right[(k + 2) % 3] * up[(k + 1) % 3]);
  const along = (i, way) =>
    (corners[i] - middle.x) * way[0] + (corners[i + 1] - middle.y) * way[1] + (corners[i + 2] - middle.z) * way[2];
  for (let i = 0; i < corners.length; i += 9) {
    const [ax, ay, bx, by, cx, cy] = [0, 3, 6].flatMap(k =>
      [along(i + k, right), along(i + k, up)].map(v => v * scale + wide / 2),
    );
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 1e-9) continue;
    const [az, bz, cz] = [0, 3, 6].map(k => along(i + k, toward));
    const colour = (tones[i / 3] << 16) | (tones[i / 3 + 1] << 8) | tones[i / 3 + 2];
    const [x0, x1] = [
      Math.max(0, Math.floor(Math.min(ax, bx, cx))),
      Math.min(wide - 1, Math.ceil(Math.max(ax, bx, cx))),
    ];
    const [y0, y1] = [
      Math.max(0, Math.floor(Math.min(ay, by, cy))),
      Math.min(wide - 1, Math.ceil(Math.max(ay, by, cy))),
    ];
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const [px, py] = [x + 0.5, y + 0.5];
        const u = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area;
        const v = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const [at, depth] = [y * wide + x, u * az + v * bz + (1 - u - v) * cz];
        if (depth > nearest[at]) [nearest[at], front[at]] = [depth, colour];
        if (depth < furthest[at]) [furthest[at], back[at]] = [depth, colour];
      }
    }
  }
  return [front, back];
}

/** True if two colours of a picture, or one and nothing, can be told apart. */
function differ(one, other) {
  if (one < 0 || other < 0) return one !== other;
  return [16, 8, 0].some(shift => Math.abs(((one >> shift) & 255) - ((other >> shift) & 255)) > TONE);
}

/**
 * How far the far shape `far` is from the building `near` in what is seen of them, each { corners, tones }:
 * `{ apart, outline, where }`, the width in metres of the widest place where one shows something the other lacks,
 * or in another colour, seen from the side where that is worst, the same of their outlines alone, and a few
 * words on where the worst place is in the model's frame. A hair's breadth is one dot of the sheet.
 */
function seenApart(near, far) {
  const box = boxOf(near.corners);
  const middle = box.getCenter(new THREE.Vector3());
  const scale = DOTS / box.getSize(new THREE.Vector3()).length();
  const wide = DOTS + 8;
  const [widest, lacking] = [new Uint8Array(wide * wide), new Uint8Array(wide * wide)];
  let worst = { dots: 0 };
  let outline = 1;
  for (const [sides, right, up] of SIDES) {
    const pictures = [near, far].map(({ corners, tones }) => picturesOf(corners, tones, middle, right, up, scale));
    sides.forEach((side, which) => {
      if (!side) return;
      const [own, plain] = [pictures[0][which], pictures[1][which]];
      // The widest square of dots that differ which ends at each dot: one more than the least of its three neighbours'.
      // And the same of those where one has something and the other nothing: how far the outlines are apart.
      widest.fill(0);
      lacking.fill(0);
      for (let y = 0; y < wide; y++) {
        for (let x = 0; x < wide; x++) {
          const at = y * wide + x;
          if (!differ(own[at], plain[at])) continue;
          const squareOf = sheet => (x && y ? 1 + Math.min(sheet[at - 1], sheet[at - wide], sheet[at - wide - 1]) : 1);
          if (own[at] < 0 !== plain[at] < 0) outline = Math.max(outline, (lacking[at] = squareOf(lacking)));
          const dots = squareOf(widest);
          widest[at] = dots;
          if (dots > worst.dots) {
            const what =
              own[at] < 0
                ? 'has something the near shape lacks'
                : plain[at] < 0
                  ? 'lacks something the near shape has'
                  : 'is another colour than the near shape';
            worst = { dots, side, right, up, x: x - dots / 2, y: y - dots / 2, what };
          }
        }
      }
    });
  }
  // Two pictures of the same thing differ by a dot here and there along their edges.
  if (worst.dots < 2) return { apart: 1 / scale, outline: 1 / scale, where: '' };
  const along = (way, dot) => way.map(part => (part * (dot + 1 - wide / 2)) / scale);
  const [aside, high] = [along(worst.right, worst.x), along(worst.up, worst.y)];
  const spot = middle.toArray().map((value, k) => value + aside[k] + high[k]);
  // Where it is along the two ways of the sheet that lie along the model's own: from a corner, only how high.
  const at = ['x', 'y', 'z']
    .filter((_, k) => worst.right[k] === 1 || worst.up[k] === 1)
    .map(axis => `${axis} ${spot['xyz'.indexOf(axis)].toFixed(1)}`)
    .join(', ');
  return {
    apart: worst.dots / scale,
    outline: outline / scale,
    where: `seen from ${worst.side} it ${worst.what} at ${at}`,
  };
}

/**
 * The same for two geometries whose colours have the paint and the shade in them already, as a PartsBuilder makes
 * them: for the far shapes of what is put together in the game out of many nodes (a person, see ../people.js).
 */
export function geometriesApart(near, far) {
  const seen = ({ attributes: { position, color } }) => {
    const tones = new Uint8Array(position.count);
    for (let i = 0; i < position.count; i += 3) {
      const mean = axis =>
        (color.array[i * 3 + axis] + color.array[i * 3 + 3 + axis] + color.array[i * 3 + 6 + axis]) / 3;
      const drawn = tone.setRGB(mean(0), mean(1), mean(2)).convertLinearToSRGB().toArray();
      drawn.forEach((part, axis) => (tones[i + axis] = Math.round(Math.min(1, part) * 255)));
    }
    return { corners: position.array, tones };
  };
  return seenApart(seen(near), seen(far));
}

/** Which way counts as the front of glass that is as deep and as large on several sides: no two sides of a lantern face it alike. */
const SOONER = new THREE.Vector3(0.38, 0.11, 0.92);

/**
 * Whether of a pane's triangles `face` is its front sooner than `best`: the one less deep in the far shape, then the
 * larger, then the one that faces more the way of SOONER. Sides that are equal but for the rounding of their corners
 * are taken for equal, or which of them is the front would change as the model is moved a little.
 */
function isBefore(face, best) {
  if (Math.abs(face.deep - best.deep) > 1e-3) return face.deep < best.deep;
  if (Math.abs(face.area - best.area) > 0.01 * best.area) return face.area > best.area;
  return face.out.dot(SOONER) > best.out.dot(SOONER) + 1e-3;
}

/**
 * The glass of the building's near shape, the nodes `parts`, as a node of its own in the building's frame, set on
 * the far shape, whose corners are `far` and which is closed. Each pane (the glass that touches) faces the way of whichever of
 * its triangles is nearest to being outside the far shape, and those that face that way go out to the far shape's
 * wall together, as with a window in a deep reveal, or back to it where the whole pane stands out in the open before
 * the wall, as in a bay the far shape leaves out. The rest of a pane, the sides of a lantern or of a block of
 * glass, stays where it is if it is in the open, and is left out if it is inside the far shape. With `moved`, the
 * furthest any pane went. Null where the building has no glass; or a word on the first pane that can't be seen.
 */
export function glassOn(parts, far, proud) {
  const [positions, normals, bases, shades] = [[], [], [], []];
  const [a, b, c, start, facing] = [0, 0, 0, 0, 0].map(() => new THREE.Vector3());
  const turned = new THREE.Matrix3();
  let moved = 0;
  for (const node of parts) {
    const { geometry, base, modelMatrix } = node;
    const { position, normal } = geometry.attributes;
    turned.getNormalMatrix(modelMatrix);
    const lit = turnsOf(base);
    const isGlass = Array.from(lit, (_, t) => glass.has(tone.fromArray(base, t * 9).getHex()));
    const panes = panesOf(
      position,
      isGlass.map(is => (is ? 0 : -1)),
    );
    for (const { triangles } of panes) {
      // Each triangle: which way it faces, where its middle is, and how deep inside the far shape that is along
      // the way it faces (0 in the open: whatever is crossed is then gone into and come out of again).
      const faces = [];
      for (const t of triangles) {
        a.fromBufferAttribute(position, t * 3).applyMatrix4(modelMatrix);
        b.fromBufferAttribute(position, t * 3 + 1).applyMatrix4(modelMatrix);
        c.fromBufferAttribute(position, t * 3 + 2).applyMatrix4(modelMatrix);
        const out = new THREE.Vector3().crossVectors(edge1.subVectors(b, a), edge2.subVectors(c, a));
        const area = out.length() / 2;
        if (area < 1e-7) continue;
        out.normalize();
        const middle = new THREE.Vector3().copy(a).add(b).add(c).divideScalar(3);
        // From a little behind it, so that a wall in the very plane of it is in front of it too.
        const hits = crossings(far, start.copy(middle).addScaledVector(out, -0.02), out).map(hit => hit - 0.02);
        faces.push({ t, out, middle, area, deep: hits.length % 2 ? Math.max(0, Math.min(...hits)) : 0 });
      }
      if (!faces.length) continue;
      const front = faces.reduce((best, face) => (isBefore(face, best) ? face : best));
      const where = () => {
        const [x, y, z] = front.middle.toArray().map(value => value.toFixed(1));
        return `the window of ${node.name} at x ${x}, y ${y}, z ${z}`;
      };
      if (front.deep > REACH) {
        return `its far shape hides ${where()}: it is ${front.deep.toFixed(1)} m inside it`;
      }
      const fronts = faces.filter(face => face.out.dot(front.out) > 0.9);
      let move = Math.max(...fronts.map(face => (face.deep > 0 ? face.deep + proud : 0)));
      if (move === 0 && fronts.length === faces.length) {
        // A flat pane out in the open: back onto the wall behind it, if there is one within reach of every part of it.
        facing.copy(front.out).negate();
        const behind = fronts.map(face => Math.min(...crossings(far, face.middle, facing)));
        const nearest = Math.min(...behind);
        if (nearest > proud && Math.max(...behind) <= REACH) move = proud - nearest;
      }
      // Set there, nothing may stand right before it: that would be a wall inside the far shape, or a second skin.
      // Glass that goes round a lantern out in the open stays where it is, and one side of it is always to the wall
      // the lantern hangs on: of that it is enough that some of it has nothing before it.
      const isHidden = ({ middle, out }) =>
        crossings(far, start.copy(middle).addScaledVector(out, move + 0.005), out).some(hit => hit <= REVEAL);
      const hangs = move === 0 && fronts.length < faces.length;
      if (hangs ? faces.every(isHidden) : fronts.some(isHidden)) {
        return `its far shape has a wall right before ${where()} where the glass is set on it: it must be one closed shape, with no faces inside it and none twice`;
      }
      moved = Math.max(moved, Math.abs(move));
      for (const face of faces) {
        const isFront = fronts.includes(face);
        if (!isFront && face.deep > 0) continue;
        for (let k = 0; k < 3; k++) {
          const i = face.t * 3 + k;
          a.fromBufferAttribute(position, i).applyMatrix4(modelMatrix);
          if (isFront) a.addScaledVector(front.out, move);
          positions.push(...a.toArray());
          normals.push(...b.fromBufferAttribute(normal, i).applyMatrix3(turned).normalize().toArray());
          bases.push(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]);
          shades.push(geometry.userData.shade[i]);
        }
      }
    }
  }
  if (!positions.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.userData.shade = Float32Array.from(shades);
  return { name: 'far glass', geometry, base: Float32Array.from(bases), modelMatrix: new THREE.Matrix4(), moved };
}

/**
 * A model is a kit of pieces if each of its far shapes is that of one of its own nodes, `far.<name>` for `<name>`,
 * and none is the far shape of the whole, a node called `far`: a bay that is set down four times in a row, a
 * window that is set on a wall fifty times. Each piece of a kit that has a far shape changes over by itself.
 */
const isKit = file =>
  file.far.length > 0 && file.far.every(node => file.parts.some(part => node.name === `far.${part.name}`));

/** The row of models/far.json that a model's far shape is kept in, or that of its piece called `piece`. */
const rowOf = (name, piece) => (piece ? `${name}/${piece}` : name);

/**
 * What the far shape of the model `file`, called `name`, is for a building set down, or with `piece` that of the
 * one piece of a kit: `{ nodes, apart, outline, where, size, middle }`, the nodes it is drawn with (the last of
 * them its building's glass, if it has any), how far it is from the building at the most, in metres, how far its
 * outline is, and where the worst place is (see seenApart), how long the building is from corner to corner and
 * where its middle is in its own frame. Or `{ why }`, a sentence, where it has none that can stand in for the
 * building at all: no far shape, one with glass of its own, one the building's glass can't be set on, or one that
 * has not been measured.
 *
 * The game reads the two distances from models/far.json, where `npm run far` keeps them: working them out
 * takes a tenth of a second a model, which would be a hitch as a place is put up. With `afresh` they are worked
 * out here, for that tool and the tests, which hold the record to them; `where` is known only then.
 */
function farOf(file, name, afresh = false, piece = null) {
  const shapes = piece ? file.far.filter(node => node.name === `far.${piece}`) : file.far;
  if (!shapes.length) return { why: piece ? `its piece ${piece} has no far shape` : 'it has no far shape' };
  for (const node of shapes) {
    if (turnsOf(node.base).some((_, t) => glass.has(tone.fromArray(node.base, t * 9).getHex()))) {
      return { why: `its far shape has glass of its own (${node.name}): the building's own is set on it` };
    }
  }
  const known = afresh ? null : MEASURED[rowOf(name, piece)];
  if (!afresh && !known) return { why: 'its far shape has not been measured: `npm run far` does that' };
  const parts = piece ? [file.node(piece)] : file.parts;
  const near = cornersOf(parts);
  const corners = cornersOf(shapes);
  const shownWith = panes => [...shapes, ...(panes ? [panes] : [])];
  const proud = apart => Math.max(PROUD, apart * apart * PROUDER);
  let panes = glassOn(parts, corners, known ? proud(known.apart) : PROUD);
  if (typeof panes === 'string') return { why: panes };
  let { apart, outline } = known ?? {};
  let where;
  if (!known) {
    const seen = seenApart(
      { corners: near, tones: tonesOf(parts) },
      { corners: cornersOf(shownWith(panes)), tones: tonesOf(shownWith(panes)) },
    );
    const glassApart = (panes?.moved ?? 0) > seen.apart;
    apart = glassApart ? panes.moved : seen.apart;
    ({ outline } = seen);
    where = glassApart ? 'its wall is that far from the glass of a window' : seen.where;
    if (panes && proud(apart) > PROUD) panes = glassOn(parts, corners, proud(apart));
  }
  const box = boxOf(near);
  return {
    nodes: shownWith(panes),
    apart,
    outline,
    where,
    size: box.getSize(new THREE.Vector3()).length(),
    middle: box.getCenter(new THREE.Vector3()),
  };
}

const fars = new WeakMap();
/** The same, got ready once for each model, and for each piece of a kit. */
function farShape(file, name, piece = null) {
  if (!fars.has(file)) fars.set(file, new Map());
  const made = fars.get(file);
  if (!made.has(piece)) made.set(piece, farOf(file, name, false, piece));
  return made.get(piece);
}

const HALF_TURN = new THREE.Matrix4().makeRotationY(Math.PI);
const quaternion = new THREE.Quaternion();
const upright = new THREE.Vector3(0, 1, 0);
const spot = new THREE.Vector3();
const size = new THREE.Vector3();
const placed = new THREE.Matrix4();

class Building {
  constructor(file, name) {
    this.file = file;
    this.name = name;
    this.shapes = new Map();
    this.afar = new Map();
  }

  shape(name) {
    if (!this.shapes.has(name)) this.shapes.set(name, litShape(this.file.node(name)));
    return this.shapes.get(name);
  }

  /**
   * What the building is drawn with from far off, painted as `paint` says: `{ shapes, middle, apart, outline, of }`,
   * a list of [shape, colour, where in its frame], the middle of what they stand in for and how far they are
   * from it (see farOf), and the names of the nodes they stand in for (null for all of them). The whole of it, or
   * with `names` those pieces of a kit that have a far shape of their own. Null where nothing is fit for that: the
   * whole's has no node `far.<name>` for one that is painted, a model that is no kit is set down in pieces, or
   * none of the pieces has a far shape.
   */
  fromAfar(paint, names = null) {
    if (!isKit(this.file)) {
      if (names) return null;
      const { nodes, middle, apart, outline } = farShape(this.file, this.name);
      if (!nodes) return null;
      if (Object.keys(paint).some(name => !nodes.some(node => node.name === `far.${name}`))) return null;
      return {
        shapes: nodes.map(node => [this.far(node), paint[node.name.slice(4)] ?? null, node.modelMatrix]),
        middle,
        apart,
        outline,
        of: null,
      };
    }
    // Each piece by itself, as it is measured; together they are as far from the building as the worst of them.
    const pieces = (names ?? this.file.parts.map(node => node.name))
      .map(name => [name, farShape(this.file, this.name, name)])
      .filter(([, piece]) => piece.nodes);
    if (!pieces.length) return null;
    const box = new THREE.Box3();
    for (const [name] of pieces) box.union(boxOf(cornersOf([this.file.node(name)])));
    return {
      shapes: pieces.flatMap(([name, piece]) =>
        piece.nodes.map(node => [
          this.far(node),
          node.name === `far.${name}` ? (paint[name] ?? null) : null,
          node.modelMatrix,
        ]),
      ),
      middle: box.getCenter(new THREE.Vector3()),
      apart: Math.max(...pieces.map(([, piece]) => piece.apart)),
      outline: Math.max(...pieces.map(([, piece]) => piece.outline)),
      of: new Set(pieces.map(([name]) => name)),
    };
  }

  /** The shape of a node of the far shape, or of the glass set on it, ready to be lit. */
  far(node) {
    if (!this.afar.has(node)) this.afar.set(node, litShape(node));
    return this.afar.get(node);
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
   *
   * A building added whole brings its far shape with it, painted the same (its node `far.walls` as `walls`), for
   * the mesh made of `parts` to draw from far off: see farshapes.js for how far, and farOf above for which far
   * shapes are fit for it. So does each piece of a kit that has a far shape of its own (`far.bay` for `bay`), every
   * time it is added: those added together change over as one thing, and a piece that has none is drawn as it is
   * from any distance.
   */
  add(parts, { x = 0, y = 0, z = 0, ry = 0 } = {}, names = null, mirrored = false, paint = {}) {
    placed.compose(spot.set(x, y, z), quaternion.setFromAxisAngle(upright, ry), size.set(mirrored ? -1 : 1, 1, 1));
    return this.addIn(parts, placed, names, paint);
  }

  /**
   * The same in a frame of any kind: `matrix` takes metres to the building's right, up and to its front to where
   * `parts` has them, and may tilt it, stretch it or turn it into its mirror image (see setdown.js). A far shape
   * that is stretched is as many times further from its building.
   */
  addIn(parts, matrix, names = null, paint = {}) {
    const frame = matrix.clone().multiply(HALF_TURN);
    const within = node => frame.clone().multiply(node);
    const nodes = names ?? this.file.parts.map(node => node.name);
    const shapeOf = name => [this.shape(name), paint[name] ?? null, within(this.file.node(name).modelMatrix)];
    const far = parts.addNearAndFar ? this.fromAfar(paint, names) : null;
    for (const name of nodes) if (!far || (far.of && !far.of.has(name))) parts.add(...shapeOf(name));
    if (!far) return this;
    const { x, y, z } = spot.copy(far.middle).applyMatrix4(frame);
    const times = frame.getMaxScaleOnAxis();
    parts.addNearAndFar(
      nodes.filter(name => !far.of || far.of.has(name)).map(shapeOf),
      far.shapes.map(([shape, colour, node]) => [shape, colour, within(node)]),
      { x, y, z, apart: far.apart * times, outline: far.outline * times },
    );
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

  /**
   * Adds one node alone as the matrix `at` has it, about its own origin: turned any way, or stretched, as a length
   * of pipe is from one hook to the next.
   */
  addAt(parts, name, at) {
    parts.add(this.shape(name), null, placed.multiplyMatrices(at, HALF_TURN));
    return this;
  }
}

/** The building made in Blender that is kept as `name`. */
export const building = name => new Building(fileOf(name), name);

/**
 * The pieces of the model called `name` that have a far shape of their own, if it is a kit of pieces (see isKit):
 * their names. Null for a model whose far shape is that of the whole, or which has none.
 */
export function kitOf(name) {
  const file = model(name);
  if (!file || !isKit(file)) return null;
  return file.parts.map(node => node.name).filter(piece => file.far.some(node => node.name === `far.${piece}`));
}

/**
 * The far shapes the model called `name` can be drawn with, each as [the row of models/far.json it is kept in,
 * what farShapeOf says of it]: the one of a model whose far shape is that of the whole, in the row called as the
 * model is, or one for each piece of a kit that has one, in the row `<model>/<piece>`.
 */
export function farRowsOf(name) {
  const pieces = kitOf(name);
  if (!pieces) return [[name, farShapeOf(name)]];
  return pieces.map(piece => [rowOf(name, piece), farShapeOf(name, piece)]);
}

const afresh = new WeakMap();
/**
 * What is drawn of the model called `name` from far off when it is set down whole with `building`, or of its
 * piece called `piece` if it is a kit: `triangles` (its far shape's and its glass's) in place of `near`, from
 * `beyond` metres off through the usual lens, being `apart` metres from the building at the most, `where`, and
 * its outline `outline` metres. It is `fit` if it is no more apart than `within`: what a far shape is held to
 * (see models/README.md). Or `{ why }`: why it has none that can be drawn at all, in a sentence that starts with
 * "it" or "its". All of it worked out afresh, not read from models/far.json: for the tests and the tools.
 */
export function farShapeOf(name, piece = null) {
  const file = model(name);
  if (!file) return { why: 'there is no such model' };
  if (isKit(file) && !piece) return { why: 'it is a kit of pieces, each with a far shape of its own' };
  if (!afresh.has(file)) afresh.set(file, new Map());
  const made = afresh.get(file);
  if (!made.has(piece)) made.set(piece, farOf(file, name, true, piece));
  const { nodes, size: across, apart, outline, where, why } = made.get(piece);
  if (!nodes) return { why };
  const triangles = nodes.reduce((sum, node) => sum + node.geometry.attributes.position.count / 3, 0);
  const within = Math.max(FIT, across * FIT_SHARE);
  return {
    triangles,
    near: piece ? file.node(piece).geometry.attributes.position.count / 3 : file.triangles,
    size: across,
    apart,
    outline,
    where,
    beyond: farFrom(apart),
    within,
    fit: apart <= within,
  };
}
