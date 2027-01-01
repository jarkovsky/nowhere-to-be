// Long-legged birds: storks and herons. Each is a model made in Blender whose pieces turn on each other: it
// stands on its legs and turns its head, a stork throws its head back and clatters, a heron strikes at a fish,
// and both open their wings to fly, a heron with its neck folded back and a stork with its neck held out. All
// that are kept together are one mesh (see landmarks/rainforest-troupe.js).
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/math.js';
import { addModel, createTroupe } from './landmarks/rainforest-troupe.js';
import { GONE, SIDES } from './creatures.js';
import { terrainHeight } from './terrain.js';

/** How high up a bird its origin is here, in metres at its model's size: the middle of its body, which it turns about. */
export const BODY_HEIGHT = 1;
/** How far its body tips forward to lie level in the air, from how it leans as it stands. */
const LEVEL = 0.34;
/** How far its legs swing back to trail behind it. */
const TRAIL = 1.2;
/**
 * `count` birds of the model `name` in `scene`, drawn together within `reach` metres of `middle` ({ x, y, z }).
 * `tucks` says that they fly with their necks folded, as herons do. Gives back:
 *
 *   birds[i].stand({ x, y, z, yaw, size, look, dip, clatter })   on its feet at (x, y, z): `look` turns its head,
 *       `dip` is how far down its bill is, 0 to 1, and `clatter` how far its head is thrown back, its bill rattling
 *   birds[i].fly({ x, y, z, yaw, size, pitch, roll, flap, tip, out })   its body at (x, y, z), its wings raised by
 *       `flap` and their outer halves by `tip` more; `out` is how far it has stretched out to fly, from 0 to 1
 *   birds[i].hide()
 *   show(on), pose()   whether any is drawn, and what puts them where they were told to be, once a frame
 */
export function createWaders(scene, name, { count = 1, middle, reach, tucks = false }) {
  const group = new THREE.Group();
  group.name = name;
  const troupe = createTroupe(group, middle);
  const birds = Array.from({ length: count }, () => {
    const pieces = addModel(troupe, name, null, { turn: -Math.PI / 2, high: BODY_HEIGHT });
    const { body, neck, crook, head, jaw, fold } = pieces;
    const legs = SIDES.map(([side]) => pieces[`leg.${side}`]);
    const wings = SIDES.map(([side, way]) => ({ wing: pieces[`wing.${side}`], hand: pieces[`hand.${side}`], way }));
    const put = (x, y, z, size) => {
      body.at.set(x - middle.x, y - middle.y, z - middle.z);
      body.size.setScalar(size);
    };
    return {
      stand({ x, y, z, yaw, size = 1, look = 0, dip = 0, clatter = 0, time = 0 }) {
        put(x, y + BODY_HEIGHT * size, z, size);
        // Down on its long neck, the bill following it into the water, while its body only tips a little; or up
        // and over, until the bill points back along it.
        const calm = (1 - dip) * (1 - clatter);
        body.turn.set(0, yaw, -0.12 * dip);
        neck.turn.set(0, look * 0.3 * calm, -1.1 * dip + 0.3 * clatter);
        crook.turn.set(0, look * 0.3 * calm, -1.3 * dip + 0.9 * clatter);
        head.turn.set(0, look * 0.5 * calm, 1.35 * dip + 1.15 * clatter);
        jaw?.turn.set(0, 0, clatter > 0.6 ? -0.2 * Math.abs(Math.sin(time * 26)) : 0);
        for (const leg of legs) leg.turn.set(0, 0, 0.12 * dip);
        fold.size.setScalar(1);
        for (const { wing } of wings) wing.size.setScalar(GONE);
      },
      fly({ x, y, z, yaw, size = 1, pitch = 0, roll = 0, flap = 0, tip = 0, out = 1 }) {
        put(x, y, z, size);
        const lie = lerp(0, LEVEL, out);
        body.turn.set(roll, yaw, pitch - lie);
        for (const leg of legs) leg.turn.set(0, 0, -TRAIL * out);
        // Folded back on its shoulders, or straight out before it, its bill level either way.
        const [low, high, nose] = tucks ? [-0.75, 1.72, 0.1] : [-0.5, -1.05, 0.3];
        neck.turn.set(0, 0, low * out);
        crook.turn.set(0, 0, high * out);
        head.turn.set(0, 0, (LEVEL + nose - low - high) * out);
        jaw?.turn.set(0, 0, 0);
        const open = Math.max(GONE, smoothstep(out, 0, 0.5));
        fold.size.setScalar(open > 0.5 ? GONE : 1);
        for (const { wing, hand, way } of wings) {
          wing.size.setScalar(open);
          wing.turn.set(way * flap, 0, 0);
          hand.turn.set(way * tip, 0, 0);
        }
      },
      hide() {
        body.size.setScalar(GONE);
      },
    };
  });
  const mesh = troupe.done(reach);
  mesh.visible = false;
  scene.add(group);
  return {
    birds,
    show: on => (mesh.visible = on),
    pose: () => troupe.pose(),
  };
}

/** The beat of a bird's wings, `hard` from 0 (gliding) to 1, as what `fly` is given: the outer half follows the inner. */
export function wingbeat(beat, hard) {
  return { flap: 0.12 + Math.sin(beat) * 0.55 * hard, tip: -0.06 + Math.sin(beat - 0.9) * 0.42 * hard };
}

/** How long a heron takes to strike at a fish and come up again, in seconds. */
const STRIKE = 0.9;
/** How quickly it goes from standing to flying and back, in seconds. */
const STRETCH = 0.7;

/**
 * A bird of the model `name` standing still in the shallows at one of its `perches` ({ x, z, yaw }, the second the one it
 * starts at), looking about and now and then striking at a fish. When the car comes within `shy` metres it lifts off with
 * slow wingbeats and lands on the perch furthest from it, going over `arc` metres high. It never flies lower than
 * `floor`, the level of the water, and stands on what `ground` gives for a perch. `tucks` is as createWaders has it.
 */
function createFisher(
  scene,
  name,
  perches,
  { floor = -Infinity, shy = 25, arc = 2.8, tucks = false, ground = ({ x, z }) => terrainHeight(x, z) },
) {
  const SIZE = 1;
  const SEEN = 240;
  const middle = { x: 0, y: 0, z: 0 };
  for (const perch of perches) {
    middle.x += perch.x / perches.length;
    middle.y += ground(perch) / perches.length;
    middle.z += perch.z / perches.length;
  }
  const reach = 8 + Math.max(0, ...perches.map(({ x, z }) => Math.hypot(x - middle.x, z - middle.z)));
  const flock = createWaders(scene, name, { middle, reach, tucks });
  const [bird] = flock.birds;
  const state = { at: Math.min(1, perches.length - 1), flight: null, cool: 0, time: 0, strike: -1, nextStrike: 6 };
  const position = new THREE.Vector3();

  function lift(player) {
    // Along the water, away from the car: the perch furthest from it.
    let best = -1;
    let far = 0;
    perches.forEach((perch, i) => {
      const d = Math.hypot(perch.x - player.x, perch.z - player.z);
      if (i !== state.at && d > far) [best, far] = [i, d];
    });
    if (best < 0) return;
    const [from, to] = [perches[state.at], perches[best]];
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    state.flight = { from, to, t: 0, duration: Math.max(5, length / 4.5), next: best };
  }

  function fly(dt) {
    const { flight } = state;
    flight.t += dt / flight.duration;
    const t = Math.min(1, flight.t);
    const along = t * t * (3 - 2 * t);
    const x = lerp(flight.from.x, flight.to.x, along);
    const z = lerp(flight.from.z, flight.to.z, along);
    const stretch = STRETCH / flight.duration;
    const out = smoothstep(t, 0, stretch) * (1 - smoothstep(t, 1 - stretch, 1));
    // From the height it stands at and back to it, and clear of whatever water lies between.
    const low = lerp(ground(flight.from), ground(flight.to), along);
    const y = lerp(low, Math.max(floor, low), out) + BODY_HEIGHT * SIZE + Math.sin(t * Math.PI) * arc;
    const way = Math.atan2(-(flight.to.z - flight.from.z), flight.to.x - flight.from.x);
    // Turning into its flight as it lifts, and to face the water as it lands.
    const yaw =
      t < 0.5
        ? turnTo(flight.from.yaw, way, smoothstep(t, 0, 0.12))
        : turnTo(way, flight.to.yaw, smoothstep(t, 0.9, 1));
    // Nose up as it rises and again as it lands.
    const pitch = (0.25 * Math.cos(t * Math.PI * 2) * (t > 0.5 ? 1.2 : 1) + 0.05) * out;
    const hard = 1 - 0.75 * smoothstep(t, 0.55, 0.7) * (1 - smoothstep(t, 0.8, 0.9));
    bird.fly({ x, y, z, yaw, size: SIZE, pitch, out, ...wingbeat(state.time * 8, hard) });
    position.set(x, y, z);
    if (flight.t >= 1) Object.assign(state, { at: flight.next, flight: null, cool: 12 });
  }

  function stand(dt) {
    const here = perches[state.at];
    state.nextStrike -= dt;
    if (state.nextStrike <= 0 && state.strike < 0) state.strike = 0;
    let dip = 0;
    if (state.strike >= 0) {
      state.strike += dt / STRIKE;
      // Down in a flash, a moment under, and up again slowly.
      dip = smoothstep(state.strike, 0, 0.22) * (1 - smoothstep(state.strike, 0.45, 1));
      if (state.strike >= 1) Object.assign(state, { strike: -1, nextStrike: 9 + ((state.time * 13) % 9) });
    }
    const { x, z } = here;
    const y = ground(here);
    // It hardly moves but for its head, which it holds one way for a while and then another.
    const look = clamp(Math.sin(state.time * 0.33) * 2.2, -1, 1) * 0.9;
    bird.stand({ x, y, z, yaw: here.yaw + Math.sin(state.time * 0.17) * 0.25, size: SIZE, look, dip });
    position.set(x, y, z);
  }

  return {
    hearHorn(x, z) {
      const here = perches[state.at];
      if (here && !state.flight && Math.hypot(x - here.x, z - here.z) < 60) lift({ x, z });
    },
    update(dt, player) {
      const shown = perches.length > 0 && Math.hypot(player.x - middle.x, player.z - middle.z) < SEEN;
      flock.show(shown);
      if (!shown) return;
      state.time += dt;
      state.cool = Math.max(0, state.cool - dt);
      if (!state.flight) {
        const here = perches[state.at];
        const gap = Math.hypot(player.x - here.x, player.z - here.z);
        if (state.cool === 0 && gap < shy && (Math.abs(player.speed ?? 0) > 0.8 || gap < 9)) lift(player);
      }
      if (state.flight) fly(dt);
      else stand(dt);
      flock.pose();
    },
    getState: () => ({ flying: !!state.flight, perch: state.at, position: position.clone() }),
  };
}

/** The heading `part` of the way from `from` to `to`, the short way round. */
function turnTo(from, to, part) {
  return from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * part;
}

/** A grey heron, as above, which flies with its neck folded back. */
export const createHeron = (scene, perches, options = {}) =>
  createFisher(scene, 'greyheron', perches, { tucks: true, ...options });

/** A black stork, as above, which flies with its neck held out and keeps further from a car. */
export const createBlackStork = (scene, perches, options = {}) =>
  createFisher(scene, 'blackstork', perches, { shy: 30, arc: 5, ...options });
