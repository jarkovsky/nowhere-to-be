import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createTrailerState, stepTrailer, swingClear } from '../src/core/trailer.js';
import { createCar } from '../src/vehicles/car.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { model as modelFile } from '../src/world/models.js';
import { PERCHES, rockPlants } from '../src/world/rockplants.js';
import { drySandstoneMaterial, sandstoneMaterial } from '../src/world/landmarks/rockstone.js';
import { buildLandmarks, insideTunnel } from '../src/world/landmarks/index.js';
import { ROCKTOWN, STALL_ZONES, TRACKS, WINCH_ANCHORS, GRAVEL_HALF_WIDTH } from '../src/world/layout.js';
import { createPath, headingOf } from '../src/world/path.js';
import { WETNESS } from '../src/world/detail.js';
import { dryRockMaterial, rockMaterial } from '../src/world/rocks.js';
import { buildScenery } from '../src/world/scenery.js';
import { ROCK_RAILS, rocktownIsClear, rocktownTakes } from '../src/world/rocktown.js';
import {
  BUTTRESS,
  CASTLE_ROCK,
  LANES,
  MIN_GAP,
  ROCK_PIECES,
  ROOFED,
  SLIT,
  STREET,
  TOWER_HEIGHT,
  TOWER_RADIUS,
  TUNNEL_AT,
  clearOfWays,
  footOf,
  nearestBetween,
  rockTaken,
  ropeBridgeTowers,
  stretchOf,
  trapsBetween,
} from '../src/world/rockplan.js';
import { drivingHeight, terrainHeight } from '../src/world/terrain.js';
import { steerTowards } from './helpers.js';

// The whole world, with everything solid in it.
const scene = new THREE.Scene();
const scenery = buildScenery(scene);
const obstacles = [...scenery.obstacles];
const landmarks = buildLandmarks(scene, obstacles);
const solid = createObstacleIndex(obstacles);

const STEP = 1 / 60;
const tracks = TRACKS.filter(track => track.laid === 'rocktown');
const track = id => tracks.find(t => t.id === id).path;
const loop = track('rock-loop');
const crawl = track('crawl');
const mount = track('rock-castle');

/** A path the other way round. */
const back = path => createPath(path.samples.map(p => [p.x, p.z]).reverse());
/**
 * The nearest point of `path` to (x, z) a little behind or ahead of `from` metres along it, so a
 * way that comes back to where it began, or near it, is followed round rather than jumped along.
 */
function follow(path, x, z, from) {
  const { samples, spacing } = path;
  let best = null;
  const [first, last] = [
    Math.max(0, Math.floor((from - 20) / spacing)),
    Math.min(samples.length - 1, Math.ceil((from + 40) / spacing)),
  ];
  for (let i = first; i <= last; i++) {
    const d = (samples[i].x - x) ** 2 + (samples[i].z - z) ** 2;
    if (!best || d < best.d) best = { d, s: samples[i].s };
  }
  return { s: best.s, distance: Math.sqrt(best.d) };
}

const model = createCar();
/**
 * Drives a vehicle from the garage along `path` at cruise with the game's own step, in the world
 * as it is. A careless driver aims `bias` metres to one side, and swings `zigzag` metres either
 * way. The lorry pulls its trailer, which swings clear of what it would go into as it does in the
 * game. Reports how far it got, the longest it stood still and how far the trailer went into anything.
 */
function drive(path, { name = 'offroader', bias = 0, zigzag = 0, seconds = 600 } = {}) {
  model.customize('orange', [], name);
  const start = path.at(2);
  const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
  const ride = fitRide(createRide({ x: start.x, z: start.z, heading: headingOf(start.dx, start.dz) }), name, wheels, {
    ...model.size,
  });
  const car = ride.state;
  const world = createDrivingWorld(car, { obstacles: solid, cropAt: landmarks.cropAt });
  car.y = drivingHeight(car.x, car.z, Infinity);
  stepRide(ride, {}, STEP, world, { held: true });
  const hitched = model.spec.trailer;
  const trailer = hitched ? createTrailerState() : null;
  const held = {};
  const length = path.length - 5;
  let [reached, still, stopped, scraped] = [2, 0, 0, 0];
  let along = 2;
  for (let i = 0; i < 60 * seconds && reached < length; i++) {
    const near = follow(path, car.x, car.z, along);
    along = near.s;
    if (near.distance > 7) return { problem: `left the way ${reached.toFixed(0)} m along`, reached, stopped, scraped };
    reached = Math.max(reached, near.s);
    const aim = bias + zigzag * Math.sin((i / 60) * ((2 * Math.PI) / 6));
    const ahead = path.offset(near.s + 7, aim);
    const desired = Math.atan2(-(ahead.x - car.x), -(ahead.z - car.z));
    stepRide(ride, { cruise: true, steer: steerTowards(car, desired, held) }, STEP, world);
    if (trailer) {
      const [, , behind] = hitched.hitch;
      const hitch = { x: car.x + Math.sin(car.heading) * behind, z: car.z + Math.cos(car.heading) * behind };
      stepTrailer(trailer, hitch, car.heading, hitched.axle);
      swingClear(trailer, car.heading, solid, car.y, car.handling.climb);
      for (const at of [2.6, 4.25, 5.9, 7.55]) {
        const [x, z] = [trailer.x + Math.sin(trailer.heading) * at, trailer.z + Math.cos(trailer.heading) * at];
        for (const obstacle of solid.near(x, z, 3.5, car.y)) {
          if (obstacle.climb !== undefined && obstacle.climb <= car.handling.climb) continue;
          scraped = Math.max(scraped, penetration(x, z, 1.25, obstacle)?.depth ?? 0);
        }
      }
    }
    still = i > 180 && Math.abs(car.speed) < 0.3 ? still + 1 : 0;
    stopped = Math.max(stopped, still / 60);
    if (stopped > 8) return { problem: `held up ${reached.toFixed(0)} m along`, reached, stopped, scraped };
  }
  return {
    problem: reached < length ? `only got ${reached.toFixed(0)} of ${length.toFixed(0)} m` : null,
    reached,
    stopped,
    scraped,
  };
}

/** A car at rest at `spawn`, driven by hand. */
function standing(name, spawn) {
  model.customize('orange', [], name);
  const wheels = model.spec.wheels.map(wheel => ({ ...wheel }));
  const ride = fitRide(createRide(spawn), name, wheels, { ...model.size });
  const world = createDrivingWorld(ride.state, { obstacles: solid, cropAt: landmarks.cropAt });
  ride.state.y = drivingHeight(spawn.x, spawn.z);
  stepRide(ride, {}, STEP, world, { held: true });
  return {
    ride,
    drive(input, seconds, watch) {
      for (let i = 0; i < 60 * seconds; i++) {
        stepRide(ride, typeof input === 'function' ? input(ride.state, i) : input, STEP, world);
        watch?.(ride);
      }
    },
  };
}

const pieces = ROCK_PIECES;
const shapeSolid = piece => piece.solid;
/** The land's own trees and rocks, and the rail's posts as small circles. */
const natural = [
  ...scenery.obstacles.filter(o => o.x !== undefined && rocktownTakes(o.x, o.z)),
  ...ROCK_RAILS.flat().map(p => ({ x: p.x, z: p.z, radius: 0.3, rail: true })),
];

test('the rock town has its sandstone: towers 8 to 28 m tall and 4 to 9 m across, buttresses, mushroom and balanced rocks', () => {
  const count = kind => pieces.filter(p => p.kind === kind).length;
  assert.ok(count('tower') > 100, `${count('tower')} towers`);
  assert.ok(count('buttress') > 20, `${count('buttress')} buttresses`);
  assert.ok(count('mushroom') >= 3 && count('balanced') >= 1);
  const town = pieces.filter(p => p.district === 'town');
  assert.ok(town.length >= 25 && town.length <= 45, `${town.length} towers in the town`);
  for (const p of pieces.filter(q => q.kind === 'tower')) {
    const height = TOWER_HEIGHT[p.shape] * p.sy;
    const across = TOWER_RADIUS[p.shape] * p.sxz * 2;
    assert.ok((height >= 6.5 && height <= 28.5) || p.district === 'castle', `a tower ${height.toFixed(1)} m tall`);
    assert.ok(across >= 4 && across <= 9.6, `a tower ${across.toFixed(1)} m across`);
  }
  for (const p of pieces.filter(q => q.kind === 'buttress')) {
    const width = BUTTRESS[p.shape].width * p.sxz;
    assert.ok(width >= 10 && width <= 25, `a buttress ${width.toFixed(1)} m wide`);
  }
});

test('every piece is a solid in the world, and the rocks that stand together are few draw calls, far fewer triangles from far off', () => {
  const districts = [...new Set(pieces.map(p => p.district))];
  let [calls, afar] = [0, 0];
  for (const district of districts) {
    const place = landmarks.places[`rocks-${district}`];
    const mine = pieces.filter(p => p.district === district);
    assert.equal(place.group.userData.obstacles.length, mine.length, `${district}'s obstacles`);
    const count = root => {
      let [meshes, triangles] = [0, 0];
      root.traverse(o => {
        if (!o.isMesh) return;
        meshes++;
        const { index, attributes } = o.geometry;
        triangles += ((index ?? attributes.position).count / 3) * (o.isInstancedMesh ? o.count : 1);
      });
      return { meshes, triangles };
    };
    const groups = [];
    place.group.traverse(o => o.isLOD && groups.push(o));
    // From far off all of a broad stretch is one mesh, of the same simple shapes as its groups have.
    for (const { levels } of groups.filter(({ name }) => name.startsWith('rocks-'))) {
      const [close, far] = levels.map(({ object }) => object);
      const plain = close.children.reduce((sum, { levels: own }) => sum + count(own[1].object).triangles, 0);
      assert.ok(close.children.every(({ isLOD }) => isLOD) && far.isMesh);
      assert.equal(count(far).triangles, plain, `${district} is not the same from further off`);
      for (const own of close.children)
        assert.ok(
          levels[1].distance >= own.levels[1].distance + own.position.length() - 1e-6,
          `${district} is drawn plainly from nearer by as a whole than in parts`,
        );
    }
    afar += place.group.children.length;
    for (const { levels } of groups.filter(({ name }) => name.startsWith('rock-'))) {
      assert.equal(levels.length, 2, `${district} has rocks that are never drawn plainly`);
      assert.ok(levels[1].distance >= 120, `${district} is drawn plainly from ${levels[1].distance.toFixed(0)} m`);
      const [near, far] = levels.map(({ object }) => count(object));
      assert.ok(near.meshes === 1 && far.meshes === 1, `${district}: ${near.meshes} near, ${far.meshes} far`);
      assert.ok(near.triangles < 40000, `${district}: ${near.triangles} triangles near by`);
      assert.ok(far.triangles < near.triangles / 4, `${district}: ${far.triangles} triangles from far off`);
      calls++;
    }
  }
  assert.ok(calls <= 60 && afar <= 30, `${calls} groups of rocks, ${afar} from far off`);
  for (const [key, place] of Object.entries(landmarks.places)) {
    if (key.startsWith('rocks-')) assert.ok(Number.isFinite(place.sphere.radius), `${key} drops out of view`);
  }
});

test('what grows on the rocks stands on them, and not in the way of the bridges', () => {
  const files = { passage: 'rockpassage', 'tower.broad': 'rockstacks', 'tower.low': 'rockstacks' };
  const ray = new THREE.Raycaster();
  for (const [node, perches] of Object.entries(PERCHES)) {
    const file = files[node] ?? (node.startsWith('wall') ? 'rockwalls' : 'rocktowers');
    const rock = new THREE.Mesh(modelFile(file).node(node).geometry);
    for (const [x, y, z] of perches) {
      ray.set(new THREE.Vector3(x, 60, z), new THREE.Vector3(0, -1, 0));
      const [hit] = ray.intersectObject(rock);
      assert.ok(hit, `${node} has nothing under the plant at ${x}, ${z}`);
      const off = 60 - hit.distance - y;
      assert.ok(Math.abs(off) < 0.25, `a plant on ${node} is ${off.toFixed(2)} m out of its place at ${x}, ${z}`);
    }
  }
  const plants = rockPlants();
  const count = kind => plants.filter(plant => plant.kind === kind).length;
  assert.ok(count('pine') > 150 && count('birch') > 80, `${count('pine')} pines and ${count('birch')} birches`);
  for (const end of [...ropeBridgeTowers(), pieces.find(piece => piece.landing)]) {
    const top = footOf(end) + TOWER_HEIGHT[end.shape] * stretchOf(end)[1];
    const near = plants.filter(({ x, y, z }) => Math.hypot(x - end.x, z - end.z) < 2.5 && y > top - 5);
    assert.equal(near.length, 0, `${near.length} plants where a bridge ends`);
  }
});

test('nothing solid of the sandstone is within 5 m of a track or 7 m of the road, in a clearing or by the winching', () => {
  for (const p of pieces) {
    const s = shapeSolid(p);
    const points = [];
    const [x0, z0, x1, z1] = s.ax === undefined ? [s.x, s.z, s.x, s.z] : [s.ax, s.az, s.bx, s.bz];
    for (let k = 0; k <= 8; k++) points.push([x0 + ((x1 - x0) * k) / 8, z0 + ((z1 - z0) * k) / 8]);
    for (const [x, z] of points) {
      const where = `${p.kind} in ${p.district} at ${x.toFixed(0)}, ${z.toFixed(0)}`;
      for (const t of tracks)
        assert.ok(!t.path.isNear(x, z, s.radius + (t.id === 'crawl' ? 8 : 5)), `${where} on ${t.id}`);
      assert.ok(!ROCKTOWN.road.isNear(x, z, s.radius + GRAVEL_HALF_WIDTH + 3.6), `${where} by the road`);
      // Standing where the land keeps its ground open for them: the portals of the tunnel and the foot of the falls.
      if (p.loose !== true) {
        assert.ok(!ROCKTOWN.clearings.some(c => Math.hypot(x - c.x, z - c.z) < c.r), `${where} in a clearing`);
        // On the clear ground the land lays out for solid things, but for the buttresses built into the foot of the cliff,
        // which can stand where the bank is too steep for anything else (see clearOfWays).
        if (p.loose === 'ways') assert.ok(clearOfWays(x, z, s.radius + 5), `${where} is not clear ground`);
        else assert.ok(rocktownIsClear(x, z, s.radius + 5), `${where} is not clear ground`);
      }
      for (const anchor of WINCH_ANCHORS) {
        assert.ok(Math.hypot(anchor.x - x, anchor.z - z) > s.radius + 12, `${where} by an anchor`);
      }
      for (const zone of STALL_ZONES) {
        const anchors = WINCH_ANCHORS.filter(a => a.pitch === zone.id);
        for (let along = zone.from; along <= zone.to; along += 3) {
          const q = crawl.at(along);
          for (const a of anchors) {
            const [dx, dz] = [a.x - q.x, a.z - q.z];
            const t = Math.max(0, Math.min(1, ((x - q.x) * dx + (z - q.z) * dz) / (dx * dx + dz * dz)));
            assert.ok(Math.hypot(x - q.x - dx * t, z - q.z - dz * t) > s.radius + 6, `${where} on a winch line`);
          }
        }
      }
    }
  }
  for (const [x, z] of [ROCKTOWN.castle].map(c => [c.x, c.z])) {
    assert.ok(
      pieces.every(p => Math.hypot(p.x - x, p.z - z) > ROCKTOWN.castle.top - 2),
      'none on the castle top',
    );
  }
});

test('no gap of 1 to 5.7 m is left between two solid things that a car could drive into', () => {
  const all = [...pieces.map(p => p.solid), ...natural];
  const index = createObstacleIndex(all);
  for (const p of pieces) {
    const s = p.solid;
    const [x0, z0, x1, z1] = s.ax === undefined ? [s.x, s.z, s.x, s.z] : [s.ax, s.az, s.bx, s.bz];
    const near = [...index.near((x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2 + s.radius + 12)];
    for (const other of near) {
      if (other === s) continue;
      // A rail on the top of a rib or a wall is not beside a tower at its foot: no car is between them.
      if (other.rail && Math.abs(terrainHeight(other.x, other.z) - terrainHeight(p.x, p.z)) > 4) continue;
      const between = nearestBetween(s, other);
      if (!(between.gap > SLIT && between.gap < MIN_GAP)) continue;
      assert.ok(
        !trapsBetween(
          between,
          near.filter(o => o !== s && o !== other),
        ),
        `a gap of ${between.gap.toFixed(1)} m at ${p.x.toFixed(0)}, ${p.z.toFixed(0)} (${p.kind} in ${p.district})`,
      );
    }
  }
  // The land's own trees and rocks keep out of the sandstone's way, by the same count.
  for (const o of scenery.obstacles.filter(o => o.x !== undefined && rocktownTakes(o.x, o.z))) {
    assert.ok(
      !rockTaken(o.x, o.z, 0.5 + o.radius - 0.5) || o.climb,
      `a tree or rock in the rock at ${o.x.toFixed(0)}, ${o.z.toFixed(0)}`,
    );
  }
});

test('the town: a street 9.8 m wide between towers, with two side lanes 7 m wide open at both ends', () => {
  const town = pieces.filter(p => p.district === 'town');
  const loopAt = s => loop.at(s);
  // Along the street, between the first towers of either side, there is room for a lorry.
  for (let s = STREET.from; s <= STREET.to; s += 2) {
    const p = loopAt(s);
    for (const t of town) {
      const d = Math.hypot(t.x - p.x, t.z - p.z) - t.solid.radius;
      assert.ok(d > 4.5, `a tower ${d.toFixed(1)} m from the track at ${s}`);
    }
  }
  for (const lane of LANES) {
    // Across its width and out to its back, no solid thing stands in the lane.
    for (let across = -2.2; across <= 2.2; across += 0.8) {
      for (let out = 4; out <= 34; out += 1) {
        const mid = loop.at(lane.at + across);
        const p = { x: mid.x - mid.dz * lane.side * out, z: mid.z + mid.dx * lane.side * out };
        const hit = [...solid.near(p.x, p.z, 1.2)].find(o => !o.climb && penetration(p.x, p.z, 1.1, o));
        assert.ok(
          !hit,
          `the lane at ${lane.at} is blocked ${out} m out, ${across.toFixed(1)} m across: ${JSON.stringify(hit)}`,
        );
      }
    }
  }
});

test('the off-roader on cruise with careless steering, and the lorry with its trailer, drive the easy track both ways, through the street and the tunnel', () => {
  for (const [way, route] of [
    ['round', loop],
    ['back', back(loop)],
  ]) {
    for (const options of [{ bias: way === 'round' ? 2 : -2 }, { zigzag: 2 }]) {
      const run = drive(route, options);
      const label = `rock-loop ${way} ${JSON.stringify(options)}`;
      assert.equal(run.problem, null, `${label}: ${run.problem}`);
      assert.ok(run.stopped < 1.5, `${label}: stood still for ${run.stopped.toFixed(1)} s`);
    }
  }
  for (const route of [loop, back(loop)]) {
    const run = drive(route, { name: 'lorry', seconds: 900 });
    assert.equal(run.problem, null, `the lorry: ${run.problem}`);
    assert.ok(run.stopped < 1.5, `the lorry stood still for ${run.stopped.toFixed(1)} s`);
    assert.ok(run.scraped < 0.3, `the trailer goes ${run.scraped.toFixed(2)} m into something`);
  }
});

test('the off-roader drives each side lane in and out, both ways', () => {
  for (const lane of LANES) {
    const points = [0, 8, 16, 24, 34].map(out => {
      const p = loop.offset(lane.at, lane.side * out);
      return [p.x, p.z];
    });
    const lanePath = createPath(points);
    for (const [way, route] of [
      ['in', lanePath],
      ['out', back(lanePath)],
    ]) {
      for (const options of [{}, { bias: 1.5 }, { bias: -1.5 }]) {
        const run = drive(route, options);
        assert.equal(run.problem, null, `lane ${lane.at} ${way} ${JSON.stringify(options)}: ${run.problem}`);
      }
    }
  }
});

test('the tunnel of rock: 22 m of roof over the track, walls that are solid, wide and high enough, the horn echoing', () => {
  assert.ok(ROOFED * 2 >= 20 && ROOFED * 2 <= 25);
  const mid = loop.at(TUNNEL_AT);
  assert.ok(insideTunnel(mid.x, mid.z), 'the horn echoes inside');
  const outside = loop.at(TUNNEL_AT - 30);
  assert.ok(!insideTunnel(outside.x, outside.z), 'and not out in the open');
  const group = landmarks.places.rocktunnel.group;
  const levels = [];
  group.traverse(o => o.isLOD && levels.push(...o.levels));
  assert.equal(levels.length, 2, 'it is drawn plainly from far off');
  const roof = levels[0].object.children;
  // The rock open to the rain, and the walls and the slabs' undersides inside, which stay dry.
  assert.equal(roof.length, 2);
  assert.ok(
    roof.every(mesh => landmarks.occluders.includes(mesh)),
    'the camera keeps out of the roof',
  );
  for (let along = -ROOFED + 1; along <= ROOFED - 1; along += 1) {
    const p = loop.at(TUNNEL_AT + along);
    for (const side of [-1, 1]) {
      // 7 m wide inside: clear 3.5 m either side of the track.
      for (const across of [0, 1.5, 3.2]) {
        const [x, z] = [p.x - p.dz * side * across, p.z + p.dx * side * across];
        assert.ok(
          ![...solid.near(x, z, 0.6)].some(o => penetration(x, z, 0.5, o)),
          `blocked ${across} m across at ${along}`,
        );
      }
      // The wall is solid a little beyond.
      const [x, z] = [p.x - p.dz * side * 5.9, p.z + p.dx * side * 5.9];
      assert.ok(
        [...solid.near(x, z, 0.6)].some(o => penetration(x, z, 0.5, o)),
        `no wall at ${along}`,
      );
    }
  }
  // Every ray up from the floor in the roofed stretch meets the rock: the roof covers the cutting.
  const raycaster = new THREE.Raycaster();
  for (let along = -ROOFED + 2; along <= ROOFED - 2; along += 2) {
    const p = loop.at(TUNNEL_AT + along);
    for (const across of [-3, -1.5, 0, 1.5, 3]) {
      const [x, z] = [p.x - p.dz * across, p.z + p.dx * across];
      const floor = terrainHeight(x, z);
      raycaster.set(new THREE.Vector3(x, floor + 1.2, z), new THREE.Vector3(0, 1, 0));
      const hit = raycaster.intersectObjects(roof, false)[0];
      assert.ok(hit, `no roof over ${across} m across at ${along}`);
      assert.equal(hit.object.material, drySandstoneMaterial, `the roof is dry ${across} m across at ${along}`);
      assert.ok(
        hit.distance > 4,
        `the roof is ${hit.distance.toFixed(1)} m over the floor, ${across} m across at ${along}`,
      );
    }
  }
});

test('the castle: the off-roader and the camper van drive up, turn round on the top and drive down; the ring wall stops a car flat out', () => {
  const top = CASTLE_ROCK.top;
  const { castle } = ROCKTOWN;
  for (const name of ['offroader', 'van']) {
    const up = drive(mount, { name });
    assert.equal(up.problem, null, `${name} up: ${up.problem}`);
    // Arrived on the top, facing as the track runs: turn round and out through the opening.
    const end = mount.at(mount.length - 1);
    const aim = mount.at(mount.length - 20);
    const { ride, drive: step } = standing(name, { x: end.x, z: end.z, heading: headingOf(end.dx, end.dz) });
    const held = {};
    let [nearest, lowest] = [Infinity, ride.state.y];
    step(
      car => {
        const desired = Math.atan2(-(aim.x - car.x), -(aim.z - car.z));
        return { cruise: true, steer: steerTowards(car, desired, held) };
      },
      40,
      ({ state }) => {
        nearest = Math.min(nearest, Math.hypot(aim.x - state.x, aim.z - state.z));
        lowest = Math.min(lowest, state.y);
      },
    );
    assert.ok(
      nearest < 4,
      `the ${name} could not turn round on the top and reach the way down (${nearest.toFixed(1)} m off)`,
    );
    assert.ok(top - lowest < 3, `the ${name} went down ${(top - lowest).toFixed(1)} m on the top`);
    const down = drive(back(mount), { name });
    assert.equal(down.problem, null, `${name} down: ${down.problem}`);
  }
  // From the middle, flat out at the ring in every direction but the opening's: it stops there.
  const entry = Math.atan2(mount.at(mount.length - 20).z - castle.z, mount.at(mount.length - 20).x - castle.x);
  for (let k = 0; k < 12; k++) {
    const angle = (k / 12) * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin(angle - entry), Math.cos(angle - entry))) < 0.7) continue;
    for (const input of [{ cruise: true }, { forward: true }]) {
      const spawn = {
        x: castle.x + Math.cos(angle) * 4,
        z: castle.z + Math.sin(angle) * 4,
        heading: headingOf(Math.cos(angle), Math.sin(angle)),
      };
      const { ride, drive: step } = standing('offroader', spawn);
      let furthest = 0;
      step(
        input,
        8,
        ({ state }) => (furthest = Math.max(furthest, Math.hypot(castle.x - state.x, castle.z - state.z))),
      );
      assert.ok(
        furthest < 16.6,
        `at ${((angle * 180) / Math.PI).toFixed(0)} degrees it reached ${furthest.toFixed(1)} m`,
      );
      assert.ok(top - ride.state.y < 1.5, `it went down ${(top - ride.state.y).toFixed(1)} m`);
    }
  }
  // The middle of the top is clear for turning: nothing solid within 9 m of it.
  assert.ok(
    ![...solid.near(castle.x, castle.z, 9)].some(o => penetration(castle.x, castle.z, 8.9, o)),
    'the top is clear',
  );
});

test('the falls have a tower either side of the foot of them, and people climb on one tower of the town', () => {
  const falls = pieces.filter(p => p.district === 'falls');
  assert.equal(falls.length, 2);
  for (const p of falls) assert.ok(Math.hypot(p.x - ROCKTOWN.falls.x, p.z - ROCKTOWN.falls.z) < 26);
  let drawn = 0;
  landmarks.places.rockfalls.group.traverse(o => o.isMesh && drawn++);
  assert.ok(drawn >= 6, `${drawn} meshes in the falls`);
  let people = 0;
  landmarks.places.rockfolk.group.traverse(o => o.isMesh && people++);
  assert.ok(people >= 5, `${people} meshes of people, rope and bridge`);
});

test("in the rain the boulders, the cliffs and the quarry's faces and blocks get wet with the ground, but not the rock under cover", () => {
  /** True if `material` darkens and shines with the ground's wetness, as the renderer would build its shaders. */
  const wets = material => {
    const shader = {
      uniforms: {},
      vertexShader: THREE.ShaderLib.lambert.vertexShader,
      fragmentShader: THREE.ShaderLib.lambert.fragmentShader,
    };
    material.onBeforeCompile?.(shader);
    return (
      shader.uniforms.wetness === WETNESS &&
      shader.fragmentShader.includes('diffuseColor.rgb *= 1.0 - wetness') &&
      shader.fragmentShader.includes('outgoingLight += hazeColor')
    );
  };
  assert.ok(wets(rockMaterial), 'the rock');
  assert.ok(!wets(dryRockMaterial), 'the rock under cover');
  assert.ok(wets(sandstoneMaterial), 'the sandstone');
  assert.ok(!wets(drySandstoneMaterial), 'the sandstone under cover');
  // The boulders all over the world and the cliffs are drawn with it, and the rock town with its own.
  const rock = [];
  scene.traverse(mesh => mesh.isMesh && mesh.material === rockMaterial && rock.push(mesh));
  const sandstone = [];
  scene.traverse(mesh => mesh.isMesh && mesh.material === sandstoneMaterial && sandstone.push(mesh));
  assert.ok(
    rock.length > 15 && sandstone.length > 60,
    `${rock.length} meshes of rock, ${sandstone.length} of sandstone`,
  );
  for (const name of ['waterfall', 'beckfalls', 'rocktunnel']) {
    const found = [];
    const wet = name === 'rocktunnel' ? sandstoneMaterial : rockMaterial;
    landmarks.places[name].group.traverse(mesh => mesh.isMesh && mesh.material === wet && found.push(mesh));
    assert.ok(found.length > 0, `${name}: no wet rock`);
  }
  // The quarry's benches, its heap of blasted rock and its cut blocks, those on the wagon too.
  const quarry = [];
  landmarks.places.quarry.group.traverse(mesh => mesh.isMesh && wets(mesh.material) && quarry.push(mesh));
  assert.ok(quarry.length >= 3, `${quarry.length} wet meshes in the quarry`);
  // The one the crane lifts from the stack to the wagon and back is a mesh by itself, no bigger than a block.
  const size = mesh => new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3()).length();
  assert.ok(
    quarry.some(mesh => size(mesh) < 3),
    'the block the crane lifts',
  );
});
