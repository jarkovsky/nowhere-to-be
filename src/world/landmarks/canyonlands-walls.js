// The canyonlands' big rock where it stands: the walls round the basin and over the shelf road, the three
// buttes, and the slot in the north-west with the round bowl at its end. How such rock is made is in
// canyonlands-rock.js; the lines it runs along and how high the ground lies behind it are the land's own
// (see canyonlands.js). A long wall is cut into pieces, each drawn plainly from further off.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, smoothstep } from '../../core/math.js';
import { CANYONLANDS_LIE } from '../canyonlands.js';
import { rockMaterial } from '../rocks.js';
import { terrainHeight } from '../terrain.js';
import { piecesOf, slotSlices, wallLine, wallSlices } from './canyonlands-rock.js';

const { middle, floor, edges, buttes, tops, shelf, wash, slotEnds, bowl } = CANYONLANDS_LIE;

/** How long the pieces are that a wall is cut into, and from how far off one is drawn plainly, in metres. */
const PIECE = 92;
const NEAR = 170;
/** From how far off two pieces are drawn as one: by then both are plain. */
const TOGETHER = 340;
/** The same for a butte, which is looked at from all round. */
const BUTTE_NEAR = 380;

/** How high the ground lies over the basin's floor at [x, z] from the land's middle. */
export const lies = (x, z) => terrainHeight(x + middle.x, z + middle.z) - floor;

/** A group whose places are given from the land's middle and its floor, as the lines of the rock are. */
export function fromMiddle(group) {
  const own = new THREE.Group();
  own.position.set(middle.x, floor, middle.z);
  group.add(own);
  return own;
}

const meshOf = (geometry, material = rockMaterial) => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};

/** `geometry` near by and `plain` further off than `far`, both about a middle of their own that is put at `at`. */
export function eitherShape(geometry, plain, at, far, material) {
  const shown = new THREE.LOD().addLevel(meshOf(geometry, material), 0).addLevel(meshOf(plain, material), far);
  shown.position.copy(at);
  return shown;
}

/**
 * What a car bumps into along a wall: a row of straight pieces along where its foot comes out of the
 * ground. `line` is its line and `toe` as wallSlices gives it.
 */
function* solidFoot(line, toe, obstacles) {
  const RADIUS = 0.8;
  const points = [];
  const steps = Math.max(2, Math.round(line.length / 4.5));
  for (let k = 0; k <= steps; k++) {
    const s = (k / steps) * line.length;
    const [x, z, ox, oz] = line.at(s);
    let out = 15;
    for (; out > -5; out -= 0.4) if (toe(s, lies(x + ox * out, z + oz * out) + 0.6) >= out) break;
    // Where the ground comes up to its top there is nothing to run into.
    const there = lies(x + ox * out, z + oz * out);
    points.push(
      out > -5 && there < lies(x - ox * 12, z - oz * 12) - 1
        ? [x + ox * (out - RADIUS), z + oz * (out - RADIUS)]
        : null,
    );
    if (k % 12 === 11) yield 'feet';
  }
  for (let k = 0; k < steps; k++) {
    const [a, b] = [points[k], points[k + 1]];
    if (!a || !b) continue;
    obstacles.push({
      ax: a[0] + middle.x,
      az: a[1] + middle.z,
      bx: b[0] + middle.x,
      bz: b[1] + middle.z,
      radius: RADIUS,
    });
  }
}

/** Builds one wall along `line`, cut into pieces, into `group`. */
function* raise(group, obstacles, { line, ...spec }) {
  const way = wallLine(line);
  const count = Math.max(1, Math.round(way.length / PIECE));
  const cuts = Array.from({ length: count - 1 }, (_, k) => ((k + 1) * way.length) / count);
  const all = { line, cuts, behind: lies, ground: lies, ...spec };
  const near = yield* wallSlices(all);
  yield* solidFoot(way, near.userData.toe, obstacles);
  const shapes = piecesOf(near);
  yield 'pieces';
  const plain = piecesOf(yield* wallSlices({ ...all, plain: true }));
  yield 'pieces';
  const each = shapes.map(({ geometry, middle: at }, k) => {
    const { geometry: other, middle: own } = plain[k];
    other.translate(own.x - at.x, own.y - at.y, own.z - at.z);
    other.computeBoundingSphere();
    return eitherShape(geometry, other, at, NEAR);
  });
  for (let k = 0; k < each.length; k += 2) group.add(each[k + 1] ? asOne(each[k], each[k + 1]) : each[k]);
}

/** Two of a wall's pieces (see eitherShape), which from far off are one. */
function asOne(...pieces) {
  const at = pieces[0].position.clone().lerp(pieces[1].position, 0.5);
  const near = new THREE.Group();
  const plain = pieces.map(piece => {
    piece.position.sub(at);
    near.add(piece);
    const { x, y, z } = piece.position;
    return piece.levels[1].object.geometry.clone().translate(x, y, z);
  });
  const shown = new THREE.LOD().addLevel(near, 0).addLevel(meshOf(mergeGeometries(plain)), TOGETHER);
  shown.position.copy(at);
  return shown;
}

/** The wall on the upper side of the shelf road, from where the road leaves the rim to round its first hairpin. */
export const overShelf = (() => {
  const { path } = shelf;
  const from = path.nearest(middle.x + 66, middle.z - 285).s;
  const to = path.nearest(middle.x + 231, middle.z - 252).s + 3;
  const line = [];
  for (let s = from; s <= to; s += 6) {
    const { x, z, dx, dz } = path.at(s);
    line.push([x + dz * 8 - middle.x, z - dx * 8 - middle.z]);
  }
  return line;
})();

/** The rim from the slot to under the view, and the hollow in it with the village. */
export const rimLine = [[-208, -210], ...edges.rim.slice(2)];
const ALCOVE = { at: 62, wide: 36, low: 16, high: 29, deep: 12.5 };
/** The middle of the hollow's edge, [x, z, outX, outZ], and how high its floor is. */
export const alcove = { edge: wallLine(rimLine).at(ALCOVE.at), floor: ALCOVE.low };

/** The walls round the basin. */
export function* wallsSlices(group, obstacles) {
  const own = fromMiddle(group);
  const { north, terrace, south } = tops;
  const brink = add => (x, z) => north(x, z) + add;
  yield* raise(own, obstacles, {
    line: [...edges.west.slice(0, 3), [-284, -129]],
    tops: brink(0.8),
    seed: 11,
    back: 9,
  });
  yield* raise(own, obstacles, { line: rimLine, tops: brink(0.8), seed: 3, back: 9, alcoves: [ALCOVE] });
  // Over and under the shelf road they stand close by it, sheer, with nothing lying at their feet.
  const close = { talus: 0, ledge: 0.55, rubble: 0, bays: 0.7, round: 0.18, wide: 4.4 };
  yield* raise(own, obstacles, { line: edges.shelf, tops: brink(0.4), seed: 5, from: 15, back: 8, ...close });
  yield* raise(own, obstacles, { line: overShelf, seed: 7, from: 32, back: 12, ...close });
  yield* raise(own, obstacles, {
    line: edges.terrace,
    tops: (x, z) => Math.min(terrace(x, z) + 0.4, 27),
    seed: 9,
    back: 10,
    ...close,
  });
  yield* raise(own, obstacles, { line: edges.east, seed: 13, back: 9 });
  yield* raise(own, obstacles, { line: edges.south, tops: (x, z) => south(x, z) + 0.8, seed: 17, back: 9 });
}

/** The three buttes out in the basin. */
export function* buttesSlices(group, obstacles) {
  const own = fromMiddle(group);
  for (const [k, { line, top }] of buttes.entries()) {
    const spec = {
      line,
      closed: true,
      top,
      ground: lies,
      round: 0.1,
      bays: 2.6,
      steps: 4,
      crown: 1,
      rubble: 0.8,
      seed: 23 + k * 6,
      wide: 4.8,
    };
    const near = yield* wallSlices(spec);
    yield* solidFoot(wallLine(line, true), near.userData.toe, obstacles);
    const plain = yield* wallSlices({ ...spec, plain: true });
    const at = near.boundingSphere.center.clone();
    near.translate(-at.x, -at.y, -at.z);
    plain.translate(-at.x, -at.y, -at.z);
    yield 'butte';
    own.add(eitherShape(near, plain, at, BUTTE_NEAR));
  }
}

// --- The slot ----------------------------------------------------------------------------------------

/**
 * The rock inside the slot: the sun hardly gets down there, but it is thrown from one side to the other all the way down, so
 * the rock is lit in its own colour, the more so the brighter it is.
 */
export const slotMaterial = new THREE.MeshLambertMaterial({
  vertexColors: true,
  emissive: '#ffffff',
  emissiveIntensity: 0,
});
slotMaterial.onBeforeCompile = shader => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float inside;\nvarying float vInside;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInside = inside;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vInside;')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb * vColor.rgb * vInside;');
};
/** How strongly it glows at midday. */
const GLOW = 0.62;

/** Half the breadth of the slot between its sides. */
const SLOT_HALF = 5.3;
const SLOT_HIGH = 28;
/** The sides of the slot, each a line with its rock on the left: up its western side and half round the bowl, and round the other half and down. */
export const slotSides = (() => {
  const side = turn => {
    const points = [];
    for (let s = slotEnds + 3; s > bowl[2] + 1; s -= 7) {
      const { x, z, dx, dz } = wash.path.at(s);
      points.push([x - middle.x - turn * dz * SLOT_HALF, z - middle.z + turn * dx * SLOT_HALF]);
    }
    return points;
  };
  const [bx, bz, reach] = bowl;
  const { x, z } = wash.path.at(reach + 2);
  const comes = Math.atan2(z - middle.z - bz, x - middle.x - bx);
  const gap = 0.42;
  const arc = (from, to) =>
    Array.from({ length: 9 }, (_, k) => {
      const a = from + ((to - from) * k) / 8;
      return [bx + Math.cos(a) * (reach + 0.6), bz + Math.sin(a) * (reach + 0.6)];
    });
  const far = comes + Math.PI;
  return [
    [[-292, -121], [-266, -138], [-250, -152], ...side(1), ...arc(comes + gap, far + 0.12)],
    [...arc(far - 0.12, comes + Math.PI * 2 - gap), ...side(-1).reverse(), [-226, -178], [-216, -200], [-202, -219]],
  ];
})();

export function* slotRock(group, obstacles) {
  const own = fromMiddle(group);
  const along = (x, z) => wash.path.nearest(x + middle.x, z + middle.z).s;
  // The top of one side never reaches out over the slot again where it bends.
  const behind = (x, z) =>
    wash.path.nearest(x + middle.x, z + middle.z).distance < SLOT_HALF + 1.5 ? SLOT_HIGH : lies(x, z);
  // It glows inside; out in the open, and on top of it, it is rock as any other.
  const inner = (x, z) => {
    const { s, distance } = wash.path.nearest(x + middle.x, z + middle.z);
    if (Math.hypot(x - bowl[0], z - bowl[1]) < bowl[2] + 5) return 1;
    return (
      (1 - smoothstep(distance, SLOT_HALF + 3.5, SLOT_HALF + 7)) * (1 - smoothstep(s, slotEnds - 38, slotEnds + 4))
    );
  };
  const lit = geometry => {
    const { array, count } = geometry.attributes.position;
    const { array: facing } = geometry.attributes.normal;
    const inside = new Float32Array(count);
    for (let i = 0; i < count; i++)
      inside[i] = inner(array[i * 3], array[i * 3 + 2]) * (1 - smoothstep(facing[i * 3 + 1], 0.6, 0.9));
    geometry.setAttribute('inside', new THREE.BufferAttribute(inside, 1));
    return geometry;
  };
  // Its two sides are drawn as one: where one of them is in sight the other nearly always is.
  const [nears, plains] = [[], []];
  for (const [k, line] of slotSides.entries()) {
    const spec = {
      line,
      along,
      behind,
      inner,
      facing: k ? -1 : 1,
      top: SLOT_HIGH,
      foot: -2,
      back: 26,
      swell: 1.35,
      lean: 3.5,
      seed: 4,
    };
    nears.push(lit(yield* slotSlices(spec)));
    yield 'slot';
    plains.push(lit(yield* slotSlices({ ...spec, plain: true })));
    yield 'slot';
    const way = wallLine(line);
    const steps = Math.round(way.length / 5);
    for (let i = 0; i < steps; i++) {
      const [ax, az, aox, aoz] = way.at((i / steps) * way.length);
      const [bx, bz, box, boz] = way.at(((i + 1) / steps) * way.length);
      // It bellies out a little here and there: what stops a car stands half way.
      obstacles.push({
        ax: ax + middle.x - aox * 0.6,
        az: az + middle.z - aoz * 0.6,
        bx: bx + middle.x - box * 0.6,
        bz: bz + middle.z - boz * 0.6,
        radius: 1,
      });
    }
    yield 'slot';
  }
  const [near, plain] = [nears, plains].map(sides => mergeGeometries(sides));
  near.computeBoundingSphere();
  const at = near.boundingSphere.center.clone();
  for (const shape of [near, plain]) shape.translate(-at.x, -at.y, -at.z).computeBoundingSphere();
  own.add(eitherShape(near, plain, at, 210, slotMaterial));
  return {
    update(dt, night) {
      slotMaterial.emissiveIntensity = GLOW * (1 - clamp(night, 0, 1));
    },
  };
}
