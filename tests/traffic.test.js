import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LOCK, createLine, stepLine } from '../src/core/roadline.js';
import { FOOTHILLS, GRAVEL_HALF_WIDTH, OUTER_ROAD, ROAD, ROAD_HALF_WIDTH } from '../src/world/layout.js';
import {
  FOOT,
  LANE,
  OUTER,
  RING,
  VALLEY,
  bus,
  camperVan,
  createTraffic,
  createVehicle,
  saloon,
} from '../src/vehicles/traffic.js';
import { tractor } from '../src/vehicles/travellers.js';

const STEP = 1 / 60;

/** The corners of a body facing `heading` round (x, z), `ahead` metres before it and `behind` after it, `half` either side. */
function corners(x, z, heading, ahead, behind, half) {
  const [fx, fz] = [-Math.sin(heading), -Math.cos(heading)];
  return [
    [ahead, half],
    [ahead, -half],
    [-behind, -half],
    [-behind, half],
  ].map(([a, b]) => [x + fx * a - fz * b, z + fz * a + fx * b]);
}

/** The corners of a traveller as the traffic gives it. */
const bodyOf = t => corners(t.gx, t.gz, t.heading, t.front, t.back, t.half);

function segmentDistance([px, pz], [ax, az], [bx, bz]) {
  const [dx, dz] = [bx - ax, bz - az];
  const u = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - ax - u * dx, pz - az - u * dz);
}

/** How far apart two four-sided bodies are, or 0 where they overlap. */
function apart(a, b) {
  const separated = [a, b].some(shape =>
    shape.some(([ax, az], i) => {
      const [bx, bz] = shape[(i + 1) % 4];
      const [nx, nz] = [az - bz, bx - ax];
      const pa = a.map(([x, z]) => x * nx + z * nz);
      const pb = b.map(([x, z]) => x * nx + z * nz);
      return Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa);
    }),
  );
  if (!separated) return 0;
  let least = Infinity;
  for (const [p, q] of [
    [a, b],
    [b, a],
  ])
    for (const point of p)
      for (let i = 0; i < 4; i++) least = Math.min(least, segmentDistance(point, q[i], q[(i + 1) % 4]));
  return least;
}

/** How far a traveller's heading is from the way it moved between two states, while it moved. */
function crabbing(before, after) {
  const [dx, dz] = [after.gx - before.gx, after.gz - before.gz];
  if (Math.hypot(dx, dz) < 0.02) return 0;
  const motion = Math.atan2(-dx, -dz);
  return Math.abs(Math.atan2(Math.sin(motion - after.heading), Math.cos(motion - after.heading)));
}

/** How much faster than its speed and lock allow a traveller turned between two states. */
function overturned(before, after, dt) {
  const yaw =
    Math.abs(Math.atan2(Math.sin(after.heading - before.heading), Math.cos(after.heading - before.heading))) / dt;
  return yaw - (after.speed * Math.tan(LOCK)) / after.wheelbase;
}

/** The player's car, 4.7 m long and 2.2 m wide, as the traffic sees it. */
const BODY = { radius: 1.1, offsets: [1.25, -1.25], reach: 1.25 };

/**
 * One traveller, `model`, coming along `road` from `from` metres along it while the player's car
 * stands `side` metres right of the road's middle at `at` facing it, or comes towards it at
 * `speed`; `aside(time)` moves the car across the road, and `others` ([model, metres along,
 * direction, speed]) come along too. Records how close they came, whether the traveller crabbed or
 * turned too fast, and where it waited.
 */
function meet({
  network = VALLEY,
  road = ROAD,
  model,
  from,
  at,
  side,
  speed = 0,
  cruise = 7.5,
  seconds = 40,
  aside,
  others = [],
}) {
  const traffic = createTraffic(new THREE.Scene(), {
    ...network,
    travellers: [
      [model, from / road.length, 1, cruise],
      ...others.map(([other, along, direction, pace]) => [other, along / road.length, direction, pace]),
    ],
    visitors: [],
  });
  const seen = {
    closest: Infinity,
    crab: 0,
    over: 0,
    stoppedAt: Infinity,
    waited: 0,
    passed: false,
    offset: 0,
    toots: 0,
  };
  let s = at;
  let last = null;
  for (let time = 0; time < seconds; time += STEP) {
    s -= speed * STEP;
    const p = road.offset(s, aside ? aside(time) : side);
    const player = { x: p.x, z: p.z, heading: Math.atan2(p.dx, p.dz), speed, body: BODY };
    traffic.update(STEP, { player, night: 0, onToot: () => seen.toots++ });
    const [t] = traffic.getState();
    const gap = apart(bodyOf(t), corners(p.x, p.z, player.heading, 2.35, 2.35, 1.1));
    seen.closest = Math.min(seen.closest, gap);
    if (last) {
      seen.crab = Math.max(seen.crab, crabbing(last, t));
      seen.over = Math.max(seen.over, overturned(last, t, STEP));
    }
    if (t.speed < 0.05 && gap < 30) {
      seen.stoppedAt = Math.min(seen.stoppedAt, gap);
      seen.waited += STEP;
    }
    if (((t.s - s + road.length * 1.5) % road.length) - road.length / 2 > t.back + 3) seen.passed = true;
    seen.offset = t.offset;
    last = t;
  }
  return seen;
}

// A straight stretch of the trail, and one of the outer road.
const STRAIGHT = 680;
const GRAVEL = 1150;

test('a traveller steered onto a new line turns gently, moves sideways only while it rolls, and dips as it brakes', () => {
  const line = createLine({ wheelbase: 2.6, length: 4.2, offset: LANE, speed: 8 });
  let most = 0;
  let travelled = 0;
  for (let time = 0; time < 12; time += STEP) {
    travelled += stepLine(line, { to: -1, target: 8 }, 0, STEP);
    most = Math.max(most, Math.abs(line.psi));
  }
  assert.ok(Math.abs(line.n + 1) < 0.1, `on its new line (${line.n.toFixed(2)})`);
  assert.ok(most < 0.25, `never more than ${most.toFixed(2)} rad off the road's direction`);
  assert.ok(travelled > 80, 'it kept going along the road');
  // Stopped, it stays where it is, whatever line it wants.
  const stopped = createLine({ wheelbase: 2.6, length: 4.2, offset: LANE });
  for (let time = 0; time < 3; time += STEP) stepLine(stopped, { to: -2, target: 0 }, 0, STEP);
  assert.equal(stopped.n, LANE);
  // Braking, its nose dips; pulling away, it lifts.
  const braking = createLine({ wheelbase: 2.6, length: 4.2, offset: LANE, speed: 8 });
  for (let time = 0; time < 1.5; time += STEP) stepLine(braking, { to: LANE, target: 0 }, 0, STEP);
  assert.ok(braking.pitch < -0.004, `nose down ${braking.pitch.toFixed(3)}`);
  // And it leans out in a bend: a bend to the right lifts its right side.
  const turning = createLine({ wheelbase: 2.6, length: 4.2, offset: LANE, speed: 8 });
  for (let time = 0; time < 3; time += STEP) stepLine(turning, { to: LANE, target: 8 }, 1 / 40, STEP);
  assert.ok(turning.roll > 0.005, `leaning ${turning.roll.toFixed(3)}`);
});

test('on every road the travellers move the way they face and turn no faster than their speed and lock allow', () => {
  for (const network of [VALLEY, RING, OUTER, FOOT]) {
    const traffic = createTraffic(new THREE.Scene(), network);
    const player = { x: 1e5, z: 1e5, heading: 0, speed: 0 };
    let last = traffic.getState();
    let crab = 0;
    let over = 0;
    for (let time = 0; time < 300; time += 1 / 30) {
      traffic.update(1 / 30, { player, night: 0 });
      const now = traffic.getState();
      now.forEach((t, i) => {
        crab = Math.max(crab, crabbing(last[i], t));
        over = Math.max(over, overturned(last[i], t, 1 / 30));
      });
      last = now;
    }
    assert.ok(
      crab < 0.06,
      `${network.road.length.toFixed(0)} m road: heading ${crab.toFixed(3)} rad off the way it moved`,
    );
    assert.ok(over < 0.01, `turning ${over.toFixed(3)} rad/s faster than it can`);
  }
});

test("a traveller goes round the player's car standing in its lane, a metre clear, and comes back into its lane", () => {
  for (const [model, cruise] of [
    [saloon, 7.5],
    [bus, 8.5],
  ]) {
    const seen = meet({ model, cruise, from: STRAIGHT - 120, at: STRAIGHT, side: LANE });
    assert.ok(seen.closest >= 1, `${seen.closest.toFixed(2)} m clear`);
    assert.ok(seen.passed, 'it got past');
    assert.ok(Math.abs(seen.offset - LANE) < 0.3, `back in its lane (${seen.offset.toFixed(2)})`);
    assert.ok(seen.crab < 0.05 && seen.over < 0.01, 'turning as a car turns');
    assert.equal(seen.waited, 0, 'without stopping');
  }
});

test("a traveller that has to wait for someone coming the other way still gets round the player's car after", () => {
  for (const [model, cruise, other, pace] of [
    [saloon, 7.5, bus, 8.5],
    [bus, 8.5, saloon, 7.5],
  ]) {
    const seen = meet({
      model,
      cruise,
      from: STRAIGHT - 120,
      at: STRAIGHT,
      side: LANE,
      others: [[other, 800, -1, pace]],
      seconds: 50,
    });
    assert.ok(seen.passed, 'it got past');
    assert.ok(seen.closest >= 1, `${seen.closest.toFixed(2)} m clear`);
    assert.ok(Math.abs(seen.offset - LANE) < 0.3, `back in its lane (${seen.offset.toFixed(2)})`);
  }
});

test("a traveller meeting the player's car coming down the middle towards it keeps out of its way", () => {
  for (const speed of [1.5, 5]) {
    const seen = meet({ model: camperVan, from: STRAIGHT - 160, at: STRAIGHT + 40, side: 0, speed });
    assert.ok(seen.closest >= 1, `at ${speed} m/s, ${seen.closest.toFixed(2)} m clear`);
    assert.ok(seen.passed && seen.crab < 0.05);
  }
});

test("on a road too narrow to go round, a traveller stops well short of the player's car and goes once it moves aside, with a toot", () => {
  const seen = meet({
    network: OUTER,
    road: OUTER_ROAD,
    model: saloon,
    cruise: 8,
    from: GRAVEL - 150,
    at: GRAVEL,
    side: 0,
    seconds: 60,
    aside: time => (time < 35 ? 0 : -Math.min(2.6, (time - 35) * 1.5)),
  });
  assert.ok(seen.waited > 6, `it waited ${seen.waited.toFixed(0)} s`);
  assert.ok(seen.stoppedAt >= 3, `${seen.stoppedAt.toFixed(1)} m short`);
  assert.ok(seen.passed, 'and went on once there was room');
  assert.ok(seen.closest >= 1, `${seen.closest.toFixed(2)} m clear`);
  assert.equal(seen.toots, 1, 'one soft toot while it waited');
});

test('pulling over for an emergency vehicle, and the emergency vehicle going round the player, nobody crabs or touches', () => {
  const traffic = createTraffic(new THREE.Scene());
  const s = ROAD.length * 0.55;
  traffic.callOut(ROAD.offset(s, 0));
  // Stand in the lane the emergency vehicle comes along.
  const { x, z } = traffic.emergency();
  const direction = ROAD.wrap(ROAD.nearest(x, z).s - s) > ROAD.length / 2 ? 1 : -1;
  const p = ROAD.offset(s, direction * LANE);
  const player = { x: p.x, z: p.z, heading: Math.atan2(p.dx * direction, p.dz * direction), speed: 0, body: BODY };
  const car = corners(p.x, p.z, player.heading, 2.35, 2.35, 1.1);
  let last = null;
  let crab = 0;
  let over = 0;
  let closest = Infinity;
  let pulledOver = false;
  let passed = false;
  for (let time = 0; time < 120 && traffic.emergency(); time += STEP) {
    traffic.update(STEP, { player, night: 0 });
    const everyone = [...traffic.getState(), traffic.emergency()].filter(Boolean);
    if (last && everyone.length === last.length)
      everyone.forEach((t, i) => {
        crab = Math.max(crab, crabbing(last[i], t));
        over = Math.max(over, overturned(last[i], t, STEP));
      });
    const responder = everyone.at(-1);
    if (responder.emergency) {
      closest = Math.min(closest, apart(bodyOf(responder), car));
      for (const t of everyone.slice(0, -1)) closest = Math.min(closest, apart(bodyOf(t), bodyOf(responder)) + 0.5);
      if (Math.hypot(responder.gx - p.x, responder.gz - p.z) < 6) passed = true;
    }
    if (traffic.getState().some(t => t.pulledOver)) pulledOver = true;
    last = everyone;
  }
  assert.ok(passed, 'it went past the car');
  assert.ok(pulledOver, 'the others pulled over');
  assert.ok(closest >= 0.6, `closest ${closest.toFixed(2)} m`);
  assert.ok(crab < 0.06 && over < 0.01, `crabbing ${crab.toFixed(3)}, turning ${over.toFixed(3)} too fast`);
});

test('an emergency vehicle coming up behind one waiting at the car, with another coming the other way: all of them get by, and nobody touches', () => {
  for (const start of [930, 1000, 1030]) {
    const traffic = createTraffic(new THREE.Scene(), {
      ...VALLEY,
      travellers: [
        [camperVan, 840 / ROAD.length, 1, 7.5],
        [bus, start / ROAD.length, -1, 8.5],
      ],
    });
    const p = ROAD.offset(905, LANE);
    const player = { x: p.x, z: p.z, heading: Math.atan2(-p.dx, -p.dz), speed: 0, body: BODY };
    const car = corners(p.x, p.z, player.heading, 2.35, 2.35, 1.1);
    // Called out until it comes the camper van's way.
    const away = { x: 1e5, z: 1e5 };
    for (
      let tries = 0;
      tries < 10 && !(traffic.callOut(player, 'ambulance') && traffic.emergency().direction === 1);
      tries++
    )
      for (let time = 0; time < 30; time += STEP) traffic.update(STEP, { player: away, night: 0 });
    assert.equal(traffic.emergency()?.direction, 1);
    const past = s => ROAD.wrap(s - 905) > 8 && ROAD.wrap(s - 905) < ROAD.length / 2;
    let closest = Infinity;
    let longest = 0;
    let camperBy = false;
    let responderBy = false;
    const still = [0, 0];
    for (let time = 0; time < 100; time += STEP) {
      traffic.update(STEP, { player, night: 0 });
      const travellers = traffic.getState();
      const responder = traffic.emergency();
      const everyone = responder ? [...travellers, responder] : travellers;
      everyone.forEach((t, i) => {
        closest = Math.min(closest, apart(bodyOf(t), car));
        for (const o of everyone.slice(i + 1)) closest = Math.min(closest, apart(bodyOf(t), bodyOf(o)));
      });
      travellers.forEach((t, k) => {
        still[k] = t.speed < 0.2 ? still[k] + STEP : 0;
        longest = Math.max(longest, still[k]);
      });
      camperBy ||= past(travellers[0].s);
      responderBy ||= !responder || past(responder.s);
    }
    assert.ok(responderBy && camperBy, `from ${start}: the ambulance ${responderBy}, the camper van ${camperBy}`);
    assert.ok(longest < 45, `from ${start}: one stood still ${longest.toFixed(0)} s`);
    assert.ok(closest >= 0.3, `from ${start}: closest ${closest.toFixed(2)} m`);
  }
});

test('a faster traveller behind the tractor goes round it where the road is clear and straight, and keeps clear of it', () => {
  const at = OUTER_ROAD.length * 0.3;
  const traffic = createTraffic(new THREE.Scene(), {
    ...OUTER,
    travellers: [
      [tractor, at / OUTER_ROAD.length, 1, 3.4],
      [saloon, (at - 60) / OUTER_ROAD.length, 1, 8],
    ],
    visitors: [],
  });
  const player = { x: 1e5, z: 1e5, heading: 0, speed: 0 };
  let closest = Infinity;
  let ahead = false;
  for (let time = 0; time < 200 && !ahead; time += STEP) {
    traffic.update(STEP, { player, night: 0 });
    const [rig, car] = traffic.getState();
    closest = Math.min(closest, apart(bodyOf(rig), bodyOf(car)));
    if (((car.s - rig.s + OUTER_ROAD.length * 1.5) % OUTER_ROAD.length) - OUTER_ROAD.length / 2 > 20) ahead = true;
  }
  assert.ok(ahead, 'it got past');
  assert.ok(closest >= 1, `${closest.toFixed(2)} m clear`);
});

/**
 * True where a point is on the foothills' street, its gravel loop or its square, or just over the
 * edge of the gravel onto its levelled shoulder, as a corner of the bus is for a moment where the
 * street turns onto the loop.
 */
function onFootRoad(x, z) {
  const { street, loop, square } = FOOTHILLS;
  return (
    street.nearest(x, z).distance < ROAD_HALF_WIDTH + 0.6 ||
    loop.nearest(x, z).distance < GRAVEL_HALF_WIDTH + 0.6 ||
    Math.hypot(x - square.x, z - square.z) < 18
  );
}

/** `network` with the last of the kinds that take turns at each place on it there from the start. */
const turned = network => ({
  ...network,
  travellers: network.travellers.map(([model, ...rest]) => [[model].flat().at(-1), ...rest]),
});

test('every traveller drives the whole of its road without its sides ever leaving it', () => {
  for (const network of [VALLEY, RING, OUTER, FOOT, turned(VALLEY), turned(RING)]) {
    const traffic = createTraffic(new THREE.Scene(), network);
    const player = { x: 1e5, z: 1e5, heading: 0, speed: 0 };
    const length = network.road.length;
    const start = traffic.getState().map(t => t.s);
    const driven = start.map(() => 0);
    let last = start;
    let worst = -Infinity;
    for (let time = 0; time < 1800 && driven.some(d => d < length); time += 1 / 20) {
      traffic.update(1 / 20, { player, night: 0 });
      const now = traffic.getState();
      now.forEach((t, i) => {
        driven[i] += Math.abs(((t.s - last[i] + length * 1.5) % length) - length / 2);
        worst = Math.max(worst, Math.abs(t.offset) + t.half - network.edge(t.s));
        if (network === FOOT)
          for (const [x, z] of bodyOf(t)) assert.ok(onFootRoad(x, z), `a corner off the road at ${t.s.toFixed(0)}`);
      });
      last = now.map(t => t.s);
    }
    assert.ok(
      driven.every(d => d >= length),
      `all round the ${length.toFixed(0)} m road (${driven.map(d => d.toFixed(0))})`,
    );
    assert.ok(worst < 0.05, `a side ${worst.toFixed(2)} m past the edge`);
  }
});

test('the foothills travellers wait at a level crossing while its barriers are down', () => {
  const traffic = createTraffic(new THREE.Scene(), FOOT);
  const { s } = FOOT.crossings[0];
  const blockers = [-LANE, LANE].map(side => FOOT.road.offset(s, side));
  const player = { x: 1e5, z: 1e5, heading: 0, speed: 0 };
  let nearest = Infinity;
  for (let time = 0; time < 400; time += 1 / 30) {
    traffic.update(1 / 30, { player, blockers, night: 0 });
    for (const t of traffic.getState()) {
      const ahead = ((s - t.s + FOOT.road.length * 1.5) % FOOT.road.length) - FOOT.road.length / 2;
      if (ahead > 0 && ahead < 40) nearest = Math.min(nearest, ahead - t.front);
    }
  }
  assert.ok(nearest > 3 && nearest < 9, `they stopped ${nearest.toFixed(1)} m short`);
});

test('with the car standing across the road and a bus waiting beyond it in the only gap, the bus backs up slowly and the ambulance gets by', () => {
  const s = 100;
  const traffic = createTraffic(new THREE.Scene(), {
    ...VALLEY,
    travellers: [
      [bus, (s - 136) / ROAD.length, 1, 7.5],
      [bus, (s + 76) / ROAD.length, -1, 7.5],
    ],
  });
  const p = ROAD.offset(s, 1.4);
  const player = { x: p.x, z: p.z, heading: Math.atan2(-p.dx, -p.dz) + 1.41, speed: 0, body: BODY };
  const car = corners(p.x, p.z, player.heading, 2.35, 2.35, 1.1);
  for (let time = 0; time < 25; time += STEP) traffic.update(STEP, { player, night: 0 });
  assert.ok(traffic.callOut(player, 'ambulance'));
  assert.equal(traffic.emergency().direction, 1);
  let closest = Infinity;
  let backing = 0;
  let by = false;
  let last = traffic.getState();
  for (let time = 0; time < 90 && !by; time += STEP) {
    traffic.update(STEP, { player, night: 0 });
    const travellers = traffic.getState();
    const responder = traffic.emergency();
    const everyone = responder ? [...travellers, responder] : travellers;
    everyone.forEach((t, i) => {
      closest = Math.min(closest, apart(bodyOf(t), car));
      for (const o of everyone.slice(i + 1)) closest = Math.min(closest, apart(bodyOf(t), bodyOf(o)));
    });
    travellers.forEach((t, i) => {
      const moved = ((((t.s - last[i].s) * t.direction) % ROAD.length) + ROAD.length * 1.5) % ROAD.length;
      backing = Math.max(backing, -(moved - ROAD.length / 2) / STEP);
    });
    last = travellers;
    by = !responder || ROAD.wrap(responder.s - s + ROAD.length / 2) - ROAD.length / 2 > 8;
  }
  assert.ok(by, 'the ambulance got by the car');
  assert.ok(backing > 0.3 && backing < 0.95, `backed up at ${backing.toFixed(2)} m/s`);
  assert.ok(closest >= 0.3, `closest ${closest.toFixed(2)} m`);
});

test('the kinds that share a place on the road take turns, only ever out of sight, with no more of them about at once', () => {
  for (const network of [VALLEY, RING]) {
    const { road, travellers } = network;
    const scene = new THREE.Scene();
    const calm = { ...network, firstCall: [Infinity, Infinity] };
    const traffic = createTraffic(scene, calm);
    const p = road.at(road.length * 0.4);
    // Standing well off the road, near enough to see everyone who comes by.
    const player = { x: p.x - p.dz * 60, z: p.z + p.dx * 60, heading: 0, speed: 0 };
    const met = travellers.map(() => new Set());
    let last = traffic.getState();
    for (let time = 0; time < 1500; time += 1 / 20) {
      traffic.update(1 / 20, { player, night: 0 });
      const now = traffic.getState();
      assert.equal(now.length, travellers.length);
      now.forEach(({ gx, gz }, i) => {
        const place = traffic.places[i];
        assert.ok(Math.hypot(place.x - gx, place.z - gz) < 1e-6, 'its place is that of whichever of them is there');
      });
      assert.ok(scene.children.length <= travellers.length, 'one vehicle for each place on the road');
      now.forEach((t, i) => {
        const away = Math.hypot(t.gx - player.x, t.gz - player.z);
        if (away < 300) met[i].add(t.turn);
        if (t.turn === last[i].turn) return;
        assert.ok(away > 300, `swapped ${away.toFixed(0)} m away`);
        const step = Math.hypot(t.gx - last[i].gx, t.gz - last[i].gz);
        assert.ok(step < 1, `it drives on from where the one before it was, not ${step.toFixed(1)} m off`);
        for (const other of now)
          if (other !== t) assert.ok(Math.hypot(other.gx - t.gx, other.gz - t.gz) > 12, 'not onto anyone else');
      });
      last = now;
    }
    travellers.forEach(([model], i) => {
      const kinds = [model].flat().length;
      assert.equal(met[i].size, kinds, `place ${i} on the road showed ${met[i].size} of its ${kinds} kinds`);
    });
  }
});

test('a car far off is one mesh with its wheels where they were, and comes apart again as it nears', () => {
  const car = createVehicle(saloon());
  /** What is drawn of the car: its meshes, their triangles, and the space it takes up. */
  const seen = () => {
    const box = new THREE.Box3();
    let [meshes, triangles] = [0, 0];
    car.root.updateMatrixWorld(true);
    car.root.traverseVisible(mesh => {
      if (!mesh.isMesh) return;
      meshes++;
      triangles += (mesh.geometry.index ?? mesh.geometry.attributes.position).count / 3;
      box.expandByObject(mesh);
    });
    return { meshes, triangles, size: box.getSize(new THREE.Vector3()).length() };
  };
  const apart = seen();
  car.join(true);
  const joined = seen();
  // The body with its glass, and the lamps.
  assert.equal(joined.meshes, 2);
  // A model has a far shape of its own, and one built in code is the same parts joined.
  assert.ok(joined.triangles < apart.triangles / 3, `${joined.triangles} triangles, not ${apart.triangles}`);
  // As long and as wide as it was, to within a mirror.
  assert.ok(Math.abs(joined.size - apart.size) < 0.1, `${joined.size} m across, not ${apart.size} m`);
  car.join(false);
  assert.deepEqual(seen(), apart);
});
