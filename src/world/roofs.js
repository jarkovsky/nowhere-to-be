// The roofs a car can drive under: the tunnels, the hall in the mountain, the roofed bridge, the
// hangar and the like. Each place with one describes its roof where it is built and hands it back
// with its occluders (see landmarks/index.js), and the camera reads them (see core/camera.js) to
// keep under them and look along the way ahead rather than down on the car from inside the rock.
//
// A roof is { x, z, reach, read(x, z, out) }: it lies within `reach` metres of (x, z), and `read`
// sets `out.height` to the height of its underside (world Y) over the nearest point of it to
// (x, z), `out.floor` to the height of the floor under that point, and `out.outside` to how far
// that point is from (x, z): 0 for a point under it. Where something hangs from a roof, such as a
// row of lamps along the crown of a bore, the roof is as low as the bottom of it. The helpers
// below make the usual shapes.

/**
 * An arch's height above the floor `u` metres across from its middle: walls `spring` high and a
 * round top `radius` across. Out towards the walls, where the round top falls more than a metre in
 * a metre, it is taken down to them in a straight line a little under it instead, so the height
 * read never changes faster than a metre in a metre across; beyond the walls it is as high as they are.
 */
export const archAt = (radius, spring) => {
  const steep = radius / Math.SQRT2;
  return u => {
    const out = Math.abs(u);
    return spring + (out < steep ? Math.sqrt(radius * radius - u * u) : Math.max(0, steep * 2 - out));
  };
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** How many of a roof's points along its path are passed over at a time in finding the nearest. */
const STRIDE = 8;

/**
 * A roof along a stretch of `path` from `from` to `to` (metres along it), reaching `half` metres
 * either side of it. `floor(s)` is the height of the floor `s` along the path, and `height(u)` how
 * high the roof is over it `u` metres to the right of the middle.
 */
export function roofAlong(path, { from, to, half, floor, height }) {
  // The middle every metre, each with the floor's height there, so a point is found on it quickly.
  // Past the ends of a path that isn't a loop, it runs on straight.
  const count = Math.max(2, Math.ceil(to - from));
  const points = Array.from({ length: count + 1 }, (_, i) => {
    const s = from + ((to - from) * i) / count;
    const on = path.closed ? s : clamp(s, 0, path.length);
    const p = path.at(on);
    return { x: p.x + p.dx * (s - on), z: p.z + p.dz * (s - on), dx: p.dx, dz: p.dz, s, floor: floor(s) };
  });
  const middle = points[Math.floor(count / 2)];
  const reach = Math.max(...points.map(p => Math.hypot(p.x - middle.x, p.z - middle.z))) + half + 1;
  return {
    x: middle.x,
    z: middle.z,
    reach,
    read(x, z, out) {
      // The nearest of every eighth point first, then the nearest of those about it.
      let best = 0;
      let bestDistance = Infinity;
      const nearest = (from, to, stride) => {
        for (let i = Math.max(0, from); i <= Math.min(points.length - 1, to); i += stride) {
          const distance = (x - points[i].x) ** 2 + (z - points[i].z) ** 2;
          if (distance < bestDistance) {
            bestDistance = distance;
            best = i;
          }
        }
      };
      nearest(0, points.length - 1, STRIDE);
      nearest(points.length - 1, points.length - 1, 1);
      nearest(best - STRIDE, best + STRIDE, 1);
      // Measured along the path and across it from the nearest point, so the roof's ends and sides are where they are.
      const p = points[best];
      const along = (x - p.x) * p.dx + (z - p.z) * p.dz;
      const across = (x - p.x) * -p.dz + (z - p.z) * p.dx;
      const s = clamp(p.s + along, from, to);
      const next = points[clamp(along > 0 ? best + 1 : best - 1, 0, points.length - 1)];
      const t = next === p ? 0 : Math.min(1, Math.abs(s - p.s) / Math.abs(next.s - p.s));
      out.floor = p.floor + (next.floor - p.floor) * t;
      out.height = out.floor + height(clamp(across, -half, half));
      out.outside = Math.hypot(p.s + along - s, Math.max(0, Math.abs(across) - half));
      return out;
    },
  };
}

/**
 * A roof over a box `halfX` by `halfZ` metres either side of (x, z), turned by `rotation` (as an
 * obstacle's box is), over a floor at the height `floor`. `height(lx, lz)` is the world height of
 * its underside at a point in the box's own frame.
 */
export function roofOverBox({ x, z, halfX, halfZ, rotation = 0, floor, height }) {
  const [cos, sin] = [Math.cos(rotation), Math.sin(rotation)];
  return {
    x,
    z,
    reach: Math.hypot(halfX, halfZ) + 1,
    read(px, pz, out) {
      const [dx, dz] = [px - x, pz - z];
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      const [qx, qz] = [clamp(lx, -halfX, halfX), clamp(lz, -halfZ, halfZ)];
      out.height = height(qx, qz);
      out.floor = floor;
      out.outside = Math.hypot(lx - qx, lz - qz);
      return out;
    },
  };
}

/**
 * A roof over a disc `radius` across round (x, z), such as a domed hall, over a floor at the height
 * `floor`: `height(r)` is its world height `r` metres out.
 */
export function roofOverDisc({ x, z, radius, floor, height }) {
  return {
    x,
    z,
    reach: radius + 1,
    read(px, pz, out) {
      const r = Math.hypot(px - x, pz - z);
      out.height = height(Math.min(r, radius));
      out.floor = floor;
      out.outside = Math.max(0, r - radius);
      return out;
    },
  };
}

/** The roofs in `list`, to be read by the camera. */
export function createRoofs(list = []) {
  const reading = { height: Infinity, floor: 0, outside: 0 };
  return {
    list,
    /** The height of the lowest roof over (x, z), or Infinity where none covers it. */
    at(x, z) {
      let low = Infinity;
      for (const roof of list) {
        if ((x - roof.x) ** 2 + (z - roof.z) ** 2 > roof.reach * roof.reach) continue;
        roof.read(x, z, reading);
        if (reading.outside === 0 && reading.height < low) low = reading.height;
      }
      return low;
    },
    /** Calls `visit(height, outside, floor)` with the reading of each roof whose nearest point is less than `within` metres from (x, z). */
    around(x, z, within, visit) {
      for (const roof of list) {
        if ((x - roof.x) ** 2 + (z - roof.z) ** 2 > (roof.reach + within) ** 2) continue;
        roof.read(x, z, reading);
        if (reading.outside < within) visit(reading.height, reading.outside, reading.floor);
      }
    },
    /** True if any roof comes within `pad` metres of the line from (ax, az) to (bx, bz). */
    near(ax, az, bx, bz, pad = 0) {
      const [ux, uz] = [bx - ax, bz - az];
      const length2 = ux * ux + uz * uz || 1;
      for (const roof of list) {
        const t = clamp(((roof.x - ax) * ux + (roof.z - az) * uz) / length2, 0, 1);
        const distance = Math.hypot(ax + ux * t - roof.x, az + uz * t - roof.z);
        if (distance < roof.reach + pad) return true;
      }
      return false;
    },
  };
}
