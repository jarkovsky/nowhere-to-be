// Third-person chase camera on a "spring arm": it trails directly behind the
// car, and pulls in whenever rock (the tunnel, the cliffs), a building or a
// ferry's sides and wheelhouse would come between the camera and the car, so it
// never ends up inside a mountain or behind a house. Where the ground itself
// would hide the car, as when it has gone down over a ridge, the camera comes in
// closer or rises until it sees over it, and looks up from the car to the way
// ahead rather than straight down on it. Under a roof (a tunnel, the hall in the
// mountain, the roofed bridge, a ferry's lifted bow visor) it comes down under the
// roof and in close, and looks along the way ahead over the car. Dragging swings it
// around the car; it drifts back behind once you let go, unless it is told to hold
// (as aboard a ferry).
import * as THREE from 'three';
import { cornerOf } from '../world/packing.js';
import { angleDelta, clamp, damp, lerp, smoothstep } from './math.js';

const raycaster = new THREE.Raycaster();
const origin = new THREE.Vector3();
const direction = new THREE.Vector3();
const desired = new THREE.Vector3();
const look = new THREE.Vector3();
const aim = new THREE.Vector3();
const reached = new THREE.Vector3();
const goingTo = new THREE.Vector3();
const hits = [];

/** How far across the pieces are that the occluders are cut into for the camera's rays, in metres. */
const PIECE = 10;

/**
 * Buildings, and the sides and upperworks of a ferry, are boxes the line from the car to the camera
 * may not pass through: { x, z, halfX, halfZ, rotation } like a box obstacle's, from `base` up to
 * `top` (world heights). The camera eases in towards the car, as high as it was, to stand where the
 * line clears each box by `pad` metres round its sides and `over` metres over its top, so it keeps
 * clear of a wall and does not come down just over a roof, which would fill the view; and it is
 * pulled in at once, as from rock, only where the line would come within `near` metres of one (as
 * on the way in, before it has eased far enough) and swinging round the car by up to `swing`
 * radians, tried every `turn`, would not clear it: where the line only brushes the corner of a
 * house the car has just cut round, it slides round that corner. A ferry's boxes count no more than `deck` metres
 * bigger round their sides and `near` over their tops, as the camera looks down over them at the
 * car on the deck (see hidden). A line that passes by a building without coming within the first of
 * `past` metres of it counts for less, and not at all by the second, where that is beside the car
 * rather than the camera (by `beside`, shares of the way from one to the other): so a car that has
 * driven close along a wall and on past its end is still looked at along the wall, as it was beside
 * it. A camera as high as the roof would look down over it, so there that holds only while the car
 * drives on (the speeds of `onward`, in m/s, from not at all to in full), and lets go of it slowly
 * (by `settle` a second) when the car is stopped, however suddenly. The camera comes in and goes
 * back out as if on a spring, at the rates `into` and `out`, so that it never starts with a jerk;
 * and it starts in for a building that will be in the way in `soon` seconds, the way the car goes on
 * and the camera swings now.
 * A building whose obstacle says it is `open`, as one with its doors up for the car to drive through,
 * has a roof to keep under instead (see UNDER), and is not kept out of meanwhile. One that says
 * how far it is `closing`, from 0 to 1, as with its door about to come down behind the car, brings the camera in only so
 * far of the way, and never at once until it has closed.
 * The buildings are kept in squares `cell` metres across.
 */
const BLOCK = {
  pad: 2,
  over: 3.5,
  near: 0.3,
  swing: 0.6,
  turn: 0.05,
  deck: 0.5,
  past: [0.3, 1],
  beside: [0.8, 1],
  onward: [1, 4],
  settle: 1.2,
  into: 14,
  out: 2.5,
  soon: 0.35,
  cell: 16,
};

/**
 * Seeing over the ground: the line from the car to the camera is tried at `points` places along
 * it and has to clear the ground by `near` metres beside the car and `far` at the camera. Where it
 * doesn't, the camera is raised round the car by one of `rises` (radians), or comes in to one of
 * `shares` of its distance from it, or both: the least that does, coming all the way in counting as
 * much as rising by `close` radians. Coming in sees a car at the foot of a bank from in front of
 * the bank, where from further back it could only be seen from high above. It has to see the car
 * where it will be in `soon` seconds as well, so that it is over a ridge before the car has gone
 * down behind it.
 */
const OVER = {
  points: 8,
  near: 0.3,
  far: 1.2,
  rises: [0, 0.06, 0.12, 0.18, 0.25, 0.32, 0.4, 0.55, 0.7, 0.9, 1.1],
  shares: [1, 0.87, 0.74, 0.6],
  close: 0.8,
  soon: 0.6,
};
/** Each rise with each share, the least first (see OVER). */
const WAYS_OVER = OVER.rises
  .flatMap(raised => OVER.shares.map(share => ({ raised, share, cost: raised + (1 - share) * OVER.close })))
  .sort((a, b) => a.cost - b.cost);

/**
 * Where the ground has the camera look down on the car more steeply than on the flat, as down the
 * far side of a ridge, it looks up from the car by the difference past the first `from` radians, so
 * that the way ahead stays in the picture, easing off so that the car never stands lower in it than
 * `low` of the way from its middle to its foot.
 */
const LIFT = { from: 0.08, low: 0.66 };

/**
 * Under a roof (see world/roofs.js) the camera comes in to `distance` metres behind the car and
 * `height` above its ground, more for the lorry, `margin` under the roof or lower (and never less
 * than `least` under it while it catches up with where it is going), and looks
 * `ahead` metres along the way ahead and `look` metres up, over the car's roof and on along the bore.
 * The look beyond the car's own few metres runs the way the camera faces rather than the car, so
 * as the car turns about in a tight place the view swings no faster than the camera and keeps it.
 *
 * It reads the roofs every `step` metres along two lines from the car: out behind it, where the
 * camera stands, and on along the way ahead. A roof behind counts in full as far back as the camera
 * comes in to and `hold` metres more, and fades out over `fade` metres beyond; one ahead counts in
 * full `lead` metres ahead (more the faster the car goes) and fades out over `reach` metres beyond,
 * so the camera starts down before the car reaches a portal. A roof counts in full if it is lower
 * than `low` metres over the camera's height in the open, and not at all if it is `high` metres
 * over it, and it counts beside the lines too, fading out `side` metres from them. The camera comes
 * in under a roof at the rate `into` and goes back out at `out`.
 *
 * Away from the line between the camera and the car, the camera may stand higher than a roof by
 * `slope` metres for each metre the roof is further along the lines or off to one side of them, so
 * it comes down to it gradually wherever it comes from, and it rounds off the turn down over `ease`
 * metres.
 */
const UNDER = {
  distance: 7.6,
  height: 3.9,
  margin: 0.8,
  least: 0.5,
  ahead: 10,
  look: 1.7,
  step: 2,
  hold: 3,
  fade: 18,
  lead: 2,
  reach: 24,
  low: 2,
  high: 7,
  side: 4,
  slope: 0.5,
  into: 3,
  out: 1.2,
  ease: 1.5,
};

/**
 * An occluder's triangles in the world, cut into pieces about PIECE metres across, each with
 * bounds of its own, so a ray only tests the triangles of the pieces it comes near rather than
 * every one in a whole mountain. The pieces keep the occluder's material, so their triangles
 * face the same way, and are never drawn.
 */
function cutUp(occluder) {
  occluder.updateWorldMatrix(true, false);
  const { index, attributes } = occluder.geometry;
  const count = index ? index.count : attributes.position.count;
  const corner = new THREE.Vector3();
  const cells = new Map();
  for (let i = 0; i < count; i += 3) {
    const triangle = [];
    for (let k = i; k < i + 3; k++) {
      cornerOf(occluder.geometry, index ? index.getX(k) : k, corner).applyMatrix4(occluder.matrixWorld);
      triangle.push(corner.x, corner.y, corner.z);
    }
    // Each triangle goes in the piece its middle is in.
    const cell = [0, 1, 2].map(axis =>
      Math.floor((triangle[axis] + triangle[axis + 3] + triangle[axis + 6]) / 3 / PIECE),
    );
    const key = cell.join();
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(...triangle);
  }
  return [...cells.values()].map(points => {
    const geometry = new THREE.BufferGeometry();
    // In double precision, so a ray meets a piece just where it meets the occluder itself.
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float64Array(points), 3));
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    const piece = new THREE.Mesh(geometry, occluder.material);
    piece.matrixAutoUpdate = false;
    return piece;
  });
}

/** An occluder's bounding sphere in the world. */
function boundsOf(occluder) {
  occluder.updateWorldMatrix(true, false);
  if (!occluder.geometry.boundingSphere) occluder.geometry.computeBoundingSphere();
  return occluder.geometry.boundingSphere.clone().applyMatrix4(occluder.matrixWorld);
}

/**
 * How far along the line from `from` to `to` (0 at `from`, 1 at `to`) it first goes into `box`
 * (see BLOCK), grown by `grow` round its sides and `over` over its top: Infinity if it never does,
 * and 0 if it starts inside.
 */
function entersBox(box, from, to, grow, over) {
  const cos = Math.cos(box.rotation);
  const sin = Math.sin(box.rotation);
  // Into the box's own frame, as an obstacle's.
  const [dx, dz] = [from.x - box.x, from.z - box.z];
  const [ex, ez] = [to.x - from.x, to.z - from.z];
  let enter = 0;
  let exit = 1;
  const slab = (start, along, low, high) => {
    if (Math.abs(along) < 1e-9) {
      if (start < low || start > high) enter = Infinity;
      return;
    }
    const [a, b] = [(low - start) / along, (high - start) / along];
    enter = Math.max(enter, Math.min(a, b));
    exit = Math.min(exit, Math.max(a, b));
  };
  slab(dx * cos - dz * sin, ex * cos - ez * sin, -box.halfX - grow, box.halfX + grow);
  slab(dx * sin + dz * cos, ex * sin + ez * cos, -box.halfZ - grow, box.halfZ + grow);
  slab(from.y, to.y - from.y, box.base, box.top + over);
  return enter <= exit ? enter : Infinity;
}

/** How far (x, z), in a box's own frame, is from the box, in metres: 0 in it. */
const fromBox = (box, x, z) => Math.hypot(Math.max(0, Math.abs(x) - box.halfX), Math.max(0, Math.abs(z) - box.halfZ));

/** A box taken as standing from far below to far above, to see it from above only. */
const ENDLESS = { base: -Infinity, top: Infinity };
const endless = {};

/** How near the line from `from` to `to` comes to the sides of `box`, seen from above, in metres: 0 if it goes through it. */
function passesBox(box, from, to) {
  if (entersBox(Object.assign(endless, box, ENDLESS), from, to, 0, 0) <= 1) return 0;
  const cos = Math.cos(box.rotation);
  const sin = Math.sin(box.rotation);
  const [ax, az] = [(from.x - box.x) * cos - (from.z - box.z) * sin, (from.x - box.x) * sin + (from.z - box.z) * cos];
  const [bx, bz] = [(to.x - box.x) * cos - (to.z - box.z) * sin, (to.x - box.x) * sin + (to.z - box.z) * cos];
  let nearest = Math.min(fromBox(box, ax, az), fromBox(box, bx, bz));
  const length2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
  for (const cx of [-box.halfX, box.halfX]) {
    for (const cz of [-box.halfZ, box.halfZ]) {
      const t = clamp(((cx - ax) * (bx - ax) + (cz - az) * (bz - az)) / length2, 0, 1);
      nearest = Math.min(nearest, Math.hypot(ax + (bx - ax) * t - cx, az + (bz - az) * t - cz));
    }
  }
  return nearest;
}

/**
 * The lower of `height` and `ceiling`, rounded off where they meet over `UNDER.ease` metres so the
 * camera doesn't turn down at once as a ceiling comes down to it. It is never above either.
 */
function underCeiling(height, ceiling) {
  const near = Math.max(0, UNDER.ease - Math.abs(height - ceiling)) / UNDER.ease;
  return Math.min(height, ceiling) - (near * near * UNDER.ease) / 4;
}

/**
 * The roofs read along the lines out from the car: how far out each reading is, the roof's height,
 * its floor's, how far off to the side, and whether it is one that comes and goes.
 */
function readings(count) {
  return {
    count: 0,
    lid: new Uint8Array(count),
    behind: new Uint8Array(count),
    at: new Float64Array(count),
    height: new Float64Array(count),
    floor: new Float64Array(count),
    outside: new Float64Array(count),
  };
}

/**
 * `roofs` (from createRoofs in world/roofs.js) are what the car can drive under; without them the
 * camera behaves as though there were none. More that come and go, such as a ferry's bow visor
 * while it is lifted, are given with each update (`lids`, each a roof as world/roofs.js makes).
 * Of `obstacles`, the boxes that say how `tall` they stand over the ground at their middle (the
 * buildings) are kept out of (see BLOCK); more can be added later with addObstacles.
 */
export function createChaseCamera(camera, { occluders, groundHeight, roofs = null, obstacles = [] }) {
  let heading = 0;
  let arm = 1; // fraction of the full boom length currently in use
  let mode = 'intro';
  let blend = 1; // eases the switch between modes
  const lookAt = new THREE.Vector3();
  // Offsets from dragging: yaw and pitch in radians, zoom as a factor of the boom length.
  const orbit = { yaw: 0, pitch: 0, zoom: 1, idle: Infinity, dragging: false };
  // Offsets for keeping something else in view as well as the car, such as the tractor
  // coming to pull it out of the mud, and how far the view looks over towards it.
  const framing = { yaw: 0, pitch: 0, zoom: 1, toward: 0 };
  // How steeply the ground climbs (or falls) ahead of the car, smoothed.
  let grade = 0;
  // How much higher round the car the camera is held to see it over the ground, in radians.
  let rise = 0;
  // How far in towards the car it is held to see it so, as a share of how far it would stand.
  let closer = 1;
  // How steeply it would look down on the car there on the flat, in radians.
  let usual = 0;
  // How far out from the car the camera may stand for the buildings about it, as a share of how
  // far it would stand, eased: in briskly, and back out slowly.
  let stand = 1;
  // How fast that is changing, a second; and the car's speed forwards as BLOCK's `onward` takes it.
  let standing = 0;
  let rolling = 0;
  // Which way the car faced last, and how fast it turns, smoothed, in radians a second.
  let faced = 0;
  let turning = 0;
  const later = {};
  // The occluders, each with its bounds in the world and, once a ray first comes near it, its pieces.
  let solids = [];
  /**
   * Keeps `solids` to what is in the list now: more are added at its end, and some taken out again when a
   * place is let go of. As those left keep their order, a change always shows in how many there are or in the last.
   */
  function followOccluders() {
    if (solids.length === occluders.length && solids.at(-1)?.mesh === occluders.at(-1)) return;
    const had = new Map(solids.map(solid => [solid.mesh, solid]));
    solids = occluders.map(mesh => had.get(mesh) ?? { mesh, sphere: null, pieces: null });
  }
  followOccluders();
  // How far in under a roof the view is, from 0 out in the open to 1 under one, and the highest the
  // camera may stand (world Y). Both are worked out afresh each frame from the roofs about the car.
  const under = { cover: 0, ceiling: Infinity };
  // The roofs read along the lines out from the car (see readRoofs).
  const found = readings(1024);
  // The buildings (see BLOCK), by the square they reach into, and those about the line looked along
  // just now; and boxes that move, such as a ferry's sides and wheelhouse, given with each update.
  const buildings = new Map();
  const nearby = new Set();
  let moving = [];
  // The roofs given with each update (none while the view is held), the highest they let the
  // camera stand, eased (see readRoofs), and every roof to be read: the world's and those.
  const none = [];
  let lids = none;
  let lidCeiling = Infinity;
  const reading = { height: Infinity, floor: 0, outside: 0 };
  const overhead = {
    at(x, z) {
      let low = roofs ? roofs.at(x, z) : Infinity;
      for (const lid of lids) if (lid.read(x, z, reading).outside === 0) low = Math.min(low, reading.height);
      return low;
    },
    around(x, z, within, visit) {
      roofs?.around(x, z, within, visit);
      for (const lid of lids) {
        lid.read(x, z, reading);
        if (reading.outside < within) visit(reading.height, reading.outside, reading.floor, true);
      }
    },
    near(ax, az, bx, bz, pad) {
      if (roofs?.near(ax, az, bx, bz, pad)) return true;
      const [ux, uz] = [bx - ax, bz - az];
      const length2 = ux * ux + uz * uz || 1;
      for (const lid of lids) {
        const t = clamp(((lid.x - ax) * ux + (lid.z - az) * uz) / length2, 0, 1);
        if (Math.hypot(ax + ux * t - lid.x, az + uz * t - lid.z) < lid.reach + pad) return true;
      }
      return false;
    },
  };
  // Whether the view is held on something besides the car (see frame), and whether the player has
  // since taken it over by dragging, so that it no longer turns to that.
  let watching = false;
  let taken = false;

  /** One number for each square of BLOCK.cell metres, no two sharing one. */
  const square = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);

  const isBuilding = obstacle => Boolean(obstacle.tall) && 'halfX' in obstacle;
  /** Calls `visit(key)` for each square that the building `obstacle` reaches into. */
  function eachSquare({ x, z, halfX, halfZ, radius = 0 }, visit) {
    const reach = Math.hypot(halfX + radius, halfZ + radius) + BLOCK.pad;
    for (let cx = Math.floor((x - reach) / BLOCK.cell); cx <= Math.floor((x + reach) / BLOCK.cell); cx++) {
      for (let cz = Math.floor((z - reach) / BLOCK.cell); cz <= Math.floor((z + reach) / BLOCK.cell); cz++)
        visit(square(cx, cz));
    }
  }

  /** Keeps the buildings among `list`, the boxes that say how `tall` they are (see BLOCK). */
  function addBuildings(list) {
    for (const obstacle of list) {
      if (!isBuilding(obstacle)) continue;
      const { x, z, halfX, halfZ, rotation, radius = 0 } = obstacle;
      const ground = groundHeight(x, z);
      const box = { x, z, halfX: halfX + radius, halfZ: halfZ + radius, rotation, base: ground - 1 };
      box.top = ground + obstacle.tall;
      box.of = obstacle;
      eachSquare(obstacle, key => {
        if (!buildings.has(key)) buildings.set(key, []);
        buildings.get(key).push(box);
      });
    }
  }

  /** Lets go of the buildings among `list` again. */
  function removeBuildings(list) {
    for (const obstacle of list) {
      if (!isBuilding(obstacle)) continue;
      eachSquare(obstacle, key => {
        const boxes = buildings.get(key);
        const at = boxes ? boxes.findIndex(box => box.of === obstacle) : -1;
        if (at >= 0) boxes.splice(at, 1);
        if (boxes?.length === 0) buildings.delete(key);
      });
    }
    nearby.clear();
  }

  addBuildings(obstacles);

  /**
   * How far along the line from `from` to `to` (0 to 1) it first goes into a building or a box that
   * moves, each grown by `grow` round its sides and `over` over its top; 1 if it never does. With
   * `onward`, how far the car is driving on (0 to 1), how clear the line passes a building counts
   * too (see BLOCK's `past`).
   */
  function firstBlock(from, to, grow, over, onward = null) {
    let first = 1;
    const test = (box, side, above) => {
      const at = intoBox(box, from, to, side, above);
      if (at < first) first = at;
    };
    const testRoom = box => {
      const into = intoBox(box, from, to, grow, over);
      const at = into < 1 ? lerp(1, into, box.of.closing ?? 1) : 1;
      if (at >= first) return;
      const high = smoothstep(to.y - box.top, -1, 0) * (1 - onward);
      const beside = (1 - smoothstep(at, ...BLOCK.beside)) * (1 - high);
      const passing = beside > 0 ? beside * smoothstep(passesBox(box, from, to), ...BLOCK.past) : 0;
      first = Math.min(first, lerp(at, 1, passing));
    };
    for (const box of moving) test(box, Math.min(grow, BLOCK.deck), Math.min(over, BLOCK.near));
    if (!buildings.size) return first;
    nearby.clear();
    const [x0, x1] = [Math.min(from.x, to.x), Math.max(from.x, to.x)];
    const [z0, z1] = [Math.min(from.z, to.z), Math.max(from.z, to.z)];
    for (let cx = Math.floor((x0 - grow) / BLOCK.cell); cx <= Math.floor((x1 + grow) / BLOCK.cell); cx++) {
      for (let cz = Math.floor((z0 - grow) / BLOCK.cell); cz <= Math.floor((z1 + grow) / BLOCK.cell); cz++) {
        const list = buildings.get(square(cx, cz));
        if (!list) continue;
        for (const box of list) if (!box.of.open && !(box.of.closing < 1 && grow < BLOCK.pad)) nearby.add(box);
      }
    }
    for (const box of nearby) onward !== null ? testRoom(box) : test(box, grow, over);
    return first;
  }

  /** Brings `stand` towards `share` as a spring just damped enough not to swing past it does, at `rate` a second. */
  function easeStand(share, rate, dt) {
    if (rate === Infinity) {
      stand = share;
      standing = 0;
      return;
    }
    const off = stand - share;
    const pull = (standing + rate * off) * dt;
    const left = Math.exp(-rate * dt);
    stand = Math.min(1, share + (off + pull) * left);
    standing = (standing - rate * pull) * left;
  }

  /**
   * As entersBox, but starting inside the grown box, as beside a wall, only the box itself counts,
   * and a line that starts inside that never goes into it.
   */
  function intoBox(box, from, to, grow, over) {
    const at = entersBox(box, from, to, grow, over);
    if (at > 0) return at;
    return entersBox(box, from, to, 0, 0) || Infinity;
  }

  // How fast the car is going, from 0 standing to 1 at 14 m/s and over. It follows the car as
  // fast as any driving or braking changes its speed, but no faster (the whole way in 0.4 s), so
  // that a car stopped dead by a wall doesn't bring the camera in on it with a lurch.
  let swift = 0;
  const pace = () => swift;
  /** How far behind the car the camera stands, and how high above its ground: out in the open, and under a roof. */
  const openDistance = (car, compact) => ((compact ? 17 : 14) + pace(car) * 2.5) * (car.scale ?? 1);
  const openHeight = (car, compact) => ((compact ? 7.5 : 6) + pace(car) * 0.8) * (car.scale ?? 1) ** 1.8;
  const closeDistance = (car, compact) => (UNDER.distance + pace(car) * 1.2) * (compact ? 1.15 : 1) * (car.scale ?? 1);
  const closeHeight = car => (UNDER.height + pace(car) * 0.3) * (car.scale ?? 1) ** 1.5;

  /**
   * Reads the roofs about the line out from the car in the direction (dx, dz), every UNDER.step
   * metres to `length`, into `found`: each roof that comes within `within` metres of a point on it.
   */
  function readLine(car, dx, dz, length, within, behind) {
    for (let at = 0; at <= length + 1e-6; at += UNDER.step)
      readPoint(car.x + dx * at, car.z + dz * at, at, within, behind);
  }

  /** Reads the roofs about the point (x, z), `at` metres out along one of the lines from the car, into `found`. */
  function readPoint(x, z, at, within, behind) {
    overhead.around(x, z, within, (height, outside, floor, lid = false) => {
      if (found.count === found.at.length) return;
      found.lid[found.count] = lid ? 1 : 0;
      found.behind[found.count] = behind ? 1 : 0;
      found.at[found.count] = at;
      found.height[found.count] = height;
      found.floor[found.count] = floor;
      found.outside[found.count++] = outside;
    });
  }

  /** Only a roof over a floor at about the car's own height counts: not one it is driving over, nor one far below it. */
  const level = (car, floor) => 1 - smoothstep(Math.abs(car.y - floor), 3, 6);

  /** Works out how far in under a roof the view is, and the highest the camera may stand (see UNDER). */
  function readRoofs(car, compact, snap, dt) {
    found.count = 0;
    const cover = roofs || lids.length ? readCover(car, compact, snap) : 0;
    // It comes in under a roof briskly and goes back out slowly, so that a roof that comes and goes
    // from the lines as the car turns about does not throw the camera about with it.
    under.cover = snap ? cover : damp(under.cover, cover, cover > under.cover ? UNDER.into : UNDER.out, dt);
    // Under the roofs between the car and where the camera stands, and those just ahead of the car,
    // the camera keeps its margin under them; further off it may stand higher (see UNDER).
    const lead = UNDER.lead + Math.abs(car.speed) * 0.15;
    const stands =
      lerp(openDistance(car, compact), closeDistance(car, compact), under.cover) * orbit.zoom * framing.zoom + 1;
    let ceiling = Infinity;
    let low = Infinity;
    for (let i = 0; i < found.count; i++) {
      const further = Math.max(0, found.at[i] - (found.behind[i] ? stands : lead));
      const off = (further + found.outside[i]) * UNDER.slope + (1 - level(car, found.floor[i])) * 50;
      const height = found.height[i] - UNDER.margin + off;
      if (found.lid[i]) low = Math.min(low, height);
      else ceiling = Math.min(ceiling, height);
    }
    // A roof that comes and goes, as one may appear with the car already near it, brings the camera
    // down from where it is, not all at once; and lets it up again at once as it goes.
    if (snap || low >= lidCeiling) lidCeiling = low;
    else lidCeiling = damp(Math.min(lidCeiling, Math.max(low, camera.position.y)), low, UNDER.into, dt);
    under.ceiling = Math.min(ceiling, lidCeiling);
  }

  /** Reads the roofs along the lines from the car into `found`, and says how far in under them the view should be. */
  function readCover(car, compact, snap) {
    found.count = 0;
    const yaw = heading + orbit.yaw + framing.yaw;
    const [bx, bz] = [Math.sin(yaw), Math.cos(yaw)];
    const [fx, fz] = [-Math.sin(car.heading), -Math.cos(car.heading)];
    const lead = UNDER.lead + Math.abs(car.speed) * 0.15;
    const ahead = lead + UNDER.reach;
    const hold = closeDistance(car, compact) + UNDER.hold;
    const behind = hold + UNDER.fade;
    // The lines run on, and the roofs are read out to the side, as far as a roof could still hold
    // the camera down (see UNDER's `slope`), so none comes or goes while it does.
    const above = openHeight(car, compact);
    const tall = snap ? above : Math.max(above, camera.position.y - car.y);
    const within = (tall + UNDER.margin + 4) / UNDER.slope;
    const aheadLength = Math.max(ahead, lead + within);
    const behindLength = Math.max(behind, openDistance(car, compact) * orbit.zoom * framing.zoom + 1 + within);
    const nearAhead = overhead.near(car.x, car.z, car.x + fx * aheadLength, car.z + fz * aheadLength, within);
    const nearBehind = overhead.near(car.x, car.z, car.x + bx * behindLength, car.z + bz * behindLength, within);
    if (!nearAhead && !nearBehind) return 0;
    if (nearAhead) readLine(car, fx, fz, aheadLength, within, false);
    if (nearBehind) readLine(car, bx, bz, behindLength, within, true);
    // Where the camera is now, too: it keeps under the roof over it on its way to where it is going.
    if (!snap) readPoint(camera.position.x, camera.position.z, 0, within, true);
    // A roof counts for less the higher it is over the camera's place in the open.
    const low = height => 1 - smoothstep(height - car.y, above + UNDER.low, above + UNDER.high);
    let cover = 0;
    for (let i = 0; i < found.count; i++) {
      const height = found.height[i];
      const along = found.behind[i]
        ? 1 - smoothstep(found.at[i], hold, behind)
        : 1 - smoothstep(found.at[i], lead, ahead);
      const side = 1 - smoothstep(found.outside[i], 0, UNDER.side);
      cover = Math.max(cover, level(car, found.floor[i]) * low(height) * along * side);
    }
    return cover;
  }

  /**
   * Shortens the boom so nothing solid sits between the car and the camera, keeping `grow` and
   * `over` metres clear of the buildings and moving boxes (see BLOCK).
   */
  function clearLineOfSight(from, to, grow, over) {
    direction.subVectors(to, from);
    const length = direction.length();
    direction.divideScalar(length);
    raycaster.set(from, direction);
    raycaster.far = length;
    const { ray } = raycaster;
    hits.length = 0;
    followOccluders();
    for (const solid of solids) {
      solid.sphere ??= boundsOf(solid.mesh);
      // Past the occluder's bounds, or beyond the camera, the ray can't meet it.
      if (!solid.sphere.containsPoint(ray.origin)) {
        if (!ray.intersectSphere(solid.sphere, reached)) continue;
        if (ray.origin.distanceToSquared(reached) > length ** 2) continue;
      }
      solid.pieces ??= cutUp(solid.mesh);
      raycaster.intersectObjects(solid.pieces, false, hits);
    }
    const hit = hits[0];
    const rock = hit ? (hit.distance - 0.8) / length : 1;
    return clamp(Math.min(rock, firstBlock(from, to, grow, over)), 0.18, 1);
  }

  /**
   * Swings `to` round `from` by as little as clears the buildings between them, if it need be no
   * more than BLOCK.swing; otherwise leaves it where it is.
   */
  function slideRound(from, to) {
    if (!buildings.size || moving.length || firstBlock(from, to, BLOCK.near, BLOCK.near) >= 1) return;
    const [outX, outZ] = [to.x - from.x, to.z - from.z];
    const swung = angle => {
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      to.x = from.x + outX * cos + outZ * sin;
      to.z = from.z + outZ * cos - outX * sin;
      return firstBlock(from, to, BLOCK.near, BLOCK.near) >= 1;
    };
    for (let angle = BLOCK.turn; angle <= BLOCK.swing; angle += BLOCK.turn) {
      const side = swung(angle) ? 1 : swung(-angle) ? -1 : 0;
      if (side === 0) continue;
      // No further than it must, so that it slides round rather than going in steps.
      let [short, enough] = [angle - BLOCK.turn, angle];
      for (let i = 0; i < 6; i++) {
        const middle = (short + enough) / 2;
        if (swung(side * middle)) enough = middle;
        else short = middle;
      }
      swung(side * enough);
      return;
    }
    swung(0);
  }

  /**
   * True if the ground comes between the car, at `from`, and the camera at `to`, or a box that
   * moves does (the sides and wheelhouse of a ferry the car is on, which it then looks down over).
   */
  function hidden(from, to) {
    for (const box of moving) if (intoBox(box, from, to, BLOCK.deck, BLOCK.near) <= 1) return true;
    return groundHides(from, to);
  }

  /** True if the ground comes between the car, at `from`, and the camera at `to`. */
  function groundHides(from, to) {
    for (let i = 1; i <= OVER.points; i++) {
      const t = i / OVER.points;
      const x = from.x + (to.x - from.x) * t;
      const z = from.z + (to.z - from.z) * t;
      const clear = OVER.near + (OVER.far - OVER.near) * t;
      if (groundHeight(x, z) + clear > from.y + (to.y - from.y) * t) return true;
    }
    return false;
  }

  /** True if the ground would hide the car in OVER.soon seconds, going on as it is, from a camera held `way` (see OVER). */
  function hidesSoon(car, compact, way) {
    const run = car.speed * OVER.soon;
    const x = car.x - Math.sin(car.heading) * run;
    const z = car.z - Math.cos(car.heading) * run;
    const drop = groundHeight(x, z) - groundHeight(car.x, car.z);
    // No bank it drives on up to, nor a ledge it won't have fallen from by then.
    if (drop >= 0) return false;
    Object.assign(later, car, { x, y: car.y + Math.max(drop, -Math.abs(run) * 1.5), z });
    chaseGoal(later, compact, way.raised, way.share);
    return groundHides(origin, desired);
  }

  /**
   * Brings the camera down to UNDER.least under any roof over it that is over the car too (not one
   * the car is driving over), though never nearer the ground than a metre.
   */
  function keepUnderRoof(car) {
    if (under.ceiling === Infinity) return;
    const { x, z } = camera.position;
    const roof = overhead.at(x, z) - UNDER.least;
    if (camera.position.y <= roof || roof < car.y + 1) return;
    camera.position.y = Math.max(roof, Math.min(camera.position.y, groundHeight(x, z) + 1));
  }

  /** Sets `desired` to a point `boom` metres from the car at a yaw and elevation. */
  function aroundCar(car, yaw, elevation, boom, lift) {
    desired.set(
      car.x + Math.sin(yaw) * Math.cos(elevation) * boom,
      car.y + lift + Math.sin(elevation) * boom,
      car.z + Math.cos(yaw) * Math.cos(elevation) * boom,
    );
  }

  /**
   * Swings the camera round to look past the car at `watch` ({ x, z }), from further back and
   * higher up, or back behind the car once there is nothing to watch. `watch` can also say how
   * far back (`zoom`), how much higher (`pitch`), how far over towards it to look (`toward`), how
   * far round the car it may swing (`turn`, in radians from behind it), how slowly (`ease`, below
   * 1 for slower), and whether to look straight on past the car while it swings rather than over
   * towards the point (`past`), which keeps the car in the middle of a narrow screen. Once the
   * player drags the view round (see drag), it no longer swings round to the point, nor looks over
   * towards it, while it is watched; it stands back as far, and as high, all the same.
   */
  function frame(car, watch, dt) {
    const { zoom = 1.3, pitch = 0.16, toward = 0.35, turn = 2.6, ease = 1 } = watch ?? {};
    if (!watch) taken = false;
    const leads = Boolean(watch) && !taken;
    // How far round the car it swings: the shortest way from where the camera is now, so it never
    // flips round, and over and above any other swing (dragging, or looking back at friends).
    let aim = 0;
    if (leads) {
      const swung = orbit.yaw + framing.yaw;
      const wanted = swung + angleDelta(heading + swung, Math.atan2(car.x - watch.x, car.z - watch.z));
      aim = clamp(wanted, -turn, turn) - orbit.yaw;
    }
    const rate = watch ? ease : 1;
    framing.yaw = damp(framing.yaw, aim, 1.2 * rate, dt);
    framing.pitch = damp(framing.pitch, watch ? pitch : 0, rate, dt);
    framing.zoom = damp(framing.zoom, watch ? zoom : 1, rate, dt);
    // On the way back it looks at the car again first, so the car stays in view as it swings round.
    framing.toward = damp(framing.toward, leads ? toward : 0, leads ? 1.5 * ease : 3, dt);
    if (watch && watch.past) {
      const reach = Math.hypot(watch.x - car.x, watch.z - car.z);
      const facing = heading + orbit.yaw + framing.yaw;
      Object.assign(framing, { x: car.x - Math.sin(facing) * reach, z: car.z - Math.cos(facing) * reach });
    } else if (watch) {
      Object.assign(framing, { x: watch.x, z: watch.z });
    }
  }

  /**
   * `car.scale` stands the camera further back and higher for the lorry, to see over its
   * trailer. On a slope the boom tips with the ground: lower behind the car going uphill, so
   * it looks up the slope rather than into it, and higher going downhill, so it stays clear of
   * the ground behind and looks down the way ahead. `raised` and `share` are how it is held to see
   * over the ground (see OVER). Under a roof it comes in lower and closer, and looks further along
   * the way ahead (see UNDER).
   */
  function chaseGoal(car, compact, raised = rise, share = closer) {
    const scale = car.scale ?? 1;
    const { cover } = under;
    const distance = lerp(openDistance(car, compact), closeDistance(car, compact), cover);
    const height = lerp(openHeight(car, compact), closeHeight(car), cover);
    // Directly behind the car along its (smoothed) heading, unless the player has swung it round.
    const level = Math.atan2(height, distance) + orbit.pitch + framing.pitch;
    const tipped = level - Math.atan(grade) * 0.45;
    const elevation = clamp(tipped + raised, 0.06, 1.25);
    const boom = Math.hypot(distance, height) * orbit.zoom * framing.zoom * share;
    aroundCar(car, heading + orbit.yaw + framing.yaw, elevation, boom, 0);
    // Look at the ground a little ahead of the car normally; at the car itself while looking around.
    const behind = clamp(Math.abs(orbit.yaw + framing.yaw) / 0.6, 0, 1);
    const ahead = 3 * scale * (1 - behind);
    // Under a roof, further on along the way the camera faces (see UNDER).
    const further = (UNDER.ahead - 3 * scale) * cover * (1 - behind);
    look.set(
      car.x - (Math.sin(car.heading) * ahead + Math.sin(heading) * further) * scale,
      car.y + lerp(2, UNDER.look, cover) * scale + grade * (ahead + further) * scale,
      car.z - (Math.cos(car.heading) * ahead + Math.cos(heading) * further) * scale,
    );
    usual = Math.atan2(Math.sin(level) * boom - 2 * scale, Math.cos(level) * boom + ahead * scale);
    // Over towards whatever else is being watched.
    if (framing.toward > 0.001) {
      look.x += (framing.x - look.x) * framing.toward;
      look.z += (framing.z - look.z) * framing.toward;
    }
    origin.set(car.x, car.y + 1.8, car.z);
  }

  /** Tilts the camera, looking at `lookAt`, up from the car to the way ahead on steep ground (see LIFT). */
  function lookUp(car) {
    const { x, y, z } = camera.position;
    const reach = Math.hypot(x - lookAt.x, z - lookAt.z);
    const down = Math.atan2(y - lookAt.y, reach);
    const steeper = (down - usual - LIFT.from) * (1 - under.cover);
    const toCar = Math.atan2(y - car.y, Math.hypot(x - car.x, z - car.z));
    const room = down - toCar + (camera.fov / 2) * THREE.MathUtils.DEG2RAD * LIFT.low;
    if (steeper <= 0 || room <= 0) return;
    aim.set(lookAt.x, y - Math.tan(down - room * Math.tanh(steeper / room)) * reach, lookAt.z);
    camera.lookAt(aim);
  }

  /**
   * How far out towards `desired` the camera may stand for the buildings (and a ferry's upperworks),
   * as a share of the way. It is kept out of them by coming in towards the car as high as it was, so
   * it looks down on the car and whatever it tows from in front of the building, rather than coming
   * down low against them as it does from rock, or over the roof. Leaves `desired` there.
   */
  function roomFor(car, onward) {
    const [outX, outZ] = [desired.x - car.x, desired.z - car.z];
    let share = 1;
    for (let i = 0; i < 2; i++) {
      const clear = firstBlock(origin, desired, BLOCK.pad, BLOCK.over, onward);
      if (clear >= 1) break;
      share *= Math.max(clear, 0.25);
      desired.x = car.x + outX * share;
      desired.z = car.z + outZ * share;
    }
    return share;
  }

  /** The same for where the car and the camera will be in BLOCK.soon seconds, going on as they are, or as far as a wall. */
  function roomSoon(car, compact, onward) {
    const facing = car.heading + turning * BLOCK.soon;
    const between = car.heading + (turning * BLOCK.soon) / 2;
    const run = car.speed * BLOCK.soon;
    goingTo.set(origin.x - Math.sin(between) * run, origin.y, origin.z - Math.cos(between) * run);
    goingTo.lerpVectors(origin, goingTo, firstBlock(origin, goingTo, BLOCK.pad, 0));
    Object.assign(later, car, { x: goingTo.x, z: goingTo.z, heading: facing });
    const now = heading;
    heading += angleDelta(heading, facing) * (1 - Math.exp(-2.6 * BLOCK.soon));
    chaseGoal(later, compact);
    desired.y = underCeiling(desired.y, under.ceiling);
    const share = roomFor(later, onward);
    heading = now;
    return share;
  }

  /** The garage view: a close orbit around the parked car that turns slowly by itself. */
  function showroomGoal(car, dt, compact) {
    if (!orbit.dragging && orbit.idle > 2.5) orbit.yaw += dt * 0.22;
    const elevation = clamp(0.28 + orbit.pitch, 0.05, 1.2);
    const scale = car.scale ?? 1;
    aroundCar(car, car.heading + 2.4 + orbit.yaw, elevation, (compact ? 13 : 9.5) * scale * orbit.zoom, 1.1 * scale);
    look.set(car.x, car.y + 1.4 * scale, car.z);
    origin.set(car.x, car.y + 1.4 * scale, car.z);
  }

  return {
    setMode(next) {
      if (next === mode) return;
      mode = next;
      blend = 0;
      Object.assign(orbit, { yaw: 0, pitch: 0, zoom: 1, idle: Infinity });
      taken = false;
    },
    /** Swing the camera by a drag of (dx, dy) pixels. */
    drag(dx, dy) {
      // Dragging while the view is held on something else as well as the car takes it over from
      // there: the swing round to that so far becomes the player's own (see frame).
      if (watching && !taken) {
        orbit.yaw += framing.yaw;
        framing.yaw = 0;
        taken = true;
      }
      orbit.yaw -= dx * 0.008;
      orbit.pitch = clamp(orbit.pitch + dy * 0.005, -0.4, 0.9);
      orbit.dragging = true;
      orbit.idle = 0;
    },
    release() {
      orbit.dragging = false;
    },
    zoom(amount) {
      orbit.zoom = clamp(orbit.zoom * Math.exp(amount * 0.001), 0.65, 1.6);
      orbit.idle = 0;
    },
    /** Jump straight to the goal (after teleporting the car). */
    snap(car, options) {
      heading = car.heading;
      arm = 1;
      blend = 1;
      orbit.yaw = 0;
      orbit.pitch = 0;
      taken = false;
      Object.assign(framing, { yaw: 0, pitch: 0, zoom: 1, toward: 0 });
      this.update(0, car, { ...options, snap: true });
    },
    /** Keeps the buildings among `list` as well, the obstacles of a place built later (see BLOCK). */
    addObstacles: list => addBuildings(list),
    /** Lets go of them again, once the place is. */
    removeObstacles: list => removeBuildings(list),
    /**
     * `hold` keeps the view where the player last put it, rather than drifting back behind the car,
     * as while the car stands aboard a ferry; `blocks` are boxes that move, kept out of as the
     * buildings are (see BLOCK), and `lids` roofs that come and go, read as the world's are
     * except while it holds.
     */
    update(
      dt,
      car,
      { compact = false, intro, camp, shot, watch = null, hold = false, blocks = [], lids: over = [], snap = false },
    ) {
      blend = Math.min(1, blend + dt * 0.6);
      const going = clamp(Math.abs(car.speed) / 14, 0, 1);
      swift = snap ? going : swift + clamp(going - swift, -2.5 * dt, 2.5 * dt);
      if (!orbit.dragging) orbit.idle += dt;
      watching = mode === 'chase' && watch !== null;
      moving = blocks;
      lids = hold ? none : over;
      if (mode === 'chase') {
        heading += angleDelta(heading, car.heading) * (1 - Math.exp(-2.6 * dt));
        grade = snap ? (car.grade ?? 0) : damp(grade, car.grade ?? 0, 2, dt);
        // Once the player lets go, the view drifts back behind the car, or round to `car.turn`
        // (to look back past the car at friends waiting behind it).
        if (!orbit.dragging && orbit.idle > 1.2 && !hold) {
          const settle = Math.abs(car.speed) > 1 ? 2.2 : 0.9;
          orbit.yaw = damp(angleDelta(0, orbit.yaw), car.turn ?? 0, settle, dt);
          orbit.pitch = damp(orbit.pitch, 0, settle, dt);
          orbit.zoom = damp(orbit.zoom, 1, settle * 0.5, dt);
          // Back round where it settles, the view turns to whatever is watched again.
          if (taken && Math.abs(angleDelta(orbit.yaw, car.turn ?? 0)) < 0.02) taken = false;
        }
        frame(car, watch, dt);
        readRoofs(car, compact, snap, dt);
        // Brought in or raised until it sees the car over the ground (and only raised, over a
        // ferry's sides): quickly, and let back again slowly.
        let way = WAYS_OVER[0];
        for (const next of WAYS_OVER) {
          if (moving.length && next.share < 1) continue;
          way = next;
          chaseGoal(car, compact, way.raised, way.share);
          if (!hidden(origin, desired) && (moving.length || !hidesSoon(car, compact, way))) break;
        }
        rise = snap ? way.raised : damp(rise, way.raised, way.raised > rise ? 5 : 1, dt);
        closer = snap ? way.share : damp(closer, way.share, way.share < closer ? 5 : 1, dt);
        chaseGoal(car, compact);
        // Never above a roof, nor so high that the line down to the car would cut through one; and
        // it starts down a little before the ceiling reaches it, so it eases into the descent.
        desired.y = underCeiling(desired.y, under.ceiling);
        rolling = snap || car.speed > rolling ? car.speed : damp(rolling, car.speed, BLOCK.settle, dt);
        const onward = smoothstep(rolling, ...BLOCK.onward);
        const [outX, outZ] = [desired.x - car.x, desired.z - car.z];
        let share = roomFor(car, onward);
        if (dt > 0) turning = damp(turning, angleDelta(faced, car.heading) / dt, 8, dt);
        faced = car.heading;
        if (snap) turning = 0;
        else if (buildings.size) {
          share = Math.min(share, roomSoon(car, compact, onward));
          chaseGoal(car, compact);
          desired.y = underCeiling(desired.y, under.ceiling);
        }
        easeStand(share, snap ? Infinity : share < stand ? BLOCK.into : BLOCK.out, dt);
        desired.x = car.x + outX * stand;
        desired.z = car.z + outZ * stand;
      } else if (mode === 'showroom') {
        showroomGoal(car, dt, compact);
      } else if (mode === 'camp' || mode === 'shot') {
        const view = mode === 'camp' ? camp : shot;
        desired.copy(view.position);
        look.copy(view.target);
      } else {
        desired.copy(intro.position);
        look.copy(intro.target);
      }
      const followsCar = mode === 'chase' || mode === 'showroom';
      if (followsCar) {
        if (mode === 'chase') slideRound(origin, desired);
        const free = clearLineOfSight(origin, desired, BLOCK.near, BLOCK.near);
        // Pull in instantly when blocked, ease back out once clear.
        arm = free < arm ? free : damp(arm, free, 1.5, dt);
        desired.lerpVectors(origin, desired, arm);
        desired.y = Math.max(desired.y, groundHeight(desired.x, desired.z) + (mode === 'chase' ? 1.6 : 0.8));
      }
      if (snap) {
        camera.position.copy(desired);
        lookAt.copy(look);
      } else {
        // Follow tightly while driving or dragging; glide slowly when switching views.
        const tight = mode === 'chase' || (mode === 'showroom' && blend > 0.6);
        const rate = tight ? 3 + 9 * blend * blend : 1.2;
        camera.position.lerp(desired, 1 - Math.exp(-rate * dt));
        lookAt.lerp(look, 1 - Math.exp(-(rate + 2) * dt));
        // Smoothing must never take the camera up into a roof, or drag it through rock either.
        if (mode === 'chase') keepUnderRoof(car);
        if (followsCar) {
          if (mode === 'chase') slideRound(origin, camera.position);
          const free = clearLineOfSight(origin, camera.position, BLOCK.near, BLOCK.near);
          if (free < 1) camera.position.lerpVectors(origin, camera.position, free);
        }
      }
      camera.lookAt(lookAt);
      if (mode === 'chase') lookUp(car);
    },
    /** True while the player is dragging or zooming the camera, or just has been. */
    isHandled: () => orbit.dragging || orbit.idle < 0.4,
    /** True when the camera is currently pulled in by an obstacle. */
    isBlocked: () => arm < 0.98,
    /** How far in under a roof the view is, from 0 out in the open to 1 under one. */
    getCover: () => under.cover,
    getMode: () => mode,
  };
}
