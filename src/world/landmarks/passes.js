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
import { PASSES, PLANTED, passMeadow, progress, snowLies } from '../passes.js';
import { rockMaterial, softenRockSlices } from '../rocks.js';
import { highSnow, terrainHeight } from '../terrain.js';
import { birchGeometry, broadleafGeometry, bushGeometry, coniferGeometry, shadowCaster } from '../trees.js';
import { bedsOf, heldBlocks, layScree, layWall, survey } from './bedrock.js';
import { Growth, farThicket } from './rainforest-plants.js';

/** Nothing that is solid, and no wall, stands nearer the road's middle than this: just behind its fence. */
const BEHIND_FENCE = 14.6;
/** How far out from the road the walls are looked for. */
const REACH = 120;
/** The walls are built in stretches about this long, each a mesh of its own, so that those out of view are skipped. */
const STRETCH = 290;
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
  canyonlands: {
    conifer: [
      [0.35, 0.42, 0.25, 0.03, 0.08, 0.05],
      [0.24, 0.26, 0.28, 0.03, 0.06, 0.05],
    ],
    leafy: [0.45, 0.1],
    gold: [0.85, 0.5],
    green: [0.21, 0.36, 0.38, 0.03, 0.08, 0.05],
    bush: [
      [0.33, 0.42, 0.27, 0.04, 0.1, 0.05],
      [0.17, 0.22, 0.42, 0.04, 0.06, 0.06],
    ],
    flowers: ['#e8c04a', '#d9704a', '#e9dcc0', '#c98a9a'],
    tree: broadleafGeometry,
    size: [0.55, 0.85],
    thick: 0.3,
  },
  savanna: {
    conifer: [
      [0.36, 0.42, 0.23, 0.03, 0.08, 0.05],
      [0.25, 0.32, 0.27, 0.03, 0.06, 0.04],
    ],
    leafy: [0.12, 1],
    gold: [0.7, 0.05],
    green: [0.195, 0.38, 0.35, 0.03, 0.08, 0.05],
    bush: [
      [0.34, 0.42, 0.26, 0.04, 0.1, 0.05],
      [0.16, 0.36, 0.36, 0.04, 0.08, 0.05],
    ],
    flowers: ['#e6c25a', '#d98a4a', '#efe6cc', '#c0603a'],
    tree: broadleafGeometry,
    size: [0.6, 0.95],
    thick: 0.55,
  },
  highlands: {
    conifer: [
      [0.37, 0.32, 0.24, 0.03, 0.06, 0.05],
      [0.34, 0.26, 0.22, 0.03, 0.05, 0.04],
    ],
    leafy: [0, 1],
    gold: [0.8, 0.4],
    green: [0.2, 0.42, 0.38, 0.03, 0.08, 0.05],
    bush: [
      [0.32, 0.28, 0.28, 0.04, 0.08, 0.05],
      [0.2, 0.5, 0.33, 0.03, 0.08, 0.05],
    ],
    flowers: ['#c78ab8', '#efe9da', '#d9c25a', '#b26a9a'],
    tree: birchGeometry,
    size: [0.35, 0.55],
    slim: true,
    thick: 0.06,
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

/** How far out from the road the walls of a pass begin to thin out, as a share of how far they go. */
const WHOLE = 0.55;

/** The walls of a pass and what lies at their feet, a stretch at a time. Gives back the ledges, for what grows on them. */
export function* rockSlices(kit, pass) {
  const { starts, leaves, entry, road, walled } = pass;
  const wall = {
    ...pass,
    near: BEHIND_FENCE,
    reach: REACH,
    topped: (x, z, s, out) => passMeadow(pass, progress(pass, s), x, z, out),
    snowy: (x, z, y) => snowLies(x, z, 0.95, snowAt(x, z, y)),
    mossy: s => lerp(0.4, 0.7, progress(pass, s)),
    left: walled && (({ x, z }) => 1 - smoothstep(road.nearest(x, z).distance, walled * WHOLE, walled)),
  };
  const lies = [yield* survey(wall, -1), yield* survey(wall, 1)];
  let low = Infinity;
  for (let s = leaves; s < entry; s += 10) low = Math.min(low, terrainHeight(road.at(s).x, road.at(s).z));
  const beds = bedsOf(low - 4, 8101 + Math.round(entry));
  const ledges = [];
  const pieces = Math.max(1, Math.round((entry - starts) / STRETCH));
  if (walled) {
    // Laid once to see which blocks would be left standing alone, and then without those.
    const blocks = [];
    const kept = block => blocks.push(block);
    for (const lie of lies)
      for (let n = 0; n < pieces * 3; n++) {
        const [from, to] = [n, n + 1].map(m => lerp(starts, entry, m / (pieces * 3)));
        layWall({ ...wall, kept }, lie, beds, { from, to, into: { positions: [], colors: [] }, ledges: [], feet: [] });
        yield 'pass';
      }
    const name = ({ side, bed, from }) => `${side} ${bed} ${Math.round(from * 10)}`;
    const held = new Set([...heldBlocks(blocks)].map(name));
    wall.kept = block => held.has(name(block));
  }
  for (let k = 0; k < pieces; k++) {
    const [from, to] = [k, k + 1].map(n => lerp(starts, entry, n / pieces));
    const feet = [];
    const parts = [];
    for (const lie of lies) {
      // A piece of it at a time, as smoothing one long wall would hold a frame up.
      for (const [a, b] of [0, 1, 2].map(n => [lerp(from, to, n / 3), lerp(from, to, (n + 1) / 3)])) {
        const into = { positions: [], colors: [] };
        layWall(wall, lie, beds, { from: a, to: b, into, ledges, feet });
        yield 'pass';
        if (into.positions.length)
          parts.push(yield* softenRockSlices(triangleGeometry(into.positions, into.colors), 30));
        yield 'pass';
      }
    }
    yield* layScree(wall, feet, createRandom(8209 + k), parts);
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
  yield 'pass';
  yield* kit.scatter.addSlices({
    geometry: coniferGeometry('spruce'),
    far,
    shadow: shadowCaster(far, 3, 0.34),
    near: 100,
    cell: 90,
    material: boughs,
    items: conifers,
  });
  yield* kit.scatter.addSlices({
    geometry: looks.tree('near'),
    far: farLeafy,
    shadow: shadowCaster(farLeafy, 4, 0.28),
    near: 62,
    cell: 90,
    plainly: false,
    material: boughs,
    items: leafy,
  });
  yield* kit.scatter.addSlices({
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
