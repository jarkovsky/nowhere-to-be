// The new town's finished homes (see NEWTOWN in layout.js): new family houses in white render with
// dark grey window frames, some with flat roofs, some with shallow or steep pitched ones in grey or
// orange tiles, a terrace of houses on the avenue and two blocks of flats with balconies in their
// garden. Their gardens are new lawns behind low fences, with young hedges, a trampoline here, a
// washing line there, bins by the gate and a car on the drive. People are about: someone mowing,
// someone hanging out the washing, a child bouncing on a trampoline, a man walking his dog round the
// flats' garden and a child on a scooter round the playground. At night most of the windows are lit,
// and smoke rises from a few chimneys.
import * as THREE from 'three';
import { runToEnd } from '../../core/slices.js';
import { createRandom } from '../../core/math.js';
import { animalKit, createFlock } from '../animals.js';
import { NEWTOWN } from '../layout.js';
import { youngCrownGeometry } from '../trees.js';
import { PartsBuilder, gableEnds, gableRoof, hipRoof, profile, vertexColorMaterial } from '../build.js';
import { framer } from './frame.js';
import { createGlowMaterial, createSmokes, glowParts } from './footkit.js';
import { place } from './footfolk.js';
import {
  FRAME,
  HEDGE,
  LARCH,
  LEVEL,
  RENDER,
  RENDER_GREY,
  RENDER_WARM,
  ROOF,
  TILES,
  WHOLE_PLOTS,
  bakeCar,
  familyCar,
  resident,
} from './newtownkit.js';

const GLASS = '#3f4d55';
const SILL = '#d8d6cf';
const FENCE = '#5d6368';
const PAVERS = '#b7b1a5';
const BALCONIES = ['#9db08a', '#d3a65c', '#c07d5e', '#7f97a8', '#b9a98c'];
/** The walked dog's coat, and how much smaller than its model it is. */
const DOG_COAT = '#a87b50';
const DOG_SCALE = 0.52;
const AWAY = { x: Infinity, z: Infinity };
const PAINTS = ['#c8ccd0', '#2f3a48', '#8e2f2b', '#e9e7e1', '#4a5b4a', '#6d7378', '#1f2328'];
const JACKETS = ['#c4553f', '#3f6688', '#6f8a4a', '#d6a64a', '#7a5a8a', '#2f3a44', '#b8b0a0'];
const THUJA = new THREE.ConeGeometry(0.42, 1.8, 5);

/**
 * A plot's builder: `box(w, h, d, color, lx, y, lz, ry)` puts a box with its foot at height `y`
 * (over the town's level) in the plot's own frame, and `pane` a window, its glass lit at night
 * where `lit`.
 */
function plotKit(plot, parts, glow) {
  const frame = framer(plot, LEVEL);
  // Thin things are left square-edged, which costs far fewer triangles (see fine in buildNewtownHouses).
  const fine = parts.fine ?? parts;
  const box = (w, h, d, color, lx, y, lz, ry = 0) =>
    (Math.min(w, h, d) < 0.3 ? fine : parts).box(
      w,
      h,
      d,
      color,
      frame.at(lx, y + h / 2, lz, { ry: plot.rotation + ry }),
    );
  /** A window `w` by `h` in a wall facing `ry` (0 the front), its middle at (lx, y, lz) on the wall's face. */
  const pane = (lx, y, lz, w, h, ry, lit) => {
    const [sin, cos] = [Math.sin(ry), Math.cos(ry)];
    const out = d => frame.at(lx + sin * d, y, lz + cos * d, { ry: plot.rotation + ry });
    fine.box(w + 0.16, h + 0.16, 0.08, FRAME, out(0));
    (lit ? glow : fine).box(w, h, 0.04, lit ? '#ffffff' : GLASS, out(0.05));
    fine.box(w + 0.24, 0.06, 0.18, SILL, { ...out(0.08), y: out(0).y - h / 2 - 0.1 });
  };
  return { frame, box, pane, at: frame.at, local: frame.local };
}

/** A family house on its plot, in one of six styles, with its garden. */
function house(plot, parts, glow, random, chimneys, people) {
  const kit = plotKit(plot, parts, glow);
  const { box, pane } = kit;
  const { width, depth, style } = plot;
  const half = width / 2;
  const lit = () => random() < 0.62;
  // The drive is on one side, the house beside it, set back behind its front garden.
  const side = (plot.id + style) % 2 ? 1 : -1;
  const setback = 7 + random() * 1.5;
  const bw = Math.min(11.5, width - 7.5);
  const bd = style === 1 || style === 4 ? 11 : 9;
  const hx = -side * (half - bw / 2 - 1.6);
  const front = -setback;
  const back = front - bd;
  const mid = (front + back) / 2;
  const two = style === 0 || style === 3 || style === 5;
  const wall = style === 2 ? RENDER_WARM : style === 3 ? RENDER_GREY : RENDER;
  const storey = 2.9;
  const eave = two ? storey * 2 : storey;
  // The plinth, the walls and the roof.
  box(bw + 0.1, 0.35, bd + 0.1, '#7d7a74', hx, 0, mid);
  if (style === 1) {
    // A bungalow on an L, under a shallow hipped roof of orange tiles.
    box(bw, eave, bd, wall, hx, 0.3, mid);
    box(4.2, eave, 3, wall, hx - side * (bw / 2 - 2.1), 0.3, front + 1.5);
    box(4.5, 0.25, 3.3, FRAME, hx - side * (bw / 2 - 2.1), eave + 0.3, front + 1.5);
    pane(hx - side * (bw / 2 - 2.1), 1.6, front + 3.01, 2.4, 1.6, 0, lit());
    parts.add(hipRoof(bw + 1, bd + 1, 0, bw * 0.45, 0.2, 1.4), TILES, kit.at(hx, eave + 0.3, mid));
    parts.box(bw - 0.1, 0.2, bd - 0.1, TILES, kit.at(hx, eave + 0.36, mid, { ry: plot.rotation }));
  } else if (style === 2 || style === 5) {
    // A steep gable along the street, grey or orange, with the attic lived in.
    const ridge = eave + (style === 2 ? 4.2 : 3.4);
    box(bw, eave, bd, wall, hx, 0.3, mid);
    const roofAt = kit.at(hx, 0.3, mid, { ry: plot.rotation + Math.PI / 2 });
    parts.add(gableEnds(bd, bw, eave, ridge), wall, roofAt);
    parts.add(gableRoof(bd, bw, eave, ridge, 0.45, 0.18), style === 2 ? ROOF : TILES, roofAt);
    // A dormer over the door.
    if (style === 5) {
      box(2.4, 1.5, 1.8, wall, hx, eave + 0.3, front - 0.9 + 0.2);
      box(2.8, 0.18, 2.2, ROOF, hx, eave + 1.8, front - 0.9 + 0.2);
      pane(hx, eave + 1.1, front + 0.15, 1.4, 1, 0, lit());
    }
  } else if (style === 3) {
    // Two storeys under a single slope, rising to the back.
    box(bw, eave, bd, wall, hx, 0.3, mid);
    const rise = 1.2;
    parts.add(
      profile(
        [
          [bd / 2, 0],
          [-bd / 2, 0],
          [-bd / 2, rise],
        ],
        bw,
      ),
      wall,
      kit.at(hx, eave + 0.3, mid, { ry: plot.rotation }),
    );
    const tilt = Math.atan2(rise, bd);
    const slope = new THREE.BoxGeometry(bw + 0.8, 0.22, Math.hypot(bd, rise) + 1.2);
    parts.add(slope, ROOF, { ...kit.at(hx, eave + 0.3 + rise / 2 + 0.11, mid), ry: plot.rotation, rx: tilt });
  } else {
    // Flat roofs behind a thin dark edge: a cube of two storeys, or a long single storey.
    box(bw, eave, bd, wall, hx, 0.3, mid);
    box(bw + 0.3, 0.32, bd + 0.3, FRAME, hx, eave + 0.3, mid);
    box(bw - 0.4, 0.06, bd - 0.4, '#8a8c88', hx, eave + 0.62, mid);
  }
  // Larch boards round the door, and the door under a little flat canopy.
  const doorX = hx + side * (bw / 2 - 1.6);
  box(2.6, eave * 0.95, 0.12, LARCH, doorX, 0.3, front + 0.04);
  box(1.05, 2.2, 0.1, FRAME, doorX, 0.35, front + 0.12);
  box(2, 0.16, 1.4, FRAME, doorX, 2.85, front + 0.7);
  // Windows: tall ones downstairs, and upstairs where there is a floor.
  const across = (n, y, h, z, ry = 0) => {
    for (let k = 0; k < n; k++) {
      const x = hx - side * (bw / 2) + side * ((bw - 3) * ((k + 0.5) / n));
      pane(x, y, z, 1.6, h, ry, lit());
    }
  };
  across(2, 1.6, 1.8, front + 0.01);
  if (two) across(3, storey + 1.7, 1.3, front + 0.01);
  // The back: a wide glazed door onto the terrace, and windows over it.
  pane(hx, 1.5, back - 0.01, 3.2, 2.2, Math.PI, lit());
  if (two) pane(hx, storey + 1.7, back - 0.01, 2.4, 1.3, Math.PI, lit());
  for (const end of [-1, 1]) pane(hx + end * (bw / 2 + 0.01), 1.7, mid, 1.2, 1.2, (end * Math.PI) / 2, lit());
  // A flue on some, with smoke from it.
  if (style !== 1 && random() < 0.55) {
    const at = kit.at(hx + side * bw * 0.25, 0, back + 1.4);
    const top = eave + (style === 2 ? 4.6 : style === 5 ? 3.8 : 1.6);
    parts.add(new THREE.CylinderGeometry(0.16, 0.16, top - eave + 0.4, 8), '#b9bcbd', {
      x: at.x,
      y: LEVEL + eave + (top - eave) / 2 + 0.3,
      z: at.z,
    });
    parts.add(new THREE.CylinderGeometry(0.24, 0.24, 0.2, 8), '#8d9091', { x: at.x, y: LEVEL + top + 0.5, z: at.z });
    chimneys.push({ x: at.x, y: LEVEL + top + 0.8, z: at.z });
  }
  // The garage or carport beside the house, the drive to it and a car on it.
  const gx = side * (half - 2.2);
  if (style === 4 || style === 1) {
    for (const z of [front - 0.5, front - 5.5]) box(0.16, 2.5, 0.16, FRAME, gx + side * 1.6, 0, z);
    box(4.2, 0.22, 6.2, FRAME, gx, 2.5, front - 3);
  } else {
    box(3.8, 3, 6, wall, gx, 0, front - 3.3);
    box(4.1, 0.25, 6.3, FRAME, gx, 3, front - 3.3);
    box(2.7, 2.2, 0.08, '#8a8f93', gx, 0.08, front - 0.28);
  }
  box(3.4, 0.06, setback + 0.2, PAVERS, gx, 0, -setback / 2 + 0.1);
  box(1.2, 0.05, setback - 0.6, PAVERS, doorX, 0, -setback / 2 + 0.3);
  const car = familyCar(PAINTS[(plot.id * 3 + style) % PAINTS.length], (plot.id + style) % 3);
  bakeCar(parts, car, { ...kit.local(gx, -2.8 - random() * 1.5), y: LEVEL + 0.05, heading: plot.rotation });
  // The fence round the garden: a low wall along the front, open at the drive and the path, and a
  // dark panel fence down the sides and across the back.
  const run = (x0, z0, x1, z1, h, color, t = 0.1) => {
    const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const length = Math.hypot(x1 - x0, z1 - z0);
    box(length, h, t, color, cx, 0, cz, Math.atan2(-(z1 - z0), x1 - x0));
  };
  let segments = [[-half + 0.1, half - 0.1]];
  for (const [a, b] of [
    [gx - 1.9, gx + 1.9],
    [doorX - 0.7, doorX + 0.7],
  ]) {
    segments = segments.flatMap(([s, e]) => [
      [s, Math.min(e, a)],
      [Math.max(s, b), e],
    ]);
  }
  for (const [a, b] of segments.filter(([s, e]) => e - s > 0.4)) run(a, -0.3, b, -0.3, 0.6, '#c8c4ba', 0.3);
  for (const x of [-half + 0.06, half - 0.06]) run(x, -0.3, x, -depth + 0.1, 1.3, FENCE, 0.06);
  run(-half, -depth + 0.06, half, -depth + 0.06, 1.3, FENCE, 0.06);
  // Young thujas along the back fence.
  for (let x = -half + 1.2; x < half - 1; x += 1.3) {
    parts.add(THUJA, HEDGE, kit.at(x, 0.9, -depth + 0.7));
  }
  // Bins by the gate.
  const binColors = ['#5c6166', '#3f6ea8', '#d4b23a'];
  binColors.forEach((color, k) => {
    const x = (side > 0 ? gx - 2.6 : gx + 2.6) - side * k * 0.7;
    box(0.6, 1.05, 0.7, color, x, 0, -1.1);
  });
  // The back garden: a trampoline, a washing line, a sandpit or a shed, a terrace with a table.
  const garden = back - 2;
  const room = garden - (-depth + 2);
  box(Math.min(5, bw - 1), 0.12, 3.2, PAVERS, hx, 0, back - 1.6);
  box(1.6, 0.06, 0.9, '#d8d4c8', hx + 0.5, 0.75, back - 1.6);
  box(0.1, 0.72, 0.1, FRAME, hx + 0.5, 0, back - 1.6);
  if (room > 6) {
    const pick = (plot.id * 7 + style) % 4;
    const gz = garden - room * 0.5;
    if (pick === 0 || pick === 2) trampoline(parts, kit, hx - side * 2, gz, people, random);
    if (pick === 1 || pick === 2) washingLine(parts, kit, hx + side * 2.5, gz - 1.5, people, random);
    if (pick === 3) {
      box(2.4, 2.1, 2, LARCH, -side * (half - 2), 0, -depth + 2.2);
      box(2.7, 0.14, 2.3, FRAME, -side * (half - 2), 2.1, -depth + 2.2);
      box(2.2, 0.25, 2.2, '#d8c9a0', hx + side * 2, 0, gz);
    }
    if (random() < 0.35) {
      // Someone mowing the new lawn.
      const p = kit.local(hx - side * 1, gz + 2.5);
      place(parts, resident({ jacket: JACKETS[plot.id % JACKETS.length] }).geometry(), {
        ...p,
        y: LEVEL,
        ry: plot.rotation + 0.7,
      });
      const m = kit.local(hx - side * 1 + 0.5, gz + 2.5 + 0.9);
      parts.box(0.6, 0.35, 0.8, '#5d9a48', { ...m, y: LEVEL + 0.2, ry: plot.rotation + 0.7 });
      // Its handle, from the top of the mower up to the hands.
      const hands = kit.local(hx - side * 1 + 0.15, gz + 2.5 + 0.3);
      parts.beam({ ...m, y: LEVEL + 0.3 }, { ...hands, y: LEVEL + 0.95 }, 0.05, '#333333');
    }
  }
  // Flower boxes under some of the front windows.
  if (style % 2 === 0) {
    for (const k of [0, 1]) {
      const x = hx - side * (bw / 2) + side * ((bw - 3) * ((k + 0.5) / 2));
      box(1.4, 0.22, 0.26, '#7a5a3e', x, 0.42, front + 0.2);
      box(1.3, 0.24, 0.2, ['#c94a4a', '#e0b84a', '#c86aa0'][k + (plot.id % 2)], x, 0.62, front + 0.2);
    }
  }
}

/** A round trampoline with a net round it, and sometimes a child on it, who bounces (see update). */
function trampoline(parts, kit, lx, lz, people, random) {
  const { at } = kit;
  const c = at(lx, 0, lz);
  parts.add(new THREE.CylinderGeometry(1.8, 1.8, 0.08, 14), '#2a2d30', { x: c.x, y: LEVEL + 0.8, z: c.z });
  parts.add(new THREE.TorusGeometry(1.85, 0.07, 4, 14), '#3d6ea8', {
    x: c.x,
    y: LEVEL + 0.84,
    z: c.z,
    rx: Math.PI / 2,
  });
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const [x, z] = [c.x + Math.cos(a) * 1.85, c.z + Math.sin(a) * 1.85];
    parts.add(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 4), '#55595c', { x, y: LEVEL + 1.3, z });
  }
  parts.add(new THREE.TorusGeometry(1.85, 0.04, 3, 14), '#55595c', { x: c.x, y: LEVEL + 2.6, z: c.z, rx: Math.PI / 2 });
  if (random() < 0.7) people.bouncers.push({ x: c.x, y: LEVEL + 0.84, z: c.z, phase: random() * 6 });
}

/** A rotary washing line with clothes pegged out, and sometimes someone hanging out more. */
function washingLine(parts, kit, lx, lz, people, random) {
  const c = kit.at(lx, 0, lz);
  parts.add(new THREE.CylinderGeometry(0.04, 0.05, 1.9, 5), '#9ea3a6', { x: c.x, y: LEVEL + 0.95, z: c.z });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.3;
    parts.box(2.6, 0.03, 0.03, '#d0d3d4', {
      x: c.x + Math.cos(a) * 1.3,
      y: LEVEL + 1.85,
      z: c.z + Math.sin(a) * 1.3,
      ry: -a,
    });
  }
  const colors = ['#f1efe8', '#7fa3c4', '#e0b0b8', '#f3df8a', '#9cbf8a'];
  // The clothes hang from the arms themselves, their tops on the line.
  for (let k = 0; k < 6; k++) {
    const a = ((k % 4) / 4) * Math.PI * 2 + 0.3;
    const r = [0.8, 1.5, 0.8, 1.5, 1.7, 0.7][k];
    parts.box(0.5, 0.55, 0.018, colors[k % colors.length], {
      x: c.x + Math.cos(a) * r,
      y: LEVEL + 1.58,
      z: c.z + Math.sin(a) * r,
      ry: -a,
    });
  }
  if (random() < 0.5) {
    const p = kit.local(lx + 1.2, lz + 1.4);
    place(parts, resident({ jacket: '#c98a6a', trousers: '#5a5f6a' }).geometry(), {
      ...p,
      y: LEVEL,
      ry: kit.frame.rotation + 3.6,
    });
    parts.box(0.5, 0.25, 0.35, '#e8e2d2', { ...kit.local(lx + 1.5, lz + 2), y: LEVEL + 0.12 });
  }
}

/** A terrace of houses along the avenue, two storeys under flat roofs, each a little different, with its own garden front and back. */
function terrace(plot, parts, glow, random, chimneys) {
  const kit = plotKit(plot, parts, glow);
  const { box, pane } = kit;
  const count = 6;
  const unit = (plot.width - 2) / count;
  const [front, bd] = [-6, 9.5];
  const walls = [RENDER, RENDER_GREY, RENDER_WARM, RENDER, '#d9d4c8', RENDER_GREY];
  for (let k = 0; k < count; k++) {
    const x = -plot.width / 2 + 1 + unit * (k + 0.5);
    const step = (k % 2) * 0.6;
    const f = front - step;
    box(unit, 6.2, bd, walls[k], x, 0.2, f - bd / 2);
    box(unit + 0.05, 0.3, bd + 0.2, FRAME, x, 6.4, f - bd / 2);
    box(1.6, 5.8, 0.12, k % 2 ? LARCH : '#8b9097', x + unit / 2 - 1.3, 0.3, f + 0.03);
    box(1, 2.2, 0.1, FRAME, x + unit / 2 - 1.3, 0.3, f + 0.1);
    pane(x - 1.2, 1.6, f + 0.01, 2.6, 1.8, 0, random() < 0.6);
    pane(x - 0.6, 4.5, f + 0.01, 3.4, 1.3, 0, random() < 0.6);
    pane(x, 1.5, f - bd - 0.01, 3, 2.2, Math.PI, random() < 0.6);
    pane(x, 4.5, f - bd - 0.01, 3, 1.3, Math.PI, random() < 0.6);
    // Bins in a little shelter by each door, a low hedge between the front gardens, a car out front.
    box(1.6, 1.2, 0.8, '#8b9097', x - unit / 2 + 1.1, 0, -1);
    if (k > 0) parts.add(new THREE.BoxGeometry(0.5, 0.8, 5.2), HEDGE, kit.at(x - unit / 2, 0.4, -3.2));
    // Fences between the back gardens and along the back.
    box(0.06, 1.3, plot.depth + f + bd - 0.2, FENCE, x - unit / 2, 0, (f - bd - plot.depth) / 2);
    if (k % 3 === 1) chimneys.push({ ...kit.at(x + 1, 0, f - bd / 2 - 2), y: LEVEL + 7.6 });
    if (k % 3 === 1) {
      const at = kit.at(x + 1, 0, f - bd / 2 - 2);
      parts.add(new THREE.CylinderGeometry(0.15, 0.15, 1.2, 8), '#b9bcbd', { x: at.x, y: LEVEL + 6.9, z: at.z });
    }
    if (k % 2 === 0) {
      const car = familyCar(PAINTS[(k * 5 + 1) % PAINTS.length], k % 3);
      box(4.9, 0.05, 2.5, PAVERS, x + 1, 0, -2.6);
      bakeCar(parts, car, { ...kit.local(x + 1, -2.6), y: LEVEL + 0.05, heading: plot.rotation + Math.PI / 2 });
    }
  }
  box(plot.width - 0.2, 1.3, 0.06, FENCE, 0, 0, -plot.depth + 0.06);
  for (const x of [-plot.width / 2 + 0.05, plot.width / 2 - 0.05])
    box(0.06, 1.3, plot.depth - 0.4, FENCE, x, 0, -plot.depth / 2 - 0.2);
}

/** Two blocks of flats of four storeys with balconies, in a garden with paths, benches and a sandpit. */
function flats(plot, parts, glow, random) {
  const kit = plotKit(plot, parts, glow);
  const { box, pane } = kit;
  const [bw, bd, storey, floors] = [25, 12, 3, 4];
  const [front, back] = [-8, -20];
  const mid = (front + back) / 2;
  for (const [n, x] of [-19.5, 19.5].entries()) {
    box(bw, storey * floors + 0.4, bd, n ? RENDER : RENDER_WARM, x, 0, mid);
    box(bw + 0.3, 0.45, bd + 0.3, FRAME, x, storey * floors + 0.4, mid);
    box(3.5, 2.4, 3, '#8b9097', x + 6, storey * floors + 0.85, mid);
    // The entrance in the middle of the front, under a canopy, its stair windows above it.
    box(2.4, 2.4, 0.12, FRAME, x, 0, front + 0.06);
    box(3.6, 0.2, 1.8, FRAME, x, 2.7, front + 0.9);
    for (let f = 1; f < floors; f++) pane(x, f * storey + 1.4, front + 0.01, 1.2, 1.6, 0, true);
    for (let f = 0; f < floors; f++) {
      for (const k of [-2, -1, 1, 2]) {
        const wx = x + k * 4.9 - Math.sign(k) * 0.4;
        const y = f * storey + 0.4;
        pane(wx, y + 1.5, front + 0.01, 2, 1.6, 0, random() < 0.6);
        pane(wx, y + 1.5, back - 0.01, 2, 1.6, Math.PI, random() < 0.6);
        // Balconies on the back from the first floor up, on the front at the ends.
        if (f > 0) {
          const color = BALCONIES[(n * 7 + f * 3 + k + 9) % BALCONIES.length];
          box(3.4, 0.18, 1.6, '#c9c6bd', wx + 0.6, y, back - 0.8);
          box(3.4, 1, 0.08, color, wx + 0.6, y + 0.18, back - 1.56);
          for (const e of [-1, 1]) box(0.08, 1, 1.5, color, wx + 0.6 + e * 1.66, y + 0.18, back - 0.8);
          if (Math.abs(k) === 2) {
            box(3, 0.18, 1.4, '#c9c6bd', wx, y, front + 0.7);
            box(3, 1, 0.08, color, wx, y + 0.18, front + 1.36);
          }
        } else {
          box(3.4, 0.12, 2.6, '#bdb6a6', wx + 0.6, 0, back - 1.3);
        }
      }
      for (const end of [-1, 1])
        pane(x + end * (bw / 2 + 0.01), f * storey + 1.9, mid, 1.2, 1.5, (end * Math.PI) / 2, random() < 0.5);
    }
  }
  // The garden between them and round them: paths of pavers, benches, young trees, a bin store.
  box(2, 0.05, -front + 0.2, PAVERS, -19.5, 0, front / 2);
  box(2, 0.05, -front + 0.2, PAVERS, 19.5, 0, front / 2);
  box(plot.width - 4, 0.05, 1.8, PAVERS, 0, 0, front + 2);
  box(3, 0.05, plot.depth - 4, PAVERS, 0, 0, -plot.depth / 2);
  box(plot.width - 4, 0.05, 1.8, PAVERS, 0, 0, -plot.depth + 3);
  for (const z of [front - 2.5, back + 3]) {
    box(1.8, 0.45, 0.6, LARCH, -2.4, 0, z);
    box(1.8, 0.45, 0.6, LARCH, 2.4, 0, z);
  }
  box(3, 0.25, 3, '#d8c9a0', -4, 0, mid);
  box(6, 1.8, 2.2, '#8b9097', plot.width / 2 - 4.5, 0, -plot.depth + 3.5);
  for (const x of [-plot.width / 2 + 0.05, plot.width / 2 - 0.05])
    box(0.06, 1.1, plot.depth - 0.4, FENCE, x, 0, -plot.depth / 2 - 0.2);
  box(plot.width, 1.1, 0.06, FENCE, 0, 0, -plot.depth + 0.06);
  for (const [x, z] of [
    [-6, front - 1],
    [6, front - 1],
    [-6, back + 2],
    [6, back + 2],
  ]) {
    const p = kit.at(x, 0, z);
    parts.add(new THREE.CylinderGeometry(0.08, 0.1, 2.6, 5), '#6e5642', { x: p.x, y: LEVEL + 1.3, z: p.z });
    parts.add(youngCrownGeometry('#7d9a45'), null, {
      x: p.x,
      y: LEVEL + 3.2,
      z: p.z,
      sx: 1.5,
      sy: 1.6,
      sz: 1.5,
      ry: x + z,
    });
  }
  // A hedge along the front behind a low wall.
  for (const [a, b] of [
    [-plot.width / 2 + 0.5, -21.5],
    [-17.5, 17.5],
    [21.5, plot.width / 2 - 0.5],
  ]) {
    box(b - a, 0.5, 0.3, '#c8c4ba', (a + b) / 2, 0, -0.3);
    box(b - a, 0.9, 0.6, HEDGE, (a + b) / 2, 0, -1);
  }
  return {
    // The dog walker's round, along the paths between the blocks.
    round: [
      [-0.7, front + 2.4],
      [-0.7, -plot.depth + 3.4],
      [0.7, -plot.depth + 3.4],
      [0.7, front + 2.4],
    ].map(([x, z]) => kit.local(x, z)),
  };
}

/** The playground north of the supermarket: a fence round it, a slide, swings, a climbing frame, a bench, and a sandpit. */
function playground(parts) {
  const { x0, x1, z0, z1 } = NEWTOWN.playground;
  const y = LEVEL;
  const run = (ax, az, bx, bz) =>
    parts.beam({ x: ax, y: y + 0.55, z: az }, { x: bx, y: y + 0.55, z: bz }, 0.08, '#3d7a4a', 1.1);
  run(x0, z0, x1, z0);
  run(x1, z0, x1, z1);
  run(x1, z1, x0, z1);
  run(x0, z1, x0, z0);
  parts.box(x1 - x0 - 1, 0.03, z1 - z0 - 1, '#c9a978', { x: (x0 + x1) / 2, y: y + 0.03, z: (z0 + z1) / 2 });
  // Swings.
  for (const x of [x0 + 4, x0 + 7]) {
    parts.beam({ x, y, z: z0 + 4 }, { x, y: y + 2.5, z: z0 + 5 }, 0.1, '#c0503a');
    parts.beam({ x, y, z: z0 + 6 }, { x, y: y + 2.5, z: z0 + 5 }, 0.1, '#c0503a');
  }
  parts.box(3.4, 0.12, 0.12, '#c0503a', { x: x0 + 5.5, y: y + 2.5, z: z0 + 5 });
  for (const x of [x0 + 5, x0 + 6]) {
    parts.box(0.03, 1.8, 0.03, '#555555', { x: x - 0.25, y: y + 1.55, z: z0 + 5 });
    parts.box(0.03, 1.8, 0.03, '#555555', { x: x + 0.25, y: y + 1.55, z: z0 + 5 });
    parts.box(0.6, 0.06, 0.25, '#2a2d30', { x, y: y + 0.65, z: z0 + 5 });
  }
  // The climbing frame with its slide.
  const [cx, cz] = [x1 - 7, z0 + 8];
  parts.box(2.4, 0.15, 2.4, '#b98b5c', { x: cx, y: y + 1.6, z: cz });
  for (const [dx, dz] of [
    [-1.1, -1.1],
    [1.1, -1.1],
    [-1.1, 1.1],
    [1.1, 1.1],
  ]) {
    parts.box(0.14, 3, 0.14, '#b98b5c', { x: cx + dx, y: y + 1.5, z: cz + dz });
  }
  parts.add(new THREE.ConeGeometry(1.9, 1.2, 4), '#d6a64a', { x: cx, y: y + 3.6, z: cz, ry: Math.PI / 4 });
  parts.box(0.9, 0.06, 3.2, '#e0c34a', { x: cx, y: y + 0.85, z: cz + 2.6, rx: 0.5 });
  // A sandpit and a bench.
  parts.box(4, 0.3, 4, '#b98b5c', { x: x0 + 6, y: y + 0.15, z: z1 - 6 });
  parts.box(3.6, 0.32, 3.6, '#e2cf9a', { x: x0 + 6, y: y + 0.17, z: z1 - 6 });
  parts.box(1.8, 0.45, 0.6, '#b98b5c', { x: x1 - 4, y: y + 0.22, z: z0 + 2.2 });
  place(parts, resident({ jacket: '#7a5a8a', trousers: '#3d4654' }).geometry(), {
    x: x1 - 5.5,
    y: y + 0.05,
    z: z0 + 2.4,
    ry: 0.4,
  });
  // The round the child on the scooter takes.
  return [
    [x0 + 11, z0 + 14],
    [x1 - 3, z0 + 14],
    [x1 - 3, z1 - 2.5],
    [x0 + 11, z1 - 2.5],
  ].map(([x, z]) => ({ x, z }));
}

/** Where someone going round a closed `round` of points at `speed` is at a time, and which way they are going: { x, z, dx, dz }. */
function walk(round, speed, start = 0) {
  const legs = round.map((p, i) => {
    const q = round[(i + 1) % round.length];
    return { p, q, length: Math.hypot(q.x - p.x, q.z - p.z) };
  });
  const total = legs.reduce((sum, leg) => sum + leg.length, 0);
  const at = { x: 0, z: 0, dx: 0, dz: 0 };
  return time => {
    let d = (start + time * speed) % total;
    for (const leg of legs) {
      if (d > leg.length) {
        d -= leg.length;
        continue;
      }
      const [dx, dz] = [leg.q.x - leg.p.x, leg.q.z - leg.p.z];
      return Object.assign(at, { x: leg.p.x + (dx * d) / leg.length, z: leg.p.z + (dz * d) / leg.length, dx, dz });
    }
    return at;
  };
}

/** Someone walking round a closed `round` of points at a slow pace, as one mesh, gently bobbing. */
function walker(geometry, round, speed, start = 0) {
  const mesh = new THREE.Mesh(geometry, vertexColorMaterial);
  mesh.castShadow = true;
  const way = walk(round, speed, start);
  const set = time => {
    const { x, z, dx, dz } = way(time);
    mesh.position.set(x, LEVEL + Math.abs(Math.sin(time * speed * 3.2)) * 0.05, z);
    mesh.rotation.y = Math.atan2(dx, dz);
  };
  set(0);
  return { mesh, set };
}

/** Builds the homes all at once (see newtownHouseSlices). */
export const buildNewtownHouses = (group, obstacles) => runToEnd(newtownHouseSlices(group, obstacles));

/** Everything of the town's homes (see the top of this file), into `group`, with their solid parts added to `obstacles`. */
export function* newtownHouseSlices(group, obstacles) {
  const parts = new PartsBuilder({ bevel: 0.04 });
  parts.fine = new PartsBuilder();
  const glow = glowParts();
  const random = createRandom(4119);
  const chimneys = [];
  const people = { bouncers: [] };
  let round = null;
  let count = 0;
  for (const { plot, solid } of WHOLE_PLOTS) {
    if (plot.kind === 'house') house(plot, parts, glow, random, chimneys, people);
    else if (plot.kind === 'terrace') terrace(plot, parts, glow, random, chimneys);
    else if (plot.kind === 'flats') round = flats(plot, parts, glow, random).round;
    else continue;
    obstacles.push(solid);
    if (++count % 4 === 0) yield 'houses';
  }
  const scooterRound = playground(parts);
  const { x0, x1, z0, z1 } = NEWTOWN.playground;
  obstacles.push({
    x: (x0 + x1) / 2,
    z: (z0 + z1) / 2,
    halfX: (x1 - x0) / 2,
    halfZ: (z1 - z0) / 2,
    rotation: 0,
    radius: 0,
  });
  yield 'playground';
  parts.parts.push(...parts.fine.parts);
  group.add(parts.mesh());
  const windows = createGlowMaterial();
  group.add(glow.mesh({ material: windows, castShadow: false }));
  const smoke = createSmokes(group, chimneys, { puffs: 4, rate: 0.08, rise: 7, size: 0.4 });
  // The people who move: the children bouncing on the trampolines, in one mesh; the man walking his
  // dog round the flats' garden; the child on the scooter round the playground.
  const child = resident({ jacket: '#d6a64a', trousers: '#3f6688', s: 0.62 }).geometry();
  const bounce = new PartsBuilder();
  for (const b of people.bouncers) place(bounce, child, { x: b.x, y: b.y, z: b.z, ry: b.phase });
  const bouncing = bounce.isEmpty ? null : bounce.mesh();
  if (bouncing) group.add(bouncing);
  const man = walker(resident({ jacket: '#3f6688', trousers: '#4a4f55', hair: '#9a9a96' }).geometry(), round, 0.9);
  const dog = walkedDog(group, round) ?? walker(dogGeometry(), round, 0.9, 1.4);
  const scooter = walker(scooterRider(), scooterRound, 1.8);
  for (const w of [man, dog, scooter]) if (w.mesh) group.add(w.mesh);
  yield 'people';
  return {
    update(time, night, player) {
      windows.emissiveIntensity = night * 1.35;
      smoke.update(time);
      man.set(time);
      dog.set(time, player);
      scooter.set(time);
      if (bouncing) bouncing.position.y = Math.abs(Math.sin(time * 2.6)) * 0.7;
    },
  };
}

/** The dog on its walk ahead of the man, drawn from the dog's model (see animals.js) and walking on its own legs. Null if it can't be had. */
function walkedDog(group, round) {
  const kit = animalKit('dog');
  if (!kit) return null;
  const flock = createFlock(group, kit, 1, { seed: 563 });
  const drawn = { x: 0, z: 0, heading: 0, scale: DOG_SCALE, coat: new THREE.Color(DOG_COAT) };
  const way = walk(round, 0.9, 1.4);
  let last = 0;
  const set = (time, eye) => {
    const dt = Math.max(0, time - last);
    last = time;
    const { x, z, dx, dz } = way(time);
    flock.begin(eye ?? AWAY);
    flock.place(0, Object.assign(drawn, { x, z, heading: Math.atan2(-dz, dx) }), dt);
    flock.end();
  };
  set(0);
  return { set };
}

/** A small brown dog, facing +Z: drawn if the model can't be had. */
function dogGeometry() {
  const fur = '#8a6440';
  return new PartsBuilder({ bevel: 0.03 })
    .box(0.24, 0.24, 0.6, fur, { y: 0.4 })
    .box(0.2, 0.2, 0.24, fur, { y: 0.56, z: 0.36 })
    .box(0.1, 0.08, 0.12, '#3a2c20', { y: 0.52, z: 0.52 })
    .box(0.07, 0.3, 0.07, fur, { x: -0.08, y: 0.15, z: 0.22 })
    .box(0.07, 0.3, 0.07, fur, { x: 0.08, y: 0.15, z: 0.22 })
    .box(0.07, 0.3, 0.07, fur, { x: -0.08, y: 0.15, z: -0.22 })
    .box(0.07, 0.3, 0.07, fur, { x: 0.08, y: 0.15, z: -0.22 })
    .box(0.05, 0.05, 0.3, fur, { y: 0.55, z: -0.4, rx: -0.6 })
    .geometry();
}

/** A child standing on a scooter, facing +Z. */
function scooterRider() {
  const parts = resident({ jacket: '#c4553f', trousers: '#2f3a48', s: 0.6 });
  const geometry = parts.geometry().translate(0, 0.1, 0);
  const all = new PartsBuilder();
  all.parts.push(geometry);
  all.box(0.16, 0.05, 0.8, '#5d6368', { y: 0.08 });
  all.add(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 4), '#5d6368', { y: 0.5, z: 0.36 });
  all.box(0.4, 0.04, 0.04, '#5d6368', { y: 0.94, z: 0.36 });
  return all.geometry();
}
