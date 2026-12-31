// Who comes to the waterhole while somebody waits at the hide: the giraffes, that have to spread their forelegs to reach
// the water; the zebras; the warthogs, trotting in file with their tails up; and the ostriches. One kind comes down after
// another, drinks, and goes back up to where it grazes once the next is there, so that the water is never deserted.
import { createRandom, damp } from '../../core/math.js';
import { SAVANNA_LIE } from '../savanna.js';
import { terrainHeight } from '../terrain.js';
import { createBeasts, ease } from './savanna-beasts.js';
import { BITES } from './savanna-herd.js';
import { carComing, carFrom, giveWay, towards, turnTo, walkTo } from './savanna-walk.js';

const { hole, holeOut } = SAVANNA_LIE;

/** How each kind bends to the water or the grass, and how it holds itself as it walks: angles about its joints. */
export const BOWS = {
  giraffe: {
    down: { 'neck.1': -1.95, 'neck.2': -0.4, 'neck.3': -0.3, head: 0.9 },
    // Up into a tree's leaves.
    up: { 'neck.1': 0.02, 'neck.2': 0.06, head: 0.34 },
    walk: { 'neck.1': -0.16, 'neck.2': 0, 'neck.3': 0, head: 0.06 },
    splay: 0.55,
    sinks: 0.35,
    slow: 0.75,
  },
  zebra: { down: { neck: BITES.zebra[0], head: BITES.zebra[1] }, walk: { neck: -0.12, head: 0.02 }, slow: 1.5 },
  warthog: { down: { neck: -1.05, head: 0.1 }, walk: { neck: 0.05, head: 0 }, tail: 0.75, slow: 1.8 },
  ostrich: {
    down: { 'neck.1': -2.15, 'neck.2': -0.6, 'neck.3': -0.3, head: 0.75 },
    walk: { 'neck.1': 0, 'neck.2': 0, 'neck.3': 0, head: 0 },
    slow: 1.7,
  },
};

/** Bends every joint of `beast` that `bow` names towards the angle there. */
export function bow(beast, joint, angles, rate, dt, turn = 0) {
  for (const id in angles) ease(beast, joint[id], angles[id], id === 'head' ? turn : turn * 0.3, 0, rate, dt);
}

/** `kind` holds its forelegs apart, as far as `open` (0 to 1), and is so much lower for it. */
function splayed(one, joint, { splay, sinks }, open) {
  const { beast } = one;
  // Its walk leaves the angle a leg leans out at alone.
  beast.bend[joint['leg.fl'] * 3 + 2] = -splay * open;
  beast.bend[joint['leg.fr'] * 3 + 2] = splay * open;
  beast.y = open > 0.01 ? terrainHeight(beast.x, beast.z) - sinks * open * beast.size : null;
}

/** The kinds in the order they come, to the one side of the water and to the other by turns: where each grazes, `[x, z]`, where along the shore it drinks (the way round from the east), and how fast it walks. */
const PLAN = [
  {
    name: 'giraffe',
    count: 3,
    gait: 'giraffe',
    near: 110,
    most: 3,
    home: [-2396, -716],
    at: 4.38,
    apart: 0.24,
    pace: 1.35,
    shy: 1.5,
    spread: 6,
  },
  {
    name: 'zebra',
    count: 4,
    gait: 'grazer',
    near: 75,
    most: 4,
    home: [-2452, -700],
    at: 3.56,
    apart: 0.16,
    pace: 1.25,
    shy: 1,
    spread: 4.5,
  },
  {
    name: 'warthog',
    count: 5,
    gait: 'trotter',
    near: 55,
    most: 5,
    home: [-2384, -706],
    at: 4.2,
    apart: 0.1,
    pace: 2.3,
    shy: 0.5,
    spread: 3.4,
  },
  {
    name: 'ostrich',
    count: 3,
    gait: 'strider',
    near: 70,
    most: 3,
    home: [-2446, -722],
    at: 3.62,
    apart: 0.13,
    pace: 1.5,
    shy: 0.6,
    spread: 4.5,
  },
];
/** How long they drink, in seconds, and how long before they are done the next set out. */
const DRINKS = 60;
const AHEAD = 36;

function createParty(group, plan, seed) {
  const random = createRandom(seed);
  const { name, count, gait, near, most, home, at, apart, shy, spread } = plan;
  const herd = createBeasts(group, name, count, { gait, near, most, seed });
  if (!herd) return null;
  const own = BOWS[name];
  const members = herd.beasts.map((beast, i) => {
    const angle = at + (i - (count - 1) / 2) * apart;
    const [cx, cz] = [Math.cos(angle), Math.sin(angle)];
    let r = 8;
    while (r < 60 && holeOut(hole.x + cx * r, hole.z + cz * r) < shy * beast.size) r += 0.25;
    const a = (i / count) * Math.PI * 2 + random();
    const stands = { x: home[0] + Math.cos(a) * spread, z: home[1] + Math.sin(a) * spread * 0.8 };
    beast.size = (i === count - 1 && count > 2 ? 0.72 : 0.94) + random() * 0.1;
    Object.assign(beast, stands, { heading: random() * 6.3 });
    return {
      beast,
      stands,
      drinks: { x: hole.x + cx * r, z: hole.z + cz * r },
      clock: random() * 8,
      down: random() < 0.6,
      look: 0,
      open: 0,
      delay: i * (gait === 'trotter' ? 0.9 : 2.2),
      wait: 0,
      random,
      ball: { x: 0, z: 0, radius: name === 'giraffe' ? 0.8 : 0.5 },
    };
  });
  return { ...plan, herd, own, members, joint: herd.joint, state: 'home', clock: 0 };
}

/** One animal's head as it stands: down for some seconds and up to look round for a few. */
function sip(one, own, joint, dt, water) {
  one.clock -= dt;
  if (one.clock < 0) {
    one.down = !one.down;
    one.clock = one.down ? (water ? 7 : 5) + one.random() * 6 : 2 + one.random() * 3;
    one.look = one.down ? 0 : (one.random() - 0.5) * 1.2;
  }
  const at = one.down ? (own.up && !water ? own.up : own.down) : own.walk;
  const splay = own.splay && water && one.down ? 1 : 0;
  // It spreads its legs before its head goes down, and brings them together once it is up.
  if (own.splay) {
    one.open = damp(one.open, splay || one.beast.bend[joint['neck.1'] * 3] < -0.7 ? 1 : 0, 1.6, dt);
    splayed(one, joint, own, one.open);
  }
  bow(one.beast, joint, at, own.slow, dt, one.look);
}

export function buildVisitors(group) {
  const parties = PLAN.map((plan, i) => createParty(group, plan, 8401 + i)).filter(Boolean);
  const colliders = parties.flatMap(party => party.members.map(one => one.ball));

  /** Has all of `party` walk to where `key` says; true once they are there. */
  function go(party, key, dt, player) {
    let all = true;
    for (const one of party.members) {
      const { beast } = one;
      one.wait -= dt;
      const goal = one[key];
      const left = Math.hypot(goal.x - beast.x, goal.z - beast.z);
      const off = carFrom(player, beast.x, beast.z);
      if (off < 26 && carComing(player, beast.x, beast.z, 4.4, 3)) {
        giveWay(beast, player, 27, 1.5, dt);
        all = false;
      } else if (one.wait > 0) {
        all = false;
        sip(one, party.own, party.joint, dt, key === 'stands');
        continue;
      } else if (left > 1.1) {
        // It stays where it is while a car stands in its way.
        const near =
          off < 5.5 &&
          carComing(player, beast.x - Math.sin(beast.heading) * 4, beast.z - Math.cos(beast.heading) * 4, 3.4, 0.1);
        walkTo(beast, goal.x, goal.z, near ? 0 : party.pace, dt, {
          rate: party.gait === 'trotter' ? 1.8 : 0.8,
          close: 0.8,
        });
        if (!near) all = false;
      } else {
        beast.going = damp(beast.going ?? 0, 0, 3, dt);
        if (key === 'drinks') turnTo(beast, towards(beast.x, beast.z, hole.x, hole.z), 0.8, dt);
        sip(one, party.own, party.joint, dt, key === 'drinks');
        continue;
      }
      if (party.own.splay) {
        one.open = damp(one.open, 0, 2.5, dt);
        splayed(one, party.joint, party.own, one.open);
      }
      const nod = Math.sin(beast.stride * Math.PI * 4) * 0.05;
      bow(beast, party.joint, party.own.walk, 2.2, dt, nod * 0.3);
      if (party.own.tail) ease(beast, party.joint.tail, party.own.tail, 0, nod, 4, dt);
    }
    return all;
  }

  /** Has `party` stand at the water. */
  function atWater(party) {
    party.state = 'drinks';
    party.clock = 0;
    for (const one of party.members)
      Object.assign(one.beast, one.drinks, { heading: towards(one.drinks.x, one.drinks.z, hole.x, hole.z) });
  }
  /** Has them set out one behind another. */
  function send(party, state) {
    party.state = state;
    for (const one of party.members) one.wait = one.delay;
  }
  // The zebras are there already when whoever drives in looks down from the gap.
  if (parties.length) atWater(parties.find(party => party.name === 'zebra') ?? parties[0]);

  return {
    parties,
    colliders,
    /** For pictures and tests: has one kind stand at the water. */
    begin(name) {
      for (const party of parties) party.state = 'home';
      atWater(parties.find(party => party.name === name));
    },
    update(dt, _night, player) {
      parties.forEach((party, i) => {
        const next = parties[(i + 1) % parties.length];
        if (party.state === 'home') go(party, 'stands', dt, player);
        else if (party.state === 'comes') {
          if (go(party, 'drinks', dt, player)) {
            party.state = 'drinks';
            party.clock = 0;
          }
        } else {
          party.clock += dt;
          go(party, 'drinks', dt, player);
          if (party.clock > DRINKS - AHEAD && next.state === 'home') send(next, 'comes');
          if (party.clock > DRINKS && next.state === 'drinks') send(party, 'home');
        }
        for (const { beast, ball } of party.members) {
          ball.x = beast.x;
          ball.z = beast.z;
        }
        party.herd.update(dt, player);
      });
    },
  };
}
