import * as THREE from 'three';

/**
 * A smooth path over the ground plane, resampled at even spacing so that
 * positions can be addressed by distance travelled (`s`). Used for the trail,
 * the creek and the campsite spur.
 */
export function createPath(points, { closed = false, spacing = 1 } = {}) {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    closed,
    'centripetal',
  );
  const length = curve.getLength();
  const count = Math.max(2, Math.round(length / spacing));
  const step = length / count;
  const tangent = new THREE.Vector3();

  const samples = curve.getSpacedPoints(count).map((point, i) => {
    curve.getTangentAt(Math.min(i / count, 1), tangent);
    const norm = Math.hypot(tangent.x, tangent.z) || 1;
    return { x: point.x, z: point.z, dx: tangent.x / norm, dz: tangent.z / norm, s: i * step };
  });
  // A closed curve repeats its first point at the end.
  if (closed) samples.pop();

  function wrap(s) {
    return closed ? ((s % length) + length) % length : THREE.MathUtils.clamp(s, 0, length);
  }

  /** Interpolated position and direction at distance `s` along the path. */
  function at(s) {
    const u = wrap(s) / step;
    const i = Math.floor(u);
    const a = samples[closed ? i % samples.length : Math.min(i, samples.length - 1)];
    const b = samples[closed ? (i + 1) % samples.length : Math.min(i + 1, samples.length - 1)];
    const t = u - i;
    const dx = a.dx + (b.dx - a.dx) * t;
    const dz = a.dz + (b.dz - a.dz) * t;
    const norm = Math.hypot(dx, dz) || 1;
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: dx / norm, dz: dz / norm, s: wrap(s) };
  }

  // Samples bucketed into a coarse grid, so nearby lookups stay cheap every frame.
  const BUCKET = 24;
  const buckets = new Map();
  const bucketKey = (bx, bz) => bx * 8192 + bz;
  for (const sample of samples) {
    const key = bucketKey(Math.floor(sample.x / BUCKET), Math.floor(sample.z / BUCKET));
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(sample);
  }
  // Where each bucket's samples are, x then z. While the world is laid out, isNear() is asked of
  // hundreds of thousands of points, and plain numbers side by side are quicker to go through.
  const spots = new Map([...buckets].map(([key, list]) => [key, Float64Array.from(list.flatMap(p => [p.x, p.z]))]));

  // Where the samples are again, in the order they come along the path, and the box round every
  // STRETCH of them: far from the path only the stretches that can hold the closest are gone through.
  const STRETCH = 32;
  const line = Float64Array.from(samples.flatMap(p => [p.x, p.z]));
  const stretches = new Float64Array(Math.ceil(samples.length / STRETCH) * 4);
  for (let n = 0; n < stretches.length; n += 4) {
    stretches.set([Infinity, -Infinity, Infinity, -Infinity], n);
    for (let i = (n / 4) * STRETCH; i < Math.min(samples.length, (n / 4 + 1) * STRETCH); i++) {
      const { x, z } = samples[i];
      stretches[n] = Math.min(stretches[n], x);
      stretches[n + 1] = Math.max(stretches[n + 1], x);
      stretches[n + 2] = Math.min(stretches[n + 2], z);
      stretches[n + 3] = Math.max(stretches[n + 3], z);
    }
  }

  /** The first of the samples that lie closest to a point, wherever it is. */
  function closest(x, z) {
    // It is no further off than the middle of any stretch is.
    let limit = Infinity;
    for (let i = STRETCH >> 1; i < samples.length; i += STRETCH) {
      const distance = (x - line[i * 2]) ** 2 + (z - line[i * 2 + 1]) ** 2;
      if (distance < limit) limit = distance;
    }
    let best = null;
    let bestDistance = Infinity;
    for (let n = 0; n < stretches.length; n += 4) {
      const dx = Math.max(stretches[n] - x, 0, x - stretches[n + 1]);
      const dz = Math.max(stretches[n + 2] - z, 0, z - stretches[n + 3]);
      const apart = dx ** 2 + dz ** 2;
      if (apart > limit || apart >= bestDistance) continue;
      const end = Math.min(samples.length, (n / 4 + 1) * STRETCH);
      for (let i = (n / 4) * STRETCH; i < end; i++) {
        const distance = (x - line[i * 2]) ** 2 + (z - line[i * 2 + 1]) ** 2;
        if (distance < bestDistance) {
          bestDistance = distance;
          best = samples[i];
        }
      }
    }
    return best;
  }

  /**
   * Closest sample to a point. `side` is positive to the right of the
   * direction of travel. Exact within one bucket of the path, and out of reach of its buckets.
   */
  function nearest(x, z) {
    let best = null;
    let bestDistance = Infinity;
    const bx = Math.floor(x / BUCKET);
    const bz = Math.floor(z / BUCKET);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        const bucket = buckets.get(bucketKey(bx + i, bz + j));
        if (!bucket) continue;
        for (const sample of bucket) {
          const distance = (x - sample.x) ** 2 + (z - sample.z) ** 2;
          if (distance < bestDistance) {
            bestDistance = distance;
            best = sample;
          }
        }
      }
    }
    best ??= closest(x, z) ?? samples[0];
    const side = (x - best.x) * -best.dz + (z - best.z) * best.dx;
    return { sample: best, s: best.s, distance: Math.sqrt((x - best.x) ** 2 + (z - best.z) ** 2), side };
  }

  // The path's extent, so points far from all of it are turned away at once.
  const box = samples.reduce(
    (b, p) => ({ x0: Math.min(b.x0, p.x), x1: Math.max(b.x1, p.x), z0: Math.min(b.z0, p.z), z1: Math.max(b.z1, p.z) }),
    { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity },
  );

  /** True if the path passes within `distance` of a point. Quick, but only for distances up to 24 m. */
  function isNear(x, z, distance) {
    if (x < box.x0 - distance || x > box.x1 + distance || z < box.z0 - distance || z > box.z1 + distance) return false;
    const bx = Math.floor(x / BUCKET);
    const bz = Math.floor(z / BUCKET);
    const limit = distance * distance;
    // Only the buckets that reach within `distance` of the point, and no further than the next ones.
    const i1 = Math.min(bx + 1, Math.floor((x + distance) / BUCKET));
    const j1 = Math.min(bz + 1, Math.floor((z + distance) / BUCKET));
    for (let i = Math.max(bx - 1, Math.floor((x - distance) / BUCKET)); i <= i1; i++) {
      for (let j = Math.max(bz - 1, Math.floor((z - distance) / BUCKET)); j <= j1; j++) {
        const spot = spots.get(bucketKey(i, j));
        if (!spot) continue;
        for (let k = 0; k < spot.length; k += 2) {
          const dx = x - spot[k];
          const dz = z - spot[k + 1];
          if (dx * dx + dz * dz < limit) return true;
        }
      }
    }
    return false;
  }

  /** World position at distance `along` the path and `side` metres to its right. */
  function offset(along, side = 0) {
    const p = at(along);
    return { x: p.x - p.dz * side, z: p.z + p.dx * side, dx: p.dx, dz: p.dz };
  }

  /** How far apart two distances along the path are, the short way round a closed one. */
  function apart(a, b) {
    return closed ? Math.abs(wrap(a - b + length / 2) - length / 2) : Math.abs(a - b);
  }

  return { closed, length, spacing: step, samples, box, at, nearest, isNear, offset, wrap, apart };
}

/** Heading (rotation about +Y) of something facing along direction (dx, dz). */
export const headingOf = (dx, dz) => Math.atan2(-dx, -dz);
