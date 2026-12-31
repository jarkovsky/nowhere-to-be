// The passes: the stretch of each far land's road that goes through the mountains, from the fence of
// the land it leaves to the fence of its own. This is their ground: grass, moss and heath wherever a
// slope would hold them and rock where none would, turning along the way from the colours of the
// land behind to those of the land ahead. It is asked of by the colouring of the world's ground (see
// groundcolor.js) and of the far lands' own (see farfields.js), and by what is planted there (see
// landmarks/passes.js), so that they all agree.
import * as THREE from 'three';
import { fractalNoise, smoothstep, valueNoise } from '../core/math.js';
import { FAR_LANDS } from './farlands.js';

/** Colours by name, as three of them: what most of the ground is, broad patches of a second and smaller ones of a third. */
const TONES = Object.fromEntries(
  Object.entries({
    // Golden meadow, green where it is damp, and bracken gone over.
    autumn: ['#cda656', '#7f9a4a', '#b98a4c'],
    // The rock town's heath: pale grass, bilberry and heather.
    heath: ['#b3a65c', '#8d9250', '#9a6a4e'],
    // Rough olive grass and sedge, with ferns.
    sedge: ['#8f9648', '#6c863c', '#b3a254'],
    // Lush grass and moss under the first of the rainforest.
    jungle: ['#6f9440', '#54803a', '#8a9c48'],
    // Tundra: straw, moss, and bearberry turned red.
    tundra: ['#a59a5c', '#7d8450', '#96583c'],
    // The spruce forest's floor: moss, bilberry and pale grass.
    spruce: ['#8c8a4e', '#66793c', '#a98f56'],
    // Red sand with sage on it.
    desert: ['#c78a5f', '#a89a6c', '#d6a878'],
    // Tall dry grass over red earth.
    savanna: ['#c9b06c', '#b99c5e', '#a87a55'],
    // What shows between the drifts high up: dead grass and stones.
    fell: ['#9a9468', '#83875a', '#8f8a80'],
    // Black sand and moss.
    moss: ['#5b5757', '#8c9c3f', '#6b7a3c'],
  }).map(([name, tones]) => [name, tones.map(tone => new THREE.Color(tone))]),
);

/**
 * Each pass: how far along its road the ground begins to rise beside it, and where it leaves the near land's fence; what grows behind and ahead of
 * it, and its rock: the stone itself, a warmer stone some of its beds are of, and what grows on it. The walls of blocks
 * beside the road go up as far as the slope does, unless it says how far out from the road the last of them are, `walled`:
 * seen from out in open country, square on, blocks all the way up a mountain are a wall of bricks.
 */
const PLANS = {
  swamp: { starts: 76, leaves: 224, behind: 'autumn', ahead: 'sedge', rock: ['#aea38f', '#bca27a', '#7f8751'] },
  rainforest: { starts: 28, leaves: 68, behind: 'autumn', ahead: 'jungle', rock: ['#ab9e8c', '#b89a76', '#66833f'] },
  northwoods: { starts: 335, leaves: 391, behind: 'heath', ahead: 'tundra', rock: ['#aba59f', '#b5a48d', '#8f9160'] },
  canyonlands: { starts: 26, leaves: 63, behind: 'autumn', ahead: 'desert', rock: ['#b5694a', '#d0a07a', '#a55a40'] },
  savanna: {
    walled: 60,
    starts: 26,
    leaves: 63,
    behind: 'spruce',
    ahead: 'savanna',
    rock: ['#b0876a', '#bd7f5c', '#a08a55'],
  },
  highlands: {
    walled: 60,
    starts: 14,
    leaves: 47,
    behind: 'fell',
    ahead: 'moss',
    rock: ['#77757a', '#8b7f78', '#8a9548'],
  },
};

/** How far out from the road the ground is the pass's own, and how much further it goes over into the mountains'. */
export const PASS_WIDE = { own: 96, fades: 70 };
/** How far out from the road the slopes are planted with the pass's own trees, and not with what the land ahead has on its mountains. */
export const PLANTED = 165;

export const PASSES = FAR_LANDS.map(land => {
  const { starts, leaves, behind, ahead, rock, walled } = PLANS[land.id];
  const { road, entry } = land;
  const reach = PASS_WIDE.own + PASS_WIDE.fades;
  const along = road.samples.filter(p => p.s > starts - 10 && p.s < entry + 60);
  const [xs, zs] = [along.map(p => p.x), along.map(p => p.z)];
  return {
    land,
    road,
    starts,
    leaves,
    entry,
    behind: TONES[behind],
    ahead: TONES[ahead],
    rock: rock.map(tone => new THREE.Color(tone)),
    walled,
    box: [Math.min(...xs) - reach, Math.max(...xs) + reach, Math.min(...zs) - reach, Math.max(...zs) + reach],
  };
});

/** How far along a pass a point `s` metres along its road is: 0 where it leaves the near land, 1 at its own. */
export const progress = (pass, s) => smoothstep(s, pass.leaves + 20, pass.entry - 30);

/** The pass a point is in, how far along its road and from the middle of it, and how much of the ground there is the pass's, from 0 to 1; or null. */
export function passAt(x, z) {
  for (const pass of PASSES) {
    const [x0, x1, z0, z1] = pass.box;
    if (x < x0 || x > x1 || z < z0 || z > z1) continue;
    const { s, distance } = pass.road.nearest(x, z);
    // Short of the near land's fence only the banks the road is cut through are.
    const past = smoothstep(s, pass.leaves - 26, pass.leaves + 14);
    const banks = smoothstep(s, pass.starts, pass.starts + 30) * smoothstep(distance, 6, 11);
    const own =
      Math.max(
        past * (1 - smoothstep(distance, PASS_WIDE.own, PASS_WIDE.own + PASS_WIDE.fades)),
        banks * (1 - smoothstep(distance, 26, 50)),
      ) *
      (1 - smoothstep(s, pass.entry - 30, pass.entry + 16));
    if (own > 0) return { pass, s, distance, own };
  }
  return null;
}

export const SNOW = new THREE.Color('#e9f0fa');
/** How much of the ground lies under snow where it is as snowy as `snow` and faces up as far as `up`: it lies in drifts, with the ground showing between them. */
export function snowLies(x, z, up, snow) {
  const drift = fractalNoise(x / 17 + 4.4, z / 17 + 9.7, 2, 7831) - 0.5;
  return smoothstep(snow * 0.72 + drift * 1.7, 0.42, 0.56) * smoothstep(snow, 0.02, 0.3) * smoothstep(up, 0.6, 0.82);
}

const [tone, stone] = [new THREE.Color(), new THREE.Color()];

/** The colour of what grows in a pass at a point `t` of the way through it, into `out`, before any rock or snow. */
export function passMeadow({ behind, ahead }, t, x, z, out) {
  // The two lands run into each other in patches, rather than everything turning at once.
  const turned = smoothstep(t + (fractalNoise(x / 44 + 2.7, z / 44 + 5.1, 2, 7801) - 0.5) * 0.9, 0.25, 0.75);
  const broad = smoothstep(fractalNoise(x / 58 + 1.3, z / 58 + 8.4, 2, 7803), 0.42, 0.6);
  const small = smoothstep(fractalNoise(x / 23 + 6.2, z / 23 + 3.9, 2, 7807), 0.54, 0.7);
  out
    .copy(behind[0])
    .lerp(behind[1], broad)
    .lerp(behind[2], small * 0.7);
  tone
    .copy(ahead[0])
    .lerp(ahead[1], broad)
    .lerp(ahead[2], small * 0.7);
  return out.lerp(tone, turned).multiplyScalar(0.92 + 0.16 * valueNoise(x / 8.3, z / 8.3, 7811));
}

/** How much of the ground is rock where it faces up as far as `up` (1 is level): turf holds on to all but the steepest of it. */
export const bareRock = (x, z, up) => smoothstep(up + (valueNoise(x / 13, z / 13, 7817) - 0.5) * 0.2, 0.66, 0.5);

/**
 * Colours the ground in a pass, `h` high and facing up as far as `up`, over what it would be there,
 * `out`, which was `grass` grassy, and gives back how grassy it is now. What is already snowed on, as
 * far as `snow` from 0 to 1, stays so on level ground, in drifts with the heath showing between them.
 */
export function passGround(found, x, z, up, snow, out, grass) {
  const { pass, s, distance, own } = found;
  const t = progress(pass, s);
  const meadow = new THREE.Color();
  passMeadow(pass, t, x, z, meadow);
  // Darker and greener at the foot of the walls, where the water runs down to.
  const foot = smoothstep(distance, 9, 15) * (1 - smoothstep(distance, 22, 40));
  meadow.lerp(tone.copy(pass.rock[2]), foot * 0.25);
  const bare = bareRock(x, z, up);
  stone.copy(pass.rock[0]).lerp(pass.rock[1], valueNoise(x / 19, z / 19, 7823) * 0.7);
  stone.lerp(pass.rock[2], smoothstep(fractalNoise(x / 15, z / 15, 2, 7829), 0.46, 0.62) * 0.55);
  meadow.lerp(stone, bare * 0.92);
  let grown = 1 - bare;
  if (snow > 0) {
    const lies = snowLies(x, z, up, snow);
    meadow.lerp(SNOW, lies);
    grown *= 1 - lies;
  }
  out.lerp(meadow, own);
  return grass * (1 - own) + grown * own;
}
