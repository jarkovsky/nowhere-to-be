// How far apart solid things are, for the tests of the foothills' village: circles, capsules and
// boxes (as collision.js has them), where rockplan.js knows only the first two.
import { segmentDistance } from '../src/core/math.js';

/** How far (x, z) is inside the solid `o` (negative) or outside it (positive), edge to point. */
export function distanceTo(o, x, z) {
  if ('halfX' in o) {
    const [cos, sin] = [Math.cos(o.rotation), Math.sin(o.rotation)];
    const [dx, dz] = [x - o.x, z - o.z];
    const [lx, lz] = [dx * cos - dz * sin, dx * sin + dz * cos];
    const [qx, qz] = [Math.abs(lx) - o.halfX, Math.abs(lz) - o.halfZ];
    return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - o.radius;
  }
  if ('ax' in o) return segmentDistance(x, z, o.ax, o.az, o.bx, o.bz).distance - o.radius;
  return Math.hypot(x - o.x, z - o.z) - o.radius;
}

/** Points along a solid's middle line, or round its box, every half metre or so. */
function skeleton(o) {
  if ('halfX' in o) {
    const [cos, sin] = [Math.cos(o.rotation), Math.sin(o.rotation)];
    const points = [];
    const walk = (x0, z0, x1, z1) => {
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.5));
      for (let k = 0; k <= n; k++) {
        const [lx, lz] = [x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n];
        points.push([o.x + lx * cos + lz * sin, o.z - lx * sin + lz * cos]);
      }
    };
    walk(-o.halfX, -o.halfZ, o.halfX, -o.halfZ);
    walk(o.halfX, -o.halfZ, o.halfX, o.halfZ);
    walk(o.halfX, o.halfZ, -o.halfX, o.halfZ);
    walk(-o.halfX, o.halfZ, -o.halfX, -o.halfZ);
    return { points, radius: o.radius };
  }
  if ('ax' in o) {
    const n = Math.max(1, Math.ceil(Math.hypot(o.bx - o.ax, o.bz - o.az) / 0.5));
    return {
      points: Array.from({ length: n + 1 }, (_, k) => [o.ax + ((o.bx - o.ax) * k) / n, o.az + ((o.bz - o.az) * k) / n]),
      radius: o.radius,
    };
  }
  return { points: [[o.x, o.z]], radius: o.radius };
}

/** The gap between the edges of two solids (negative where they overlap), and a point on each where they are nearest. */
export function between(a, b) {
  let best = { gap: Infinity };
  for (const [from, to] of [
    [a, b],
    [b, a],
  ]) {
    const { points, radius } = skeleton(from);
    const others = skeleton(to).points;
    for (const point of points) {
      const gap = distanceTo(to, ...point) - radius;
      if (gap >= best.gap) continue;
      const nearest = others.reduce((m, q) =>
        Math.hypot(q[0] - point[0], q[1] - point[1]) < Math.hypot(m[0] - point[0], m[1] - point[1]) ? q : m,
      );
      best = from === a ? { gap, p: point, q: nearest } : { gap, p: nearest, q: point };
    }
  }
  return best;
}

/**
 * True if a car could drive into the gap between `a` and `b`: it is between `slit` and `wide`
 * metres, and no third solid of `others` stands across the line between where they are nearest,
 * which would close the gap off from the open ground.
 */
export function trapsBetween(a, b, others, { slit = 1, wide = 5.7 } = {}) {
  const near = between(a, b);
  if (!(near.gap > slit && near.gap < wide)) return false;
  const steps = 12;
  return !others.some(c => {
    for (let k = 0; k <= steps; k++) {
      const [px, pz] = [
        near.p[0] + ((near.q[0] - near.p[0]) * k) / steps,
        near.p[1] + ((near.q[1] - near.p[1]) * k) / steps,
      ];
      if (distanceTo(c, px, pz) < 0) return true;
    }
    return false;
  });
}
