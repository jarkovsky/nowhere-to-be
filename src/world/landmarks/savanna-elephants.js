// The elephants: a bull, four cows and three calves of two sizes. They walk in file from the grove under the
// escarpment over the foot of the road and down to the waterhole, drink, shower themselves, dust themselves with red earth
// and walk back. A car that comes while they cross waits for them: on cruise it is helped to a calm stop well short.
import { clamp, createRandom, damp } from '../../core/math.js';
import { SAVANNA, SAVANNA_LIE } from '../savanna.js';
import { terrainHeight } from '../terrain.js';
import { createBeasts, ease } from './savanna-beasts.js';
import { createSpray } from './savanna-spray.js';
import { carComing, carFrom, towards, turnTo, walkTo } from './savanna-walk.js';

const { elephants: PATH, hole, holeOut } = SAVANNA_LIE;

/** The family in the order it walks in: how far behind the first each is and to the side, the calves beside their mothers. */
const FAMILY = [
  { kind: 'mother', size: 1.04, back: 0, side: 0 },
  { kind: 'calf', size: 0.92, back: 2.4, side: 1.9 },
  { kind: 'mother', size: 0.95, back: 5.4, side: -0.3 },
  { kind: 'calf', size: 1.3, back: 7.6, side: -2 },
  { kind: 'mother', size: 1, back: 11, side: 0.3 },
  { kind: 'mother', size: 0.88, back: 16.2, side: -0.2 },
  { kind: 'calf', size: 1.42, back: 19.4, side: 0.2 },
  { kind: 'bull', size: 1, back: 24.6, side: 0 },
];
const LINE = FAMILY.at(-1).back;
/** How fast they walk, in m/s. */
const PACE = 1.35;
/** How near the middle of one the car's middle may be before it stops, in metres. */
const ROOM = 5.2;
/** Where each stands to drink, by the way round the waterhole from its middle. */
const PLACES = [1.75, 1.45, 1.2, 1.98, 0.86, 0.5, 2.25, 0.12];

/**
 * How the trunk is held, joint by joint from the brow to the tip, in radians, forward being up; and how the head is.
 */
const TRUNK = {
  hang: { head: 0, trunk: [0.02, 0.02, 0, -0.03, -0.06, -0.08, -0.1] },
  dip: { head: -0.24, trunk: [0.3, 0.12, 0.02, -0.02, -0.06, 0.1, 0.24] },
  mouth: { head: 0.04, trunk: [0.42, 0.2, -0.36, -0.66, -0.8, -0.72, -0.5] },
  shower: { head: 0.3, trunk: [1.18, 0.7, 0.55, 0.42, 0.3, 0.16, 0.1] },
  reach: { head: 0.16, trunk: [0.72, 0.42, 0.26, 0.2, 0.18, 0.2, 0.3] },
  browse: { head: 0.34, trunk: [0.95, 0.42, 0.24, 0.1, 0.14, -0.3, -0.5] },
  dust: { head: -0.14, trunk: [0.1, 0.02, -0.08, -0.16, -0.2, 0.1, 0.42] },
};

/** Builds the family. `obstacles` isn't used: they move, so they are colliders. */
export function buildElephants(group) {
  const random = createRandom(8101);
  const { road } = SAVANNA;
  // Where their path goes over the road.
  let over = { d: Infinity, s: 0 };
  for (const p of PATH.samples) {
    const { distance, s } = road.nearest(p.x, p.z);
    if (distance < over.d) over = { d: distance, s: p.s, x: p.x, z: p.z, along: s };
  }
  const herds = {
    bull: createBeasts(group, 'elephantbull', 1, { gait: 'elephant', near: 150, seed: 3 }),
    mother: createBeasts(group, 'elephantcow', 4, { gait: 'elephant', near: 130, seed: 5 }),
    calf: createBeasts(group, 'elephantcalf', 3, { gait: 'calf', near: 85, seed: 7 }),
  };
  if (!herds.bull || !herds.mother || !herds.calf) return {};
  const used = { bull: 0, mother: 0, calf: 0 };
  const spray = createSpray(group, { x: hole.x + 14, z: hole.z + 12, reach: 90 });

  const family = FAMILY.map((plan, i) => {
    const herd = herds[plan.kind];
    const beast = herd.beasts[used[plan.kind]++];
    beast.size = plan.size;
    beast.coat = plan.kind === 'calf' ? 1.02 : 0.95 + random() * 0.1;
    // Where it drinks: at the water's edge, its forefeet just in.
    const angle = PLACES[i];
    let r = 10;
    const [cx, cz] = [Math.cos(angle), Math.sin(angle)];
    const shy = plan.kind === 'calf' ? 1.6 : 2.6 * plan.size;
    while (r < 60 && holeOut(hole.x + cx * r, hole.z + cz * r) < shy) r += 0.5;
    return {
      ...plan,
      i,
      herd,
      beast,
      /** Which of its joints is which. */
      head: herd.joint.head,
      trunk: [1, 2, 3, 4, 5, 6, 7].map(k => herd.joint[`trunk.${k}`]),
      ears: [herd.joint['ear.l'], herd.joint['ear.r']],
      drinks: { x: hole.x + cx * r, z: hole.z + cz * r },
      s: 0,
      off: plan.side,
      going: 0,
      state: 'file',
      clock: random() * 20,
      held: TRUNK.hang,
      hold: 1.6,
      sway: random() * 9,
      spurt: 0,
      colliders: [
        { x: 0, z: 0, radius: 0.42 * plan.size * (plan.kind === 'calf' ? 1 : 2.4) },
        { x: 0, z: 0, radius: 0.42 * plan.size * (plan.kind === 'calf' ? 1 : 2.4) },
      ],
    };
  });

  /** What the family as a whole is doing, how far the first of them is along the path, and which way they go. */
  const START = over.s - 27;
  let doing = 'ready';
  let clock = 0;

  const place = (one, s, off) => {
    const at = clamp(s, 0, PATH.length);
    const p = PATH.offset(at, off);
    // Those further back than the path begins stand on behind it.
    const more = s - at;
    return { x: p.x + p.dx * more, z: p.z + p.dz * more, dx: p.dx, dz: p.dz };
  };
  for (const one of family) {
    one.s = START - one.back;
    const p = place(one, one.s, one.side);
    Object.assign(one.beast, { x: p.x, z: p.z, heading: Math.atan2(-p.dx, -p.dz) + (random() - 0.5) * 0.9 });
  }

  // Where a car is helped to a stop while they cross: on the road, either side.
  const AWAY = 1e6;
  const SHORT = 15;
  const stops = [-SHORT, SHORT].map((off, k) => {
    const p = road.at(over.along + off);
    return { id: `savanna-elephants-${k}`, x: AWAY, z: AWAY, radius: 3, stays: 0, at: { x: p.x, z: p.z }, open: 0 };
  });
  /** Whether any of them is on the track, or will be in a moment. */
  const crossing = () => {
    if (doing !== 'to water' && doing !== 'home') return false;
    const way = doing === 'to water' ? 1 : -1;
    return family.some(({ s, state }) => state === 'file' && (over.s - s) * way > -6 && (over.s - s) * way < 11);
  };
  function helpCars(dt, player) {
    const now = crossing();
    for (const stop of stops) {
      if (now) Object.assign(stop, { x: stop.at.x, z: stop.at.z, stays: 60, open: 0.6 });
      else if (stop.open > 0) {
        // They are over: whoever stands there is let go, and whoever was coming to it goes on.
        stop.open -= dt;
        stop.stays = 0;
        if (player) {
          stop.x = player.x + Math.sin(player.heading ?? 0) * 12;
          stop.z = player.z + Math.cos(player.heading ?? 0) * 12;
        }
      } else stop.x = stop.z = AWAY;
    }
  }

  /** Walks one along the file: `s` is where its place in the line is just now. */
  function follow(one, goal, way, dt, player) {
    const { beast } = one;
    const left = (goal - one.s) * way;
    let pace = left > 0.3 ? PACE * clamp(left / 2 + 0.25, 0, 1.12) : 0;
    let side = one.side;
    const off = carFrom(player, beast.x, beast.z);
    if (off < 26) {
      const near = PATH.nearest(player.x, player.z);
      const ahead = (near.s - one.s) * way;
      const still = Math.abs(player.speed ?? 0) < 0.6;
      if (still && ahead > -5 && ahead < 13 && near.distance < 24) {
        // A car standing on their way is walked round, on the side it leaves free.
        const aside = near.side;
        if (Math.abs(side - aside) < ROOM + 1) side = aside + (aside > 0 ? -1 : 1) * (ROOM + 1.2);
        const [dx, dz] = [player.x - beast.x, player.z - beast.z];
        const facing = -(Math.sin(beast.heading) * dx + Math.cos(beast.heading) * dz) / (off || 1);
        if (off < ROOM + 0.4 && facing > 0.55) pace = 0;
      } else if (!still) {
        // One that is still short of the track lets a car by that won't stop; nobody walks up to one that moves.
        const p = PATH.at(clamp(one.s + way * 4, 0, PATH.length));
        const on = Math.abs(one.s - over.s) < 5;
        if (!on && carComing(player, p.x, p.z, ROOM, 2.5)) pace = 0;
        if (on && carComing(player, beast.x, beast.z, ROOM, 3)) pace *= 1.25;
      }
    }
    // Nobody walks into the one in front.
    one.going = damp(one.going, pace, 1.8, dt);
    one.s += one.going * way * dt;
    one.off = damp(one.off, side, 0.55, dt);
    const p = place(one, one.s, one.off);
    const [dx, dz] = [p.x - beast.x, p.z - beast.z];
    const step = Math.hypot(dx, dz);
    if (step > 1e-4) {
      const most = Math.max(one.going * 1.5, 0.9) * dt;
      const k = Math.min(1, most / step);
      beast.x += dx * k;
      beast.z += dz * k;
    }
    if (one.going > 0.15) turnTo(beast, Math.atan2(-p.dx * way, -p.dz * way) + (one.off - side) * 0.16 * way, 0.8, dt);
    return left < 0.5;
  }

  /** What each does with its trunk while it stands at the water: draws it up, drinks it, and now and then showers. */
  function drink(one, dt) {
    one.clock += dt;
    const round = one.clock % 17;
    const showers = one.kind !== 'calf' || one.size > 1.2;
    if (round < 3.4) one.held = TRUNK.dip;
    else if (round < 6) one.held = TRUNK.mouth;
    else if (round < 9.2) one.held = TRUNK.dip;
    else if (round < 11.4) one.held = showers ? TRUNK.shower : TRUNK.mouth;
    else one.held = TRUNK.hang;
    // The water comes over its back once the trunk is up.
    if (showers && round > 10 && round < 11.3) puff(one, dt, 'water');
  }
  function dust(one, dt) {
    one.clock += dt;
    const round = (one.clock * 1.15) % 7;
    if (round < 2.6) one.held = TRUNK.dust;
    else if (round < 4.4) one.held = TRUNK.shower;
    else one.held = TRUNK.hang;
    if (round > 3.3 && round < 4.2) puff(one, dt, 'dust');
  }
  function browse(one, dt) {
    one.clock += dt;
    const round = one.clock % 13;
    one.held = round < 4 ? TRUNK.reach : round < 7 ? TRUNK.mouth : round < 9.5 ? TRUNK.dust : TRUNK.hang;
  }
  /** Lets out what its trunk holds, from over its brow back along it. */
  function puff(one, dt, what) {
    one.spurt += dt * (what === 'water' ? 34 : 24);
    const { x, z, heading, size } = one.beast;
    const high = (one.kind === 'bull' ? 3.7 : one.kind === 'mother' ? 3.05 : 1.45) * size;
    const ahead = (one.kind === 'calf' ? 0.8 : 1.7) * size;
    while (one.spurt > 1) {
      one.spurt -= 1;
      const y = terrainHeight(x, z) + high;
      spray.let(
        what,
        x - Math.sin(heading) * ahead,
        y,
        z - Math.cos(heading) * ahead,
        Math.sin(heading),
        Math.cos(heading),
        size,
      );
    }
  }

  function hold(one, dt, walking) {
    const { beast, trunk, held } = one;
    one.sway += dt;
    const swing = Math.sin(one.sway * (walking ? 2.1 : 0.9) + one.i) * (walking ? 0.05 : 0.035);
    const nod = Math.sin(beast.stride * Math.PI * 4) * 0.03 * Math.min(1, one.going);
    ease(beast, one.head, held.head + nod, 0, 0, 1.7, dt);
    for (let k = 0; k < 7; k++)
      ease(
        beast,
        trunk[k],
        held.trunk[k] + (held === TRUNK.hang ? nod * 0.8 : 0),
        0,
        swing * (0.5 + k * 0.2),
        1.9 + k * 0.12,
        dt,
      );
    // Its ears fan it, slowly, and stand out a little when it holds its head up.
    const fan = Math.sin(one.sway * 1.7 + one.i * 1.9) * 0.5 + 0.5;
    const out = 0.05 + fan * fan * 0.42;
    ease(beast, one.ears[0], 0, out, 0, 6, dt);
    ease(beast, one.ears[1], 0, -out, 0, 6, dt);
  }

  const elephants = {
    family,
    over,
    stops,
    colliders: family.flatMap(one => one.colliders),
    getState: () => ({ doing, crossing: crossing() }),
    /** For the tests, and for pictures: has them set off, or stand at the water. */
    begin(what) {
      doing = what;
      clock = 0;
      if (what !== 'drink') return;
      for (const one of family) {
        one.state = 'there';
        one.s = PATH.length;
        Object.assign(one.beast, one.drinks, { heading: towards(one.drinks.x, one.drinks.z, hole.x, hole.z) });
      }
    },
    update(dt, _night, player) {
      clock += dt;
      if (doing === 'ready') {
        // Out in the open below the gap until somebody comes through it, and then off to the water.
        if (carFrom(player, over.x, over.z) < 178) elephants.begin('to water');
      } else if (doing === 'grove' && clock > 40) elephants.begin('to water');
      let all = true;
      for (const one of family) {
        const { beast } = one;
        let walking = false;
        if (doing === 'ready' || doing === 'grove') {
          if (doing === 'ready') dust(one, dt);
          else browse(one, dt);
          one.going = damp(one.going, 0, 2, dt);
        } else if (doing === 'to water') {
          if (one.state === 'file') {
            const goal = PATH.length + 0.6;
            const there = follow(
              one,
              one.i && family[0].state === 'file' ? Math.min(goal, family[0].s - one.back) : goal,
              1,
              dt,
              player,
            );
            if (there && one.s > PATH.length - 1) one.state = 'spread';
            walking = one.going > 0.2;
            one.held = one.kind === 'calf' && walking ? TRUNK.reach : TRUNK.hang;
          } else if (one.state === 'spread') {
            const off = carFrom(player, beast.x, beast.z);
            const left = walkTo(beast, one.drinks.x, one.drinks.z, off < ROOM + 1 ? 0 : PACE * 0.9, dt, {
              rate: 0.7,
              close: 1,
            });
            one.going = beast.going;
            walking = true;
            one.held = TRUNK.hang;
            if (left < 1.1) one.state = 'there';
          } else {
            turnTo(beast, towards(beast.x, beast.z, hole.x, hole.z), 0.45, dt);
            beast.going = one.going = 0;
            drink(one, dt);
          }
          if (one.state !== 'there') all = false;
        } else if (doing === 'drink') {
          turnTo(beast, towards(beast.x, beast.z, hole.x, hole.z), 0.45, dt);
          drink(one, dt);
        } else if (doing === 'dust') {
          turnTo(beast, towards(beast.x, beast.z, hole.x - 60, hole.z + 60) + (one.i - 3.5) * 0.22, 0.35, dt);
          dust(one, dt);
        } else if (doing === 'gather') {
          // Back to the foot of the path, those that went first last.
          const p = place(one, PATH.length - (LINE - one.back) * 0.55, one.side);
          const left = walkTo(beast, p.x, p.z, carFrom(player, beast.x, beast.z) < ROOM + 1 ? 0 : PACE * 0.85, dt, {
            rate: 0.7,
            close: 1,
          });
          one.going = beast.going;
          one.held = TRUNK.hang;
          walking = true;
          if (left > 1.4) all = false;
        } else if (doing === 'home') {
          const goal = LINE - one.back;
          const ahead = one.i < FAMILY.length - 1 ? family[one.i + 1] : null;
          const there = follow(
            one,
            ahead ? Math.max(goal, ahead.s + (ahead.back - one.back) * 0.92) : goal,
            -1,
            dt,
            player,
          );
          one.held = one.kind === 'calf' ? TRUNK.reach : TRUNK.hang;
          walking = one.going > 0.2;
          if (!there || Math.abs(one.s - goal) > 2) all = false;
        }
        hold(one, dt, walking);
        const { x, z, heading } = beast;
        const reach = (one.kind === 'calf' ? 0.35 : 0.95) * one.size;
        one.colliders.forEach((ball, k) => {
          ball.x = x - Math.sin(heading) * reach * (k ? -1 : 1);
          ball.z = z - Math.cos(heading) * reach * (k ? -1 : 1);
        });
      }
      if (doing === 'to water' && all) {
        doing = 'drink';
        clock = 0;
      } else if (doing === 'drink' && clock > 62) {
        doing = 'dust';
        clock = 0;
      } else if (doing === 'dust' && clock > 22) {
        doing = 'gather';
        clock = 0;
      } else if (doing === 'gather' && (all || clock > 40)) {
        doing = 'home';
        clock = 0;
        for (const one of family) {
          one.state = 'file';
          one.s = PATH.nearest(one.beast.x, one.beast.z).s;
        }
      } else if (doing === 'home' && all) {
        doing = 'grove';
        clock = 0;
        for (const one of family) one.s = LINE - one.back;
      }
      helpCars(dt, player);
      for (const kind in herds) herds[kind].update(dt, player);
      spray.update(dt);
    },
  };
  return elephants;
}
