// The ground of the beach (see BEACH in layout.js): the sand sloping up out of the sea, the dunes
// behind it, the pine wood and the cleft its road comes down through, the headland with the
// lighthouse, and the hills that close it in. The heights, and the colours of the sand.
import * as THREE from 'three';
import { clamp, fractalNoise, lerp, smoothstep, valueNoise } from '../core/math.js';
import { BEACH, NEWTOWN, SEA, inBeach, polygonDistance } from './layout.js';

const { shoreAt, widthAt, backAt, inland, headland, road, bowl, great, pool, bank } = BEACH;

/** Nothing of the ground is changed outside this: [x0, x1, z0, z1]. */
export const BEACH_BOX = [1080, 1640, 640, 1800];

/** The bare sand from the waterline to the foot of the dunes and down under the water, `d` metres in from it. */
function sandAt(d) {
  if (d >= 0) return SEA.level + 0.02 * d + 0.32 * (1 - Math.exp(-d / 15));
  // Shallow for thirty metres out, deep enough by then to turn the car back, and steeper beyond.
  const out = Math.max(0, -d - 34);
  return SEA.level + 0.029 * Math.max(d, -34) - 0.07 * out - 0.0025 * out * out;
}

/** How far a point is from the headland's level top: negative on it. */
const offHeadland = (x, z) => Math.hypot(x - clamp(x, headland.ax, headland.bx), z - headland.z) - headland.radius;

/** The headland: level on top, grassy and easy down to the south and inland, sheer everywhere else. */
function headlandHeight(x, z) {
  const off = offHeadland(x, z);
  if (off > 60) return -Infinity;
  const top = headland.level + 0.7 * (valueNoise(x / 18, z / 18, 7305) - 0.5);
  const southward = smoothstep((z - headland.z) / (off + headland.radius), 0.25, 0.8) * smoothstep(1432 - x, 0, 26);
  const steep = lerp(2.3, 0.46, Math.max(southward, smoothstep(headland.ax - x, 0, 14)));
  return top - Math.max(0, off) * steep;
}

/** The great dune: a long crest, rounded at the ends, gentle on the side to the sea and steeper behind. */
function greatDune(x, z) {
  const along = clamp((z - great.z) / great.length, -1, 1);
  if (Math.abs(along) >= 1) return 0;
  const rise = Math.cos((along * Math.PI) / 2) ** 1.5;
  // The crest swings back at the ends, as a dune's does.
  const from = x - (great.x - 14 * along * along + 5 * Math.sin(z / 19));
  const t = from > 0 ? from / 82 : -from / 48;
  if (t >= 1) return 0;
  return great.height * rise * (0.5 + 0.5 * Math.cos(t * Math.PI)) ** 0.9;
}

/** The ground inside the beach's fence, and carried on past it, before the road and the tracks are laid. */
function shoreGround(x, z) {
  const along = clamp(z, BEACH.north, BEACH.south);
  const d = inland(x, along);
  const width = widthAt(along);
  let h = sandAt(Math.min(d, width));
  // The pool the tide has left, with its mouth to the sea.
  const past = Math.max(pool.from - z, z - pool.to, 0);
  if (d > 0 && past < 30) {
    const wander = 3 * Math.sin(z / 11);
    const across = Math.abs(d - pool.d - wander);
    const dug = (1 - smoothstep(across, pool.half * 0.45, pool.half * 1.7)) * (1 - smoothstep(past, 0, 14));
    h = lerp(h, Math.min(h, SEA.level - pool.depth), dug);
    const mouth = 1 - smoothstep(Math.abs(z - pool.mouth), 3, 13);
    if (d < pool.d) h = lerp(h, Math.min(h, SEA.level - pool.depth), mouth);
  }
  if (d < -20) {
    const q = Math.hypot((x - bank.x) / bank.rx, (z - bank.z) / bank.rz);
    if (q < 2.4) h = Math.max(h, bank.top - 1.1 * Math.max(0, q - 0.35) ** 2 * 1.4);
  }
  if (d > width - 6) {
    const back = d - width;
    const wood = 1 - smoothstep(z, 1040, 1100);
    h = lerp(h, lerp(48, 49.2, wood), smoothstep(back, 0, 34));
    const from = x - backAt(z);
    const big = greatDune(x, z);
    const calm = smoothstep(from, 4, 20);
    // The first dune, higher at the wood, so that nothing is seen of the sea until the way through it.
    const crest = 3.6 + 2.4 * valueNoise(z / 31 + 3.1, 4.7, 7301) + 3.2 * wood;
    const up = smoothstep(back, -4, 15) * (1 - smoothstep(back, 17, 38));
    h += crest * up * BEACH.standing(z, back) * (1 - smoothstep(big, 0, 5));
    // The dunes behind it, in long uneven rows.
    const row = (back - 30 + 46 * (fractalNoise(x / 58, z / 58, 2, 7302) - 0.5) + 4 * Math.sin(z / 27)) / 29;
    const waves = (0.5 - 0.5 * Math.cos(row * Math.PI * 2)) ** 1.25;
    const uneven = 1.25 * smoothstep(valueNoise(x / 36 + 7, z / 33, 7303), 0.12, 0.8);
    h += 4.8 * waves * uneven * smoothstep(back, 32, 46) * calm * (1 - wood) * (1 - smoothstep(big, 0, 7));
    h += big * smoothstep(from, -4, 16);
    // The wood's floor rolls a little.
    h += wood * smoothstep(back, 40, 56) * 0.9 * (fractalNoise(x / 26, z / 26, 2, 7304) - 0.5);
    // The bowl: a round hollow with a high rim, open towards the sea.
    const [bx, bz] = [x - bowl.x, z - bowl.z];
    const r = Math.hypot(bx, bz) / bowl.radius;
    if (r < 1.6) {
      const open = smoothstep(bx / (Math.hypot(bx, bz) + 1e-6), 0.72, 0.93);
      const side = bowl.floor + 6.4 * smoothstep(r, 0.3, 1.08) * (1 - open);
      h = lerp(side, h, smoothstep(r, 1.08, 1.6));
    }
  }
  return Math.max(h, headlandHeight(x, z));
}

/** How high the hills have risen `out` metres past the fence. */
const hillRise = out => (out < 24 ? 1.3 * out : 31 + 1.05 * (out - 24));

/**
 * The height of the ground at a point the beach reaches, where it was `was` before: the shore inside
 * the fence and out into the sea, the hills cut back to rise from its landward side, the cleft its road
 * comes down, and the rocks that close it at the south end.
 */
export function beachHeight(x, z, was) {
  const out = polygonDistance(BEACH.outline, x, z);
  let h = was;
  if (out < 0) return shoreGround(x, z);
  else if (z >= BEACH.south) {
    // The rocks at the south end, up from the sand and out into the water as far as the car could wade.
    const d = inland(x, BEACH.south);
    const crags = 7 * (fractalNoise(x / 17, z / 17, 3, 7306) - 0.35) * smoothstep(z - BEACH.south, 2, 14);
    const rocks = Math.min(shoreGround(x, z) + hillRise(z - BEACH.south + 3) + crags, SEA.level + 1.7 * (d + 44));
    const hills = d > 60 ? lerp(rocks, Math.min(was, rocks), smoothstep(d, 60, 160)) : rocks;
    h = d > -60 ? Math.max(hills, Math.min(was, shoreGround(x, z))) : Math.max(was, sandAt(d));
  } else if (x > shoreAt(z) - 30) {
    // Out at sea, easing back to the sea's floor as it was north of the headland.
    h = Math.max(was, shoreGround(x, z) - 0.9 * Math.max(0, BEACH.north - z));
  } else {
    // The hills inland, and the ridge between the cleft and the sea.
    const crags = 6 * (fractalNoise(x / 23, z / 23, 3, 7307) - 0.4) * smoothstep(out, 5, 26);
    h = Math.min(was, shoreGround(x, z) + hillRise(out + 2) + crags);
  }
  return Math.max(h, headlandHeight(x, z));
}

/** The sides of the cleft its road comes down through: up from its floor at `level`, `away` from the middle of the road. */
export function cleftHeight(x, z, away, level) {
  const crags = 7 * (fractalNoise(x / 19 + 4, z / 19, 3, 7308) - 0.42) * smoothstep(away, 18, 34);
  return level + 0.02 * Math.max(0, away - 5) + 1.28 * Math.max(0, away - 15.5) + crags;
}

// --- Colours ----------------------------------------------------------------------------------------

const tones = {
  dry: new THREE.Color('#e6d3a4'),
  bright: new THREE.Color('#efdfb6'),
  shade: new THREE.Color('#d6bf8c'),
  wet: new THREE.Color('#978a73'),
  under: new THREE.Color('#8f8a68'),
  deep: new THREE.Color('#4f6b66'),
  marram: new THREE.Color('#a9ab6c'),
  floor: new THREE.Color('#807b5c'),
  turf: new THREE.Color('#8d9f58'),
  rock: new THREE.Color('#8b8478'),
  rockDark: new THREE.Color('#6f6a62'),
};
const tone = new THREE.Color();
const ground = new THREE.Color();

/** How much of the ground at a point is the beach's bare or grassy sand, from 0 to 1. */
export function sandness(x, z) {
  if (x < 1220 || z < 890 || z > 1790) return 0;
  const along = clamp(z, BEACH.north, BEACH.south);
  const wood = smoothstep(z, 1036, 1078);
  const back = inland(x, along) - widthAt(along);
  const inDunes = smoothstep(x - backAt(z), -6, 5);
  return (
    inDunes *
    Math.max(wood, 1 - smoothstep(back, 12, 30)) *
    smoothstep(offHeadland(x, z), 14, 27) *
    (1 - smoothstep(z, 1758, 1764))
  );
}

/** True where the car is on the beach's own sand: 'sand' where it is dry and soft, 'wetsand' down by the water. */
export function beachSand(x, z) {
  if (sandness(x, z) < 0.5) return null;
  const d = inland(x, z);
  if (d < -40) return null;
  return d < firmTo(z) ? 'wetsand' : 'sand';
}

/** How deep the sea is where its waves begin to turn a car back, and where they turn it fastest, `most` radians a second. */
const TURNS = { from: 0.42, to: 0.78, most: 0.5 };
const turned = { heading: 0, turn: 0 };

/** How the waves turn a car wading at (x, z): null, or { heading, turn }, the way in to the shore and how fast. */
export function beachSurf(x, z) {
  if (x < 1430 || z < BEACH.north || z > BEACH.south) return null;
  const d = inland(x, z);
  if (d > -8) return null;
  const depth = SEA.level - sandAt(d);
  if (depth < TURNS.from) return null;
  // The way in is square to the shore.
  const lean = (shoreAt(z + 6) - shoreAt(z - 6)) / 12;
  turned.heading = Math.atan2(1, -lean);
  turned.turn = TURNS.most * smoothstep(depth, TURNS.from, TURNS.to);
  return turned;
}

/** How far up from the waterline the sand is dark and firm: further in some places than in others. */
export const firmTo = z => 17 + 5 * Math.sin(z / 37) + 3 * Math.sin(z / 13.7 + 1);

/**
 * Tints `out` as the beach's ground at (x, z), `h` high and facing `up` (1 level, 0 sheer): dry sand,
 * the dark wet sand by the water, marram over the dunes, the wood's floor of needles, turf and rock,
 * easing into what `out` was up the hills behind. Returns how much of the ground there is the
 * beach's, from 0 to 1.
 */
export function beachColor(x, z, h, up, out) {
  const [x0, x1, z0, z1] = BEACH_BOX;
  if (x < x0 + 80 || x > x1 || z < z0 || z > z1 || NEWTOWN.outside(x, z) < -6) return 0;
  let own = z > 760 ? 1 - smoothstep(polygonDistance(BEACH.outline, x, z), 20, 60) : 0;
  if (z < 950) {
    const { s, distance } = road.nearest(x, z);
    if (s > 30) own = Math.max(own, (1 - smoothstep(distance, 38, 72)) * smoothstep(NEWTOWN.outside(x, z), -6, 2));
    if (z > 830) own = Math.max(own, 1 - smoothstep(offHeadland(x, z), 20, 50));
  }
  if (own <= 0) return 0;
  const patch = valueNoise(x / 9, z / 9, 7310);
  const broad = valueNoise(x / 37, z / 37, 7311);
  const sandy = sandness(x, z);
  // Turf and needles first, then the sand over them, then bare rock wherever it is too steep to hold either.
  const wood = (1 - smoothstep(z, 1050, 1110)) * smoothstep(z, 880, 925);
  ground.copy(tones.turf).lerp(tones.floor, clamp(wood + 0.25 * broad, 0, 1));
  if (sandy > 0) ground.lerp(sandColor(x, z, h, broad, patch), sandy);
  else if (h < SEA.level + 0.5) ground.copy(tones.under).lerp(tones.deep, smoothstep(SEA.level - h, 1, 5));
  const steep = (1 - smoothstep(up, 0.66, 0.8)) * (1 - sandy);
  if (steep > 0) {
    ground.lerp(tone.copy(tones.rock).lerp(tones.rockDark, smoothstep(broad * 0.6 + patch * 0.4, 0.35, 0.7)), steep);
  }
  out.lerp(ground, own);
  return own;
}

/** The sand's own colour, from the marram on the dunes down to the floor of the sea. */
function sandColor(x, z, h, broad, patch) {
  const along = clamp(z, BEACH.north, BEACH.south);
  const d = inland(x, along);
  const back = d - widthAt(along);
  const sand = tone.copy(tones.dry).lerp(tones.bright, smoothstep(broad, 0.45, 0.8) * 0.8);
  sand.lerp(tones.shade, smoothstep(patch, 0.55, 0.9) * 0.35);
  const firm = firmTo(z);
  sand.lerp(tones.wet, h < SEA.level + 0.12 ? 1 : 1 - smoothstep(d, firm - 4, firm + 3));
  if (h < SEA.level) {
    sand.lerp(tones.under, smoothstep(SEA.level - h, 0, 0.6)).lerp(tones.deep, smoothstep(SEA.level - h, 1, 5));
  }
  // Marram on the dunes: thick on the crests and the backs, thin on the slopes that slip.
  if (back > 0) sand.lerp(tones.marram, 0.62 * marramAt(x, z));
  return sand;
}

/** How thick the marram grows at a point among the dunes, from 0 to 1: none on the great dune's face or in the bowl. */
export function marramAt(x, z) {
  const along = clamp(z, BEACH.north, BEACH.south);
  const back = inland(x, along) - widthAt(along);
  if (back < 2) return 0;
  const grown = smoothstep(back, 3, 14) * smoothstep(fractalNoise(x / 15, z / 15, 2, 7312), 0.4, 0.62);
  const bare = 1 - smoothstep(Math.hypot(x - bowl.x, z - bowl.z), bowl.radius * 0.8, bowl.radius * 1.2);
  return grown * (1 - Math.max(smoothstep(greatDune(x, z), 1, 5) * 0.9, bare));
}

/** True where the beach takes the place of whatever the lands round it would put there: on its ground and in its hills. */
export function beachTakes(x, z) {
  if (x < 1200 || z < 640) return false;
  return inBeach(x, z, -8) || (z > 820 && offHeadland(x, z) < 45);
}
