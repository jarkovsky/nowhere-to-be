// The sea where it meets the beach (see BEACH in layout.js): low waves that roll in one after another,
// turn over into a line of foam and run up the sand as a thin sheet, which draws back again; clear
// shallows, pale over the sand and greener as they deepen, until they are the open sea's own colour;
// and the still water of the pool the tide has left. It is one ribbon laid along the shore over the
// flat sea, and everything that moves on it is worked out where it is drawn, from the time alone.
import * as THREE from 'three';
import { smoothstep } from '../core/math.js';
import { BEACH, SEA } from './layout.js';
import { detailMap } from './detail.js';
import { pulled } from './dots.js';
import { WATER_MIRROR, reflectSky } from './reflection.js';
import { terrainHeight } from './terrain.js';

/** How far in from the waterline each line of the ribbon's points lies: closest together where the waves turn over. */
const LINES = [
  15, 11.5, 8.5, 6, 4, 2, 0, -2, -4, -6, -8, -10, -12, -14, -16.5, -19, -21.5, -24, -27, -30, -34, -39, -45, -52, -60,
  -70, -84,
];
/** How far apart the ribbon's points are along the shore, and those over the pool. */
const EVERY = 5;
const POOL_EVERY = 2.4;

/** The colours of the water: over the wet sand, in the shallows, and out at sea (as the sea's own, see buildSea). */
const COLORS = { sand: '#a3916d', shallow: '#7cc4b6', deep: '#3f8ea6', foam: '#f2f5ef' };

const PARS = /* glsl */ `
  uniform float surfTime;
  varying vec4 vSurf;
  // How far on the wave is at a point: 0 as its crest passes, rising to 1 as the next one comes.
  float surfPhase( float inland, float along ) {
    float wander = 3.6 * sin( along * 0.023 ) + 2.2 * sin( along * 0.061 + 1.3 );
    return fract( ( surfTime * 2.1 - inland + wander ) / 15.0 );
  }
`;

const VERTEX = /* glsl */ `
  #include <begin_vertex>
  vSurf = surf;
  {
    // Low and broad out at sea, steepest where it turns over, and gone by the water's edge.
    float phase = surfPhase( surf.x, surf.y );
    float crest = pow( 1.0 - phase, 3.0 ) + pow( phase, 9.0 );
    float swell = mix( 0.1, 0.34, smoothstep( -44.0, -17.0, surf.x ) ) * ( 1.0 - smoothstep( -13.0, 0.0, surf.x ) );
    float level = ${SEA.level.toFixed(2)} + 0.04 + ( 1.0 - surf.w ) * swell * crest;
    transformed.y = max( level, transformed.y );
  }
`;

const FRAGMENT = /* glsl */ `
  #include <color_fragment>
  {
    float inland = vSurf.x;
    float along = vSurf.y;
    float depth = vSurf.z;
    float still = vSurf.w;
    // Two sizes of the same pattern laid over each other, so that it is never seen to repeat along the shore.
    float lace = 0.62 * texture2D( groundDetail, vec2( inland, along ) * 0.11 + vec2( surfTime * 0.012, 0.0 ) ).r
      + 0.38 * texture2D( groundDetail, vec2( along, inland ) * 0.037 ).r;
    float fine = texture2D( groundDetail, vec2( along, inland ) * 0.31 ).g;
    vec3 water = mix( surfSand, surfShallow, smoothstep( 0.02, 0.62, depth ) );
    water = mix( water, surfDeep, smoothstep( 0.6, 2.4, depth ) );
    // The pool: no waves, only a faint cat's-paw, and an edge as soft as the sand is flat. The sea
    // turns into it on the way up its mouth.
    float lying = smoothstep( -0.12, -0.06, depth );
    float ripple = 0.03 * sin( along * 1.3 + inland * 2.1 + surfTime * 0.9 ) * sin( inland * 0.9 - surfTime * 0.6 );
    vec3 quiet = mix( surfSand, surfShallow, 0.72 * smoothstep( 0.0, 0.36, depth ) ) + ripple;
    water = mix( water, quiet, smoothstep( 1.0, 12.0, inland ) );

    // The wave: darker down its face as it comes, foam along its crest where it turns over, and
    // torn foam left behind it.
    float phase = surfPhase( inland, along );
    float turning = smoothstep( -25.0, -15.0, inland ) * ( 1.0 - smoothstep( -4.0, 1.0, inland ) );
    float lively = smoothstep( 0.25, 0.6, 0.5 + 0.5 * sin( along * 0.045 + surfTime * 0.05 ) );
    float face = smoothstep( 0.82, 0.97, phase );
    water *= 1.0 - 0.2 * face * smoothstep( -50.0, -20.0, inland );
    float foam = turning * smoothstep( 0.9, 0.97, phase ) * ( 0.55 + 0.45 * lively );
    float torn = turning * ( 1.0 - smoothstep( 0.0, 0.5, phase ) );
    foam = max( foam, torn * smoothstep( 0.42, 0.62, lace + 0.24 * ( 1.0 - phase ) + 0.1 * lively - 0.12 ) );

    // The sheet each wave sends up the sand: quickly up, slowly back, with a thin line of foam along
    // its edge that is left behind and fades as it goes.
    float beat = surfPhase( -7.0, along );
    float up = smoothstep( 0.0, 0.36, beat ) * ( 1.0 - smoothstep( 0.4, 1.0, beat ) );
    float reach = 0.6 + ( 5.2 + 2.6 * sin( along * 0.037 + 2.0 ) ) * up + 0.9 * sin( along * 0.21 ) * up + 0.7 * ( fine - 0.5 );
    float inside = reach - inland;
    float sheet = smoothstep( 0.0, 0.25, inside );
    float edge = sheet * ( 1.0 - smoothstep( 0.25, 0.95, inside ) );
    foam = max( foam, edge * ( 0.5 + 0.5 * smoothstep( 0.0, 0.3, up ) ) );
    foam = max( foam, sheet * ( 1.0 - smoothstep( 0.8, 4.5, inside ) ) * smoothstep( 0.55, 0.72, lace ) * 0.7 );
    // Where the sheet has just been, the sand still shines.
    float wet = ( 1.0 - sheet ) * ( 1.0 - smoothstep( reach, 8.5, inland ) ) * smoothstep( 0.36, 0.5, beat ) * ( 1.0 - smoothstep( 0.8, 1.0, beat ) );

    float cover = mix( 0.62, 1.0, smoothstep( -0.1, 0.35, depth ) );
    // Where the pool runs out to the sea there is always water, whether or not a wave has just come up,
    // and there is never any on the seals' bank, which stands out of it.
    float seen = max( max( sheet, lying ) * max( max( cover, foam ), smoothstep( 1.0, 12.0, inland ) ), wet * 0.28 );
    seen *= max( lying, smoothstep( -34.0, -16.0, inland ) );
    // Out to sea it eases into the open water, as it does at either end of the beach.
    seen *= smoothstep( -82.0, -46.0, inland );
    seen *= smoothstep( ${(BEACH.north + 2).toFixed(1)}, ${(BEACH.north + 16).toFixed(1)}, along );
    seen *= 1.0 - smoothstep( ${(BEACH.south - 12).toFixed(1)}, ${(BEACH.south - 1).toFixed(1)}, along );

    diffuseColor.rgb = mix( mix( water, surfFoam, clamp( foam, 0.0, 0.92 ) ), quiet, still );
    diffuseColor.a = mix( seen, lying, still );
    if ( diffuseColor.a < 0.01 ) discard;
  }
`;

/** The ribbon's points and triangles: each point's place inland and along the shore, the depth there, and whether it is still water. */
function surfGeometry() {
  const positions = [];
  const surf = [];
  const indices = [];
  const rows = Math.ceil((BEACH.south + 2 - BEACH.north) / EVERY);
  for (let i = 0; i <= rows; i++) {
    const z = BEACH.north + i * EVERY;
    for (const d of LINES) {
      const { x } = BEACH.onShore(z, d);
      const bed = terrainHeight(x, z);
      positions.push(x, bed + 0.05, z);
      surf.push(d, z, SEA.level - bed, 0);
    }
  }
  const across = LINES.length;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j + 1 < across; j++) {
      const a = i * across + j;
      indices.push(a, a + across, a + 1, a + 1, a + across, a + across + 1);
    }
  }
  // Over the pool, a grid of its own wherever the sand dips to the water, from where the ribbon ends.
  const { pool } = BEACH;
  const [z0, columns] = [pool.from - 20, Math.ceil(39 / POOL_EVERY)];
  const poolRows = Math.ceil((pool.to - pool.from + 40) / POOL_EVERY);
  const first = positions.length / 3;
  for (let i = 0; i <= poolRows; i++) {
    const z = z0 + i * POOL_EVERY;
    for (let j = 0; j <= columns; j++) {
      const d = LINES[0] + j * POOL_EVERY;
      const { x } = BEACH.onShore(z, d);
      const depth = SEA.level - terrainHeight(x, z);
      positions.push(x, SEA.level + 0.035, z);
      surf.push(d, z, depth, 1);
    }
  }
  for (let i = 0; i < poolRows; i++) {
    for (let j = 0; j < columns; j++) {
      const a = first + i * (columns + 1) + j;
      const cell = [a, a + 1, a + columns + 1, a + columns + 2];
      if (cell.every(k => surf[k * 4 + 2] < 0)) continue;
      const [p, q, r, s] = cell;
      indices.push(p, q, r, q, s, r);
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
  geometry.setAttribute('surf', new THREE.Float32BufferAttribute(surf, 4));
  geometry.setIndex(indices);
  return geometry;
}

const time = { value: 0 };

/** How far up the sand the last wave's sheet has run at `along` the shore just now, as the water itself is drawn (see FRAGMENT). */
export function surfReach(along) {
  const wander = 3.6 * Math.sin(along * 0.023) + 2.2 * Math.sin(along * 0.061 + 1.3);
  const beat = ((time.value * 2.1 + 7 + wander) / 15) % 1;
  const up = smoothstep(beat, 0, 0.36) * (1 - smoothstep(beat, 0.4, 1));
  return 0.6 + (5.2 + 2.6 * Math.sin(along * 0.037 + 2)) * up + 0.9 * Math.sin(along * 0.21) * up;
}

/** The surf along the beach: its `mesh`, and `update(dt)`, which rolls the waves on. */
export function createSurf() {
  const color = name => ({ value: new THREE.Color(COLORS[name]) });
  const uniforms = {
    surfTime: time,
    groundDetail: detailMap(),
    surfSand: color('sand'),
    surfShallow: color('shallow'),
    surfDeep: color('deep'),
    surfFoam: color('foam'),
  };
  // Lit, and mirroring the sky, just as the open sea is, so there is no telling where it ends.
  const material = reflectSky(
    pulled(
      new THREE.MeshLambertMaterial({
        emissive: '#1d5560',
        emissiveIntensity: 0.22,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
        name: 'surf',
      }),
    ),
    WATER_MIRROR,
  );
  const mirror = material.onBeforeCompile;
  material.onBeforeCompile = shader => {
    mirror(shader);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 surf;\n${PARS}`)
      .replace('#include <begin_vertex>', VERTEX);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform sampler2D groundDetail;\nuniform vec3 surfSand;\nuniform vec3 surfShallow;\nuniform vec3 surfDeep;\nuniform vec3 surfFoam;\n${PARS}`,
      )
      .replace('#include <color_fragment>', FRAGMENT);
  };
  material.customProgramCacheKey = () => 'surf';
  const mesh = new THREE.Mesh(surfGeometry(), material);
  mesh.name = 'surf';
  mesh.receiveShadow = true;
  return {
    mesh,
    update(dt) {
      time.value += dt;
    },
  };
}
