// The winter's ground and the colours of what stands in it: deep snow, white on the crests of
// its drifts and a cool blue-lavender in their hollows, bare grey rock where the ground is too
// steep for it to lie, and tufts of grass frosted pale blue; and the tints of the birches and
// firs, whose crowns are loaded with snow.
import * as THREE from 'three';
import { fractalNoise, smoothstep, valueNoise } from '../core/math.js';
import { LOFOTEN, winterness } from './layout.js';

const SNOW = new THREE.Color('#eef5ff');
const HOLLOW = new THREE.Color('#9fb8e0');
const FROST = new THREE.Color('#6f8fd0');
const BARE = new THREE.Color('#8e929c');
const tone = new THREE.Color();

/**
 * Colours the ground at a point by how wintry it is, `winter` from 0 to 1 (see groundColor in
 * groundcolor.js). `up` is 1 on level ground. Returns what is left of `grass`, which only grows in
 * tufts out of the snow, in patches a few metres across.
 */
export function winterGround(x, z, up, winter, out, grass) {
  // Drifts: broad swells and finer ripples, so the white is blue in the lee of each.
  const drift = fractalNoise(x / 31 + 7.3, z / 23 + 2.9, 3, 151);
  // On a slope the snow slides rather than drifts, and seen from below its hollows would be smears.
  const drifts = 0.3 + 0.7 * smoothstep(up, 0.86, 0.95);
  const lee =
    drifts * (smoothstep(drift, 0.6, 0.4) * 0.95 + smoothstep(valueNoise(x / 90, z / 70, 157), 0.55, 0.3) * 0.3);
  tone.copy(SNOW).lerp(HOLLOW, lee);
  // Steep ground is swept bare, in patches, rather than all of it at once.
  const swept = smoothstep(up, 0.86, 0.7) * smoothstep(fractalNoise(x / 6, z / 6, 2, 163), 0.2, 0.5);
  const tufts =
    smoothstep(fractalNoise(x / 6.5 + 1.1, z / 6.5 + 4.7, 2, 167), 0.5, 0.68) *
    smoothstep(fractalNoise(x / 45 + 9, z / 45 + 3, 2, 173), 0.3, 0.55);
  tone.lerp(FROST, tufts * 0.85 * drifts);
  out.lerp(tone, winter * (1 - swept * 0.9));
  if (swept > 0) out.lerp(BARE, winter * swept * 0.75);
  return grass * (1 - winter * (1 - tufts * (1 - swept)));
}

/**
 * Tints for the crowns, as [hue, saturation, lightness] and how far each may vary: the crowns
 * are painted pale, so these come out powdery blue-white. Firs have their boughs loaded with snow.
 */
export const WINTER_TINTS = {
  birch: [0.6, 0.5, 0.88, 0.03, 0.1, 0.04],
  fir: [0.6, 0.65, 0.86, 0.03, 0.08, 0.06],
  grass: [0.62, 0.6, 0.66, 0.025, 0.08, 0.05],
};

const LYING = new THREE.Color('#f1f6ff');
const lying = new THREE.Color();
const [cornerA, cornerB, cornerC, facing] = [0, 1, 2, 3].map(() => new THREE.Vector3());

/**
 * How far up the triangle that starts at corner `i` looks, from -1 to 1. That is the triangle's own way of facing,
 * not what its corners say: a rounded post's corners at its head all lean upwards, and its sides would be snowed on.
 */
function lookingUp(position, normal, i) {
  cornerA.fromBufferAttribute(position, i);
  facing
    .crossVectors(
      cornerB.fromBufferAttribute(position, i + 1).sub(cornerA),
      cornerC.fromBufferAttribute(position, i + 2).sub(cornerA),
    )
    .normalize();
  const outward =
    facing.x * (normal.getX(i) + normal.getX(i + 1) + normal.getX(i + 2)) +
    facing.y * (normal.getY(i) + normal.getY(i + 1) + normal.getY(i + 2)) +
    facing.z * (normal.getZ(i) + normal.getZ(i + 1) + normal.getZ(i + 2));
  return outward < 0 ? -facing.y : facing.y;
}

/**
 * Lays snow on the tops of what a PartsBuilder has made, in the winter: every face that looks
 * up goes white-blue, by how wintry it is where it stands, a little patchy from one part to the
 * next so the planks aren't all alike. Anywhere else the parts are left as they were.
 */
export function snowOver(parts) {
  for (const [n, part] of parts.parts.entries()) {
    const { position, normal, color } = part.attributes;
    for (let i = 0; i < position.count; i += 3) {
      if (lookingUp(position, normal, i) < 0.5) continue;
      const winter = winterness(
        (position.getX(i) + position.getX(i + 1) + position.getX(i + 2)) / 3,
        (position.getZ(i) + position.getZ(i + 1) + position.getZ(i + 2)) / 3,
      );
      if (winter <= 0) continue;
      const amount = winter * (0.75 + 0.25 * valueNoise(n * 1.7, i * 0.01, 241));
      for (let k = 0; k < 3; k++) {
        lying.fromBufferAttribute(color, i + k).lerp(LYING, amount);
        color.setXYZ(i + k, lying.r, lying.g, lying.b);
      }
    }
  }
}

const COAST_ROCK = new THREE.Color('#4d535f');
const COAST_ROCK_PALE = new THREE.Color('#6c7380');
const COAST_SNOW = new THREE.Color('#dfe8f8');
const rockTone = new THREE.Color();

/**
 * Turns the steep ground round the Lofoten coast to the dark grey rock of its mountains, with
 * snow left lying in streaks down it. `out` is the colour so far; `up` is 1 on level ground. The
 * snow on the flat coast is left as it is.
 */
export function coastRock(x, z, up, out) {
  if (Math.hypot(x - LOFOTEN.x, z - LOFOTEN.z) > LOFOTEN.radius + 600) return;
  const steep = smoothstep(up, 0.93, 0.7);
  if (steep <= 0) return;
  // Streaks running down the slope: stretched along the way the ground falls, which is mostly
  // away from the coast's middle.
  const [dx, dz] = [x - LOFOTEN.x, z - LOFOTEN.z];
  const along = (dx * 0.7 + dz * 0.71) / 5;
  const across = (dx * 0.71 - dz * 0.7) / 26;
  const streak = smoothstep(fractalNoise(across + 3.1, along * 0.15 + 8.4, 3, 181), 0.5, 0.64);
  rockTone.copy(COAST_ROCK).lerp(COAST_ROCK_PALE, valueNoise(x / 9, z / 9, 187));
  out.lerp(rockTone.lerp(COAST_SNOW, streak * 0.9), steep);
}
