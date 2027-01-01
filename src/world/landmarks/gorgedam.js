// The gorge's dam (GORGE.dam), after the big concrete dams on the Vltava: a curved wall of pale
// concrete across the head of the river's gorge, convex to the reservoir. Its upstream face stands
// straight up out of the water and its downstream face is battered down to the river, both cast in
// lifts with a joint between each two and cut into blocks along the dam, each block a shade of its
// own. The road runs along the crest between two railings of concrete posts and rails, with lamps on
// piers along them.
// In the middle the spillway's three bays open under the crest between piers, their gates raised
// and their hoists in little white houses on top, and a calm sheet of water slides from under the gates
// down the chute between low walls into the stilling basin at the foot, from which it spills over a
// low sill into the river. Beside the basin the power station stands against the dam's foot, a tall
// plain hall with tall windows, fed by three penstocks out of the face. The keeper's house stands at the
// north end of the crest, and a line of buoys floats across the water before the dam.
//
// All of it but the water is made in Blender: the wall in blocks as long as the real one's castings (models/damcrest.py),
// the spillway's headworks, chute and basin (damspill.py), the railings (damrail.py), the power station's hall
// (damstation.py) and the pipes into it (damintake.py), and the buoys (buoys.py). Here is where each stands and what it stops.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { GORGE } from '../layout.js';
import { terrainHeight, waterLevel } from '../terrain.js';
import { PartsBuilder, localFrame } from '../build.js';
import { building } from './homes.js';
import { moved, setDown, standing, stretched } from './setdown.js';

const { dam, road, level, gatehouse, station } = GORGE;

/** The concrete stands this far above the ground's own crest, so the ground never shows through it. */
const LIFT = 0.2;
const TOP = dam.crest + LIFT;
/** The road's crest, by distance along it, and how far either side of its middle the railings stand. */
const CREST = { from: dam.road.from, to: dam.road.to };
const PARAPET = 4.8;
/** The top of the kerbs the railings stand on. */
const KERB = TOP + 0.3;
/** How long a bay of the railing is as it is modelled: here each is drawn out to reach the next. */
const BAY = 2.5;
/** How long a block of the wall is along the dam's line as it is modelled. */
const BLOCK = 10;

/**
 * The spillway down the middle of the downstream face, as far as what is modelled of it leaves to be said here: it is solid
 * from `from` metres downstream of the dam's line to `basin`; the water comes over the `lip` under the gates and runs down the
 * chute `half` metres either side of the middle, between walls that reach `outer`; the headworks end at `head`, where the
 * lengths of the `chute` begin, each that long; those of the basin are `length`, and the `end` of it is a wall with a gap
 * `sill` metres either side of the middle. `bays` is where the three bays are across it.
 */
const SPILLWAY = {
  from: 5.2,
  lip: 7.8,
  head: 11.8,
  chute: 3.76,
  length: 3.5,
  basin: 34,
  end: 0.6,
  half: 6,
  outer: 6.6,
  sill: 4.6,
  bays: [-4.3, 0, 4.3],
};

/**
 * The power station against the dam's foot north of the basin, laid out by how far south of the dam's
 * middle line (`lat`) and how far downstream of its line (`out`) it reaches; and its penstocks, each
 * by how far south of the middle line it leaves the face, and how far downstream of the line.
 */
const STATION = {
  lat: [-19.6, -6.6],
  out: [dam.toe + 0.58, dam.toe + 9.98],
  penstocks: [-17, -13.1, -9.2],
  intake: 12.5,
};

/** The height of the downstream face `out` metres downstream of the dam's line. */
const faceY = out => TOP - Math.max(0, out - dam.half) / dam.batter;
/** The height of the spillway's chute `out` metres downstream of the line. */
const chuteY = out => faceY(out) + 0.25;
/** A point `lat` metres south of the dam's middle line (the line due west through the middle of its arc) and `out` downstream of its line. */
const byLat = (lat, out) => dam.at(Math.asin(lat / (dam.r - out)), out);
const ground = p => terrainHeight(p.x, p.z);
/** The lowest ground under a box `halfX` by `halfZ` about (x, z), turned by `rotation`, at its corners and middle. */
function lowest(x, z, halfX, halfZ, rotation = 0) {
  const frame = localFrame(x, z, rotation);
  let low = ground({ x, z });
  for (const lx of [-halfX, halfX]) for (const lz of [-halfZ, halfZ]) low = Math.min(low, ground(frame(lx, lz)));
  return low;
}

/** Triangles for a surface, each wound to face along the direction given with it. */
function surface() {
  const positions = [];
  const triangle = (a, b, c, facing) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const along = n[0] * facing[0] + n[1] * facing[1] + n[2] * facing[2];
    positions.push(...a, ...(along >= 0 ? [...b, ...c] : [...c, ...b]));
  };
  return {
    triangle,
    /** A four-sided face with its corners in order round it. */
    quad(a, b, c, d, facing) {
      triangle(a, b, c, facing);
      triangle(a, c, d, facing);
    },
    geometry() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.computeVertexNormals();
      return geometry;
    },
  };
}

/** How far round the dam the railing on `side` (1: the reservoir's) begins and ends. */
function railed(side, downstreamFrom) {
  return [side > 0 ? CREST.from : downstreamFrom, CREST.to].map(s => {
    const p = road.offset(s, side * PARAPET);
    return dam.local(p.x, p.z).turn;
  });
}

/** How far (x, z) is from the edge of a box obstacle's rectangle: 0 inside it. */
function boxGap(box, x, z) {
  const [cos, sin] = [Math.cos(box.rotation), Math.sin(box.rotation)];
  const [dx, dz] = [x - box.x, z - box.z];
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;
  return Math.hypot(Math.max(0, Math.abs(lx) - box.halfX), Math.max(0, Math.abs(lz) - box.halfZ));
}

/** Where the downstream parapet begins: far enough along the crest to leave a wide way past the gatehouse. */
function downstreamStart(house) {
  for (let s = CREST.from; s < CREST.from + 30; s += 0.5) {
    const p = road.offset(s, -PARAPET);
    if (boxGap(house, p.x, p.z) > 6.2) return s;
  }
  return CREST.from + 30;
}

/** Sets down the piece `name` of a kit with its origin at { x, y, z, ry }, drawn out to `along` of its length: mirrored if that is less than 0. */
function lay(parts, kit, name, place, along = 1) {
  const own = kit.hinge(name);
  setDown(
    parts,
    kit,
    standing(place)
      .multiply(stretched(along, 1, 1))
      .multiply(moved(-own.x, -own.y, -own.z)),
    [name],
  );
}

/**
 * The wall itself (models/damcrest.py), in the blocks it was cast in: round the whole crest on the side of the reservoir, and
 * on the side of the river out from both sides of the spillway, first the one block that is seen down to the river, then
 * those that the hillside soon covers. Those south of it are the mirror image of those north of it.
 */
function wall(parts, obstacles, downstreamFrom) {
  const kit = building('damcrest');
  const block = (name, from, to, lake, mirrored = false) => {
    const turn = (from + to) / 2;
    const out = [Math.cos(turn), -Math.sin(turn)].map(v => (lake ? -v : v));
    const along = (dam.r * Math.tan(Math.abs(to - from) / 2)) / (BLOCK / 2);
    lay(parts, kit, name, { ...dam.at(turn), y: TOP, ry: Math.atan2(...out) }, mirrored ? -along : along);
  };
  // From one turn round the dam to another in blocks as near their own length as goes, an `a` and a `b` by turns: the lime on
  // a joint is half on the one and half on the other.
  const row = (side, from, to, mirrored) => {
    const count = Math.max(1, Math.round((Math.abs(to - from) * dam.r) / BLOCK));
    for (let k = 0; k < count; k++) {
      const [a, b] = [k, k + 1].map(n => from + ((to - from) * n) / count);
      // Every other one has iron rungs, where the water under them is deep enough for a boat.
      const boats = side === 'lake' && ground(dam.at((a + b) / 2, -dam.half - 1)) < level - 2;
      block(`${side}.${k % 2 ? (boats ? 'c' : 'b') : 'a'}`, a, b, side === 'lake', mirrored);
    }
  };
  row('lake', ...railed(1, downstreamFrom), false);
  const beside = Math.asin(SPILLWAY.outer / (dam.r - dam.half));
  const beyond = beside + 2 * Math.atan(BLOCK / 2 / dam.r);
  railed(-1, downstreamFrom).forEach((end, k) => {
    const side = k ? 1 : -1;
    block('face', side * beside, side * beyond, false, side > 0);
    row('valley', side * beyond, end, side > 0);
    // Solid where the hillside leaves it bare: beside the spillway down to the river, and along under the crest.
    obstacles.push({
      ...inSpillway((side * (SPILLWAY.outer + 12.5)) / 2, (SPILLWAY.from + dam.toe) / 2),
      halfX: (dam.toe - SPILLWAY.from) / 2,
      halfZ: (12.5 - SPILLWAY.outer) / 2,
      rotation: 0,
      radius: 0,
    });
    const edge = Array.from({ length: 9 }, (_, n) => dam.at(side * beside + ((end - side * beside) * n) / 8, 5.7));
    for (const [n, a] of edge.slice(0, -1).entries())
      obstacles.push({ ax: a.x, az: a.z, bx: edge[n + 1].x, bz: edge[n + 1].z, radius: 0.8 });
  });
}

/**
 * The railings along the crest either side of the road (models/damrail.py), each with its kerb a hand over the road,
 * with the pillars at their ends, their lamps, and the obstacles along them.
 */
function railings(parts, obstacles, downstreamFrom) {
  const rail = building('damrail');
  const set = (name, { x, z }, dx, dz, along) =>
    lay(parts, rail, name, { x, y: KERB, z, ry: Math.atan2(-dz, dx) }, along);
  for (const side of [-1, 1]) {
    const from = side > 0 ? CREST.from : downstreamFrom;
    const count = Math.round((CREST.to - from) / BAY);
    const line = Array.from({ length: count + 1 }, (_, k) =>
      road.offset(from + ((CREST.to - from) * k) / count, side * PARAPET),
    );
    let along = null;
    for (let k = 0; k < count; k++) {
      const [a, b] = [line[k], line[k + 1]];
      along = [b.x - a.x, b.z - a.z];
      if (!k) set('pillar', a, ...along);
      set('bay', a, ...along, Math.hypot(...along) / BAY);
      // Solid all along, in pieces as short as the bays, so that none comes nearer the road where the crest curves.
      obstacles.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.25 });
      // A lamp every eight bays, those on one side halfway between those on the other.
      if (k > 1 && k < count - 1 && k % 8 === (side > 0 ? 4 : 0)) set('lamp', a, ...along);
    }
    set('pillar', line[count], ...along);
  }
}

/** The basin's water level: a little over the river where it leaves, and over the ground anywhere inside its walls. */
function basinLevel() {
  const p = byLat(0, SPILLWAY.basin + 1);
  let river = waterLevel(p.x, p.z);
  if (!Number.isFinite(river)) river = dam.foot;
  let floor = -Infinity;
  for (let o = dam.toe; o <= SPILLWAY.basin - 0.6; o += 0.8)
    for (let lat = -SPILLWAY.half + 0.2; lat <= SPILLWAY.half - 0.2; lat += 0.8)
      floor = Math.max(floor, ground(byLat(lat, o)));
  return { basin: Math.max(river + 0.06, floor + 0.08), river };
}

/** A point of the spillway, which runs straight out from the middle of the dam: `lat` metres south and `out` downstream of its line. */
const inSpillway = (lat, out) => ({ x: dam.cx - dam.r + out, z: dam.cz + lat });

/**
 * The spillway (models/damspill.py): its headworks with the gates, the chute and the basin, each in lengths one behind the
 * other, and the sill; the houses of the hoists on top of it (models/hoisthouse.py), and the water.
 */
function spillway(parts, water, obstacles) {
  const { half, outer, bays, from, lip, basin, sill } = SPILLWAY;
  const levels = basinLevel();
  const kit = building('damspill');
  const set = (name, out, y, along = 1) => {
    const own = kit.hinge(name);
    const frame = standing({ ...inSpillway(0, out), y, ry: Math.PI / 2 }).multiply(stretched(1, 1, along));
    setDown(parts, kit, frame.multiply(moved(-own.x, -own.y, -own.z)), [name]);
  };
  set('head', 0, TOP);
  for (const lat of bays)
    building('hoisthouse').add(parts, { ...inSpillway(lat, 6.7), y: TOP + 0.03, ry: -Math.PI / 2 });
  // Down to where the chute goes under the water of the basin.
  const into = dam.half + (TOP + 0.25 - levels.basin) * dam.batter;
  let out = SPILLWAY.head;
  for (; out < into; out += SPILLWAY.chute) set('chute', out, chuteY(out));
  const end = basin - SPILLWAY.end;
  const count = Math.round((end - out) / SPILLWAY.length);
  const long = (end - out) / count;
  for (let k = 0; k < count; k++) set('basin', out + k * long, levels.basin, long / SPILLWAY.length);
  // A little lower, so that the water has a way over it.
  set('sill', end, levels.basin - 0.06);
  // It is solid from the crest's edge to the basin's end, walls and all.
  obstacles.push({
    ...inSpillway(0, (from + basin) / 2),
    halfX: (basin - from) / 2,
    halfZ: outer,
    rotation: 0,
    radius: 0,
  });

  // The water: a sheet sliding from under the gates down the chute, streaked along its length,
  // levelling out in the basin and spilling over the sill into the river.
  const at = (lat, o, y) => {
    const p = inSpillway(lat, o);
    return [p.x, y, p.z];
  };
  const strips = 12;
  const flow = [{ o: lip - 0.8, y: chuteY(lip) + 0.1 }];
  for (let o = lip; o < into - 0.5; o += 1.6) flow.push({ o, y: chuteY(o) + 0.1 });
  flow.push({ o: into + 0.1, y: levels.basin });
  flow.push({ o: end, y: levels.basin });
  flow.push({ o: basin + 0.05, y: levels.basin });
  flow.push({ o: basin + 0.9, y: levels.river + 0.03 });
  for (let k = 0; k < flow.length - 1; k++) {
    const [a, b] = [flow[k], flow[k + 1]];
    // At the sill only the middle spills, as wide as the gap in the basin's end.
    const width = a.o >= end ? sill - 0.02 : half;
    for (let j = 0; j < strips; j++) {
      const [l0, l1] = [-width + (2 * width * j) / strips, -width + (2 * width * (j + 1)) / strips];
      water.push({ corners: [at(l0, a.o, a.y), at(l1, a.o, a.y), at(l1, b.o, b.y), at(l0, b.o, b.y)], strip: j });
    }
  }
}

/**
 * The power station at the dam's foot (models/damstation.py): its hall, its front towards the yard and its floor level with
 * it, and the penstocks down the dam's face into its back (models/damintake.py); and what is solid of them.
 */
function powerStation(parts, obstacles) {
  const lat = (STATION.lat[0] + STATION.lat[1]) / 2;
  const out = (STATION.out[0] + STATION.out[1]) / 2;
  const turn = Math.asin(lat / (dam.r - out));
  const middle = dam.at(turn, out);
  const halfX = (STATION.out[1] - STATION.out[0]) / 2;
  const halfZ = (STATION.lat[1] - STATION.lat[0]) / 2;
  for (const name of ['damstation', 'damintake'])
    building(name).add(parts, { ...middle, y: station.height + 0.1, ry: turn + Math.PI / 2 });
  obstacles.push({ x: middle.x, z: middle.z, halfX, halfZ, rotation: turn, radius: 0 });
  // The block on the face that the pipes come out of.
  const [south, north] = [Math.min(...STATION.penstocks) - 1.8, Math.max(...STATION.penstocks) + 4];
  const p = localFrame(
    middle.x,
    middle.z,
    turn,
  )(STATION.intake + 0.6 - (out - halfX) - halfX, (south + north) / 2 - lat);
  obstacles.push({ x: p.x, z: p.z, halfX: 1.5, halfZ: (north - south) / 2, rotation: turn, radius: 0 });
}

/** The keeper's house at the north end of the crest (models/damhouse.py), its gable towards the road; returns its obstacle. */
function keepersHouse(parts, obstacles) {
  const { x, z, rotation } = gatehouse;
  const [halfX, halfZ, mid] = [3.3, 3.7, -1.7];
  const at = localFrame(x, z, rotation)(0, mid);
  building('damhouse').add(parts, { x: at.x, y: lowest(at.x, at.z, halfX, halfZ, rotation), z: at.z, ry: rotation });
  const box = { x: at.x, z: at.z, halfX, halfZ, rotation, radius: 0 };
  obstacles.push(box);
  return box;
}

/** A line of buoys across the water before the dam (models/buoys.py), on a rope from the one shore to the other, a float at either end. */
function buoys(parts) {
  const kit = building('buoys');
  const line = [];
  for (let turn = -0.3; turn <= 0.3001; turn += 0.05) {
    const p = dam.at(turn, -24);
    if (terrainHeight(p.x, p.z) < level - 1.5 && Math.abs(waterLevel(p.x, p.z) - level) < 0.05) line.push(p);
  }
  for (const [k, p] of line.slice(0, -1).entries()) {
    const [dx, dz] = [line[k + 1].x - p.x, line[k + 1].z - p.z];
    lay(parts, kit, 'length', { ...p, y: level, ry: Math.atan2(-dz, dx) }, Math.hypot(dx, dz) / 9);
  }
  lay(parts, kit, 'float', { ...line[0], y: level, ry: -Math.PI / 2 }, -1);
  lay(parts, kit, 'float', { ...line.at(-1), y: level, ry: -Math.PI / 2 });
}

export const buildGorgeDam = (group, obstacles) => runToEnd(gorgeDamSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* gorgeDamSlices(group, obstacles) {
  const build = new PartsBuilder({ bevel: 0.06 });
  const water = [];

  const house = keepersHouse(build, obstacles);
  const downstreamFrom = downstreamStart(house);
  wall(build, obstacles, downstreamFrom);
  yield 'gorgedam';
  railings(build, obstacles, downstreamFrom);
  yield 'gorgedam';
  spillway(build, water, obstacles);
  yield 'gorgedam';
  powerStation(build, obstacles);
  yield 'gorgedam';
  buoys(build);
  yield 'gorgedam';

  const pieces = build.mesh();
  yield 'gorgedam';
  pieces.name = 'gorge-dam-buildings';
  group.add(pieces);
  // The water, in one mesh of its own: streaks of a paler blue-green down the chute, plain in the basin.
  const sheet = surface();
  const shades = [];
  for (const { corners, strip } of water) {
    sheet.quad(...corners, [0, 1, 0]);
    shades.push(strip, strip);
  }
  const colours = ['#8fc4c3', '#a6d3d0', '#86bcbc', '#9ccbc8'];
  let k = 0;
  const flowing = new PartsBuilder().add(sheet.geometry(), () => colours[shades[k++] % 4]);
  const waterMaterial = new THREE.MeshLambertMaterial({
    color: '#ffffff',
    vertexColors: true,
    emissive: '#285f63',
    emissiveIntensity: 0.3,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
  });
  const spill = flowing.mesh({ material: waterMaterial, castShadow: false });
  spill.name = 'gorge-dam-spillway';
  group.add(spill);

  return {
    /** Lets the water darken with the sky. */
    update(dt, night = 0) {
      waterMaterial.emissiveIntensity = 0.3 * (1 - night);
    },
  };
}
