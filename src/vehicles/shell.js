// The shell of a car's body, for the ones shaped like the real thing: flat faces given once for the
// right-hand half and mirrored, in named patches. Whatever lies on it (the windows, the grille, the
// lamps, the seams, a livery) is a polygon drawn as seen from the side, the front, the back or
// above, and laid over the patch it is on, so it follows the body's creases and stops at its edges.
import * as THREE from 'three';
import { prism } from '../world/build.js';

/** How far apart what lies on the body is stacked: the livery and the glass on it, then the plastic and the lamps, and so on. */
export const LAYER = 0.005;

/** How each patch is looked at: the two axes a polygon on it is drawn along, and the way it faces. */
export const VIEWS = {
  side: { u: 2, v: 1, out: [1, 0, 0] },
  front: { u: 0, v: 1, out: [0, 0, -1] },
  back: { u: 0, v: 1, out: [0, 0, 1] },
  top: { u: 0, v: 2, out: [0, 1, 0] },
};

export const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * Patches to build a shell from, each named with the view (see VIEWS) it is looked at from: `face`
 * and `quad` add a face to one by its corners, in any order round it.
 */
export function createPatches(views) {
  const patches = Object.fromEntries(
    Object.entries(views).map(([name, view]) => [name, { view: VIEWS[view], faces: [] }]),
  );
  const face = (name, a, b, c) => {
    const { view, faces } = patches[name];
    const normal = cross(minus(b, a), minus(c, a));
    if (Math.hypot(...normal) < 1e-9) return;
    faces.push(dot(normal, view.out) >= 0 ? [a, b, c] : [a, c, b]);
  };
  const quad = (name, a, b, c, d) => {
    face(name, a, b, c);
    face(name, a, c, d);
  };
  return { patches, face, quad };
}

/** What of the polygon `points` lies in the triangle `corners` (both in two dimensions). */
function within(points, corners) {
  const area = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const way = Math.sign(area(...corners));
  let out = points;
  for (let k = 0; k < 3 && out.length; k++) {
    const [a, b] = [corners[k], corners[(k + 1) % 3]];
    const input = out;
    out = [];
    input.forEach((p, i) => {
      const q = input.at(i - 1);
      const [at, before] = [area(a, b, p) * way, area(a, b, q) * way];
      if (at >= 0 !== before >= 0) {
        const t = before / (before - at);
        out.push([q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t]);
      }
      if (at >= 0) out.push(p);
    });
  }
  return out.filter((p, i) => {
    const q = out.at(i - 1);
    return out.length > 2 && Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-5;
  });
}

/** The triangles, as corners, of a right-hand half and its mirror image. */
export const mirrored = corners => {
  const points = [...corners];
  for (let i = 0; i < corners.length; i += 3) {
    for (const [x, y, z] of [corners[i], corners[i + 2], corners[i + 1]]) points.push([-x, y, z]);
  }
  return points;
};

/**
 * The corners of the triangles that `points` makes laid over a patch, standing `lift` out from it:
 * the way the patch faces, or at the corners in `ways` (a Map) the way given there.
 */
function laid({ view, faces }, points, lift, ways) {
  const { u, v, out } = view;
  const corners = [];
  for (const face of faces) {
    const lean = face.map(p => ways.get(p) ?? out);
    const flat = face.map(p => [p[u], p[v]]);
    const [a, b, c] = flat;
    const whole = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(whole) < 1e-9) continue;
    const piece = within(points, flat);
    if (piece.length < 3) continue;
    const solid = piece.map(p => {
      const s = ((p[0] - a[0]) * (c[1] - a[1]) - (p[1] - a[1]) * (c[0] - a[0])) / whole;
      const t = ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / whole;
      const mix = (from, k) => from[0][k] + s * (from[1][k] - from[0][k]) + t * (from[2][k] - from[0][k]);
      return [0, 1, 2].map(k => mix(face, k) + lift * mix(lean, k));
    });
    const triangles = THREE.ShapeUtils.triangulateShape(
      piece.map(([x, y]) => new THREE.Vector2(x, y)),
      [],
    );
    for (const [i, j, k] of triangles) {
      const normal = cross(minus(solid[j], solid[i]), minus(solid[k], solid[i]));
      if (Math.hypot(...normal) < 1e-8) continue;
      corners.push(solid[i], ...(dot(normal, out) >= 0 ? [solid[j], solid[k]] : [solid[k], solid[j]]));
    }
  }
  return corners;
}

/** A box from [u0, v0] to [u1, v1] as a polygon. */
export const block = (u0, v0, u1, v1) => [
  [u0, v0],
  [u1, v0],
  [u1, v1],
  [u0, v1],
];

/** A strip `width` wide along the line through `points`, as four-cornered polygons. */
export function strips(points, width) {
  return points.slice(1).map((b, i) => {
    const a = points[i];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [nx, ny] = [(-(b[1] - a[1]) / length) * (width / 2), ((b[0] - a[0]) / length) * (width / 2)];
    return [
      [a[0] + nx, a[1] + ny],
      [b[0] + nx, b[1] + ny],
      [b[0] - nx, b[1] - ny],
      [a[0] - nx, a[1] - ny],
    ];
  });
}

/** A name for a point, the same for points in one place. */
const place = p => p.map(v => Math.round(v * 1e5) + 0).join();

/**
 * The triangles of `corners`, with any of the points `all` that lies along one of their edges made
 * a corner of theirs too, so that triangles built apart meet edge to edge with no slits.
 */
function mended(corners, all = corners) {
  const points = [...new Map(all.map(p => [place(p), p])).values()];
  const out = [];
  for (let i = 0; i < corners.length; i += 3) {
    const outline = [];
    for (let k = 0; k < 3; k++) {
      const [a, b] = [corners[i + k], corners[i + ((k + 1) % 3)]];
      const way = minus(b, a);
      const length = dot(way, way);
      const between = points
        .map(p => ({ p, t: dot(minus(p, a), way) / length }))
        .filter(({ p, t }) => {
          if (t < 1e-4 || t > 1 - 1e-4) return false;
          return Math.hypot(...minus(p, a).map((v, n) => v - t * way[n])) < 1e-5;
        })
        .sort((f, g) => f.t - g.t);
      outline.push(a, ...between.map(({ p }) => p));
    }
    if (outline.length === 3) out.push(...outline);
    // Fanned from the middle, which no edge passes through.
    else {
      const middle = [0, 1, 2].map(k => (corners[i][k] + corners[i + 1][k] + corners[i + 2][k]) / 3);
      outline.forEach((p, n) => out.push(middle, p, outline[(n + 1) % outline.length]));
    }
  }
  return out;
}

/**
 * A shell of `patches` (see createPatches), one of them called `side`; `ways`, a Map, has the
 * corners where what is laid over it stands out another way than its patch faces.
 */
export function createShell(patches, ways = new Map()) {
  const lay = (name, points, lift) => laid(patches[name], points, lift, ways);
  return {
    /**
     * Polygons laid over the body, on both sides, as one geometry: each [patch, points, lift], the
     * points [z, y] on a patch looked at from the side, [x, y] from the front or the back and [x, z]
     * from above, for the right-hand half. `lift` is how far they stand out from it.
     */
    on: (...pieces) => prism(mirrored(pieces.flatMap(([name, points, lift = LAYER]) => lay(name, points, lift)))),
    /** How far out to the side the body reaches at [z, y]. */
    sideAt(z, y) {
      const corners = lay('side', block(z - 0.004, y - 0.004, z + 0.004, y + 0.004), 0);
      return Math.max(...corners.map(([x]) => x));
    },
    closed: options => closed(patches, lay, options),
  };
}

/**
 * The right-hand half of a shell, closed but for the middle: `body`, its sides in upright strips
 * that stop at the arches, and `inside`, the tunnels in from the arches and the floor. `ring` is
 * the foot of the body, from the middle of the front round to the middle of the back, turning onto
 * the side at its point `corner`; each of `arches` is the line of one from behind its wheel to in
 * front (see archway), down to `sill`; and the walls at the back of them are `depth` out.
 */
function closed(patches, lay, { ring, corner, arches: lines, sill, depth }) {
  const arches = lines.map(line => line.toReversed());
  const spans = arches.map(arch => [arch[0][0], arch.at(-1)[0]]);
  const foot = [[-3, sill], ...arches.flat(), [3, sill]];
  const everywhere = block(-9, -9, 9, 9);
  const body = foot.slice(1).flatMap(([z, y], i) => {
    const [z0, y0] = foot[i];
    if (z - z0 < 1e-6) return [];
    const strip = [
      [z0, 9],
      [z0, y0],
      [z, y],
      [z, 9],
    ];
    return lay('side', strip, 0);
  });
  for (const name of Object.keys(patches)) if (name !== 'side') body.push(...lay(name, everywhere, 0));

  // The edges of the sides along the arches, and a wall in from each to the back of the arch.
  const inside = [];
  const edges = new Map();
  const whole = mended(body);
  for (let i = 0; i < whole.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const [a, b] = [whole[i + k], whole[i + ((k + 1) % 3)]];
      const [there, back] = [`${place(a)}|${place(b)}`, `${place(b)}|${place(a)}`];
      if (edges.has(back)) edges.delete(back);
      else edges.set(there, [a, b]);
    }
  }
  const inArch = ([x, , z]) => x > depth && spans.some(([from, to]) => z > from - 1e-4 && z < to + 1e-4);
  const deep = ([, y, z]) => [depth, y, z];
  for (const [a, b] of edges.values()) {
    if (!inArch(a) || !inArch(b)) continue;
    inside.push(b, a, deep(a), b, deep(a), deep(b));
  }
  for (const arch of arches) {
    const triangles = THREE.ShapeUtils.triangulateShape(
      arch.map(([u, v]) => new THREE.Vector2(u, v)),
      [],
    );
    for (const face of triangles) {
      const [a, b, c] = face.map(i => [depth, arch[i][1], arch[i][0]]);
      inside.push(a, ...(cross(minus(b, a), minus(c, a))[0] >= 0 ? [b, c] : [c, b]));
    }
  }

  // The floor, seen only from below: the full width between the arches and narrower through them.
  /** The foot of the body's side at `z`. */
  const rim = z => {
    const i = ring.findIndex((p, k) => k > corner && p[2] >= z);
    const [a, b] = [ring[i - 1], ring[i]];
    const t = (z - a[2]) / (b[2] - a[2]);
    return a.map((v, k) => v + t * (b[k] - v));
  };
  const slab = ([x0, y0, z0], [x1, y1, z1]) => {
    if (x0) inside.push([0, y0, z0], [x0, y0, z0], [x1, y1, z1]);
    if (x1) inside.push([0, y0, z0], [x1, y1, z1], [0, y1, z1]);
  };
  const stops = [];
  let from = 0;
  for (const [near, far] of spans) {
    const to = ring.findIndex((p, k) => k > corner && p[2] > near);
    stops.push(
      ...ring.slice(from, to),
      rim(near),
      null,
      rim(near).with(0, depth),
      rim(far).with(0, depth),
      null,
      rim(far),
    );
    from = ring.findIndex((p, k) => k > corner && p[2] > far);
  }
  stops.push(...ring.slice(from));
  stops.forEach((p, i) => p && stops[i - 1] && slab(stops[i - 1], p));
  const all = [...body, ...inside];
  return { body: mended(body, all), inside: mended(inside, all) };
}
