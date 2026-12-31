// The geyser and the hot pools round it. A pool is a bowl of clear blue water, going down into the dark in its
// middle, with rims of pale crust round it one below the other, stained orange and ochre where the hot water
// runs over. The geyser's own goes through the same turn again and again (see geyserAt): it breathes, sinks,
// heaves itself up into a blue dome, bursts, and is drawn back with a sigh.
import * as THREE from 'three';
import { createRandom, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { Faces } from './highlands-faces.js';

const CRUST = new THREE.Color('#d8cfbd');
const GREY = new THREE.Color('#aaa69c');
const ORANGE = new THREE.Color('#c07a3a');
const OCHRE = new THREE.Color('#b99a5c');
const SHALLOW = new THREE.Color('#8fd8d4');
const WATER = new THREE.Color('#2f9fc0');
const SHAFT = new THREE.Color('#0d3f5c');
const UP = new THREE.Vector3(0, 1, 0);

/** How high the geyser throws, metres, and the seconds of its turn: from the first swell to the last drop falling. */
export const THROW = 26;
export const RISING = 2.4;
export const SPOUT = 7.5;

/**
 * What the geyser is doing `t` seconds after its water began to heave, `strong` (0 to 1) being how good a one this is:
 * { level, dome, height, wide, steam }: how high its water stands in the bowl, how high the dome over it is, how high the
 * column is thrown and how wide it is at its foot, metres, and how thick the steam, 0 to 1. Before 0 it breathes.
 */
export function geyserAt(t, strong = 1) {
  if (t < 0) {
    const breath = Math.sin(t * 1.3) * 0.6 + Math.sin(t * 0.47 + 1) * 0.4;
    // Just before it goes, the water sinks out of the bowl.
    const sinking = smoothstep(t, -5, -0.6);
    return { level: breath * 0.07 - sinking * 0.28, dome: 0, height: 0, wide: 0, steam: 0.16 + 0.05 * breath };
  }
  const top = THROW * lerp(0.55, 1, strong);
  const swell = smoothstep(t, 0, RISING * 0.8) * (1 - smoothstep(t, RISING * 0.86, RISING));
  const since = t - RISING;
  let height = 0;
  if (since > 0 && since < SPOUT) {
    // One great throw that is up in a second, and two or three lesser ones on its way down.
    const throwOf = (start, long, high) => {
      const u = (since - start) / long;
      return u > 0 && u < 1 ? high * (1 - (2 * Math.min(1, u * 0.86 + 0.07) - 1) ** 2) ** 0.8 : 0;
    };
    height = Math.max(throwOf(-0.15, 4.4, top), throwOf(1.9, 3.4, top * 0.62), throwOf(3.9, 2.9, top * 0.34));
  }
  const spent = smoothstep(since, 0.4, SPOUT * 0.7);
  return {
    level:
      since < 0
        ? lerp(-0.28, 0.1, smoothstep(t, 0, RISING))
        : lerp(0.1, -0.75, spent) * (1 - smoothstep(since, SPOUT, SPOUT + 14)),
    dome: swell * 1.5,
    height,
    wide: height > 0 ? 1.5 + 0.045 * height : 0,
    steam:
      since < 0
        ? 0.2 + swell * 0.2
        : Math.max(0.16, smoothstep(since, 0, 1) * (1 - smoothstep(since, SPOUT * 0.8, SPOUT + 16))),
  };
}

/** The dome of water just before it bursts: one metre high and one across from its middle, to be scaled, smooth and blue. */
export function domeGeometry() {
  const geometry = new THREE.SphereGeometry(1, 18, 7, 0, Math.PI * 2, 0, Math.PI / 2);
  const { position } = geometry.attributes;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++)
    WATER.clone()
      .lerp(SHALLOW, position.getY(i) ** 2)
      .toArray(colors, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.deleteAttribute('uv');
  return geometry;
}

/**
 * The column it throws: one metre high, to be stretched, a ragged bundle of jets, one in the middle and the others
 * falling short of it, each a spike that widens a little and ends in points. White, a shade bluer at its foot.
 */
export function spoutGeometry(seed = 1) {
  const random = createRandom(seed * 71 + 5);
  const faces = new Faces();
  const [low, high] = [new THREE.Color('#bfe0ea'), new THREE.Color('#fbfdfd')];
  const jets = [
    [0, 0, 1, 1],
    ...Array.from({ length: 5 }, (_, i) => {
      const a = (i / 5) * Math.PI * 2 + random();
      const off = 0.32 + random() * 0.2;
      return [Math.cos(a) * off, Math.sin(a) * off, 0.5 + random() * 0.38, 0.5 + random() * 0.2];
    }),
  ];
  const sides = 8;
  for (const [x, z, tall, wide] of jets) {
    // Its top is a round head of spray: the last two metres of a throw of 26.
    const levels = [0, 0.1, 0.22, 0.35, 0.48, 0.61, 0.74, 0.86, 0.94, 0.985];
    const widths = [0.95, 0.72, 0.62, 0.66, 0.58, 0.64, 0.56, 0.54, 0.38, 0.16];
    const rings = levels.map((t, k) =>
      Array.from({ length: sides }, (_, i) => {
        const a = (i / sides) * Math.PI * 2 + k * 0.25;
        const r = wide * widths[k] * (0.74 + random() * 0.5);
        // Those round the outside spread as they go up.
        return {
          x: x * (1 + t * 0.4) + Math.cos(a) * r,
          y: tall * t + (k ? (random() - 0.5) * 0.03 : 0),
          z: z * (1 + t * 0.4) + Math.sin(a) * r,
          t,
        };
      }),
    );
    const tip = { x: x * 1.42, y: tall, z: z * 1.42, t: 1 };
    const tone = p => low.clone().lerp(high, smoothstep(p.t, 0, 0.5));
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      for (let k = 0; k < rings.length - 1; k++) {
        const [a, b, c, d] = [rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]];
        faces.quad(a, b, c, d, [tone(a), tone(b), tone(c), tone(d)], {
          x: (a.x + b.x) / 2 - x * (1 + a.t * 0.4),
          y: 0,
          z: (a.z + b.z) / 2 - z * (1 + a.t * 0.4),
        });
      }
      const [a, b] = [rings.at(-1)[i], rings.at(-1)[j]];
      faces.triangle(a, b, tip, [tone(a), tone(b), high], {
        x: (a.x + b.x) / 2 - tip.x,
        y: 0.2,
        z: (a.z + b.z) / 2 - tip.z,
      });
    }
  }
  return faces.geometry(80);
}

/**
 * The crust of a pool `radius` metres across from its middle to the water's edge, its middle at (0, 0) with the ground at 0: { crust, water }.
 * `runs` is the direction, in radians, that it spills over in, and `steps` how many rims it has. The crust stands `rise` high. The
 * water is a sheet 5 cm under the innermost rim, with its depth painted on it.
 */
export function poolGeometry({ radius, seed = 1, runs = 0, steps = 3, rise = 0.34 }) {
  const sides = Math.max(16, Math.round(radius * 7));
  const [crust, water] = [new Faces(), new Faces()];
  const edge = a => 1 + (valueNoise(Math.cos(a) * 1.4 + seed * 3.1, Math.sin(a) * 1.4, seed) - 0.5) * 0.42;
  /** How far this side of the pool is from the one it runs over on, 1 there and 0 away from it. */
  const spill = a => smoothstep(Math.cos(a - runs), 0.35, 0.95);
  // From the water outwards: up on to the rim, level, and down a step, and so on to the ground.
  const profile = [
    [0.9, -0.3],
    [1, 0],
    [1.07, 0.02],
  ];
  for (let k = 1; k <= steps; k++) {
    const [out, down] = [1.07 + (k / steps) * 0.85, -(k / steps)];
    profile.push([out - 0.2, down + 1 / steps - 0.1], [out - 0.16, down + 0.12], [out, down + 0.05]);
  }
  profile.push([2.1, -1.35]);
  const ring = ([out, up], k) =>
    Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2;
      const over = spill(a);
      const wobble = k > 2 ? 1 + (valueNoise(Math.cos(a) * 2.6 + k, Math.sin(a) * 2.6, seed + 3) - 0.5) * 0.16 : 1;
      const r = radius * edge(a) * (1 + (out - 1) * (1 + over * 0.9)) * wobble;
      const y = rise * (1 + up) + (k > 2 && k < profile.length - 1 ? (valueNoise(a * 5, k, seed + 4) - 0.5) * 0.05 : 0);
      const color = CRUST.clone().lerp(GREY, smoothstep(-up, 0.2, 1) * 0.75);
      color.lerp(over > 0.55 ? ORANGE : OCHRE, over * 0.8 * smoothstep(out, 1.02, 1.2));
      if (k === 0) color.lerp(SHALLOW, 0.6);
      return { x: Math.cos(a) * r, y, z: Math.sin(a) * r, color };
    });
  const rings = profile.map(ring);
  for (let k = 0; k < rings.length - 1; k++) {
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const [a, b, c, d] = [rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]];
      const out = k ? { x: a.x * 0.2, y: 1, z: a.z * 0.2 } : { x: -a.x, y: 1, z: -a.z };
      crust.quad(a, b, c, d, [a.color, b.color, c.color, d.color], out);
    }
  }
  const surface = rise - 0.05;
  const depths = [
    [0.99, SHALLOW],
    [0.72, WATER],
    [0.36, SHAFT.clone().lerp(WATER, 0.35)],
  ];
  const sheet = depths.map(([r, color]) =>
    Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2;
      return { x: Math.cos(a) * radius * edge(a) * r, y: surface, z: Math.sin(a) * radius * edge(a) * r, color };
    }),
  );
  const middle = { x: 0, y: surface, z: 0 };
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    for (let k = 0; k < 2; k++) {
      const [a, b, c, d] = [sheet[k][i], sheet[k][j], sheet[k + 1][j], sheet[k + 1][i]];
      water.quad(a, b, c, d, [a.color, b.color, c.color, d.color], UP);
    }
    const [a, b] = [sheet[2][i], sheet[2][j]];
    water.triangle(a, b, middle, [a.color, b.color, SHAFT], UP);
  }
  return { crust: crust.geometry(38), water: water.geometry() };
}
