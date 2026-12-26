// The still water of the lakes: a sheet at the lake's level, laid on the ground's own grid so
// that every corner of it knows how deep the water under it is and what the bed there looks like.
// The water is coloured by its depth: at the shore it is clear and the bed shows through, further
// out it is a pale turquoise and over the deeps a fuller blue, with a soft pale line where it
// laps the shore. Each cell is split into two triangles the same way as the ground's, so between
// the corners the depth runs just as the ground does and the line follows the shore exactly.
// It mirrors the sky as all flat water does (see reflection.js).
import * as THREE from 'three';
import { groundColors } from './groundcolor.js';
import { WATER_MIRROR, reflectSky } from './reflection.js';
import { gridCoordinate } from './heightfield.js';
import { AXIS, GRID, heights } from './terrain.js';

/** The water's colours: over the shallows, over the deeps, and the pale line along the shore. */
const TONES = { shallow: '#8fdcd2', deep: '#3499bd', lap: '#e4f4ea' };

const PARS = /* glsl */ `
  varying float vLakeDepth;
  varying vec3 vLakeBed;
`;

const VERTEX = /* glsl */ `
  #include <begin_vertex>
  vLakeDepth = depth;
  vLakeBed = bed;
`;

const FRAGMENT = /* glsl */ `
  float lakeDeepness = max( vLakeDepth, 0.0 );
  vec3 lakeWater = mix( lakeDeep, lakeShallow, exp( - lakeDeepness * 0.5 ) );
  // The bed shows through where the water is shallow, wet and tinged with the water's colour.
  vec3 lakeFloor = mix( vLakeBed * 0.9, lakeShallow, 0.3 );
  diffuseColor.rgb = mix( lakeWater, lakeFloor, exp( - lakeDeepness * 2.4 ) );
  // A pale line where the water laps the shore.
  float lakeEdge = smoothstep( - 0.2, 0.0, vLakeDepth ) * ( 1.0 - smoothstep( 0.0, 0.09, vLakeDepth ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, lakeLap, lakeEdge * 0.6 );
`;

/** The material of a lake's water, for a sheet made by lakeGeometry. */
export function lakeMaterial() {
  const material = reflectSky(
    new THREE.MeshLambertMaterial({ emissive: '#1d5560', emissiveIntensity: 0.22, name: 'lake water' }),
    WATER_MIRROR,
  );
  const uniforms = {
    lakeShallow: { value: new THREE.Color(TONES.shallow) },
    lakeDeep: { value: new THREE.Color(TONES.deep) },
    lakeLap: { value: new THREE.Color(TONES.lap) },
  };
  const mirror = material.onBeforeCompile;
  material.onBeforeCompile = shader => {
    mirror(shader);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float depth;\nattribute vec3 bed;\n${PARS}`)
      .replace('#include <begin_vertex>', VERTEX);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform vec3 lakeShallow;\nuniform vec3 lakeDeep;\nuniform vec3 lakeLap;\n${PARS}`,
      )
      .replace('#include <color_fragment>', FRAGMENT);
  };
  material.customProgramCacheKey = () => 'lake water';
  return material;
}

/**
 * A sheet of water at `level` over every cell of the ground's grid that has a corner under it and
 * that `covers(x, z)` at its middle. Only the cells within `reach` metres of (`x`, `z`) either way
 * are looked at. Each corner carries `depth`, the depth of the water over the ground there (less
 * than nothing where the ground stands above the water, which hides the sheet), and `bed`, the
 * ground's colour there.
 */
export function lakeGeometry(level, { x, z, reach }, covers) {
  const ground = groundColors();
  const corners = new Map();
  const [positions, depths, beds, indices] = [[], [], [], []];
  const corner = (ix, iz) => {
    const at = iz * GRID + ix;
    if (!corners.has(at)) {
      corners.set(at, depths.length);
      positions.push(AXIS[ix], level, AXIS[iz]);
      depths.push(level - heights[at]);
      beds.push(ground[at * 4], ground[at * 4 + 1], ground[at * 4 + 2]);
    }
    return corners.get(at);
  };
  const span = middle =>
    [-reach, reach].map(d => Math.max(0, Math.min(GRID - 2, Math.floor(gridCoordinate(middle + d)))));
  const [[ix0, ix1], [iz0, iz1]] = [span(x), span(z)];
  for (let iz = iz0; iz <= iz1; iz++) {
    for (let ix = ix0; ix <= ix1; ix++) {
      const at = iz * GRID + ix;
      if (Math.min(heights[at], heights[at + 1], heights[at + GRID], heights[at + GRID + 1]) >= level) continue;
      if (!covers((AXIS[ix] + AXIS[ix + 1]) / 2, (AXIS[iz] + AXIS[iz + 1]) / 2)) continue;
      const [a, b, c, d] = [corner(ix, iz), corner(ix + 1, iz), corner(ix, iz + 1), corner(ix + 1, iz + 1)];
      // Split as the ground's cells are (see heightSampler in heightfield.js).
      indices.push(a, c, b, d, b, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      positions.map((_, k) => (k % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  geometry.setAttribute('depth', new THREE.Float32BufferAttribute(depths, 1));
  geometry.setAttribute('bed', new THREE.BufferAttribute(Uint8Array.from(beds), 3, true));
  geometry.setIndex(indices);
  return geometry;
}
