// The savanna after dark: the eyes of whatever stands in the light of the headlamps shine back at the car, and fireflies
// come out over the reeds and along the river.
import * as THREE from 'three';
import { clamp, createRandom, smoothstep } from '../../core/math.js';
import { glowMaterial, glowPoints, setGlow } from '../glow.js';
import { SAVANNA_LIE } from '../savanna.js';
import { terrainHeight } from '../terrain.js';
import { SHINE } from './savanna-beasts.js';

/** The most eyes that shine at once. */
const EYES = 80;
/** How far the light goes for this, in metres, and how wide it is either way. */
const FAR = 105;
const WIDE = 0.5;

const eyeGlow = glowMaterial('#d8ec9c', 1);
const flyGlow = glowMaterial('#c6e060', 0.9);

/** Points that move: `count` of them, all out until `size` says otherwise. */
function points(count, material, group, { x, z, reach }) {
  const found = glowPoints(
    Array.from({ length: count }, () => ({ at: [x, 0, z], size: 0 })),
    material,
  );
  for (const id of ['position', 'facing', 'size']) found.geometry.attributes[id].setUsage(THREE.DynamicDrawUsage);
  found.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, terrainHeight(x, z), z), reach);
  group.add(found);
  return found;
}

/** Where fireflies gather: [x, z, how far about, how many]. */
function gathers() {
  const { river, hole } = SAVANNA_LIE;
  const spots = [[hole.x - 20, hole.z - 24, 13, 26]];
  for (const [x, z] of [
    [-2878, -396],
    [-2838, -392],
    [-2700, -330],
  ]) {
    const { x: rx, z: rz } = river.at(river.nearest(x, z).s);
    spots.push([rx, rz, 15, 24]);
  }
  return spots;
}

export function buildNight(group) {
  const { hole } = SAVANNA_LIE;
  const eyes = points(EYES, eyeGlow, group, { ...hole, reach: 900 });
  const random = createRandom(8701);
  const flies = gathers().flatMap(([x, z, about, count]) =>
    Array.from({ length: count }, () => {
      const [a, r] = [random() * Math.PI * 2, Math.sqrt(random()) * about];
      const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
      return {
        x: px,
        z: pz,
        y: terrainHeight(px, pz) + 0.5 + random() * 2,
        a: random() * 50,
        rate: 0.7 + random() * 0.6,
      };
    }),
  );
  const swarm = points(flies.length, flyGlow, group, { ...hole, reach: 900 });
  let time = 0;

  function gleam(player) {
    const { position, facing, size } = eyes.geometry.attributes;
    let n = 0;
    const [fx, fz] = [-Math.sin(player?.heading ?? 0), -Math.cos(player?.heading ?? 0)];
    for (const herd of player ? SHINE.herds : []) {
      for (let i = 0; i < herd.count && n < EYES; i++) {
        const [x, y, z] = [herd.at[i * 3], herd.at[i * 3 + 1], herd.at[i * 3 + 2]];
        const [dx, dz] = [x - player.x, z - player.z];
        const off = Math.hypot(dx, dz);
        if (off < 3 || off > FAR) continue;
        const beside = Math.acos(clamp((dx * fx + dz * fz) / off, -1, 1));
        const lit = (1 - smoothstep(beside, WIDE * 0.6, WIDE)) * (1 - smoothstep(off, FAR * 0.7, FAR));
        if (lit < 0.02) continue;
        position.setXYZ(n, x, y, z);
        facing.setXYZ(n, herd.facing[i * 3], herd.facing[i * 3 + 1], herd.facing[i * 3 + 2]);
        size.setX(n++, (0.05 + off * 0.0042) * lit);
      }
    }
    eyes.geometry.setDrawRange(0, n);
    eyes.visible = n > 0;
    if (n) position.needsUpdate = facing.needsUpdate = size.needsUpdate = true;
  }

  return {
    eyes,
    swarm,
    update(dt, night, player) {
      time += dt;
      const dark = smoothstep(night, 0.4, 0.8);
      SHINE.lit = dark > 0.02;
      setGlow(eyeGlow, dark);
      setGlow(flyGlow, dark * 0.9);
      swarm.visible = dark > 0.02;
      if (!SHINE.lit) {
        eyes.visible = false;
        return;
      }
      gleam(player);
      const { position, size } = swarm.geometry.attributes;
      flies.forEach((fly, i) => {
        const t = time * 0.4 * fly.rate + fly.a;
        position.setXYZ(
          i,
          fly.x + (Math.sin(t) + Math.sin(t * 0.43 + 2)) * 1.1,
          fly.y + Math.sin(t * 0.77 + 1) * 0.4,
          fly.z + (Math.cos(t * 0.9) + Math.sin(t * 0.31)) * 1.1,
        );
        size.setX(i, 0.34 * (0.5 + 0.5 * Math.sin(t * 3.1 + fly.a * 7)) ** 3);
      });
      position.needsUpdate = size.needsUpdate = true;
    },
  };
}
