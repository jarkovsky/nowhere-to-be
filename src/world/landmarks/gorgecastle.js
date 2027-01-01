// The castle on the crag where the reservoir's arms meet (GORGE.castle), after an old royal castle on its rock where two
// rivers meet: a curtain wall of warm rubble round a cobbled courtyard, with a walk behind its merlons; a square gate tower
// over the way in; a tall round keep on the wall's eastern side; and along the wall south of the keep a palace wing whose
// two arcades open onto the courtyard. All of it is modelled (models/cragwall.py, craggate.py, cragkeep.py and
// cragpalace.py); what the vehicles meet is laid out here.
import { runToEnd } from '../../core/slices.js';
import { GORGE } from '../layout.js';
import { PartsBuilder, localFrame } from '../build.js';
import { roofOverBox } from '../roofs.js';
import { building } from './homes.js';
import { moved, setDown, standing, stretched } from './setdown.js';

const { castle } = GORGE;
const { gate, tower } = castle;

/** The courtyard's level, which every piece of the castle is modelled from. */
const FLOOR = castle.height;
/** The gate tower: half the width of its passage, half its width, how far out and in it reaches, and how high its passage is clear. */
const GATE = { passage: 4, half: 6.5, out: -3.5, in: 2.5, clear: 5.5 };
/**
 * The palace wing: its inner face from the courtyard's middle, how far out it is solid, the turns round the courtyard it runs
 * between, and how far from the middle its model stands.
 */
const WING = { inner: castle.radius + 0.5, outer: castle.walls - 0.7, from: -0.6, to: 0.4, at: 17.5 };
/** How far round the courtyard a length of the curtain wall goes as it is modelled: here each is drawn out to fill its stretch. */
const LENGTH = (15.25 * Math.PI) / 180;
/** How high the stone stands over the courtyard, for the camera to keep out of: the gate tower, the keep, the palace's eaves and the curtain wall. */
const TALL = { gate: 13, keep: 27, palace: 8.3, wall: 8 };

/** Which way round the courtyard's middle (x, z) lies, as an angle. */
const angleOf = (x, z) => Math.atan2(z - castle.z, x - castle.x);
/** The point `r` from the courtyard's middle at the angle `a`. */
const around = (r, a) => [castle.x + r * Math.cos(a), castle.z + r * Math.sin(a)];

/** The stretches of curtain wall between the gate tower and the keep, as angles round the courtyard, each into the tower at its ends. */
function stretches() {
  const at = angleOf(gate.x, gate.z);
  const keep = angleOf(tower.x, tower.z);
  // Into the gate tower beside its passage, and just into the keep.
  const [gateEnd, keepEnd] = [0.3, 0.225];
  let from = at + gateEnd;
  let toKeep = keep - keepEnd;
  while (toKeep < from) toKeep += Math.PI * 2;
  const fromKeep = toKeep + 2 * keepEnd;
  let to = at + Math.PI * 2 - gateEnd;
  while (to < fromKeep) to += Math.PI * 2;
  while (to - fromKeep > Math.PI * 2) to -= Math.PI * 2;
  return [
    [from, toKeep],
    [fromKeep, to],
  ];
}

/**
 * The curtain wall, in lengths set end to end round the courtyard, turn about and every other one the other way round,
 * and solid all along. Where the palace stands its own outer wall is the curtain.
 */
function curtain(parts, obstacles) {
  const wall = building('cragwall');
  for (const [from, to] of stretches()) {
    // Just into the palace's end, for the stretch that runs on behind it to the keep.
    const wing = WING.from + 0.02 + Math.PI * 2 * Math.round((from - WING.from) / (Math.PI * 2));
    const end = wing > from && wing < to ? wing : to;
    const count = Math.round((end - from) / LENGTH);
    const turn = (end - from) / count;
    // A hair longer than that, each into the next, so that no joint shows light.
    const along = (1.001 * Math.tan(turn / 2)) / Math.tan(LENGTH / 2);
    for (let k = 0; k < count; k++) {
      const a = from + turn * (k + 0.5);
      const [x, z] = around(castle.walls, a);
      const frame = standing({ x, y: FLOOR, z, ry: Math.PI / 2 - a });
      const name = k % 2 ? 'b' : 'a';
      const own = wall.hinge(name);
      frame.multiply(stretched(k % 4 > 1 ? -along : along, 1, 1)).multiply(moved(-own.x, -own.y, -own.z));
      setDown(parts, wall, frame, [name]);
    }
    // Solid in short pieces round the curve.
    const pieces = Math.ceil((to - from) / 0.15);
    for (let k = 0; k < pieces; k++) {
      const [ax, az] = around(castle.walls, from + ((to - from) * k) / pieces);
      const [bx, bz] = around(castle.walls, from + ((to - from) * (k + 1)) / pieces);
      obstacles.push({ ax, az, bx, bz, radius: 1 });
      // Boxes are what the camera keeps out of, so one lies within each piece.
      obstacles.push({
        x: (ax + bx) / 2,
        z: (az + bz) / 2,
        halfX: Math.hypot(bx - ax, bz - az) / 2,
        halfZ: 0.95,
        rotation: Math.atan2(az - bz, bx - ax),
        radius: 0,
        tall: TALL.wall,
      });
    }
  }
}

/** The gate tower over the way in, its front towards the courtyard. Returns the roof over its passage. */
function gateTower(parts, obstacles) {
  const { x, z, rotation } = gate;
  building('craggate').add(parts, { x, y: FLOOR, z, ry: rotation });
  const frame = localFrame(x, z, rotation);
  const halfZ = (GATE.in - GATE.out) / 2;
  const mid = (GATE.in + GATE.out) / 2;
  // The piers either side of the passage.
  const pier = GATE.half - GATE.passage;
  for (const side of [-1, 1])
    obstacles.push({
      ...frame(side * (GATE.passage + pier / 2), mid),
      halfX: pier / 2,
      halfZ,
      rotation,
      radius: 0,
      tall: TALL.gate,
    });
  return roofOverBox({
    ...frame(0, mid),
    halfX: GATE.passage,
    halfZ,
    rotation,
    floor: FLOOR,
    height: () => FLOOR + GATE.clear,
  });
}

/** The keep, the edge of its wall towards the gate. */
function keep(parts, obstacles) {
  const { x, z, radius } = tower;
  building('cragkeep').add(parts, { x, y: FLOOR, z, ry: Math.atan2(gate.x - x, gate.z - z) });
  obstacles.push({ x, z, radius });
  // And the boxes within it that the camera keeps out of.
  for (const rotation of [0, Math.PI / 4])
    obstacles.push({ x, z, halfX: radius * 0.7, halfZ: radius * 0.7, rotation, radius: 0, tall: TALL.keep });
}

/** The palace wing along the wall south of the keep: two straight lengths round the curve. */
function palace(parts, obstacles) {
  const middle = (WING.from + WING.to) / 2;
  const [x, z] = around(WING.at, middle);
  building('cragpalace').add(parts, { x, y: FLOOR, z, ry: -Math.PI / 2 - middle });
  const span = (WING.to - WING.from) / 2;
  for (const a of [middle - span / 2, middle + span / 2]) {
    const [px, pz] = around((WING.inner + WING.outer) / 2, a);
    // Long enough along its outer face to meet the next length there, and a little more.
    const halfX = WING.outer * Math.tan(span / 2) + 0.2;
    obstacles.push({
      x: px,
      z: pz,
      halfX,
      halfZ: (WING.outer - WING.inner) / 2,
      rotation: Math.PI / 2 - a,
      radius: 0,
      tall: TALL.palace,
    });
  }
}

export const buildGorgeCastle = (group, obstacles) => runToEnd(gorgeCastleSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* gorgeCastleSlices(group, obstacles) {
  const parts = new PartsBuilder();
  curtain(parts, obstacles);
  yield 'gorgecastle';
  const passage = gateTower(parts, obstacles);
  keep(parts, obstacles);
  yield 'gorgecastle';
  palace(parts, obstacles);
  yield 'gorgecastle';
  const mesh = parts.mesh();
  mesh.name = 'gorge-castle';
  group.add(mesh);
  return { roofs: [passage] };
}
