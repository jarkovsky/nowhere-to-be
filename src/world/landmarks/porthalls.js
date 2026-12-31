// The halls on the harbour's quays: the brick warehouses and the sheds, the fish market and the
// shipyard's workshops (see HARBOUR in layout.js). A long hall is divided into bays: in brick by
// piers between arched windows, in metal by its frame under ribbed sheets. Each has gates that slide
// on a rail with a lamp over them, a small door beside, gutters and pipes, strips of milky sheeting
// and ventilators in its roof, and some a platform along one side with a canopy over it, as high as the bed of a
// lorry. At night there is light behind the windows here and there.
import { HARBOUR, SEA } from '../layout.js';
import { framer } from './frame.js';
import { Faces, toned } from './house.js';
import { glowOf } from '../windowlight.js';
import {
  STONE,
  TRIM,
  addBand,
  addBricks,
  addCorners,
  addLintel,
  addRibs,
  addSheetRoof,
  panelDoor,
  slabOn,
  slidingGate,
} from './harbourkit.js';
import { addLength, METAL, addPipe, addWalls, glazed, paneLight, patch, wallOf } from './newtownwalls.js';

const CONCRETE = '#a19e95';
const WALLS = ['front', 'back', 'left', 'right'];
/** How high a platform for loading is, how far it stands out and how high the canopy over it hangs. */
const DOCK = { high: 1.12, out: 2.3, canopy: 4.75 };

/** How high the top of a hall's roof is over the quay: its ridge rises with its breadth, and a capping lies on it. */
export const hallTop = ({ halfX, halfZ, eave }) => eave + (Math.min(halfX, halfZ) * 2 - 0.8) * 0.16 + 0.35;

/** Clears a building's plot of the roads round it: smaller by half a metre at a time until it stands `margin` off them all. */
export function clearOfRoads(spot, margin = 4.8) {
  const roads = [HARBOUR.road, HARBOUR.quayside, HARBOUR.street, HARBOUR.breakwater];
  const reach = ({ x, z, halfX, halfZ }) =>
    Math.min(
      ...roads.flatMap(path => {
        const found = [];
        for (let s = 0; s <= path.length; s += 1) {
          const p = path.at(s);
          const [dx, dz] = [Math.max(0, Math.abs(p.x - x) - halfX), Math.max(0, Math.abs(p.z - z) - halfZ)];
          found.push(Math.hypot(dx, dz));
        }
        return found;
      }),
    );
  const plot = { ...spot };
  while (reach(plot) < margin && plot.halfX > 4 && plot.halfZ > 4) {
    plot.halfX -= 0.5;
    plot.halfZ -= 0.5;
  }
  return plot;
}

/** A lamp on an arm over a gate, `v` up at `u` on the wall `on`: a shade with a warm light under it. */
function gateLamp(faces, on, u, v) {
  slabOn(faces, on, [u - 0.05, v, u + 0.05, v + 0.1], 0.75, '#3a3f42');
  const at = on.at(u, v, 0.7);
  faces.box([at[0] - 0.24, at[1] - 0.12, at[2] - 0.24], [at[0] + 0.24, at[1] + 0.06, at[2] + 0.24], '#3a3f42', {
    open: ['bottom'],
  });
  faces.box([at[0] - 0.17, at[1] - 0.2, at[2] - 0.17], [at[0] + 0.17, at[1] - 0.1, at[2] + 0.17], '#f0e2b8', {
    glow: glowOf(1, 0),
  });
}

/** The rail a gate slides on, over it and as far again to the sides as its leaves need, and its rollers. */
function gateRail(faces, on, { u, v, w, h }, half) {
  const y = v + h + 0.1;
  const [a, b] = [Math.max(-half + 0.2, u - w), Math.min(half - 0.2, u + w)];
  slabOn(faces, on, [a, y, b, y + 0.14], 0.24, '#4a4f52');
  slabOn(faces, on, [u - w / 2 - 0.2, y + 0.14, u + w / 2 + 0.2, y + 0.24], 0.42, '#6a7074');
  for (const side of [-0.75, -0.25, 0.25, 0.75])
    slabOn(faces, on, [u + (side * w) / 2 - 0.12, y - 0.16, u + (side * w) / 2 + 0.12, y + 0.02], 0.2, '#33383b');
}

/** A ventilator on a roof at a point of its ridge: a neck under a cowl. */
function cowl(faces, [x, y, z]) {
  faces.box([x - 0.42, y - 0.5, z - 0.42], [x + 0.42, y + 0.55, z + 0.42], METAL, {
    open: ['bottom'],
    shade: v => (v < y ? 0.8 : 1),
  });
  faces.box([x - 0.6, y + 0.55, z - 0.6], [x + 0.6, y + 0.78, z + 0.6], toned(METAL, 0.82));
}

/** An iron ladder up a wall at `u`, from a man's height to `top`. */
function ladder(faces, on, u, top) {
  for (const du of [-0.24, 0.24])
    slabOn(faces, on, [u + du - 0.025, 1.6, u + du + 0.025, top + 0.6], 0.24, '#4a4f52', { d0: 0.19 });
  for (let v = 1.8; v < top; v += 0.42)
    slabOn(faces, on, [u - 0.24, v, u + 0.24, v + 0.04], 0.23, '#4a4f52', { d0: 0.2 });
}

/**
 * A hall on its plot, `halfX` by `halfZ` about (x, z), its ridge along the longer side, as a shape in the world's
 * own frame: walls of brick or of ribbed metal (`style`), `eave` high; its great gate in the wall that faces `door`
 * ('north', 'east', 'south' or 'west'); and `dock`, if given, the side a platform for loading runs along. Its solid shape
 * goes to `obstacles`. `parts` is what the shape goes into, and `casts`, if given, a plainer one for its shadow. Returns the places on the platform between its gates, where goods can stand.
 */
export function* hall(
  parts,
  obstacles,
  {
    x,
    z,
    halfX,
    halfZ,
    y = SEA.quay,
    eave = 10,
    door = 'south',
    dock = null,
    style = 'metal',
    wall = '#8d979c',
    roof = '#5d666b',
    doors = '#4f6b78',
    casts = null,
    random,
  },
) {
  // The ridge runs along the longer side. The walls stand a little in from the edge of the plot.
  const along = halfZ >= halfX;
  const [width, depth] = along ? [halfX * 2 - 0.8, halfZ * 2 - 0.8] : [halfZ * 2 - 0.8, halfX * 2 - 0.8];
  const frame = framer({ x, z, rotation: along ? 0 : Math.PI / 2 }, y);
  const names = along
    ? { north: 'back', south: 'front', east: 'right', west: 'left' }
    : { north: 'right', south: 'left', east: 'front', west: 'back' };
  const ridge = eave + width * 0.16;
  const box = { x: 0, z: 0, width, depth };
  const faces = new Faces();
  const brick = style === 'brick';
  const gateWall = names[door];
  const dockWall = dock && names[dock];
  const base = 0.02;
  const openings = { front: [], back: [], left: [], right: [] };
  const gates = [];
  const lit = share => paneLight(random() < share, random);

  const steel = { frame: brick ? TRIM : '#4a5357', deep: brick ? 0.2 : 0.12, sill: brick };
  const window = (u, v, w, h) =>
    glazed(u, v, w, h, {
      ...steel,
      glow: lit(0.45),
      bars: w > 2.4 ? [0.25, 0.5, 0.75] : [0.5],
      rail: h > 1.3 ? 0.6 : null,
    });
  const spanOf = name => (name === 'front' || name === 'back' ? width : depth);
  /** The middles of the bays of a wall and how wide each is. */
  const baysOf = name => {
    const count = Math.max(2, Math.round((spanOf(name) - 0.4) / (brick ? 4.6 : 5.4)));
    const each = (spanOf(name) - 0.4) / count;
    return { each, at: Array.from({ length: count }, (_, k) => -spanOf(name) / 2 + 0.2 + each * (k + 0.5)) };
  };

  // The great gate, and a small door beside it.
  const reach = spanOf(gateWall);
  const wide = Math.min(reach * 0.46, eave > 10 ? 8.5 : 5.6);
  const tall = Math.min(eave - 1.6, eave > 10 ? 8.4 : 4.9);
  const gate = slidingGate(0, base, wide, tall, {
    color: doors,
    ajar: eave > 10 ? 1.6 : 0,
    glow: glowOf(0.55, 1),
    panes: true,
  });
  openings[gateWall].push(gate);
  gates.push([gateWall, gate]);
  const beside = wide / 2 + 1.5;
  if (reach / 2 - beside > 1)
    openings[gateWall].push(panelDoor(beside, base, 1.05, 2.2, { color: toned(doors, 0.8), glow: lit(0.6) }));

  // The bays: windows high up, and where the platform runs a gate onto it in every other bay.
  for (const name of WALLS) {
    const { each, at } = baysOf(name);
    const sized = Math.min(each - 1.3, brick ? 2.6 : 4.2);
    const high = eave - (eave > 8 ? 2.7 : 2);
    const h = eave > 8 ? 1.7 : 1.25;
    yield 'porthalls';
    at.forEach((u, k) => {
      const free = !openings[name].some(o => Math.abs(o.u - u) < (o.w + sized) / 2 + 0.35 && o.v + o.h > high - 0.5);
      if (free && (eave > 7 || name !== dockWall)) openings[name].push(window(u, high, sized, h));
      if (name === dockWall && k % 2 === 0) {
        const leaf = slidingGate(u, DOCK.high, Math.min(3, each - 1.4), 2.75, { color: doors, glow: glowOf(0.5, 2) });
        openings[name].push(leaf);
        gates.push([name, leaf]);
      } else if (name !== gateWall && eave > 8)
        openings[name].push(window(u, name === dockWall ? DOCK.high + 0.9 : 1.9, Math.min(sized, 2), 1.7));
    });
  }

  addWalls(faces, { ...box, base, top: eave, color: wall, openings, ridge, along: 'z', eaves: true });
  yield 'porthalls';
  const seen = { width: width + 0.1, depth: depth + 0.1 };
  faces.box([-seen.width / 2, -0.3, -seen.depth / 2], [seen.width / 2, brick ? 0.5 : 0.75, seen.depth / 2], CONCRETE, {
    open: ['bottom', 'top'],
  });
  for (const name of WALLS) {
    // The foot is open where a gate or a door comes down to the ground.
    for (const o of openings[name])
      if (o.v < 0.5)
        patch(
          faces,
          wallOf(name, box),
          [o.u - o.w / 2, 0.01, o.u + o.w / 2, brick ? 0.52 : 0.77],
          0.07,
          '#3b3d3d',
          [1],
          [0.9],
        );
  }

  for (const name of WALLS) {
    const on = wallOf(name, box);
    const gable = name === 'front' || name === 'back';
    const { each, at } = baysOf(name);
    if (brick) {
      addBricks(faces, name, box, openings[name], { base: 0.5, top: eave, color: wall, random, each: 0.22 });
      for (const o of openings[name])
        if (o.v > 0.5) addLintel(faces, name, box, o, toned(wall, 0.74), { high: 0.3, wide: 0.2, out: 0.05 });
      // Piers between the bays, with a sloping stone at the head of each, and brickwork stepping out under the eaves.
      at.slice(1).forEach(u => {
        const middle = u - each / 2;
        if (openings[name].some(o => Math.abs(o.u - middle) < o.w / 2 + 0.3)) return;
        slabOn(faces, on, [middle - 0.32, 0, middle + 0.32, eave - 0.75], 0.2, toned(wall, 0.96), { shade: [0.84, 1] });
      });
      addBand(faces, box, [name], eave - 0.75, 0.2, toned(wall, 0.82), { out: 0.12 });
      addBand(faces, box, [name], eave - 0.55, 0.4, wall, { out: 0.2 });
    } else {
      addRibs(faces, name, box, openings[name], {
        base: 0.75,
        top: eave,
        ridge: gable ? ridge : null,
        step: 1.05,
        color: wall,
      });
      // A broad stripe under the eaves, in the colour of the gates.
      if (!gable) addBand(faces, box, [name], eave - 0.5, 0.42, doors, { out: 0.09 });
      for (const o of openings[name])
        if (o.v > 0.5) {
          slabOn(
            faces,
            on,
            [o.u - o.w / 2 - 0.1, o.v + o.h, o.u + o.w / 2 + 0.1, o.v + o.h + 0.12],
            0.14,
            toned(wall, 1.15),
          );
          slabOn(faces, on, [o.u - o.w / 2 - 0.1, o.v - 0.12, o.u + o.w / 2 + 0.1, o.v], 0.14, toned(wall, 1.15));
        }
    }
    yield 'porthalls';
    if (gable && ridge - eave > 1.6) {
      // A louvre for air high in the gable.
      const [v0, v1] = [eave + 0.15, eave + 0.95];
      slabOn(faces, on, [-0.8, v0, 0.8, v1], 0.06, '#4a4f52');
      for (let k = 0; k < 4; k++)
        patch(faces, on, [-0.7, v0 + 0.08 + k * 0.18, 0.7, v0 + 0.2 + k * 0.18], 0.08, METAL, [1.05], [0.6]);
    }
  }
  addCorners(faces, box, brick ? 0.5 : 0.75, eave - 0.05, brick ? toned(wall, 0.92) : toned(wall, 1.12), {
    wide: brick ? 0.5 : 0.22,
    out: brick ? 0.18 : 0.1,
  });

  const bays = baysOf('left');
  const light = glowOf(0.16, 2);
  const roofed = addSheetRoof(faces, {
    ...box,
    eave,
    ridge,
    along: 'z',
    color: roof,
    trim: '#7d8488',
    lights: bays.at.filter((_, k) => k % 2 === 1).map(u => [u, Math.min(1.5, bays.each * 0.4)]),
    glow: light,
  });
  for (let k = 0; k < bays.at.length - 1; k += 2) cowl(faces, [0, roofed.top, bays.at[k] + bays.each / 2]);
  for (const [name, side] of [
    ['left', 1],
    ['right', -1],
  ])
    for (const u of [-depth / 2 + 0.75, depth / 2 - 0.75])
      addPipe(faces, name, { ...box, width: width + (brick ? 0.36 : 0.2) }, u * side, eave - 0.1);
  for (const [name, o] of gates) {
    const on = wallOf(name, box);
    yield 'porthalls';
    gateRail(faces, on, o, spanOf(name) / 2);
    if (o === gate) for (const side of [-1, 1]) gateLamp(faces, on, side * (o.w / 2 - 0.6), o.v + o.h + 0.75);
    else if (name !== dockWall) gateLamp(faces, on, o.u, o.v + o.h + 0.7);
    // Posts by a gate to the ground, which a lorry's wheels rub along.
    if (o.v < 0.5)
      for (const side of [-1, 1]) {
        const at = on.at(o.u + side * (o.w / 2 + 0.25), 0, 0.32);
        faces.box([at[0] - 0.13, 0, at[2] - 0.13], [at[0] + 0.13, 0.95, at[2] + 0.13], '#d2ab3c', { open: ['bottom'] });
        faces.box([at[0] - 0.135, 0.5, at[2] - 0.135], [at[0] + 0.135, 0.72, at[2] + 0.135], '#33383b', {
          open: ['bottom', 'top'],
        });
      }
  }
  ladder(faces, wallOf(gateWall === 'back' ? 'front' : 'back', box), width / 2 - 1.1, eave);

  obstacles.push({ x, z, halfX: halfX - 0.25, halfZ: halfZ - 0.25, rotation: 0, radius: 0.05, tall: ridge });
  // Its shadow is that of a plain hall with a canopy.
  if (casts) {
    const plain = new Faces();
    const [w, d, far] = [width / 2, depth / 2, width / 2 + 0.5];
    const low = eave - (ridge - eave) * (0.5 / (width / 2));
    plain.box([-w, 0, -d], [w, eave, d], wall, { open: ['bottom', 'top'] });
    addLength(
      plain,
      [
        [0, ridge + 0.22],
        [far, low],
        [-far, low],
      ],
      roof,
      -d - 0.4,
      d + 0.4,
    );
    if (dockWall) {
      const on = wallOf(dockWall, box);
      const half = spanOf(dockWall) / 2 - 0.6;
      const [p, q] = [on.at(-half, DOCK.canopy, 0), on.at(half, DOCK.canopy + 0.2, DOCK.out + 0.3)];
      plain.box(
        p.map((v, i) => Math.min(v, q[i])),
        p.map((v, i) => Math.max(v, q[i])),
        roof,
      );
    }
    casts.add(plain.geometry(), null, frame.at(0, 0, 0));
  }
  const free = dockWall ? loadingDock(faces, frame, obstacles, { box, name: dockWall, bays: baysOf(dockWall) }) : [];
  yield 'porthalls';
  parts.add(faces.geometry(), null, frame.at(0, 0, 0));
  yield 'porthalls';
  return free;
}

/** The platform along one side of a hall: concrete with a steel edge and rubber to back a lorry up to, steps at its end, a canopy on struts over it and lamps under that. */
function loadingDock(faces, frame, obstacles, { box, name, bays }) {
  const on = wallOf(name, box);
  const [a, b] = [bays.at[0] - bays.each / 2 + 0.6, bays.at.at(-1) + bays.each / 2 - 0.6];
  const { high, out, canopy } = DOCK;
  const block = ([u0, v0, d0], [u1, v1, d1], color, options) => {
    const [p, q] = [on.at(u0, v0, d0), on.at(u1, v1, d1)];
    faces.box(
      [0, 1, 2].map(i => Math.min(p[i], q[i])),
      [0, 1, 2].map(i => Math.max(p[i], q[i])),
      color,
      options,
    );
  };
  block([a, -0.2, -0.05], [b, high, out], CONCRETE, { open: ['bottom'], shade: v => (v < 0.2 ? 0.74 : 1) });
  block([a - 0.02, high - 0.16, out - 0.08], [b + 0.02, high + 0.02, out + 0.05], '#6a7074');
  bays.at.forEach((u, k) => {
    if (k % 2 === 0)
      for (const side of [-0.9, 0.9])
        block([u + side - 0.13, 0.42, out], [u + side + 0.13, high - 0.2, out + 0.16], '#2b2d2e');
    // A strut from the wall out to the canopy's edge, over each pier.
    const post = u - bays.each / 2;
    if (k) {
      const [p, q, r] = [
        on.at(post, canopy - 1.3, 0.2),
        on.at(post, canopy - 0.02, out + 0.1),
        on.at(post, canopy - 0.02, 0.2),
      ];
      const w = on.at(post + 0.05, 0, 0).map((v, i) => v - on.at(post - 0.05, 0, 0)[i]);
      for (const side of [-1, 1]) {
        const shift = c => c.map((v, i) => v + w[i] * 0.5 * side);
        faces.face(
          [p, q, r].map(shift),
          w.map(v => v * side),
          '#4a4f52',
        );
      }
    }
    if (k % 2 === 0)
      block([u - 0.35, canopy - 0.02, 1.1], [u + 0.35, canopy + 0.1, 1.28], '#f0e2b8', { glow: glowOf(1, 0) });
  });
  for (const d of [0.2, out + 0.02]) block([a, canopy - 0.06, d], [b, canopy + 0.1, d + 0.12], '#4a4f52');
  block([a - 0.15, canopy + 0.08, 0], [b + 0.15, canopy + 0.2, out + 0.3], '#6d767a', {
    shade: v => (v < canopy + 0.1 ? 0.7 : 1),
  });
  // Three steps at the far end.
  for (let k = 0; k < 3; k++)
    block(
      [b, -0.1, 0.5 + k * 0.02],
      [b + 0.34 * (3 - k), (high * (k + 1)) / 4, 1.6 - k * 0.02],
      toned(STONE, 0.94 + k * 0.05),
      {
        open: ['bottom'],
      },
    );
  const middle = on.at((a + b) / 2 + 0.3, 0, out / 2 - 0.1);
  const long = name === 'left' || name === 'right';
  const p = frame.local(middle[0], middle[2]);
  const [halfU, halfD] = [(b - a) / 2 + 0.6, out / 2 + 0.2];
  // In the world the hall's own Z lies along the world's Z or its X.
  const turned = Math.abs(Math.sin(frame.rotation)) > 0.5;
  const alongZ = long !== turned;
  obstacles.push({
    x: p.x,
    z: p.z,
    halfX: alongZ ? halfD : halfU,
    halfZ: alongZ ? halfU : halfD,
    rotation: 0,
    radius: 0.05,
  });
  return bays.at.filter((_, k) => k % 2 === 1).map(u => frame.at(...on.at(u, high + 0.02, 1.05)));
}
