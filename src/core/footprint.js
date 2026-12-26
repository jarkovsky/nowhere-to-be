// The car's footprint for bumping into things, as its body is drawn from above: a box as long and
// as wide as it is, its corners rounded. Tried against the circles, capsules and boxes of
// collision.js, it says how far into one the car stands, which way out of it is, and where along
// the car the two touch. A car given only a row of circles (see bodyOf in driving.js) has the
// footprint those make: as wide as they are, its ends round.
import { clamp, smoothstep } from './math.js';

/**
 * No car is narrower than this to bump into, or wider, whatever sticks out of its sides. Nor are
 * its corners sharper than `corner`, however square they are drawn; and the round ends it slides
 * round things with (see ROUND) are no blunter than `nose`, their radius, however wide it is.
 */
const WIDTH = { least: 0.9, most: 1.3, corner: 0.2, nose: 1.15 };
/** Two places where they touch within this of each other, in metres, count as one half way between them. */
const TIE = 0.01;
/** Nearer than this, in metres, is touching without being in. */
const SKIN = 1e-7;
/** Farther round the car's middle line than anything it is tried against, in metres. */
const FAR = 1024;
/**
 * What the car slides round, where its own corner would stop it dead: the last `end` metres of a
 * wall or a rail, a corner of a building, and a trunk, a post or a rock no bigger across than twice
 * `small` (one over twice `big` is as good as a wall).
 */
const ROUND = { end: 0.5, small: 1, big: 2.5 };

/**
 * The footprint of a vehicle reaching `front` metres ahead of its middle and `back` behind it,
 * `half` its width at the most. `plan` (see vehicles/plan.js) says how its body is drawn: `half`
 * its width without what sticks out of it, and how round its corners are (`corner`, their radius).
 * `reach` is how far from its middle its farthest corner can be.
 */
export function footprintOf({ front, back, half }, plan = {}) {
  const wide = clamp(Math.min(half, plan.half ?? half), WIDTH.least, WIDTH.most);
  const corner = clamp(plan.corner ?? 2 * WIDTH.corner, WIDTH.corner, Math.min(wide, (front + back) / 2));
  return { front, back, half: wide, corner, reach: Math.hypot(Math.max(front, back), wide) };
}

/** The footprint a row of circles makes (see bodyOf in driving.js): as wide as they are, round at both ends. */
function ofCircles({ radius, offsets }) {
  const front = offsets[0] + radius;
  const back = radius - offsets[offsets.length - 1];
  return { front, back, half: radius, corner: radius, reach: Math.max(front, back) };
}

// The footprint that goes with each row of circles: the one it was given, or the one the circles make.
const footprints = new WeakMap();

/** Gives the car whose circles are `body` the `footprint` its body is drawn with. */
export function giveFootprint(body, footprint) {
  footprints.set(body, footprint);
  return footprint;
}

/** The footprint of the car whose circles are `body`. */
export function footprintFor(body) {
  return footprints.get(body) ?? giveFootprint(body, ofCircles(body));
}

// The box in the middle of the footprint, the corners' radius in from its edges: from `a0` to `a1`
// ahead of the car's middle and `w` to either side; `mid` is its middle and `hl` half its length.
let a0 = 0;
let a1 = 0;
let w = 0;
let mid = 0;
let hl = 0;
// The widest gap between that box and the obstacle along any one line, and which way along it
// the car is clear (ahead and to the right, in the car's own frame).
let gap = 0;
let gapA = 0;
let gapS = 0;
// The nearest the two come, which way from the obstacle to the box that is, and where along the
// car: the sum of the places as near as that, and how many.
let near = 0;
let nearA = 0;
let nearS = 0;
let alongSum = 0;
let alongCount = 0;
// How far the obstacle goes on to either side of the place tried next, and of the nearest.
let spare = 0;
let nearSpare = 0;

function line(space, a, s) {
  if (space <= gap) return;
  gap = space;
  gapA = a;
  gapS = s;
}

/** Tries a point of the box (qa, qs) against a point of the obstacle (pa, ps). */
function pair(qa, qs, pa, ps) {
  const da = qa - pa;
  const ds = qs - ps;
  const d = Math.hypot(da, ds);
  if (d < near - TIE) {
    alongSum = 0;
    alongCount = 0;
    nearSpare = 0;
  } else if (d > near + TIE) return;
  nearSpare = Math.max(nearSpare, spare);
  if (d < near) {
    near = d;
    nearA = da;
    nearS = ds;
  }
  alongSum += qa;
  alongCount++;
}

/** The point (pa, ps) against the nearest point of the box to it. */
function toBox(pa, ps) {
  spare = 0;
  pair(clamp(pa, a0, a1), clamp(ps, -w, w), pa, ps);
}

/** A corner of the box (qa, qs) against the nearest point to it on the line from (pa, ps) to (ra, rs). */
function toLine(qa, qs, pa, ps, ra, rs) {
  const ea = ra - pa;
  const es = rs - ps;
  const t = clamp(((qa - pa) * ea + (qs - ps) * es) / (ea * ea + es * es), 0, 1);
  spare = Math.min(t, 1 - t) * Math.hypot(ea, es);
  pair(qa, qs, pa + ea * t, ps + es * t);
}

// How the box stands in the obstacle last tried (see `meet`): which way out of it the car goes,
// ahead and to its right, how far, and where along the car they touch. And how much what it
// touches there is something to slide round (see ROUND), from 0 to 1.
let outA = 0;
let outS = 0;
let depth = 0;
let along = 0;
let round = 0;

/**
 * Tries the box, grown by `corner` all round, its car's middle at (x, z) and facing the heading
 * whose sine and cosine are `sin` and `cos`, against `obstacle`. False if they don't touch.
 */
function meet(corner, x, z, sin, cos, obstacle) {
  const reach = corner + (obstacle.radius ?? 0);
  gap = -Infinity;
  near = Infinity;
  alongSum = 0;
  alongCount = 0;
  nearSpare = 0;
  let circle = false;
  if ('halfX' in obstacle) {
    // A box against a box: its middle, and its own two ways, in the car's frame (ahead of the
    // car's middle, and to its right).
    const ba = -(obstacle.x - x) * sin - (obstacle.z - z) * cos;
    const bs = (obstacle.x - x) * cos - (obstacle.z - z) * sin;
    const bcos = Math.cos(obstacle.rotation);
    const bsin = Math.sin(obstacle.rotation);
    const ua = -bcos * sin + bsin * cos;
    const us = bcos * cos + bsin * sin;
    const va = -us;
    const vs = ua;
    const { halfX: hx, halfZ: hz } = obstacle;
    const ea = hx * Math.abs(ua) + hz * Math.abs(va);
    const es = hx * Math.abs(us) + hz * Math.abs(vs);
    line(a0 - (ba + ea), 1, 0);
    line(ba - ea - a1, -1, 0);
    line(-w - (bs + es), 0, 1);
    line(bs - es - w, 0, -1);
    if (gap >= reach) return false;
    const pu = (mid - ba) * ua - bs * us;
    const pv = (mid - ba) * va - bs * vs;
    const su = pu < 0 ? -1 : 1;
    const sv = pv < 0 ? -1 : 1;
    line(Math.abs(pu) - hx - (hl * Math.abs(ua) + w * Math.abs(us)), su * ua, su * us);
    line(Math.abs(pv) - hz - (hl * Math.abs(va) + w * Math.abs(vs)), sv * va, sv * vs);
    if (gap >= reach) return false;
    if (gap >= 0) {
      for (let i = 0; i < 4; i++) {
        const fu = i < 2 ? hx : -hx;
        const fv = i % 2 ? hz : -hz;
        toBox(ba + fu * ua + fv * va, bs + fu * us + fv * vs);
        const qa = i < 2 ? a1 : a0;
        const qs = i % 2 ? w : -w;
        const cu = clamp((qa - ba) * ua + (qs - bs) * us, -hx, hx);
        const cv = clamp((qa - ba) * va + (qs - bs) * vs, -hz, hz);
        spare = Math.max(hx - Math.abs(cu), hz - Math.abs(cv));
        pair(qa, qs, ba + cu * ua + cv * va, bs + cu * us + cv * vs);
      }
    }
  } else if ('ax' in obstacle && (obstacle.ax !== obstacle.bx || obstacle.az !== obstacle.bz)) {
    // A capsule: the line down its middle against the box.
    const pa = -(obstacle.ax - x) * sin - (obstacle.az - z) * cos;
    const ps = (obstacle.ax - x) * cos - (obstacle.az - z) * sin;
    const ra = -(obstacle.bx - x) * sin - (obstacle.bz - z) * cos;
    const rs = (obstacle.bx - x) * cos - (obstacle.bz - z) * sin;
    line(a0 - Math.max(pa, ra), 1, 0);
    line(Math.min(pa, ra) - a1, -1, 0);
    line(-w - Math.max(ps, rs), 0, 1);
    line(Math.min(ps, rs) - w, 0, -1);
    if (gap >= reach) return false;
    const length = Math.hypot(ra - pa, rs - ps);
    const ca = -(rs - ps) / length;
    const cs = (ra - pa) / length;
    const off = (pa - mid) * ca + ps * cs;
    const side = off < 0 ? 1 : -1;
    line(Math.abs(off) - (hl * Math.abs(ca) + w * Math.abs(cs)), side * ca, side * cs);
    if (gap >= reach) return false;
    if (gap >= 0) {
      toBox(pa, ps);
      toBox(ra, rs);
      toLine(a1, w, pa, ps, ra, rs);
      toLine(a1, -w, pa, ps, ra, rs);
      toLine(a0, w, pa, ps, ra, rs);
      toLine(a0, -w, pa, ps, ra, rs);
    }
  } else {
    // A circle: its middle against the box.
    const px = (obstacle.ax ?? obstacle.x) - x;
    const pz = (obstacle.az ?? obstacle.z) - z;
    const pa = -px * sin - pz * cos;
    const ps = px * cos - pz * sin;
    line(a0 - pa, 1, 0);
    line(pa - a1, -1, 0);
    line(-w - ps, 0, 1);
    line(ps - w, 0, -1);
    if (gap >= reach) return false;
    if (gap >= 0) toBox(pa, ps);
    circle = true;
  }
  if (gap >= 0 && near > SKIN) {
    // Apart, or only their rounded edges overlapping: straight away from the nearest point.
    depth = reach - near;
    if (depth <= SKIN) return false;
    outA = nearA / near;
    outS = nearS / near;
    along = alongSum / alongCount;
    round = 1 - (circle ? smoothstep(obstacle.radius, ROUND.small, ROUND.big) : smoothstep(nearSpare, 0, ROUND.end));
  } else {
    // One box right into the other: out the shortest way, the car's far end leading.
    depth = reach - Math.min(gap, 0);
    outA = gapA;
    outS = gapS;
    along = mid - hl * clamp(outA * 8, -1, 1);
    round = 0;
  }
  return true;
}

/**
 * How the footprint, its car's middle at (x, z) and facing the heading whose sine and cosine are
 * `sin` and `cos`, stands in `obstacle`. False if they don't touch; or `hit` is filled in: the way
 * out for the car (`nx`, `nz`), how far (`depth`, metres), and how far ahead of the car's middle
 * they touch (`along`). And the same for a car as long and as wide with round ends: the way out
 * (`sx`, `sz`) and how far (`sdepth`, less than nothing if that car would be clear), with how much
 * what it touches is something to slide round as that car would (`round`, from 0 to 1, see ROUND).
 * Out of a wall the two ways are one, but a trunk, a post or the corner of a building met with the
 * car's own corner is slid off away from its middle line.
 */
export function touching(footprint, x, z, sin, cos, obstacle, hit) {
  const { corner, front, back, half } = footprint;
  a0 = corner - back;
  a1 = front - corner;
  w = half - corner;
  mid = (a0 + a1) / 2;
  hl = (a1 - a0) / 2;
  if (!meet(corner, x, z, sin, cos, obstacle)) return false;
  hit.nx = -outA * sin + outS * cos;
  hit.nz = -outA * cos - outS * sin;
  hit.depth = depth;
  hit.along = along;
  hit.round = round;
  // The same again for the car with round ends: the line down its middle, or for a car wider
  // than twice `nose`, the strip down its middle that leaves its ends as round as that.
  const nose = Math.min(half, WIDTH.nose);
  a0 = Math.min(nose - back, 0);
  a1 = Math.max(front - nose, 0);
  w = half - nose;
  mid = (a0 + a1) / 2;
  hl = (a1 - a0) / 2;
  meet(FAR, x, z, sin, cos, obstacle);
  hit.sx = -outA * sin + outS * cos;
  hit.sz = -outA * cos - outS * sin;
  hit.sdepth = depth - (FAR - nose);
  return true;
}
