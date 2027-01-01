import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { lerp, smoothstep } from '../src/core/math.js';
import { surfaceUnder } from '../src/world/drivable.js';
import { STALL_ZONES } from '../src/world/layout.js';
import { createRoofs } from '../src/world/roofs.js';
import { createPath } from '../src/world/path.js';
import { RAINFOREST } from '../src/world/rainforest.js';
import { drivingHeight, isDriveable, terrainHeight, waterDepth } from '../src/world/terrain.js';
import { buildLand, checkGround, drive, everyVehicleDrives, stretch } from './farland.js';

const { falls, ford, river, bridge, court, hill } = RAINFOREST;
const roofs = [];
const built = buildLand(RAINFOREST, { roofs });
// It is in the scene once it has been looked at.
const camera = new THREE.PerspectiveCamera(50, 1.44, 0.1, 5000);
camera.position.set(RAINFOREST.x, 60, RAINFOREST.z);
built.lands.update(0, camera, null);
const [road, loop, middle, climb, muddy] = RAINFOREST.ways;
const named = name => {
  let found = null;
  built.scene.traverse(object => {
    if (object.name === name) found = object;
  });
  assert.ok(found, `there is no ${name}`);
  return found;
};

/** The corners of the creatures called `name`, where they are now. */
const standing = name => named(name).children.at(-1).userData.asItStands();

test('the ways of the rainforest are gentle, dry but for the ford, and clear, and its fence holds', () => {
  // But where the middle track fords the river, and where the loop is on its bridge, which are looked at below.
  const over = [bridge.from - 9, bridge.to + 1];
  const elsewhere = new Map([
    [middle, p => Math.hypot(p.x - ford.x, p.z - ford.z) > 26],
    [loop, p => p.s < over[0] || p.s > over[1]],
  ]);
  const ways = RAINFOREST.ways.map(way => {
    if (!elsewhere.has(way)) return way;
    const samples = way.path.samples.filter(elsewhere.get(way));
    assert.ok(samples.length > way.path.samples.length * 0.85, 'most of it is looked at');
    return { ...way, path: Object.create(way.path, { samples: { value: samples } }) };
  });
  checkGround({ ...RAINFOREST, ways }, built);
});

test('the ford is shallow, gentle and wide, with a firm way out on either side', () => {
  let deepest = 0;
  for (const p of middle.path.samples) {
    if (Math.hypot(p.x - ford.x, p.z - ford.z) > 26) continue;
    for (const side of [-4, -2, 0, 2, 4]) {
      const q = middle.path.offset(p.s, side);
      deepest = Math.max(deepest, waterDepth(q.x, q.z));
      assert.ok(isDriveable(q.x, q.z));
    }
    const ahead = middle.path.at(p.s + 8);
    assert.ok(Math.abs(terrainHeight(ahead.x, ahead.z) - terrainHeight(p.x, p.z)) / 8 < 0.13, `steep at ${p.s}`);
    for (const o of built.solid.near(p.x, p.z, 3)) {
      if (o.x === undefined) continue;
      assert.ok(Math.hypot(o.x - p.x, o.z - p.z) - (o.radius ?? 0) > 3, 'a stone stands in the ford');
    }
  }
  assert.ok(deepest > 0.15 && deepest < 0.7, `${deepest.toFixed(2)} m deep`);
});

test('every vehicle drives round the rainforest on cruise', () => {
  everyVehicleDrives(stretch(loop.path, 0, loop.path.length + 10), built.solid, 'the loop');
});

test('every vehicle drives through the ford and the ruins, and up the hill', () => {
  everyVehicleDrives(middle.path, built.solid, 'the middle track', { both: true });
  everyVehicleDrives(stretch(climb.path, 0, climb.path.length - 4), built.solid, 'the way up the hill');
});

test('the muddy track is driven up to its bog and away from it, and each end of the bog has a tree to winch to', () => {
  const zone = STALL_ZONES.find(({ id }) => id === 'rainforest-bog');
  const on = muddy.path.at((zone.from + zone.to) / 2);
  assert.equal(surfaceUnder(on.x, on.z), 'bog');
  everyVehicleDrives(stretch(muddy.path, 0, zone.from - 3), built.solid, 'the muddy track up to the bog');
  everyVehicleDrives(stretch(muddy.path, zone.to + 7), built.solid, 'the muddy track on from the bog');
  for (const [k, anchor] of RAINFOREST.anchors.entries()) {
    const { s, distance } = muddy.path.nearest(anchor.x, anchor.z);
    assert.ok(distance > 4.5 && distance < 8, `${distance.toFixed(1)} m from the track`);
    assert.ok(k ? s > zone.to + 8 : s < zone.from - 8);
    // It is a tree of the forest's own.
    assert.ok(anchor.own);
    assert.ok(built.obstacles.some(o => o.x === anchor.x && o.z === anchor.z));
  }
});

/** How far apart two solid things are, or null for shapes whose middles are not all there is to them. */
const gapBetween = (a, b) =>
  a.halfX || b.halfX || a.ax !== undefined || b.ax !== undefined
    ? null
    : Math.hypot(a.x - b.x, a.z - b.z) - a.radius - b.radius;

test('no car can be caught between two trunks: they stand together or a car and more apart', () => {
  const [x0, x1] = [RAINFOREST.x - RAINFOREST.half.x, RAINFOREST.x + RAINFOREST.half.x];
  const round = built.obstacles.filter(o => o.halfX === undefined && o.ax === undefined && o.x > x0 && o.x < x1);
  assert.ok(round.length > 2000, `${round.length} trunks and stones: hardly a jungle`);
  const cells = new Map();
  const key = (x, z) => `${Math.floor(x / 16)},${Math.floor(z / 16)}`;
  for (const o of round) cells.set(key(o.x, o.z), [...(cells.get(key(o.x, o.z)) ?? []), o]);
  const tight = [];
  for (const a of round) {
    for (const dx of [-16, 0, 16]) {
      for (const dz of [-16, 0, 16]) {
        for (const b of cells.get(key(a.x + dx, a.z + dz)) ?? []) {
          if (a === b) continue;
          const gap = gapBetween(a, b);
          if (gap > 1 && gap < 5.5) tight.push(`${gap.toFixed(1)} m at ${a.x.toFixed(0)}, ${a.z.toFixed(0)}`);
        }
      }
    }
  }
  assert.deepEqual(tight, []);
});

test('the loop runs behind the falls, under a roof the camera keeps below, with the water clear of it', () => {
  const cover = createRoofs(roofs);
  for (const along of [-12, 0, 12]) {
    const p = loop.path.at(falls.s + along);
    const high = cover.at(p.x, p.z) - terrainHeight(p.x, p.z);
    assert.ok(high > 7.5 && high < 14, `${high.toFixed(1)} m of room ${along} m along`);
  }
  const open = loop.path.at(falls.s + 60);
  assert.equal(cover.at(open.x, open.z), Infinity);
  // The cliff itself stands clear over the loop, and its foot is solid from one end to the other.
  const cliff = named('falls-cliff').children[0];
  const ray = new THREE.Raycaster();
  for (let s = falls.s - 60; s <= falls.s + 60; s += 3) {
    for (const side of [-2, 0, 2]) {
      const p = loop.path.offset(s, side);
      ray.set(new THREE.Vector3(p.x, terrainHeight(p.x, p.z) + 0.2, p.z), new THREE.Vector3(0, 1, 0));
      cliff.material.side = THREE.DoubleSide;
      const [hit] = ray.intersectObject(cliff);
      cliff.material.side = THREE.FrontSide;
      assert.ok(
        !hit || hit.distance > 7.5,
        `the cliff hangs ${hit?.distance.toFixed(1)} m over the loop at ${s.toFixed(0)}`,
      );
    }
  }
  for (let u = -120; u <= 120; u += 4) {
    // Straight at the cliff from the loop's side, a car is stopped before it is under the ground's slope.
    let stopped = false;
    for (let v = 0; v < 60 && !stopped; v += 0.5) {
      const p = falls.at(u, v);
      if (RAINFOREST.outside(p.x, p.z) > 0) stopped = true;
      for (const o of built.solid.near(p.x, p.z, 1)) {
        if (o.ax === undefined) continue;
        const [ex, ez] = [o.bx - o.ax, o.bz - o.az];
        const t = Math.max(0, Math.min(1, ((p.x - o.ax) * ex + (p.z - o.az) * ez) / (ex * ex + ez * ez)));
        if (Math.hypot(o.ax + ex * t - p.x, o.az + ez * t - p.z) < o.radius + 1) stopped = true;
      }
    }
    assert.ok(stopped, `nothing stops a car ${u} m along the cliff`);
  }
});

test('nothing hangs low over the ways: the rope bridge and the lianas are well over the camera', () => {
  const ray = new THREE.Raycaster();
  for (const name of ['rope-bridge', 'sloth', 'monkeys', 'jaguar', 'toucans']) {
    const place = named(name);
    place.updateMatrixWorld(true);
    // Creatures are looked at as they stand.
    const there = place.children.map(mesh => {
      if (!mesh.userData.asItStands) return mesh;
      const copy = new THREE.Mesh(mesh.userData.asItStands(), mesh.material);
      copy.matrixWorld.copy(mesh.matrixWorld);
      return copy;
    });
    for (const way of [road, loop]) {
      for (const p of way.path.samples) {
        if (Math.hypot(p.x - place.position.x, p.z - place.position.z) > 30) continue;
        const ground = terrainHeight(p.x, p.z);
        ray.set(new THREE.Vector3(p.x, ground + 0.5, p.z), new THREE.Vector3(0, 1, 0));
        for (const { distance } of ray.intersectObjects(there))
          assert.ok(distance > 8, `${name} hangs ${distance.toFixed(1)} m over ${way.id}`);
      }
    }
  }
});

test('the court of the ruins can be driven into, about in, and out of by its gates and its broken wall', () => {
  const at = (a, b) => [court.x + court.dx * a - court.dz * b, court.z + court.dz * a + court.dx * b];
  const drives = points => drive(createPath(points), built.solid);
  const round = [at(-44, 0), at(-18, 1), at(-8, 9), at(8, 9), at(18, 1), at(44, 1)];
  assert.equal(drives(round).problem, null, 'past the face');
  const across = [at(-30, 0), at(-6, 0), at(6, -9), at(10.2, -21), at(10.4, -29)];
  assert.equal(drives(across).problem, null, 'out through the breach');
});

test('those who live there move, and keep to their own place', () => {
  const cast = ['toucans', 'macaws', 'sloth', 'monkeys', 'jaguar', 'tapirs', 'frogs'];
  const corners = name => standing(name).attributes.position.array;
  const before = cast.map(corners);
  for (const [k, name] of cast.entries()) {
    const { position } = named(name);
    camera.position.set(position.x + 5, position.y + 6, position.z);
    camera.lookAt(position);
    for (let i = 0; i < 60 * 12; i++)
      built.lands.update(1 / 60, camera, null, { player: { x: position.x + 20, z: position.z }, night: 0 });
    const after = corners(name);
    let most = 0;
    for (let i = 0; i < after.length; i++) {
      assert.ok(Number.isFinite(after[i]), `${name} has come apart`);
      most = Math.max(most, Math.abs(after[i] - before[k][i]));
    }
    assert.ok(most > 0.01, `${name} never move`);
    const reach = named(name).children.at(-1).geometry.boundingSphere.radius;
    for (let i = 0; i < after.length; i += 3)
      assert.ok(Math.hypot(after[i], after[i + 1], after[i + 2]) < reach + 0.5, `${name} have wandered off`);
  }
  // The tapirs stay on the bank, out of the water, and off the track.
  const { position } = named('tapirs');
  const spots = standing('tapirs').attributes.position.array;
  for (let i = 0; i < spots.length; i += 90) {
    const [x, z] = [position.x + spots[i], position.z + spots[i + 2]];
    assert.ok(middle.path.nearest(x, z).distance > 6, 'a tapir stands on the track');
    assert.ok(river.nearest(x, z).distance > 2, 'a tapir is in midstream');
  }
});

test('the bridge of logs carries the loop over the river, and the hill looks over the trees to the falls', () => {
  // Its deck runs on from the banks with no step, high over the water.
  const deck = s => {
    const p = loop.path.at(s);
    return drivingHeight(p.x, p.z, Infinity);
  };
  for (let s = bridge.from - 9; s < bridge.to + 1; s += 1)
    assert.ok(Math.abs(deck(s + 2) - deck(s)) / 2 < 0.14, `a step ${s.toFixed(0)} m along the loop`);
  assert.ok(deck(bridge.s) > RAINFOREST.riverLevel + 5);
  assert.ok(river.nearest(loop.path.at(bridge.s).x, loop.path.at(bridge.s).z).distance < 3);
  const top = terrainHeight(hill.x, hill.z);
  const eye = new THREE.Vector3(hill.x, top + 7, hill.z);
  const lip = falls.at(0, -8);
  const to = new THREE.Vector3(lip.x, terrainHeight(falls.x, falls.z) + 26, lip.z);
  const ray = new THREE.Raycaster(eye, to.clone().sub(eye).normalize(), 5, eye.distanceTo(to) - 20);
  for (let d = 10; d < eye.distanceTo(to) - 20; d += 5) {
    const at = ray.ray.at(d, new THREE.Vector3());
    assert.ok(terrainHeight(at.x, at.z) < at.y - 5, 'the ground is in the way');
  }
});

test('the rainforest costs little to draw', () => {
  let [triangles, changing] = [0, 0];
  built.scene.traverse(object => {
    // The mountains of the land beside it have a limit of their own: see mountainbacks.test.js.
    if (!object.isMesh || object.name.startsWith('mountains of the ')) return;
    const count = (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3;
    // A tree changing from one shape to the next is drawn from a copy of both, in place of either: see scatter.js.
    if (object.geometry.attributes.face) changing += count;
    else triangles += count;
  });
  assert.ok(triangles < 400_000, `${triangles} triangles before anything is drawn many times over`);
  assert.ok(changing < 16_000, `${changing} more in the copies of trees that are changing`);
});

/**
 * How large a leaf is `away` metres from the camera, as a share of its full `size`, by what a changing `material`
 * works out for one with the turn `w` (see changing in scatter.js), and the `span` it changes over.
 */
function sizeOf(material) {
  const shader = { uniforms: {}, vertexShader: '#include <begin_vertex>', fragmentShader: '' };
  material.onBeforeCompile(shader);
  const sums = /#ifdef CROSSING([^#]*?float changed[^#]*?)#else/
    .exec(shader.vertexShader)[1]
    .replace(/\/\/.*/g, '')
    .replace(/\bfloat /g, 'const ')
    .replace(/transformed = mix\( face\.xyz, transformed, (.*) \);/, 'return $1;');
  const span = shader.uniforms.scatterSpan.value;
  // The shader's own functions, for its sums to be done here.
  const given = {
    clamp: (x, low, high) => Math.min(high, Math.max(low, x)),
    mix: lerp,
    step: (edge, x) => Number(x >= edge),
    smoothstep: (from, to, x) => smoothstep(x, from, to),
    sqrt: Math.sqrt,
    pow: Math.pow,
    scatterSpan: span,
  };
  const work = new Function(...Object.keys(given), 'away', 'face', sums);
  return { span, size: (away, w) => work(...Object.values(given), away, { w }) };
}

test('no leaf of the rainforest’s trees is seen to grow or shrink as they change from one shape to the next', () => {
  const [a, b, c] = [0, 0, 0].map(() => new THREE.Vector3());
  const leaf = new THREE.Triangle(a, b, c);
  const matrix = new THREE.Matrix4();
  // How many dots across a metre is a metre from the camera, on a laptop's screen.
  const DOTS = 800;
  let [kinds, worst] = [0, 0];
  built.scene.traverse(({ geometry, material, instanceMatrix, count }) => {
    if (!geometry?.attributes.face || !count) return;
    kinds++;
    const { span, size } = sizeOf(material);
    const { position, face } = geometry.attributes;
    let scale = 0;
    for (let i = 0; i < count; i++) scale += matrix.fromArray(instanceMatrix.array, i * 16).getMaxScaleOnAxis() / count;
    for (let i = 0; i < position.count; i += 3) {
      const w = face.getW(i);
      // Wood is thin, and thins.
      if (w % 2 > 0.99) continue;
      [a, b, c].forEach((corner, k) => corner.fromBufferAttribute(position, i + k));
      const area = leaf.getArea() * scale ** 2;
      for (let away = span.x; away < span.y; away += 0.5) {
        const grown = Math.abs(size(away + 0.5, w) ** 2 - size(away, w) ** 2) * area * (DOTS / away) ** 2;
        worst = Math.max(worst, grown);
      }
    }
  });
  assert.ok(kinds > 5, `only ${kinds} kinds of tree are changing`);
  // The largest is of a stand of trees up the mountains, seen from straight in front of it: it was 3,400 when it could be seen.
  assert.ok(worst < 600, `one grows by ${worst.toFixed(0)} dots in half a metre`);
});

test('each kind of plant on the rainforest’s floor has grown in by where it starts to be drawn', () => {
  const ranges = new Set();
  built.scene.traverse(({ material }) => {
    if (!('GRASS_RANGE' in (material?.defines ?? {}))) return;
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' };
    material.onBeforeCompile(shader);
    ranges.add(shader.uniforms.grassRange.value);
  });
  // As far as each is drawn: see plantFloor in rainforest.js.
  for (const near of [32, 38, 42, 45])
    assert.ok(ranges.has(near), `nothing dwindles by ${near} m, only by ${[...ranges]}`);
});
