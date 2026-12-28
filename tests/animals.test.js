import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import './dom.js';
import { animalKit, createFlock, standingShape } from '../src/world/animals.js';
import { wholeModel } from '../src/world/critterparts.js';
import { createGorgeCritters } from '../src/world/gorgecritters.js';
import { GORGE, HERDS } from '../src/world/layout.js';
import { terrainHeight } from '../src/world/terrain.js';
import { KINDS, createHerds, modelledHerd } from '../src/world/herds.js';
import { createWildlife } from '../src/world/wildlife.js';

const BEASTS = ['sheep', 'cow', 'deer', 'fox', 'horse', 'rabbit', 'goat', 'pig', 'wolf', 'dog'];
// The big ones and the spotted one, which are few and may be made of more.
const GREAT = ['caribou', 'moose', 'bear', 'lynx', 'polarbear', 'camel', 'snowleopard'];
const WILD = ['boar', 'mouflon', 'ibex', 'chamois', 'arcticfox'];
const BIRDS = ['hen', 'rooster', 'duck', 'goose'];
const GRAVITY = 9.81;

/** One animal of a kind in a flock of its own, told where it is by `at`, with where its joints have been put. */
function one(kind, at) {
  const kit = animalKit(kind);
  const flock = createFlock(new THREE.Scene(), kit, 1);
  const [near, far] = flock.meshes;
  const matrix = new THREE.Matrix4();
  const joint = (kind, index = 0) => {
    const which = kit.joints.findIndex(j => j.kind === kind && j.index === index);
    return matrix.fromArray(near.userData.joints.image.data, which * 16);
  };
  return {
    kit,
    near,
    far,
    /** Draws it, looked at from `away` metres off. */
    step(dt, away = 5) {
      flock.begin({ x: at.x + away, z: at.z });
      flock.place(0, at, dt);
      flock.end();
    },
    body: () => joint('body').clone(),
    joint: (kind, index) => joint(kind, index).clone(),
    /** Where each foot is, and how far above the ground under it. */
    feet: () =>
      kit.legs.map((leg, i) => {
        // A leg that bends has its foot on the part below the knee.
        const foot = new THREE.Vector3(0, -leg.h, 0).applyMatrix4(joint(leg.knee ? 'shank' : 'leg', i));
        return { x: foot.x, y: foot.y, z: foot.z, above: foot.y - terrainHeight(foot.x, foot.z) };
      }),
  };
}

/** The ground's slope at a place, in radians. */
const slopeAt = (x, z) =>
  Math.atan(
    Math.hypot(terrainHeight(x + 1, z) - terrainHeight(x - 1, z), terrainHeight(x, z + 1) - terrainHeight(x, z - 1)) /
      2,
  );

test('each of the animals is a body, a head and legs that turn at the hip, standing on its feet and facing +X', () => {
  for (const kind of [...BEASTS, ...WILD, ...GREAT, ...BIRDS]) {
    const kit = animalKit(kind);
    assert.ok(kit, kind);
    assert.equal(kit.legs.length, BIRDS.includes(kind) ? 2 : 4, `${kind}'s legs`);
    for (const part of ['body', 'head'])
      assert.ok(
        kit.joints.some(joint => joint.kind === part),
        `${kind}'s ${part}`,
      );
    for (const leg of kit.legs) assert.ok(leg.h > 0.1, `${kind}'s hip is ${leg.h} up`);
    assert.ok(kit.neck.a > 0, `${kind}'s head is in front`);
    const far = kit.far.attributes.position.count / 3;
    assert.ok(far > 0 && far <= 150, `${kind} far off is ${far} triangles`);
    const standing = standingShape(kit);
    standing.computeBoundingBox();
    assert.ok(
      Math.abs(standing.boundingBox.min.y) < 0.02,
      `${kind} stands ${standing.boundingBox.min.y} off the ground`,
    );
    assert.ok(
      standing.attributes.position.count / 3 <= (GREAT.includes(kind) ? 1600 : 1200),
      `${kind} is ${standing.attributes.position.count / 3} triangles`,
    );
  }
  assert.equal(animalKit('unicorn'), null, 'no model, no kit: whoever asked draws its own');
  // A hind is the deer without its antlers.
  const [stag, hind] = [animalKit('deer'), animalKit('deer', { without: ['antlers'] })];
  assert.ok(standingShape(hind).attributes.position.count < standingShape(stag).attributes.position.count);
});

test('a flock is two meshes however many animals it has: the animals near by, and their simple shapes far off', () => {
  const scene = new THREE.Scene();
  const flock = createFlock(scene, animalKit('horse'), 12);
  assert.equal(scene.children.length, 2);
  flock.begin({ x: 0, z: 0 });
  for (let i = 0; i < 12; i++) flock.place(i, { x: i * 30, z: 0, heading: 0 }, 1 / 60);
  flock.end();
  const [near, far] = flock.meshes;
  assert.equal(near.count + far.count, 12);
  assert.ok(near.count >= 3 && far.count >= 3, `${near.count} near and ${far.count} far`);
  // Every herd of a kind there is a model of is such a flock.
  const world = new THREE.Scene();
  createHerds(world);
  let meshes = 0;
  world.traverse(mesh => mesh.isInstancedMesh && mesh.userData.joints && meshes++);
  assert.equal(meshes, HERDS.length);
  assert.equal(world.children.length, HERDS.length * 2);
});

test('the young of a herd are drawn with the grown ones, without what only those have', () => {
  const { flock, drawn, kit } = modelledHerd(new THREE.Scene(), 'moose', { count: 2, young: 1, seed: 3 });
  assert.deepEqual(
    kit.spares.map(({ name, on }) => [name, on]),
    [['antlers', 'head']],
  );
  flock.begin({ x: 0, z: 0 });
  drawn.forEach((one, i) => flock.place(i, Object.assign(one, { x: i * 6 }), 1 / 60));
  flock.end();
  const [near] = flock.meshes;
  assert.equal(near.count, 2);
  const { data, width } = near.userData.joints.image;
  const place = (i, kind) => {
    const from = i * width * 4 + kit.joints.findIndex(joint => joint.kind === kind) * 16;
    return [...data.slice(from, from + 12)];
  };
  assert.ok(
    place(0, 'spare').every(part => part === 0),
    'the calf has no antlers',
  );
  assert.deepEqual(place(1, 'spare'), place(1, 'head'), "the bull's are on its head");
  // A herd with no young needs no spare parts, and one that goes without a thing does not have it at all.
  assert.equal(modelledHerd(new THREE.Scene(), 'boar', { count: 3, seed: 3 }).kit.spares.length, 0);
  // Every kind there is has a model, and stands about as tall in it as it does in blocks.
  for (const [name, { hip }] of Object.entries(KINDS)) {
    const herd = modelledHerd(new THREE.Scene(), name, { count: 1, seed: 3 });
    const legs = (herd.kit.reach * herd.size(1)) / hip;
    assert.ok(legs >= 0.99 && legs < 1.2, `${name}'s legs are ${legs} times the length`);
  }
});

test('walking, a foot that is down stays where it was put, and every foot takes its turn', () => {
  const herd = HERDS.find(h => h.kind === 'horse');
  // At a walk, a trot and a gallop for its size: the pace is the speed over the root of gravity times leg length.
  for (const [kind, pace] of [
    ['horse', 0.25],
    ['cow', 0.25],
    ['sheep', 0.25],
    ['pig', 0.25],
    ['goat', 0.25],
    ['deer', 0.25],
    ['caribou', 0.25],
    ['moose', 0.25],
    ['bear', 0.25],
    ['lynx', 0.25],
    ['polarbear', 0.25],
    ['camel', 0.25],
    ['boar', 0.25],
    ['mouflon', 0.25],
    ['snowleopard', 0.25],
    ['arcticfox', 1.5],
    ['hen', 0.25],
    ['goose', 0.25],
    ['horse', 0.6],
    ['horse', 1.5],
    ['fox', 1.5],
  ]) {
    const at = { x: herd.x, z: herd.z, heading: 0.4 };
    const animal = one(kind, at);
    const speed = pace * Math.sqrt(GRAVITY * animal.kit.reach);
    const dt = 1 / 60;
    let last = null;
    const down = animal.kit.legs.map(() => 0);
    const up = animal.kit.legs.map(() => 0);
    const slid = animal.kit.legs.map(() => 0);
    let walked = 0;
    for (let frame = 0; frame < 480; frame++) {
      at.x += Math.cos(at.heading) * speed * dt;
      at.z -= Math.sin(at.heading) * speed * dt;
      animal.step(dt);
      const feet = animal.feet();
      if (frame > 120) {
        walked += speed * dt;
        feet.forEach((foot, i) => {
          assert.ok(foot.above > -0.03, `${kind}'s foot is ${foot.above} under the ground`);
          if (foot.above > 0.01) return up[i]++;
          down[i]++;
          if (foot.above < 0.003 && last[i].above < 0.003)
            slid[i] += Math.hypot(foot.x - last[i].x, foot.z - last[i].z);
        });
      }
      last = feet;
    }
    for (let i = 0; i < down.length; i++) {
      // A foot dragged along with the body would slide for as far as it is down: half the way or more.
      assert.ok(slid[i] < walked * 0.03, `${kind}'s leg ${i} slides ${slid[i].toFixed(3)} m in ${walked.toFixed(1)} m`);
      assert.ok(up[i] > 20, `${kind}'s leg ${i} is lifted for ${up[i]} frames`);
      if (pace < 0.5)
        assert.ok(down[i] > up[i], `${kind}'s leg ${i} is down for ${down[i]} frames and up for ${up[i]}`);
    }
  }
});

test('a beast on four legs bends them as it walks, the fore knee forward and the hock back, and stands on them straight', () => {
  const herd = HERDS.find(h => h.kind === 'horse');
  for (const kind of [
    'horse',
    'cow',
    'deer',
    'wolf',
    'fox',
    'caribou',
    'moose',
    'bear',
    'lynx',
    ...GREAT.slice(4),
    ...WILD,
  ]) {
    const at = { x: herd.x, z: herd.z, heading: 0 };
    const animal = one(kind, at);
    // How far each leg is bent: the turn between the parts above and below its knee.
    const bends = () =>
      animal.kit.legs.map((leg, i) => {
        const [upper, lower] = ['leg', 'shank'].map(part => {
          const e = animal.joint(part, i).elements;
          return Math.atan2(e[4], e[5]);
        });
        return lower - upper;
      });
    for (let frame = 0; frame < 120; frame++) animal.step(1 / 60);
    const standing = bends();
    const most = standing.map(() => 0);
    const speed = 0.25 * Math.sqrt(GRAVITY * animal.kit.reach);
    for (let frame = 0; frame < 480; frame++) {
      at.x += speed / 60;
      animal.step(1 / 60);
      bends().forEach((bend, i) => {
        if (Math.abs(bend) > Math.abs(most[i])) most[i] = bend;
      });
    }
    animal.kit.legs.forEach((leg, i) => {
      assert.ok(leg.knee, `${kind}'s leg ${i} has a knee`);
      assert.ok(Math.abs(standing[i]) < 0.35, `${kind}'s leg ${i} is bent by ${standing[i].toFixed(2)} as it stands`);
      assert.ok(Math.abs(most[i]) > 0.35, `${kind}'s leg ${i} bends by no more than ${most[i].toFixed(2)}`);
    });
    // The fore legs and the hind ones fold opposite ways.
    const middle = animal.kit.legs.reduce((sum, leg) => sum + leg.a / 4, 0);
    const [fore, hind] = [true, false].map(front => most.filter((_, i) => animal.kit.legs[i].a > middle === front));
    assert.ok(
      fore.every(bend => Math.sign(bend) === Math.sign(fore[0])),
      `${kind}'s fore legs`,
    );
    assert.ok(
      hind.every(bend => Math.sign(bend) === -Math.sign(fore[0])),
      `${kind}'s hind legs`,
    );
  }
});

test('on a slope an animal has its feet on the ground, follows the ground from fore feet to hind, and does not lean to the side', () => {
  // Every place a herd of these kinds can stand that is steep, up to the steepest the solver follows with its body.
  const spots = [];
  for (const herd of HERDS) {
    if (!['horse', 'goat', 'pig', 'sheep', 'deer', 'hind'].includes(herd.kind)) continue;
    for (let k = 0; k < 40; k++) {
      const out = Math.sqrt((k + 0.5) / 40) * herd.radius;
      const spot = { x: herd.x + Math.cos(k * 2.4) * out, z: herd.z + Math.sin(k * 2.4) * out, heading: k * 1.7 };
      const slope = slopeAt(spot.x, spot.z);
      if (slope > 0.2 && slope < 0.5) spots.push({ ...spot, slope });
    }
  }
  assert.ok(spots.length >= 20, `${spots.length} steep places`);
  let steepest = 0;
  for (const kind of ['sheep', 'cow', 'horse', 'deer', 'fox']) {
    for (const { slope, ...at } of spots) {
      steepest = Math.max(steepest, slope);
      const animal = one(kind, at);
      for (let frame = 0; frame < 90; frame++) animal.step(1 / 60);
      for (const foot of animal.feet()) {
        assert.ok(
          Math.abs(foot.above) < 0.05,
          `${kind}'s foot is ${foot.above.toFixed(3)} off a slope of ${slope.toFixed(2)}`,
        );
      }
      const body = animal.body().elements;
      // Its side stays level, and its back is tipped the way the ground runs under it.
      assert.ok(Math.abs(body[9]) < 1e-6, `${kind} leans ${body[9]} to the side`);
      const [ch, sh] = [Math.cos(at.heading), Math.sin(at.heading)];
      const rise = terrainHeight(at.x + ch, at.z - sh) - terrainHeight(at.x - ch, at.z + sh);
      if (Math.abs(rise) > 0.3) assert.equal(Math.sign(body[1]), Math.sign(rise), `${kind}'s back against the slope`);
    }
  }
  assert.ok(steepest > 0.4, `the steepest ground tried was ${steepest.toFixed(2)}`);
});

test('standing still an animal stands still, shifting a foot only now and then', () => {
  const herd = HERDS.find(h => h.kind === 'horse');
  const at = { x: herd.x, z: herd.z, heading: 1 };
  const animal = one('horse', at);
  for (let frame = 0; frame < 120; frame++) animal.step(1 / 60);
  let last = animal.feet();
  let moving = 0;
  const frames = 60 * 60;
  for (let frame = 0; frame < frames; frame++) {
    animal.step(1 / 60);
    const feet = animal.feet();
    if (feet.some((foot, i) => Math.hypot(foot.x - last[i].x, foot.y - last[i].y, foot.z - last[i].z) > 1e-4)) moving++;
    last = feet;
  }
  assert.ok(moving > 0, 'it shifts a foot in a minute');
  assert.ok(moving < frames * 0.2, `a foot moves in ${moving} of ${frames} frames`);
});

test('far off an animal is its simple shape, in its own coat, and at the edge it does not flicker between the two', () => {
  const herd = HERDS.find(h => h.kind === 'horse');
  const coat = new THREE.Color('#8a5532');
  const at = { x: herd.x, z: herd.z, heading: 0, coat };
  const animal = one('sheep', at);
  // A sheep turns simple at fifty times its height.
  const edge = animal.kit.height * 50;
  const shown = away => {
    animal.step(1 / 60, away);
    return animal.near.count ? 'near' : 'far';
  };
  assert.equal(shown(edge * 0.5), 'near');
  const painted = mesh => [...mesh.instanceColor.array.slice(0, 3)].map(part => +part.toFixed(5));
  const asked = coat.toArray().map(part => +part.toFixed(5));
  assert.deepEqual(painted(animal.near), asked);
  assert.equal(shown(edge * 1.03), 'near');
  assert.equal(shown(edge * 1.07), 'far');
  assert.deepEqual(painted(animal.far), asked);
  assert.equal(shown(edge * 0.97), 'far');
  assert.equal(shown(edge * 0.93), 'near');
  assert.equal(animal.near.count + animal.far.count, 1);
  // What it is seen by is where it stands, whichever it is drawn as.
  assert.ok(animal.near.boundingSphere.center.distanceTo(new THREE.Vector3(at.x, terrainHeight(at.x, at.z), at.z)) < 3);
  assert.ok(animal.near.boundingSphere.radius > 1 && animal.near.boundingSphere.radius < 6);
});

test('the animals of a herd walk round each other and do not stand in one another, in the smallest pen too', () => {
  const herds = createHerds(new THREE.Scene());
  for (const kind of ['pig', 'sheep', 'pony', 'mouflon', 'boar', 'piglet', 'snowLeopard', 'arcticFox']) {
    const smallest = HERDS.filter(herd => herd.kind === kind).sort((one, other) => one.radius - other.radius)[0];
    const index = HERDS.indexOf(smallest);
    const modelled = modelledHerd(new THREE.Scene(), kind, { count: 1, seed: 1 });
    const { span } = modelled.kit;
    const size = modelled.size(0.9 * (KINDS[kind].size ?? 1));
    const player = { x: smallest.x + smallest.radius + 45, z: smallest.z, vx: 0, vz: 0, speed: 0 };
    // The places along the middle of an animal's back.
    const back = ({ x, z, heading }) =>
      Array.from({ length: 9 }, (_, i) => {
        const along = (span.side - span.hind + ((span.fore + span.hind - span.side * 2) * i) / 8) * size;
        return { x: x + Math.cos(heading) * along, z: z - Math.sin(heading) * along };
      });
    let into = 0;
    let looks = 0;
    for (let frame = 0; frame < 60 * 240; frame++) {
      herds.update(1 / 60, player);
      if (frame < 600 || frame % 30) continue;
      looks++;
      // The grown ones: the young are smaller than this has them.
      const backs = herds
        .getState()
        [index].animals.slice(smallest.young ?? 0)
        .map(back);
      const touching = backs.some((one, i) =>
        backs.some(
          (other, j) =>
            j > i && one.some(a => other.some(b => Math.hypot(a.x - b.x, a.z - b.z) < span.side * size * 1.3)),
        ),
      );
      if (touching) into++;
    }
    assert.ok(into < looks * 0.02, `${kind}s stand in one another in ${into} of ${looks} looks`);
  }
});

test('the ducklings stand beside the duck when it stops, not in it', () => {
  const wildlife = createWildlife(new THREE.Scene());
  const first = wildlife.getState().places.ducks[0];
  const player = { x: first.x + 40, z: first.z, vx: 0, vz: 0, speed: 0 };
  for (let frame = 0; frame < 60 * 60; frame++) {
    wildlife.update(1 / 60, player, 0);
    if (frame % 30) continue;
    const { ducks } = wildlife.getState().places;
    for (let i = 0; i < ducks.length; i++) {
      for (let j = i + 1; j < ducks.length; j++) {
        const apart = Math.hypot(ducks[i].x - ducks[j].x, ducks[i].z - ducks[j].z);
        assert.ok(apart > (i ? 0.6 : 0.75), `ducks ${i} and ${j} are ${apart.toFixed(2)} m apart`);
      }
    }
  }
});

test("the gorge's mouflon are the herds', only the ram with horns, and still make off uphill together", () => {
  const world = new THREE.Scene();
  const critters = createGorgeCritters(world);
  const home = GORGE.wild.mouflon;
  const player = { x: home.x + 90, z: home.z, speed: 0 };
  const run = seconds => {
    for (let t = 0; t < seconds; t += 1 / 60) critters.update(1 / 60, player);
  };
  run(20);
  const flock = [];
  world.traverse(object => object.name === 'gorge-mouflon' && flock.push(object));
  assert.deepEqual(flock.map(mesh => !!mesh.userData.joints).sort(), [false, true], 'one mesh near by, one far off');
  const shown = flock.filter(mesh => mesh.visible).reduce((sum, mesh) => sum + mesh.count, 0);
  assert.equal(shown, critters.getState().mouflon.animals.length, 'and every animal in one of them');
  const at = () => critters.getState().mouflon.animals;
  const middle = animals => animals.reduce((sum, a) => sum + terrainHeight(a.x, a.z), 0) / animals.length;
  const before = at();
  for (const { x, z } of before) assert.ok(Math.hypot(x - home.x, z - home.z) < home.radius * 1.8);
  critters.hearHorn(home.x, home.z);
  assert.ok(critters.getState().mouflon.fleeing);
  run(12);
  assert.ok(middle(at()) > middle(before) - 3, 'not down into the water');
  assert.ok(
    at().some((a, i) => Math.hypot(a.x - before[i].x, a.z - before[i].z) > 8),
    'they have gone off',
  );
  run(400);
  assert.ok(!critters.getState().mouflon.fleeing);
});

test('an orca is one shape with its nose to +X and its back just above its middle, as the blocks are', () => {
  const orca = wholeModel('orca', -0.7);
  orca.computeBoundingBox();
  const { min, max } = orca.boundingBox;
  assert.ok(orca.attributes.position.count / 3 <= 900);
  assert.ok(max.x - min.x > 6 && max.x - min.x < 7 && Math.abs(max.z + min.z) < 0.02);
  assert.ok(max.y > 1.5 && max.y < 2 && min.y > -0.9, `${min.y} to ${max.y}`);
});
