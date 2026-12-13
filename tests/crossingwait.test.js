import './dom.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildLandmarks } from '../src/world/landmarks/index.js';
import { FOOTHILLS, LEVEL_CROSSING, ROAD } from '../src/world/layout.js';
import { buildScenery } from '../src/world/scenery.js';

const scene = new THREE.Scene();
const obstacles = [...buildScenery(scene).obstacles];
const landmarks = buildLandmarks(scene, obstacles);
const { train, colliders } = landmarks.footline;
const { crossings } = FOOTHILLS;

/** The barriers' arms (capsules) within 12 m of (x, z). */
const armsNear = (list, { x, z }) => list.filter(c => c.ax !== undefined && Math.hypot(c.ax - x, c.az - z) < 12);
const sameArm = (a, b) => Math.hypot(a.ax - b.ax, a.az - b.az) < 0.01 && Math.hypot(a.bx - b.bx, a.bz - b.bz) < 0.01;

/** A trailer left standing across the middle of `arm`, along the road there, as the circles a standing trailer collides with. */
function trailerUnder(arm, road) {
  const middle = { x: (arm.ax + arm.bx) / 2, z: (arm.az + arm.bz) / 2 };
  const { dx, dz } = road.at(road.nearest(middle.x, middle.z).s);
  return [-2.4, -0.8, 0.8, 2.4].map(d => ({ x: middle.x + dx * d, z: middle.z + dz * d, radius: 1.1 }));
}

/** The corners of a car and the hitched trailer behind it (as footprint in game.js gives them), the trailer's middle on `arm`. */
function rigUnder(arm, road) {
  const middle = { x: (arm.ax + arm.bx) / 2, z: (arm.az + arm.bz) / 2 };
  const { dx, dz } = road.at(road.nearest(middle.x, middle.z).s);
  const corner = (along, side) => ({ x: middle.x + dx * along - dz * side, z: middle.z + dz * along + dx * side });
  // The car, 4.5 m long, stands in front of the trailer, which reaches 2.5 m back past the arm.
  return [corner(7, -1), corner(7, 1), corner(2.5, -1), corner(2.5, 1), corner(-2.5, -1.2), corner(-2.5, 1.2)];
}

/** Runs the foothills crossing `k` through a train passing, with `cover` under it, and returns every arm seen down. */
function footPass(k, cover) {
  const crossing = crossings[k];
  train.moveTo(crossing.s - 60, 0);
  const seen = [];
  for (let t = 0; t < 40; t += 0.1) {
    landmarks.update(0.1, 0.5, { player: crossing, cover });
    for (const arm of armsNear(colliders(), crossing)) if (!seen.some(other => sameArm(other, arm))) seen.push(arm);
  }
  // Well after the train has gone, both barriers are up again.
  train.moveTo(crossing.s + 600, 0);
  for (let t = 0; t < 15; t += 0.1) landmarks.update(0.1, 0.5, { player: crossing, cover });
  assert.equal(armsNear(colliders(), crossing).length, 0, `crossing ${k} stayed down`);
  return seen;
}

test('no barrier at a foothills crossing comes down onto a trailer or a car and trailer standing under it', () => {
  crossings.forEach((crossing, k) => {
    const arms = footPass(k, null);
    assert.equal(arms.length, 2, `crossing ${k} lowered ${arms.length} barriers with nothing under them`);
    for (const [i, arm] of arms.entries()) {
      const other = arms[1 - i];
      for (const cover of [
        { solids: trailerUnder(arm, crossing.path) },
        { outline: rigUnder(arm, crossing.path), solids: [] },
      ]) {
        const down = footPass(k, cover);
        assert.ok(
          !down.some(seen => sameArm(seen, arm)),
          `crossing ${k}: barrier ${i} came down onto what stood under it`,
        );
        // The other barrier, with nothing under it, still comes down.
        assert.ok(
          down.some(seen => sameArm(seen, other)),
          `crossing ${k}: barrier ${1 - i} stayed up with nothing under it`,
        );
      }
    }
  });
});

test('a barrier held up by a trailer comes down once the trailer has gone, and one already down stays down', () => {
  const crossing = crossings[0];
  const [arm] = footPass(0, null);
  const cover = { solids: trailerUnder(arm, crossing.path) };
  train.moveTo(crossing.s - 60, 0);
  let closed = 0;
  let lowered = false;
  for (let t = 0; t < 40 && !lowered; t += 0.1) {
    // The trailer is taken away long after the barrier would have come down without it.
    const there = closed < 8;
    landmarks.update(0.1, 0.5, { player: crossing, cover: there ? cover : null });
    if (train.crossingClosed(0)) closed += 0.1;
    const down = armsNear(colliders(), crossing).some(seen => sameArm(seen, arm));
    if (there) assert.ok(!down, 'the barrier came down onto the trailer');
    lowered ||= down;
  }
  assert.ok(lowered, 'the barrier never came down after the trailer had gone');
  // Once down, a trailer put under it (it can't be: the barrier is solid) does not lift it.
  for (let t = 0; t < 2; t += 0.1) landmarks.update(0.1, 0.5, { player: crossing, cover });
  assert.ok(
    armsNear(colliders(), crossing).some(seen => sameArm(seen, arm)) || !train.crossingClosed(0),
    'a barrier that was down went back up',
  );
});

test("no barrier at the valley's crossing comes down onto a trailer standing under it", () => {
  const { crossing } = landmarks;
  const near = ROAD.at(LEVEL_CROSSING.roadS);
  const pass = cover => {
    const seen = [];
    for (let t = 0; t < 12; t += 0.1) {
      landmarks.update(0.1, 0.5, { player: near, crossingClosed: true, cover });
      for (const arm of crossing.colliders()) if (!seen.some(other => sameArm(other, arm))) seen.push(arm);
    }
    for (let t = 0; t < 8; t += 0.1) landmarks.update(0.1, 0.5, { player: near, crossingClosed: false, cover });
    assert.equal(crossing.colliders().length, 0, 'the barriers stayed down');
    return seen;
  };
  const arms = pass(null);
  assert.equal(arms.length, 2);
  for (const [i, arm] of arms.entries()) {
    const down = pass({ solids: trailerUnder(arm, ROAD) });
    assert.ok(!down.some(seen => sameArm(seen, arm)), `barrier ${i} came down onto the trailer`);
    assert.ok(
      down.some(seen => sameArm(seen, arms[1 - i])),
      `barrier ${1 - i} stayed up with nothing under it`,
    );
  }
});

test('the steam train stops short of a trailer left standing on a crossing, as it does of the car', () => {
  const crossing = crossings[1];
  const LOOP = FOOTHILLS.railway.length;
  const between = (to, from) => ((((to - from + LOOP / 2) % LOOP) + LOOP) % LOOP) - LOOP / 2;
  const middle = crossing.path.at(crossing.roadS);
  const cover = { solids: trailerUnder({ ax: middle.x, az: middle.z, bx: middle.x, bz: middle.z }, crossing.path) };
  train.moveTo(crossing.s - 150, 0);
  let closest = Infinity;
  for (let t = 0; t < 60; t += 0.1) {
    landmarks.update(0.1, 0.5, { player: crossing, cover });
    closest = Math.min(closest, -between(train.getState().front, crossing.s));
  }
  assert.ok(closest > 3, `the engine ran to ${closest.toFixed(1)} m of the middle of the crossing`);
  assert.ok(closest < 30, `the engine stopped ${closest.toFixed(1)} m short, too far back`);
  train.moveTo(crossing.s + 600, 0);
});
