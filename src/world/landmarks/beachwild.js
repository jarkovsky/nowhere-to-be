// The beach's animals (see BEACH in layout.js): small waders that run down after each wave as it draws
// back and up again ahead of the next one, and fly on a little when a car comes; gulls gliding along
// the shore; crabs that sidle about by the pool and sink into the sand; an old turtle making its slow
// way down to the sea; the seals out on their sandbank, one or another lifting its head; and now and
// then, well out, dolphins.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { createRandom, damp, smoothstep } from '../../core/math.js';
import { BEACH, SEA } from '../layout.js';
import { GONE, SIDES, createCreatures, spread } from '../creatures.js';
import { createGulls } from '../gulls.js';
import { surfReach } from '../surf.js';
import { terrainHeight } from '../terrain.js';
import { createPuppets } from './highlands-birds.js';

const { bank, pool, onShore, shoreAt, finds } = BEACH;

/** How far off a seal is drawn as its far shape, in metres. */
const SIMPLE = 70;
/** What a head of a model in its file nods about. */
const ACROSS = new THREE.Vector3(1, 0, 0);

/** The seals on their sandbank: how each lies, and its head, which it lifts now and then to look about. */
function createSeals(group, obstacles, random) {
  const lying = [];
  for (let tries = 0; tries < 200 && lying.length < 9; tries++) {
    const [u, v] = [(random() - 0.5) * 1.5, (random() - 0.5) * 1.5];
    const [x, z] = [bank.x + u * bank.rx, bank.z + v * bank.rz];
    if (terrainHeight(x, z) < SEA.level + 0.3 || lying.some(s => Math.hypot(s.x - x, s.z - z) < 3.2)) continue;
    lying.push({
      x,
      y: terrainHeight(x, z),
      z,
      yaw: (random() - 0.5) * 2 + (random() < 0.5 ? Math.PI : 0),
      size: 0.95 + random() * 0.45,
    });
  }
  obstacles.push(...lying.map(({ x, z, size }) => ({ x, z, radius: 1.35 * size })));
  const seals = createPuppets(
    group,
    'greyseal',
    lying.length,
    { body: { nodes: ['body', 'tail', 'flipper.l', 'flipper.r'] }, head: { nodes: ['head'], on: 'head' } },
    { reach: bank.rz + 6, simple: true },
  );
  seals.sphere.center.set(bank.x, SEA.level + 1, bank.z);
  return (time, player) => {
    lying.forEach((s, i) => {
      seals.stand(s.x, s.y - 0.04, s.z, s.yaw - Math.PI / 2, s.size);
      const far = player ? Math.hypot(player.x - s.x, player.z - s.z) > SIMPLE : true;
      seals.plain(i, far);
      if (far) return;
      const up = smoothstep(Math.sin(time * 0.19 + i * 2.3), 0.45, 0.9);
      seals.set('body', i);
      seals.set('head', i, -0.2 + up * 0.5, ACROSS, up * 0.7 * Math.sin(time * 0.4 + i));
    });
    seals.done();
  };
}

/** How far a wader keeps ahead of the water, and how near a car may come before it flies. */
const DRY = 0.7;
const SHY = 13;

/** Two flocks of waders, each keeping to its own stretch of the water's edge. */
function createWaders(group, random) {
  const flocks = [
    { z: 1128, spread: 9, count: 11 },
    { z: 1538, spread: 11, count: 13 },
  ];
  const birds = flocks.flatMap((flock, f) =>
    Array.from({ length: flock.count }, () => ({
      flock: f,
      off: (random() - 0.5) * 2 * flock.spread,
      keep: DRY + random() * 1.7,
      seed: random() * 20,
      pace: 0.8 + random() * 0.4,
      d: 6,
      run: 0,
      yaw: 0,
    })),
  );
  // Each flock's stretch moves along the shore when it is put up, a hundred metres or so at the most.
  const states = flocks.map(({ z }) => ({ home: z, z, from: z, to: z, flight: 1 }));
  const middle = { ...onShore(1330, 6), y: SEA.level };
  const sanderlings = createCreatures(group, 'sanderling', birds.length, { middle, reach: 340 });
  sanderlings.mesh.castShadow = false;
  sanderlings.show(true);
  return (dt, time, player) => {
    states.forEach((state, f) => {
      if (state.flight < 1) {
        state.flight = Math.min(1, state.flight + dt / 5.5);
        state.z = state.from + (state.to - state.from) * smoothstep(state.flight, 0, 1);
        return;
      }
      if (!player) return;
      const here = onShore(state.z, 5);
      if (Math.hypot(player.x - here.x, player.z - here.z) > SHY + flocks[f].spread) return;
      const away = Math.sign(state.z - player.z || 1);
      // On along the shore, away from the car, or back over it if that is too far from home.
      const on = Math.abs(state.z + away * 48 - state.home) < 110 ? away : -away;
      Object.assign(state, { from: state.z, to: state.z + on * 48, flight: 0 });
    });
    birds.forEach((bird, i) => {
      const state = states[bird.flock];
      const z = state.z + bird.off + 1.2 * Math.sin(time * 0.13 * bird.pace + bird.seed);
      const water = surfReach(z);
      const flying = state.flight < 1;
      const aim = water + bird.keep;
      // They run no faster than small legs can, and stop to pick at the sand once they are there.
      const step = Math.max(-1.5 * dt, Math.min(1.9 * dt, aim - bird.d));
      const moving = Math.min(1, Math.abs(aim - bird.d) * 4);
      bird.d = flying ? damp(bird.d, 9, 1, dt) : bird.d + step;
      bird.run = damp(bird.run, moving, 9, dt);
      const x = shoreAt(z) - bird.d;
      const high = flying ? 2.3 * Math.sin(Math.PI * state.flight) * (0.7 + 0.3 * Math.sin(bird.seed)) : 0;
      // Facing down to the sea as the water leaves, up the sand as it comes, and along the shore in the air.
      const heading = flying ? (state.to > state.from ? -Math.PI / 2 : Math.PI / 2) : step > 0 ? Math.PI : 0;
      const wander = flying ? 0.2 * Math.sin(time * 2 + bird.seed) : 0.5 * Math.sin(time * 0.6 + bird.seed);
      const turn = heading + wander - bird.yaw;
      bird.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 9);
      const pecking = flying ? 0 : (1 - bird.run) * smoothstep(Math.sin(time * 3.1 + bird.seed * 3), 0.3, 0.9);
      const y =
        Math.max(terrainHeight(x, z), SEA.level) + high + 0.012 * bird.run * Math.abs(Math.sin(time * 16 + bird.seed));
      const pieces = sanderlings.all[i];
      SIDES.forEach(([side], k) => {
        // Its legs go round so fast that they can hardly be seen; in the air they are tucked back under it.
        const swing = flying ? -1.3 : bird.run * 0.8 * Math.sin(time * 16 + bird.seed + k * Math.PI);
        pieces[`leg.${side}`].turn.z = swing + 0.55 * pecking;
        pieces[`wing.${side}`].size.setScalar(flying ? 1 : GONE);
      });
      if (flying) spread(pieces, 0.1 + 0.75 * Math.sin(time * 19 + bird.seed));
      sanderlings.put(i, { x, y, z, yaw: bird.yaw, size: 1.05, pitch: -0.55 * pecking });
    });
    sanderlings.pose();
  };
}

/** The crabs round the pool: each sidles a little way, stops, and goes on; near a car it sinks into the sand. */
function createCrabs(group, random) {
  const crabs = Array.from({ length: 9 }, () => {
    const z = pool.from + random() * (pool.to - pool.from - 10);
    const d = pool.d + (random() < 0.5 ? -1 : 1) * (13.5 + random() * 3);
    return { ...onShore(z, d), yaw: random() * 6.3, seed: random() * 40, sunk: 0 };
  });
  const middle = onShore((pool.from + pool.to) / 2, pool.d);
  const shells = createCreatures(group, 'shorecrab', crabs.length, { middle: { ...middle, y: SEA.level }, reach: 52 });
  shells.mesh.castShadow = false;
  shells.show(true);
  return (dt, time, player) => {
    crabs.forEach((crab, i) => {
      const near = player ? Math.hypot(player.x - crab.x, player.z - crab.z) : Infinity;
      crab.sunk = damp(crab.sunk, near < 9 ? 1 : 0, near < 9 ? 4 : 0.5, dt);
      // Out along its line and back in stops and starts.
      const t = time * 0.12 + crab.seed;
      const way = 1.5 * Math.sin(t) + 0.5 * Math.sin(t * 3.1);
      const [x, z] = [crab.x + Math.cos(crab.yaw) * way, crab.z - Math.sin(crab.yaw) * way];
      if (crab.sunk > 0.96) return shells.hide(i);
      // Its legs go by turns as it sidles, four down and four up, faster the faster it goes.
      const going = Math.cos(t) * 1.5 + 1.55 * Math.cos(t * 3.1);
      const step = way * 9 + crab.seed;
      const lift = 0.16 * Math.min(1, Math.abs(going) * 0.8);
      const pieces = shells.all[i];
      pieces['legs.a'].turn.x = lift * Math.sin(step);
      pieces['legs.b'].turn.x = -lift * Math.sin(step);
      // It goes along its line with its side first, so its face is turned a quarter from that.
      shells.put(i, { x, y: terrainHeight(x, z) - 0.2 * crab.sunk, z, yaw: crab.yaw + Math.PI / 2, size: 0.85 });
    });
    shells.pose();
  };
}

/** How fast the turtle goes, where it sets out from and where the sea has it, metres in from the waterline, and how deep it lies in the sand. */
const TURTLE = { pace: 0.11, from: 41, to: -26, rest: 50, size: 1.1, sunk: 0.05 };

/** The old turtle, going down to the sea by a few strokes at a time; it stops and draws in while a car is near. */
function createTurtle(group) {
  const { z } = finds.turtle;
  const turtle = createCreatures(group, 'seaturtle', 1, { middle: { ...onShore(z, 8), y: SEA.level }, reach: 42 });
  turtle.show(true);
  const [pieces] = turtle.all;
  const state = { d: TURTLE.from - 6, shy: 0, stroke: 0, wait: 0 };
  const collider = { x: 0, z: 0, radius: 0.75 };
  const update = (dt, player) => {
    const spot = onShore(z, state.d);
    const near = player ? Math.hypot(player.x - spot.x, player.z - spot.z) : Infinity;
    state.shy = damp(state.shy, near < 11 ? 1 : 0, 1.5, dt);
    if (state.d <= TURTLE.to) {
      // Gone under. Some time later it is back up at the top of the sand, once nobody is there to see.
      state.wait += dt;
      const start = onShore(z, TURTLE.from);
      const watched = player && Math.hypot(player.x - start.x, player.z - start.z) < 90;
      if (state.wait > TURTLE.rest && !watched) Object.assign(state, { d: TURTLE.from, wait: 0 });
    } else {
      state.stroke += dt * 1.5 * (1 - state.shy);
      state.d -= TURTLE.pace * dt * (1 - state.shy) * (1 + 0.9 * Math.sin(state.stroke));
    }
    const { x } = onShore(z, state.d);
    const swim = smoothstep(state.d, -8, -22);
    const y =
      Math.max(terrainHeight(x, z) - TURTLE.sunk, SEA.level - 0.2 - swim * 0.6) +
      0.025 * Math.max(0, Math.sin(state.stroke));
    const lean = -Math.atan((terrainHeight(x - 1, z) - terrainHeight(x + 1, z)) / 2);
    turtle.put(0, { x, y, z, size: TURTLE.size, pitch: lean });
    const calm = 1 - state.shy;
    pieces.head.at.x = pieces.head.rest.x - 0.24 * state.shy;
    pieces.head.turn.set(0, calm * 0.12 * Math.sin(state.stroke * 0.5), 0.15 * Math.sin(state.stroke * 0.5));
    for (const [side, way] of SIDES) {
      for (const [end, front] of [
        ['f', true],
        ['r', false],
      ]) {
        // It lifts its flippers forward and hauls itself on with them, the hind ones in turn with the others.
        const beat = state.stroke + (front ? 0 : Math.PI);
        const flipper = pieces[`flipper.${end}${side}`];
        flipper.turn.y = -way * (0.45 * Math.sin(beat) * calm - 0.5 * state.shy);
        flipper.turn.x = way * 0.16 * Math.max(0, Math.cos(beat)) * calm;
      }
    }
    turtle.pose();
    Object.assign(collider, { x, z });
    return state.d > -12;
  };
  return { update, collider, state };
}

/** A pod of dolphins that comes by now and then, three of them leaping one after another, going along the shore. */
function createDolphins(group) {
  const COUNT = 3;
  const LEAP = 2.3;
  const pod = createCreatures(group, 'dolphin', COUNT, {
    middle: { ...onShore(1330, -140), y: SEA.level },
    reach: 470,
    high: 0.8,
  });
  pod.mesh.castShadow = false;
  const pass = { z: 0, way: 1, start: -100, next: 9, out: -118 };
  return (time, player) => {
    if (time > pass.next) {
      // In sight of whoever is on the beach, going one way and then the other.
      const at = Math.min(1640, Math.max(1010, player?.z ?? 1300));
      Object.assign(pass, { way: -pass.way, start: time, next: time + 55 + (time % 17) });
      pass.z = at - pass.way * 46;
      pass.out = -112 - (time % 9) * 3;
    }
    const since = time - pass.start;
    pod.show(since < 24);
    if (since >= 24) return;
    for (let i = 0; i < COUNT; i++) {
      const own = since - i * 0.62;
      const leap = Math.floor(own / (LEAP * 1.9));
      const t = (own - leap * LEAP * 1.9) / LEAP;
      if (own < 0 || leap > 3 || t > 1) {
        pod.hide(i);
        continue;
      }
      const z = pass.z + pass.way * own * 4.4;
      const x = shoreAt(z) - pass.out + i * 3.4;
      // Over in a low curve, nose up, level and down again.
      const y = SEA.level - 1.15 + 2.5 * Math.sin(Math.PI * t);
      pod.put(i, { x, y, z, yaw: pass.way > 0 ? -Math.PI / 2 : Math.PI / 2, pitch: 0.85 * Math.cos(Math.PI * t) });
      // Its tail drives it up out of the water and is flung up behind as it goes over.
      pod.all[i].tail.turn.z = 0.3 - 0.75 * t + 0.1 * Math.sin(own * 9);
    }
    pod.pose();
  };
}

/** Gulls gliding up and down the shore on the wind, hardly beating their wings. */
function glidingGulls(group) {
  const COUNT = 7;
  const gulls = createGulls(group, COUNT, { middle: { x: BEACH.x + 60, y: SEA.level + 14, z: BEACH.z }, reach: 440 });
  return time => {
    for (let i = 0; i < COUNT; i++) {
      const t = time * 0.021 + i / COUNT;
      const a = t * Math.PI * 2;
      const z = BEACH.z + 330 * Math.sin(a) + 24 * Math.sin(a * 5 + i);
      const d = 24 + 34 * Math.cos(a) + 12 * Math.sin(a * 3 + i * 2);
      const along = Math.cos(a) * 330 + 120 * Math.cos(a * 5 + i);
      const across = 34 * Math.sin(a) - 36 * Math.cos(a * 3 + i * 2);
      const y = SEA.level + 13 + 4 * Math.sin(time * 0.17 + i * 1.7) + i * 0.8;
      const bank = 0.22 * Math.sin(time * 0.31 + i * 2.1);
      const work = 0.5 * smoothstep(Math.sin(time * 0.43 + i * 2.6), 0.7, 0.95);
      gulls.fly(i, { x: shoreAt(z) - d, y, z, yaw: Math.atan2(-along, across), size: 1.15, roll: bank }, time, work);
    }
    gulls.pose();
  };
}

export const buildBeachWild = (group, obstacles) => runToEnd(beachWildSlices(group, obstacles));

/** The same, a slice at a time (see core/slices.js). */
export function* beachWildSlices(group, obstacles) {
  const random = createRandom(7601);
  const seals = createSeals(group, obstacles, random);
  yield 'beachwild';
  const waders = createWaders(group, random);
  const crabs = createCrabs(group, random);
  yield 'beachwild';
  const turtle = createTurtle(group);
  const dolphins = createDolphins(group);
  yield 'beachwild';
  const gulls = glidingGulls(group);
  let time = 0;
  /** The turtle, while it is up on the sand: the car stops short of it, as of anyone. */
  const colliders = [];
  function update(dt, player = null) {
    time += dt;
    seals(time, player);
    waders(dt, time, player);
    crabs(dt, time, player);
    const ashore = turtle.update(dt, player);
    colliders.length = 0;
    if (ashore) colliders.push(turtle.collider);
    dolphins(time, player);
    gulls(time);
  }
  update(0);
  return { update, colliders, getState: () => ({ turtle: { ...turtle.state, ...turtle.collider } }) };
}
