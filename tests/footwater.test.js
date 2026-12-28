import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createObstacleIndex, penetration } from '../src/core/collision.js';
import { createRide, fitRide, stepRide } from '../src/core/ride.js';
import { createTrailerState, stepTrailer, swingClear } from '../src/core/trailer.js';
import { createCar } from '../src/vehicles/car.js';
import { createCritters } from '../src/world/critters.js';
import { createDrivingWorld } from '../src/world/drivable.js';
import { buildLandmarks, insideTunnel, tunnelLight } from '../src/world/landmarks/index.js';
import { insideOldTunnel, oldTunnelLight } from '../src/world/landmarks/oldtunnel.js';
import { bridgeLight, insideBridge } from '../src/world/landmarks/spans.js';
import { FOOTHILLS, OUTER_ROAD, PLACES, SPANS, TRACKS } from '../src/world/layout.js';
import { createPath, headingOf } from '../src/world/path.js';
import { SLIT, MIN_GAP, nearestBetween, trapsBetween } from '../src/world/rockplan.js';
import { buildScenery } from '../src/world/scenery.js';
import { drivingHeight, spanLevel, terrainHeight, waterDepth } from '../src/world/terrain.js';
import { steerTowards } from './helpers.js';

// The whole world, with everything solid in it.
const scene = new THREE.Scene();
const scenery = buildScenery(scene);
const obstacles = [...scenery.obstacles];
const landmarks = buildLandmarks(scene, obstacles);
const solid = createObstacleIndex(obstacles);

const STEP = 1 / 60;
const { dam, oldLine, oldTunnel, loop } = FOOTHILLS;
const tracks = TRACKS.filter(track => track.laid === 'foothills');
const roads = [FOOTHILLS.road, FOOTHILLS.street, loop];
const bridge = SPANS.find(span => span.id === 'foot-bridge');
const place = name => landmarks.places[name].group;
const mine = {
  footdam: place('footdam').userData.obstacles,
  footmill: place('footmill').userData.obstacles,
  footponds: place('footponds').userData.obstacles,
  oldtunnel: place('oldtunnel').userData.obstacles,
  bridge: place('span-foot-bridge').userData.obstacles,
};
/** The mountain-sized walls of the old tunnel and the parts of its fittings, which stand where the track goes. */
const walls = new Set(mine.oldtunnel.filter(o => o.halfZ > 20));

/** A path the other way round. */
const back = path => createPath(path.samples.map(p => [p.x, p.z]).reverse());
/** The stretch of a path from `from` to `to` metres along it, as a path of its own. */
function stretch(path, from, to) {
  const points = [];
  for (let s = Math.max(0, from); s <= Math.min(path.length, to); s += 2) points.push([path.at(s).x, path.at(s).z]);
  return createPath(points);
}
/** The nearest point of `path` to (x, z) a little behind or ahead of `from` metres along it. */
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
/** Drives a vehicle along `path` at cruise: how far it got, the longest it stood, how far its trailer scraped and the deepest water. */
function drive(path, { name = 'offroader', bias = 0, zigzag = 0, seconds = 900, watch = null } = {}) {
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
  let [reached, still, stopped, scraped, wet] = [2, 0, 0, 0, 0];
  let along = 2;
  for (let i = 0; i < 60 * seconds && reached < length; i++) {
    const near = follow(path, car.x, car.z, along);
    along = near.s;
    if (near.distance > 7)
      return { problem: `left the way ${reached.toFixed(0)} m along`, reached, stopped, scraped, wet };
    reached = Math.max(reached, near.s);
    const aim = bias + zigzag * Math.sin((i / 60) * ((2 * Math.PI) / 6));
    const ahead = path.offset(near.s + 7, aim);
    const desired = Math.atan2(-(ahead.x - car.x), -(ahead.z - car.z));
    stepRide(ride, { cruise: true, steer: steerTowards(car, desired, held) }, STEP, world);
    wet = Math.max(wet, waterDepth(car.x, car.z));
    watch?.(car);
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
    if (stopped > 8) return { problem: `held up ${reached.toFixed(0)} m along`, reached, stopped, scraped, wet };
  }
  return {
    problem: reached < length ? `only got ${reached.toFixed(0)} of ${length.toFixed(0)} m` : null,
    stopped,
    scraped,
    wet,
  };
}

/** A vehicle standing at `spawn` ({ x, z, heading }), and a way to drive it for a while. */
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
        stepRide(ride, input, STEP, world);
        watch?.(ride);
      }
    },
  };
}

/** The tunnel's own frame: how far along it, and how far to the right of the line, a point is. */
function inTunnel(x, z) {
  const near = oldLine.nearest(x, z);
  const p = oldLine.at(near.s);
  return { d: near.s - oldTunnel.s, across: -(x - p.x) * p.dz + (z - p.z) * p.dx };
}

/** Points a solid reaches to, as capsules would: a box is its long axis with its short half as the radius. */
function asCapsule(o) {
  if (o.halfX === undefined) return o;
  const [along, half] = o.halfZ >= o.halfX ? [o.halfZ, o.halfX] : [o.halfX, o.halfZ];
  const [sx, sz] =
    o.halfZ >= o.halfX ? [Math.sin(o.rotation), Math.cos(o.rotation)] : [Math.cos(o.rotation), -Math.sin(o.rotation)];
  const reach = along - half;
  return {
    ax: o.x - sx * reach,
    az: o.z - sz * reach,
    bx: o.x + sx * reach,
    bz: o.z + sz * reach,
    radius: half + o.radius,
  };
}
/** The points of a solid that are tested against the ways: its ends and middle, and its corners if it is a box. */
function pointsOf(o) {
  if (o.halfX !== undefined) {
    const [sin, cos] = [Math.sin(o.rotation), Math.cos(o.rotation)];
    const out = [];
    for (const lx of [-1, 0, 1])
      for (const lz of [-1, 0, 1]) {
        const [px, pz] = [lx * o.halfX, lz * o.halfZ];
        out.push([o.x + px * cos + pz * sin, o.z - px * sin + pz * cos]);
      }
    return out;
  }
  if (o.ax === undefined) return [[o.x, o.z]];
  const count = Math.max(1, Math.ceil(Math.hypot(o.bx - o.ax, o.bz - o.az) / 2));
  return Array.from({ length: count + 1 }, (_, k) => [
    o.ax + ((o.bx - o.ax) * k) / count,
    o.az + ((o.bz - o.az) * k) / count,
  ]);
}
const reachOf = o => (o.halfX !== undefined ? 0 : o.radius);

test('everything the dam, the mill, the ponds, the bridge and the old line add that is solid keeps off the ways', () => {
  let counted = 0;
  for (const [name, list] of Object.entries(mine)) {
    for (const o of list) {
      // The tunnel's walls are the sides of its bore, where the track goes; its portals' wings go with them.
      if (walls.has(o)) continue;
      for (const [x, z] of pointsOf(o)) {
        const where = `${name} at ${x.toFixed(0)}, ${z.toFixed(0)}`;
        const [r] = [reachOf(o)];
        for (const track of tracks) {
          // The bridge's own rails go along the loop's edge, as the track's rails go along a bridge.
          if (name === 'bridge') continue;
          const distance = track.path.nearest(x, z).distance - r;
          if (track.id === 'foot-old-line' && distance < 3)
            assert.fail(`${where} is ${distance.toFixed(1)} m from ${track.id}`);
          assert.ok(distance >= 3, `${where} is ${distance.toFixed(1)} m from ${track.id}`);
        }
        if (name !== 'bridge')
          for (const road of roads) assert.ok(road.nearest(x, z).distance - r >= 4.5, `${where} is by a road`);
        assert.ok(OUTER_ROAD.nearest(x, z).distance > 50, `${where} is by the outer road`);
        counted++;
      }
    }
  }
  assert.ok(counted > 100, `${counted} points`);
});

test('no gap of 1 to 5.7 m is left between two solid things of these that a car could drive into', () => {
  const all = Object.values(mine)
    .flat()
    .filter(o => !walls.has(o));
  const index = createObstacleIndex(
    [
      ...obstacles.filter(o => o.halfX === undefined),
      ...[...Object.values(mine).flat()].filter(o => o.halfX !== undefined),
    ].map(asCapsule),
  );
  const faults = [];
  for (const o of all) {
    const a = asCapsule(o);
    const [x0, z0, x1, z1] = a.ax === undefined ? [a.x, a.z, a.x, a.z] : [a.ax, a.az, a.bx, a.bz];
    const near = [...index.near((x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2 + a.radius + 12)].filter(
      c => c.radius > 0.3,
    );
    for (const other of near) {
      if (other.ax === a.ax && other.az === a.az && other.x === a.x && other.z === a.z) continue;
      const between = nearestBetween(a, other);
      if (!(between.gap > SLIT && between.gap < MIN_GAP)) continue;
      if (
        trapsBetween(
          between,
          near.filter(c => c !== other),
        )
      )
        faults.push(`${between.gap.toFixed(1)} m at ${x0.toFixed(0)}, ${z0.toFixed(0)}`);
    }
  }
  assert.deepEqual(faults, []);
});

test('the dam, the mill and the ponds each have their own landmark, and the whole of it is a handful of meshes', () => {
  const meshes = name => {
    let count = 0;
    // Those that are drawn: the ducks on the reservoir have a mesh for near by and one for far off, and show one of them.
    const drawn = object => {
      if (!object.visible) return;
      if (object.isMesh) count++;
      // What has a plainer shape for far off is drawn as the one or the other.
      const plainer = object.isLOD ? object.levels.slice(1).map(level => level.object) : [];
      for (const child of object.children) if (!plainer.includes(child)) drawn(child);
    };
    drawn(place(name));
    return count;
  };
  const counts = Object.fromEntries(
    ['footdam', 'footmill', 'footponds', 'oldtunnel', 'span-foot-bridge'].map(n => [n, meshes(n)]),
  );
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  assert.ok(total <= 21, JSON.stringify(counts));
  assert.ok(counts.footdam <= 5 && counts.footmill <= 4 && counts.footponds <= 7 && counts.oldtunnel <= 4);
  // Each is out of the picture beyond its own sight.
  for (const [name, sight] of [
    ['footdam', 1400],
    ['footmill', 900],
    ['footponds', 900],
    ['oldtunnel', 900],
  ])
    assert.ok(landmarks.places[name].sight <= sight && landmarks.places[name].sight >= 500, name);
});

test('the old tunnel is roofed for 44 m, and its roof covers the bore all the way', () => {
  const mound = place('oldtunnel').children.find(m => m.name === 'old-tunnel-mound');
  const ray = new THREE.Raycaster();
  let tried = 0;
  for (let d = -22; d <= 22; d += 1) {
    for (const across of [-3, -1.5, 0, 1.5, 3]) {
      const p = oldLine.at(oldTunnel.s + d);
      const [x, z] = [p.x - p.dz * across, p.z + p.dx * across];
      const floor = terrainHeight(x, z);
      ray.set(new THREE.Vector3(x, floor + 40, z), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObject(mound)[0];
      assert.ok(hit, `no roof at ${d} m, ${across} m across`);
      assert.ok(
        hit.point.y - floor >= 5.2 + 1,
        `the roof is only ${(hit.point.y - floor).toFixed(1)} m up at ${d} m, ${across} m across`,
      );
      tried++;
    }
  }
  assert.ok(tried > 200);
  // Daylight at both ends, and the floor is level and the ground along it.
  const floors = [-22, -10, 0, 10, 22].map(d =>
    terrainHeight(oldLine.at(oldTunnel.s + d).x, oldLine.at(oldTunnel.s + d).z),
  );
  assert.ok(Math.max(...floors) - Math.min(...floors) < 0.2);
  assert.ok(oldTunnel.length >= 44);
});

test('in the old tunnel the light is dimmer and the horn echoes; out of it neither', () => {
  const middle = oldLine.at(oldTunnel.s);
  assert.ok(insideOldTunnel(middle.x, middle.z) && insideTunnel(middle.x, middle.z));
  assert.ok(oldTunnelLight(middle.x, middle.z).cover > 0.8 && tunnelLight(middle.x, middle.z).cover > 0.8);
  const mouth = oldLine.at(oldTunnel.s - 22.5);
  assert.ok(oldTunnelLight(mouth.x, mouth.z).cover < 0.3, 'daylight at the mouth');
  const outside = oldLine.at(oldTunnel.s - 40);
  assert.equal(insideOldTunnel(outside.x, outside.z), false);
  assert.equal(tunnelLight(outside.x, outside.z).cover, 0);
  // Beside the tunnel, on the hill above it, it is not inside.
  const above = FOOTHILLS.oldLine.offset(oldTunnel.s, 14);
  assert.equal(insideOldTunnel(above.x, above.z), false);
});

test('the roofed bridge has 4.5 m clear over the deck, its full width inside, a roof, and a little dimmer light', () => {
  const { levels } = place('span-foot-bridge').children.find(m => m.isLOD);
  const [mesh, simple] = levels.map(level => level.object);
  const ray = new THREE.Raycaster();
  const half = bridge.width / 2;
  for (let s = 2; s < bridge.deck.length - 2; s += 1.5) {
    for (const across of [-half + 0.3, -1, 0, 1, half - 0.3]) {
      const p = bridge.deck.at(s);
      const [x, z] = [p.x - p.dz * across, p.z + p.dx * across];
      const deck = spanLevel(bridge, s);
      // Looking down from just under 4.5 m, nothing but the deck is met (tried at a few points along it, between the planks' gaps).
      let hit = null;
      for (const more of [0, 0.15, 0.3, 0.45]) {
        const q = bridge.deck.at(s + more);
        const [qx, qz] = [q.x - q.dz * across, q.z + q.dx * across];
        ray.set(new THREE.Vector3(qx, spanLevel(bridge, s + more) + 4.45, qz), new THREE.Vector3(0, -1, 0));
        hit = ray.intersectObject(mesh)[0];
        if (hit) {
          assert.ok(
            hit.point.y - spanLevel(bridge, s + more) < 0.3,
            `something ${(hit.point.y - deck).toFixed(2)} m over the deck at ${s} m, ${across} m`,
          );
          break;
        }
      }
      assert.ok(hit, `no deck at ${s} m, ${across} m`);
      // And from above, the roof is met over it.
      ray.set(new THREE.Vector3(x, deck + 30, z), new THREE.Vector3(0, -1, 0));
      const roof = ray.intersectObject(mesh)[0];
      assert.ok(roof && roof.point.y - deck >= 4.5, `no roof at ${s} m, ${across} m`);
      // The plain shape drawn from far off, which the camera's rays go by, is as clear and as covered.
      ray.set(new THREE.Vector3(x, deck + 4.45, z), new THREE.Vector3(0, -1, 0));
      assert.ok(
        ray.intersectObject(simple)[0].point.y - deck < 0.3,
        `something over the plain deck at ${s} m, ${across} m`,
      );
      ray.set(new THREE.Vector3(x, deck + 4.5, z), new THREE.Vector3(0, 1, 0));
      assert.ok(ray.intersectObject(simple).length, `no plain roof at ${s} m, ${across} m`);
    }
  }
  const middle = bridge.deck.at(bridge.deck.length / 2);
  assert.ok(insideBridge(middle.x, middle.z) && insideTunnel(middle.x, middle.z));
  assert.ok(bridgeLight(middle.x, middle.z).cover > 0.3 && bridgeLight(middle.x, middle.z).cover < 0.8);
  const before = bridge.deck.at(-6);
  assert.equal(insideBridge(before.x, before.z), false);
  // The camera keeps out of both roofs.
  assert.ok(landmarks.occluders.includes(simple));
  assert.ok(landmarks.occluders.includes(place('oldtunnel').children.find(m => m.name === 'old-tunnel-mound')));
});

test('the off-roader, the van and the lorry with its trailer drive through the roofed bridge both ways, careless or not', () => {
  const route = stretch(loop, bridge.from - 50, bridge.to + 50);
  for (const way of [route, back(route)]) {
    for (const name of ['offroader', 'van']) {
      for (const options of [{}, { zigzag: 1.5 }]) {
        const run = drive(way, { name, ...options });
        assert.equal(run.problem, null, `${name} ${JSON.stringify(options)}: ${run.problem}`);
        assert.ok(run.stopped < 1.5, `${name}: stood still for ${run.stopped.toFixed(1)} s`);
      }
    }
    const run = drive(way, { name: 'lorry', seconds: 1200 });
    assert.equal(run.problem, null, `lorry: ${run.problem}`);
    assert.ok(run.scraped < 0.3, `the trailer goes ${run.scraped.toFixed(2)} m into the bridge`);
  }
});

test('the off-roader, the van and the lorry with its trailer drive through the old line and its tunnel both ways, careless or not', () => {
  for (const way of [oldLine, back(oldLine)]) {
    for (const name of ['offroader', 'van']) {
      for (const options of [{}, { zigzag: 1 }, { bias: 1.2 }]) {
        let widest = 0;
        const run = drive(way, {
          name,
          ...options,
          watch: car => {
            const at = inTunnel(car.x, car.z);
            if (Math.abs(at.d) < 22) widest = Math.max(widest, Math.abs(at.across));
          },
        });
        assert.equal(run.problem, null, `${name} ${JSON.stringify(options)}: ${run.problem}`);
        assert.ok(run.stopped < 1.5, `${name}: stood still for ${run.stopped.toFixed(1)} s`);
        assert.ok(widest < 3.05, `${name} went ${widest.toFixed(2)} m out in the bore`);
      }
    }
    const run = drive(way, { name: 'lorry', seconds: 1500 });
    assert.equal(run.problem, null, `lorry: ${run.problem}`);
    assert.ok(run.scraped < 0.3, `the trailer goes ${run.scraped.toFixed(2)} m into the tunnel`);
  }
});

test('flat out at the tunnel walls from inside, and at its portals and wings from outside, a car is stopped and never in the lining', () => {
  const frame = (d, across) => {
    const p = oldLine.at(oldTunnel.s + d);
    return { x: p.x - p.dz * across, z: p.z + p.dx * across, dx: p.dx, dz: p.dz };
  };
  // From inside, at either wall.
  for (const d of [-14, 0, 12]) {
    for (const side of [-1, 1]) {
      const start = frame(d, 0);
      const target = frame(d, side * 8);
      for (const name of ['offroader', 'van', 'miata']) {
        let widest = 0;
        let run = 0;
        const again = standing(name, {
          x: start.x,
          z: start.z,
          heading: headingOf(target.x - start.x, target.z - start.z),
        });
        again.drive({ forward: true }, 8, ({ state }) => {
          widest = Math.max(widest, Math.abs(inTunnel(state.x, state.z).across));
          run++;
        });
        assert.ok(widest < 3.05, `${name} at ${d} m went ${widest.toFixed(2)} m out`);
        assert.ok(run > 400);
      }
    }
  }
  // From outside, driven at the faces and the wings from 8 m back, from either end.
  for (const end of [-1, 1]) {
    for (const across of [-9, -6, -4, 4, 6, 9]) {
      const start = frame(end * 31, across);
      const aim = frame(end * 21, across * 0.8);
      const { drive: go } = standing('offroader', {
        x: start.x,
        z: start.z,
        heading: headingOf(aim.x - start.x, aim.z - start.z),
      });
      let deepest = -Infinity;
      let entered = false;
      go({ forward: true }, 8, ({ state }) => {
        const at = inTunnel(state.x, state.z);
        // Met with a corner, the edge of the mouth lets the car round it and in: from then on it is
        // driving through the tunnel, and out of the far end, not into this face.
        if (Math.abs(at.across) <= 3.5 && -end * at.d > -23.4) entered = true;
        // How far on towards the face, as a distance along the line from the middle (the face is at -23.4).
        if (!entered && Math.abs(at.across) > 3.5) deepest = Math.max(deepest, -end * at.d);
      });
      assert.ok(deepest < -23.3, `end ${end}, ${across} m out got to ${deepest.toFixed(1)} m (the face is at -23.4)`);
    }
  }
});

test('along the dam’s crest, careless or not, with the off-roader on cruise and with the lorry and its trailer, both ways', () => {
  const [from, to] = [dam.from, dam.to].map(p => loop.nearest(p.x, p.z).s).sort((p, q) => p - q);
  const crest = stretch(loop, from - 60, to + 60);
  for (const way of [crest, back(crest)]) {
    for (const options of [{}, { bias: 2 }, { zigzag: 2 }]) {
      const run = drive(way, options);
      assert.equal(run.problem, null, `${JSON.stringify(options)}: ${run.problem}`);
    }
    const run = drive(way, { name: 'lorry', seconds: 1200 });
    assert.equal(run.problem, null, `lorry: ${run.problem}`);
    assert.ok(run.scraped < 0.3);
  }
});

test('flat out at the crest’s rails and at the viewing bay’s edge, a car is stopped on the crest', () => {
  const crestY = dam.crest;
  for (const c of [-40, -16, 0, 30, 50]) {
    for (const side of [-1, 1]) {
      const middle = FOOTHILLS.spot(dam.a, c);
      const [dx, dz] = FOOTHILLS.along(side, 0);
      for (const name of ['offroader', 'miata']) {
        const ride = standing(name, { ...middle, heading: headingOf(dx, dz) });
        ride.drive({ forward: true }, 10);
        const { a } = FOOTHILLS.local(ride.ride.state.x, ride.ride.state.z);
        assert.ok(Math.abs(a - dam.a) < dam.width / 2, `${name} off the crest at ${c} m`);
        assert.ok(Math.abs(ride.ride.state.y - crestY) < 1.5, `${name} down off the crest at ${c} m`);
      }
    }
  }
});

test('the mill track goes through the ford both ways and past the mill, and the ponds track along the bunds both ways, and nothing ends in a pond', () => {
  const mill = tracks.find(track => track.id === 'foot-mill').path;
  const ponds = tracks.find(track => track.id === 'foot-ponds').path;
  for (const [name, path] of [
    ['foot-mill', mill],
    ['foot-ponds', ponds],
  ]) {
    for (const way of [path, back(path)]) {
      for (const options of [{}, { zigzag: 1.2 }, { bias: 1 }]) {
        const run = drive(way, options);
        assert.equal(run.problem, null, `${name} ${JSON.stringify(options)}: ${run.problem}`);
        assert.ok(run.stopped < 1.5, `${name}: stood still for ${run.stopped.toFixed(1)} s`);
        if (name === 'foot-ponds') assert.ok(run.wet < 0.6, `${name}: ${run.wet.toFixed(2)} m deep in a pond`);
      }
      const run = drive(way, { name: 'lorry', seconds: 1500 });
      assert.equal(run.problem, null, `${name} lorry: ${run.problem}`);
      assert.ok(run.scraped < 0.3, `${name}: the lorry's trailer goes ${run.scraped.toFixed(2)} m into something`);
    }
  }
});

test('a car driven at a pond from the bund goes no deeper than a wading car can', () => {
  const ponds = tracks.find(track => track.id === 'foot-ponds').path;
  let tried = 0;
  for (let s = 20; s < ponds.length - 20; s += 25) {
    const p = ponds.at(s);
    for (const side of [-1, 1]) {
      for (const input of [{ cruise: true }, { forward: true }]) {
        const start = { x: p.x, z: p.z, heading: headingOf(-p.dz * side, p.dx * side) };
        const { drive: go } = standing('offroader', start);
        let deepest = 0;
        go(input, 10, ({ state }) => (deepest = Math.max(deepest, waterDepth(state.x, state.z))));
        assert.ok(deepest < 1.0, `${deepest.toFixed(2)} m deep at ${s} m, ${side}`);
        tried++;
      }
    }
  }
  assert.ok(tried > 20);
});

test('the heron at the ponds stands where the track passes it, lifts off when the car comes near and lands on another shore', () => {
  const critters = createCritters(new THREE.Scene());
  const ponds = tracks.find(track => track.id === 'foot-ponds').path;
  const near = ponds.nearest(...Object.values(FOOTHILLS.spot(-274.1, -203.8)));
  const spot = ponds.at(near.s);
  const player = { x: spot.x, z: spot.z, speed: 5 };
  const start = critters.getState().pondHeron;
  assert.equal(start.flying, false);
  let flew = false;
  for (let i = 0; i < 60 * 30; i++) {
    critters.update(1 / 60, player, 0);
    if (critters.getState().pondHeron.flying) flew = true;
  }
  assert.ok(flew, 'the heron lifted off');
  assert.notEqual(critters.getState().pondHeron.perch, start.perch);
});

test('the old tunnel is a place on the map, and the ponds have three anglers and old oaks', () => {
  assert.ok(PLACES.some(entry => entry.id === 'foot-tunnel'));
  // Three anglers, one by each pond, are solid circles of the ponds' landmark; the oaks are along the bund.
  const circles = mine.footponds.filter(o => o.radius === 0.55);
  assert.equal(circles.length, 3);
  const oaks = mine.footponds.filter(o => o.radius === 0.8);
  assert.ok(oaks.length >= 3, `${oaks.length} oaks`);
});
