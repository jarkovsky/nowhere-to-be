// Herds out in the outlands: horses, goats and pigs at the farms, sheep above the fjord, camels
// in the desert, and moose, wild boar, red deer and mouflon out in the wild; reindeer, polar bears,
// arctic foxes and snow leopards in the snowy places; hinds, piglets and a brown bear in the forest. Each animal
// wanders round its herd's patch of ground, stopping to graze, and now and then breaks into a
// run just for the fun of it. When a car comes close, or honks, they all run off and settle again further away.
// A herd is drawn only when the player is near enough to see it, each kind from its model made in Blender
// (see MODELLED and animals.js).
import * as THREE from 'three';
import { angleDelta, createRandom } from '../core/math.js';
import { HERDS } from './layout.js';
import { waterDepth } from './terrain.js';
import { animalKit, createFlock, giveWay } from './animals.js';

const CREAM = '#eee4c9';
/** Herds further than this from the player aren't drawn or moved. */
const DRAW_DISTANCE = 260;

/**
 * How large each kind is and how it moves. `hip` is how high its legs hang from, in metres. Speeds are in metres a
 * second, `shy` how close a car may come before they run, and `frisky` how often one runs for the fun of it. `call` is
 * the sound a honk gets back, and `size` (if it isn't 1) how much larger than that each one is drawn.
 */
export const KINDS = {
  horse: {
    hip: 1.28,
    walk: 1.1,
    run: 6.5,
    shy: 16,
    frisky: 0.35,
    call: 'neigh',
  },
  // The island's horses: small and stocky.
  pony: {
    hip: 0.9,
    walk: 1,
    run: 5,
    shy: 14,
    frisky: 0.3,
    call: 'neigh',
  },
  goat: {
    hip: 0.62,
    walk: 0.8,
    run: 3.6,
    shy: 12,
    frisky: 0.3,
    call: 'baa',
  },
  pig: {
    hip: 0.38,
    walk: 0.6,
    run: 2.6,
    shy: 10,
    frisky: 0.12,
    call: 'oink',
  },
  sheep: {
    hip: 0.62,
    walk: 0.7,
    run: 3.2,
    shy: 12,
    frisky: 0.1,
    call: 'baa',
  },
  moose: {
    hip: 1.5,
    walk: 1,
    run: 5,
    shy: 22,
    frisky: 0.05,
    call: 'moo',
  },
  boar: {
    hip: 0.48,
    walk: 0.8,
    run: 4.5,
    shy: 20,
    frisky: 0.08,
    call: 'oink',
  },
  deer: {
    hip: 1.12,
    walk: 1,
    run: 6,
    shy: 26,
    frisky: 0.1,
  },
  // The forest's red deer: hinds, without antlers, and their calves.
  hind: {
    hip: 1.06,
    walk: 0.9,
    run: 4.5,
    shy: 30,
    frisky: 0.03,
  },
  // The wild boar's piglets, which keep close to the sows.
  piglet: {
    hip: 0.26,
    walk: 0.7,
    run: 3.2,
    shy: 20,
    frisky: 0.06,
  },
  mouflon: {
    hip: 0.62,
    walk: 0.9,
    run: 5,
    shy: 20,
    frisky: 0.15,
    call: 'baa',
  },
  camel: {
    hip: 1.42,
    walk: 0.9,
    run: 4.2,
    shy: 16,
    frisky: 0.06,
  },
  polarBear: {
    hip: 0.95,
    // A little larger than life, so a bear shows up from far across the snow.
    size: 1.25,
    walk: 0.9,
    run: 3.4,
    shy: 12,
    frisky: 0.04,
  },
  brownBear: {
    hip: 0.92,
    size: 1.15,
    walk: 0.7,
    run: 2.2,
    shy: 70,
    frisky: 0,
  },
  arcticFox: {
    hip: 0.46,
    walk: 0.8,
    run: 4.2,
    shy: 11,
    frisky: 0.2,
  },
  snowLeopard: {
    hip: 0.5,
    walk: 0.9,
    run: 5.5,
    shy: 15,
    frisky: 0.12,
  },
  reindeer: {
    hip: 1,
    walk: 0.9,
    run: 4.5,
    shy: 14,
    frisky: 0.08,
  },
  // The mountains' own, which keep to their rocks rather than to a herd's patch (see alpinewild.js).
  ibex: {
    hip: 0.66,
    walk: 0.8,
    run: 5,
    shy: 20,
    frisky: 0.04,
  },
  chamois: {
    hip: 0.6,
    walk: 0.7,
    run: 4,
    shy: 18,
    frisky: 0.04,
  },
};

const BOAR_COATS = ['#7b6554', '#7b6554', '#6a5748', '#8c745d'];
const PIGLET_COATS = ['#b98f62', '#b98f62', '#a98055', '#c79f72'];

/**
 * The model of each kind: the file it is in, what of the model a kind goes `without`, and the
 * `coats` its animals come in, the commoner ones more than once. The `young` in a herd may have coats of
 * their own and go without more: a calf has no antlers yet. A kind's `hip` still says how tall
 * its animals stand; `tall` is how much taller than that, for a model with short legs under a large body.
 */
const MODELLED = {
  horse: { model: 'horse', coats: ['#8a5532', '#8a5532', '#6b4129', '#a5693c', '#3f2e24', '#b8ada0', '#c79a5e'] },
  pony: { model: 'horse', coats: ['#9a7a52', '#9a7a52', '#86643f', '#b39468'] },
  goat: { model: 'goat', coats: ['#e8e2d4', '#e8e2d4', '#d8c7a8', '#b79f80', '#8f8a82'] },
  pig: { model: 'pig', coats: ['#e9aaa0', '#e9aaa0', '#e2a094', '#edb9ad'] },
  sheep: { model: 'sheep', coats: [CREAM, CREAM, '#e6dcc2', '#f2ead4', '#d9cdb2'] },
  deer: { model: 'deer', young: { without: ['antlers'] } },
  hind: { model: 'deer', without: ['antlers'] },
  moose: { model: 'moose', tall: 1.04, young: { without: ['antlers'] } },
  reindeer: { model: 'caribou', tall: 1.1, young: { without: ['antlers'] } },
  boar: {
    model: 'boar',
    without: ['stripes'],
    coats: BOAR_COATS,
    young: { without: ['bristles', 'tusks'], coats: PIGLET_COATS },
  },
  piglet: { model: 'boar', without: ['bristles', 'tusks'], coats: PIGLET_COATS },
  mouflon: { model: 'mouflon', young: { without: ['horns'] } },
  ibex: { model: 'ibex', young: { without: ['horns'] } },
  chamois: { model: 'chamois' },
  camel: { model: 'camel', coats: ['#d0a873', '#d0a873', '#bd9160', '#dfc294'] },
  polarBear: { model: 'polarbear', tall: 1.1 },
  brownBear: { model: 'bear', tall: 1.14 },
  arcticFox: { model: 'arcticfox' },
  snowLeopard: { model: 'snowleopard' },
};

/**
 * `count` animals of the kind called `name` drawn from its model, the first `young` of them young: its `kit` and `flock` (see animals.js), what the flock is to be told of each animal, in `drawn`, and
 * `size(scale)`, how much larger than its model an animal of that scale is.
 */
export function modelledHerd(scene, name, { count, young = 0, seed }) {
  const { model, tall = 1, without = [], coats, young: calf = {} } = MODELLED[name];
  // What only the grown ones or only the young go without is a spare part, which each of them has or hides.
  const lacking = [without, calf.without ?? without];
  const spare = young ? [...new Set(lacking.flat())].filter(part => !lacking.every(list => list.includes(part))) : [];
  const kit = animalKit(model, { without: without.filter(part => !spare.includes(part)), spare });
  // Numbers of the herd's own for how its animals look and stand, which change nothing of where they go.
  const looks = createRandom(seed);
  const flock = createFlock(scene, kit, count, { seed: looks.state() });
  const drawn = Array.from({ length: count }, (_, i) => {
    const colours = i < young ? (calf.coats ?? coats) : coats;
    return {
      x: 0,
      z: 0,
      heading: 0,
      nod: 0,
      scale: 1,
      coat: colours && new THREE.Color(colours[Math.floor(looks() * colours.length)]),
      hide: lacking[i < young ? 1 : 0],
    };
  });
  return { kit, flock, drawn, size: scale => (scale * KINDS[name].hip * tall) / kit.reach };
}

function createHerd(scene, herd, random) {
  // A herd may have its own manner: how shy it is, how fast it goes.
  const kind = { ...KINDS[herd.kind], ...herd.manner };
  const seed = Math.round(herd.x * 7 + herd.z * 13) + herd.count;
  const { kit, flock, drawn, size } = modelledHerd(scene, herd.kind, { count: herd.count, young: herd.young, seed });
  /** A random spot in the herd's patch, on dry ground. */
  const pasture = () => {
    for (let tries = 0; ; tries++) {
      const a = random() * Math.PI * 2;
      const r = Math.sqrt(random()) * herd.radius;
      const x = herd.x + Math.cos(a) * r;
      const z = herd.z + Math.sin(a) * r;
      if (tries > 20 || waterDepth(x, z) === 0) return { x, z };
    }
  };
  const animals = Array.from({ length: herd.count }, (_, i) => ({
    ...pasture(),
    heading: random() * Math.PI * 2,
    target: null,
    speed: 0,
    pace: 0,
    rest: random() * 8,
    nod: kit.graze,
    held: 0,
    scale: (i < (herd.young ?? 0) ? 0.6 : 0.9 + random() * 0.2) * (kind.size ?? 1),
  }));
  // How much larger than its model each one is: a model stands as tall as the kind does.
  animals.forEach((animal, i) => {
    animal.size = drawn[i].scale = size(animal.scale);
  });

  /** A spot in the patch with room to stand. */
  const clearSpot = animal => {
    let spot = pasture();
    for (let tries = 0; tries < 8; tries++) {
      const taken = animals.some(
        other =>
          other !== animal &&
          Math.hypot(other.x - spot.x, other.z - spot.z) < kit.span.fore * other.size + kit.span.side * animal.size,
      );
      if (!taken) break;
      spot = pasture();
    }
    return spot;
  };

  /** Sends an animal off towards a spot in its patch, walking or running. */
  function goTo(animal, spot, running) {
    animal.target = spot;
    animal.pace = running ? kind.run : kind.walk;
  }

  /** Runs from a point, as far as the patch allows. */
  function flee(animal, x, z) {
    const away = Math.atan2(animal.z - z, animal.x - x);
    const spot = { x: animal.x + Math.cos(away) * 18, z: animal.z + Math.sin(away) * 18 };
    const out = Math.hypot(spot.x - herd.x, spot.z - herd.z);
    if (out > herd.radius) {
      spot.x = herd.x + ((spot.x - herd.x) * herd.radius) / out;
      spot.z = herd.z + ((spot.z - herd.z) * herd.radius) / out;
    }
    goTo(animal, spot, true);
    animal.rest = 0;
  }

  /** Where the animals have been called to, if anywhere: they gather there to graze. */
  let lure = null;
  const luredSpot = () => {
    const a = random() * Math.PI * 2;
    const r = 1 + random() * 2.2;
    const x = lure.x + Math.cos(a) * r;
    const z = lure.z + Math.sin(a) * r;
    const out = Math.hypot(x - herd.x, z - herd.z);
    return out > herd.radius
      ? { x: herd.x + ((x - herd.x) * herd.radius) / out, z: herd.z + ((z - herd.z) * herd.radius) / out }
      : { x, z };
  };

  let time = 0;
  return {
    herd,
    kind,
    /** Calls the animals to a point (or lets them go back to wandering, with null). */
    callTo(point) {
      lure = point;
      if (!point) return;
      for (const animal of animals) {
        goTo(animal, luredSpot(), false);
        animal.rest = 0;
      }
    },
    hearHorn(x, z) {
      if (Math.hypot(herd.x - x, herd.z - z) > herd.radius + 40) return null;
      for (const animal of animals) flee(animal, x, z);
      return animals[0];
    },
    update(dt, player) {
      const near = Math.hypot(player.x - herd.x, player.z - herd.z) < DRAW_DISTANCE + herd.radius;
      if (!near) return flock.hide();
      flock.begin(player);
      time += dt;
      const moving = Math.abs(player.speed ?? 0) > 1;
      animals.forEach((animal, i) => {
        const car = Math.hypot(animal.x - player.x, animal.z - player.z);
        if (moving && car < kind.shy * animal.scale + 4 && animal.pace !== kind.run) flee(animal, player.x, player.z);
        if (animal.target) {
          const dx = animal.target.x - animal.x;
          const dz = animal.target.z - animal.z;
          const left = Math.hypot(dx, dz);
          if (left < 0.5) {
            animal.target = null;
            animal.rest = 4 + random() * 10;
          } else {
            const turn = angleDelta(animal.heading, Math.atan2(-dz, dx));
            animal.heading += turn * Math.min(1, dt * 3);
            const pace = Math.abs(turn) < 0.8 ? animal.pace * animal.scale ** 0.3 : 0;
            animal.speed += (Math.min(pace, left * 2) - animal.speed) * Math.min(1, dt * 3);
          }
        } else {
          animal.speed = Math.max(0, animal.speed - dt * 4);
          if ((animal.rest -= dt) <= 0)
            goTo(animal, lure ? luredSpot() : clearSpot(animal), !lure && random() < kind.frisky);
        }
        animal.x += Math.cos(animal.heading) * animal.speed * dt;
        animal.z -= Math.sin(animal.heading) * animal.speed * dt;
        // Keep a little apart from each other.
        for (let j = i + 1; j < animals.length; j++) {
          const other = animals[j];
          if (!giveWay(kit, animal, other, dt)) continue;
          animal.held += dt;
          other.held += dt;
        }
        // And within their patch: for farm animals, that is inside the fence.
        const out = Math.hypot(animal.x - herd.x, animal.z - herd.z);
        if (out > herd.radius) {
          animal.x = herd.x + ((animal.x - herd.x) * herd.radius) / out;
          animal.z = herd.z + ((animal.z - herd.z) * herd.radius) / out;
        }

        // One that others have kept from getting where it was going stops where it is.
        if (animal.held > 1.5 && animal.target && animal.pace !== kind.run) {
          animal.target = null;
          animal.rest = 3 + (i % 4);
        }
        if (animal.held > 0) animal.held = Math.max(0, animal.target ? animal.held - dt * 0.4 : 0);

        // Grazing nods down to the grass; moving, or with a car close by, the head comes up.
        const watching = car < kind.shy * 2;
        const nod = animal.speed > 0.2 || watching ? -0.1 : kit.graze + Math.sin(time * 0.9 + i) * 0.08;
        animal.nod += (nod - animal.nod) * Math.min(1, dt * 4);
        // The model takes its stride from the ground it covers and stands on its own feet.
        const { x, z, heading } = animal;
        flock.place(i, Object.assign(drawn[i], { x, z, heading, nod: animal.nod }), dt);
      });
      flock.end();
    },
    getState: () => animals.map(({ x, z, speed, heading }) => ({ x, z, speed, heading })),
  };
}

export function createHerds(scene) {
  const random = createRandom(6113);
  const herds = HERDS.map(herd => createHerd(scene, herd, random));
  return {
    /** Herds near a honk run from it. Returns the sounds they make back, as { call, x, z } of one that made it. */
    hearHorn(x, z) {
      return herds.flatMap(herd => {
        const caller = herd.hearHorn(x, z);
        return caller && herd.kind.call ? [{ call: herd.kind.call, x: caller.x, z: caller.z }] : [];
      });
    },
    /** Calls the herds of `kind` that live within reach of a point to it, or sends them back to wandering with null. */
    callTo(kind, point, reach = 60) {
      for (const herd of herds) {
        if (herd.herd.kind !== kind) continue;
        if (!point) herd.callTo(null);
        else if (Math.hypot(herd.herd.x - point.x, herd.herd.z - point.z) < herd.herd.radius + reach)
          herd.callTo(point);
      }
    },
    update(dt, player) {
      for (const herd of herds) herd.update(dt, player);
    },
    getState: () => herds.map(herd => ({ kind: herd.herd.kind, animals: herd.getState() })),
  };
}
