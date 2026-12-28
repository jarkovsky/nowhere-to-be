// The gorge's animals, each by the reservoir or on the crags above it, and each moving off calmly
// before a car could come near: two beavers swimming slow ovals off their lodge at the head of the
// north arm from dusk to dawn, which dive when a car stops by; a grey heron in the shallows at the
// head of the west arm, which lifts off and lands further along the shore; a kingfisher on a dead
// branch over the water below the castle's ridge, which darts low along the shore to another
// branch and back; a pair of swans and their cygnets out on the main valley, clear of the dinghy,
// which drift off from a car; cormorants on a dead tree standing in the water by the bend, two of
// them drying their wings, one now and then going down to fish; a small flock of mouflon on the
// crags above the far shore, which trot off uphill from a car; and a white-tailed eagle circling
// high over the confluence. Built like the others (see critters.js), from blocks with their edges
// bevelled, but for the mouflon, which are the herds' (see herds.js).
import * as THREE from 'three';
import { ANIMAL_BEVEL, PartsBuilder } from './build.js';
import { GORGE } from './layout.js';
import { terrainHeight } from './terrain.js';
import { angleDelta, clamp, createRandom, damp, lerp, segmentDistance, smoothstep } from '../core/math.js';
import { beaverSwimming, critterMaterial, heronFlying, heronStanding, heronWing, swan } from './critterparts.js';
import { KINDS, modelledHerd } from './herds.js';
import { eagle } from './wildlife.js';

/** A kind further than this from the player isn't moved or drawn; the eagle, high and large, is seen from further. */
const DRAW_DISTANCE = 240;
const EAGLE_SEEN = 700;

const parts = () => new PartsBuilder({ bevel: ANIMAL_BEVEL });
const { level } = GORGE;
/** The road and every track: the mouflon keep off them, and the birds' branches stand back from them. */
const WAYS = [GORGE.road, ...Object.values(GORGE.tracks)];
const byWay = (x, z, reach) => WAYS.some(way => way.isNear(x, z, reach));
/** How far a point is from the chain ferry's line across the west arm, landing to landing. */
const fromFerry = (x, z) => {
  const { north, south } = GORGE.ferry;
  return segmentDistance(x, z, north.x, north.z, south.x, south.z).distance;
};

function makeMesh(group, name, geometry, count) {
  const mesh = count
    ? new THREE.InstancedMesh(geometry, critterMaterial(geometry), count)
    : new THREE.Mesh(geometry, critterMaterial(geometry));
  mesh.name = name;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.visible = false;
  group.add(mesh);
  return mesh;
}

/** Puts a mesh at (x, y, z), turned `yaw` about the vertical (a model faces +X), tipped `pitch`, `scale` times as big. */
function setObject(object, x, y, z, yaw, scale = 1, pitch = 0, roll = 0) {
  object.position.set(x, y, z);
  object.rotation.set(roll, yaw, pitch, 'YXZ');
  object.scale.setScalar(scale);
}

const dummy = new THREE.Object3D();
dummy.rotation.order = 'YXZ';
function setInstance(mesh, i, x, y, z, yaw, scale = 1, pitch = 0, roll = 0) {
  dummy.position.set(x, y, z);
  dummy.rotation.set(roll, yaw, pitch);
  dummy.scale.setScalar(scale);
  dummy.updateMatrix();
  mesh.setMatrixAt(i, dummy.matrix);
}

/** Marks an instanced mesh's matrices as changed, and the sphere it is culled by as wherever they now are. */
function moved(mesh) {
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}

const wingRoot = new THREE.Object3D();
wingRoot.rotation.order = 'YXZ';
const wingHinge = new THREE.Object3D();
wingRoot.add(wingHinge);
/** Puts the two wings of `wings` on a flying body: hinged `hinge` metres to either side of its middle and `up` above it, raised `flap`. */
function setWings(wings, x, y, z, yaw, pitch, scale, flap, hinge, up) {
  wingRoot.position.set(x, y, z);
  wingRoot.rotation.set(0, yaw, pitch);
  wingRoot.scale.setScalar(scale);
  for (const side of [-1, 1]) {
    wingHinge.position.set(0, up, side * hinge);
    wingHinge.rotation.set(side > 0 ? flap : Math.PI - flap, 0, 0);
    wingRoot.updateMatrixWorld(true);
    wings.setMatrixAt(side > 0 ? 1 : 0, wingHinge.matrixWorld);
  }
  moved(wings);
}

const near = (player, place, range = DRAW_DISTANCE) => Math.hypot(player.x - place.x, player.z - place.z) < range;
/** The yaw that faces a model (built facing +X) from (x, z) towards (tx, tz). */
const facing = (x, z, tx, tz) => Math.atan2(-(tz - z), tx - x);
const moving = player => Math.abs(player.speed ?? 0) > 1;

/** The way out over the water from a point on or by the shore, as a unit (x, z). */
function towardsWater(x, z) {
  const gx = GORGE.waterOut(x + 1, z) - GORGE.waterOut(x - 1, z);
  const gz = GORGE.waterOut(x, z + 1) - GORGE.waterOut(x, z - 1);
  const length = Math.hypot(gx, gz) || 1;
  return { x: -gx / length, z: -gz / length };
}

/** Points in rings round (x, z), `step` metres apart, nearest first, out to `reach`. */
function* rings(x, z, reach, step = 1, from = 0) {
  for (let r = from; r <= reach; r += step) {
    const count = Math.max(1, Math.round((2 * Math.PI * r) / step));
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2;
      yield { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, r };
    }
  }
}

/** Which way the reservoir's arm runs at (x, z), as a unit (ux, uz): from the line of discs its shore is drawn round. */
function armAlong(x, z) {
  const discs = GORGE.shoreDiscs;
  let k = 0;
  let best = Infinity;
  discs.forEach((disc, i) => {
    const gap = (disc.x - x) ** 2 + (disc.z - z) ** 2;
    if (gap < best) [k, best] = [i, gap];
  });
  const here = discs[k];
  // Only the next discs along the same arm: the first of one arm follows the last of the other.
  const along = i => (discs[i] && Math.hypot(discs[i].x - here.x, discs[i].z - here.z) < 12 ? discs[i] : here);
  const [p, q] = [along(k - 2), along(k + 2)];
  const length = Math.hypot(q.x - p.x, q.z - p.z) || 1;
  return { ux: (q.x - p.x) / length, uz: (q.z - p.z) / length };
}

/** The point `t` radians round an oval about (x, z), `a` metres along (ux, uz) and `b` across, with the yaw of the way round it. */
function ovalAt({ x, z, ux, uz, a, b }, t) {
  const [c, s] = [Math.cos(t), Math.sin(t)];
  const dx = -ux * a * s - uz * b * c;
  const dz = -uz * a * s + ux * b * c;
  return { x: x + ux * a * c - uz * b * s, z: z + uz * a * c + ux * b * s, yaw: Math.atan2(-dz, dx) };
}

/** True if every point round `oval` passes `fits`. */
function ovalFits(oval, fits, count = 20) {
  for (let k = 0; k < count; k++) if (!fits(ovalAt(oval, (k / count) * Math.PI * 2))) return false;
  return true;
}

/**
 * The biggest of `sizes` (each the half-length of an oval, `ratio` times that across it, lying
 * along the arm) that fits somewhere within `reach` of (x, z), at the nearest place it fits; null
 * if none does. `fits` says whether a point round it may be there.
 */
function findOval(x, z, { reach, sizes, ratio, fits, step = 2 }) {
  for (const a of sizes) {
    for (const centre of rings(x, z, reach, step)) {
      // Most places are turned away by their middle alone.
      if (!fits(centre) || GORGE.waterOut(centre.x, centre.z) > -a * ratio) continue;
      const oval = { x: centre.x, z: centre.z, ...armAlong(centre.x, centre.z), a, b: a * ratio };
      if (ovalFits(oval, fits)) return oval;
    }
  }
  return null;
}

// The kingfisher's colours.
const KF_BLUE = '#2f84b2';
const KF_DARK = '#255f86';
const KF_ORANGE = '#d4762f';
const KF_WHITE = '#eee7d6';
const KF_BILL = '#262220';

/** A kingfisher perched, about a hand long: blue above, orange below and on its cheeks, a white throat and a long dark bill. */
function kingfisherSitting() {
  return parts()
    .box(0.09, 0.08, 0.075, KF_BLUE, { x: -0.005, y: 0.07, rz: 0.35 })
    .box(0.06, 0.07, 0.078, KF_ORANGE, { x: 0.02, y: 0.055 })
    .box(0.065, 0.06, 0.065, KF_BLUE, { x: 0.03, y: 0.125 })
    .box(0.03, 0.022, 0.068, KF_ORANGE, { x: 0.04, y: 0.115 })
    .box(0.02, 0.02, 0.04, KF_WHITE, { x: 0.06, y: 0.1 })
    .box(0.055, 0.014, 0.016, KF_BILL, { x: 0.085, y: 0.122 })
    .box(0.045, 0.014, 0.03, KF_DARK, { x: -0.05, y: 0.04, rz: 0.7 })
    .box(0.02, 0.026, 0.04, '#c4513f', { x: 0.01, y: 0.013 })
    .geometry();
}

/** A kingfisher darting along, stretched out flat, without its wings. */
function kingfisherFlying() {
  return parts()
    .box(0.11, 0.055, 0.065, KF_BLUE)
    .box(0.08, 0.03, 0.068, KF_ORANGE, { y: -0.018 })
    .box(0.055, 0.05, 0.055, KF_BLUE, { x: 0.072, y: 0.008 })
    .box(0.025, 0.018, 0.058, KF_ORANGE, { x: 0.08 })
    .box(0.055, 0.012, 0.014, KF_BILL, { x: 0.125, y: 0.004 })
    .box(0.045, 0.01, 0.03, KF_DARK, { x: -0.075 })
    .geometry();
}

/** One of its short wings, out along +Z from the hinge. */
function kingfisherWing() {
  return parts().box(0.05, 0.008, 0.085, KF_DARK, { z: 0.042 }).geometry();
}

const CORMORANT = '#272a28';
const CORMORANT_SHEEN = '#3a3b2f';
const CORMORANT_FACE = '#d6cfbd';
const CORMORANT_BILL = '#57504a';

/** A cormorant's body standing up on a branch, its long neck and hooked bill, with or without its wings folded at its sides. */
function cormorantBody(folded) {
  const p = parts()
    .box(0.26, 0.46, 0.24, CORMORANT, { y: 0.36, rz: -0.12 })
    .box(0.1, 0.28, 0.1, CORMORANT, { x: 0.07, y: 0.7, rz: -0.12 })
    .box(0.17, 0.11, 0.1, CORMORANT, { x: 0.1, y: 0.88 })
    .box(0.06, 0.05, 0.104, CORMORANT_FACE, { x: 0.13, y: 0.85 })
    .box(0.15, 0.035, 0.04, CORMORANT_BILL, { x: 0.24, y: 0.875, rz: -0.06 })
    .box(0.2, 0.035, 0.12, CORMORANT, { x: -0.15, y: 0.1, rz: 1 })
    .box(0.05, 0.12, 0.12, '#1d1e1d', { x: 0.02, y: 0.08 })
    .box(0.12, 0.035, 0.16, '#1d1e1d', { x: 0.03, y: 0.018 });
  if (folded) p.box(0.2, 0.34, 0.27, CORMORANT_SHEEN, { x: -0.03, y: 0.4, rz: -0.12 });
  return p;
}

/** A cormorant perched with its wings folded. */
const cormorantSitting = () => cormorantBody(true).geometry();

/** A cormorant holding its wings out to dry, the tips hanging down. */
function cormorantDrying() {
  const p = cormorantBody(false);
  for (const side of [-1, 1]) {
    p.box(0.05, 0.26, 0.38, CORMORANT_SHEEN, { x: -0.07, y: 0.58, z: side * 0.31, rx: -side * 0.15 });
    p.box(0.045, 0.3, 0.32, CORMORANT, { x: -0.07, y: 0.53, z: side * 0.62, rx: side * 0.45 });
  }
  return p.geometry();
}

/** A cormorant swimming low, only its back, its neck and its head held up above the water line at the origin. */
function cormorantSwimming() {
  return parts()
    .box(0.62, 0.2, 0.26, CORMORANT)
    .box(0.09, 0.32, 0.09, CORMORANT, { x: 0.24, y: 0.18, rz: -0.15 })
    .box(0.16, 0.1, 0.09, CORMORANT, { x: 0.29, y: 0.37 })
    .box(0.05, 0.05, 0.094, CORMORANT_FACE, { x: 0.31, y: 0.345 })
    .box(0.14, 0.032, 0.036, CORMORANT_BILL, { x: 0.42, y: 0.375, rz: 0.15 })
    .box(0.22, 0.03, 0.12, CORMORANT, { x: -0.38, y: 0.02 })
    .geometry();
}

/** A cormorant flying, its neck stretched out ahead, without its wings. */
function cormorantFlying() {
  return parts()
    .box(0.6, 0.17, 0.2, CORMORANT)
    .box(0.26, 0.08, 0.08, CORMORANT, { x: 0.4, y: 0.02 })
    .box(0.14, 0.09, 0.09, CORMORANT, { x: 0.57, y: 0.03 })
    .box(0.05, 0.05, 0.094, CORMORANT_FACE, { x: 0.58, y: 0.02 })
    .box(0.13, 0.03, 0.035, CORMORANT_BILL, { x: 0.7, y: 0.025 })
    .box(0.22, 0.03, 0.13, CORMORANT, { x: -0.4, y: 0.01 })
    .geometry();
}

/** One of its wings, out along +Z from the hinge. */
function cormorantWing() {
  return parts()
    .box(0.26, 0.03, 0.4, CORMORANT_SHEEN, { x: 0.02, z: 0.2 })
    .box(0.2, 0.025, 0.36, CORMORANT, { x: -0.02, z: 0.58 })
    .geometry();
}

const MOUFLON_WHITE = '#ece5d6';
const MOUFLON_SADDLE = '#c4a77f';
const MOUFLON_COAT = '#7b4a2b';
const MOUFLON_DARK = '#3d2b1f';

/**
 * A mouflon's body, on the valley's mouflon's frame (see herds.js): a chestnut coat with a pale
 * saddle on each flank, and a white belly and rump. The saddle and the belly are sharp-edged
 * panels just proud of the coat, so the bevel doesn't take them back into it.
 */
function mouflonBody() {
  return parts()
    .box(1.05, 0.52, 0.45, MOUFLON_COAT, { y: 0.88 })
    .add(new THREE.BoxGeometry(0.36, 0.22, 0.47), MOUFLON_SADDLE, { x: -0.04, y: 0.92 })
    .add(new THREE.BoxGeometry(0.8, 0.09, 0.465), MOUFLON_WHITE, { y: 0.66 })
    .box(0.06, 0.34, 0.4, MOUFLON_WHITE, { x: -0.51, y: 0.86 })
    .box(0.08, 0.14, 0.1, MOUFLON_DARK, { x: -0.55, y: 1.02, rz: 0.4 })
    .geometry();
}

/** A mouflon's leg, hanging from its hip: chestnut above, white below, and a dark hoof. */
function mouflonLeg() {
  return parts()
    .box(0.11, 0.36, 0.11, MOUFLON_COAT, { y: -0.18 })
    .add(new THREE.BoxGeometry(0.085, 0.28, 0.085), MOUFLON_WHITE, { y: -0.46 })
    .add(new THREE.BoxGeometry(0.1, 0.05, 0.12), MOUFLON_DARK, { x: 0.01, y: -0.595 })
    .geometry();
}

/** A mouflon's neck and head from where it turns, with a white muzzle; a ram's with his great horns curling back round his ears. */
function mouflonHead(ram) {
  const p = parts()
    .box(0.24, 0.42, 0.26, MOUFLON_COAT, { x: 0.04, y: 0.08, rz: -0.5 })
    .box(0.34, 0.2, 0.2, MOUFLON_COAT, { x: 0.22, y: 0.3, rz: -0.3 })
    .box(0.13, 0.14, 0.17, MOUFLON_WHITE, { x: 0.38, y: 0.22, rz: -0.3 });
  for (const side of [-1, 1]) {
    p.box(0.05, 0.12, 0.06, MOUFLON_DARK, { x: 0.1, y: 0.42, z: side * 0.12, rx: side * 0.5 });
    // From the top of his head up, back and down behind the ear, and round forwards by his cheek.
    if (ram) {
      p.add(new THREE.TorusGeometry(0.15, 0.05, 4, 7, Math.PI * 1.5), '#a3906c', {
        x: 0.1,
        y: 0.33,
        z: side * 0.15,
        rz: Math.PI / 3,
        ry: -side * 0.3,
      });
    }
  }
  return p.geometry();
}

/**
 * Two beavers swimming slow ovals on the open water off their lodge, south of their dam across the
 * arm's narrow tip: both from dusk to dawn, and one now and then by day. A car stopping near, or
 * coming close, sends them under, and they come up again only a while after it has gone.
 */
function createBeavers(group) {
  const lodge = GORGE.wild.beavers;
  const swim = findOval(lodge.x, lodge.z, {
    reach: 45,
    sizes: [8, 7, 6, 5],
    ratio: 0.38,
    fits: p => Math.hypot(p.x - lodge.x, p.z - lodge.z) > 12 && GORGE.waterOut(p.x, p.z) < -2.5,
  });
  const mesh = makeMesh(group, 'gorge-beavers', beaverSwimming(), 2);
  const state = { time: 0, shy: 0, out: [0, 0] };
  const positions = [new THREE.Vector3(), new THREE.Vector3()];
  const period = 70;
  return {
    hearHorn(x, z) {
      if (swim && Math.hypot(x - swim.x, z - swim.z) < 50) state.shy = 1;
    },
    update(dt, player, night) {
      mesh.visible = false;
      if (!swim || !near(player, swim)) return;
      state.time += dt;
      const car = Math.hypot(player.x - swim.x, player.z - swim.z) - swim.a;
      state.shy = (car < 25 && Math.abs(player.speed ?? 0) < 1.5) || car < 10 ? 1 : Math.max(0, state.shy - dt / 25);
      // By day the one comes up for a while every few minutes.
      const visit = (state.time + 50) % 240 < 40 ? 1 : 0;
      let shown = 0;
      for (let i = 0; i < 2; i++) {
        const dusk = night > 0.2 + i * 0.06 ? 1 : 0;
        const up = (i === 0 ? Math.max(dusk, visit) : dusk) * (state.shy > 0 ? 0 : 1);
        // Under quickly, up slowly.
        const rate = up < state.out[i] ? 1.5 : 0.4;
        state.out[i] += (up - state.out[i]) * Math.min(1, dt * rate);
        const at = ovalAt(swim, (state.time * Math.PI * 2) / period + i * Math.PI);
        positions[i].set(at.x, level, at.z);
        if (state.out[i] < 0.04) continue;
        setInstance(mesh, shown++, at.x, level - 0.03 - (1 - state.out[i]) * 0.6, at.z, at.yaw, 1.5);
      }
      mesh.count = shown;
      if (shown) moved(mesh);
      mesh.visible = shown > 0;
    },
    getState: () => ({ out: [...state.out], shy: state.shy, positions: positions.map(p => p.clone()) }),
  };
}

/** Up to three places a heron may stand in the shallows near `place`, each a little way from the others, facing the water. */
function heronPerches(place) {
  const perches = [];
  for (const p of rings(place.x, place.z, 60)) {
    if (perches.length === 3) break;
    const ground = terrainHeight(p.x, p.z);
    if (ground > level + 0.02 || ground < level - 0.3) continue;
    const out = GORGE.waterOut(p.x, p.z);
    if (out > 0 || out < -1.5) continue;
    if (perches.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 14) || byWay(p.x, p.z, 8) || fromFerry(p.x, p.z) < 15)
      continue;
    const water = towardsWater(p.x, p.z);
    perches.push({ x: p.x, z: p.z, yaw: facing(p.x, p.z, p.x + water.x, p.z + water.z) });
  }
  return perches;
}

/**
 * The grey heron standing still in the shallows, now and then striking at a fish. When the car
 * comes within about 25 m it lifts off with slow wingbeats and lands at another of its perches
 * along the shore (as the valley's heron does, see critters.js).
 */
function createHeron(group) {
  const perches = heronPerches(GORGE.wild.heron);
  const SCALE = 1.25;
  const standing = makeMesh(group, 'gorge-heron', heronStanding());
  const flying = makeMesh(group, 'gorge-heron-flying', heronFlying());
  const wings = makeMesh(group, 'gorge-heron-wings', heronWing(), 2);
  const state = { at: Math.min(1, perches.length - 1), flight: null, cool: 0, time: 0, strike: -1, nextStrike: 6 };
  const position = new THREE.Vector3();
  const ground = perch => terrainHeight(perch.x, perch.z);

  function lift(player) {
    // The perch furthest from the car.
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
    const flight = state.flight;
    flight.t += dt / flight.duration;
    const t = Math.min(1, flight.t);
    const ease = t * t * (3 - 2 * t);
    const x = lerp(flight.from.x, flight.to.x, ease);
    const z = lerp(flight.from.z, flight.to.z, ease);
    const low = Math.max(level, lerp(ground(flight.from), ground(flight.to), ease));
    const y = low + 0.4 + Math.sin(t * Math.PI) * 3.4;
    const yaw = facing(flight.from.x, flight.from.z, flight.to.x, flight.to.z);
    // Nose up as it rises and again as it lands.
    const pitch = 0.25 * Math.cos(t * Math.PI * 2) * (t > 0.5 ? 1.2 : 1);
    setObject(flying, x, y, z, yaw, SCALE, pitch);
    setWings(wings, x, y, z, yaw, pitch, SCALE, Math.sin(state.time * 9) * 0.65 + 0.1, 0.12, 0.1);
    position.set(x, y, z);
    if (flight.t >= 1) Object.assign(state, { at: flight.next, flight: null, cool: 12 });
  }

  return {
    hearHorn(x, z) {
      const here = perches[state.at];
      if (here && !state.flight && Math.hypot(x - here.x, z - here.z) < 60) lift({ x, z });
    },
    update(dt, player) {
      standing.visible = flying.visible = wings.visible = false;
      if (!perches.length || !near(player, perches[state.at])) return;
      state.time += dt;
      state.cool = Math.max(0, state.cool - dt);
      if (!state.flight) {
        const here = perches[state.at];
        const gap = Math.hypot(player.x - here.x, player.z - here.z);
        if (state.cool === 0 && gap < 25 && (Math.abs(player.speed ?? 0) > 0.8 || gap < 9)) lift(player);
      }
      if (state.flight) {
        flying.visible = wings.visible = true;
        fly(dt);
        return;
      }
      const here = perches[state.at];
      state.nextStrike -= dt;
      if (state.nextStrike <= 0 && state.strike < 0) state.strike = 0;
      let dip = 0;
      if (state.strike >= 0) {
        state.strike += dt / 0.6;
        dip = Math.sin(Math.min(1, state.strike) * Math.PI);
        if (state.strike >= 1) Object.assign(state, { strike: -1, nextStrike: 9 + ((state.time * 13) % 9) });
      }
      const y = ground(here);
      setObject(standing, here.x, y, here.z, here.yaw + Math.sin(state.time * 0.17) * 0.5, SCALE, -dip * 0.9);
      standing.visible = true;
      position.set(here.x, y, here.z);
    },
    getState: () => ({ flying: !!state.flight, perch: state.at, position: position.clone() }),
  };
}

/** A place on the bank for a branch out over open water: just above the water's edge, clear of the ways and of the ferry. */
function bankSpot(x, z) {
  const ground = terrainHeight(x, z);
  if (ground < level + 0.1 || ground > level + 1.6) return null;
  if (fromFerry(x, z) < 14 || byWay(x, z, 7)) return null;
  const out = GORGE.waterOut(x, z);
  if (out < 0 || out > 1.2) return null;
  const water = towardsWater(x, z);
  if (GORGE.waterOut(x + water.x * 2.8, z + water.z * 2.8) > -1.5) return null;
  return { x, z, ground, water };
}

/**
 * The kingfisher's two dead branches out over the water: the one nearest its place on the map,
 * and another some 20 m along the shore. Each is where the bird sits, near its tip, facing out.
 */
function kingfisherPerches(place) {
  let first = null;
  for (const p of rings(place.x, place.z, 50)) if ((first = bankSpot(p.x, p.z))) break;
  if (!first) return [];
  let second = null;
  for (const r of [20, 19, 21, 18, 22, 17, 23, 16, 24, 15, 25]) {
    for (const p of rings(first.x, first.z, r, 1, r)) if ((second = bankSpot(p.x, p.z))) break;
    if (second) break;
  }
  return [first, second].filter(Boolean).map(spot => {
    const { x, z, ground, water } = spot;
    const side = { x: -water.z, z: water.x };
    // From inside the bank, out and a little up, bending aside, to its tip a metre over the water.
    const root = { x: x - water.x * 0.6, y: ground - 0.35, z: z - water.z * 0.6 };
    const mid = {
      x: x + water.x * 1.2 + side.x * 0.25,
      y: lerp(ground, level + 1.05, 0.5) + 0.1,
      z: z + water.z * 1.2 + side.z * 0.25,
    };
    const tip = { x: x + water.x * 2.7 - side.x * 0.1, y: level + 1.05, z: z + water.z * 2.7 - side.z * 0.1 };
    const seat = {
      x: lerp(mid.x, tip.x, 0.75),
      y: lerp(mid.y, tip.y, 0.75) + 0.045,
      z: lerp(mid.z, tip.z, 0.75),
    };
    return { ...seat, root, mid, tip, side, water, yaw: facing(x, z, x + water.x, z + water.z) };
  });
}

/** The kingfisher's branches, grey and bare, in one mesh. */
function kingfisherBranches(perches) {
  const p = new PartsBuilder({ bevel: 0.03 });
  for (const { root, mid, tip, side, water } of perches) {
    p.beam(root, mid, 0.13, '#857a6d').beam(mid, tip, 0.09, '#8f8478');
    const up = { x: mid.x + water.x * 0.5 + side.x * 0.55, y: mid.y + 0.75, z: mid.z + water.z * 0.5 + side.z * 0.55 };
    p.beam(mid, up, 0.06, '#7a7064');
    const stub = { x: mid.x - side.x * 0.35, y: mid.y + 0.12, z: mid.z - side.z * 0.35 };
    p.beam(mid, stub, 0.07, '#7a7064');
  }
  return p.geometry();
}

/**
 * The kingfisher on its dead branch over the water. It bobs its head and watches the water; now and
 * then it darts off low and fast along the shore to its other branch, and back again later. A car
 * coming near sends it off to whichever is further from it.
 */
function createKingfisher(group) {
  const perches = kingfisherPerches(GORGE.wild.kingfisher);
  const SCALE = 2.2;
  const branches = perches.length ? makeMesh(group, 'gorge-kingfisher-branches', kingfisherBranches(perches)) : null;
  const sitting = makeMesh(group, 'gorge-kingfisher', kingfisherSitting());
  const flying = makeMesh(group, 'gorge-kingfisher-flying', kingfisherFlying());
  const wings = makeMesh(group, 'gorge-kingfisher-wings', kingfisherWing(), 2);
  const state = { at: 0, dart: null, time: 0, wait: 40, cool: 0, bob: -1, nextBob: 3 };
  const position = new THREE.Vector3();

  /** Where a dart from `from` to `to` is `t` of the way: bowed out over the water, and down low over it between. */
  const dartAt = (from, to, t) => {
    const out = { x: (from.water.x + to.water.x) / 2, z: (from.water.z + to.water.z) / 2 };
    const bow = 3 + Math.hypot(to.x - from.x, to.z - from.z) * 0.15;
    const cx = (from.x + to.x) / 2 + out.x * bow;
    const cz = (from.z + to.z) / 2 + out.z * bow;
    const u = 1 - t;
    const x = u * u * from.x + 2 * u * t * cx + t * t * to.x;
    const z = u * u * from.z + 2 * u * t * cz + t * t * to.z;
    const base = lerp(from.y, to.y, t);
    return { x, z, y: base - (base - level - 0.3) * Math.sqrt(Math.sin(t * Math.PI)) };
  };
  const dartTo = next => {
    const [from, to] = [perches[state.at], perches[next]];
    state.dart = { from, to, next, t: 0, duration: (Math.hypot(to.x - from.x, to.z - from.z) + 6) / 7 };
  };

  return {
    hearHorn(x, z) {
      const here = perches[state.at];
      if (here && perches.length > 1 && !state.dart && Math.hypot(x - here.x, z - here.z) < 40) dartTo(1 - state.at);
    },
    update(dt, player) {
      sitting.visible = flying.visible = wings.visible = false;
      if (branches) branches.visible = perches.length > 0 && near(player, perches[0], 400);
      if (!perches.length || !near(player, perches[0])) return;
      state.time += dt;
      state.cool = Math.max(0, state.cool - dt);
      if (!state.dart && perches.length > 1) {
        const here = perches[state.at];
        const there = perches[1 - state.at];
        const gap = Math.hypot(player.x - here.x, player.z - here.z);
        const away = Math.hypot(player.x - there.x, player.z - there.z) > Math.max(gap, 20);
        state.wait -= dt;
        if (state.cool === 0 && ((gap < 18 && moving(player)) || gap < 9) && away) dartTo(1 - state.at);
        else if (state.wait <= 0) {
          if (away || gap > 40) dartTo(1 - state.at);
          else state.wait = 10;
        }
      }
      if (state.dart) {
        const dart = state.dart;
        dart.t += dt / dart.duration;
        const t = Math.min(1, dart.t);
        const here = dartAt(dart.from, dart.to, t);
        const ahead = dartAt(dart.from, dart.to, Math.min(1, t + 0.02));
        const yaw = t < 1 ? facing(here.x, here.z, ahead.x, ahead.z) : dart.to.yaw;
        const pitch = clamp((ahead.y - here.y) * 4, -0.4, 0.4);
        setObject(flying, here.x, here.y, here.z, yaw, SCALE, pitch);
        setWings(wings, here.x, here.y, here.z, yaw, pitch, SCALE, Math.sin(state.time * 30) * 0.7, 0.03, 0.01);
        flying.visible = wings.visible = true;
        position.set(here.x, here.y, here.z);
        if (dart.t >= 1)
          Object.assign(state, { at: dart.next, dart: null, cool: 6, wait: 35 + ((state.time * 17) % 50) });
        return;
      }
      // A quick bob of the head every few seconds.
      const here = perches[state.at];
      state.nextBob -= dt;
      if (state.nextBob <= 0 && state.bob < 0) state.bob = 0;
      let bob = 0;
      if (state.bob >= 0) {
        state.bob += dt / 0.35;
        bob = Math.sin(Math.min(1, state.bob) * Math.PI);
        if (state.bob >= 1) Object.assign(state, { bob: -1, nextBob: 2 + ((state.time * 7) % 4) });
      }
      const yaw = here.yaw + Math.sin(state.time * 0.21) * 0.5;
      setObject(sitting, here.x, here.y - bob * 0.015, here.z, yaw, SCALE, -bob * 0.45);
      sitting.visible = true;
      position.set(here.x, here.y, here.z);
    },
    getState: () => ({ darting: !!state.dart, perch: state.at, position: position.clone() }),
  };
}

/**
 * The cormorants' dead tree, standing in the water by the bend: a bare grey trunk up from the bed,
 * broken off at the top, with a few stubby branches. Where on it each bird sits: at the tips of its
 * branches and on its top, each facing out.
 */
function cormorantTree(place) {
  let site = place;
  for (const p of rings(place.x, place.z, 40, 2)) {
    if (GORGE.waterOut(p.x, p.z) < -6) {
      site = p;
      break;
    }
  }
  const { x, z } = site;
  const bed = terrainHeight(x, z) - 0.3;
  const trunk = [
    { x, y: bed, z },
    { x: x + 0.3, y: level + 2.8, z: z + 0.15 },
    { x: x + 0.45, y: level + 5.3, z: z + 0.05 },
    { x: x + 0.5, y: level + 5.9, z },
  ];
  /** The middle of the trunk `h` metres above the water. */
  const trunkAt = h => {
    const k = h < 2.8 ? 0 : h < 5.3 ? 1 : 2;
    const [a, b] = [trunk[k], trunk[k + 1]];
    const t = (level + h - a.y) / (b.y - a.y);
    return { x: lerp(a.x, b.x, t), y: level + h, z: lerp(a.z, b.z, t) };
  };
  const p = new PartsBuilder({ bevel: 0.05 })
    .beam(trunk[0], trunk[1], 0.55, '#8f8a82')
    .beam(trunk[1], trunk[2], 0.4, '#9a958c')
    .beam(trunk[2], trunk[3], 0.26, '#a39e95');
  const branches = [
    { h: 2.3, a: 0.4, length: 1.7, up: 0.45, thick: 0.17 },
    { h: 3.0, a: 2.6, length: 1.5, up: 0.5, thick: 0.15 },
    { h: 3.6, a: 4.4, length: 1.6, up: 0.35, thick: 0.15 },
    { h: 4.3, a: 1.4, length: 1.2, up: 0.45, thick: 0.13 },
    { h: 4.9, a: 5.5, length: 0.8, up: 0.3, thick: 0.11 },
  ];
  const seats = branches.map(({ h, a, length, up, thick }) => {
    const from = trunkAt(h);
    const tip = { x: from.x + Math.cos(a) * length, y: from.y + up, z: from.z + Math.sin(a) * length };
    p.beam(from, tip, thick, '#948f86');
    // A bird stands a little in from the tip, on top of the branch.
    const inward = 0.15;
    return {
      x: tip.x - Math.cos(a) * inward,
      y: tip.y - (up / length) * inward + thick / 2,
      z: tip.z - Math.sin(a) * inward,
      yaw: facing(from.x, from.z, tip.x, tip.z),
    };
  });
  const top = { x: trunk[3].x, y: trunk[3].y - 0.02, z: trunk[3].z, yaw: 2 };
  return { x, z, geometry: p.geometry(), seats: [seats[0], seats[2], seats[1], seats[3], top] };
}

/**
 * Five cormorants on their dead tree: the first two holding their wings out to dry, the others
 * turning their heads. Now and then one drops down off it to the water, swims low there a while,
 * ducking under now and then, and flies back up to its place.
 */
function createCormorants(group, tree) {
  const SCALE = 1.15;
  const trunk = makeMesh(group, 'gorge-cormorant-tree', tree.geometry);
  const sitting = makeMesh(group, 'gorge-cormorants', cormorantSitting(), 3);
  const drying = makeMesh(group, 'gorge-cormorants-drying', cormorantDrying(), 2);
  const swimming = makeMesh(group, 'gorge-cormorant-swimming', cormorantSwimming());
  const flying = makeMesh(group, 'gorge-cormorant-flying', cormorantFlying());
  const wings = makeMesh(group, 'gorge-cormorant-wings', cormorantWing(), 2);
  const random = createRandom(8807);
  const state = { time: 0, trip: null, trips: 0, next: 30 };
  const position = new THREE.Vector3();
  const seats = tree.seats;

  /** Somewhere a little way out from the tree to fish, in open water. */
  const fishing = () => {
    for (let k = 0; k < 16; k++) {
      const a = random() * Math.PI * 2;
      const r = 9 + random() * 7;
      const [x, z] = [tree.x + Math.cos(a) * r, tree.z + Math.sin(a) * r];
      if (GORGE.waterOut(x, z) < -8 && fromFerry(x, z) > 15) return { x, z };
    }
    return { x: tree.x + 9, z: tree.z };
  };
  /** Where the one out fishing swims, `t` seconds into it: round a small circle about its spot. */
  const swimAt = (trip, t) => {
    const a = trip.phase + t * 0.14;
    return {
      x: trip.spot.x + Math.cos(a) * 2.5,
      z: trip.spot.z + Math.sin(a) * 2.5,
      yaw: Math.atan2(-Math.cos(a), -Math.sin(a)),
    };
  };

  return {
    update(dt, player) {
      trunk.visible = near(player, tree, 900);
      sitting.visible = drying.visible = swimming.visible = flying.visible = wings.visible = false;
      if (!near(player, tree)) return;
      state.time += dt;
      if (!state.trip) {
        state.next -= dt;
        if (state.next <= 0) {
          const bird = 2 + (state.trips++ % 3);
          state.trip = { bird, stage: 'down', t: 0, spot: fishing(), phase: random() * Math.PI * 2 };
        }
      }
      const trip = state.trip;
      if (trip) {
        trip.t += dt;
        const seat = seats[trip.bird];
        if (trip.stage === 'down' || trip.stage === 'up') {
          const [from, to] = trip.stage === 'down' ? [seat, swimAt(trip, 0)] : [trip.from, seat];
          const duration = trip.stage === 'down' ? 3 : 4.5;
          const t = Math.min(1, trip.t / duration);
          const ease = t * t * (3 - 2 * t);
          const fromY = trip.stage === 'down' ? seat.y : level + 0.12;
          const toY = trip.stage === 'down' ? level + 0.12 : seat.y;
          const x = lerp(from.x, to.x, ease);
          const z = lerp(from.z, to.z, ease);
          const y = lerp(fromY, toY, trip.stage === 'down' ? t ** 1.5 : ease) + Math.sin(t * Math.PI) * 0.8;
          const yaw = facing(from.x, from.z, to.x, to.z);
          const pitch = trip.stage === 'down' ? -0.25 : 0.2;
          const flap = trip.stage === 'down' ? 0.15 + Math.sin(state.time * 3) * 0.12 : Math.sin(state.time * 8) * 0.6;
          setObject(flying, x, y, z, yaw, SCALE, pitch);
          setWings(wings, x, y, z, yaw, pitch, SCALE, flap, 0.1, 0.04);
          flying.visible = wings.visible = true;
          position.set(x, y, z);
          if (t >= 1) {
            if (trip.stage === 'down') Object.assign(trip, { stage: 'swim', t: 0 });
            else {
              state.trip = null;
              state.next = 50 + ((state.time * 13) % 50);
            }
          }
        } else {
          // Low in the water, going under for a few seconds now and then.
          const at = swimAt(trip, trip.t);
          const cycle = (trip.t + 4) % 13;
          const under = smoothstep(cycle, 8, 8.8) * (1 - smoothstep(cycle, 12, 12.8));
          setObject(swimming, at.x, level - 0.06 - under * 0.6, at.z, at.yaw, SCALE, -under * 0.4);
          swimming.visible = under < 0.95;
          position.set(at.x, level, at.z);
          if (trip.t >= 26 && under < 0.05) Object.assign(trip, { stage: 'up', t: 0, from: at });
        }
      }
      let k = 0;
      for (let i = 2; i < seats.length; i++) {
        if (trip?.bird === i) continue;
        const seat = seats[i];
        // Each turns its head, and the whole of it, one way and the other.
        const look = seat.yaw + Math.sin(state.time * 0.23 + i * 2) * 0.8 + Math.sin(state.time * 0.71 + i) * 0.2;
        setInstance(sitting, k++, seat.x, seat.y, seat.z, look, SCALE);
      }
      sitting.count = k;
      for (let i = 0; i < 2; i++) {
        const seat = seats[i];
        setInstance(drying, i, seat.x, seat.y, seat.z, seat.yaw, SCALE, 0, Math.sin(state.time * 0.6 + i * 2) * 0.03);
      }
      moved(sitting);
      moved(drying);
      sitting.visible = k > 0;
      drying.visible = true;
    },
    getState: () => ({
      trip: state.trip ? { bird: state.trip.bird, stage: state.trip.stage } : null,
      out: state.trip ? position.clone() : null,
    }),
  };
}

/**
 * Where the swans keep: an oval as near their place as it fits out on open water, well clear of the
 * shore, the dinghy's circle, the boats, the ferry and the cormorants' tree; and a second oval some
 * way along the arm or across it, for them to drift over to when a car comes to the shore near them.
 */
function swanStations(place, tree) {
  const { sail } = GORGE;
  const fits = p =>
    Math.hypot(p.x - sail.x, p.z - sail.z) > sail.radius + 12 &&
    Math.hypot(p.x - tree.x, p.z - tree.z) > 25 &&
    GORGE.boats.every(boat => Math.hypot(p.x - boat.x, p.z - boat.z) > 15) &&
    fromFerry(p.x, p.z) > 15 &&
    GORGE.waterOut(p.x, p.z) < -9;
  // The biggest oval that leaves room for the other along the arm or across it, or failing that the biggest that fits.
  let biggest = null;
  for (const size of [1, 0.8, 0.6, 0.45]) {
    const first = findOval(place.x, place.z, { reach: 60, sizes: [place.radius * size], ratio: 0.45, fits, step: 3 });
    if (!first) continue;
    biggest ??= first;
    const shifts = [
      [first.ux, first.uz],
      [-first.uz, first.ux],
    ].flatMap(([dx, dz]) => [24, -24, 16, -16].map(d => [dx * d, dz * d]));
    for (const [dx, dz] of shifts) {
      const at = k => ({ ...first, x: first.x + dx * k, z: first.z + dz * k });
      if ([0.25, 0.5, 0.75, 1].every(k => ovalFits(at(k), fits))) return [first, at(1)];
    }
  }
  return biggest ? [biggest, biggest] : [];
}

/**
 * A pair of swans with three cygnets in a line behind them, gliding slowly round an oval on the
 * open water of the main valley. When the car comes to the shore near them they drift over to
 * their other oval, the one further from it, and they answer a honk.
 */
function createSwans(group, tree) {
  const stations = swanStations(GORGE.wild.swans, tree);
  const adults = makeMesh(group, 'gorge-swans', swan(), 2);
  const cygnets = makeMesh(group, 'gorge-cygnets', swan(true), 3);
  const CYGNET = 0.55;
  const period = 150;
  const state = { station: 0, theta: 0, time: 0, x: stations[0]?.x ?? 0, z: stations[0]?.z ?? 0 };
  const lead = { x: state.x, z: state.z };
  /** Where the oval has the one `lag` radians behind the leader, `abreast` metres to the side, and which way it faces. */
  const oval = (lag, abreast) => {
    const at = ovalAt({ ...stations[0], x: state.x, z: state.z }, state.theta - lag);
    return { x: at.x + Math.sin(at.yaw) * abreast, z: at.z + Math.cos(at.yaw) * abreast, yaw: at.yaw };
  };
  const away = (x, z) => {
    const far = stations.map(s => Math.hypot(s.x - x, s.z - z));
    state.station = far[0] > far[1] ? 0 : 1;
  };
  return {
    hearHorn(x, z) {
      if (!stations.length || Math.hypot(x - lead.x, z - lead.z) > 70) return [];
      away(x, z);
      return ['honk'];
    },
    update(dt, player) {
      const close = stations.length > 0 && near(player, lead, DRAW_DISTANCE + 60);
      adults.visible = cygnets.visible = close;
      if (!close) return;
      state.time += dt;
      if (Math.hypot(player.x - lead.x, player.z - lead.z) < 55) away(player.x, player.z);
      const goal = stations[state.station];
      const gap = Math.hypot(goal.x - state.x, goal.z - state.z);
      if (gap > 0.1) {
        const step = Math.min(gap, 0.6 * dt);
        state.x += ((goal.x - state.x) / gap) * step;
        state.z += ((goal.z - state.z) / gap) * step;
      }
      state.theta += (dt * Math.PI * 2) / period;
      const y = level - 0.2;
      const bob = i => Math.sin(state.time * 0.9 + i * 1.7) * 0.02;
      [oval(0, -1), oval(0.016, 1.9)].forEach((at, i) => {
        setInstance(adults, i, at.x, y + bob(i), at.z, at.yaw, 1, 0, Math.sin(state.time * 0.7 + i) * 0.02);
        if (i === 0) [lead.x, lead.z] = [at.x, at.z];
      });
      for (let k = 0; k < 3; k++) {
        const at = oval(0.12 + k * 0.07, -0.95);
        setInstance(cygnets, k, at.x, y + 0.02 + bob(k + 2), at.z, at.yaw, CYGNET);
      }
      moved(adults);
      moved(cygnets);
    },
    getState: () => ({ station: state.station, x: lead.x, z: lead.z }),
  };
}

/**
 * A small flock of mouflon on the open crags above the far shore: a ram with great curled horns,
 * three ewes and a lamb, grazing heads down and wandering slowly from one patch to the next. When
 * the car comes within about 30 m they look up, trot calmly off uphill and away, and settle there
 * to graze again. They keep to ground that isn't too steep, and well off the ways.
 */
function createMouflon(group) {
  const home = GORGE.wild.mouflon;
  const kind = KINDS.mouflon;
  const random = createRandom(4211);
  const COUNT = 5;
  const WALK = 0.6;
  const TROT = 2.4;
  /** How far from their home they may go: further than they graze, so a fright can take them a way off. */
  const range = home.radius * 1.8;
  const slope = (x, z) =>
    Math.hypot(terrainHeight(x + 1, z) - terrainHeight(x - 1, z), terrainHeight(x, z + 1) - terrainHeight(x, z - 1)) /
    2;
  /** Ground a mouflon may stand on: within `reach` of home, well above the water, not too steep and well off every way. */
  const fine = (x, z, reach = range) =>
    Math.hypot(x - home.x, z - home.z) < reach &&
    terrainHeight(x, z) > level + 2 &&
    slope(x, z) < 0.8 &&
    !byWay(x, z, 8);
  /** Somewhere to graze: the lower of two places on their ground, so they keep mostly to the slope down towards the water. */
  const spot = () => {
    let best = null;
    for (let k = 0, found = 0; k < 40 && found < 2; k++) {
      const a = random() * Math.PI * 2;
      const r = Math.sqrt(random()) * home.radius;
      const [x, z] = [home.x + Math.cos(a) * r, home.z + Math.sin(a) * r];
      if (!fine(x, z, home.radius)) continue;
      found++;
      if (!best || terrainHeight(x, z) < terrainHeight(best.x, best.z)) best = { x, z };
    }
    return best;
  };

  // Drawn from the herds' model, only the ram with horns; or from blocks if that can't be had.
  const modelled = modelledHerd(group, 'mouflon', { count: COUNT, young: COUNT - 1, seed: 4211 });
  let bodies, ramHead, eweHeads, legs;
  if (modelled) {
    for (const mesh of modelled.flock.meshes) mesh.name = 'gorge-mouflon';
    modelled.flock.hide();
  } else {
    bodies = makeMesh(group, 'gorge-mouflon', mouflonBody(), COUNT);
    ramHead = makeMesh(group, 'gorge-mouflon-ram-head', mouflonHead(true), 1);
    eweHeads = makeMesh(group, 'gorge-mouflon-heads', mouflonHead(false), COUNT - 1);
    legs = makeMesh(group, 'gorge-mouflon-legs', mouflonLeg(), COUNT * 4);
  }
  const animals = Array.from({ length: COUNT }, (_, i) => ({
    ...(spot() ?? { x: home.x, z: home.z }),
    heading: random() * Math.PI * 2,
    target: null,
    speed: 0,
    pace: WALK,
    rest: random() * 8,
    stride: random() * 10,
    nod: kind.graze,
    look: 0,
    fleeing: false,
    // The ram, then the ewes, then the lamb.
    scale: i === 0 ? 1.1 : i === COUNT - 1 ? 0.55 : 0.9 + random() * 0.1,
    offset: { x: (random() - 0.5) * 6, z: (random() - 0.5) * 6 },
  }));
  // The model's flock has those without horns first, so the ram is its last.
  const drawnOf = i => COUNT - 1 - i;
  if (modelled)
    animals.forEach((animal, i) => {
      modelled.drawn[drawnOf(i)].scale = modelled.size(animal.scale);
    });
  const lamb = animals[COUNT - 1];
  const mother = animals[1];

  const root = new THREE.Object3D();
  root.rotation.order = 'YZX';
  const neck = new THREE.Object3D();
  neck.position.set(kind.neck[0], kind.neck[1], 0);
  neck.rotation.order = 'YZX';
  const hips = [-1, 1].flatMap(x =>
    [-1, 1].map(z => {
      const hip = new THREE.Object3D();
      hip.position.set(x * kind.feet[0], kind.hip, z * kind.feet[1]);
      return hip;
    }),
  );
  root.add(neck, ...hips);

  /** Off uphill and away from (fx, fz), together, each to its own place near the flock's. */
  const frighten = (fx, fz) => {
    const mx = animals.reduce((sum, a) => sum + a.x, 0) / COUNT;
    const mz = animals.reduce((sum, a) => sum + a.z, 0) / COUNT;
    const from = terrainHeight(mx, mz);
    let best = null;
    let score = -Infinity;
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      for (const r of [18, 26, 34]) {
        const [x, z] = [mx + Math.cos(a) * r, mz + Math.sin(a) * r];
        if (!fine(x, z)) continue;
        const value = Math.hypot(x - fx, z - fz) + 1.5 * (terrainHeight(x, z) - from);
        if (value > score) [best, score] = [{ x, z }, value];
      }
    }
    if (!best) return;
    for (const animal of animals) {
      const [x, z] = [best.x + animal.offset.x, best.z + animal.offset.z];
      Object.assign(animal, { target: fine(x, z) ? { x, z } : best, pace: TROT, rest: 0, fleeing: true });
    }
  };

  function pose(animal, i) {
    const y = terrainHeight(animal.x, animal.z);
    // Leaning with the ground under it, nose up the slope or down.
    const [c, s] = [Math.cos(animal.heading), -Math.sin(animal.heading)];
    const pitch = Math.atan2(
      terrainHeight(animal.x + c * 0.5, animal.z + s * 0.5) - terrainHeight(animal.x - c * 0.5, animal.z - s * 0.5),
      1,
    );
    const trotting = animal.pace === TROT && animal.speed > 0.5;
    const bounce = trotting ? Math.abs(Math.sin(animal.stride)) * 0.06 * animal.scale : 0;
    root.position.set(animal.x, y + bounce, animal.z);
    root.rotation.set(0, animal.heading, clamp(pitch, -0.5, 0.5) * 0.7);
    root.scale.setScalar(animal.scale);
    neck.rotation.set(0, animal.look, -animal.nod);
    const swing = Math.min(0.6, animal.speed * 0.25);
    hips.forEach((hip, k) => {
      // Corner to corner, as a trot goes.
      hip.rotation.z = Math.sin(animal.stride + (k === 0 || k === 3 ? 0 : Math.PI)) * swing;
    });
    root.updateMatrixWorld(true);
    bodies.setMatrixAt(i, root.matrixWorld);
    if (i === 0) ramHead.setMatrixAt(0, neck.matrixWorld);
    else eweHeads.setMatrixAt(i - 1, neck.matrixWorld);
    hips.forEach((hip, k) => legs.setMatrixAt(i * 4 + k, hip.matrixWorld));
  }

  return {
    hearHorn(x, z) {
      if (Math.hypot(home.x - x, home.z - z) > home.radius + 60) return [];
      frighten(x, z);
      return kind.call ? [kind.call] : [];
    },
    update(dt, player) {
      const close = near(player, home, DRAW_DISTANCE + home.radius);
      if (!modelled) bodies.visible = ramHead.visible = eweHeads.visible = legs.visible = close;
      if (!close) {
        modelled?.flock.hide();
        return;
      }
      const closest = Math.min(...animals.map(a => Math.hypot(a.x - player.x, a.z - player.z)));
      if (closest < 30 && (moving(player) || closest < 15) && !animals.some(a => a.fleeing))
        frighten(player.x, player.z);
      for (const animal of animals) {
        const car = Math.hypot(animal.x - player.x, animal.z - player.z);
        const watching = car < 70 && !animal.fleeing;
        animal.watching = watching;
        if (animal.target) {
          const dx = animal.target.x - animal.x;
          const dz = animal.target.z - animal.z;
          const left = Math.hypot(dx, dz);
          if (left < 0.6) Object.assign(animal, { target: null, fleeing: false, rest: 6 + random() * 10 });
          else {
            const turn = angleDelta(animal.heading, Math.atan2(-dz, dx));
            animal.heading += turn * Math.min(1, dt * 3);
            const pace = Math.abs(turn) < 1 ? animal.pace : 0;
            animal.speed += (Math.min(pace, left * 1.5) - animal.speed) * Math.min(1, dt * 2.5);
          }
        } else {
          animal.speed = Math.max(0, animal.speed - dt * 3);
          // Watching a car, they stand and turn to face it; otherwise they graze, and move on now and then.
          if (watching) {
            animal.heading +=
              angleDelta(animal.heading, facing(animal.x, animal.z, player.x, player.z)) * Math.min(1, dt * 0.6);
          } else if ((animal.rest -= dt) <= 0) {
            // The lamb keeps by its mother.
            const by = { x: mother.x + 1.6, z: mother.z + 1.2 };
            animal.target = animal === lamb && fine(by.x, by.z) ? by : spot();
            animal.pace = WALK;
            animal.rest = 4;
          }
        }
        const x = animal.x + Math.cos(animal.heading) * animal.speed * dt;
        const z = animal.z - Math.sin(animal.heading) * animal.speed * dt;
        if (fine(x, z)) [animal.x, animal.z] = [x, z];
        else Object.assign(animal, { speed: 0, target: null, rest: 2, fleeing: false });
        const toward = facing(animal.x, animal.z, player.x, player.z);
        animal.look = damp(animal.look, watching ? clamp(angleDelta(animal.heading, toward), -1, 1) : 0, 3, dt);
        const nod = animal.speed > 0.2 || watching ? -0.15 : kind.graze;
        animal.nod += (nod - animal.nod) * Math.min(1, dt * 3);
        animal.stride += (animal.speed / (animal.scale * kind.hip)) * dt * 2.4;
      }
      // Keep a little apart.
      for (let i = 0; i < COUNT; i++) {
        for (let j = i + 1; j < COUNT; j++) {
          const [a, b] = [animals[i], animals[j]];
          const [dx, dz] = [b.x - a.x, b.z - a.z];
          const gap = Math.hypot(dx, dz);
          const room = (a.scale + b.scale) * kind.feet[0] * 1.8;
          if (gap > 0.01 && gap < room) {
            const push = ((room - gap) / gap) * 0.5;
            if (fine(a.x - dx * push, a.z - dz * push)) [a.x, a.z] = [a.x - dx * push, a.z - dz * push];
            if (fine(b.x + dx * push, b.z + dz * push)) [b.x, b.z] = [b.x + dx * push, b.z + dz * push];
          }
        }
      }
      if (modelled) {
        const { flock, drawn } = modelled;
        flock.begin(player);
        animals.forEach(({ x, z, heading, nod, look, watching }, i) =>
          flock.place(drawnOf(i), Object.assign(drawn[drawnOf(i)], { x, z, heading, nod, look, steady: watching }), dt),
        );
        flock.end();
        return;
      }
      animals.forEach(pose);
      for (const mesh of [bodies, ramHead, eweHeads, legs]) moved(mesh);
    },
    getState: () => ({
      fleeing: animals.some(a => a.fleeing),
      animals: animals.map(({ x, z }) => ({ x, z })),
    }),
  };
}

/**
 * A white-tailed eagle circling slowly high over the confluence, banking into the turn. Every few
 * minutes it glides down lower over the water for a few turns, keeping well above the slopes and
 * the castle's tower, and climbs back up again.
 */
function createEagle(group) {
  const place = GORGE.wild.eagle;
  const bird = eagle(true);
  bird.name = 'gorge-eagle';
  bird.visible = false;
  group.add(bird);
  const speed = 9;
  const period = (Math.PI * 2 * place.radius) / speed;
  // How low it may come round the circle: well above the ground and anything standing on it within
  // reach, and that the highest of it for a good way either side, so it climbs early and comes down late.
  const SAMPLES = 72;
  const tower = GORGE.castle?.tower;
  const ground = Array.from({ length: SAMPLES }, (_, k) => {
    const a = (k / SAMPLES) * Math.PI * 2;
    const [x, z] = [place.x + Math.cos(a) * place.radius, place.z + Math.sin(a) * place.radius];
    let top = level;
    for (const [dx, dz] of [
      [0, 0],
      [25, 0],
      [-25, 0],
      [0, 25],
      [0, -25],
    ])
      top = Math.max(top, terrainHeight(x + dx, z + dz));
    if (tower && Math.hypot(tower.x - x, tower.z - z) < 35) top = Math.max(top, GORGE.castle.height + tower.height + 6);
    return top;
  });
  const floor = ground.map((_, k) => {
    let top = 0;
    for (let j = -7; j <= 7; j++) top = Math.max(top, ground[(k + j + SAMPLES) % SAMPLES]);
    return Math.max(level + 30, top + 25);
  });
  // No steeper than a gentle glide: two metres up or down for every sample round, about eight metres along.
  for (let pass = 0; pass < SAMPLES * 2; pass++) {
    const [k, j] = [pass % SAMPLES, SAMPLES - 1 - (pass % SAMPLES)];
    floor[k] = Math.max(floor[k], floor[(k + SAMPLES - 1) % SAMPLES] - 2);
    floor[j] = Math.max(floor[j], floor[(j + 1) % SAMPLES] - 2);
  }
  const floorAt = a => {
    const u = ((((a / (Math.PI * 2)) % 1) + 1) % 1) * SAMPLES;
    const k = Math.floor(u);
    return lerp(floor[k % SAMPLES], floor[(k + 1) % SAMPLES], u - k);
  };
  const state = { time: 0, low: 0, y: level + place.height };
  const position = new THREE.Vector3();
  return {
    update(dt, player) {
      bird.visible = near(player, place, EAGLE_SEEN);
      if (!bird.visible) return;
      state.time += dt;
      const a = (state.time / period) * Math.PI * 2;
      const phase = (state.time + 120) % 220;
      state.low = smoothstep(phase, 0, 40) * (1 - smoothstep(phase, 65, 105));
      const high = level + place.height + Math.sin(state.time * 0.3) * 3;
      const y = Math.max(floorAt(a), lerp(high, floorAt(a), state.low));
      const climb = (y - state.y) / Math.max(dt, 1e-3);
      state.y = y;
      const [x, z] = [place.x + Math.cos(a) * place.radius, place.z + Math.sin(a) * place.radius];
      bird.position.set(x, y, z);
      // Flying round the circle: heading along it, the inner wing down, nose down a little as it glides lower.
      bird.rotation.set(
        0.35,
        Math.atan2(-Math.cos(a), -Math.sin(a)),
        clamp(Math.atan2(climb, speed) * 0.6, -0.3, 0.3),
        'YXZ',
      );
      position.set(x, y, z);
    },
    getState: () => ({ shown: bird.visible, low: state.low, position: position.clone() }),
  };
}

/** The gorge's animals, as one kind for critters.js. */
export function createGorgeCritters(scene) {
  const group = new THREE.Group();
  group.name = 'gorge-critters';
  scene.add(group);
  const tree = cormorantTree(GORGE.wild.cormorants);
  const kinds = {
    beavers: createBeavers(group),
    heron: createHeron(group),
    kingfisher: createKingfisher(group),
    swans: createSwans(group, tree),
    cormorants: createCormorants(group, tree),
    mouflon: createMouflon(group),
    eagle: createEagle(group),
  };
  return {
    hearHorn(x, z) {
      return Object.values(kinds).flatMap(kind => kind.hearHorn?.(x, z) ?? []);
    },
    update(dt, player, night = 0) {
      for (const name in kinds) kinds[name].update(dt, player, night);
    },
    getState: () => Object.fromEntries(Object.entries(kinds).map(([name, kind]) => [name, kind.getState()])),
  };
}
