// The animals of the mountains (ALPINE_WILD in alpine.js), each where it can be seen from a track
// and keeping well off every way: ibex on the rocks of the summit's east flank, which look up at a
// car and bound off up the slope when one comes close; chamois on a ledge high on the cirque's
// north wall, which watch and then trot along it; snow hares out on the plateau that bolt in zig-zags;
// a pair of ptarmigan that scurry off on foot; a fox mousing in the snow, pouncing now and then,
// that trots off when a car comes; and a golden eagle circling high over it all. Each is drawn
// only while the car is near enough to see it.
import * as THREE from 'three';
import { angleDelta, clamp, createRandom, damp } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { terrainHeight } from '../terrain.js';
import { animalKit, createFlock as createModelled } from '../animals.js';
import { ANIMAL_BEVEL, PartsBuilder, vertexColorMaterial } from '../build.js';
import { KINDS, modelledHerd } from '../herds.js';
import { eagle } from '../wildlife.js';
import { createRig, pose } from './rig.js';
import { ALPINE_WILD, chamoisLedge } from '../alpine.js';

/** Animals further than this from the car aren't drawn or moved; the eagle, high and large, further. */
const SEEN = 230;
const EAGLE_SEEN = 650;
/** How much smaller than its model the fox in the snow is. */
const FOX_SCALE = 0.85;

const instanced = (group, build, count, bounds, name) => {
  const mesh = new THREE.InstancedMesh(
    build(new PartsBuilder({ bevel: ANIMAL_BEVEL })).geometry(),
    vertexColorMaterial,
    count,
  );
  mesh.name = name;
  mesh.castShadow = true;
  mesh.boundingSphere = bounds;
  mesh.visible = false;
  group.add(mesh);
  return mesh;
};

/**
 * A herd of the kind called `kindName` in herds.js on its own ground, posed as the herds there are: `spot()` gives a
 * place to graze, `refuge(animal, from)` where to run to when frightened from (x, z), and `keep(animal)`
 * holds it to its ground. They lift their heads and turn to look at a car `watch` metres off, and run
 * from one `shy` metres off, and are drawn from `seen` metres. It yields between its meshes, so it can be built a slice at a time
 * (see core/slices.js).
 */
export function* createFlock(
  group,
  kindName,
  { name, count, young = 0, home, radius, spot, refuge, keep, height, random, watch, shy, seen = SEEN },
) {
  const kind = KINDS[kindName];
  // Drawn from its model, or from blocks if that can't be had.
  const modelled = modelledHerd(group, kindName, { count, young, seed: Math.round(home.x * 7 + home.z * 13) + count });
  const meshes = {};
  if (modelled) {
    for (const mesh of modelled.flock.meshes) mesh.name = name;
    modelled.flock.hide();
  } else {
    const bounds = new THREE.Sphere(new THREE.Vector3(home.x, height(home.x, home.z), home.z), radius * 1.6 + 6);
    for (const [part, each] of Object.entries({ body: 1, head: 1, leg: 4 })) {
      meshes[part] = instanced(group, kind[part], count * each, bounds, `${name}-${part}`);
      yield 'flock';
    }
  }
  const animals = Array.from({ length: count }, (_, i) => ({
    ...spot(),
    heading: random() * Math.PI * 2,
    target: null,
    speed: 0,
    pace: 0,
    rest: random() * 8,
    stride: random() * 10,
    nod: kind.graze,
    look: 0,
    fleeing: false,
    scale: i < young ? 0.6 : 0.9 + random() * 0.2,
  }));
  modelled?.drawn.forEach((drawn, i) => {
    const scale = modelled.size(animals[i].scale * (kind.size ?? 1));
    Object.assign(drawn, { scale, ground: height });
  });
  /** How far apart the middles of two of them stay: nearly the length of one, for those of a known length. */
  const room = (a, b) => {
    if (!modelled) return (a.scale + b.scale) * kind.feet[0] * 1.5;
    const { fore, hind } = modelled.kit.span;
    return modelled.size(((a.scale + b.scale) / 2) * (kind.size ?? 1)) * (fore + hind) * 0.85;
  };
  const root = new THREE.Object3D();
  root.rotation.order = 'YZX';
  const neck = new THREE.Object3D();
  neck.position.set(kind.neck[0], kind.neck[1], 0);
  neck.rotation.order = 'YZX';
  const hips = [-1, 1].flatMap(x =>
    [-1, 1].map(z => {
      const hip = new THREE.Object3D();
      hip.position.set(x * kind.feet[0], kind.hip, z * kind.feet[1]);
      return hip;
    }),
  );
  root.add(neck, ...hips);

  const frighten = (x, z) => {
    for (const animal of animals) {
      animal.target = refuge(animal, x, z);
      animal.pace = kind.run;
      animal.rest = 0;
      animal.fleeing = true;
    }
  };

  function pose3(animal, i) {
    const y = height(animal.x, animal.z);
    // Leaning with the ground under it, nose up the slope or down.
    const [c, s] = [Math.cos(animal.heading), -Math.sin(animal.heading)];
    const pitch = Math.atan2(
      height(animal.x + c * 0.5, animal.z + s * 0.5) - height(animal.x - c * 0.5, animal.z - s * 0.5),
      1,
    );
    const bounding = animal.pace === kind.run && animal.speed > 0.5;
    const bounce = bounding ? Math.abs(Math.sin(animal.stride)) * 0.3 * animal.scale : 0;
    root.position.set(animal.x, y + bounce, animal.z);
    root.rotation.set(0, animal.heading, clamp(pitch, -0.5, 0.5) * 0.7);
    root.scale.setScalar(animal.scale * (kind.size ?? 1));
    neck.rotation.set(0, animal.look, -animal.nod);
    const swing = Math.min(0.7, animal.speed * 0.18);
    hips.forEach((hip, k) => {
      // Bounding, the hind legs together and the fore legs together; walking, corner to corner.
      const phase = bounding ? (k < 2 ? 0 : Math.PI) : k === 0 || k === 3 ? 0 : Math.PI;
      hip.rotation.z = Math.sin(animal.stride + phase) * swing;
    });
    root.updateMatrixWorld(true);
    meshes.body.setMatrixAt(i, root.matrixWorld);
    meshes.head.setMatrixAt(i, neck.matrixWorld);
    hips.forEach((hip, k) => meshes.leg.setMatrixAt(i * 4 + k, hip.matrixWorld));
  }

  const place = (dt = 0, player = null) => {
    if (modelled) {
      if (!player) return;
      const { flock, drawn } = modelled;
      flock.begin(player);
      animals.forEach(({ x, z, heading, nod, look, watching }, i) =>
        flock.place(i, Object.assign(drawn[i], { x, z, heading, nod, look, steady: watching }), dt),
      );
      flock.end();
      return;
    }
    animals.forEach((animal, i) => pose3(animal, i));
    for (const mesh of Object.values(meshes)) mesh.instanceMatrix.needsUpdate = true;
  };
  place();

  return {
    animals,
    hearHorn(x, z) {
      if (Math.hypot(home.x - x, home.z - z) > radius + 60) return false;
      frighten(x, z);
      return true;
    },
    update(dt, player) {
      const near = Math.hypot(player.x - home.x, player.z - home.z) < seen + radius;
      for (const mesh of Object.values(meshes)) mesh.visible = near;
      if (!near) return modelled?.flock.hide();
      const moving = Math.abs(player.speed ?? 0) > 1;
      const closest = Math.min(...animals.map(a => Math.hypot(a.x - player.x, a.z - player.z)));
      if (moving && closest < shy && !animals.some(a => a.fleeing)) frighten(player.x, player.z);
      animals.forEach(animal => {
        const car = Math.hypot(animal.x - player.x, animal.z - player.z);
        const watching = car < watch && !animal.fleeing;
        if (animal.target) {
          const dx = animal.target.x - animal.x;
          const dz = animal.target.z - animal.z;
          const left = Math.hypot(dx, dz);
          if (left < 0.5) {
            animal.target = null;
            animal.fleeing = false;
            animal.rest = 5 + random() * 10;
          } else {
            const turn = angleDelta(animal.heading, Math.atan2(-dz, dx));
            animal.heading += turn * Math.min(1, dt * 4);
            const pace = Math.abs(turn) < 0.9 ? animal.pace * animal.scale ** 0.3 : 0;
            animal.speed += (Math.min(pace, left * 2) - animal.speed) * Math.min(1, dt * 3);
          }
        } else {
          animal.speed = Math.max(0, animal.speed - dt * 4);
          // Watching a car, they stand still and turn to face it; otherwise they wander and graze.
          if (watching) {
            const toward = Math.atan2(-(player.z - animal.z), player.x - animal.x);
            animal.heading += angleDelta(animal.heading, toward) * Math.min(1, dt * 0.6);
          } else if ((animal.rest -= dt) <= 0) {
            animal.target = spot();
            animal.pace = random() < kind.frisky ? kind.run : kind.walk;
          }
        }
        animal.x += Math.cos(animal.heading) * animal.speed * dt;
        animal.z -= Math.sin(animal.heading) * animal.speed * dt;
        keep(animal);
        const toward = Math.atan2(-(player.z - animal.z), player.x - animal.x);
        animal.look = damp(animal.look, watching ? clamp(angleDelta(animal.heading, toward), -1, 1) : 0, 3, dt);
        animal.watching = watching;
        const nod = animal.speed > 0.2 || watching ? -0.15 : (modelled?.kit.graze ?? kind.graze);
        animal.nod += (nod - animal.nod) * Math.min(1, dt * 4);
        animal.stride += (animal.speed / (animal.scale * kind.hip)) * dt * 2.4;
      });
      // Keep a little apart.
      for (let i = 0; i < animals.length; i++) {
        for (let j = i + 1; j < animals.length; j++) {
          const [a, b] = [animals[i], animals[j]];
          const [dx, dz] = [b.x - a.x, b.z - a.z];
          const gap = Math.hypot(dx, dz);
          const apart = room(a, b);
          if (gap > 0.01 && gap < apart) {
            const push = ((apart - gap) / gap) * 0.5;
            a.x -= dx * push;
            a.z -= dz * push;
            b.x += dx * push;
            b.z += dz * push;
            keep(a);
            keep(b);
          }
        }
      }
      place(dt, player);
    },
  };
}

// --- The small ones: snow hares, ptarmigan and the fox -----------------------------------------

/** A snow hare in its winter white, black only at the tips of its ears, sitting up; facing +X. */
function snowHare(p) {
  const WHITE = '#f3f5f7';
  p.box(0.5, 0.42, 0.34, WHITE, { x: -0.04, y: 0.32, rz: 0.5 })
    .box(0.26, 0.24, 0.22, WHITE, { x: 0.24, y: 0.62 })
    .box(0.06, 0.06, 0.06, '#2a2a2c', { x: 0.38, y: 0.64 })
    .box(0.16, 0.16, 0.16, WHITE, { x: -0.34, y: 0.18 });
  for (const z of [-0.08, 0.08]) {
    p.box(0.08, 0.4, 0.06, WHITE, { x: 0.2, y: 0.92, z: z * 1.2, rz: 0.2 });
    p.box(0.08, 0.1, 0.065, '#2a2a2c', { x: 0.24, y: 1.1, z: z * 1.2, rz: 0.2 });
    p.box(0.34, 0.1, 0.1, '#e6e9ec', { x: -0.02, y: 0.05, z: z * 1.9 });
  }
  return p;
}

/** A ptarmigan in its winter white: plump, with a black eye-stripe and a red comb over the eye; facing +X. */
function ptarmigan(p) {
  const WHITE = '#f4f5f6';
  p.add(new THREE.IcosahedronGeometry(0.2, 1), WHITE, { y: 0.24, sx: 1.25, sy: 0.95, sz: 0.9 })
    .box(0.16, 0.16, 0.15, WHITE, { x: 0.2, y: 0.4 })
    .box(0.06, 0.04, 0.155, '#1f1f22', { x: 0.24, y: 0.42 })
    .box(0.05, 0.03, 0.16, '#c8402f', { x: 0.24, y: 0.46 })
    .box(0.06, 0.04, 0.05, '#2a2a2c', { x: 0.3, y: 0.39 })
    .box(0.14, 0.08, 0.16, '#2a2a2c', { x: -0.26, y: 0.28, rz: 0.4 })
    .box(0.06, 0.08, 0.06, '#e8e2d8', { y: 0.05, z: 0.06 })
    .box(0.06, 0.08, 0.06, '#e8e2d8', { y: 0.05, z: -0.06 });
  return p;
}

/** The fox's body and its four legs, round their joints, facing +X, for a rig: drawn if its model can't be had. */
function foxGeometries() {
  const FUR = '#d0773b';
  const CREAM = '#efe6d2';
  const DARK = '#2f2b26';
  const body = new PartsBuilder({ bevel: ANIMAL_BEVEL })
    .box(1.0, 0.4, 0.36, FUR, { y: 0.62 })
    .box(0.38, 0.36, 0.34, FUR, { x: 0.62, y: 0.82 })
    .box(0.32, 0.18, 0.2, CREAM, { x: 0.86, y: 0.74 })
    .box(0.07, 0.07, 0.08, DARK, { x: 1.03, y: 0.8 })
    .box(0.7, 0.22, 0.22, FUR, { x: -0.76, y: 0.7, rz: 0.3 })
    .box(0.2, 0.2, 0.23, CREAM, { x: -1.1, y: 0.82, rz: 0.3 });
  for (const z of [-0.1, 0.1]) body.box(0.09, 0.2, 0.09, DARK, { x: 0.6, y: 1.08, z });
  const leg = new PartsBuilder({ bevel: 0.03 }).box(0.09, 0.48, 0.09, DARK, { y: -0.22 }).geometry();
  return [body.geometry(), leg, leg, leg, leg];
}

/** A small creature that sits where it is until a car comes near, then runs off a way and sits again, inside its own ground. */
function createDarters(group, { name, build, homes, radius, shy, run, zigzag, hop, random, seen = SEEN }) {
  const bounds = new THREE.Sphere(
    new THREE.Vector3(homes[0].x, terrainHeight(homes[0].x, homes[0].z), homes[0].z),
    radius * 2 + Math.max(...homes.map(h => Math.hypot(h.x - homes[0].x, h.z - homes[0].z))) + 6,
  );
  const mesh = instanced(group, build, homes.length, bounds, name);
  const critters = homes.map(home => ({
    home,
    x: home.x + (random() - 0.5) * radius,
    z: home.z + (random() - 0.5) * radius,
    heading: random() * Math.PI * 2,
    running: 0,
    away: 0,
    stride: 0,
    rest: 3 + random() * 6,
  }));
  const dummy = new THREE.Object3D();
  const keep = c => {
    const out = Math.hypot(c.x - c.home.x, c.z - c.home.z);
    if (out > radius) {
      c.x = c.home.x + ((c.x - c.home.x) * radius) / out;
      c.z = c.home.z + ((c.z - c.home.z) * radius) / out;
      c.running = Math.min(c.running, 0.2);
    }
  };
  const bolt = (c, x, z) => {
    if (c.running > 0) return;
    c.away = Math.atan2(-(c.z - z), c.x - x);
    c.running = 2.6 + random();
  };
  const place = () => {
    critters.forEach((c, i) => {
      const lift = c.running > 0 ? Math.abs(Math.sin(c.stride)) * hop : 0;
      dummy.position.set(c.x, terrainHeight(c.x, c.z) + lift, c.z);
      dummy.rotation.set(0, c.heading, c.running > 0 ? -0.2 : 0);
      dummy.scale.set(c.running > 0 ? 1.15 : 1, c.running > 0 ? 0.85 : 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  place();
  return {
    critters,
    hearHorn(x, z) {
      let heard = false;
      for (const c of critters) {
        if (Math.hypot(c.x - x, c.z - z) < 70) {
          bolt(c, x, z);
          heard = true;
        }
      }
      return heard;
    },
    update(dt, player) {
      const near = Math.hypot(player.x - homes[0].x, player.z - homes[0].z) < seen;
      mesh.visible = near;
      if (!near) return;
      for (const c of critters) {
        if (Math.hypot(c.x - player.x, c.z - player.z) < shy && Math.abs(player.speed ?? 0) > 0.5)
          bolt(c, player.x, player.z);
        if (c.running > 0) {
          c.running -= dt;
          // Hares swerve one way and the other as they go; the birds scurry straight.
          const swerve = zigzag ? (Math.floor(c.running / 0.55) % 2 ? 0.75 : -0.75) : 0;
          c.heading = c.away + swerve;
          c.x += Math.cos(c.heading) * run * dt;
          c.z -= Math.sin(c.heading) * run * dt;
          c.stride += dt * run * 3;
          c.rest = 4 + random() * 6;
        } else if ((c.rest -= dt) <= 0) {
          // Now and then it shuffles round to face another way.
          c.heading += (random() - 0.5) * 2;
          c.rest = 4 + random() * 8;
        }
        keep(c);
      }
      place();
    },
  };
}

/** The fox: it walks about its ground with its nose down, stops, and pounces; from a car it trots off. */
function createFox(group, { x, z, reach }, random) {
  // Drawn from its model (see animals.js), which walks on its own legs, or built from blocks as a rig.
  const kit = animalKit('fox');
  const flock = kit && createModelled(group, kit, 1, { seed: 341 });
  const drawn = { x, z, heading: 0, scale: FOX_SCALE, nod: 0, lift: 0, pitch: 0, legs: [0.6, 0.6, -0.6, -0.6] };
  const rig = flock ? null : createRig(foxGeometries(), { reach: { x, y: terrainHeight(x, z), z, radius: reach + 4 } });
  if (rig) {
    rig.mesh.name = 'alpine-fox';
    rig.mesh.visible = false;
    group.add(rig.mesh);
  }
  const fox = { x, z, heading: random() * 6, target: null, speed: 0, stride: 0, pounce: 0, rest: 2, fleeing: false };
  const spot = () => {
    const a = random() * Math.PI * 2;
    const r = Math.sqrt(random()) * reach * 0.9;
    return { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r };
  };
  const body = new THREE.Matrix4();
  const place = (dt = 0, player = fox) => {
    const y = terrainHeight(fox.x, fox.z);
    // A pounce: up in an arc and down nose first into the snow.
    const t = fox.pounce > 0 ? 1 - fox.pounce / 0.9 : 0;
    const leap = fox.pounce > 0 ? Math.sin(t * Math.PI) * 0.7 : 0;
    const dive = fox.pounce > 0 ? (t - 0.5) * 1.2 : 0;
    if (flock) {
      // It walks with its nose down, and stands listening with its head cocked at the snow.
      const nod = fox.pounce > 0 ? 0 : fox.fleeing ? -0.05 : fox.target ? 0.4 : 0.2;
      drawn.nod = damp(drawn.nod, nod, 4, dt);
      Object.assign(drawn, { x: fox.x, z: fox.z, heading: fox.heading, lift: leap, pitch: -dive });
      flock.begin(player);
      flock.place(0, drawn, dt);
      flock.end();
      return;
    }
    pose({ x: fox.x, y: y + leap, z: fox.z, ry: fox.heading, rz: -dive }, body);
    rig.set(0, body);
    const swing = Math.min(0.7, fox.speed * 0.25);
    [
      [0.36, 0.12],
      [0.36, -0.12],
      [-0.36, 0.12],
      [-0.36, -0.12],
    ].forEach(([lx, lz], k) => {
      const phase = k === 0 || k === 3 ? 0 : Math.PI;
      rig.set(
        1 + k,
        pose({
          x: lx,
          y: 0.46,
          z: lz,
          rz: Math.sin(fox.stride + phase) * swing + (fox.pounce > 0 ? 0.6 * (k < 2 ? -1 : 1) : 0),
        }),
        body,
      );
    });
    rig.flush();
  };
  place();
  rig?.settle();
  flock?.hide();
  const keep = () => {
    const out = Math.hypot(fox.x - x, fox.z - z);
    if (out > reach) {
      fox.x = x + ((fox.x - x) * reach) / out;
      fox.z = z + ((fox.z - z) * reach) / out;
      fox.target = null;
    }
  };
  const frighten = (px, pz) => {
    const away = Math.atan2(fox.z - pz, fox.x - px);
    fox.target = { x: x + Math.cos(away) * reach * 0.9, z: z + Math.sin(away) * reach * 0.9 };
    fox.fleeing = true;
    fox.pounce = 0;
  };
  return {
    get state() {
      return fox;
    },
    hearHorn(px, pz) {
      if (Math.hypot(fox.x - px, fox.z - pz) > 70) return false;
      frighten(px, pz);
      return true;
    },
    update(dt, player) {
      const near = Math.hypot(player.x - x, player.z - z) < SEEN;
      if (rig) rig.mesh.visible = near;
      if (!near) return flock?.hide();
      if (!fox.fleeing && Math.hypot(fox.x - player.x, fox.z - player.z) < 22 && Math.abs(player.speed ?? 0) > 1) {
        frighten(player.x, player.z);
      }
      if (fox.pounce > 0) {
        fox.pounce -= dt;
        fox.x += Math.cos(fox.heading) * 1.6 * dt;
        fox.z -= Math.sin(fox.heading) * 1.6 * dt;
      } else if (fox.target) {
        const [dx, dz] = [fox.target.x - fox.x, fox.target.z - fox.z];
        const left = Math.hypot(dx, dz);
        if (left < 0.4) {
          fox.target = null;
          fox.fleeing = false;
          fox.rest = 2 + random() * 4;
        } else {
          fox.heading += angleDelta(fox.heading, Math.atan2(-dz, dx)) * Math.min(1, dt * 4);
          fox.speed = damp(fox.speed, fox.fleeing ? 4 : 0.9, 3, dt);
        }
      } else {
        fox.speed = Math.max(0, fox.speed - dt * 3);
        if ((fox.rest -= dt) <= 0) {
          // Listening at the snow, then a pounce, or off to listen somewhere else.
          if (random() < 0.4) fox.pounce = 0.9;
          else fox.target = spot();
          fox.rest = 2 + random() * 4;
        }
      }
      fox.x += Math.cos(fox.heading) * fox.speed * dt;
      fox.z -= Math.sin(fox.heading) * fox.speed * dt;
      fox.stride += fox.speed * dt * 5;
      keep();
      place(dt, player);
    },
  };
}

/** The golden eagle, circling high over the plateau on still wings, banking into its turn. */
function createEagle(group, { x, z, radius, y }) {
  const bird = eagle();
  bird.name = 'alpine-eagle';
  group.add(bird);
  let angle = 0.6;
  const place = time => {
    bird.position.set(x + Math.cos(angle) * radius, y + Math.sin(time * 0.21) * 4, z - Math.sin(angle) * radius);
    // Flying anticlockwise seen from above, its head along the circle, leaning in to the left.
    bird.rotation.set(-0.35, angle + Math.PI / 2, 0, 'YXZ');
  };
  place(0);
  let time = 0;
  return {
    bird,
    update(dt, player) {
      const near = Math.hypot(player.x - x, player.z - z) < EAGLE_SEEN;
      bird.visible = near;
      if (!near) return;
      time += dt;
      angle += (dt * 10.5) / radius;
      place(time);
    },
  };
}

/** Builds it all at once (see alpineWildSlices). */
export const buildAlpineWild = group => runToEnd(alpineWildSlices(group));

/**
 * Every animal of the mountains.
 * It yields between its parts, so the game can build it a slice at a time (see core/slices.js).
 */
export function* alpineWildSlices(group) {
  const random = createRandom(7321);
  const { ibex, chamois, hares, ptarmigan: birds, fox, eagle: soaring } = ALPINE_WILD;

  // The ibex, on the flank below the summit: frightened, they bound off up the slope, or along it if
  // the car is above them, to the edge of their ground furthest from it.
  const ibexKeep = animal => {
    const out = Math.hypot(animal.x - ibex.x, animal.z - ibex.z);
    if (out > ibex.radius) {
      animal.x = ibex.x + ((animal.x - ibex.x) * ibex.radius) / out;
      animal.z = ibex.z + ((animal.z - ibex.z) * ibex.radius) / out;
    }
  };
  const ibexSpot = () => {
    const a = random() * Math.PI * 2;
    const r = Math.sqrt(random()) * ibex.radius * 0.8;
    return { x: ibex.x + Math.cos(a) * r, z: ibex.z + Math.sin(a) * r };
  };
  const herd = yield* createFlock(group, 'ibex', {
    name: 'alpine-ibex',
    count: ibex.count,
    young: ibex.young,
    home: ibex,
    radius: ibex.radius,
    spot: ibexSpot,
    refuge: (animal, x, z) => {
      let best = null;
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2 + random() * 0.3;
        const r = ibex.radius * (0.75 + random() * 0.2);
        const spot = { x: ibex.x + Math.cos(a) * r, z: ibex.z + Math.sin(a) * r };
        const score = Math.hypot(spot.x - x, spot.z - z) + 1.5 * terrainHeight(spot.x, spot.z);
        if (!best || score > best.score) best = { ...spot, score };
      }
      return { x: best.x, z: best.z };
    },
    keep: ibexKeep,
    height: terrainHeight,
    random,
    watch: 45,
    shy: 24,
  });
  yield 'ibex';

  // The chamois, along their ledge: from a car they trot off to its far end.
  const ledge = chamoisLedge();
  const along = { x: ledge.out.z, z: -ledge.out.x };
  const onLedge = t => ({ x: ledge.x + along.x * t, z: ledge.z + along.z * t });
  const half = ledge.length / 2 - 0.6;
  const ledgeT = animal => (animal.x - ledge.x) * along.x + (animal.z - ledge.z) * along.z;
  const flock = yield* createFlock(group, 'chamois', {
    name: 'alpine-chamois',
    count: chamois.count,
    home: ledge,
    radius: ledge.length / 2,
    spot: () => onLedge((random() * 2 - 1) * half),
    refuge: (animal, x, z) => {
      const side = (x - ledge.x) * along.x + (z - ledge.z) * along.z > 0 ? -1 : 1;
      return onLedge(side * (half - random() * 1.5));
    },
    keep: animal => {
      const t = clamp(ledgeT(animal), -half, half);
      Object.assign(animal, onLedge(t));
    },
    height: () => ledge.y,
    random,
    watch: 70,
    shy: 26,
  });
  yield 'chamois';

  const hareGroup = createDarters(group, {
    name: 'alpine-hares',
    build: snowHare,
    homes: hares,
    radius: 12,
    shy: 18,
    run: 6.5,
    zigzag: true,
    hop: 0.35,
    random,
  });
  yield 'hares';
  const birdGroup = createDarters(group, {
    name: 'alpine-ptarmigan',
    build: ptarmigan,
    homes: [birds, { x: birds.x + 1.2, z: birds.z + 0.8 }],
    radius: 6,
    shy: 12,
    run: 2.6,
    zigzag: false,
    hop: 0.06,
    random,
  });
  yield 'birds';
  const foxie = createFox(group, fox, random);
  yield 'fox';
  const bird = createEagle(group, soaring);
  const everyone = [herd, flock, hareGroup, birdGroup, foxie];
  return {
    /** Where each animal is, for the tests. */
    animals: () => ({
      ibex: herd.animals.map(({ x, z }) => ({ x, z })),
      chamois: flock.animals.map(({ x, z }) => ({ x, z })),
      hares: hareGroup.critters.map(({ x, z }) => ({ x, z })),
      ptarmigan: birdGroup.critters.map(({ x, z }) => ({ x, z })),
      fox: [{ x: foxie.state.x, z: foxie.state.z }],
      eagle: [{ x: bird.bird.position.x, z: bird.bird.position.z }],
    }),
    hearHorn: (x, z) => everyone.map(one => one.hearHorn(x, z)).some(Boolean),
    update(dt, player) {
      if (!player) return;
      for (const one of everyone) one.update(dt, player);
      bird.update(dt, player);
    },
  };
}
