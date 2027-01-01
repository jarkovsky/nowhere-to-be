// The animals of the mountains (ALPINE_WILD in alpine.js), each where it can be seen from a track
// and keeping well off every way: ibex on the rocks of the summit's east flank, which look up at a
// car and bound off up the slope when one comes close; chamois on a ledge high on the cirque's
// north wall, which watch and then trot along it; snow hares out on the plateau that bolt in zig-zags;
// a pair of ptarmigan that scurry off on foot; a fox mousing in the snow, pouncing now and then,
// that trots off when a car comes; and a golden eagle circling high over it all. Each is drawn
// only while the car is near enough to see it.
import { angleDelta, clamp, createRandom, damp } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { terrainHeight } from '../terrain.js';
import { animalKit, createFlock as createModelled } from '../animals.js';
import { SIDES, createCreatures } from '../creatures.js';
import { KINDS, modelledHerd } from '../herds.js';
import { createEagle as soaringEagle } from '../soaring.js';
import { ALPINE_WILD, chamoisLedge } from '../alpine.js';

/** Animals further than this from the car aren't drawn or moved; the eagle, high and large, further. */
const SEEN = 230;
const EAGLE_SEEN = 650;
/** How much smaller than its model the fox in the snow is. */
const FOX_SCALE = 0.85;

/**
 * A herd of the kind called `kindName` in herds.js on its own ground, posed as the herds there are: `spot()` gives a
 * place to graze, `refuge(animal, from)` where to run to when frightened from (x, z), and `keep(animal)`
 * holds it to its ground. They lift their heads and turn to look at a car `watch` metres off, and run
 * from one `shy` metres off, and are drawn from `seen` metres.
 */
export function createFlock(
  group,
  kindName,
  { name, count, young = 0, home, radius, spot, refuge, keep, height, random, watch, shy, seen = SEEN },
) {
  const kind = KINDS[kindName];
  const { kit, flock, drawn, size } = modelledHerd(group, kindName, {
    count,
    young,
    seed: Math.round(home.x * 7 + home.z * 13) + count,
  });
  for (const mesh of flock.meshes) mesh.name = name;
  flock.hide();
  const animals = Array.from({ length: count }, (_, i) => ({
    ...spot(),
    heading: random() * Math.PI * 2,
    target: null,
    speed: 0,
    pace: 0,
    rest: random() * 8,
    nod: kit.graze,
    look: 0,
    fleeing: false,
    scale: i < young ? 0.6 : 0.9 + random() * 0.2,
  }));
  const sizeOf = animal => size(animal.scale * (kind.size ?? 1));
  drawn.forEach((one, i) => Object.assign(one, { scale: sizeOf(animals[i]), ground: height }));
  /** How far apart the middles of two of them stay: nearly the length of one. */
  const room = (a, b) => ((sizeOf(a) + sizeOf(b)) / 2) * (kit.span.fore + kit.span.hind) * 0.85;

  const frighten = (x, z) => {
    for (const animal of animals) {
      animal.target = refuge(animal, x, z);
      animal.pace = kind.run;
      animal.rest = 0;
      animal.fleeing = true;
    }
  };

  return {
    animals,
    hearHorn(x, z) {
      if (Math.hypot(home.x - x, home.z - z) > radius + 60) return false;
      frighten(x, z);
      return true;
    },
    update(dt, player) {
      const near = Math.hypot(player.x - home.x, player.z - home.z) < seen + radius;
      if (!near) return flock.hide();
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
        const nod = animal.speed > 0.2 || watching ? -0.15 : kit.graze;
        animal.nod += (nod - animal.nod) * Math.min(1, dt * 4);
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
      flock.begin(player);
      animals.forEach(({ x, z, heading, nod, look, watching }, i) =>
        flock.place(i, Object.assign(drawn[i], { x, z, heading, nod, look, steady: watching }), dt),
      );
      flock.end();
    },
  };
}

// --- The small ones: snow hares, ptarmigan and the fox -----------------------------------------

/** How high a snow hare bounds, in metres, and how far the legs of a ptarmigan go round for each metre it runs. */
const BOUND = 0.3;
const SCURRY = 9;

/** `count` snow hares, drawn as the herds are: upright and breathing, or stretched out as they bound away. */
function snowHares(group, count, name) {
  const flock = createModelled(group, animalKit('snowhare'), count, { seed: 733 });
  for (const mesh of flock.meshes) mesh.name = name;
  flock.hide();
  return {
    hide: flock.hide,
    draw(hares, dt, player) {
      flock.begin(player);
      hares.forEach(({ x, z, heading, running, stride }, i) => {
        // Sitting, it turns its head after a car.
        const toward = Math.atan2(z - player.z, player.x - x);
        const watching = running <= 0 && Math.hypot(player.x - x, player.z - z) < 50;
        const look = watching ? clamp(angleDelta(heading, toward), -0.9, 0.9) : 0;
        const pitch = running > 0 ? -0.62 : Math.sin(player.time * 2.2 + i * 3) * 0.012;
        const lift = running > 0 ? Math.abs(Math.sin(stride)) * BOUND : 0;
        flock.place(i, { x, z, heading, pitch, lift, scale: 0.95, nod: pitch * 0.55, look, steady: true }, dt);
      });
      flock.end();
    },
  };
}

/** `count` ptarmigan about `middle`, within `reach` metres of it: they look about, and scurry on quick legs. */
function grouse(group, count, name, middle, reach) {
  const birds = createCreatures(group, 'ptarmigan', count, { middle, reach });
  birds.mesh.name = name;
  return {
    hide: () => birds.show(false),
    draw(places, dt, player) {
      birds.show(true);
      places.forEach(({ x, z, heading, running, stride }, i) => {
        const going = running > 0 ? 1 : 0;
        const pieces = birds.all[i];
        for (const [side, way] of SIDES) pieces[`leg.${side}`].turn.z = going * way * 0.7 * Math.sin(stride);
        // Nodding as it runs; standing, it looks one way for a while and then the other, and down at the snow.
        const look = clamp(Math.sin(player.time * 0.7 + i * 2) * 2.5, -1, 1) * 0.8 * (1 - going);
        const down = going
          ? 0.12 * Math.sin(stride * 2)
          : -0.9 * Math.max(0, Math.sin(player.time * 0.9 + i * 4) - 0.7);
        pieces.head.turn.set(0, look, down);
        const y = terrainHeight(x, z) + going * 0.02 * Math.abs(Math.sin(stride));
        birds.put(i, { x, y, z, yaw: heading, pitch: -0.1 * going });
      });
      birds.pose();
    },
  };
}

/**
 * Small creatures that sit where they are until a car comes near, then run off a way and sit again, each inside its own
 * ground. `drawn` is what draws them (see above), and `strides` how far their legs turn for each metre they run.
 */
function createDarters({ drawn, homes, radius, shy, run, zigzag, strides, random, seen = SEEN }) {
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
  const seenBy = { x: 0, z: 0, time: 0 };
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
      if (!near) return drawn.hide();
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
          c.stride += dt * run * strides;
          c.rest = 4 + random() * 6;
        } else if ((c.rest -= dt) <= 0) {
          // Now and then it shuffles round to face another way.
          c.heading += (random() - 0.5) * 2;
          c.rest = 4 + random() * 8;
        }
        keep(c);
      }
      Object.assign(seenBy, { x: player.x, z: player.z, time: seenBy.time + dt });
      drawn.draw(critters, dt, seenBy);
    },
  };
}

/** The fox: it walks about its ground with its nose down, stops, and pounces; from a car it trots off. */
function createFox(group, { x, z, reach }, random) {
  // Drawn from its model (see animals.js), which walks on its own legs.
  const flock = createModelled(group, animalKit('fox'), 1, { seed: 341 });
  const drawn = { x, z, heading: 0, scale: FOX_SCALE, nod: 0, lift: 0, pitch: 0, legs: [0.6, 0.6, -0.6, -0.6] };
  const fox = { x, z, heading: random() * 6, target: null, speed: 0, pounce: 0, rest: 2, fleeing: false };
  const spot = () => {
    const a = random() * Math.PI * 2;
    const r = Math.sqrt(random()) * reach * 0.9;
    return { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r };
  };
  const place = (dt = 0, player = fox) => {
    // A pounce: up in an arc and down nose first into the snow.
    const t = fox.pounce > 0 ? 1 - fox.pounce / 0.9 : 0;
    const leap = fox.pounce > 0 ? Math.sin(t * Math.PI) * 0.7 : 0;
    const dive = fox.pounce > 0 ? (t - 0.5) * 1.2 : 0;
    // It walks with its nose down, and stands listening with its head cocked at the snow.
    const nod = fox.pounce > 0 ? 0 : fox.fleeing ? -0.05 : fox.target ? 0.4 : 0.2;
    drawn.nod = damp(drawn.nod, nod, 4, dt);
    Object.assign(drawn, { x: fox.x, z: fox.z, heading: fox.heading, lift: leap, pitch: -dive });
    flock.begin(player);
    flock.place(0, drawn, dt);
    flock.end();
  };
  place();
  flock.hide();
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
      if (!near) return flock.hide();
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
      keep();
      place(dt, player);
    },
  };
}

/** The golden eagle, circling high over the plateau on still wings, banking into its turn. */
function createEagle(group, { x, z, radius, y }) {
  const { root: bird, soar } = soaringEagle();
  bird.name = 'alpine-eagle';
  group.add(bird);
  let angle = 0.6;
  const place = time => {
    bird.position.set(x + Math.cos(angle) * radius, y + Math.sin(time * 0.21) * 4, z - Math.sin(angle) * radius);
    // Flying anticlockwise seen from above, its head along the circle, leaning in to the left.
    bird.rotation.set(-0.35, angle + Math.PI / 2, 0, 'YXZ');
    soar(time);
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
  const herd = createFlock(group, 'ibex', {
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
  const flock = createFlock(group, 'chamois', {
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

  const hareGroup = createDarters({
    drawn: snowHares(group, hares.length, 'alpine-hares'),
    homes: hares,
    radius: 12,
    shy: 18,
    run: 6.5,
    zigzag: true,
    strides: 1.2,
    random,
  });
  yield 'hares';
  const roost = { x: birds.x, y: terrainHeight(birds.x, birds.z), z: birds.z };
  const birdGroup = createDarters({
    drawn: grouse(group, 2, 'alpine-ptarmigan', roost, 16),
    homes: [birds, { x: birds.x + 1.2, z: birds.z + 0.8 }],
    radius: 6,
    shy: 12,
    run: 2.6,
    zigzag: false,
    strides: SCURRY,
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
