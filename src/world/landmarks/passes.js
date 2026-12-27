// What stands and grows along the roads to the far lands where they go through the mountains (see
// passes.js for the ground it is on): walls of bedded rock with turf on their ledges, blocks and
// scree that have come away from them, spruces, leafy trees and bushes on every slope that holds
// them, and flowers and ferns on the verges. It all turns along the way from what grows in the land
// behind to what grows in the land ahead. It is built with the far land it leads to, both sides of
// the border together, and nothing of it but what lies flat in the grass is inside the road's fence.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, createRandom, fractalNoise, lerp, smoothstep, valueNoise } from '../../core/math.js';
import { triangleGeometry } from '../build.js';
import { foliageMaterial } from '../detail.js';
import { insideNearFence, winterness } from '../layout.js';
import { PASSES, PLANTED, SNOW, passMeadow, progress, snowLies } from '../passes.js';
import { boulderGeometry, rockMaterial, softenRock } from '../rocks.js';
import { highSnow, terrainHeight } from '../terrain.js';
import { birchGeometry, broadleafGeometry, bushGeometry, coniferGeometry, shadowCaster } from '../trees.js';
import { Growth, farThicket } from './rainforest-plants.js';

/** Nothing that is solid, and no wall, stands nearer the road's middle than this: just behind its fence. */
const BEHIND_FENCE = 14.6;
/** How far out from the road the walls are looked for, and how far apart the places looked at are, along it and out from it. */
const OUT = { to: 120, step: 2 };
const EVERY = 3;
/** The walls are built in stretches about this long, each a mesh of its own, so that those out of view are skipped. */
const STRETCH = 290;
/** How far from the road's middle the blocks of the walls, and the stones that came off them, are drawn plainer. */
const HIGH = 24;
/** How much longer the blocks are at the top of a wall than at its foot, where there would be more of them than anyone could tell apart. */
const WIDER = 2;

/**
 * The tints of what grows, `[hue, saturation, lightness]` each with how far it may stray, as [behind,
 * ahead]: a pass goes over from the one to the other. `gold` is the share of leafy trees that have
 * turned, and `leafy` the share of all the trees that are leafy.
 */
const GROWS = {
  swamp: {
    conifer: [
      [0.35, 0.42, 0.25, 0.03, 0.08, 0.05],
      [0.3, 0.34, 0.27, 0.03, 0.06, 0.04],
    ],
    leafy: [0.4, 0.9],
    gold: [0.85, 0.08],
    green: [0.225, 0.4, 0.36, 0.03, 0.08, 0.05],
    bush: [
      [0.36, 0.44, 0.26, 0.04, 0.1, 0.05],
      [0.24, 0.4, 0.31, 0.03, 0.08, 0.05],
    ],
    flowers: ['#e8d9a8', '#d9a0c0', '#f0e8d0', '#c9b34e'],
    tree: broadleafGeometry,
    size: [0.62, 1.05],
  },
  rainforest: {
    conifer: [
      [0.35, 0.42, 0.25, 0.03, 0.08, 0.05],
      [0.32, 0.44, 0.24, 0.02, 0.06, 0.03],
    ],
    leafy: [0.5, 1],
    gold: [0.8, 0.02],
    green: [0.275, 0.48, 0.34, 0.03, 0.08, 0.05],
    bush: [
      [0.33, 0.44, 0.28, 0.04, 0.1, 0.05],
      [0.28, 0.5, 0.29, 0.03, 0.08, 0.05],
    ],
    flowers: ['#f0d060', '#e8e4d0', '#d86a4a', '#c78ad0'],
    tree: broadleafGeometry,
    size: [0.7, 1.25],
    thick: 1.5,
  },
  northwoods: {
    conifer: [
      [0.33, 0.36, 0.25, 0.03, 0.06, 0.05],
      [0.335, 0.24, 0.2, 0.025, 0.04, 0.035],
    ],
    leafy: [0.22, 0.4],
    gold: [0.8, 1],
    green: [0.2, 0.44, 0.42, 0.03, 0.08, 0.05],
    bush: [
      [0.3, 0.34, 0.27, 0.04, 0.08, 0.05],
      [0.02, 0.58, 0.34, 0.03, 0.08, 0.06],
    ],
    flowers: ['#b98ac0', '#e8dcc0', '#a05a8a', '#d9b25a'],
    tree: birchGeometry,
    size: [0.62, 0.95],
    slim: true,
  },
};
/** Leaves that have turned: yellow, orange or red. */
const TURNED = [
  [0.13, 0.82, 0.5, 0.012, 0.08, 0.05],
  [0.08, 0.86, 0.5, 0.015, 0.06, 0.05],
  [0.02, 0.74, 0.45, 0.015, 0.08, 0.04],
];

const tinted = ([h, s, l, dh, ds, dl], random) =>
  new THREE.Color().setHSL(h + (random() * 2 - 1) * dh, s + (random() * 2 - 1) * ds, l + (random() * 2 - 1) * dl);

/** How snowy the ground is at a point `h` high, as the ground's colouring has it. */
const snowAt = (x, z, h) => Math.max(winterness(x, z), highSnow(x, z, h));

/** Which way the ground faces up at a point: 1 where it is level. */
function facingUp(x, z) {
  const [dx, dz] = [
    terrainHeight(x + 2, z) - terrainHeight(x - 2, z),
    terrainHeight(x, z + 2) - terrainHeight(x, z - 2),
  ];
  return 4 / Math.hypot(dx, 4, dz);
}

/**
 * The lie of a pass on one side of its road: how high the ground is every EVERY metres along it and
 * every OUT.step metres out from the fence, null where the inside of a bend has run over itself.
 */
function* survey(pass, side) {
  const { road, starts, entry } = pass;
  const [from, to] = [starts - 4, entry + 4];
  const columns = [];
  for (let s = from; s <= to; s += EVERY) {
    const heights = [];
    for (let o = BEHIND_FENCE; o <= OUT.to; o += OUT.step) {
      const p = road.offset(s, side * o);
      if (o > 24 && road.nearest(p.x, p.z).distance < o * 0.93) break;
      heights.push(terrainHeight(p.x, p.z));
    }
    columns.push(heights);
    if (columns.length % 14 === 0) yield 'pass';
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
      if (heights[0] >= y) return BEHIND_FENCE;
      for (let k = 1; k < heights.length; k++) {
        if (heights[k] < y) continue;
        return BEHIND_FENCE + (k - 1 + (y - heights[k - 1]) / (heights[k] - heights[k - 1])) * OUT.step;
      }
      return null;
    },
  };
}

/**
 * The beds of rock in a pass: how high each lies, how thick it is, and how light and how warm its
 * stone. A massive bed that stands out has two or three thin ones over it that lie back from it, and
 * those high up and far off are thicker.
 */
function bedsOf(low, seed) {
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

/** How the beds of a pass dip and roll along it: how much higher they lie at `s` than where they are given. */
const dip = s => Math.sin(s / 95 + 0.8) * 4 + Math.sin(s / 37) * 1 + s * 0.012;

/** How far a wall stands out from its slope at `s`, `y` high, in buttresses with bays between them that run up through the beds. */
function buttress(s, y, side) {
  const broad = smoothstep(valueNoise(s / 31 + side * 9, y / 70, 7843), 0.42, 0.78);
  return broad * 4.2 + valueNoise(s / 11 + side * 4, y / 45, 7845) * 1.8;
}

/**
 * The walls of a pass on one side, from `from` to `to` metres along its road: bed over bed of rock,
 * each a row of blocks split by joints that stand out from the slope by more or less, with turf or
 * snow on the ledge along the top of it. A bed only comes out where the ground is steeper than turf
 * would hold on to, so the grassy hillsides run up between the crags. The faces go into `into`, and where
 * something could grow on a ledge, or stones have come away under a face, into `ledges` and `feet`.
 */
function layWall(pass, lie, beds, { from, to, into, ledges, feet }) {
  const { road, rock } = pass;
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
      if (ends.some(({ d0, d1 }) => d0 === null || d1 === null || d1 <= BEHIND_FENCE)) continue;
      const run = (ends[0].d1 - ends[0].d0 + ends[1].d1 - ends[1].d0) / 2;
      // Turf lies over the rock where the slope is gentle, raggedly, and in gullies that run up through the wall.
      const steep = bed.thick / Math.max(run, 0.1);
      const middle = (a + b) / 2;
      const gully = valueNoise(middle / 17 + bed.y / 60, k * 0.12 + side * 5, 7841);
      if (steep < 0.8 + (gully - 0.42) * 1.15) continue;
      // Where the ground lies back a long way over it, the block would stick out of it like a shelf.
      if (Math.max(ends[0].d1 - ends[0].d0, ends[1].d1 - ends[1].d0) > Math.max(3, bed.thick * 1.1)) continue;
      // A block gone here and there.
      if (chance < 0.06) continue;
      // Plainer high up, where nobody comes near it: without the corners half way up its face.
      const high = ends[0].d0 > HIGH;
      const count = clamp(Math.round((b - a) / 3), 2, high ? 2 : 4);
      const [lift, tilt] = [(random() - 0.4) * bed.thick * 0.2, (random() - 0.5) * bed.thick * 0.12];
      const cut = Math.min(0.8, bed.thick * 0.2) * (0.6 + random() * 0.8);
      const columns = [];
      for (let c = 0; c <= count; c++) {
        const t = c / count;
        const edge = c === 0 || c === count;
        const [foot, d0, d1] = ['foot', 'd0', 'd1'].map(key => lerp(ends[0][key], ends[1][key], t));
        const head = foot + bed.thick + lift + tilt * (t - 0.5) * 2 + (random() - 0.5) * 0.3;
        const at = lerp(a, b, t) + (edge ? 0 : (random() - 0.5) * 0.8);
        // Worn back at its joints, more towards the top, so that it stands clear of the blocks beside it.
        const worn = edge ? 0.45 + random() * 0.5 : 0;
        const out =
          Math.max(BEHIND_FENCE, d0 - 0.4 - buttress(lerp(a, b, t), bed.y, side) - jut * 0.9 + bed.back) +
          worn +
          (edge ? 0 : random() * 0.7);
        const slide = edge ? (c ? -1 : 1) * (0.05 + random() * 0.12) : 0;
        const belly = lerp(foot, head, 0.35 + random() * 0.3);
        const lean = random() * 0.45;
        columns.push([
          place(at, out + 0.1, foot - 1.8),
          place(at + slide, out - 0.12, belly),
          place(at + slide * 2.2, out + lean, head - cut),
          place(at + slide * 3, out + lean + cut * 0.9, head - (edge ? 0.12 : 0)),
          place(at + slide * 3, Math.max(d1, out + lean + 0.9) + 0.8, head - 0.05),
        ]);
      }
      const [x, y, z] = columns[1][3].at;
      const t = progress(pass, middle);
      passMeadow(pass, t, x, z, top);
      const snow = snowLies(x, z, 0.95, snowAt(x, z, y));
      stone
        .copy(rock[0])
        .lerp(rock[1], bed.warm * 0.9)
        .multiplyScalar(bed.light * own);
      const mossy = smoothstep(valueNoise(middle / 21 + 4, bed.y / 9 + side, 7853), 0.45, 0.8) * lerp(0.4, 0.7, t);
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
      const deep = Math.max(
        ...columns.map(column => Math.abs(road.nearest(column[4].at[0], column[4].at[2]).distance)),
      );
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
      if (terrainHeight(under.x, under.z) > bed.y + dip(middle) - 1.2) feet.push({ at: middle, out: foot, side });
    }
  });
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
 * merged with the wall they lie under. None is nearer the road than its fence.
 */
function layScree(pass, feet, random, parts) {
  const dummy = new THREE.Object3D();
  const { road, rock } = pass;
  const tone = new THREE.Color();
  const lay = (s, side, out, size) => {
    const p = road.offset(s, side * out);
    if (road.nearest(p.x, p.z).distance < BEHIND_FENCE + size) return;
    const h = terrainHeight(p.x, p.z);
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
  for (const { at, out, side } of feet) {
    const fan = smoothstep(valueNoise(at / 19 + side * 3, 2.7, 7861), 0.35, 0.75);
    const count = Math.round(fan * 5 + random() * 2);
    for (let k = 0; k < count; k++) {
      const size = 0.3 + random() ** 2.4 * (0.8 + fan * 1.3);
      lay(at + (random() - 0.5) * 7, side, out - 0.2 - random() ** 1.6 * (1.5 + fan * 9), size);
    }
  }
}

/** The walls of a pass and what lies at their feet, a stretch at a time. Gives back the ledges, for what grows on them. */
function* rockSlices(kit, pass) {
  const { starts, leaves, entry, road } = pass;
  const lies = [yield* survey(pass, -1), yield* survey(pass, 1)];
  let low = Infinity;
  for (let s = leaves; s < entry; s += 10) low = Math.min(low, terrainHeight(road.at(s).x, road.at(s).z));
  const beds = bedsOf(low - 4, 8101 + Math.round(entry));
  const ledges = [];
  const pieces = Math.max(1, Math.round((entry - starts) / STRETCH));
  for (let k = 0; k < pieces; k++) {
    const [from, to] = [k, k + 1].map(n => lerp(starts, entry, n / pieces));
    const feet = [];
    const parts = [];
    for (const lie of lies) {
      // A piece of it at a time, as smoothing one long wall would hold a frame up.
      for (const [a, b] of [0, 1, 2].map(n => [lerp(from, to, n / 3), lerp(from, to, (n + 1) / 3)])) {
        const into = { positions: [], colors: [] };
        layWall(pass, lie, beds, { from: a, to: b, into, ledges, feet });
        yield 'pass';
        if (into.positions.length) parts.push(softenRock(triangleGeometry(into.positions, into.colors), 30));
        yield 'pass';
      }
    }
    layScree(pass, feet, createRandom(8209 + k), parts);
    if (!parts.length) continue;
    yield* kit.stand(
      `pass-rock-${k}`,
      group => {
        const mesh = new THREE.Mesh(mergeGeometries(parts), rockMaterial);
        mesh.name = 'pass rock';
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        group.add(mesh);
      },
      { sight: 440 },
    );
  }
  return ledges;
}

/** Flowers and a fern or two, half a metre high: the flowers take each clump's own tint. */
function vergeClump() {
  const random = createRandom(8311);
  const growth = new Growth();
  const green = [0.42, 0.47, 0.2];
  for (let k = 0; k < 5; k++)
    growth.leaf({ x: 0, y: -0.03, z: 0 }, k * 2.39996 + random() * 0.4, {
      length: 0.5 + random() * 0.2,
      width: 0.13,
      rise: 0.34 + random() * 0.2,
      droop: 0.22,
      stalk: 0,
      parts: 2,
      light: [0.7, 1.05],
    });
  growth.painted(0, green);
  for (let k = 0; k < 5; k++) {
    const a = k * 2.39996 + 0.6;
    const [out, high] = [0.12 + random() * 0.3, 0.5 + random() * 0.35];
    const [x, z] = [Math.cos(a) * out, Math.sin(a) * out];
    const lean = [Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4, 0.9];
    const stalk = [0.36, 0.4, 0.2];
    growth.triangle(
      growth.corner(x * 0.3 - 0.012, 0, z * 0.3, stalk, 0, lean),
      growth.corner(x * 0.3 + 0.012, 0, z * 0.3, stalk, 0, lean),
      growth.corner(x, high, z, stalk, 0, lean),
    );
    // Its head: petals folded up a little round the middle.
    const middle = growth.corner(x, high - 0.02, z, [0.8, 0.78, 0.6], 1, lean);
    const rim = Array.from({ length: 5 }, (_, i) => {
      const b = (i / 5) * Math.PI * 2 + k;
      return growth.corner(x + Math.cos(b) * 0.075, high + 0.035, z + Math.sin(b) * 0.075, [1.05, 1.05, 1.05], 1, lean);
    });
    growth.fan(middle, rim);
  }
  return growth.geometry(true);
}

/** How near the camera the flowers of the verges are seen, and the side of the squares they are grown in. */
const FLOWERS = { near: 62, plot: 16, each: 44 };

/** The flowers and ferns of the verges, from the edge of the road to the feet of the walls. */
function sowVerges(kit, pass) {
  const { road, leaves, entry, land } = pass;
  const count = Math.ceil((entry - leaves) / FLOWERS.plot);
  const looks = GROWS[land.id];
  const petals = looks.flowers.map(color => new THREE.Color(color));
  const dummy = new THREE.Object3D();
  const middle = index => leaves + (index + 0.5) * FLOWERS.plot;
  kit.scatter.addPatches({
    geometry: vergeClump(),
    material: foliageMaterial('grass', FLOWERS.near),
    near: FLOWERS.near,
    count,
    most: Math.ceil((2 * FLOWERS.near) / FLOWERS.plot + 3) * FLOWERS.each * 2,
    scale: 1.3,
    where: index => ({ x: road.at(middle(index)).x, z: road.at(middle(index)).z, radius: 26 }),
    grow(index) {
      const random = createRandom(8317 + index * 13);
      const [matrices, colors] = [[], []];
      for (let k = 0; k < FLOWERS.each * 2; k++) {
        const s = middle(index) + (random() - 0.5) * FLOWERS.plot;
        const out = 4.6 + random() ** 1.4 * 17;
        const p = road.offset(s, (random() < 0.5 ? -1 : 1) * out);
        const [chance, size, turn, pick] = [random(), random(), random() * 6.3, random()];
        const drift = smoothstep(valueNoise(p.x / 9, p.z / 9, 8329), 0.4, 0.66);
        if (chance > drift || insideNearFence(p.x, p.z, 2) || land.outside(p.x, p.z) < 2) continue;
        const h = terrainHeight(p.x, p.z);
        // Well clear of the snow, whose edge the ground is drawn too coarsely to show just where it is.
        if (snowAt(p.x, p.z, h) > 0.12 || facingUp(p.x, p.z) < 0.7) continue;
        dummy.position.set(p.x, h, p.z);
        dummy.rotation.set(0, turn, 0);
        dummy.scale.setScalar(0.7 + size * 0.55);
        dummy.updateMatrix();
        matrices.push(...dummy.matrix.elements);
        // Those of one sort stand together.
        const sort = Math.floor((valueNoise(p.x / 14, p.z / 14, 8353) * 1.6 + pick * 0.25) * petals.length);
        const { r, g, b } = petals[Math.min(petals.length - 1, sort % petals.length)];
        colors.push(r, g, b);
      }
      return { matrices: Float32Array.from(matrices), colors: Float32Array.from(colors) };
    },
  });
}

/** Trees and bushes on the hillsides behind the fence, and on the ledges of the walls. */
function* plantSlopes(kit, pass, ledges) {
  const { road, starts, entry, land } = pass;
  const looks = GROWS[land.id];
  const random = createRandom(8401 + Math.round(entry));
  const dummy = new THREE.Object3D();
  const [conifers, leafy, bushes] = [[], [], []];
  const stand = (list, x, y, z, scale, tall, color) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, random() * 6.3, 0);
    dummy.scale.set(scale, tall, scale);
    dummy.updateMatrix();
    list.push({ matrix: dummy.matrix.clone(), color });
  };
  const at = (pair, t) => (random() < t ? pair[1] : pair[0]);
  /** A tree of the sort that grows `t` of the way along, `small` for one on a ledge. */
  const tree = (x, y, z, t, small = 1) => {
    const size = random();
    const turned = smoothstep(t + (random() - 0.5) * 0.35, 0.2, 0.8);
    if (random() < lerp(...looks.leafy, turned)) {
      const gold = random() < lerp(...looks.gold, turned);
      const color = tinted(gold ? TURNED[Math.floor(random() ** (looks.slim ? 3 : 1) * 3)] : looks.green, random);
      const scale = lerp(...looks.size, size) * small;
      stand(leafy, x, y - 0.3 * scale, z, scale, scale * (0.9 + random() * 0.25), color);
    } else {
      const scale = (0.55 + size * 0.6) * small;
      const slim = looks.slim ? lerp(1, 0.62, turned) : 1;
      stand(
        conifers,
        x,
        y - 0.25,
        z,
        scale * slim,
        scale * (1 + random() * 0.3),
        tinted(at(looks.conifer, turned), random),
      );
    }
  };
  const bush = (x, y, z, t, small = 1) => {
    const scale = (0.6 + random() * 0.9) * small;
    stand(bushes, x, y - 0.08, z, scale, scale * (0.75 + random() * 0.4), tinted(at(looks.bush, t), random));
  };
  let rows = 0;
  for (let s = starts; s < entry - 6; s += 0.6) {
    for (const side of [-1, 1]) {
      const [roll, chance] = [random(), random()];
      const out = BEHIND_FENCE - 7 + roll ** 1.6 * (PLANTED - BEHIND_FENCE);
      const p = road.offset(s + random() * 2, side * out);
      const near = road.nearest(p.x, p.z).distance;
      if (near < 7.4 || land.outside(p.x, p.z) < 4) continue;
      // In the land it leaves there are only bushes, up on the banks: that land's own trees stand on the rest.
      const theirs = insideNearFence(p.x, p.z, 3);
      if (theirs && (near < BEHIND_FENCE - 2 || near > 45 || chance < 0.62)) continue;
      const up = facingUp(p.x, p.z);
      if (up < 0.72) continue;
      const h = terrainHeight(p.x, p.z);
      const t = progress(pass, s);
      // In groves, with the open hillside between them, and thinner up in the snow.
      const cold = snowAt(p.x, p.z, h);
      const grove = smoothstep(fractalNoise(p.x / 38 + 5.5, p.z / 38 + 1.2, 2, 8419), 0.4, 0.62);
      if (chance < grove * 0.62 * (1 - 0.55 * cold) * lerp(1, looks.thick ?? 1, t)) {
        if (near > BEHIND_FENCE + 2.5) tree(p.x, h, p.z, t);
      } else if (chance > 0.62 + 0.25 * cold) {
        // Low ones on the verge inside the fence, that a car goes through, and none against the fence itself.
        const verge = near < BEHIND_FENCE - 1.6;
        if (verge ? near < BEHIND_FENCE - 2.6 && chance > 0.8 && cold < 0.1 : near > BEHIND_FENCE - 0.4)
          bush(p.x, h, p.z, t, verge ? 0.55 : 1);
      }
    }
    if (++rows % 32 === 0) yield 'pass';
  }
  for (const { at: s, out, y, room, side } of ledges) {
    const p = road.offset(s, side * out);
    const [roll, t] = [random(), progress(pass, s)];
    if (roll < 0.16 && room > 1.5 && out > BEHIND_FENCE + 3) tree(p.x, y, p.z, t, 0.62);
    else if (roll < 0.5) bush(p.x, y, p.z, t, 0.8);
  }
  yield 'pass';
  const boughs = foliageMaterial('boughs');
  const far = coniferGeometry('spruce', 'far');
  const farLeafy = looks.tree('far');
  kit.scatter.add({
    geometry: coniferGeometry('spruce'),
    far,
    shadow: shadowCaster(far, 3, 0.34),
    near: 100,
    cell: 90,
    material: boughs,
    items: conifers,
  });
  kit.scatter.add({
    geometry: looks.tree('near'),
    far: farLeafy,
    shadow: shadowCaster(farLeafy, 4, 0.28),
    near: 62,
    cell: 90,
    plainly: false,
    material: boughs,
    items: leafy,
  });
  kit.scatter.add({
    geometry: bushGeometry(),
    far: farThicket(),
    near: 70,
    range: 330,
    cell: 90,
    shadows: false,
    material: boughs,
    items: bushes,
  });
  yield 'pass';
}

/** Everything along the road to a far land from the fence of the land it leaves to its own, a slice at a time. `kit` is the land's (see kitFor in farbuild.js). */
export function* passSlices(kit) {
  const pass = PASSES.find(({ land }) => land === kit.land);
  const ledges = yield* rockSlices(kit, pass);
  yield* plantSlopes(kit, pass, ledges);
  sowVerges(kit, pass);
  yield 'pass';
}
