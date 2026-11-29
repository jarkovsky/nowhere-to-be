// The shepherd on the pasture, with his crook, standing at the edge of the flock, and his dog, which
// walks slowly round the sheep (the sheep themselves are a herd: see herds.js) and stops where it
// is when a car comes near. It never runs, and never at the car.
import { FOOTHILLS, FOOTWORK } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder } from '../build.js';
import { person, place, sheepdog } from './footfolk.js';

/** Radius of the dog's round about the flock's middle, and its pace in metres a second. */
const ROUND = 24;
const PACE = 0.9;

export function buildFootFlock(group, obstacles) {
  const { flock } = FOOTWORK;
  // The shepherd, a little way out of the flock towards the road, leaning on a crook and looking in.
  const post = FOOTHILLS.along(0, 1);
  const stand = { x: flock.x + post[0] * 29, z: flock.z + post[1] * 29 };
  const parts = new PartsBuilder({ bevel: 0.04 });
  const toward = Math.atan2(flock.x - stand.x, flock.z - stand.z);
  const base = terrainHeight(stand.x, stand.z);
  place(parts, person({ jacket: '#6b5a3c', trousers: '#4d4a40', hat: '#3a3f3a' }).geometry(), {
    ...stand,
    y: base,
    ry: toward,
  });
  // The crook leans beside him, its hook at the top.
  const side = { x: stand.x + Math.cos(toward) * 0.55, z: stand.z - Math.sin(toward) * 0.55 };
  parts.box(0.06, 1.9, 0.06, '#7a5a3e', { ...side, y: base + 0.95 });
  parts.box(0.2, 0.06, 0.06, '#7a5a3e', {
    x: side.x + Math.cos(toward) * 0.1,
    y: base + 1.9,
    z: side.z - Math.sin(toward) * 0.1,
  });
  group.add(parts.mesh());
  obstacles.push({ ...stand, radius: 0.5 });

  const dog = sheepdog();
  group.add(dog.root);
  const state = { a: 0.6, rest: 0, trot: 0, x: 0, z: 0, heading: 0 };
  const point = a => ({ x: flock.x + Math.cos(a) * ROUND, z: flock.z + Math.sin(a) * ROUND });

  const tool = {
    getState: () => ({ ...state }),
    update(dt, player = null) {
      const here = point(state.a);
      const car = player ? Math.hypot(player.x - here.x, player.z - here.z) : Infinity;
      // The dog stops while a car is within twenty metres, and rests a while now and then.
      const waiting = car < 20;
      if (state.rest > 0) state.rest -= dt;
      else if (!waiting) {
        state.a += (PACE * dt) / ROUND;
        state.trot += dt * 5;
        if (Math.sin(state.a * 3.7) > 0.992) state.rest = 6;
      }
      const spot = point(state.a);
      const ahead = point(state.a + 0.05);
      const heading = Math.atan2(-(ahead.x - spot.x), -(ahead.z - spot.z));
      state.heading +=
        Math.atan2(Math.sin(heading - state.heading), Math.cos(heading - state.heading)) * Math.min(1, dt * 4);
      Object.assign(state, spot);
      dog.root.position.set(spot.x, terrainHeight(spot.x, spot.z), spot.z);
      dog.root.rotation.y = state.heading;
      dog.trot(state.trot, waiting || state.rest > 0 ? 0 : 1.4);
    },
  };
  // The dog is put on its round now, so the landmark's reach is where it stands.
  tool.update(0.001);
  return tool;
}
