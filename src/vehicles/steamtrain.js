// The foothills' steam train: a small tank engine, three four-wheel coaches and a brake van. It
// runs the loop of the branch line at a walking-pace-and-a-bit, slows for the station, waits there,
// whistles before each tunnel and each level crossing, and stops short of anything on the line. It
// is solid, closes the crossings while it is near, and puffs steam from its chimney in time with its
// speed. The vehicles are models made in Blender, drawn as one mesh and one for their glass (see
// rollingstock.js), its wheels and rods turning. The steam is another mesh.
import * as THREE from 'three';
import { FOOTHILLS } from '../world/layout.js';
import { footRailLevel } from '../world/terrain.js';
import { RAIL_TOP } from '../world/landmarks/railway.js';
import { puffGeometry, smokeMaterial } from '../world/flames.js';
import { rollingStock } from './rollingstock.js';

const { railway, station, crossings, tunnels } = FOOTHILLS;
const LOOP = railway.length;

const CRUISE = 9;
const ACCELERATION = 0.6;
const BRAKING = 0.7;
const HARD_BRAKING = 1.1;
const COUPLING = 0.7;
const AXLE = 2.2;
/** Where the engine's front stops at the station: its train alongside the platform. */
export const STOP_AT = station.to - 8;
const DWELL = 20;
const WARNING = 95;
/** The warning goes on until the last coach is this far past the crossing. */
const CLEARING = 8;
/** How far before a crossing or a tunnel the engine whistles. */
const WHISTLES = [...crossings.map(crossing => crossing.s - 85), tunnels[0].from - 130, tunnels[1].from - 45];

/** The vehicles from the front back: the engine, three coaches and the brake van, with their lengths and what some are painted. */
const VEHICLES = [
  { file: 'steamengine', length: 7.6 },
  { file: 'branchcoach', length: 7.6, color: '#a2402e' },
  { file: 'branchcoach', length: 7.6, color: '#3f6e4a' },
  { file: 'branchcoach', length: 7.6, color: '#a2402e' },
  { file: 'brakevan', length: 5.8, color: '#7d5a41' },
];
/** How far behind the engine's front each vehicle's front is. */
const OFFSETS = VEHICLES.map((_, i) => VEHICLES.slice(0, i).reduce((sum, v) => sum + v.length + COUPLING, 0));
export const TRAIN_LENGTH = OFFSETS[OFFSETS.length - 1] + VEHICLES[VEHICLES.length - 1].length;

const wrap = s => ((s % LOOP) + LOOP) % LOOP;
/** The signed distance from `from` to `to` along the loop, in -LOOP/2 to LOOP/2. */
const between = (to, from) => wrap(to - from + LOOP / 2) - LOOP / 2;
const insideHill = s =>
  (s > tunnels[0].from + 1 && s < tunnels[0].to - 1) || (s > tunnels[1].from + 1 && s < tunnels[1].to - 1);

/** The pace the line allows at `s`: a little slower on the steeper climb to the viaduct. */
function limitAt(s) {
  const grade = (footRailLevel(s + 20) - footRailLevel(s)) / 20;
  return Math.max(7, CRUISE - 100 * Math.max(0, grade - 0.012));
}

/**
 * The train as it is drawn. `mesh` is in the scene, `chimney` is where the
 * steam comes out, in the engine's own frame, and `pose(matrices, rolled, glow)` sets every vehicle down,
 * its wheels as they are after rolling `rolled` metres, its lamps `glow` times as bright as by day.
 */
function drawTrain(scene) {
  const stock = rollingStock(VEHICLES, { radius: TRAIN_LENGTH / 2 + 2 });
  stock.root.name = 'steam-train';
  scene.add(stock.root);
  const chimney = stock.vehicles[0].file.node('chimney').modelPosition;
  const [front, back, middle] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  return {
    mesh: stock.mesh,
    chimney: new THREE.Vector3(-chimney.x, chimney.y + 0.15, -chimney.z),
    pose(matrices, rolled, glow) {
      matrices.forEach((matrix, i) => {
        stock.place(i, matrix);
        stock.roll(i, rolled);
      });
      stock.light(glow);
      front.setFromMatrixPosition(matrices[0]);
      back.setFromMatrixPosition(matrices.at(-1));
      stock.settle(middle.addVectors(front, back).multiplyScalar(0.5));
    },
  };
}

export function createSteamTrain(scene, { onWhistle = () => {} } = {}) {
  const drawing = drawTrain(scene);

  // The steam: soft puffs that rise and drift, swell and then shrink away.
  const PUFFS = 24;
  const steamMaterial = smokeMaterial('#fbfbf6', 0.8);
  steamMaterial.emissive.set('#a4a49e');
  const steam = new THREE.InstancedMesh(puffGeometry(1), steamMaterial, PUFFS);
  steam.frustumCulled = false;
  steam.castShadow = false;
  steam.receiveShadow = false;
  scene.add(steam);
  const puffs = Array.from({ length: PUFFS }, () => ({ age: 1, life: 1, x: 0, y: 0, z: 0, size: 0, rise: 0 }));
  const dummy = new THREE.Object3D();
  let nextPuff = 0;
  let sinceLastPuff = 0;
  let cloud = 0;
  let idleFor = 0;

  let front = STOP_AT;
  let speed = 0;
  let phase = 'dwell'; // 'dwell' | 'run'
  let timer = 10;
  let sinceDeparture = 0;
  /** How far it has rolled, in metres, and how much brighter than by day its lamps are. */
  let rolled = 0;
  let glow = 1;
  const colliders = [];
  const euler = new THREE.Euler();
  const quaternion = new THREE.Quaternion();
  const chimney = new THREE.Vector3();
  const carMatrices = VEHICLES.map(() => new THREE.Matrix4());

  /** Where the player (or something they tow) is along the line, if on it. */
  const onTheLine = point => {
    if (!railway.isNear(point.x, point.z, 3.6)) return null;
    const near = railway.nearest(point.x, point.z);
    return near.distance < 3.4 ? near.s : null;
  };

  /** The pace that leaves room to stop short of the nearest thing on the line ahead, or Infinity. */
  function roomPace(points) {
    let pace = Infinity;
    for (const point of points) {
      const s = onTheLine(point);
      if (s === null) continue;
      const gap = between(s, front);
      if (gap > -2 && gap < 150) pace = Math.min(pace, Math.sqrt(2 * HARD_BRAKING * Math.max(0, gap - 6)));
    }
    return pace;
  }

  function targetPace(points) {
    let target = limitAt(front);
    // Braking for the station, once it has been round the loop since it last stood there.
    const toStop = between(STOP_AT, front);
    if (sinceDeparture > 20 && toStop > -1.5 && toStop < 160) {
      target = Math.min(target, Math.sqrt(2 * BRAKING * Math.max(0, toStop - 0.1)));
    }
    return Math.min(target, roomPace(points));
  }

  function place() {
    colliders.length = 0;
    VEHICLES.forEach((vehicle, k) => {
      const middle = front - OFFSETS[k] - vehicle.length / 2;
      const [a, b] = [railway.at(middle - AXLE), railway.at(middle + AXLE)];
      const [ya, yb] = [footRailLevel(middle - AXLE) + RAIL_TOP, footRailLevel(middle + AXLE) + RAIL_TOP];
      const ahead = new THREE.Vector3(b.x - a.x, yb - ya, b.z - a.z);
      euler.set(-Math.atan2(ahead.y, Math.hypot(ahead.x, ahead.z)), Math.atan2(ahead.x, ahead.z), 0, 'YXZ');
      quaternion.setFromEuler(euler);
      carMatrices[k].compose(
        new THREE.Vector3((a.x + b.x) / 2, (ya + yb) / 2, (a.z + b.z) / 2),
        quaternion,
        new THREE.Vector3(1, 1, 1),
      );
      for (let s = middle - vehicle.length / 2 + 1.4; s < middle + vehicle.length / 2; s += 2.1) {
        if (insideHill(wrap(s))) continue;
        const p = railway.at(s);
        colliders.push({ x: p.x, z: p.z, radius: 1.55 });
      }
    });
  }

  /** Sets every piece where it is now: the vehicles, the engine's wheels turning, the rods going round. */
  const pose = () => drawing.pose(carMatrices, rolled, glow);

  function emit(size, rise) {
    const puff = puffs[nextPuff];
    nextPuff = (nextPuff + 1) % PUFFS;
    chimney.copy(drawing.chimney).applyMatrix4(carMatrices[0]);
    Object.assign(puff, { age: 0, life: 2.4 + size, x: chimney.x, y: chimney.y, z: chimney.z, size, rise });
  }

  function steamStep(dt, drawn) {
    const travelled = speed * dt;
    // A puff for every turn of the driving wheels, bigger and more of them while it pulls away.
    sinceLastPuff += travelled;
    if (cloud > 0) {
      cloud -= dt;
      idleFor += dt;
      if (idleFor > 0.3) {
        idleFor = 0;
        emit(0.9, 1.5);
      }
    } else if (speed > 0.3 && sinceLastPuff > 2.4) {
      sinceLastPuff = 0;
      emit(0.6 + Math.min(0.2, speed * 0.02), 0.8);
    } else if (speed <= 0.3) {
      idleFor += dt;
      if (idleFor > 2.2) {
        idleFor = 0;
        emit(0.3, 0.7);
      }
    }
    for (const puff of puffs) puff.age += dt;
    if (!drawn) return;
    puffs.forEach((puff, i) => {
      const u = Math.min(1, puff.age / puff.life);
      const swell = (0.5 + 1.3 * u) * Math.min(1, (1 - u) * 3);
      dummy.position.set(puff.x + 0.9 * puff.age, puff.y + puff.rise * puff.age, puff.z - 0.45 * puff.age);
      dummy.scale.setScalar(u >= 1 ? 0 : puff.size * swell);
      dummy.rotation.set(i, i * 2, 0);
      dummy.updateMatrix();
      steam.setMatrixAt(i, dummy.matrix);
    });
    steam.instanceMatrix.needsUpdate = true;
    // Nothing is drawn while no puff is alive.
    steam.count = puffs.some(puff => puff.age < puff.life) ? PUFFS : 0;
  }

  place();
  pose();
  // The puffs wait at the chimney, out of sight, until the first is let out.
  chimney.copy(drawing.chimney).applyMatrix4(carMatrices[0]);
  for (const puff of puffs) Object.assign(puff, { x: chimney.x, y: chimney.y, z: chimney.z });
  steamStep(0, true);

  const train = {
    /** Circles the player's car collides with. */
    colliders,
    mesh: drawing.mesh,
    length: TRAIN_LENGTH,
    /** `drawn` is whether it can be seen, which is all that moving its pieces costs. */
    update(dt, { player = null, towed = [], drawn = true, night = 0 } = {}) {
      const before = front;
      if (phase === 'dwell') {
        timer -= dt;
        speed = 0;
        if (timer <= 0) {
          phase = 'run';
          sinceDeparture = 0;
          cloud = 5;
          onWhistle(player ? this.distanceTo(player) : Infinity);
        }
      } else {
        const target = targetPace(player ? [player, ...towed] : towed);
        speed =
          speed < target ? Math.min(target, speed + ACCELERATION * dt) : Math.max(target, speed - HARD_BRAKING * dt);
        front += speed * dt;
        sinceDeparture += dt;
        const toStop = between(STOP_AT, front);
        if (sinceDeparture > 20 && toStop < 0.4 && toStop > -1.5 && speed < 0.8) {
          phase = 'dwell';
          timer = DWELL;
          speed = 0;
        }
      }
      front = wrap(front);
      for (const trigger of WHISTLES) {
        const passed = between(trigger, before);
        if (passed > 0 && passed <= between(front, before) + 1e-9)
          onWhistle(player ? this.distanceTo(player) : Infinity);
      }
      rolled += speed * dt;
      place();
      if (drawn) {
        // Quantised, so the lamps' colours are only worked out again when the light has really changed.
        glow = 1 + Math.round(night * 8) * 0.375;
        pose();
        // The steam is as pale as the sky lets it be: not glowing in the dark.
        steamMaterial.emissiveIntensity = 1 - night * 0.9;
      }
      steamStep(dt, drawn);
    },
    /** Puts the engine's front `s` metres along the line, running at `pace`: for the tests and the probes. */
    moveTo(s, pace = 0) {
      front = wrap(s);
      speed = pace;
      phase = 'run';
      sinceDeparture = 0;
      place();
      pose();
    },
    /** True while crossing `k` should warn: from a good while before the engine reaches it until the last coach is clear of it. */
    crossingClosed(k) {
      const gap = between(front, crossings[k].s);
      return gap > -WARNING && gap < TRAIN_LENGTH + CLEARING;
    },
    /** True while the station's signal is off: the train may go. */
    signalClear: () => (phase === 'dwell' && timer < 4) || (phase === 'run' && sinceDeparture < 22),
    /** Distance from a point to the nearest part of the train, or Infinity while it is all inside a hill. */
    distanceTo(point) {
      let best = Infinity;
      for (const c of colliders) best = Math.min(best, Math.hypot(c.x - point.x, c.z - point.z));
      return best;
    },
    /** The driver answers a honk nearby with the whistle. */
    answerHonk(point) {
      if (this.distanceTo(point) < 60 && speed < 0.3 && phase === 'dwell' && timer > 2)
        onWhistle(this.distanceTo(point));
    },
    /** Where the engine's chimney is and where along the line its front is, for the tests and the probes. */
    getState: () => ({ phase, front: +front.toFixed(1), speed: +speed.toFixed(2), timer: +timer.toFixed(1) }),
  };
  return train;
}
