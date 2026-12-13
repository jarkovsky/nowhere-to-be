// The old line's tunnel: where the branch to the quarry ran through a rib of hill (FOOTHILLS.oldTunnel),
// the cutting is roofed over for 44 m and the track goes through the hill in a brick-lined railway
// tunnel, a horseshoe 6 m wide and 5.2 m high with a brick portal at each end. Inside, the old rails
// are still in the floor, a lamp hangs every 10 m, a refuge niche holds a forgotten lamp and a few
// bats hang from the roof. The light is painted onto the lining, as the mountain tunnel's is, so it
// looks the same by day and at night. The walls are solid out to the sides of the cutting, the
// camera keeps out of the roof (see the occluders), and an old wagon stands on a length of rail
// outside each mouth, with a buffer stop at the end of the line in the quarry's yard.
import * as THREE from 'three';
import { createRandom, smoothstep } from '../../core/math.js';
import { runToEnd } from '../../core/slices.js';
import { FOOTHILLS } from '../layout.js';
import { terrainHeight } from '../terrain.js';
import { PartsBuilder, vertexColorMaterial } from '../build.js';
import { groundMaterial } from '../detail.js';
import { colorAsGround } from '../groundcolor.js';
import { bat } from '../critterparts.js';
import { archAt as roofArch, roofAlong } from '../roofs.js';

const { oldLine: LINE, oldTunnel: SITE } = FOOTHILLS;
/** Half the length of the roofed bore, and how far the portal's face stands beyond it. */
const HALF_LENGTH = 22;
const FACE = 1.4;
/** Half the width of the bore, the height of its walls before the arch springs, and its crown above the floor. */
const HALF = 3;
const SPRING = 2.2;
const CROWN = SPRING + HALF;
/** How high the earth over the bore stands above the floor. */
const ROOF = 7.4;
/** How far the lining's floor lies above the ground under it. */
const FLOOR = 0.065;
/** The rails are 1.435 m apart. */
const GAUGE = 0.72;
const NICHE = { d: 8, side: -1 };

const BRICK = new THREE.Color('#85523f');
const SOOT = new THREE.Color('#2b2523');
const STONE = new THREE.Color('#b4ae9c');
const WARM = new THREE.Color('#ffc784');
const DAYLIGHT = new THREE.Color('#d9d6c8');

/** The point `d` metres along the tunnel from its middle and `across` metres to the right of it: { x, z, dx, dz }. */
function frame(d, across = 0) {
  const p = LINE.at(SITE.s + d);
  return { x: p.x - p.dz * across, z: p.z + p.dx * across, dx: p.dx, dz: p.dz };
}
/** The ground's height there. */
const groundAt = (d, across = 0) => {
  const p = frame(d, across);
  return terrainHeight(p.x, p.z);
};
/** The floor's height at `d`: the ground along the line. */
const floorAt = d => groundAt(d);

/** True inside the roofed bore, for the horn's echo. */
export function insideOldTunnel(x, z) {
  if (Math.abs(x - SITE.x) > 40 || Math.abs(z - SITE.z) > 40) return false;
  const near = LINE.nearest(x, z);
  return Math.abs(near.s - SITE.s) < HALF_LENGTH + FACE && near.distance < HALF;
}

const indoors = { cover: 0, color: new THREE.Color(0xd8b88c) };

/**
 * The light on whatever is driving through the tunnel at (x, z), as the mountain tunnel gives its own
 * (see tunnelLight in vallavik.js): `cover` is how far out of the daylight and the rain it is, and
 * `color` the colour of the lamps. The mouths let the daylight in, so it is never quite out of it.
 */
export function oldTunnelLight(x, z) {
  indoors.cover = 0;
  if (Math.abs(x - SITE.x) > 40 || Math.abs(z - SITE.z) > 40) return indoors;
  const near = LINE.nearest(x, z);
  if (near.distance < HALF + 0.5) {
    const depth = HALF_LENGTH + FACE - Math.abs(near.s - SITE.s);
    indoors.cover = 0.95 * smoothstep(depth, 0, 5);
  }
  return indoors;
}

/** Where the lamps hang along the bore, as metres from its middle; and the forgotten lamp in the niche. */
const LAMPS = [-20, -10, 0, 10, 20];
const NICHE_LAMP = { d: NICHE.d, across: NICHE.side * (HALF - 0.25), y: 1.3 };

/**
 * The light on the lining at `d` metres along, `across` to the right and `y` up, into `out`: a dim
 * grey from the mouths' daylight, the warm pools under each lamp and the glow of the niche's lamp.
 */
function lightAt(d, across, y, out) {
  let warm = 0;
  for (const lamp of LAMPS) {
    const r = Math.hypot(d - lamp, across * 0.8, (y - (CROWN - 0.7)) * 0.5);
    warm += 1 / (1 + (r / 3.4) ** 2);
  }
  const niche = Math.hypot(d - NICHE_LAMP.d, across - NICHE_LAMP.across, y - NICHE_LAMP.y);
  const glow = 0.8 / (1 + (niche / 1.6) ** 2);
  const day = smoothstep(Math.abs(d), HALF_LENGTH - 7, HALF_LENGTH + 1);
  return out
    .setRGB(0.15, 0.14, 0.15)
    .lerp(DAYLIGHT, 0.6 * day)
    .add(scratch.copy(WARM).multiplyScalar(Math.min(0.9, warm * 0.75) + glow));
}
const scratch = new THREE.Color();

/** A box's six faces as quads of vertex colours: `paint(corner, out)` colours each corner. */
function addBox(faces, [cx, cy, cz], [sx, sy, sz], yaw, paint) {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  const corner = (u, v, w) => {
    const [lx, lz] = [u * sx, w * sz];
    return [cx + lx * cos + lz * sin, cy + v * sy, cz - lx * sin + lz * cos];
  };
  const [a, b, c, d, e, f, g, h] = [
    corner(-0.5, -0.5, -0.5),
    corner(0.5, -0.5, -0.5),
    corner(-0.5, 0.5, -0.5),
    corner(0.5, 0.5, -0.5),
    corner(-0.5, -0.5, 0.5),
    corner(0.5, -0.5, 0.5),
    corner(-0.5, 0.5, 0.5),
    corner(0.5, 0.5, 0.5),
  ];
  for (const quad of [
    [a, c, b, d],
    [e, f, g, h],
    [a, e, c, g],
    [b, d, f, h],
    [c, g, d, h],
    [a, b, e, f],
  ])
    faces.quad(...quad, paint);
}

/** Triangles each with a colour of its own at every corner. */
class Faces {
  constructor() {
    this.positions = [];
    this.colors = [];
  }

  triangle(a, b, c, paint) {
    const out = new THREE.Color();
    for (const corner of [a, b, c]) {
      this.positions.push(corner[0], corner[1], corner[2]);
      paint(corner, out);
      this.colors.push(out.r, out.g, out.b);
    }
  }

  quad(a, b, c, d, paint) {
    this.triangle(a, b, c, paint);
    this.triangle(c, b, d, paint);
  }

  geometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.computeBoundingSphere();
    return geometry;
  }
}

/** The bore's cross-section as [metres to the right, metres up], up the left wall, over the arch and down the right. */
const SECTION = (() => {
  const points = [
    [-HALF, -0.4],
    [-HALF, SPRING],
  ];
  for (let k = 1; k < 12; k++) {
    const angle = Math.PI - (k / 12) * Math.PI;
    points.push([Math.cos(angle) * HALF, SPRING + Math.sin(angle) * HALF]);
  }
  points.push([HALF, SPRING], [HALF, -0.4]);
  return points;
})();

/** The height of the bore's arch at `across` metres to the right of the middle, above the floor. */
const archAt = across => SPRING + Math.sqrt(Math.max(0, HALF * HALF - across * across));

/** The lining, the floor with its rails and sleepers, the lamps and the niche: all lit by paint, not by the sky. */
function* buildInside() {
  const faces = new Faces();
  const light = new THREE.Color();
  const lit = (base, d, across, y, out) => {
    lightAt(d, across, y, light);
    return out.copy(base).multiply(light);
  };
  // The lining: rings every metre, the brick laid in courses that show as bands, soot over the crown.
  const brick = new THREE.Color();
  const lining = [];
  for (let i = 0; i <= HALF_LENGTH * 2 + FACE * 2; i++) {
    const d = -HALF_LENGTH - FACE + i;
    lining.push({ d, floor: floorAt(d), ring: SECTION.map(([across, y]) => ({ ...frame(d, across), across, y })) });
  }
  for (let i = 0; i < lining.length - 1; i++) {
    const [a, b] = [lining[i], lining[i + 1]];
    for (let k = 0; k < SECTION.length - 1; k++) {
      const corners = [a.ring[k], b.ring[k], a.ring[k + 1], b.ring[k + 1]];
      const owners = [a, b, a, b];
      const [p, q, r, s] = corners.map((c, n) => [c.x, owners[n].floor + c.y, c.z, owners[n].d, c.across, c.y]);
      const paint = (corner, out) => {
        const [, y, , d, across, height] = corner;
        const course = 0.92 + 0.08 * Math.sin(y * 9);
        brick.copy(BRICK).lerp(SOOT, smoothstep(height, SPRING + 1.2, CROWN) * 0.8);
        return lit(brick, d, across, height, out).multiplyScalar(course);
      };
      faces.triangle(p, r, q, paint);
      faces.triangle(r, s, q, paint);
    }
  }
  yield 'inside';
  // The floor: ballast between the walls, with the sleepers and the two rails.
  const ballast = new THREE.Color('#6d655a');
  const sleeper = new THREE.Color('#4a3a2e');
  const steel = new THREE.Color('#6a665f');
  const axis = frame(0);
  const floorPaint = base => (corner, out) => {
    const d = (corner[0] - SITE.x) * axis.dx + (corner[2] - SITE.z) * axis.dz;
    const across = (corner[0] - SITE.x) * -axis.dz + (corner[2] - SITE.z) * axis.dx;
    return lit(base, d, across, 0, out);
  };
  const floorTop = (d, across) => {
    const p = frame(d, across);
    return [p.x, terrainHeight(p.x, p.z) + FLOOR, p.z];
  };
  const rise = (p, dy) => [p[0], p[1] + dy, p[2]];
  yield 'inside';
  // Ballast between the walls, laid in slices 0.45 m long, the sleepers across the middle of every other one.
  const start = -HALF_LENGTH;
  const slices = Math.round((HALF_LENGTH * 2) / 0.45);
  for (let i = 0; i < slices; i++) {
    const [d0, d1] = [start + (i * HALF_LENGTH * 2) / slices, start + ((i + 1) * HALF_LENGTH * 2) / slices];
    // Across in strips no wider than 0.5 m where the ground begins to rise, so the floor follows it.
    const edges = [-HALF, -2.5, -2, -1.5, -1.3, 1.3, 1.5, 2, 2.5, HALF];
    for (let k = 0; k < edges.length - 1; k++) {
      const [from, to] = [edges[k], edges[k + 1]];
      const base = Math.abs(from + to) < 1 && i % 2 ? sleeper : ballast;
      faces.quad(floorTop(d0, from), floorTop(d0, to), floorTop(d1, from), floorTop(d1, to), floorPaint(base));
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < lining.length - 1; i++) {
      const [d0, d1] = [lining[i].d, lining[i + 1].d];
      if (Math.abs(d0) > HALF_LENGTH || Math.abs(d1) > HALF_LENGTH) continue;
      const [a, b] = [floorTop(d0, side * GAUGE - 0.04), floorTop(d0, side * GAUGE + 0.04)];
      const [c, e] = [floorTop(d1, side * GAUGE - 0.04), floorTop(d1, side * GAUGE + 0.04)];
      faces.quad(rise(a, 0.05), rise(b, 0.05), rise(c, 0.05), rise(e, 0.05), floorPaint(steel));
    }
  }
  yield 'inside';
  // Puddles under the drips: flat, a little paler and bluer than the floor.
  const puddle = new THREE.Color('#7f98a6');
  for (const [d, across, size] of [
    [-12.5, -1.7, 0.55],
    [3.5, 1.9, 0.45],
    [14, -1.2, 0.5],
  ]) {
    const sides = 8;
    const middle = floorTop(d, across);
    for (let k = 0; k < sides; k++) {
      const [u, v] = [(k / sides) * Math.PI * 2, ((k + 1) / sides) * Math.PI * 2];
      const rim = angle => floorTop(d + Math.cos(angle) * size * 1.4, across + Math.sin(angle) * size);
      faces.triangle(rise(middle, 0.008), rise(rim(v), 0.008), rise(rim(u), 0.008), floorPaint(puddle));
    }
  }
  // The lamps: a stem down from the crown and a glass box, bright in every light.
  const glass = new THREE.Color('#ffe2a8');
  const iron = new THREE.Color('#2e2a28');
  const bright = () => (corner, out) => out.copy(glass);
  for (const d of LAMPS) {
    const p = frame(d);
    const top = floorAt(d) + CROWN;
    addBox(faces, [p.x, top - 0.25, p.z], [0.06, 0.5, 0.06], 0, (corner, out) => out.copy(iron));
    addBox(faces, [p.x, top - 0.7, p.z], [0.32, 0.4, 0.32], 0, bright());
    addBox(faces, [p.x, top - 0.95, p.z], [0.4, 0.07, 0.4], 0, (corner, out) => out.copy(iron));
  }
  // The refuge niche: a stone surround and a dark back set against the wall, and the forgotten lamp
  // standing in it, glowing.
  {
    const side = NICHE.side;
    const base = floorAt(NICHE.d);
    const p = frame(NICHE.d, side * (HALF - 0.04));
    const yaw = Math.atan2(frame(NICHE.d).dx, frame(NICHE.d).dz);
    const dark = new THREE.Color('#1c1715');
    const slab = (along, y, width, height, color, push = 0, thick = 0.2) => {
      const q = frame(NICHE.d + along, side * (HALF - 0.08 - push));
      addBox(faces, [q.x, base + y, q.z], [thick, height, width], yaw, (corner, out) =>
        lit(color, NICHE.d + along, side * HALF, y, out),
      );
      return q;
    };
    slab(0, 1.15, 1.1, 1.9, dark, 0.03);
    slab(-0.65, 1.1, 0.22, 2.1, STONE);
    slab(0.65, 1.1, 0.22, 2.1, STONE);
    slab(0, 2.2, 1.5, 0.22, STONE, 0.02, 0.3);
    const lamp = frame(NICHE.d, NICHE_LAMP.across);
    addBox(faces, [lamp.x, base + 0.32, lamp.z], [0.26, 0.5, 0.26], 0, bright());
    // The wall's refuge number is not painted: a plain pale stone tops it.
    void p;
  }
  yield 'inside';
  const mesh = new THREE.Mesh(
    faces.geometry(),
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, name: 'tunnel light' }),
  );
  mesh.name = 'old-tunnel-inside';
  return mesh;
}

/** The earth over the bore, coloured as the ground beside it, filling the cutting up to a rounded roof. */
function* buildMound() {
  const rings = [];
  const across = [];
  for (let o = -13; o <= 13; o += 1) across.push(o);
  const reach = HALF_LENGTH + FACE;
  const ds = [];
  for (let d = -reach; d <= reach + 0.01; d += 2) ds.push(d);
  for (const d of ds) {
    const floor = floorAt(d);
    rings.push(
      across.map(o => {
        const p = frame(d, o);
        const ground = terrainHeight(p.x, p.z);
        const roof = floor + ROOF - Math.max(0, Math.abs(o) - 4.5) * 0.9;
        return [p.x, Math.max(roof, ground + 0.06), p.z];
      }),
    );
  }
  yield 'mound';
  const positions = [];
  for (let i = 0; i < rings.length - 1; i++) {
    for (let k = 0; k < across.length - 1; k++) {
      const [a, b, c, d] = [rings[i][k], rings[i + 1][k], rings[i][k + 1], rings[i + 1][k + 1]];
      positions.push(...a, ...c, ...b, ...c, ...d, ...b);
    }
  }
  yield 'mound';
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  const normals = geometry.attributes.normal;
  const colors = new Float32Array(positions.length);
  const random = createRandom(5527);
  const color = new THREE.Color();
  yield 'mound';
  for (let i = 0; i < positions.length / 3; i++) {
    colorAsGround(
      positions[i * 3],
      positions[i * 3 + 2],
      positions[i * 3 + 1],
      Math.abs(normals.getY(i)),
      color,
      random,
    );
    color.toArray(colors, i * 3);
    if (i % 300 === 299) yield 'mound';
  }
  yield 'mound';
  // Both faces of every triangle, so the sheet shows from behind where it is open.
  const doubled = [];
  const doubledColors = [];
  for (let i = 0; i < positions.length; i += 9) {
    doubled.push(
      ...positions.slice(i, i + 9),
      ...positions.slice(i, i + 3),
      ...positions.slice(i + 6, i + 9),
      ...positions.slice(i + 3, i + 6),
    );
    doubledColors.push(
      ...colors.slice(i, i + 9),
      ...colors.slice(i, i + 3),
      ...colors.slice(i + 6, i + 9),
      ...colors.slice(i + 3, i + 6),
    );
  }
  yield 'mound';
  const both = new THREE.BufferGeometry();
  both.setAttribute('position', new THREE.Float32BufferAttribute(doubled, 3));
  both.setAttribute('color', new THREE.Float32BufferAttribute(doubledColors, 3));
  both.computeVertexNormals();
  both.computeBoundingSphere();
  const mesh = new THREE.Mesh(both, groundMaterial());
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'old-tunnel-mound';
  return mesh;
}

/** A pair of rails `length` metres long with sleepers, from `from` (a frame point) along `heading` (dx, dz), at height `y`. */
function addRails(parts, from, dir, y, length) {
  const yaw = Math.atan2(dir.dx, dir.dz);
  const right = { x: -dir.dz, z: dir.dx };
  for (let s = 0.4; s < length; s += 0.9)
    parts.box(2.4, 0.1, 0.22, '#4a3a2e', {
      x: from.x + dir.dx * s,
      y: y + 0.05,
      z: from.z + dir.dz * s,
      ry: yaw,
    });
  for (const side of [-1, 1])
    parts.box(0.08, 0.14, length, '#5a554f', {
      x: from.x + dir.dx * (length / 2) + right.x * side * GAUGE,
      y: y + 0.13,
      z: from.z + dir.dz * (length / 2) + right.z * side * GAUGE,
      ry: yaw,
    });
}

/** An old goods wagon on a short length of rail, `d` metres along the tunnel and `across` to its right, and its obstacle. */
function addWagon(parts, obstacles, random, d, across, colorBody) {
  const p = frame(d, across);
  const yaw = Math.atan2(p.dx, p.dz);
  const corners = [];
  for (const u of [-3.4, 3.4])
    for (const v of [-1.2, 1.2]) corners.push(terrainHeight(p.x - p.dz * v + p.dx * u, p.z + p.dx * v + p.dz * u));
  const low = Math.min(...corners);
  const base = Math.max(...corners);
  parts.box(2.8, base - low + 0.3, 7.6, '#7d7556', { x: p.x, y: (base + low) / 2 - 0.1, z: p.z, ry: yaw });
  addRails(parts, { x: p.x - p.dx * 3.4, z: p.z - p.dz * 3.4 }, p, base, 6.8);
  const rail = base + 0.25;
  const at = (u, v, y) => ({ x: p.x - p.dz * v + p.dx * u, y, z: p.z + p.dx * v + p.dz * u });
  parts.box(1.9, 0.18, 4.6, '#3a3430', { ...at(0, 0, rail + 0.55), ry: yaw });
  for (const u of [-1.7, 1.7])
    for (const v of [-0.78, 0.78])
      parts.add(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 10), '#2a2624', {
        ...at(u, v, rail + 0.4),
        ry: yaw,
        rz: Math.PI / 2,
      });
  parts.box(2.3, 1.2, 4.4, colorBody, { ...at(0, 0, rail + 1.3), ry: yaw });
  for (let k = -4; k <= 4; k++)
    parts.box(2.34, 0.04, 0.07, '#2e2926', { ...at(k * 0.5, 0, rail + 1.3), ry: yaw, rx: 0 });
  parts.box(2.6, 0.12, 4.7, '#4c4640', { ...at(0, 0, rail + 1.95), ry: yaw });
  for (const end of [-1, 1])
    for (const v of [-0.8, 0.8]) parts.box(0.3, 0.16, 0.34, '#2e2926', { ...at(end * 2.47, v, rail + 0.62), ry: yaw });
  void random;
  obstacles.push({ x: p.x, z: p.z, halfX: 1.2, halfZ: 3.3, rotation: yaw, radius: 0.2 });
}

/** The bricks of one portal, `end` -1 at the end the line comes in by and 1 at the far end, its face looking out along the line. */
function addPortal(parts, random, end) {
  const d0 = end * HALF_LENGTH;
  const outward = end;
  const floor = floorAt(d0);
  const p = frame(d0 + outward * (FACE / 2));
  const yaw = Math.atan2(p.dx, p.dz);
  const column = 0.5;
  const shade = () => 0.94 + random() * 0.1;
  const tint = new THREE.Color();
  for (let o = -12.5 + column / 2; o < 12.5; o += column) {
    const q = frame(d0 + outward * (FACE / 2), o);
    const ground = terrainHeight(q.x, q.z);
    const roof = floor + ROOF - Math.max(0, Math.abs(o) - 4.5) * 0.9;
    const top = Math.abs(o) < 4.5 ? floor + ROOF + 0.1 : Math.max(roof, ground) + 0.35;
    // Under the arch the column starts at the arch, elsewhere at the floor.
    const bottom = Math.abs(o) < HALF ? floor + archAt(o) : floor - 0.6;
    if (top - bottom < 0.05) continue;
    const arch = Math.abs(o) < HALF + 0.9 ? 1 - smoothstep(Math.abs(o), HALF, HALF + 0.9) : 0;
    tint.copy(BRICK).multiplyScalar(shade());
    // Stone laid round the arch: a band along the curve of the opening, and a course down each side where it springs.
    const band = Math.abs(o) < HALF ? 0.6 : Math.abs(o) < HALF + column + 0.01 ? floor + SPRING + 0.4 - bottom : 0;
    const brickFrom = bottom + band;
    if (band > 0.02)
      parts.box(column, band, FACE, STONE.clone().multiplyScalar(shade()), {
        x: q.x,
        y: bottom + band / 2,
        z: q.z,
        ry: yaw,
      });
    if (top - brickFrom > 0.02)
      parts.box(column + 0.01, top - brickFrom, FACE, tint.clone().lerp(SOOT, arch * 0.45), {
        x: q.x,
        y: (brickFrom + top) / 2,
        z: q.z,
        ry: yaw,
      });
  }
  // A coping of stone along the top of the middle of the face, over the roof of earth.
  {
    const mid = frame(d0 + outward * (FACE / 2), 0);
    parts.box(9, 0.3, FACE + 0.1, STONE, { x: mid.x, y: floor + ROOF + 0.2, z: mid.z, ry: yaw });
  }
  // The date stone: a plain pale block over the crown, with nothing cut in it.
  const stoneAt = frame(d0 + outward * (FACE / 2 + 0.08), 0);
  parts.box(1.0, 0.65, FACE + 0.2, '#cfc9b7', { x: stoneAt.x, y: floor + CROWN + 1.55, z: stoneAt.z, ry: yaw });
  parts.box(1.2, 0.1, FACE + 0.25, STONE, { x: stoneAt.x, y: floor + CROWN + 1.9, z: stoneAt.z, ry: yaw });
  parts.box(1.2, 0.1, FACE + 0.25, STONE, { x: stoneAt.x, y: floor + CROWN + 1.2, z: stoneAt.z, ry: yaw });
  // Ferns and ivy round the mouth.
  for (let k = 0; k < 34; k++) {
    const o = (random() < 0.5 ? -1 : 1) * (HALF + 0.2 + random() * 5.5);
    const q = frame(d0 + outward * (FACE + 0.02), o);
    const d = frame(d0);
    const ground = terrainHeight(q.x, q.z);
    const roof = Math.max(floor + ROOF - Math.max(0, Math.abs(o) - 4.5) * 0.9, ground);
    const green = new THREE.Color().setHSL(0.24 + random() * 0.07, 0.45, 0.22 + random() * 0.12);
    if (k % 3 === 0) {
      // Ivy: a flat patch growing up the face from the ground, each a hair proud of the last.
      const width = 0.5 + random() * 0.5;
      const sides = [-1, 1].map(side => {
        const w = frame(d0 + outward * (FACE + 0.02), o + (side * width) / 2);
        return terrainHeight(w.x, w.z);
      });
      const foot = Math.min(ground, ...sides) - 0.3;
      const top = Math.min(roof - 0.4 - random() * 1.2, ground + 1.2 + random() * 2.2);
      const height = top - foot;
      if (height > 0.5)
        parts.box(width, height, 0.06, green, {
          x: q.x + d.dx * outward * k * 0.0015,
          y: foot + height / 2,
          z: q.z + d.dz * outward * k * 0.0015,
          ry: yaw,
        });
    } else {
      // A fern: three leaves leaning out of the foot of the wall, set a little into the ground.
      for (let leaf = 0; leaf < 3; leaf++) {
        const height = 0.6 + random() * 0.4;
        parts.box(0.1, height, 0.04, green, {
          x: q.x + (random() - 0.5) * 0.2,
          y: ground + height / 2 - 0.45,
          z: q.z + (random() - 0.5) * 0.2,
          ry: yaw + leaf * 1.05 + random() * 0.4,
          rz: 0.5 + random() * 0.4,
        });
      }
    }
  }
}

/** The buffer stop where the line ends in the quarry's yard, some way past the end of the track, and the last of its rails. */
function addBufferStop(parts, obstacles) {
  const end = LINE.at(LINE.length);
  const yaw = Math.atan2(end.dx, end.dz);
  const out = 11.5;
  const base = terrainHeight(end.x + end.dx * out, end.z + end.dz * out);
  addRails(parts, end, end, base, out + 0.4);
  const at = (u, v, y) => ({
    x: end.x + end.dx * u - end.dz * v,
    y,
    z: end.z + end.dz * u + end.dx * v,
  });
  parts.box(2.6, 0.9, 1.0, '#6b6358', { ...at(out + 0.7, 0, base + 0.35), ry: yaw });
  for (const v of [-1, 1]) parts.box(0.22, 1.5, 0.22, '#59432f', { ...at(out + 0.3, v * 1.15, base + 0.75), ry: yaw });
  parts.box(2.7, 0.3, 0.3, '#59432f', { ...at(out + 0.3, 0, base + 1.2), ry: yaw });
  for (const v of [-0.7, 0.7]) parts.box(0.26, 0.26, 0.3, '#2e2926', { ...at(out + 0.05, v, base + 0.95), ry: yaw });
  const [a, c] = [at(out + 0.7, -1.0, 0), at(out + 0.7, 1.0, 0)];
  obstacles.push({ ax: a.x, az: a.z, bx: c.x, bz: c.z, radius: 0.5 });
}

/** The bats' places on the roof, `d` metres along and `across`. */
const ROOSTS = [
  { d: -4, across: -0.6 },
  { d: -2.6, across: 0.7 },
  { d: 4, across: 0.5 },
  { d: 5.4, across: -0.7 },
];

/**
 * A few bats hanging from the roof. At dusk, when the car comes within a few lengths, they drop and
 * flutter out ahead of it, round outside the mouth, and come back to hang.
 */
function createBats(group) {
  const mesh = new THREE.InstancedMesh(bat(), vertexColorMaterial, ROOSTS.length);
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.name = 'old-tunnel-bats';
  group.add(mesh);
  const dummy = new THREE.Object3D();
  dummy.rotation.order = 'YXZ';
  const state = ROOSTS.map((roost, i) => ({ ...roost, t: -1, wait: 0, away: i % 2 ? 1 : -1, phase: i * 1.3 }));
  const place = (i, d, across, y, yaw, beat, hang) => {
    const p = frame(d, across);
    dummy.position.set(p.x, y, p.z);
    dummy.rotation.set(0, yaw, hang ? Math.PI : 0);
    dummy.scale.set(hang ? 1.3 : 1.6, hang ? 1.3 : 1.6 * beat, hang ? 0.4 : 1.6);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  };
  let time = 0;
  const hangs = () => {
    state.forEach((b, i) =>
      place(i, b.d, b.across, floorAt(b.d) + CROWN - 0.05, Math.atan2(frame(b.d).dx, frame(b.d).dz) + i, 1, true),
    );
    mesh.instanceMatrix.needsUpdate = true;
  };
  hangs();
  return {
    update(dt, night, player) {
      time += dt;
      const close = player ? Math.hypot(player.x - SITE.x, player.z - SITE.z) < 60 : false;
      mesh.visible = close;
      if (!close) return;
      const dusk = smoothstep(night, 0.12, 0.3);
      const inside = player && insideOldTunnel(player.x, player.z);
      const there = player ? LINE.nearest(player.x, player.z) : null;
      const awayFrom = there && there.s - SITE.s > 0 ? -1 : 1;
      state.forEach((b, i) => {
        if (b.t < 0) {
          b.wait -= dt;
          // Wakes when someone is near the roost or in the bore at dusk.
          const gap = there ? Math.abs(there.s - SITE.s - b.d) : 99;
          if (dusk > 0.5 && b.wait <= 0 && (inside || gap < 24) && there.distance < 12) {
            b.t = 0;
            b.away = awayFrom === 1 ? 1 : -1;
            b.speed = 3.2 + (i % 3) * 0.5;
          }
          return;
        }
        b.t += dt;
        // Drops from the roost, then flies towards the mouth the car is not coming from, and on round it.
        const mouth = b.away * (HALF_LENGTH + 3);
        const run = Math.max(0, b.t - 0.7) * b.speed;
        const outFar = mouth + b.away * 6;
        let d = b.d + b.away * run;
        let across = b.across + Math.sin(b.t * 3 + b.phase) * 0.9;
        let y = floorAt(b.d) + CROWN - 0.05 - Math.min(1, b.t / 0.7) * 1.7 + Math.sin(b.t * 5 + i) * 0.4;
        if (b.away * d > b.away * outFar) {
          const a = (b.t - (outFar - b.d) / b.away / b.speed) * 1.4 + b.phase;
          d = outFar + b.away * Math.sin(a) * 4;
          across = b.across * 0.4 + Math.cos(a) * 8;
          y = floorAt(outFar) + 4 + Math.sin(a * 2) * 1.2;
        }
        const beat = 0.35 + 0.65 * Math.abs(Math.sin(time * 11 + i));
        const p0 = frame(d, across);
        place(
          i,
          d,
          across,
          y,
          Math.atan2(-p0.dx * b.away, -p0.dz * b.away) + Math.PI / 2 + Math.sin(time * 3 + i) * 0.4,
          beat,
          false,
        );
        if (b.t > 22) {
          b.t = -1;
          b.wait = 25 + i * 6;
          place(i, b.d, b.across, floorAt(b.d) + CROWN - 0.05, Math.atan2(frame(b.d).dx, frame(b.d).dz) + i, 1, true);
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    },
  };
}

/** Builds it all at once (see oldTunnelSlices). */
export const buildOldTunnel = (group, obstacles) => runToEnd(oldTunnelSlices(group, obstacles));

/** Builds the old line's tunnel, yielding between its parts so the game can build it a slice at a time (see core/slices.js). */
export function* oldTunnelSlices(group, obstacles) {
  const random = createRandom(6671);
  const parts = new PartsBuilder();
  for (const end of [-1, 1]) {
    addPortal(parts, random, end);
    yield 'tunnel';
  }
  // A wagon outside each mouth, on the side where the cutting is widest.
  addWagon(parts, obstacles, random, -31.8, 5.6, '#9a5a40');
  addWagon(parts, obstacles, random, 31.8, -5.6, '#76726a');
  addBufferStop(parts, obstacles);
  yield 'tunnel';
  const stone = parts.mesh();
  stone.name = 'old-tunnel';
  yield 'tunnel';
  const mound = yield* buildMound();
  yield 'tunnel';
  const inside = yield* buildInside();
  group.add(stone, mound, inside);

  // The walls are solid from the bore's lining out to the sides of the cutting, and as far along as the faces.
  const reach = HALF_LENGTH + FACE;
  const middle = frame(0);
  const yaw = Math.atan2(middle.dx, middle.dz);
  for (const side of [-1, 1]) {
    const p = frame(0, side * (HALF + 0.05 + 4.9));
    obstacles.push({ x: p.x, z: p.z, halfX: 4.9, halfZ: reach, rotation: yaw, radius: 0 });
  }
  const bats = createBats(group);
  // The roof the camera keeps under: the lining from one portal's face to the other's, no higher
  // than the bottom of the lamps that hang from its crown.
  const lining = roofArch(HALF, SPRING);
  const roof = roofAlong(LINE, {
    from: SITE.s - HALF_LENGTH - FACE,
    to: SITE.s + HALF_LENGTH + FACE,
    half: HALF + 0.05,
    floor: s => floorAt(s - SITE.s),
    height: across => Math.min(lining(across), CROWN - 1),
  });
  return { occluders: [mound, inside], roofs: [roof], update: bats.update };
}
