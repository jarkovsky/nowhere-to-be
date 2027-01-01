// The new town's building sites (see NEWTOWN in layout.js): its newest plots at every stage, behind
// hired fences on concrete feet. One marked out with boards and strings, one being dug by a small
// excavator, bare slabs with their bars sticking up, walls of big white blocks half up with their
// pallets beside them, a shell of two storeys in scaffolding under the bare timbers of its roof, a
// house nearly done with its render half on and its windows still under film, and two blocks of flats
// going up. The builders' yards have their offices of stacked cabins, a toilet, a skip, heaps
// of sand and gravel and a cement mixer, and a concrete mixer lorry stands by the flats; builders in
// hi-vis are at work everywhere. Three small self-erecting cranes slew slowly between their piles of
// pallets and the walls going up, lowering and lifting their loads with a pause at either end, a
// lamp at each jib's tip at night. All that is built or brought is models; the ground is siteground.js.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { smoothstep } from '../../core/math.js';
import { NEWTOWN } from '../layout.js';
import { PartsBuilder, freeze } from '../build.js';
import { SHADOW_LAYER } from '../scatter.js';
import { excavator, skidSteer, dumpTruck } from './roadworks.js';
import { framer } from './frame.js';
import { workMachine } from './workmodels.js';
import { fileOf } from '../../vehicles/modelled.js';
import { building } from './homes.js';
import { raise } from './raised.js';
import { moved, setDown, standing, stretched } from './setdown.js';
import { addHeap, addPatch, addPuddle, addRuts } from './siteground.js';
import { POSES } from '../people.js';
import { person, place } from './footfolk.js';
import { HI_VIS, HI_VIS_ORANGE, LEVEL, WHOLE_PLOTS } from './newtownkit.js';

const SAND = '#d8c48e';
const GRAVEL = '#a9a395';
const EARTH = '#8a6e50';
/** The string a house is marked out with. */
const STRING = '#f0e0a0';
/** The toe boards of the scaffolds, painted by whoever hires them out, and the nets hung on some of the fences. */
const TOES = ['#b5402f', '#3c6c9a', '#c29a5e'];
const NETS = ['#83947c', '#939a96'];
/** What the cabins are painted. */
const CABINS = { cream: '#e9e3d2', blue: '#5f86a3' };

/** How far the plots of one mesh may be from the first of them. */
const STRETCH = 70;
/** How long a bay of the scaffolding is. */
const BAY = 2.5;

/**
 * The builders, to be placed: each in a hard hat, hi-vis, gloves and boots, and no two of them
 * the same build, colours or stance. There are three dozen of them on the plots, so only one
 * kind wears the bands over the vest.
 */
const builders = [
  person({
    role: 'builder',
    waistcoat: HI_VIS,
    jacket: '#59636e',
    trousers: '#3b4250',
    hat: '#f2f2ee',
    pose: POSES.hips,
  }),
  person({
    role: 'builder',
    build: 'woman',
    hairstyle: 'bun',
    waistcoat: HI_VIS_ORANGE,
    jacket: '#8a7a66',
    trousers: '#3b4250',
    hat: '#f2f2ee',
  }),
  person({
    role: 'builder',
    vest: HI_VIS,
    jacket: '#8a4a3a',
    sleeves: 'short',
    trousers: '#5a5246',
    hat: '#e8c23a',
    beard: true,
    pose: POSES.talk,
  }),
];

/** A plot's builder: everything in the plot's own frame, its front at z = 0 and the street beyond it. */
function siteKit(plot, parts) {
  const frame = framer(plot, LEVEL);
  /** The place (lx, lz) in the plot, `y` over its ground, turned by `ry`. */
  const at = (lx, lz, ry = 0, y = 0) => frame.at(lx, y, lz, { ry: plot.rotation + ry });
  const put = (model, names, spot, paint = {}) => building(model).add(parts, spot, names, false, paint);
  return {
    parts,
    at,
    local: frame.local,
    /** Sets down pieces of a model there, or all of it with `null`. */
    put,
    goods: (name, lx, lz, ry = 0) => put('sitegoods', [name], at(lx, lz, ry)),
    gear: (name, lx, lz, ry = 0) => put('sitegear', [name], at(lx, lz, ry)),
    heap: (lx, lz, color, heap) => addHeap(parts, at(lx, lz), color, { seed: lx + lz, ...heap }),
    /** A string or a wire between two points, [lx, y, lz] each. */
    string: (a, b) => parts.beam(frame.at(...a), frame.at(...b), 0.015, STRING),
    builder: (lx, lz, ry, kind = 0, y = 0) => place(parts, builders[kind], at(lx, lz, ry, y)),
  };
}

/**
 * A hired fence along the front of a plot, panel by panel on concrete feet, with one left open as the gate,
 * and the ruts the lorries have worn in by that. Nets against the dust hang only at a corner where a heap or a silo
 * is behind them, two side by side, and never before the machines or whoever is at work.
 */
function meshFence(kit, { width, id, kind }) {
  const panel = 3.4;
  const count = Math.floor((width - 0.4) / panel);
  const start = -count * panel * 0.5;
  const open = Math.floor(count / 2);
  for (let k = 0; k < count; k++) {
    const netted = (kind === 'yard' && k >= count - 2) || (kind === 'rising' && k < 2);
    const net = (k + id) % 2 ? 'net' : 'netloose';
    const names = netted ? ['panel', net] : ['panel'];
    kit.put('sitegear', names, kit.at(start + k * panel, -0.6, k === open ? 0.9 : 0), { [net]: NETS[id % 2] });
  }
  // The gate's free end stands on a foot of its own, and so does the last panel's.
  kit.gear('foot', start + open * panel + Math.cos(0.9) * panel, -0.6 - Math.sin(0.9) * panel, 0.9);
  kit.gear('foot', start + count * panel, -0.6);
  addRuts(kit.parts, kit.at(start + (open + 0.5) * panel, 0));
}

/**
 * What is stacked along the edges of a plot while it is built on, in the strip between its walls and its side: boards on
 * bearers, pipes for the drains, rubble and broken blocks; and a puddle or two.
 */
function stacked(kit, { width, depth, id }) {
  const edge = width / 2 - 1.1;
  if (id % 3) kit.goods('planks', -edge, -9.5 - (id % 3), Math.PI / 2 + 0.03 * ((id % 3) - 1));
  if (id % 2) kit.goods('pipes', edge, -4.2, Math.PI / 2);
  else kit.goods('rubble', edge, -3.4, id);
  if (id % 3 === 2) kit.goods('rubble', -edge + 0.2, -depth + 2.4, id * 2);
  addPuddle(kit.parts, kit.at((id % 2 ? 1 : -1) * width * 0.24, -3.4 - (id % 3) * 0.6), 0.75 + (id % 4) * 0.12, id);
  if (id % 2) addPuddle(kit.parts, kit.at(-width * 0.33, -depth * 0.55), 0.6 + (id % 3) * 0.15, id * 1.7);
}

/**
 * Scaffolding along the `sides` of a box of walls (x0..x1 by z1..z0 in the plot's frame, z0 the front), with decks up to
 * 4 m or to 6: the runs before and behind take the corners, and those at the ends stand between them. The ladders
 * are on the side `up`.
 */
function scaffold(kit, { x0, x1, z0, z1 }, top, sides, up) {
  const model = building('scaffold');
  const out = 1.1;
  const runs = {
    front: [x0 - out, z0, 0, x1 - x0 + out * 2],
    back: [x1 + out, z1, Math.PI, x1 - x0 + out * 2],
    right: [x1, z0, Math.PI / 2, z0 - z1],
    left: [x0, z1, -Math.PI / 2, z0 - z1],
  };
  for (const side of sides) {
    const [x, z, ry, length] = runs[side];
    const bays = Math.round(length / BAY);
    const run = standing(kit.at(x, z, ry)).multiply(stretched(length / bays / BAY, 1, 1));
    for (let k = 0; k < bays; k++) {
      const names = top > 4 ? ['base', 'lift', 'top6', 'toes2', 'toes4', 'toes6'] : ['base', 'top4', 'toes2', 'toes4'];
      if (k % 5 === 1) names.push('brace');
      if (side === up && k === bays - 2) names.push('ladder');
      if (k === bays - 1) names.push(top > 4 ? 'end6' : 'end4');
      const tone = lift => TOES[(k * 2 + lift + side.length) % 3];
      const paint = { toes2: tone(0), toes4: tone(1), toes6: tone(2) };
      setDown(kit.parts, model, run.clone().multiply(moved(k * BAY, 0, 0)), names, paint);
    }
  }
}

/** The house's box on a building plot: where its walls go, in the plot's frame. Every model of one is made to it. */
function footprint({ id }) {
  const x0 = -5.5 + (id % 2 ? -1 : 1);
  return { x0, x1: x0 + 11, z0: -7, z1: -16.5 };
}

/** One building plot, at whatever stage it is (see the top of this file). */
function* site(plot, parts, cranes, group) {
  const kit = siteKit(plot, parts);
  const { at, put, goods, gear, heap, builder } = kit;
  const box = footprint(plot);
  const { x0, x1, z0, z1 } = box;
  const [midX, midZ, back] = [(x0 + x1) / 2, (z0 + z1) / 2, -plot.depth];
  const along = f => -plot.width / 2 + 2 + (plot.width - 4) * f;
  meshFence(kit, plot);
  yield 'sites';
  stacked(kit, plot);
  yield 'sites';
  switch (plot.kind) {
    case 'pegged': {
      // Boards at the corners and strings between them, a surveyor at the tripod, a heap of topsoil.
      const [out, tied] = [0.6, 0.75];
      for (const [x, z, ry] of [
        [x0 - out, z0 + out, 0],
        [x1 + out, z0 + out, -Math.PI / 2],
        [x1 + out, z1 - out, Math.PI],
        [x0 - out, z1 - out, Math.PI / 2],
      ])
        gear('profile', x, z, ry);
      for (const x of [x0, x1]) kit.string([x, tied, z0 + out], [x, tied, z1 - out]);
      for (const z of [z0, z1]) kit.string([x0 - out, tied, z], [x1 + out, tied, z]);
      gear('tripod', x1 + 3, z0 - 3, Math.PI);
      builder(x1 + 3, z0 - 2.3, Math.PI);
      gear('barrow', x0 - 2, z1 + 2, 2);
      heap(along(0.5), back + 7, EARTH, { radius: 3.4, long: 1.5, height: 1.6 });
      break;
    }
    case 'dig': {
      // The excavator at the edge of its hole, the earth heaped beside it, a dumper waiting.
      addPatch(parts, at(midX, midZ), x1 - x0 + 1, z0 - z1 + 1);
      heap(x1 + 3, midZ - 3, EARTH, { radius: 2.9, height: 1.8 });
      heap(x1 + 2.4, midZ + 1, EARTH, { radius: 2, slid: 2 });
      gear('barrier', x0 - 2.2, z0 - 1, Math.PI / 2);
      yield 'sites';
      setMachine(group, posedExcavator(), at(x0 + 1.5, z1 - 4, 2.6));
      yield 'sites';
      setMachine(group, dumpTruck(), at(x1 + 2.5, back + 8, 0.2, -0.035));
      builder(x0 - 1.5, z0 + 1.5, 2.4, 1);
      break;
    }
    case 'slab': {
      put('rawhouse', ['slab', 'bars'], at(midX, midZ));
      goods('clayblocks', x1 + 2, z0 - 2, Math.PI / 2);
      goods('clayblocks', x1 + 2, z0 - 3.5, Math.PI / 2 + 0.06);
      goods('mats', midX - 0.6, midZ + 1.6 - 9.3, 0.08);
      gear('box', x0 - 2, z0 - 0.5, 0.3);
      heap(along(0.3), back + 5, GRAVEL, { radius: 2.1 });
      builder(x0 + 2, z0 - 3, 0.6, 0, 0.3);
      builder(x0 + 4, z1 + 2, 3.6, 2, 0.3);
      break;
    }
    case 'walls': {
      put('blockwalls', null, at(midX, midZ));
      for (let k = 0; k < 3; k++) goods('whiteblocks', x1 + 2.1, z0 - 1.6 - k * 1.5, Math.PI / 2 + 0.05 * (k - 1));
      goods('openpallet', x1 + 2.1, z0 - 6.2, Math.PI / 2);
      gear('mixer', x0 - 2, z0 - 3, 0.6);
      goods('sacks', x0 - 2.1, z0 - 5, Math.PI / 2);
      heap(x0 - 2.3, z1 + 0.6, SAND, { radius: 1.6, slid: 0.4 });
      gear('barrow', x0 - 1.7, z1 + 3.2, 0.5);
      builder(x0 + 3, z0 + 0.9, Math.PI + 0.2);
      builder(x1 - 2, z1 - 0.9, 0, 1);
      builder(x0 - 1, z0 - 2.4, 1.9, 2);
      cranes.targets.set(plot.id, { ...kit.local(midX, midZ), y: LEVEL + 3 });
      break;
    }
    case 'shell': {
      put('rawhouse', ['slab', 'shell', 'roof'], at(midX, midZ));
      yield 'sites';
      scaffold(kit, box, 6, ['front', 'back', 'right'], 'front');
      yield 'sites';
      for (let k = 0; k < 2; k++) goods('clayblocks', x0 - 2.4, z0 - 1.5 - k * 1.5, Math.PI / 2 + 0.1);
      for (let k = 0; k < 2; k++) goods('tiles', x0 - 2.4, z0 - 4.6 - k * 1.4, Math.PI / 2 - 0.04);
      goods('planks', x1 + 2.6, z1 - 2.2, 0.05);
      goods('insulation', x0 + 1.5, z1 - 3.4, 0.1);
      builder(x1 + 1.9, z0 + 1.7, 0.3);
      builder(x0 + 3, z1 - 2, 3.0, 2);
      builder(x0 + 5, z0 + 2, 0, 1);
      break;
    }
    case 'render': {
      // Nearly done: the scaffolding is down already where the render is.
      put('freshhouse', null, at(midX, midZ));
      yield 'sites';
      scaffold(kit, box, 6, ['back', 'left'], 'back');
      yield 'sites';
      goods('sacks', x0 - 2.6, z0 - 1);
      goods('insulation', x0 - 2.3, z0 + 1.6, 0.12);
      gear('toilet', x1 + 2.7, z1 - 1, -Math.PI / 2);
      gear('mixer', x1 + 2, z0 + 0.6, -0.5);
      builder(x1 + 1.6, z0 - 2, -1.4, 1);
      builder(x0 - 2, z0 + 3.4, 0.7);
      break;
    }
    case 'rising': {
      // A block of flats going up: its ground floor up and the floor over it cast, the next floor's walls
      // rising (two floors done on the larger), scaffolding round three sides.
      const floors = plot.storeys ?? 2;
      const front = plot.id % 2 ? 0 : 2;
      const block = { x0: -15 + front, x1: 15 + front, z0: -8, z1: -20 };
      // Where its crane stands, in the plot's frame, to put its pile and its loads in reach.
      const c = NEWTOWN.cranes.find(one => one.plot === plot.id);
      const [cos, sin] = [Math.cos(plot.rotation), Math.sin(plot.rotation)];
      const [dx, dz] = [c.x - plot.x, c.z - plot.z];
      const [cx, cz] = [dx * cos - dz * sin, dx * sin + dz * cos];
      const towards = cx < front ? 1 : -1;
      for (let f = 0; f < floors; f++) {
        put('risingflats', null, at(front, -14, 0, f * 3));
        yield 'sites';
      }
      put('risingtop', null, at(front, -14, 0, floors * 3));
      yield 'sites';
      scaffold(kit, block, floors > 1 ? 6 : 4, ['front', 'back', 'right'], 'front');
      yield 'sites';
      // The boards the floors are cast on, and the mats of bars that go into them.
      goods('panels', block.x0 - 3, -26);
      goods('panels', block.x0 - 3, -24.4, 0.05);
      goods('mats', block.x0 + 1.5, -25.5, 0.06);
      gear('silo', block.x0 - 3, -10.5, Math.PI / 2);
      gear('box', block.x0 - 2.6, -7, 0.2);
      // A lorry with concrete by the front.
      const lorry = Math.min(block.x1 + 4.5, plot.width / 2 - 4);
      setMachine(group, mixerLorry(), at(lorry, -5.5, Math.PI / 2));
      builder(block.x1 + 1.9, -9, -1.2, 2);
      builder(block.x0 + 6, -22, 3.1);
      builder(block.x0 + 9, -22.3, 2.9, 1);
      const reach = Math.max(block.x0 + 3, Math.min(block.x1 - 3, cx));
      cranes.targets.set(plot.id, { ...kit.local(reach, -17), y: LEVEL + floors * 3 + 1.7 });
      const [px, pz] = [cx + towards * 8, Math.max(cz - 10, back + 3)];
      pileUnderCrane(kit, cranes, plot, px, pz);
      break;
    }
    case 'yard': {
      // The site office: two cabins side by side and a third on top of one, a stair up to it, windows that are lit
      // late; a toilet, a skip, heaps, a mixer, pallets, a small loader.
      const [ox, oz] = [-plot.width / 2 + 3.4, back + 2.6];
      const cabin = (names, x, y, color) => put('sitehut', names, at(x, oz, 0, y), { skin: color });
      cabin(['hut', 'skin', 'step', 'lights'], ox, 0, CABINS.cream);
      put('sitehut', ['stair'], at(ox, oz));
      cabin(['hut', 'skin', 'cooler', 'lights'], ox, 2.68, CABINS.blue);
      cabin(['hut', 'skin', 'step'], ox + 4.5, 0, CABINS.cream);
      yield 'sites';
      gear('toilet', ox + 7.9, oz - 0.3);
      gear('box', ox + 4.8, oz + 3.2, 0.2);
      gear('skip', plot.width / 2 - 2.6, back + 4, Math.PI / 2);
      heap(plot.width / 2 - 3.3, -10, SAND, { radius: 2.2, slid: 2.4 });
      heap(plot.width / 2 - 3.3, -16, GRAVEL, { radius: 2, slid: 3.6 });
      gear('mixer', 0, -12, 0.4);
      gear('barrow', 1.5, -13.4, 2.4);
      goods('insulation', -plot.width / 2 + 2.6, -14.5, Math.PI / 2);
      goods('tiles', -plot.width / 2 + 2.4, -17.6, Math.PI / 2);
      yield 'sites';
      setMachine(group, posedLoader(), at(-4, -22, 2.2));
      builder(-1, -9.5, 0.8);
      builder(ox + 3.9, oz + 4.6, 2.8, 1);
      pileUnderCrane(kit, cranes, plot, -1.1, -6.5);
      break;
    }
    default:
      break;
  }
}

/** The pallets a crane takes its loads from, round the spot (px, pz) it lowers its hook to. */
function pileUnderCrane(kit, cranes, plot, px, pz) {
  for (const [dx, dz, name] of [
    [-1.6, 0, 'whiteblocks'],
    [1.6, 0.1, 'whiteblocks'],
    [-1.6, 1.4, 'whiteblocks'],
    [0, 1.5, 'clayblocks'],
    [1.6, 1.5, 'whiteblocks'],
  ])
    kit.goods(name, px + dx, pz + dz, 0.04 * dx);
  cranes.piles.set(plot.id, { ...kit.local(px, pz), y: LEVEL });
}

/** The roadworks' excavator, posed with its bucket down in its hole. */
function posedExcavator() {
  const machine = excavator();
  machine.upper.rotation.y = 0.2;
  machine.boom.rotation.x = 0.35;
  machine.stick.rotation.x = -1.6;
  machine.bucket.rotation.x = 0.4;
  return machine;
}

/** The roadworks' small loader, its bucket lowered. */
function posedLoader() {
  const machine = skidSteer();
  machine.arms.rotation.x = 0.1;
  machine.bucket.rotation.x = -0.1;
  return machine;
}

/** A concrete mixer lorry, its drum tipped back over its chassis. */
const mixerLorry = () => workMachine('mixerlorry', { painted: '#e9e5da' });

/**
 * Sets a machine down at `at`, to stand there. Its shadow is that of its far shape from near by as well, which costs
 * less than a tenth of what the machine's own would: near to, that is on the layers that only the shadows see.
 */
function setMachine(group, machine, at) {
  const { root } = machine;
  root.position.set(at.x, at.y, at.z);
  root.rotation.set(0, at.ry ?? 0, 0);
  const drawn = root.children.find(child => child.isLOD);
  const [whole, simple] = drawn.levels.map(({ object }) => object);
  whole.traverse(object => {
    object.castShadow = false;
  });
  for (const level of [0, 1, 2]) simple.layers.enable(SHADOW_LAYER + level);
  drawn.update = camera => {
    THREE.LOD.prototype.update.call(drawn, camera);
    if (simple.visible) simple.layers.enable(0);
    else simple.layers.disable(0);
    simple.visible = true;
  };
  root.updateMatrixWorld(true);
  machine.follow();
  freeze(root);
  group.add(root);
}

/** What the crane's model (see models/towercrane.py) is made to: its height, its reach, and where its mast and its jib begin. */
const MADE = { height: 24, jib: 26, foot: 3.1, root: 0.4 };

/**
 * A self-erecting tower crane at (x, z): its foot stands still, among `statics`, and the rest turns on
 * it. Returns the turning group, its jib out along +X, and how high the jib is.
 */
function* crane({ x, z, height, jib }, statics, glowMaterial) {
  const found = fileOf('towercrane');
  raise(found, { parts: statics }, { x, y: LEVEL, z, ry: 0 }, { only: ['base'] });
  const [turning, tip] = [new PartsBuilder(), new PartsBuilder()];
  const only = ['turning', 'lacing', 'bay', 'glow'];
  // Its jib lies along +X, as it is turned by the crane's round.
  raise(found, { parts: turning, glow: tip }, { x: 0, y: 0, z: 0, ry: Math.PI / 2 }, { only });
  // One of the town's three is as tall as this and reaches as far; the others are drawn out or in to theirs.
  const [up, out] = [(height - MADE.foot) / (MADE.height - MADE.foot), (jib - MADE.root) / (MADE.jib - MADE.root)];
  for (const { attributes } of [...turning.parts, ...tip.parts]) {
    const { position } = attributes;
    for (let i = 0; i < position.count; i++) {
      const [px, py] = [position.getX(i), position.getY(i)];
      if (py > MADE.foot)
        position.setY(i, py < MADE.height ? MADE.foot + (py - MADE.foot) * up : py - MADE.height + height);
      if (px > MADE.root && py > MADE.foot + 6) position.setX(i, MADE.root + (px - MADE.root) * out);
    }
    yield 'sites';
  }
  const group = new THREE.Group();
  group.position.set(x, LEVEL, z);
  group.add(turning.mesh());
  group.add(tip.mesh({ material: glowMaterial, castShadow: false }));
  // The trolley hangs from the chords of the jib, which are a little over its foot.
  return { group, jibY: height + 0.08 };
}

/** What a crane lifts: the model and the piece of it, and how far under the hook that has its foot, or what it hangs by. */
const LOADS = {
  blocks: ['sitegoods', 'whiteblocks', -3.38],
  timber: ['sitegoods', 'planks', -2.4],
  bucket: ['sitegear', 'bucket', -0.8],
};

/**
 * The trolley, its rope, the hook and the load it carries, as one mesh whose rope and hook are moved
 * by shifting its corners (see `set`), so the whole costs one draw call.
 */
function hookGear(kind) {
  const [trolley, rope, hook, load] = [0, 1, 2, 3].map(() => new PartsBuilder());
  for (const [parts, piece] of [
    [trolley, 'trolley'],
    [hook, 'hook'],
  ])
    building('sitegear').add(parts, {}, [piece]);
  rope.box(0.04, 1, 0.04, '#2f3133', { y: -0.9 });
  // What hangs in it, its top under the slings, or from the hook itself.
  const [model, piece, top] = LOADS[kind];
  building(model).add(load, { y: top }, [piece]);
  // The slings down to the load.
  if (top < -2)
    for (const [sx, sz] of [
      [-0.5, -0.4],
      [0.5, -0.4],
      [0.5, 0.4],
      [-0.5, 0.4],
    ])
      load.beam({ x: 0, y: -0.8, z: 0 }, { x: sx, y: -2, z: sz }, 0.03, '#3a3d40');
  const pieces = [trolley, rope, hook, load].map(p => p.geometry());
  const ranges = [];
  let start = 0;
  for (const g of pieces) {
    ranges.push([start, start + g.attributes.position.count]);
    start += g.attributes.position.count;
  }
  const merged = new PartsBuilder();
  merged.parts.push(...pieces);
  // Lit by the normals of the models in it.
  merged.smooth = true;
  const mesh = merged.mesh();
  const positions = mesh.geometry.attributes.position;
  const base = Float32Array.from(positions.array);
  mesh.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -12, 0), 16);
  let bottom = 0;
  for (let i = ranges[3][0]; i < ranges[3][1]; i++) bottom = Math.min(bottom, base[i * 3 + 1]);
  return {
    mesh,
    /** How far below the hook the bottom of its load hangs (negative). */
    bottom,
    /** Drops the hook `drop` metres below the trolley, carrying its load or not. */
    set(drop, carrying) {
      const a = positions.array;
      for (let i = ranges[1][0]; i < ranges[1][1]; i++) {
        a[i * 3 + 1] = base[i * 3 + 1] < -0.5 ? -drop : -0.4;
      }
      for (let i = ranges[2][0]; i < ranges[2][1]; i++) a[i * 3 + 1] = base[i * 3 + 1] - drop;
      for (let i = ranges[3][0]; i < ranges[3][1]; i++) {
        a[i * 3] = carrying ? base[i * 3] : 0;
        a[i * 3 + 1] = carrying ? base[i * 3 + 1] - drop : -drop;
        a[i * 3 + 2] = carrying ? base[i * 3 + 2] : 0;
      }
      positions.needsUpdate = true;
    },
  };
}

/**
 * A crane's round: pick a load up off the pile, lift it, slew round to the walls and trolley out,
 * lower it, pause while it is taken off, lift the empty hook, and slew back. Each step eases in and
 * out, and there are pauses between. Returns the pose at `time` along it.
 */
function craneRound(c, pile, target, jibY, bottom) {
  const polar = p => ({ angle: Math.atan2(-(p.z - c.z), p.x - c.x), radius: Math.hypot(p.x - c.x, p.z - c.z) });
  const [from, to] = [polar(pile), polar(target)];
  let turn = to.angle - from.angle;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  const high = 3.5;
  const [low0, low1] = [jibY - (pile.y - LEVEL) + bottom, jibY - (target.y - LEVEL) + bottom];
  const slew = Math.abs(turn) / 0.12 + 4;
  // [duration, angle, radius, drop, carrying] at the end of each step.
  const steps = [
    [5, 0, from.radius, low0, false],
    [3, 0, from.radius, low0, true],
    [7, 0, from.radius, high, true],
    [slew, 1, to.radius, high, true],
    [4, 1, to.radius, high, true],
    [7, 1, to.radius, low1, true],
    [5, 1, to.radius, low1, false],
    [6, 1, to.radius, high, false],
    [9, 1, to.radius, high, false],
    [slew, 0, from.radius, high, false],
    [4, 0, from.radius, high, false],
  ];
  const total = steps.reduce((sum, s) => sum + s[0], 0);
  return time => {
    let t = time % total;
    let prev = steps.at(-1);
    for (const step of steps) {
      if (t > step[0]) {
        t -= step[0];
        prev = step;
        continue;
      }
      const e = smoothstep(t / step[0], 0, 1);
      const lerp = (a, b) => a + (b - a) * e;
      return {
        angle: from.angle + turn * lerp(prev[1], step[1]),
        radius: lerp(prev[2], step[2]),
        drop: lerp(prev[3], step[3]),
        carrying:
          step[4] && prev[4]
            ? true
            : step[4] && !prev[4]
              ? t > step[0] * 0.5
              : prev[4] && !step[4]
                ? t < step[0] * 0.5
                : false,
      };
    }
    return { angle: from.angle, radius: from.radius, drop: high, carrying: false };
  };
}

/** Builds the building sites all at once (see newtownSiteSlices). */
export const buildNewtownSites = (group, obstacles) => runToEnd(newtownSiteSlices(group, obstacles));

/** Everything of the building sites (see the top of this file), into `group`, with their solid parts added to `obstacles`. */
export function* newtownSiteSlices(group, obstacles) {
  // A mesh for each stretch of plots, so that where the camera is close to one the rest still has its far shapes.
  const stretches = [];
  const cranes = { targets: new Map(), piles: new Map() };
  let count = 0;
  for (const { plot, solid } of WHOLE_PLOTS) {
    if (!['render', 'shell', 'walls', 'slab', 'yard', 'dig', 'pegged', 'rising'].includes(plot.kind)) continue;
    const last = stretches.at(-1);
    const goesOn = last && last.rotation === plot.rotation && Math.hypot(plot.x - last.x, plot.z - last.z) < STRETCH;
    if (!goesOn) stretches.push({ ...plot, plots: new Set(), parts: new PartsBuilder() });
    const { plots, parts } = stretches.at(-1);
    plots.add(plot.id);
    yield* site(plot, parts, cranes, group);
    yield 'sites';
    obstacles.push(solid);
    if (++count % 3 === 0) yield 'sites';
  }
  // Each crane works between a pile in its own plot or the yard beside it and the walls nearest it.
  const lamps = new THREE.MeshLambertMaterial({ color: '#5a2a24', emissive: '#ff5a3a', emissiveIntensity: 0 });
  const working = [];
  for (const [k, c] of NEWTOWN.cranes.entries()) {
    const near = (map, fallback) => {
      let best = fallback;
      for (const p of map.values()) {
        const d = Math.hypot(p.x - c.x, p.z - c.z);
        if (d < c.jib - 2 && d > 6 && (!best || d < Math.hypot(best.x - c.x, best.z - c.z))) best = p;
      }
      return best;
    };
    const pile = near(cranes.piles, { x: c.x + 8, z: c.z, y: LEVEL });
    const target = near(cranes.targets, { x: c.x, z: c.z - 12, y: LEVEL + 3 });
    const { group: turning, jibY } = yield* crane(c, stretches.find(({ plots }) => plots.has(c.plot)).parts, lamps);
    turning.userData.crane = true;
    const gear = hookGear(['blocks', 'timber', 'bucket'][k % 3]);
    gear.mesh.position.y = jibY;
    turning.add(gear.mesh);
    group.add(turning);
    working.push({ turning, gear, round: craneRound(c, pile, target, jibY, gear.bottom), offset: k * 23 });
    yield 'cranes';
  }
  yield 'cranes';
  for (const { parts } of stretches) group.add(yield* parts.meshSlices());
  const pose = time => {
    for (const { turning, gear, round, offset } of working) {
      const { angle, radius, drop, carrying } = round(time + offset);
      turning.rotation.y = angle;
      gear.mesh.position.x = radius;
      gear.set(drop, carrying);
    }
  };
  let time = 0;
  pose(0);
  return {
    update(dt, night) {
      time += dt;
      lamps.emissiveIntensity = night * 1.6;
      pose(time);
    },
  };
}
