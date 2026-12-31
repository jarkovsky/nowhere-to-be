// The bush airstrip: whitewashed stones along its edges, a striped windsock, and an old high-winged plane in the shade of
// an acacia. Now and then it rolls out, takes off, goes once low round over the herds, and comes back to its tree. It
// waits for as long as a car is on the strip or near its way to it.
import * as THREE from 'three';
import { clamp, createRandom, damp, lerp, smoothstep } from '../../core/math.js';
import { PartsBuilder, smoothColorMaterial } from '../build.js';
import { model } from '../models.js';
import { SAVANNA, SAVANNA_LIE, SAVANNA_PLACES } from '../savanna.js';
import { terrainHeight } from '../terrain.js';
import { drawModel } from './onemodel.js';
import { carFrom } from './savanna-walk.js';

const { strip } = SAVANNA_LIE;
const STAND = SAVANNA_PLACES.plane;
/** The plane is this many times the size it is modelled in. */
const LARGE = 1.12;
/** How far back it sits on its tail wheel, and from its middle to its main wheels, on the ground. */
const SITS = 10.8 * (Math.PI / 180);

/** Once round: where it goes over the ground, `[x, z, how high over the strip, how fast it wants to be, in m/s]`. */
const ROUTE = [
  [STAND.x, STAND.z, 0, 0],
  [STAND.x - 5, STAND.z - 8, 0, 2.4],
  [STAND.x - 13, strip.z + 4, 0, 3],
  [STAND.x - 26, strip.z, 0, 6],
  [-2500, strip.z, 0, 15],
  [-2560, strip.z, 0, 21],
  [-2590, strip.z, 1.2, 22],
  [-2660, strip.z, 11, 21],
  [-2740, -838, 19, 20],
  [-2800, -800, 23, 20],
  [-2830, -740, 24, 20],
  [-2822, -670, 23, 20],
  [-2770, -618, 20, 20],
  [-2690, -600, 18, 20],
  [-2600, -604, 17, 20],
  [-2520, -618, 18, 20],
  [-2466, -654, 20, 20],
  [-2456, -712, 22, 20],
  [-2490, -768, 24, 20],
  [-2560, -796, 25, 20],
  [-2650, -790, 25, 20],
  [-2740, -776, 25, 19],
  [-2808, -774, 24, 19],
  [-2856, -796, 21, 18],
  [-2862, -832, 17, 17],
  [-2824, -852, 12.5, 16],
  [-2760, strip.z, 7, 15],
  [-2700, strip.z, 2.4, 14],
  [-2668, strip.z, 0.25, 13],
  [-2640, strip.z, 0, 11],
  [-2560, strip.z, 0, 7],
  [-2470, strip.z, 0, 4],
  [STAND.x - 12, strip.z + 3, 0, 2.6],
  [STAND.x - 2, STAND.z - 9, 0, 2],
  [STAND.x + 1.5, STAND.z - 3, 0, 1.2],
  [STAND.x, STAND.z, 0, 0.7],
];
const FLIGHT = (() => {
  const curve = new THREE.CatmullRomCurve3(
    ROUTE.map(([x, z, y]) => new THREE.Vector3(x, y, z)),
    false,
    'centripetal',
  );
  curve.arcLengthDivisions = 900;
  const lengths = curve.getLengths();
  const length = lengths[lengths.length - 1];
  /** How far along it each spot of the route is. */
  const at = ROUTE.map((_, i) => lengths[Math.round((i / (ROUTE.length - 1)) * 900)]);
  return { curve, length, at };
})();
const LIFTS = FLIGHT.at[6];
/** Until here, going round over the pan, it can still wait for the strip to be free. */
const HOLDS = { from: FLIGHT.at[21], back: FLIGHT.at[9] };
const LANDS = FLIGHT.at[28];

/** How long it stands between two flights, in seconds. */
const RESTS = 150;

/** How far off its engine is heard, in metres, and how loud it is at most, as a part of the plane over the valley. */
const HEARD = 300;
const LOUD = 0.6;

/** The sock, in red and white, and what it hangs from. */
const cloth = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, name: 'savanna windsock' });
/** What the propeller's blades make as they go round. */
const blur = new THREE.MeshBasicMaterial({
  color: '#4a4038',
  transparent: true,
  opacity: 0.2,
  side: THREE.DoubleSide,
  depthWrite: false,
  name: 'savanna propeller',
});

function windsock(group, parts, obstacles, x, z) {
  const y = terrainHeight(x, z);
  const top = 5.2;
  parts.add(new THREE.CylinderGeometry(0.05, 0.09, top, 8), '#8d7a62', { x, y: y + top / 2, z });
  parts.add(new THREE.CylinderGeometry(0.34, 0.4, 0.3, 9), '#e9e4d8', { x, y: y + 0.1, z });
  const swivel = new THREE.Group();
  swivel.position.set(x, y + top, z);
  const hoop = new PartsBuilder();
  const [mouth, out] = [0.4, 0.55];
  hoop.add(new THREE.TorusGeometry(mouth, 0.022, 5, 14), '#5d5f5a', { z: out });
  for (const side of [-1, 1]) hoop.beam({ x: 0, y: 0, z: 0 }, { x: side * mouth, y: 0, z: out }, 0.03, '#5d5f5a');
  swivel.add(hoop.mesh());
  // Each stripe hangs from the one before it, so that it droops at its end first.
  const rings = [];
  let holder = swivel;
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Group();
    ring.position.z = i ? 0.84 : out;
    const stripe = new PartsBuilder();
    for (const k of [0, 1]) {
      const [wide, narrow] = [0, 1].map(end => mouth - (i * 2 + k + end) * 0.043);
      stripe.add(new THREE.CylinderGeometry(narrow, wide, 0.42, 12, 1, true), k ? '#f1ece0' : '#c4412c', {
        z: 0.21 + k * 0.42,
        rx: Math.PI / 2,
      });
    }
    ring.add(stripe.mesh({ material: cloth }));
    holder.add(ring);
    rings.push(ring);
    holder = ring;
  }
  group.add(swivel);
  obstacles.push({ x, z, radius: 0.4 });
  return time => {
    const wind = 0.55 + 0.45 * Math.sin(time * 0.31) * Math.sin(time * 0.17 + 1);
    swivel.rotation.y = 0.9 + Math.sin(time * 0.21) * 0.45;
    rings.forEach((ring, i) => {
      ring.rotation.x = (1 - wind) * 0.3 + Math.sin(time * 3.1 - i * 0.9) * 0.05 * wind;
      ring.rotation.y = Math.sin(time * 2.3 - i) * 0.06 * wind;
    });
  };
}

/** The stones, the drums the plane is filled from, and a crate or two by the tree. */
function dressing(parts, obstacles) {
  const random = createRandom(8601);
  const stone = (x, z, size) => {
    if (SAVANNA.wayAt(x, z, 1.4)) return;
    parts.add(new THREE.IcosahedronGeometry(1, 1), random() < 0.5 ? '#e8e3d6' : '#dcd5c4', {
      x,
      y: terrainHeight(x, z) + size * 0.3,
      z,
      rx: random() * 3,
      ry: random() * 6,
      sx: size * (0.9 + random() * 0.4),
      sy: size * 0.7,
      sz: size,
    });
  };
  for (let x = strip.x0; x <= strip.x1; x += 18)
    for (const side of [-1, 1]) stone(x, strip.z + side * (strip.half + 0.6), 0.26 + random() * 0.1);
  for (const x of [strip.x0, strip.x1]) for (let k = -3; k <= 3; k++) stone(x, strip.z + k * 3, 0.24 + random() * 0.08);
  const [dx, dz] = [STAND.x + 8.5, STAND.z + 7];
  [
    [0, 0, '#7d3b2b'],
    [0.75, 0.25, '#6f7a5a'],
    [0.3, 0.8, '#7d3b2b'],
  ].forEach(([x, z, tone]) => {
    const y = terrainHeight(dx + x, dz + z);
    parts.add(new THREE.CylinderGeometry(0.3, 0.3, 0.88, 14), tone, { x: dx + x, y: y + 0.44, z: dz + z });
    for (const at of [0.3, 0.6])
      parts.add(new THREE.TorusGeometry(0.3, 0.022, 5, 14), tone, { x: dx + x, y: y + at, z: dz + z, rx: Math.PI / 2 });
    parts.add(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 7), '#3a3733', { x: dx + x + 0.16, y: y + 0.89, z: dz + z });
  });
  const [cx, cz] = [dx - 1.6, dz + 0.9];
  parts.add(new THREE.BoxGeometry(0.9, 0.5, 0.6), '#8f7350', {
    x: cx,
    y: terrainHeight(cx, cz) + 0.25,
    z: cz,
    ry: 0.4,
  });
  parts.add(new THREE.BoxGeometry(0.6, 0.4, 0.5), '#9c8160', { x: cx, y: terrainHeight(cx, cz) + 0.7, z: cz, ry: 0.1 });
  obstacles.push({ x: dx + 0.3, z: dz + 0.3, radius: 0.9 }, { x: cx, z: cz, radius: 0.7 });
}

/** Whether a car is where the plane needs to be on the ground. */
const inTheWay = player =>
  player &&
  ((Math.abs(player.z - strip.z) < strip.half + 9 && player.x > strip.x0 - 40 && player.x < strip.x1 + 14) ||
    carFrom(player, STAND.x - 6, STAND.z - 9) < 15);

export function buildStrip(group, obstacles) {
  const parts = new PartsBuilder();
  dressing(parts, obstacles);
  const blow = windsock(group, parts, obstacles, STAND.x - 40, strip.z + strip.half + 5);
  group.add(parts.mesh());
  const found = model('bushplane');
  if (!found) return { update: dt => blow(dt) };
  const plane = new THREE.Group();
  // It turns about where its main wheels stand, and tips up on them.
  const tipped = new THREE.Group();
  const body = drawModel(found, { material: smoothColorMaterial, far: 130 });
  tipped.scale.setScalar(LARGE);
  tipped.add(body);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 26), blur);
  disc.position.set(0, 1.62, -2.62);
  disc.rotation.x = SITS;
  disc.visible = false;
  tipped.add(disc);
  plane.add(tipped);
  plane.rotation.order = 'YXZ';
  group.add(plane);
  const solids = [
    { x: 0, z: 0, radius: 1.5, along: -1.6 },
    { x: 0, z: 0, radius: 1.5, along: 0.4 },
    { x: 0, z: 0, radius: 0.9, along: 3.6 },
  ];
  const [spot, ahead, before] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let [time, s, speed, rests, bank, turns] = [0, 0, 0, 40, 0, 0];
  // Whether its engine runs and how hard it works, 0 to 1: each takes a moment to come and to go.
  let [runs, works] = [0, 0];
  let heading = null;

  function place(dt) {
    const { curve, length } = FLIGHT;
    curve.getPointAt(clamp(s / length, 0, 1), spot);
    curve.getPointAt(clamp((s + 3) / length, 0, 1), ahead);
    curve.getPointAt(clamp((s - 3) / length, 0, 1), before);
    spot.y = Math.max(0, spot.y);
    const way = Math.atan2(-(ahead.x - before.x), -(ahead.z - before.z));
    const turned = heading === null ? 0 : Math.atan2(Math.sin(way - heading), Math.cos(way - heading));
    heading = way;
    const flies = smoothstep(spot.y, 0.5, 5);
    if (dt > 0) bank = damp(bank, clamp((turned / dt) * 1.7, -0.62, 0.62) * flies, 1.6, dt);
    const ground = lerp(terrainHeight(spot.x, spot.z), strip.level, smoothstep(spot.y, 0, 6));
    // Its tail comes up as it gathers speed, and goes down again as it slows.
    const tail = 1 - smoothstep(speed, 7, 14);
    const climb = Math.atan2(ahead.y - before.y, Math.hypot(ahead.x - before.x, ahead.z - before.z));
    plane.position.set(spot.x, ground + spot.y + Math.sin(time * 0.8) * 0.25 * flies, spot.z);
    plane.rotation.set(climb * 0.9 * flies + Math.sin(time * 1.1) * 0.012 * flies, way, bank);
    tipped.rotation.x = -SITS * (1 - tail);
    const low = spot.y < 1.6;
    for (const solid of solids) {
      solid.x = low ? spot.x + Math.sin(way) * solid.along * LARGE : 1e6;
      solid.z = low ? spot.z + Math.cos(way) * solid.along * LARGE : 1e6;
    }
  }
  place(0);
  return {
    colliders: solids,
    /** For tests and pictures: where it is on its way round, and how far round that is; and has it be `share` of the way. */
    get at() {
      return { s, length: FLIGHT.length, position: plane.position, flying: s > LIFTS && s < LANDS };
    },
    put(share) {
      s = share * FLIGHT.length;
      speed = s > LIFTS && s < LANDS ? 20 : 3;
      heading = null;
      place(0);
    },
    /** How its engine is heard from `eye`: how loud, 0 to 1, how fast it beats, that it is a plane's, and where it is. */
    engineSound(eye) {
      const near = Math.max(0, 1 - plane.position.distanceTo(eye) / HEARD);
      return {
        level: LOUD * near * runs * (0.45 + 0.55 * works),
        rate: 18 + 22 * works * runs,
        plane: true,
        at: plane.position,
      };
    },
    update(dt, night, player) {
      time += dt;
      blow(time);
      const busy = inTheWay(player);
      // Slow over the ground, flat out to take off, and easing back once it is round and on its way down.
      const wants = s < LIFTS ? smoothstep(speed, 4, 12) : s < HOLDS.from ? 0.8 : s < LANDS ? 0.35 : 0;
      runs = damp(runs, s > 0 ? 1 : 0, 1.2, dt);
      works = damp(works, s > 0 ? wants : 0, 0.8, dt);
      if (s === 0) {
        rests -= dt;
        if (rests > 0 || busy || night > 0.35) {
          if (rests <= 0) rests = 6;
          disc.visible = false;
          return;
        }
        s = 0.01;
      }
      // As fast as the route says for where it is, and still on the ground for a car that is in its way.
      let i = 0;
      while (i + 2 < FLIGHT.at.length && FLIGHT.at[i + 1] < s) i++;
      const t = clamp((s - FLIGHT.at[i]) / (FLIGHT.at[i + 1] - FLIGHT.at[i]), 0, 1);
      let wanted = Math.max(0.7, lerp(ROUTE[i][3], ROUTE[i + 1][3], t));
      const down = s < LIFTS - 25 || s > LANDS;
      if (down && player) {
        const [fx, fz] = [-Math.sin(plane.rotation.y), -Math.cos(plane.rotation.y)];
        const [dx, dz] = [player.x - spot.x, player.z - spot.z];
        const along = dx * fx + dz * fz;
        if (along > -3 && along < 14 + speed * 3 && Math.abs(dx * fz - dz * fx) < 9) wanted = 0;
      }
      speed = damp(speed, wanted, wanted < speed ? 1.6 : 0.7, dt);
      const was = s;
      s += speed * dt;
      // With somebody on the strip it goes round once more before it lands.
      if (busy && was < HOLDS.from && s >= HOLDS.from) s = HOLDS.back;
      if (s >= FLIGHT.length - 0.4) {
        [s, speed, rests] = [0, 0, RESTS];
        place(0);
        disc.visible = false;
        return;
      }
      place(dt);
      disc.visible = true;
      turns += dt * 31;
      disc.rotation.z = turns;
    },
  };
}
