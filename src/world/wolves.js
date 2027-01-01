// A small pack of wolves that roams the snowy slopes below the summit. They keep
// their distance: when a car comes close they stop and watch it, then move on.
// After dark, or when you sound the horn nearby, they sit back and howl.
import * as THREE from 'three';
import { angleDelta, createRandom } from '../core/math.js';
import { WOLF_ROUTE } from './layout.js';
import { animalKit, createFlock } from './animals.js';

const TROT = 2.2;
const SPACING = 3.4;
const HOWL = 3.4;

export function createWolves(scene, { onCall = () => {} } = {}) {
  const random = createRandom(5150);
  // The pack is drawn from the wolf's model (see animals.js).
  const flock = createFlock(scene, animalKit('wolf'), 3, { seed: 5151 });
  const pack = [1, 0.88, 0.8].map(scale => ({ look: 0, drawn: { scale } }));
  let s = 0; // how far the leader has trotted round the loop
  let watching = 0; // seconds left standing to watch a car
  let howling = 0;
  let nextHowl = 12;
  let time = 0;
  const leader = new THREE.Vector3();

  function howl() {
    if (howling > 0) return;
    howling = HOWL;
    onCall('howl', leader.x, leader.z);
  }

  return {
    getState: () => ({ x: leader.x, z: leader.z, s, watching: watching > 0, howling: howling > 0 }),
    hearHorn(x, z) {
      if (Math.hypot(x - leader.x, z - leader.z) < 70) howl();
    },
    update(dt, player, night) {
      time += dt;
      const front = WOLF_ROUTE.at(s);
      leader.set(front.x, 0, front.z);
      const distance = Math.hypot(player.x - leader.x, player.z - leader.z);
      const visible = distance < 260;
      if (howling > 0) howling = Math.max(0, howling - dt);
      if (distance < 30) watching = 3;
      else watching = Math.max(0, watching - dt);
      // After dark they howl now and then, if anyone is near enough to hear.
      if (night > 0.6 && distance < 150 && (nextHowl -= dt) <= 0) {
        howl();
        nextHowl = 22 + random() * 18;
      }
      const moving = watching === 0 && howling === 0;
      if (moving) s = WOLF_ROUTE.wrap(s + TROT * dt);
      if (!visible) return flock.hide();

      flock.begin(player);
      pack.forEach((member, i) => {
        const p = WOLF_ROUTE.offset(s - i * SPACING, (i % 2 ? 1 : -1) * 0.8 * Math.min(1, i));
        const facing = Math.atan2(-p.dz, p.dx);
        // Sitting back to howl, or turning to watch the car.
        const sit = howling > 0 ? Math.min(1, (HOWL - howling) * 3, howling * 2) : 0;
        const look = watching > 0 ? angleDelta(facing, Math.atan2(-(player.z - p.z), player.x - p.x)) : 0;
        member.look += (Math.max(-1.1, Math.min(1.1, look)) - member.look) * Math.min(1, dt * 4);
        // The model trots for itself, on its own feet; it is told when to sit back and where to look.
        const drawn = Object.assign(member.drawn, {
          x: p.x,
          z: p.z,
          heading: facing,
          sit,
          nod: -sit * 0.6,
          look: member.look,
        });
        flock.place(i, drawn, dt);
      });
      flock.end();
    },
  };
}
