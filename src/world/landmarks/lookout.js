// The rough trail: the beds of churned earth with deep ruts dug in them, red-and-white waymarks on
// stakes beside it, and at the top of the ridge the lookout, a cairn of stones on one side of the
// trail and a bench on the other, facing out over the outlands.
//
// The stakes and the bench are modelled (models/waymark.py, models/trailbench.py) and set on the ground here; the
// ruts and the cairn's stones are land, and are made here.
import * as THREE from 'three';
import { createRandom, smoothstep } from '../../core/math.js';
import { ROUGH } from '../layout.js';
import { RUTS, rutProfile, terrainHeight } from '../terrain.js';
import { PartsBuilder, vertexColorMaterial } from '../build.js';
import { building } from './homes.js';

const STONES = ['#8d91a0', '#9a9ca6', '#7f8493', '#a6a69f'];
/** The earth of the ruts, wet and dark, the hump between them, and the verge where it meets the ground. */
const EARTH = {
  rut: new THREE.Color('#5b4733'),
  hump: new THREE.Color('#8a6c47'),
  verge: new THREE.Color('#a58a55'),
};

/**
 * A strip of bed over the ground along a stretch of the trail, a metre and a half to a row and
 * about a third of a metre across, at the height the tyres ride at there (see rutHeight).
 * Painted dark in the ruts and lighter on the hump and the verge.
 */
function bedGeometry({ from, to }) {
  const [rows, columns] = [Math.ceil((to - from + 8) / 1.5), Math.round((2 * RUTS.edge) / 0.3)];
  const positions = [];
  const colors = [];
  const indices = [];
  const color = new THREE.Color();
  for (let i = 0; i <= rows; i++) {
    const s = from - 4 + ((to - from + 8) * i) / rows;
    const weight = smoothstep(s, from, from + 6) * (1 - smoothstep(s, to - 6, to));
    for (let j = 0; j <= columns; j++) {
      const side = -RUTS.edge + (2 * RUTS.edge * j) / columns;
      const p = ROUGH.path.offset(s, side);
      const lift = weight * rutProfile(side);
      positions.push(p.x, terrainHeight(p.x, p.z) + lift + 0.02, p.z);
      const across = Math.abs(side);
      const inRut = 1 - smoothstep(Math.abs(across - RUTS.wheels), 0.1, RUTS.width);
      color
        .copy(EARTH.hump)
        .lerp(EARTH.rut, inRut)
        .lerp(EARTH.verge, smoothstep(across, RUTS.flat, RUTS.edge));
      colors.push(color.r, color.g, color.b);
    }
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < columns; j++) {
      const a = i * (columns + 1) + j;
      // Wound so the faces look up whichever way the path runs.
      indices.push(a, a + 1, a + columns + 1, a + 1, a + columns + 2, a + columns + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

/** Stakes with a red band between two white ones, as on the hiking trails at home, along the trail. A car runs them over. */
function buildWaymarks(parts) {
  const { path, winding } = ROUGH;
  const stake = building('waymark');
  for (let s = 30; s < path.length - 12; s += 30) {
    if (winding.zones.some(z => s > z.from - 10 && s < z.to + 10)) continue;
    const p = path.offset(s, (Math.round(s / 30) % 2 ? 1 : -1) * 4.4);
    stake?.add(parts, { x: p.x, y: terrainHeight(p.x, p.z), z: p.z, ry: s * 0.7 }, ['post']);
  }
}

/** A cairn: stones piled in rings, each ring smaller and set over the gaps in the one below. */
function buildCairn(parts, obstacles) {
  const { x, z } = ROUGH.lookout.cairn;
  const random = createRandom(7741);
  const stone = new THREE.IcosahedronGeometry(1, 1);
  // The ring of stones at the foot stands on the ground under each, which isn't quite level;
  // the rings above them are built up from the highest of those.
  let y = Math.max(...[0, 1, 2, 3, 4, 5].map(k => terrainHeight(x + Math.cos(k) * 1.2, z + Math.sin(k) * 1.2)));
  [
    [6, 0.78, 0.5],
    [5, 0.5, 0.4],
    [3, 0.26, 0.34],
    [1, 0, 0.3],
  ].forEach(([count, ring, size], layer) => {
    for (let k = 0; k < count; k++) {
      const a = ((k + layer * 0.5) / count) * Math.PI * 2 + random() * 0.3;
      const s = size * (0.85 + random() * 0.3);
      const [sx, sz] = [x + Math.cos(a) * ring, z + Math.sin(a) * ring];
      parts.add(stone, STONES[Math.floor(random() * STONES.length)], {
        x: sx,
        y: (layer ? y : terrainHeight(sx, sz)) + s * 0.5,
        z: sz,
        sx: s * 1.15,
        sy: s * 0.72,
        sz: s,
        ry: random() * 6.3,
      });
    }
    y += size * 0.9;
  });
  obstacles.push({ x, z, radius: 1.15 });
}

/** The bench: a slab on two stones, looking the way `rotation` says. */
function buildBench(parts, obstacles) {
  const { x, z, rotation } = ROUGH.lookout.bench;
  building('trailbench')?.add(parts, { x, y: terrainHeight(x, z), z, ry: rotation }, ['bench']);
  obstacles.push({ x, z, halfX: 1.05, halfZ: 0.2, rotation, radius: 0 });
}

export function buildLookout(scene, obstacles) {
  for (const stretch of ROUGH.ruts) {
    const bed = new THREE.Mesh(bedGeometry(stretch), vertexColorMaterial);
    bed.receiveShadow = true;
    scene.add(bed);
  }
  const parts = new PartsBuilder();
  buildWaymarks(parts);
  buildCairn(parts, obstacles);
  buildBench(parts, obstacles);
  scene.add(parts.mesh());
}
