// The local train: two railbuses coupled together, the short diesel railcars of the country's branch
// lines, in blue and white. They are a model made in Blender, drawn as one (see rollingstock.js). The train waits at the halt, runs up the line into the
// tunnel, waits out of sight and comes back. It stops short of anything on the
// track, answers the horn, and closes the level crossing while it is near.
import * as THREE from 'three';
import { RAILWAY, LEVEL_CROSSING } from '../world/layout.js';
import { railLevel } from '../world/terrain.js';
import { RAIL_TOP } from '../world/landmarks/railway.js';
import { rollingStock } from './rollingstock.js';

const CAR_LENGTH = 13.4;
const COUPLING = 0.8;
const CARS = 2;
const TRAIN_LENGTH = CARS * CAR_LENGTH + (CARS - 1) * COUPLING;
const AXLES = 4; // from the middle of a car to each axle
const CRUISE = 9;
const ACCELERATION = 0.9;
const BRAKING = 1.1;
/** Where the halt end of the train stops, just short of the buffer stop. */
const AT_HALT = 1.5;
/** Far enough into the tunnel to be out of sight. */
const AWAY = RAILWAY.length + 6;
const WAIT_AT_HALT = 22;
const WAIT_AWAY = 28;
/** How long the crossing warns before the train sets off from the halt. */
const WARNING = 6;

/** One railbus along local Z with a driving cab at each end, standing on the rails at its origin. */
export function railbus() {
  const stock = rollingStock([{ file: 'railbus' }], { radius: 7.6 });
  stock.place(0, new THREE.Matrix4());
  stock.settle(new THREE.Vector3());
  return stock.root;
}

export function createTrain(scene, { onHorn = () => {} } = {}) {
  const stock = rollingStock(Array(CARS).fill({ file: 'railbus' }), { radius: TRAIN_LENGTH / 2 + 1.5 });
  // Where each car is.
  const cars = Array.from({ length: CARS }, () => new THREE.Object3D());
  scene.add(stock.root);

  let phase = 'halt'; // 'halt' | 'out' | 'away' | 'in'
  let timer = 12;
  let head = AT_HALT; // the halt end of the train, in metres along the line
  let speed = 0;
  let hootAt = null;
  const colliders = [];
  const ahead = new THREE.Vector3();
  const middleOf = new THREE.Vector3();

  /** Where along the line the player is, if they are on the track. */
  function playerOnTrack(player) {
    const near = RAILWAY.nearest(player.x, player.z);
    return near.distance < 3.4 ? near.s : null;
  }

  /** Room to stop: up to `limit` metres, less if the player is on the track in front. */
  function roomAhead(player, limit) {
    const s = playerOnTrack(player);
    if (s === null) return limit;
    const gap = phase === 'in' ? head - s : s - (head + TRAIN_LENGTH);
    return gap > -2 && gap < limit + 4 ? Math.max(0, gap - 4) : limit;
  }

  function drive(dt, room) {
    const stopping = Math.sqrt(2 * BRAKING * Math.max(0, room));
    speed = Math.min(speed + ACCELERATION * dt, CRUISE, stopping);
    if (room <= 0.05) speed = 0;
  }

  function place() {
    colliders.length = 0;
    const here = phase !== 'away';
    cars.forEach((car, k) => {
      const middle = head + k * (CAR_LENGTH + COUPLING) + CAR_LENGTH / 2;
      const a = RAILWAY.at(middle - AXLES);
      const b = RAILWAY.at(middle + AXLES);
      const ya = railLevel(middle - AXLES) + RAIL_TOP;
      const yb = railLevel(middle + AXLES) + RAIL_TOP;
      // Past the portal the line runs on straight into the hill.
      const extend = (p, s) => {
        const over = Math.max(0, s - RAILWAY.length);
        return { x: p.x + p.dx * over, z: p.z + p.dz * over };
      };
      const pa = extend(a, middle - AXLES);
      const pb = extend(b, middle + AXLES);
      ahead.set(pb.x - pa.x, yb - ya, pb.z - pa.z);
      car.position.set((pa.x + pb.x) / 2, (ya + yb) / 2, (pa.z + pb.z) / 2);
      car.rotation.set(-Math.atan2(ahead.y, Math.hypot(ahead.x, ahead.z)), Math.atan2(ahead.x, ahead.z), 0, 'YXZ');
      if (!here) return;
      for (let s = middle - CAR_LENGTH / 2 + 1.4; s < middle + CAR_LENGTH / 2; s += 2.1) {
        if (s > RAILWAY.length) break;
        const p = RAILWAY.at(s);
        colliders.push({ x: p.x, z: p.z, radius: 1.55 });
      }
    });
    stock.root.visible = here;
    if (!here) return;
    middleOf.set(0, 0, 0);
    cars.forEach((car, k) => {
      car.updateMatrix();
      stock.place(k, car.matrix);
      // Its wheels stand where they have rolled to along the line, up it or down it.
      stock.roll(k, head);
      middleOf.addScaledVector(car.position, 1 / CARS);
    });
    stock.settle(middleOf);
  }
  place();

  return {
    /** Circles the player's car collides with. */
    colliders,
    /** The train as it is drawn from near. */
    mesh: stock.mesh,
    /** `towed` lists points along the player's trailer, which the train stops for too. */
    update(dt, { player, towed = [] }) {
      const room = () => Math.min(...[player, ...towed].map(p => roomAhead(p, 200)));
      if (phase === 'halt') {
        timer -= dt;
        if (timer <= 0) {
          phase = 'out';
          hootAt = 0;
        }
      } else if (phase === 'out') {
        drive(dt, room());
        head += speed * dt;
        if (head >= AWAY) {
          phase = 'away';
          timer = WAIT_AWAY;
          speed = 0;
        }
      } else if (phase === 'away') {
        timer -= dt;
        if (timer <= 0) {
          phase = 'in';
          speed = CRUISE * 0.7;
          hootAt = 1.5;
        }
      } else {
        drive(dt, Math.min(head - AT_HALT, room()));
        head -= speed * dt;
        if (head - AT_HALT < 0.05) {
          head = AT_HALT;
          phase = 'halt';
          timer = WAIT_AT_HALT;
          speed = 0;
        }
      }
      if (hootAt !== null && (hootAt -= dt) <= 0) {
        hootAt = null;
        onHorn(this.distanceTo(player));
      }
      place();
    },
    /** True while the crossing should warn: just before setting off, and while the train is near it. */
    crossingClosed() {
      const c = LEVEL_CROSSING.s;
      const tail = head + TRAIN_LENGTH;
      if (phase === 'halt') return timer < WARNING && tail < c;
      // The trail crosses at an angle, so it is wider than it looks along the line.
      if (phase === 'out') return head < c + 8;
      if (phase === 'in') return tail > c - 8 && head < c + 75;
      return false;
    },
    /** Distance from a point to the nearest part of the train, or Infinity while it is in the tunnel. */
    distanceTo(point) {
      if (phase === 'away') return Infinity;
      let best = Infinity;
      for (const c of colliders) best = Math.min(best, Math.hypot(c.x - point.x, c.z - point.z));
      return best;
    },
    /** The driver answers a honk with the train's horn. */
    answerHonk(point) {
      if (this.distanceTo(point) < 60 && hootAt === null) hootAt = 0.5;
    },
    getState: () => ({ phase, head: +head.toFixed(1), speed: +speed.toFixed(1) }),
  };
}
