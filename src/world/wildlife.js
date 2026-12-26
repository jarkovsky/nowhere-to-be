// Animals that live in the valley: deer on their meadow walk, a family of
// ducks crossing the trail, grazing sheep, a shy rabbit, cows at the farm,
// foxes, fish in the lake and geese overhead. Out in the uplands there are
// wolves, both farms keep chickens, and herds roam the outlands. The ones on the
// ground let the car come close, and run out of its way at the last moment (see dodge.js).
//
// The deer, ducks, sheep, rabbit, cows and foxes are drawn from their models made in Blender, and
// step and stand as animals.js has them. Each is still built here from blocks as well, which is
// what is drawn if its model can't be had.
import * as THREE from 'three';
import { angleDelta, createRandom, damp, smoothstep } from '../core/math.js';
import { createRest } from '../core/resting.js';
import { FARM, FJORD, HABITATS, LAKE } from './layout.js';
import { terrainHeight } from './terrain.js';
import { ANIMAL_BEVEL, PartsBuilder, limb, localFrame } from './build.js';
import { createWolves } from './wolves.js';
import { createChickens } from './chickens.js';
import { createHerds } from './herds.js';
import { createOrcas } from './orcas.js';
import { createDodge, stepDodge } from './dodge.js';
import { createCritters } from './critters.js';
import { animalKit, createFlock, giveWay, standIn } from './animals.js';

const DARK = '#394439';
const CREAM = '#eee4c9';

export function deer() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const fur = '#ad8962';
  const parts = new PartsBuilder({ bevel: ANIMAL_BEVEL })
    .box(2.05, 0.85, 0.67, fur, { y: 1.54 })
    .box(0.49, 1.05, 0.47, fur, { x: 0.76, y: 2.01, rz: -0.28 })
    .box(0.91, 0.45, 0.43, fur, { x: 1.15, y: 2.63 })
    .box(0.19, 0.22, 0.44, DARK, { x: 1.62, y: 2.6 })
    .box(0.25, 0.4, 0.36, CREAM, { x: -1.09, y: 1.6 });
  for (const z of [-0.27, 0.27]) parts.box(0.16, 0.48, 0.24, fur, { x: 0.92, y: 2.97, z, rx: z });
  for (const z of [-0.23, 0.23]) parts.box(0.07, 0.08, 0.04, DARK, { x: 1.35, y: 2.75, z });
  body.add(parts.mesh({ receiveShadow: false }));
  const legs = [];
  for (const x of [-0.7, 0.7]) {
    for (const z of [-0.23, 0.23]) {
      legs.push(
        limb(body, x, 1.3, z, p =>
          p.box(0.18, 1.1, 0.17, fur, { y: -0.54 }).box(0.2, 0.18, 0.19, DARK, { x: 0.04, y: -1.09 }),
        ),
      );
    }
  }
  return { root, body, legs };
}

export function duck(scale) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.add(
    new PartsBuilder({ bevel: ANIMAL_BEVEL })
      .add(new THREE.IcosahedronGeometry(0.6, 1), CREAM, { y: 0.55, sx: 1.3, sy: 0.65, sz: 0.75 })
      .box(0.45, 0.5, 0.4, '#4f8064', { x: 0.65, y: 0.98 })
      .box(0.4, 0.11, 0.28, '#dfaa49', { x: 0.99, y: 0.85 })
      .box(0.06, 0.07, 0.43, DARK, { x: 0.81, y: 1.04 })
      .mesh({ receiveShadow: false }),
  );
  const legs = [-0.22, 0.22].map(z => limb(body, 0.1, 0.12, z, p => p.box(0.3, 0.1, 0.18, '#dfaa49')));
  root.scale.setScalar(scale);
  return { root, body, legs };
}

export function sheep() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const parts = new PartsBuilder({ bevel: ANIMAL_BEVEL }).add(new THREE.IcosahedronGeometry(1, 1), CREAM, {
    y: 1.1,
    sx: 1.3,
    sy: 0.8,
    sz: 0.8,
  });
  for (const x of [-0.75, 0.75]) for (const z of [-0.4, 0.4]) parts.box(0.18, 0.7, 0.18, DARK, { x, y: 0.35, z });
  body.add(parts.mesh({ receiveShadow: false }));
  const head = limb(body, 1, 1, 0, p => {
    p.box(0.65, 0.5, 0.5, DARK, { x: 0.1 });
    for (const z of [-0.35, 0.35]) p.box(0.3, 0.16, 0.25, '#cfc3a5', { y: 0.2, z });
    return p;
  });
  return { root, body, legs: [head] };
}

export function rabbit() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const fur = '#c9b48f';
  const parts = new PartsBuilder({ bevel: ANIMAL_BEVEL })
    .add(new THREE.IcosahedronGeometry(0.58, 1), fur, { y: 0.48, sx: 1.15, sy: 0.8, sz: 0.7 })
    .box(0.48, 0.44, 0.4, fur, { x: 0.49, y: 0.77 })
    .add(new THREE.IcosahedronGeometry(0.18, 0), CREAM, { x: -0.62, y: 0.58 });
  for (const z of [-0.13, 0.13]) {
    parts.box(0.14, 0.6, 0.12, fur, { x: 0.4, y: 1.17, z, rz: 0.18 });
    parts.box(0.06, 0.07, 0.025, DARK, { x: 0.7, y: 0.83, z: z * 1.65 });
  }
  for (const x of [-0.34, 0.4]) for (const z of [-0.23, 0.23]) parts.box(0.29, 0.17, 0.17, fur, { x, y: 0.13, z });
  body.add(parts.mesh({ receiveShadow: false }));
  return { root, body, legs: [] };
}

export function cow() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const hide = '#f1ece0';
  const patch = '#3c3f3a';
  const parts = new PartsBuilder({ bevel: ANIMAL_BEVEL })
    .box(2.3, 1.1, 1.05, hide, { y: 1.45 })
    .box(0.8, 0.7, 1.08, patch, { x: -0.3, y: 1.6 })
    .box(0.5, 0.5, 1.08, patch, { x: 0.7, y: 1.35 })
    .box(0.35, 0.3, 0.3, '#e9b3a4', { x: -0.55, y: 0.85 })
    .box(0.08, 0.9, 0.08, hide, { x: -1.18, y: 1.3, rz: -0.15 });
  for (const x of [-0.85, 0.85]) {
    for (const z of [-0.35, 0.35]) parts.box(0.24, 0.95, 0.24, hide, { x, y: 0.47, z });
  }
  body.add(parts.mesh({ receiveShadow: false }));
  const head = limb(body, 1.15, 1.75, 0, p => {
    p.box(0.75, 0.62, 0.62, hide, { x: 0.35 });
    p.box(0.3, 0.42, 0.66, '#e9b3a4', { x: 0.72, y: -0.08 });
    p.box(0.3, 0.3, 0.64, patch, { x: 0.2, y: 0.17 });
    for (const z of [-0.36, 0.36]) {
      p.box(0.08, 0.22, 0.08, '#e3d6b4', { x: 0.25, y: 0.38, z });
      p.box(0.22, 0.12, 0.2, patch, { x: 0.1, y: 0.15, z: z * 1.35 });
    }
    return p;
  });
  return { root, body, legs: [head] };
}

export function fox() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const fur = '#d0773b';
  const parts = new PartsBuilder({ bevel: ANIMAL_BEVEL })
    .box(1.15, 0.45, 0.42, fur, { y: 0.72 })
    .box(0.42, 0.4, 0.4, fur, { x: 0.7, y: 0.95 })
    .box(0.36, 0.2, 0.22, CREAM, { x: 0.98, y: 0.86 })
    .box(0.07, 0.07, 0.08, DARK, { x: 1.17, y: 0.92 })
    .box(0.75, 0.24, 0.24, fur, { x: -0.85, y: 0.82, rz: 0.35 })
    .box(0.2, 0.22, 0.25, CREAM, { x: -1.22, y: 0.97, rz: 0.35 });
  for (const z of [-0.12, 0.12]) parts.box(0.1, 0.22, 0.1, DARK, { x: 0.68, y: 1.25, z });
  body.add(parts.mesh({ receiveShadow: false }));
  const legs = [];
  for (const x of [-0.42, 0.42]) {
    for (const z of [-0.14, 0.14]) legs.push(limb(body, x, 0.55, z, p => p.box(0.1, 0.55, 0.1, DARK, { y: -0.25 })));
  }
  return { root, body, legs };
}

/** The flock of geese: one instanced mesh for the bodies and one for the wings. */
function geeseFlock(scene, count) {
  const unlit = { castShadow: false, receiveShadow: false };
  const body = new PartsBuilder({ bevel: ANIMAL_BEVEL })
    .box(1, 0.36, 0.42, '#8a8679')
    .box(0.7, 0.12, 0.14, '#33362f', { x: 0.75, y: 0.08 })
    .box(0.24, 0.2, 0.18, '#33362f', { x: 1.15, y: 0.12 })
    .box(0.3, 0.16, 0.38, '#d9d4c4', { x: -0.55 })
    .mesh(unlit);
  // The wing extends along +Z from its hinge; the left wing is the same one turned half over.
  const wing = new PartsBuilder({ bevel: ANIMAL_BEVEL }).box(0.55, 0.05, 1.1, '#6f6c62', { z: 0.55 }).mesh(unlit);
  const bodies = new THREE.InstancedMesh(body.geometry, body.material, count);
  const wings = new THREE.InstancedMesh(wing.geometry, wing.material, count * 2);
  // Round the lead goose, big enough for the whole V and its wings, so the flock isn't drawn while it is out of view.
  const bounds = new THREE.Sphere(new THREE.Vector3(), 25);
  for (const mesh of [bodies, wings]) {
    mesh.boundingSphere = bounds;
    scene.add(mesh);
  }
  const dummy = new THREE.Object3D();
  const hinge = new THREE.Object3D();
  dummy.add(hinge);
  return {
    place(i, x, y, z, heading, flap) {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, heading, 0);
      dummy.updateMatrixWorld();
      bodies.setMatrixAt(i, dummy.matrix);
      for (const side of [-1, 1]) {
        hinge.position.set(0, 0.1, side * 0.2);
        hinge.rotation.set(side > 0 ? flap : Math.PI - flap, 0, 0);
        hinge.updateMatrixWorld();
        wings.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), hinge.matrixWorld);
      }
    },
    /** Sends the new places, and moves the bounds along with the lead goose at `lead`. */
    done(lead) {
      bounds.center.copy(lead);
      bodies.instanceMatrix.needsUpdate = true;
      wings.instanceMatrix.needsUpdate = true;
    },
  };
}

/**
 * A golden eagle with its wings spread for soaring, as one rigid mesh. A sea eagle, with `sea`,
 * has a paler head, a bigger yellow beak and a white tail.
 */
export function eagle(sea = false) {
  const brown = sea ? '#6b5a49' : '#5e4632';
  const parts = new PartsBuilder({ bevel: ANIMAL_BEVEL })
    .box(1.1, 0.34, 0.42, brown)
    .box(0.36, 0.3, 0.3, sea ? '#ddd3bf' : '#b48a4e', { x: 0.66, y: 0.06 })
    .box(sea ? 0.26 : 0.18, sea ? 0.16 : 0.12, 0.12, '#e0b649', { x: 0.9, y: 0.02 })
    .box(0.5, 0.06, 0.62, sea ? '#f1ede2' : brown, { x: -0.72, y: 0.04 });
  for (const side of [-1, 1]) {
    // Broad inner wing, narrower outer wing tipped up a little more, and splayed tip feathers,
    // each going on from the end of the one inside it.
    parts.box(0.66, 0.06, 1.2, brown, { x: 0.02, y: 0.08, z: side * 0.78, rx: -side * 0.1 });
    parts.box(0.5, 0.05, 0.9, '#4d3a2a', { x: 0.04, y: 0.24, z: side * 1.8, rx: -side * 0.22 });
    for (let k = 0; k < 3; k++) {
      parts.box(0.12, 0.03, 0.42, '#3f3024', { x: 0.2 - k * 0.17, y: 0.4, z: side * 2.42, rx: -side * 0.3 });
    }
  }
  const root = new THREE.Group();
  root.add(parts.mesh({ receiveShadow: false }));
  root.scale.setScalar(1.4); // a little larger than life, so it can be spotted from the ground
  return root;
}

export function fish() {
  const root = new THREE.Group();
  root.add(
    new PartsBuilder({ bevel: ANIMAL_BEVEL })
      .add(new THREE.IcosahedronGeometry(0.3, 0), '#9fb2a8', { sx: 1.7, sy: 0.8, sz: 0.6 })
      .box(0.3, 0.36, 0.06, '#8aa198', { x: -0.62 })
      .mesh({ castShadow: false, receiveShadow: false }),
  );
  return root;
}

/** The coats of the cows in the paddock: two black and white, and a brown one. */
const COW_COATS = ['#f1ece0', '#b98a5e', '#f1ece0'];
/** How far up a swimming duck the water comes, in metres, for one as large as its model. */
const DUCK_DRAUGHT = 0.36;
/** How far to the side of their leader's path those that follow walk, in metres, so that they stand beside it when it stops. */
const BESIDE = { deer: [0, 0.95], ducks: [0, 0.8, -0.8, 1.45], fox: [0] };

/** Beyond this the animals about the valley are too small to be watched walking, and rest (see core/resting.js). */
const WATCHED = 280;
/** The birds that circle high up are quicker and seen from much further off, and the fish leap all over the lake. */
const BIRDS_WATCHED = 1500;
const FISH_WATCHED = 500;

/** Whether the player is within `range` metres of `place`. */
const close = (place, player, range = WATCHED) => {
  const dx = place.x - player.x;
  const dz = place.z - player.z;
  return dx * dx + dz * dz < range * range;
};

/** Where a walking group is in its back-and-forth cycle. */
function walkCycle(time, wait, duration) {
  const cycle = 2 * (wait + duration);
  const phase = ((time % cycle) + cycle) % cycle;
  if (phase < wait) return { progress: 0, walking: false, returning: false };
  if (phase < wait + duration) return { progress: (phase - wait) / duration, walking: true, returning: false };
  if (phase < 2 * wait + duration) return { progress: 1, walking: false, returning: true };
  return { progress: 1 - (phase - 2 * wait - duration) / duration, walking: true, returning: true };
}

export function createWildlife(scene, { onCall = () => {} } = {}) {
  // The kinds that have a model, and the flock each group of them is drawn as. The smaller deer is a hind, without antlers.
  const kits = {
    stag: animalKit('deer'),
    hind: animalKit('deer', { without: ['antlers'] }),
    duck: animalKit('duck'),
    sheep: animalKit('sheep'),
    cow: animalKit('cow'),
    fox: animalKit('fox'),
    rabbit: animalKit('rabbit'),
  };
  const flockOf = (kit, count, seed) => kit && createFlock(scene, kit, count, { seed });
  const flocks = {
    stag: flockOf(kits.stag, 1, 41),
    hind: flockOf(kits.hind, 1, 42),
    ducks: flockOf(kits.duck, 4, 43),
    sheep: flockOf(kits.sheep, HABITATS.sheep.count, 44),
    cows: flockOf(kits.cow, HABITATS.cows.count, 45),
    foxes: [flockOf(kits.fox, 1, 46), flockOf(kits.fox, 1, 47)],
    hunter: flockOf(kits.fox, 1, 48),
    rabbit: flockOf(kits.rabbit, 1, 49),
  };
  /** One of a kind: from its model if there is one, or else built here. */
  const one = (kit, build) => (kit ? standIn() : build());

  /**
   * Draws the animals of a flock where their routine has put them. `each(drawn, animal, i)` adds
   * what else the model is told of each one. `player` is where they are looked at from.
   */
  function draw(flock, animals, player, dt, each) {
    if (!flock) return;
    flock.begin(player ?? animals[0].root.position);
    animals.forEach((animal, i) => {
      const { root, drawn } = animal;
      if (!root.visible) return;
      drawn.x = root.position.x;
      drawn.z = root.position.z;
      drawn.heading = root.rotation.y;
      drawn.scale = root.scale.x;
      each?.(drawn, animal, i);
      flock.place(i, drawn, dt);
    });
    flock.end();
  }

  const deerGroup = {
    ...HABITATS.deer,
    animals: [one(kits.stag, deer), one(kits.hind, deer)],
    kind: 'deer',
    startle: 0,
  };
  deerGroup.animals[1].root.scale.setScalar(0.78);
  const duckling = () => {
    const small = one(kits.duck, () => duck(0.55));
    small.root.scale.setScalar(0.55);
    return small;
  };
  const duckGroup = {
    ...HABITATS.ducks,
    animals: [one(kits.duck, () => duck(1)), duckling(), duckling(), duckling()],
    kind: 'ducks',
    startle: 0,
  };
  const walkers = [deerGroup, duckGroup];
  const sheepFlock = Array.from({ length: HABITATS.sheep.count }, (_, i) => {
    const animal = one(kits.sheep, sheep);
    const angle = i * 2.4;
    animal.home = {
      x: HABITATS.sheep.x + Math.cos(angle) * (3 + i * 1.6),
      z: HABITATS.sheep.z + Math.sin(angle) * (3 + i * 1.6),
    };
    animal.root.position.set(animal.home.x, terrainHeight(animal.home.x, animal.home.z), animal.home.z);
    animal.root.rotation.y = angle * 1.7;
    return animal;
  });
  const foxGroups = [HABITATS.fox, HABITATS.woodFox].map(home => ({
    ...home,
    animals: [one(kits.fox, fox)],
    kind: 'fox',
    startle: 0,
  }));
  walkers.push(...foxGroups);

  // A fox hunting in the long grass: it listens, crouches and pounces, then trots to a new spot.
  const hunter = one(kits.fox, fox);
  const huntGround = HABITATS.mousingFox;
  const hunt = { x: huntGround.x, z: huntGround.z, heading: 0, state: 'listen', timer: 2, from: null, to: null };

  // Cows wander around the farm paddock.
  const random = createRandom(907);
  const paddock = FARM.paddock;
  const toWorld = localFrame(FARM.x, FARM.z, FARM.rotation);
  const pasture = () =>
    toWorld(
      paddock.x0 + 2 + random() * (paddock.x1 - paddock.x0 - 4),
      paddock.z0 + 2 + random() * (paddock.z1 - paddock.z0 - 4),
    );
  const herd = Array.from({ length: HABITATS.cows.count }, (_, i) => {
    const animal = one(kits.cow, cow);
    if (animal.drawn) animal.drawn.coat = new THREE.Color(COW_COATS[i % COW_COATS.length]);
    const spot = pasture();
    Object.assign(animal, { x: spot.x, z: spot.z, target: pasture(), heading: i * 2, rest: i * 3 });
    return animal;
  });
  let cowsLookUp = 0;

  const flock = HABITATS.geese;
  const geese = geeseFlock(scene, 7);
  const leadGoose = new THREE.Vector3();

  const soarer = eagle();
  const eyrie = HABITATS.eagle;
  const eagleHeight = terrainHeight(eyrie.x, eyrie.z) + eyrie.height;
  scene.add(soarer);
  // Sea eagles over the Lofoten bay, a long way off from everything else.
  const seaEagles = HABITATS.seaEagles.map(circuit => {
    const bird = eagle(true);
    bird.visible = false;
    scene.add(bird);
    return { bird, ...circuit };
  });
  const orcas = createOrcas(scene);

  const jumper = fish();
  const splash = new THREE.Mesh(
    new THREE.RingGeometry(0.4, 0.75, 14),
    new THREE.MeshBasicMaterial({ color: '#eef8f4', transparent: true, opacity: 0, depthWrite: false }),
  );
  splash.rotation.x = -Math.PI / 2;
  scene.add(jumper, splash);
  const leap = { x: LAKE.x, z: LAKE.z, heading: 0, start: -10, next: 3 };

  const bunny = one(kits.rabbit, rabbit);
  const burrow = HABITATS.burrow;
  const hole = new THREE.Mesh(new THREE.CircleGeometry(1.05, 18), new THREE.MeshLambertMaterial({ color: '#3e3b30' }));
  hole.rotation.x = -Math.PI / 2;
  hole.position.set(burrow.x, terrainHeight(burrow.x, burrow.z) + 0.08, burrow.z);
  scene.add(hole);
  for (const animal of [
    ...deerGroup.animals,
    ...duckGroup.animals,
    ...foxGroups.flatMap(group => group.animals),
    hunter,
    ...sheepFlock,
    ...herd,
    bunny,
  ]) {
    if (animal.drawn) continue;
    animal.root.traverse(child => {
      if (child.isMesh) child.castShadow = true;
    });
    scene.add(animal.root);
  }

  for (const group of walkers) group.rest = createRest();
  const rests = {
    sheep: createRest(),
    cows: createRest(),
    rabbit: createRest(),
    geese: createRest(),
    eagle: createRest(),
    fish: createRest(),
    hunter: createRest(),
  };

  let time = 0;
  let sheepLookUp = 0;
  const rabbitState = { progress: 0, wait: 0, returning: false };

  /** How far forward each leg of a leaping fox is swung: fore left, fore right, hind left, hind right. */
  const LEAPING = [0.6, 0.6, -0.6, -0.6];

  /** Where an animal is, given where its routine puts it: out of the car's way if it must be. */
  function dodging(animal, x, z, player, dt) {
    animal.dodge ??= createDodge();
    if (!player) return { x, z, moving: null, facing: null };
    return stepDodge(animal.dodge, x, z, player, dt);
  }

  /** Swings four legs by `reach` either way, `phase` through their stride: the opposite corners go together. */
  function swingLegs(legs, reach, phase) {
    for (let j = 0; j < legs.length; j++) {
      legs[j].rotation.z = reach && Math.sin(phase + (j === 0 || j === 3 ? 0 : Math.PI)) * reach;
    }
  }

  function placeWalkers(player, dt = 0) {
    for (const group of walkers) {
      const step = group.rest(dt, !player || close(group.animals[0].root.position, player));
      if (step !== null) placeGroup(group, player, step);
    }
  }

  function placeGroup(group, player, dt) {
    const dx = group.end.x - group.start.x;
    const dz = group.end.z - group.start.z;
    const length = Math.hypot(dx, dz);
    group.animals.forEach((animal, i) => {
      // Followers trail a little behind the leader, and to one side of it.
      const beside = BESIDE[group.kind][i] / length;
      const step = walkCycle(Math.max(0, time - i * 0.65), group.wait, group.duration);
      const at = dodging(
        animal,
        group.start.x + dx * step.progress - dz * beside,
        group.start.z + dz * step.progress + dx * beside,
        player,
        dt,
      );
      const { x, z } = at;
      const walking = step.walking || at.moving !== null;
      const hop = Math.max(0, Math.sin(group.startle * 9)) * group.startle * 0.8;
      // Ducks that start out on the lake swim until they reach the shore.
      const ground = terrainHeight(x, z);
      const swimming = group.kind === 'ducks' && ground < LAKE.level - 0.1;
      const y = swimming
        ? LAKE.level - 0.3 * animal.root.scale.y + Math.sin(time * 2 + i) * 0.03
        : ground + (walking ? Math.abs(Math.sin(time * 5 - i)) * 0.065 : 0) + hop;
      animal.root.position.set(x, y, z);
      animal.root.rotation.y = at.facing ?? Math.atan2(-dz, dx) + (step.returning ? Math.PI : 0);
      if (animal.drawn) {
        // The model steps for itself: it is told only what its body and its head are doing.
        const grazing = group.kind === 'deer' && !walking && group.startle === 0;
        const { drawn } = animal;
        drawn.nod = damp(drawn.nod, grazing ? kits.stag.graze : 0, 3, dt);
        drawn.lift = hop;
        drawn.afloat = swimming
          ? LAKE.level - DUCK_DRAUGHT * animal.root.scale.y + Math.sin(time * 2 + i) * 0.03
          : undefined;
        drawn.pitch = swimming ? Math.sin(time + i) * 0.025 : 0;
        return;
      }
      if (group.kind === 'deer' || group.kind === 'fox') {
        const pace = (group.kind === 'fox' ? 11 : 7) * (at.moving === 'run' ? 2 : 1);
        swingLegs(animal.legs, walking ? 0.42 : 0, time * pace);
        const grazing = group.kind === 'deer' && !walking && group.startle === 0;
        animal.body.rotation.z = grazing ? -0.1 + Math.sin(time * 0.8 + i) * 0.04 : 0;
      } else {
        const paddling = walking && !swimming;
        animal.body.rotation.z = Math.sin(time * (paddling ? 7 : 1) + i) * (paddling ? 0.1 : 0.025);
        animal.legs.forEach((leg, j) => (leg.rotation.z = paddling ? Math.sin(time * 12 + j * Math.PI) * 0.4 : 0));
      }
    });
    if (group === deerGroup) {
      draw(flocks.stag, [group.animals[0]], player, dt);
      draw(flocks.hind, [group.animals[1]], player, dt);
    } else if (group === duckGroup) draw(flocks.ducks, group.animals, player, dt);
    else draw(flocks.foxes[foxGroups.indexOf(group)], group.animals, player, dt);
  }

  function updateHerd(dt, player) {
    herd.forEach((animal, i) => {
      const dx = animal.target.x - animal.x;
      const dz = animal.target.z - animal.z;
      let walking = false;
      if (animal.rest > 0) {
        animal.rest -= dt;
      } else if (Math.hypot(dx, dz) < 0.4) {
        animal.target = pasture();
        animal.rest = 6 + random() * 12;
      } else {
        const turn = angleDelta(animal.heading, Math.atan2(-dz, dx));
        animal.heading += turn * Math.min(1, dt * 1.2);
        if (Math.abs(turn) < 0.6) {
          animal.x += Math.cos(animal.heading) * 0.6 * dt;
          animal.z -= Math.sin(animal.heading) * 0.6 * dt;
          walking = true;
        }
      }
      // They walk round each other, and one that can't get by stops where it is for a while.
      let held = false;
      for (let j = i + 1; kits.cow && j < herd.length; j++) {
        if (!giveWay(kits.cow, animal, herd[j], dt)) continue;
        held = true;
        herd[j].held = (herd[j].held ?? 0) + dt;
      }
      animal.held = animal.rest > 0 ? 0 : Math.max(0, (animal.held ?? 0) + (held ? dt : -dt * 0.4));
      if (animal.held > 1.5) {
        animal.target = pasture();
        animal.rest = 4 + i * 2;
      }
      const at = dodging(animal, animal.x, animal.z, player, dt);
      if (at.moving) walking = true;
      const head = cowsLookUp > 0 || walking ? 0.1 : -0.55 + Math.sin(time * 0.9 + i) * 0.08;
      animal.legs[0].rotation.z += (head - animal.legs[0].rotation.z) * Math.min(1, dt * 4);
      animal.body.rotation.z = walking ? Math.sin(time * (at.moving === 'run' ? 9 : 4) + i) * 0.03 : 0;
      animal.root.position.set(at.x, terrainHeight(at.x, at.z), at.z);
      animal.root.rotation.y = at.facing ?? animal.heading;
      if (animal.drawn) {
        const nod = cowsLookUp > 0 || walking ? -0.05 : kits.cow.graze * (0.9 + Math.sin(time * 0.5 + i * 2) * 0.1);
        animal.drawn.nod = damp(animal.drawn.nod, nod, 3, dt);
      }
    });
    draw(flocks.cows, herd, player, dt);
  }

  function updateSheep(dt, player) {
    sheepFlock.forEach((animal, i) => {
      const at = dodging(animal, animal.home.x, animal.home.z, player, dt);
      const grazing = sheepLookUp > 0 || at.moving ? 0.25 : -0.3 + Math.sin(time * 1.2 + i) * 0.22;
      animal.legs[0].rotation.z += (grazing - animal.legs[0].rotation.z) * Math.min(1, dt * 6);
      const bob = at.moving ? Math.abs(Math.sin(time * 12 + i)) * 0.08 : Math.sin(time * 1.5 + i) * 0.025;
      animal.root.position.set(at.x, terrainHeight(at.x, at.z) + bob, at.z);
      if (at.facing !== null) animal.root.rotation.y = at.facing;
      if (animal.drawn) {
        const nod =
          sheepLookUp > 0 || at.moving ? -0.05 : kits.sheep.graze * (0.88 + Math.sin(time * 0.6 + i * 2) * 0.12);
        animal.drawn.nod = damp(animal.drawn.nod, nod, 3.5, dt);
        animal.drawn.coat ??= new THREE.Color(CREAM);
      }
    });
    draw(flocks.sheep, sheepFlock, player, dt);
  }

  /** The eagle circles over the hut on the hill, banking into the turn. */
  function updateEagle() {
    const a = (time / eyrie.period) * Math.PI * 2;
    soarer.position.set(
      eyrie.x + Math.cos(a) * eyrie.radius,
      eagleHeight + Math.sin(time * 0.3) * 3,
      eyrie.z + Math.sin(a) * eyrie.radius,
    );
    soarer.rotation.set(0.35, Math.atan2(-Math.cos(a), -Math.sin(a)), 0, 'YXZ'); // inner wing down
  }

  /** The sea eagles circle slowly over the bay, banking into the turn; only drawn when the player is near. */
  function updateSeaEagles(player) {
    for (const { bird, x, z, radius, height, period, phase } of seaEagles) {
      bird.visible = Math.hypot(player.x - x, player.z - z) < 700;
      if (!bird.visible) continue;
      const a = (time / period) * Math.PI * 2 + phase;
      bird.position.set(
        x + Math.cos(a) * radius,
        FJORD.level + height + Math.sin(time * 0.3 + phase) * 3,
        z + Math.sin(a) * radius,
      );
      bird.rotation.set(0.35, Math.atan2(-Math.cos(a), -Math.sin(a)), 0, 'YXZ');
    }
  }

  function updateGeese() {
    const angle = (time / flock.period) * Math.PI * 2;
    for (let i = 0; i < 7; i++) {
      // A V: each pair flies a little further behind and further out than the one in front.
      const rank = Math.ceil(i / 2);
      const side = i % 2 ? 1 : -1;
      const a = angle - rank * 0.03;
      const radius = flock.radius + side * rank * 3.5;
      const x = flock.x + Math.cos(a) * radius;
      const z = flock.z + Math.sin(a) * radius;
      const y = flock.height + Math.sin(time * 0.7 + i) * 0.4;
      geese.place(i, x, y, z, Math.atan2(-Math.cos(a), -Math.sin(a)), Math.sin(time * 5 + i * 0.7) * 0.5);
      if (i === 0) leadGoose.set(x, y, z);
    }
    geese.done(leadGoose);
  }

  /** Every few seconds a fish jumps somewhere on the lake, preferably where the player can see it. */
  function updateFish(dt, player) {
    leap.next -= dt;
    if (leap.next <= 0) {
      let best = Infinity;
      for (let k = 0; k < 12; k++) {
        const a = random() * Math.PI * 2;
        const r = Math.sqrt(random()) * 0.85;
        const x = LAKE.x + Math.cos(a) * r * LAKE.rx;
        const z = LAKE.z + Math.sin(a) * r * LAKE.rz;
        const distance = Math.hypot(x - player.x, z - player.z);
        if (terrainHeight(x, z) < LAKE.level - 1 && distance < best) {
          best = distance;
          Object.assign(leap, { x, z });
        }
      }
      Object.assign(leap, { heading: random() * Math.PI * 2, start: time, next: 4 + random() * 5 });
    }
    const t = (time - leap.start) / 1.1;
    jumper.visible = t >= 0 && t <= 1;
    if (jumper.visible) {
      const along = (t - 0.5) * 2.4;
      jumper.position.set(
        leap.x + Math.cos(leap.heading) * along,
        LAKE.level - 0.3 + Math.sin(t * Math.PI) * 1.5,
        leap.z - Math.sin(leap.heading) * along,
      );
      jumper.rotation.set(0, leap.heading, Math.cos(t * Math.PI) * 0.9);
    }
    // A ring of foam where it lands.
    const after = time - leap.start - 1.1;
    splash.visible = after >= 0 && after < 1;
    if (splash.visible) {
      splash.position.set(
        leap.x + Math.cos(leap.heading) * 1.2,
        LAKE.level + 0.03,
        leap.z - Math.sin(leap.heading) * 1.2,
      );
      splash.scale.setScalar(0.6 + after * 1.6);
      splash.material.opacity = 0.7 * (1 - after);
    }
  }

  function placeRabbit(player, dt) {
    const p = rabbitState.progress;
    const underground = smoothstep(p, 0.72, 1);
    const at =
      underground < 0.5
        ? dodging(bunny, burrow.x - 7 * (1 - p), burrow.z + 2 * (1 - p), player, dt)
        : { x: burrow.x - 7 * (1 - p), z: burrow.z + 2 * (1 - p), facing: null };
    const { x, z } = at;
    bunny.root.position.set(
      x,
      terrainHeight(x, z) + Math.abs(Math.sin(time * 9)) * 0.25 * (1 - underground) - underground * 1.9,
      z,
    );
    bunny.root.rotation.y = at.facing ?? Math.atan2(2, 7) + (rabbitState.returning ? Math.PI : 0);
    bunny.body.rotation.z = -Math.sin(underground * Math.PI) * 0.3;
    bunny.root.visible = underground < 0.99;
    // Going down its hole, the model dips its nose and sinks through the ground, its feet left to hang.
    draw(flocks.rabbit, [bunny], player, dt ?? 0, drawn => {
      drawn.pitch = bunny.body.rotation.z;
      drawn.afloat = underground > 0 ? terrainHeight(x, z) - underground * 1.9 : undefined;
    });
  }

  /** The hunting fox's next move: a short trot to a fresh patch of grass near its home. */
  function trotTo(x, z, state = 'trot') {
    hunt.from = { x: hunt.x, z: hunt.z };
    hunt.to = { x, z };
    hunt.state = state;
    hunt.timer = Math.hypot(x - hunt.x, z - hunt.z) / (state === 'flee' ? 4 : 1.5);
    hunt.length = hunt.timer;
    hunt.heading = Math.atan2(-(z - hunt.z), x - hunt.x);
  }

  function updateHunter(dt, player) {
    const distance = Math.hypot(player.x - hunt.x, player.z - hunt.z);
    hunter.root.visible = distance < 220;
    if (distance < 13 && hunt.state !== 'flee') {
      const away = Math.atan2(hunt.z - player.z, hunt.x - player.x);
      const r = Math.min(16, 26 - Math.hypot(hunt.x - huntGround.x, hunt.z - huntGround.z));
      trotTo(hunt.x + Math.cos(away) * r, hunt.z + Math.sin(away) * r, 'flee');
    }
    hunt.timer -= dt;
    let lift = 0;
    let pitch = 0;
    let walking = false;
    if (hunt.state === 'trot' || hunt.state === 'flee' || hunt.state === 'leap') {
      const t = Math.min(1, 1 - hunt.timer / hunt.length);
      hunt.x = hunt.from.x + (hunt.to.x - hunt.from.x) * t;
      hunt.z = hunt.from.z + (hunt.to.z - hunt.from.z) * t;
      if (hunt.state === 'leap') {
        // A high arc, nose up on the way up and nose down into the grass.
        lift = Math.sin(t * Math.PI) * 1.3;
        pitch = Math.cos(t * Math.PI) * 0.7;
      } else walking = true;
    } else if (hunt.state === 'crouch') {
      lift = -0.15;
      pitch = -0.15;
    } else if (hunt.state === 'dig') {
      pitch = -0.5 + Math.sin(time * 14) * 0.08;
    }
    if (hunt.timer <= 0) {
      if (hunt.state === 'listen') {
        hunt.state = 'crouch';
        hunt.timer = 0.7;
      } else if (hunt.state === 'crouch') {
        trotTo(hunt.x + Math.cos(-hunt.heading) * 2.6, hunt.z + Math.sin(-hunt.heading) * 2.6, 'leap');
        hunt.timer = hunt.length = 0.9;
      } else if (hunt.state === 'leap') {
        hunt.state = 'dig';
        hunt.timer = 1.6;
      } else if (hunt.state === 'dig') {
        const a = random() * Math.PI * 2;
        const r = 4 + random() * 9;
        trotTo(huntGround.x + Math.cos(a) * r, huntGround.z + Math.sin(a) * r);
      } else {
        hunt.state = 'listen';
        hunt.timer = 2 + random() * 2.5;
      }
    }
    hunter.root.position.set(hunt.x, terrainHeight(hunt.x, hunt.z) + lift, hunt.z);
    hunter.root.rotation.y = hunt.heading;
    // Listening: the head cocks one way, then the other.
    hunter.body.rotation.set(hunt.state === 'listen' ? Math.sin(time * 1.7) * 0.12 : 0, 0, pitch);
    const pace = hunt.state === 'flee' ? 16 : 11;
    hunter.legs.forEach((leg, j) => {
      leg.rotation.z = walking
        ? Math.sin(time * pace + (j === 0 || j === 3 ? 0 : Math.PI)) * 0.42
        : hunt.state === 'leap'
          ? 0.6 * (j < 2 ? -1 : 1)
          : 0;
    });
    draw(flocks.hunter, [hunter], player, dt, drawn => {
      // Leaping, its fore legs reach out ahead and its hind legs trail; crouched, it is low on all four.
      drawn.lift = Math.max(0, lift);
      drawn.drop = Math.max(0, -lift);
      drawn.pitch = pitch;
      drawn.legs = LEAPING;
      drawn.tilt = hunt.state === 'listen' ? Math.sin(time * 1.7) * 0.22 : 0;
      drawn.nod = damp(drawn.nod, hunt.state === 'dig' ? 0.5 : hunt.state === 'listen' ? 0.15 : 0, 6, dt);
    });
  }

  const wolves = createWolves(scene, { onCall });
  const chickens = createChickens(scene);
  const herds = createHerds(scene);
  const critters = createCritters(scene);

  placeWalkers();
  placeRabbit();

  /** Ducks on the trail: traffic waits for them. */
  function crossingDucks() {
    const leader = duckGroup.animals[0].root.position;
    const step = walkCycle(time, duckGroup.wait, duckGroup.duration);
    return step.walking ? [{ x: leader.x, z: leader.z }] : [];
  }

  const placeOf = ({ root }) => ({ x: root.position.x, y: root.position.y, z: root.position.z });

  return {
    crossingDucks,
    /** Calls the farm's animals of one kind to a point, where they gather to graze (null lets them go). */
    callAnimals: (kind, point) => herds.callTo(kind, point),
    /** The animals' reply when the player honks nearby. */
    hearHorn(x, z) {
      const near = p => Math.hypot(p.x - x, p.z - z);
      // Each kind answers once, from the first of it that does.
      const answer = calls => {
        for (const [i, { call, x: cx, z: cz }] of calls.entries())
          if (calls.findIndex(other => other.call === call) === i) onCall(call, cx, cz);
      };
      if (near(deerGroup.animals[0].root.position) < 35) deerGroup.startle = 1;
      const ducks = duckGroup.animals[0].root.position;
      if (near(ducks) < 30) onCall('quack', ducks.x, ducks.z);
      if (near(HABITATS.sheep) < 30) {
        sheepLookUp = 2.5;
        onCall('baa', HABITATS.sheep.x, HABITATS.sheep.z);
      }
      if (near(burrow) < 30) rabbitState.progress = Math.max(rabbitState.progress, 0.75);
      if (near(herd[0]) < 35) {
        cowsLookUp = 3;
        onCall('moo', herd[0].x, herd[0].z);
      }
      for (const group of foxGroups) if (near(group.animals[0].root.position) < 30) group.startle = 1;
      wolves.hearHorn(x, z);
      answer(critters.hearHorn(x, z));
      const hen = chickens.hearHorn(x, z);
      if (hen) onCall('cluck', hen.x, hen.z);
      if (near(leadGoose) < 90) onCall('honk', leadGoose.x, leadGoose.z);
      answer(herds.hearHorn(x, z));
    },
    getState: () => ({
      time,
      rabbitHidden: rabbitState.progress >= 1,
      deer: deerGroup.animals[0].root.position.clone(),
      // Where the animals of each kind stand, for whoever wants to look at them.
      places: {
        deer: deerGroup.animals.map(placeOf),
        ducks: duckGroup.animals.map(placeOf),
        sheep: sheepFlock.map(placeOf),
        cows: herd.map(placeOf),
        foxes: [...foxGroups.flatMap(group => group.animals), hunter].map(placeOf),
        rabbit: [bunny].map(placeOf),
        hens: chickens.getState(),
      },
      geese: leadGoose.clone(),
      wolves: wolves.getState(),
      herds: herds.getState(),
      critters: critters.getState(),
      orcas: orcas.getState(),
    }),
    update(dt, player, night = 0) {
      time += dt;
      sheepLookUp = Math.max(0, sheepLookUp - dt);
      for (const group of walkers) group.startle = Math.max(0, group.startle - dt * 0.9);

      cowsLookUp = Math.max(0, cowsLookUp - dt);

      const grazing = rests.sheep(dt, close(HABITATS.sheep, player));
      if (grazing !== null) updateSheep(grazing, player);

      const distance = Math.hypot(player.x - burrow.x, player.z - burrow.z);
      if (distance < 25) {
        rabbitState.returning = false;
        rabbitState.wait = 0;
        rabbitState.progress = Math.min(1, rabbitState.progress + dt * 0.25);
      } else if (rabbitState.progress > 0) {
        rabbitState.wait += dt;
        if (distance > 32 && rabbitState.wait > 8) rabbitState.returning = true;
        if (rabbitState.returning) rabbitState.progress = Math.max(0, rabbitState.progress - dt * 0.25);
      }
      const running = rests.rabbit(dt, close(burrow, player));
      if (running !== null) placeRabbit(player, running);
      placeWalkers(player, dt);
      const wandering = rests.cows(dt, close(herd[0], player));
      if (wandering !== null) updateHerd(wandering, player);
      if (rests.geese(dt, close(leadGoose, player, BIRDS_WATCHED)) !== null) updateGeese();
      if (rests.eagle(dt, close(eyrie, player, BIRDS_WATCHED)) !== null) updateEagle();
      updateSeaEagles(player);
      orcas.update(dt, player);
      const leaping = rests.fish(dt, close(LAKE, player, FISH_WATCHED));
      if (leaping !== null) updateFish(leaping, player);
      const hunting = rests.hunter(dt, close(hunt, player));
      if (hunting !== null) updateHunter(hunting, player);
      wolves.update(dt, player, night);
      chickens.update(dt, player);
      herds.update(dt, player);
      critters.update(dt, player, night);

      foxGroups.forEach(({ animals }, i) => {
        animals[0].root.visible = close(animals[0].root.position, player, 230);
        if (!animals[0].root.visible) flocks.foxes[i]?.hide();
      });
    },
  };
}
