// The yard in front of the mine's south portal in the mountains (see MOUNTAINS.mineYard and
// mtnmine.js): a headframe over a shaft, whose wheels turn slowly as the cage goes down the shaft
// and comes up again; the winding house behind it, with smoke from its chimney; a shed with timber
// props stacked beside it; the rails out of the portal to three ore wagons at their end; a spoil
// heap in the corner under the valley's sides; and a lamp on a post. A miner by the shaft waves to a
// car that stops near, and at night the windows and the lamps are lit.
import * as THREE from 'three';
import { createRandom, smoothstep, valueNoise } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { MOUNTAINS } from '../layout.js';
import { PartsBuilder } from '../build.js';
import { framer } from './frame.js';
import { createSmokes } from './footkit.js';
import { measuresOf } from '../people.js';
import { UPRIGHT, arm, inPlace, person, place, shoulderOf } from './footfolk.js';
import { MINE_FLOOR, MINE_PATH, boreEnd } from '../mineplan.js';
import { building } from './homes.js';
import { addCart } from './mine.js';
import { between } from './mtnmine.js';

const M = MOUNTAINS;
const F = MINE_FLOOR;

const SNOW = '#eef3f8';
const YELLOW = '#e2b23a';
const OLD_PAINT = '#6a645b';

/** A point of the yard `a` metres north of the hall and `c` east of it (the land's frame), at height `y`. */
function yard(a, c, y = F) {
  const [x, z] = M.at(a, c);
  return { x, y, z };
}

/** The shaft, under the edge of the headframe's wheel, and the wheel, the deck it stands on and the cage's way down. */
const SHAFT = { a: -70.6, c: 409 };
const WHEEL = { radius: 1.5, y: F + 14.5 };
/** How far the cage goes down the shaft, and how long it waits at the top, goes down, waits and comes up again. */
const DEPTH = 5.2;
const CYCLE = { top: 8, down: 14, bottom: 7, up: 14 };
/** Where the rope comes out of the winding house's north wall. */
const HOUSE_ROPE = { a: -88, y: F + 3.9 };

/** How far the cage is down the shaft at `time`. */
function cageTravel(time) {
  const { top, down, bottom, up } = CYCLE;
  const t = time % (top + down + bottom + up);
  if (t < top) return 0;
  if (t < top + down) return DEPTH * smoothstep((t - top) / down, 0, 1);
  if (t < top + down + bottom) return DEPTH;
  return DEPTH * (1 - smoothstep((t - top - down - bottom) / up, 0, 1));
}

/** The two ropes over the headframe's sheaves lie this far either side of its middle: the cage hangs from the western one. */
const APART = 0.4;

/** A wire rope drawn tight from `a` to `b`. */
const rope = (parts, a, b) => building('boreworks').addAt(parts, 'rope', between(a, b));

/**
 * The rope from the winding house up over a wheel whose hub is at northing `wheelA`, along the easting `c`,
 * as far as where it meets the wheel.
 */
function houseRope(parts, wheelA, c) {
  const [da, dy] = [wheelA - HOUSE_ROPE.a, WHEEL.y - HOUSE_ROPE.y];
  const length = Math.hypot(da, dy);
  const turn = Math.asin(WHEEL.radius / length);
  const run = Math.sqrt(length * length - WHEEL.radius ** 2);
  const [ua, uy] = [
    (da * Math.cos(turn) - dy * Math.sin(turn)) / length,
    (da * Math.sin(turn) + dy * Math.cos(turn)) / length,
  ];
  rope(parts, yard(HOUSE_ROPE.a - 0.1, c, HOUSE_ROPE.y), yard(HOUSE_ROPE.a + ua * run, c, HOUSE_ROPE.y + uy * run));
}

/**
 * The headframe over the shaft, its wheels turning as the cage goes down and comes up. Its model has two sheaves
 * side by side: over one runs the rope the cage hangs from, over the other the one to its counterweight,
 * which goes the other way out of sight in the shaft.
 */
function* buildHeadframe(parts, thin, group, obstacles) {
  const { a: A, c: C } = SHAFT;
  const model = building('headframe');
  const middle = yard(A, C);
  yield 'headframe';
  model.add(parts, middle, ['body']);
  yield 'headframe';
  const wheels = ['wheel', 'wheel.b'].map((name, i) => {
    const sheave = new PartsBuilder();
    model.addAlone(sheave, name);
    const mesh = sheave.mesh();
    mesh.name = 'sheave';
    mesh.position.copy(model.hinge(name)).add(middle);
    return { mesh, way: i ? 1 : -1 };
  });
  const cab = new PartsBuilder();
  model.addAlone(cab, 'cage');
  const lift = cab.mesh();
  const hang = C - APART;
  for (const c of [hang, C + APART]) houseRope(thin, A - WHEEL.radius, c);
  rope(thin, yard(A, C + APART, F + 0.5), yard(A, C + APART, WHEEL.y));
  lift.name = 'cage';
  const hanging = new PartsBuilder();
  rope(hanging, { x: 0, y: -0.5, z: 0 }, { x: 0, y: 0.5, z: 0 });
  const drop = hanging.mesh({ castShadow: false });
  const foot = yard(A, hang);
  drop.position.set(foot.x, 0, foot.z);
  lift.position.set(foot.x, F + 1.05, foot.z);
  group.add(...wheels.map(wheel => wheel.mesh), drop, lift);

  // Solid from the far side of the collar to the struts' feet.
  const solid = yard(A - 3.8, C);
  obstacles.push({ x: solid.x, z: solid.z, halfX: 2.2, halfZ: 6.1, rotation: 0, radius: 0 });

  return {
    update(time) {
      const travel = cageTravel(time);
      for (const { mesh, way } of wheels) mesh.rotation.x = (way * travel) / WHEEL.radius;
      lift.position.y = F + 1.05 - travel;
      const bottom = lift.position.y + 2.5;
      drop.position.y = (WHEEL.y + bottom) / 2;
      drop.scale.y = WHEEL.y - bottom;
    },
  };
}

/**
 * The winding house behind the headframe, its back to the valley's side: its long north wall
 * towards the headframe, with the rope coming out of it, and its gable end to the yard, with the
 * door. A chimney on its roof smokes.
 */
function buildWindingHouse(parts, group, obstacles) {
  const centre = yard(-92, 411.05);
  const frame = framer({ x: centre.x, z: centre.z, rotation: Math.PI / 2 }, F);
  const { at } = frame;
  const [width, depth] = [8, 11.1];
  building('windinghouse').add(parts, { ...centre, ry: -Math.PI / 2 });
  // The chimney goes up through the south slope near the back.
  const mouth = at(-1.6, 9.1, 3.4);
  const smoke = createSmokes(group, [{ x: mouth.x, y: mouth.y, z: mouth.z }], {
    puffs: 5,
    rate: 0.07,
    rise: 7,
    size: 0.42,
  });
  obstacles.push({
    x: centre.x,
    z: centre.z,
    halfX: width / 2 + 0.1,
    halfZ: depth / 2 + 0.1,
    rotation: Math.PI / 2,
    radius: 0,
  });
  return smoke;
}

/** The shed on the west side of the yard, its door to the yard, with timber props stacked along its north wall. */
function buildShed(parts, obstacles) {
  const centre = yard(-100, 369.25);
  const frame = framer({ x: centre.x, z: centre.z, rotation: Math.PI / 2 }, F);
  const { at, local } = frame;
  const [width, depth] = [8, 6.5];
  building('mineshed').add(parts, { ...centre, ry: Math.PI / 2 });
  // The props: three layers of round timbers, held by stakes, along its north wall.
  const stack = at(width / 2 + 0.76, 0, 0);
  building('mineyard').add(parts, { x: stack.x, y: F, z: stack.z, ry: Math.PI / 2 }, ['props']);
  const middle = local(0.8, 0);
  obstacles.push({ x: middle.x, z: middle.z, halfX: 4.95, halfZ: depth / 2 + 0.1, rotation: Math.PI / 2, radius: 0 });
}

/**
 * The rails out of the portal across the yard, from the line in the mine's floor to the rail bed
 * (MOUNTAINS.railBed) and along it to a buffer at its end, with three loaded wagons standing there.
 */
function buildRails(parts, obstacles) {
  const start = MINE_PATH.offset(boreEnd('south', -2.1) + 0.1, -2.1);
  const bed = M.railBed;
  const end = bed.at(bed.length - 0.6);
  const curve = new THREE.CatmullRomCurve3(
    [
      [start.x, start.z],
      [yard(-62, 393).x, yard(-62, 393).z],
      [yard(-72, 394.2).x, yard(-72, 394.2).z],
      ...[0.35, 0.6, 0.8].map(t => [bed.at(bed.length * t).x, bed.at(bed.length * t).z]),
      [end.x, end.z],
    ].map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    'centripetal',
  );
  const points = curve.getSpacedPoints(Math.ceil(curve.getLength() / 0.8));
  // From the mine's floor down to the yard's over the first few metres.
  const height = i => F + 0.07 * Math.max(0, 1 - i / 4);
  const track = building('boreworks');
  for (let i = 0; i < points.length - 1; i++) {
    const [p, q] = [points[i], points[i + 1]];
    if (i < 4) track.addAt(parts, 'rail', between({ ...p, y: height(i) }, { ...q, y: height(i + 1) }, 0.8));
    else track.add(parts, { x: p.x, y: F, z: p.z, ry: Math.atan2(q.x - p.x, q.z - p.z) }, ['rail']);
  }
  // The buffer at the end, and the wagons standing against it.
  const last = points.at(-1);
  const before = points.at(-2);
  const ry = Math.atan2(last.x - before.x, last.z - before.z);
  const [fx, fz] = [Math.sin(ry), Math.cos(ry)];
  const ahead = (d, side = 0) => ({ x: last.x + fx * d + fz * side, z: last.z + fz * d - fx * side });
  building('mineyard').add(parts, { ...ahead(0.15), y: F, ry }, ['buffer']);
  for (let n = 0; n < 3; n++) {
    const at = { ...ahead(-1.05 - n * 2.15), y: F + 0.06, ry };
    addCart(parts, at, { color: n === 1 ? OLD_PAINT : undefined, loaded: true });
  }
  const [p, q] = [ahead(-6.2), ahead(0.4)];
  obstacles.push({ ax: p.x, az: p.z, bx: q.x, bz: q.z, radius: 0.75 });
}

/** The spoil heap in the yard's far corner: rubble, grey and brown, with snow lying on its top. */
function buildSpoilHeap(parts, obstacles) {
  const centre = yard(-114, 410.5);
  const random = createRandom(4107);
  const [rings, around] = [6, 18];
  const reach = t => 6.4 + 0.5 * Math.sin(t * 2 + 0.6) + 0.3 * Math.sin(t * 5 + 1.9);
  const corners = [];
  for (let i = 0; i <= rings; i++) {
    const row = [];
    for (let k = 0; k < around; k++) {
      const t = (k / around) * Math.PI * 2;
      const r = i / rings;
      const lump = i > 0 && i < rings ? (random() - 0.5) * 0.5 : 0;
      const y = i === rings ? F - 0.3 : F + 5 * (1 - r ** 1.6) + lump;
      const out = reach(t) * r * (i === rings ? 1.04 : 1);
      row.push(new THREE.Vector3(centre.x + Math.cos(t) * out * 0.85, y, centre.z + Math.sin(t) * out * 1.08));
    }
    corners.push(row);
  }
  const positions = [];
  const push = (...vs) => vs.forEach(v => positions.push(v.x, v.y, v.z));
  for (let i = 0; i < rings; i++) {
    for (let k = 0; k < around; k++) {
      const [a, b] = [corners[i][k], corners[i][(k + 1) % around]];
      const [c, d] = [corners[i + 1][k], corners[i + 1][(k + 1) % around]];
      if (i > 0) push(a, c, b);
      push(b, c, d);
    }
  }
  // Closed underneath, below the ground.
  const under = new THREE.Vector3(centre.x, F - 0.3, centre.z);
  for (let k = 0; k < around; k++) push(corners[rings][k], under, corners[rings][(k + 1) % around]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  const rubble = ['#77726a', '#6a6259', '#857b6e', '#6f6c66'];
  parts.add(geometry, (x, y, z) => {
    const snowLine = F + 3.2 + valueNoise(x * 0.6, z * 0.6, 41) * 1.4;
    return y > snowLine ? SNOW : rubble[Math.floor(valueNoise(x * 1.7, z * 1.7, 7) * 4) % 4];
  });
  const [p, q] = [yard(-110.8, 410.5), yard(-117.2, 410.5)];
  obstacles.push({ ax: p.x, az: p.z, bx: q.x, bz: q.z, radius: 6.1 });
}

/** The lamp on a post between the headframe and the rails, its lamp over the yard. */
function buildLampPost(parts, obstacles) {
  const foot = yard(-84, 399.5);
  // Its bracket reaches west, over the yard.
  building('mineyard').add(parts, foot, ['lamp']);
  obstacles.push({ x: foot.x, z: foot.z, radius: 0.32 });
}

/** Builds it all at once (see mountainYardSlices). */
export const buildMountainYard = (group, obstacles) => runToEnd(mountainYardSlices(group, obstacles));

/** Builds the mine's yard, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* mountainYardSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.04 });
  const thin = new PartsBuilder();
  const lamps = new PartsBuilder();
  const headframe = yield* buildHeadframe(parts, thin, group, obstacles);
  yield 'headframe';
  const smoke = buildWindingHouse(parts, group, obstacles);
  yield 'house';
  buildShed(parts, obstacles);
  yield 'shed';
  buildRails(parts, obstacles);
  yield 'rails';
  buildSpoilHeap(parts, obstacles);
  yield 'heap';
  buildLampPost(parts, obstacles);

  // The miner by the shaft, in a yellow helmet with a lamp on it, whose right arm is a mesh of its
  // own, so he can wave.
  const jacket = '#c06a3e';
  const ry = -Math.PI / 2;
  const miner = yard(SHAFT.a, SHAFT.c - 2.6);
  // He looks straight ahead, so that the pane of his lamp sits on its glass.
  const who = {
    role: 'miner',
    jacket,
    trousers: jacket,
    hat: YELLOW,
    beard: true,
    arms: 'left',
    pose: { ...UPRIGHT, head: {} },
  };
  place(parts, person(who), { ...miner, ry });
  // The lamp on his helmet glows: a pane just before its glass.
  const brow = inPlace({ x: 0, y: (measuresOf('man')?.height ?? 1.75) - 0.024, z: 0.176 }, { ...miner, ry });
  lamps.box(0.045, 0.045, 0.012, '#ffffff', { ...brow, ry });
  const waving = new THREE.Group();
  waving.add(arm(who).mesh());
  const hung = inPlace({ ...shoulderOf(who), z: 0 }, { ...miner, ry });
  waving.position.set(hung.x, hung.y, hung.z);
  waving.rotation.y = ry;
  yield 'miner';

  const lampMaterial = new THREE.MeshLambertMaterial({ color: '#fff3ce', emissive: '#ffd88e', emissiveIntensity: 0 });
  group.add(parts.mesh(), thin.mesh(), lamps.mesh({ material: lampMaterial, castShadow: false }), waving);

  const state = { time: 0, wave: 0 };
  function update(dt, night = 0, player = null) {
    state.time += dt;
    headframe.update(state.time);
    smoke.update(state.time);
    // The miner waves to a car that has stopped near him, and puts his arm down when it drives on.
    const stopped =
      player && Math.hypot(player.x - miner.x, player.z - miner.z) < 18 && Math.abs(player.speed ?? 0) < 1.5;
    state.wave += ((stopped ? 1 : 0) - state.wave) * Math.min(1, dt * 3);
    waving.rotation.z = state.wave * (2.5 + Math.sin(state.time * 7) * 0.35);
    lampMaterial.emissiveIntensity = night * 1.6;
  }
  update(0.001);
  return { update };
}
