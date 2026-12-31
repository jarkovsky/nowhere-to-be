// Walls of rock beside a way: bed over bed of blocks laid against the ground wherever it is too steep
// for turf to hold on to, with ledges along their tops, and the stone that has come away from them at
// their feet. The roads to the far lands go between walls like these (see passes.js), and so do the
// tracks through the lakeland's gorge, the winter mountains and the rest (see rockwalls.js).
//
// A wall is told of as { road, starts, entry, near, reach, rock, topped, snowy, mossy }: the path it runs along
// and from where to where, how far out from its middle the wall may begin and is looked for, the
// three tones of its stone (the stone itself, a warmer one some of its beds are of, and what grows on
// it), what colour its ledges are, `topped(x, z, s, out)`, how much snow lies on them, `snowy(x, z, y)`,
// and how much moss grows on it, `mossy(s)`. Beyond that it may say how boldly its blocks stand out of
// the slope (`stands`, 1 if not said), how steep the ground must be before it is bare (`holds`, as a
// rise over a run), where there may be no block at all (`clear(spot)`), how much of it there still is where it
// comes to an end (`left(spot)`, from 1 to 0: its blocks lie closer in to the slope and go, a few beside each other
// at a time), which of its blocks stay (`kept({ side, bed, from, to, whole, hangs })`, asked once each is laid), and
// whether it is seen from close by and driven along the brink of (`level`): then the tops of its blocks are
// level with the ground behind them, rather than up to a fifth of their thickness over or under it, and
// nothing of it stands clear of the ground.
import * as THREE from 'three';
import { clamp, createRandom, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { SNOW } from '../passes.js';
import { boulderGeometry } from '../rocks.js';
import { terrainHeight } from '../terrain.js';

/** How far apart the places looked at are, along the way and out from it. */
const EVERY = 3;
const STEP = 2;
/** How far from the way's middle the blocks of the walls, and the stones that came off them, are drawn plainer. */
export const HIGH = 24;
/** How much longer the blocks are at the top of a wall than at its foot, where there would be more of them than anyone could tell apart. */
const WIDER = 2;

/**
 * The lie of a wall on one `side` of its way: how high the ground is every EVERY metres along it and
 * every STEP metres out from `wall.near`, as far as the inside of a bend does not run over itself.
 */
export function* survey(wall, side) {
  const { road, starts, entry, near, reach } = wall;
  const [from, to] = [starts - 4, entry + 4];
  const columns = [];
  for (let s = from; s <= to; s += EVERY) {
    const heights = [];
    for (let o = near; o <= reach; o += STEP) {
      const p = road.offset(s, side * o);
      if (o > Math.max(24, near + 9) && road.nearest(p.x, p.z).distance < o * 0.93) break;
      heights.push(terrainHeight(p.x, p.z));
    }
    columns.push(heights);
    if (columns.length % 14 === 0) yield 'rock';
  }
  const column = s => columns[clamp(Math.round((s - from) / EVERY), 0, columns.length - 1)];
  return {
    from,
    to,
    side,
    /** How far out from the road the ground first stands as high as `y`, `s` metres along it, or null if it never does. */
    crossing(s, y) {
      const heights = column(s);
      if (!heights.length) return null;
      if (heights[0] >= y) return near;
      for (let k = 1; k < heights.length; k++) {
        if (heights[k] < y) continue;
        return near + (k - 1 + (y - heights[k - 1]) / (heights[k] - heights[k - 1])) * STEP;
      }
      return null;
    },
  };
}

/**
 * The beds of rock in a wall: how high each lies, how thick it is, and how light and how warm its
 * stone. A massive bed that stands out has two or three thin ones over it that lie back from it, and
 * those high up and far off are thicker.
 */
export function bedsOf(low, seed) {
  const random = createRandom(seed);
  const beds = [];
  for (let y = low, thin = 1; y < low + 150; ) {
    const up = (y - low) / 150;
    const massive = thin-- <= 0;
    if (massive) thin = 1 + Math.floor(random() * 2.2);
    const thick = massive ? lerp(4.2, 13, up) * (0.75 + random() * 0.6) : lerp(1.4, 5, up) * (0.7 + random() * 0.6);
    beds.push({
      y,
      thick,
      warm: random(),
      light: (massive ? 1.02 : 0.88) + random() * 0.16,
      wide: (massive ? thick * (0.9 + random() * 0.5) : thick * 3) * (1 + up * WIDER),
      back: massive ? 0 : 0.7 + random() * 0.5,
    });
    y += thick;
  }
  return beds;
}

/** How the beds of a wall dip and roll along it: how much higher they lie at `s` than where they are given. */
const dip = s => Math.sin(s / 95 + 0.8) * 4 + Math.sin(s / 37) * 1 + s * 0.012;

/** How far a wall stands out from its slope at `s`, `y` high, in buttresses with bays between them that run up through the beds. */
function buttress(s, y, side) {
  const broad = smoothstep(valueNoise(s / 31 + side * 9, y / 70, 7843), 0.42, 0.78);
  return broad * 4.2 + valueNoise(s / 11 + side * 4, y / 45, 7845) * 1.8;
}

/**
 * A wall on one side, from `from` to `to` metres along its way: bed over bed of rock,
 * each a row of blocks split by joints that stand out from the slope by more or less, with turf or
 * snow on the ledge along the top of it. A bed only comes out where the ground is steeper than turf
 * would hold on to, so the grassy hillsides run up between the crags. The faces go into `into`, and where
 * something could grow on a ledge, or stones have come away under a face, into `ledges` and `feet`.
 */
export function layWall(wall, lie, beds, { from, to, into, ledges, feet }) {
  const { road, rock, near, topped, snowy, mossy: grown = () => 0.4 } = wall;
  const { stands = 1, holds = 0.8, clear, left, kept, level = false } = wall;
  const { side } = lie;
  const [tone, top, stone] = [0, 0, 0].map(() => new THREE.Color());
  /** A face between corners [x, y, z] in their colours, turned to be seen from the road. */
  const face = (...corners) => {
    if (side < 0) [corners[1], corners[2]] = [corners[2], corners[1]];
    for (const { at, color } of corners) {
      into.positions.push(...at);
      into.colors.push(...color);
    }
  };
  const place = (at, out, y) => {
    const p = road.offset(at, side * out);
    return { at: [p.x, y, p.z], color: null };
  };
  beds.forEach((bed, k) => {
    const random = createRandom(9001 + k * 131 + side * 17 + Math.round(from) * 7);
    let s = from + random() * bed.wide * 0.4;
    while (s < to) {
      const wide = bed.wide * (0.55 + random() ** 1.5 * 1.3);
      const [a, b] = [s, Math.min(s + wide, to + 2)];
      s += wide;
      const [own, jut, chance] = [0.92 + random() * 0.16, random(), random()];
      const ends = [a, b].map(at => {
        const foot = bed.y + dip(at);
        return { foot, d0: lie.crossing(at, foot), d1: lie.crossing(at, foot + bed.thick) };
      });
      if (ends.some(({ d0, d1 }) => d0 === null || d1 === null || d1 <= near)) continue;
      const run = (ends[0].d1 - ends[0].d0 + ends[1].d1 - ends[1].d0) / 2;
      // Turf lies over the rock where the slope is gentle, raggedly, and in gullies that run up through the wall.
      const steep = bed.thick / Math.max(run, 0.1);
      const middle = (a + b) / 2;
      const gully = valueNoise(middle / 17 + bed.y / 60, k * 0.12 + side * 5, 7841);
      if (steep < holds + (gully - 0.42) * 1.15) continue;
      // Where the ground lies back a long way over it, the block would stick out of it like a shelf.
      if (Math.max(ends[0].d1 - ends[0].d0, ends[1].d1 - ends[1].d0) > Math.max(3, bed.thick * 1.1)) continue;
      if (clear && !clear(road.offset(middle, side * ends[0].d0))) continue;
      // A block gone here and there.
      if (chance < 0.06) continue;
      // Where the wall comes to an end, whole groups of them are gone, more the less of it is left.
      const share = left ? left(road.offset(middle, side * ends[0].d0)) : 1;
      if (share < 1 && share < 0.1 + valueNoise(middle / 15 + side * 6, ends[0].foot / 11, 8219) * 0.8) continue;
      const bold = stands * lerp(0.5, 1, share);
      const before = [into.positions, into.colors, ledges, feet].map(list => list.length);
      // Plainer high up, where nobody comes near it: without the corners half way up its face.
      const high = ends[0].d0 > HIGH;
      const count = clamp(Math.round((b - a) / 3), 2, high ? 2 : 4);
      const [raised, tilted] = [(random() - 0.4) * bed.thick * 0.2, (random() - 0.5) * bed.thick * 0.12];
      const [lift, tilt] = level ? [-0.25, 0] : [raised, tilted];
      const cut = Math.min(0.8, bed.thick * 0.2) * (0.6 + random() * 0.8);
      const columns = [];
      let hung = 0;
      let hangs = false;
      let farthest = 0;
      for (let c = 0; c <= count; c++) {
        const t = c / count;
        const edge = c === 0 || c === count;
        const [foot, d0, d1] = ['foot', 'd0', 'd1'].map(key => lerp(ends[0][key], ends[1][key], t));
        const head = foot + bed.thick + lift + tilt * (t - 0.5) * 2 + (random() - 0.5) * 0.3;
        const at = lerp(a, b, t) + (edge ? 0 : (random() - 0.5) * 0.8);
        // Worn back at its joints, more towards the top, so that it stands clear of the blocks beside it.
        const worn = edge ? 0.45 + random() * 0.5 : 0;
        const out =
          Math.max(near, d0 - (0.4 + buttress(lerp(a, b, t), bed.y, side) + jut * 0.9) * bold + bed.back) +
          worn +
          (edge ? 0 : random() * 0.7);
        const slide = edge ? (c ? -1 : 1) * (0.05 + random() * 0.12) : 0;
        const belly = lerp(foot, head, 0.35 + random() * 0.3);
        const lean = random() * 0.45;
        const column = [
          place(at, out + 0.1, foot - 1.8),
          place(at + slide, out - 0.12, belly),
          place(at + slide * 2.2, out + lean, head - cut),
          place(at + slide * 3, out + lean + cut * 0.9, head - (edge ? 0.12 : 0)),
          place(at + slide * 3, Math.max(d1, out + lean + 0.9) + 0.8, head - 0.05),
        ];
        if (level) {
          farthest = Math.max(farthest, d1 + 0.8, out + lean + 1.7);
          // Its foot and the back of its ledge are in the ground, however that rolls between the places looked at.
          for (const { at: corner } of [column[0], column[4]]) {
            const ground = terrainHeight(corner[0], corner[2]) - 0.15;
            hung = Math.max(hung, corner[1] - ground);
            corner[1] = Math.min(corner[1], ground);
          }
        }
        if (kept && share < 1) {
          const [x, y, z] = column[0].at;
          if (y > terrainHeight(x, z) + 0.3) hangs = true;
        }
        columns.push(column);
      }
      // Round a corner of the hill, where there is none behind it, there is no block.
      if (hung > 2.5) continue;
      const [x, y, z] = columns[1][3].at;
      topped(x, z, middle, top);
      const snow = snowy(x, z, y);
      stone
        .copy(rock[0])
        .lerp(rock[1], bed.warm * 0.9)
        .multiplyScalar(bed.light * own);
      const mossy = smoothstep(valueNoise(middle / 21 + 4, bed.y / 9 + side, 7853), 0.45, 0.8) * grown(middle);
      const shades = [0.55, 0.96, 1.07, 1.05, 0.92];
      columns.forEach((column, c) => {
        const joint = c === 0 || c === count ? 0.84 : 1;
        column.forEach((corner, row) => {
          const [px, py, pz] = corner.at;
          const mottled = 0.9 + 0.2 * valueNoise(px / 1.7 + py, pz / 1.7 + row, 7857);
          tone.copy(stone).multiplyScalar(shades[row] * mottled * (row < 3 ? joint : 1));
          if (row === 1 || row === 2) tone.lerp(rock[2], mossy * (row === 2 ? 0.55 : 0.25));
          if (row >= 3) {
            tone.lerp(top, row === 3 ? 0.5 : 0.95);
            tone.lerp(SNOW, snow * (row === 3 ? 0.8 : 1));
          }
          corner.color = tone.toArray();
        });
      });
      for (let c = 0; c < count; c++) {
        for (let row = 0; row < 4; row++) {
          if (high && row === 1) continue;
          const over = high && row === 0 ? 2 : row + 1;
          const [p, q, r, u] = [columns[c][row], columns[c + 1][row], columns[c][over], columns[c + 1][over]];
          if ((c + row + k) % 2) {
            face(p, r, q);
            face(q, r, u);
          } else {
            face(p, u, q);
            face(p, r, u);
          }
        }
      }
      // Its ends, darker the deeper into the joint.
      // (Inside a bend the nearest point of the way is not the one its ledge was measured from.)
      const deep = level
        ? farthest
        : Math.max(...columns.map(column => Math.abs(road.nearest(column[4].at[0], column[4].at[2]).distance)));
      for (const c of [0, count]) {
        const column = columns[c];
        const back = [0, 2].map(row => {
          const spot = place(c ? b : a, deep, column[row].at[1]);
          spot.color = column[row].color.map(v => v * 0.5);
          return spot;
        });
        const end = (p, q, r) => (c ? face(p, r, q) : face(p, q, r));
        if (high) end(column[0], back[0], column[2]);
        else {
          end(column[0], back[0], column[1]);
          end(column[1], back[0], column[2]);
        }
        end(column[2], back[0], back[1]);
        end(column[2], back[1], column[3]);
        if (!high) end(column[3], back[1], column[4]);
      }
      const edge = Math.min(...columns.map(column => column[3].at[1]));
      const [front, behind] = [3, 4].map(row => road.nearest(columns[1][row].at[0], columns[1][row].at[2]).distance);
      if (behind - front > 1.1)
        ledges.push({
          at: lerp(a, b, 0.25 + random() * 0.5),
          out: front + (behind - front) * 0.5,
          y: edge - 0.15,
          room: behind - front,
          side,
        });
      // Where the ground comes up to the foot of it is where what falls from the wall ends up.
      const foot = road.nearest(columns[1][0].at[0], columns[1][0].at[2]).distance;
      const under = road.offset(middle, side * (foot - 0.6));
      if (terrainHeight(under.x, under.z) > bed.y + dip(middle) - 1.2)
        feet.push({ at: middle, out: foot, side, from: a, to: b, top: edge });
      if (kept && !kept({ side, bed: k, from: a, to: b, whole: share === 1, hangs }))
        [into.positions, into.colors, ledges, feet].forEach((list, i) => (list.length = before[i]));
    }
  });
}

/**
 * Which of a wall's `blocks` (as `kept` of it is given them) stay. All do where the wall is `whole`. Beyond that each
 * touches two others that stay, beside it in its bed or in the beds over and under it; and one that `hangs`, its foot off
 * the ground, has most of its length on the bed under it.
 */
export function heldBlocks(blocks) {
  const beds = new Map();
  const bedOf = (side, bed) => beds.get(side * (bed + 1)) ?? [];
  for (const block of blocks) beds.set(block.side * (block.bed + 1), [...bedOf(block.side, block.bed), block]);
  /** How much of a block's length another lies along: in its own bed nothing, or as much under nothing as the joint between them is wide. */
  const along = (one, other) => Math.min(one.to, other.to) - Math.max(one.from, other.from);
  const near = new Map(
    blocks.map(block => {
      const [under, beside, over] = [-1, 0, 1].map(up =>
        bedOf(block.side, block.bed + up).filter(one => one !== block && along(block, one) > (up ? 0.8 : -0.5)),
      );
      return [block, { under, touching: [...under, ...beside, ...over] }];
    }),
  );
  const held = new Set(blocks);
  const stands = block => {
    if (block.whole) return true;
    const [under, touching] = ['under', 'touching'].map(key => near.get(block)[key].filter(one => held.has(one)));
    if (touching.length < 2) return false;
    return !block.hangs || under.reduce((sum, one) => sum + along(block, one), 0) > (block.to - block.from) * 0.6;
  };
  for (let gone = true; gone; ) {
    gone = false;
    for (const block of held) if (!stands(block)) gone = held.delete(block);
  }
  return held;
}

let stones = null;
/** Broken stone, in three shapes and a plain one for the smallest of it. */
const brokenStones = () =>
  (stones ??= [4, 9, 14, 21].map((seed, k) => {
    const geometry = boulderGeometry(seed, { detail: k === 3 ? 0 : 1, moss: k === 3 ? 0 : 0.3, root: 0.5 });
    return geometry.index ? geometry.toNonIndexed() : geometry;
  }));

/**
 * What has come away from the walls: stones and blocks at the feet of them, in fans under the bays,
 * merged with the wall they lie under. None is nearer the way than the wall may be. `loose` of the wall is how
 * large they get and `strewn` how far out they lie, both 1 beside the roads to the far lands.
 */
export function* layScree(wall, feet, random, parts) {
  const dummy = new THREE.Object3D();
  const { road, rock, near, loose = 1, strewn = 1, level = false } = wall;
  const tone = new THREE.Color();
  const lay = (s, side, out, size) => {
    const p = road.offset(s, side * out);
    if (road.nearest(p.x, p.z).distance < near + size) return;
    let h = terrainHeight(p.x, p.z);
    // On a slope, it sits in the ground on the side below it.
    if (level) {
      const below = road.offset(s, side * (out - size * 0.6));
      h = Math.min(h, terrainHeight(below.x, below.z));
    }
    dummy.position.set(p.x, h - size * 0.12, p.z);
    dummy.rotation.set((random() - 0.5) * 0.5, random() * 6.3, (random() - 0.5) * 0.5);
    dummy.scale.set(size * (0.85 + random() * 0.5), size * (0.7 + random() * 0.4), size);
    dummy.updateMatrix();
    // Plain ones where they are too small or too high up to be seen for what they are.
    const shape = size < 1.0 || out > HIGH ? 3 : Math.floor(random() * 3);
    const geometry = brokenStones()[shape].clone().applyMatrix4(dummy.matrix);
    tone
      .copy(rock[0])
      .lerp(rock[1], random() * 0.7)
      .multiplyScalar(1.0 + random() * 0.25);
    const { array } = geometry.attributes.color;
    // The boulders' own stone is of the valley: its light and moss are kept, in this rock's colour.
    for (let i = 0; i < array.length; i++) array[i] *= [tone.r / 0.43, tone.g / 0.39, tone.b / 0.32][i % 3];
    for (const name of Object.keys(geometry.attributes))
      if (!['position', 'normal', 'color'].includes(name)) geometry.deleteAttribute(name);
    parts.push(geometry);
  };
  for (const [i, { at, out, side }] of feet.entries()) {
    if (i % 6 === 5) yield 'scree';
    const fan = smoothstep(valueNoise(at / 19 + side * 3, 2.7, 7861), 0.35, 0.75);
    const count = Math.round(fan * 5 + random() * 2);
    for (let k = 0; k < count; k++) {
      const size = 0.3 + random() ** 2.4 * (0.8 + fan * 1.3) * loose;
      lay(at + (random() - 0.5) * 7, side, out - 0.2 - random() ** 1.6 * (1.5 + fan * 9) * strewn, size);
    }
  }
}
