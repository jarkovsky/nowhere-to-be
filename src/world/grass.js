// Grass over the meadows, drawn by the graphics card around the camera. The ground near the
// camera is split into square tiles, and every tile in view is drawn from one shared set of
// tufts, so it costs the same wherever the car is. Each tuft finds its place in the shader:
// how high the ground is there, from the same triangles as the ground, so it stands on it;
// the ground's colour, which it has at its root exactly as the ground is drawn, so that the
// ground between the blades is not seen for what it is, and which lightens to its tips; and how
// grassy the ground is, from the ground's own colouring and a mask of the roads, tracks and
// yards, where none grows. It is shorter where the grass thins out, sways and ripples in the
// wind and lies down where a car has driven through it (see trample.js). A tuft near the camera
// is two thin blades leaning apart; further off there are fewer tufts and each is one wider
// blade, and by the time the grass ends it is the colour of the ground all the way up; right by the
// camera finer tufts stand between them, so the meadow is thick there. The two
// blades draw together and the extra tufts shrink away before a tile changes over, so nothing
// pops.
//
// The blades are solid triangles rather than pictures of grass with see-through edges: the
// graphics chips in phones and tablets lose much of their speed over see-through edges.
import * as THREE from 'three';
import { createRandom } from '../core/math.js';
import { SWAY, UNDER_GRASS, WETNESS, detailMap } from './detail.js';
import { GRID, GRID_BANDS, heights } from './terrain.js';
import { TRAMPLE_PARS, trampleUniforms } from './trample.js';

/** Side of a tile, in metres. */
const TILE = 8;
/** Tufts to a square metre near the camera, and the share of them that further off tiles keep. */
const DENSITY = 13;
const FAR_SHARE = 0.36;
/** Finer tufts sown between them right by the camera, to a square metre, and how far from it they reach. */
const FINE = 12;
const CLOSE = 16;
/** Tiles with any part nearer than this have every tuft; the grass ends at FAR. */
export const NEAR = 30;
export const FAR = 72;
/** Ground less grassy than this grows a stubble too short to see, so a tile with none grassier isn't drawn. */
const SHORTEST = 0.12;
/** How much lighter than the ground's own colour the tips of the blades are near the camera. */
const TIP = 1.27;
/** The shares of its tufts the grass can be drawn with (see setGrassShare), from all of them down. */
const SHARES = [1, 0.7, 0.5];

/**
 * One tile's tufts as a geometry. `position` is where a corner lies on its tuft: x across it
 * from -1 to 1, y up it from 0 to 1 and z 1 on the tip of a tuft's second blade. `blade` is the
 * tuft's place in the tile, which way it faces and a number of its own from 0 to 1, plus 1 on the
 * tufts that only the near tiles have, or plus 2 on the fine ones. With `paired`, a tuft is two blades side by side that
 * share the corner between their feet; without, one blade.
 */
function tileGeometry(tufts, paired, keep, fine = false) {
  const corners = paired ? 5 : 3;
  const shape = paired ? [-1, 0, 0, 0, 0, 0, 1, 0, 0, -0.5, 1, 0, 0.5, 1, 1] : [-1, 0, 0, 1, 0, 0, 0, 1, 0];
  const position = new Float32Array(tufts.length * corners * 3);
  const blade = new Float32Array(tufts.length * corners * 4);
  const index = [];
  tufts.forEach(({ x, z, angle, seed }, n) => {
    const first = n * corners;
    position.set(shape, first * 3);
    for (let k = 0; k < corners; k++) blade.set([x, z, angle, seed + (fine ? 2 : n >= keep ? 1 : 0)], (first + k) * 4);
    if (paired) index.push(first, first + 1, first + 3, first + 1, first + 2, first + 4);
    else index.push(first, first + 1, first + 2);
  });
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('blade', new THREE.BufferAttribute(blade, 4));
  geometry.setIndex(index);
  return geometry;
}

const GRASS_PARS = /* glsl */ `
  uniform sampler2D grassHeights;
  uniform sampler2D grassGround;
  uniform sampler2D grassClear;
  uniform sampler2D groundDetail;
  // The runs of even cells the ground's grid is made of, along x and along z, and how many lines it has each way.
  uniform vec4 grassBandsX[ GRASS_RUNS ];
  uniform vec4 grassBandsZ[ GRASS_RUNS ];
  uniform vec2 grassLines;
  uniform vec3 grassClearArea;
  uniform float grassWiden;
  uniform float swayTime;
  uniform float wetness;
  attribute vec2 tile;
  attribute vec4 blade;
  varying vec3 vGrassColor;

  // Where a point lies on the ground's grid along one axis, and the size of the cells there.
  vec2 grassGrid( float value, vec4 bands[ GRASS_RUNS ], float lines ) {
    vec4 band = bands[ GRASS_RUNS - 1 ];
    for ( int i = 0; i < GRASS_RUNS - 1; i++ ) {
      if ( value <= bands[ i ].y ) {
        band = bands[ i ];
        break;
      }
    }
    return vec2( clamp( band.z + ( value - band.x ) / band.w, 0.0, lines - 1.0001 ), band.w );
  }
  ${TRAMPLE_PARS}
`;

const GRASS_VERTEX = /* glsl */ `
  vec2 root = tile + blade.xy;
  vec2 gridX = grassGrid( root.x, grassBandsX, grassLines.x );
  vec2 gridZ = grassGrid( root.y, grassBandsZ, grassLines.y );
  vec2 cell = floor( vec2( gridX.x, gridZ.x ) );
  vec2 f = vec2( gridX.x, gridZ.x ) - cell;
  ivec2 at = ivec2( cell );
  float h00 = texelFetch( grassHeights, at, 0 ).r;
  float h10 = texelFetch( grassHeights, at + ivec2( 1, 0 ), 0 ).r;
  float h01 = texelFetch( grassHeights, at + ivec2( 0, 1 ), 0 ).r;
  float h11 = texelFetch( grassHeights, at + ivec2( 1, 1 ), 0 ).r;
  // The same split of each cell into two triangles as the ground's, so the blade stands on it.
  float groundY = f.x + f.y <= 1.0
    ? h00 + ( h10 - h00 ) * f.x + ( h01 - h00 ) * f.y
    : h11 + ( h01 - h11 ) * ( 1.0 - f.x ) + ( h10 - h11 ) * ( 1.0 - f.y );
  vec3 slope = normalize( vec3(
    -mix( h10 - h00, h11 - h01, f.y ) / gridX.y,
    1.0,
    -mix( h01 - h00, h11 - h10, f.x ) / gridZ.y
  ) );
  vec4 ground = texture2D( grassGround, ( vec2( gridX.x, gridZ.x ) + 0.5 ) / grassLines );
  float cleared = texture2D( grassClear, ( root - grassClearArea.xy ) / grassClearArea.z ).r;
  float amount = ground.a * ( 1.0 - cleared );

  float seed = fract( blade.w );
  float extra = step( 1.0, blade.w );
  float fine = step( 2.0, blade.w );
  float dist = distance( root, cameraPosition.xz );
  // Towards the far tiles, the tufts only the near ones have shrink away, the others widen and
  // the two blades of each draw together into one.
  float thinning = smoothstep( ${NEAR - 13}.0, ${NEAR - 2}.0, dist );
  float thin = max( extra * thinning, fine * smoothstep( ${CLOSE - 10}.0, ${CLOSE}.0, dist ) );
  float fade = 1.0 - smoothstep( ${FAR - 18}.0, ${FAR}.0, dist );
  // The ground's own soft blotches (see detail.js), which the blades take on with its colour, and
  // patches where the grass is taller than in others. It is shorter where it thins out.
  vec4 detail = texture2D( groundDetail, root / 53.0 );
  // How far a tuft's second blade is its own: wholly near the camera, and not at all once the two are one.
  float second = position.z * ( 1.0 - thinning );
  float height = ( 0.3 + 0.3 * fract( seed * 7.13 ) ) * mix( 0.7, 1.35, smoothstep( 0.3, 0.75, detail.g ) );
  height *= smoothstep( 0.06, 0.48, amount ) * fade * ( 1.0 - thin );
  // It does not hold on to a bank much steeper than one in one, where the blades would stand out dark.
  height *= smoothstep( 0.62, 0.78, slope.y );
  height *= mix( 1.0, 0.55 + 0.4 * fract( seed * 9.7 ), second ) * ( 1.0 - 0.28 * fine );
  float width = 0.055 * mix( grassWiden, 1.95, thinning * ( 1.0 - extra ) ) * ( 0.75 + 0.5 * fract( seed * 3.71 ) );
  width *= step( 0.02, height ) * ( 1.0 - 0.2 * fine );

  float along = position.y;
  vec2 across = vec2( cos( blade.z ), sin( blade.z ) );
  // Each blade leans its own way, the two of a tuft apart from each other.
  float leanAngle = blade.z + 1.3 + fract( seed * 11.3 ) * 2.0 + 2.4 * second;
  vec2 lean = vec2( cos( leanAngle ), sin( leanAngle ) ) * ( 0.15 + 0.3 * fract( seed * 5.9 ) );
  // Swaying out of step with its neighbours, with slow waves rolling across the meadow.
  float phase = swayTime * 1.4 + root.x * 0.31 + root.y * 0.23;
  float wave = sin( swayTime * 0.7 - dot( root, vec2( 0.09, 0.05 ) ) );
  lean += vec2( sin( phase ), cos( phase * 0.8 ) ) * 0.1 + vec2( 0.87, 0.48 ) * ( 0.12 + 0.1 * wave );
  // The tip of each of a tuft's blades stands over the middle of its own foot.
  float side = position.x * mix( 1.0, 1.0 - thinning, along ) * width;
  vec3 rel = vec3(
    across.x * side + lean.x * height * along,
    height * along,
    across.y * side + lean.y * height * along
  );
  // Laid over where a car has driven through, or bent ahead of one pushing through.
  vec3 lay = trampled( vec3( root.x, groundY, root.y ), 0.7 );
  float fall = pow( lay.x, 0.8 ) * 1.4;
  rel.xz = rel.xz * ( 1.0 - 0.5 * fall / 1.4 ) + lay.yz * rel.y * sin( fall );
  rel.y *= cos( fall );
  vec3 grassPosition = vec3( root.x, groundY - 0.04, root.y ) + rel;

  // Far from the camera a blade is the ground's colour all the way up and lit just as the ground
  // is, so that where the grass ends there is nothing to see.
  float level = smoothstep( 16.0, ${FAR - 16}.0, dist );
  // Lit much as the ground under it is, so a meadow reads as one surface; a little of each
  // blade's own facing gives it some sparkle.
  vec3 facing = vec3( -across.y, 0.0, across.x ) * ( fract( seed * 13.7 ) - 0.5 );
  vec3 grassNormal = normalize( slope + facing * 0.7 * ( 1.0 - level ) );

  // The ground's colour as it is drawn under the grass, at the root, lightening to the tip, which
  // is a little greener or more golden than the ground round it here and there.
  vec3 own = ground.rgb * ( 1.0 + ( detail.r - 0.5 ) * 0.14 ) * ( 1.0 - 0.03 * wetness );
  float under = 1.0 - ${UNDER_GRASS.toFixed(2)} * ground.a;
  float hue = fract( seed * 5.31 );
  vec3 tint = hue < 0.3 ? vec3( 0.9, 1.0, 0.84 ) : hue < 0.62 ? vec3( 1.06, 1.0, 0.86 ) : vec3( 1.0 );
  vec3 tip = mix( tint * ${TIP.toFixed(2)}, vec3( under ), level );
  vec3 color = own * mix( vec3( under ), tip, along );
  // Where the ground is snow (only the winter's has grass on it) the blades are frosted, a little
  // bluer than the snow round them so the tufts show.
  float snowy = smoothstep( 0.3, 0.5, min( ground.r, ground.b ) );
  vec3 frosted = vec3( 0.8, 0.9, 1.06 ) * ( 0.92 + 0.16 * fract( seed * 3.3 ) );
  vec3 frost = own * mix( vec3( under ), frosted, along * ( 1.0 - level ) );
  vGrassColor = mix( color, frost, snowy );
`;

/** How wide the blades are drawn, in every stretch of grass: wider when fewer tufts are (see setGrassShare). */
const WIDEN = { value: 1 };
let share = 0;

/**
 * Draws the grass with fewer of its tufts, each a little wider, or with all of them again: `step`
 * is 0 for all, and each step up leaves more out. For when frames are slow: what the grass
 * costs is its corners, so drawing the picture smaller does nothing for it.
 */
export function setGrassShare(step) {
  share = Math.max(0, Math.min(SHARES.length - 1, step));
  WIDEN.value = 1 / Math.sqrt(SHARES[share]);
}

/** The grass's material: three's cheap Lambert lighting, with the blades placed as above. */
function grassMaterial(uniforms, runs) {
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, name: 'grass blades' });
  material.defines = { GRASS_RUNS: runs };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms, trampleUniforms(), {
      swayTime: SWAY.time,
      groundDetail: detailMap(),
      grassWiden: WIDEN,
      wetness: WETNESS,
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${GRASS_PARS}`)
      .replace('#include <beginnormal_vertex>', `${GRASS_VERTEX}\nvec3 objectNormal = grassNormal;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = grassPosition;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGrassColor;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vGrassColor;')
      // Both sides of a blade are lit alike, by its own normal rather than one turned away.
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal = normalize( vNormal );\nnonPerturbedNormal = normal;',
      );
  };
  return material;
}

/** The world's own grid, for the grass that stands on it. */
const WORLD = { columns: GRID, rows: GRID, bandsX: GRID_BANDS, bandsZ: GRID_BANDS, heights };

/** The runs of even cells that grid lines at `lines` come in, as GRID_BANDS has the world's. */
export function gridRuns(lines) {
  const runs = [];
  for (let i = 0; i + 1 < lines.length; i++) {
    const size = lines[i + 1] - lines[i];
    const run = runs.at(-1);
    if (run && Math.abs(run.size - size) < 1e-6) run.to = lines[i + 1];
    else runs.push({ from: lines[i], to: lines[i + 1], start: i, size });
  }
  return runs;
}

/**
 * A grid's heights as a float texture, one texel to a grid point, made once and shared by every stretch of grass on
 * it. It is forgotten with the heights, for a grid that is let go of before its grass is all there.
 */
const heightMaps = new WeakMap();
function heightTexture({ heights, columns, rows }) {
  if (!heightMaps.has(heights)) {
    const map = new THREE.DataTexture(heights, columns, rows, THREE.RedFormat, THREE.FloatType);
    map.needsUpdate = true;
    heightMaps.set(heights, map);
  }
  return heightMaps.get(heights);
}

/**
 * The grass. `ground` is the ground's colour at each grid point as an RGBA texture (with how
 * grassy it is in A, from 0 to 1) and `colors` its bytes; `clear` the mask of where nothing
 * grows, a texture covering the square `area` (x0, z0, size) with its bytes in `clearBytes`. It
 * stands on the world's own grid, or on `grid`, another one with so many `columns` and `rows`, the
 * runs of its lines each way as `bandsX` and `bandsZ` (see gridRuns) and its `heights`. `fine` is
 * false where the fine tufts right by the camera aren't worth what they cost: between houses, where there is
 * more to draw than grass.
 */
export const createGrass = options => runToEnd(grassSlices(options));

/** The same, a slice at a time (see core/slices.js). */
export function* grassSlices({ ground, colors, clear, clearBytes, area, grid = WORLD, fine = true }) {
  const { columns, rows, bandsX, bandsZ, heights } = grid;
  const runs = Math.max(bandsX.length, bandsZ.length);
  const asVectors = bands =>
    Array.from({ length: runs }, (_, k) => bands[Math.min(k, bands.length - 1)]).map(
      b => new THREE.Vector4(b.from, b.to, b.start, b.size),
    );
  /** Where a value lies along the lines of `bands`, no further on than `most`. */
  const along = (value, bands, most) => {
    const band = bands.find(b => value <= b.to) ?? bands.at(-1);
    return Math.min(most, Math.max(0, band.start + (value - band.from) / band.size));
  };
  const random = createRandom(4423);
  const sow = density =>
    Array.from({ length: density * TILE * TILE }, () => ({
      x: random() * TILE,
      z: random() * TILE,
      angle: random() * Math.PI * 2,
      seed: random() * 0.999,
    }));
  const blades = sow(DENSITY);
  const keep = Math.round(blades.length * FAR_SHARE);
  const uniforms = {
    grassHeights: { value: heightTexture(grid) },
    grassGround: { value: ground },
    grassClear: { value: clear },
    grassBandsX: { value: asVectors(bandsX) },
    grassBandsZ: { value: asVectors(bandsZ) },
    grassLines: { value: new THREE.Vector2(columns, rows) },
    grassClearArea: { value: new THREE.Vector3(area.x0, area.z0, area.size) },
  };
  const material = grassMaterial(uniforms, runs);

  // Which tiles have any grass to see, and the ball round each one's ground and blades, so the
  // camera's view can be checked for each and tiles with none are never drawn.
  const across = Math.ceil(area.size / TILE);
  const grassy = new Uint8Array(across * across);
  const middles = new Float32Array(across * across);
  const radii = new Float32Array(across * across);
  const clearSize = Math.sqrt(clearBytes.length);
  // The nearest grid line to every other metre across the area, each way, and the mask's texel there.
  const STEP = 2;
  const spots = Math.floor(area.size / STEP) + 1;
  const linesFrom = (start, bands, count) =>
    Int32Array.from({ length: spots }, (_, k) =>
      Math.round(along(start + Math.min(k * STEP, area.size - 0.01), bands, count - 1)),
    );
  const [linesX, linesZ] = [linesFrom(area.x0, bandsX, columns), linesFrom(area.z0, bandsZ, rows)];
  const texel = Int32Array.from({ length: spots }, (_, k) =>
    Math.min(clearSize - 1, Math.floor((Math.min(k * STEP, area.size - 0.01) / area.size) * clearSize)),
  );
  const per = TILE / STEP;
  for (let tz = 0; tz < across; tz++) {
    if (tz % 4 === 0) yield 'grass';
    for (let tx = 0; tx < across; tx++) {
      let [most, low, high] = [0, Infinity, -Infinity];
      for (let k = tz * per; k <= Math.min(spots - 1, (tz + 1) * per); k++) {
        for (let j = tx * per; j <= Math.min(spots - 1, (tx + 1) * per); j++) {
          const grass =
            colors[(linesZ[k] * columns + linesX[j]) * 4 + 3] * (255 - clearBytes[texel[k] * clearSize + texel[j]]);
          if (grass > most) most = grass;
          const y = heights[linesZ[k] * columns + linesX[j]];
          if (y < low) low = y;
          if (y > high) high = y;
        }
      }
      grassy[tz * across + tx] = most > SHORTEST * 255 * 255 ? 1 : 0;
      middles[tz * across + tx] = (low + high) / 2;
      // A little over, for the blades and for the ground between the points looked at.
      radii[tz * across + tx] = Math.hypot(TILE * 0.71, (high - low) / 2 + 1);
    }
  }

  const reach = Math.ceil(FAR / TILE) + 1;
  const capacity = (reach * 2 + 1) ** 2;
  yield 'grass';
  const lods = [
    tileGeometry(blades, true, keep),
    tileGeometry(blades.slice(0, keep), false, keep),
    tileGeometry(sow(FINE), true, 0, true),
  ].map(geometry => {
    const tiles = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 2), 2);
    tiles.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('tile', tiles);
    geometry.instanceCount = 0;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'grass';
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    return mesh;
  });
  const group = new THREE.Group();
  group.name = 'grass';
  group.add(...lods);

  const frustum = new THREE.Frustum();
  const viewProjection = new THREE.Matrix4();
  const sphere = new THREE.Sphere();
  const counts = [0, 0, 0];
  const arrays = lods.map(mesh => mesh.geometry.attributes.tile.array);
  // The tufts are in no order, so drawing the first of them thins the grass evenly (see setGrassShare).
  const whole = lods.map(mesh => mesh.geometry.index.count);
  let drawn = 0;
  let changed = false;
  /** Adds the tile at (x0, z0) to those drawn with the tufts of `lods[lod]`. */
  const draw = (lod, x0, z0) => {
    const n = counts[lod]++;
    const array = arrays[lod];
    if (array[n * 2] === x0 && array[n * 2 + 1] === z0) return;
    array[n * 2] = x0;
    array[n * 2 + 1] = z0;
    changed = true;
  };

  return {
    group,
    /** The grid's heights on the graphics card, to be let go of with a grid that comes and goes. */
    heightMap: heightTexture(grid),
    getState: () => ({ near: lods[0].geometry.instanceCount, far: lods[1].geometry.instanceCount }),
    /** How grassy the ground is at (x, z), from 0 to 1, as the shader works it out. */
    amountAt(x, z) {
      if (x < area.x0 || z < area.z0 || x > area.x0 + area.size || z > area.z0 + area.size) return 0;
      const [gx, gz] = [along(x, bandsX, columns - 1.0001), along(z, bandsZ, rows - 1.0001)];
      const [ix, iz] = [Math.floor(gx), Math.floor(gz)];
      const [u, v] = [gx - ix, gz - iz];
      const alpha = (i, j) => colors[((iz + j) * columns + ix + i) * 4 + 3] / 255;
      const ground =
        (alpha(0, 0) * (1 - u) + alpha(1, 0) * u) * (1 - v) + (alpha(0, 1) * (1 - u) + alpha(1, 1) * u) * v;
      // The mask between its four nearest texels, as the graphics card filters it.
      const tx = ((x - area.x0) / area.size) * clearSize - 0.5;
      const tz = ((z - area.z0) / area.size) * clearSize - 0.5;
      const [cx, cz] = [Math.floor(tx), Math.floor(tz)];
      const [p, q] = [tx - cx, tz - cz];
      const mask = (i, j) => {
        const [mx, mz] = [Math.min(clearSize - 1, Math.max(0, cx + i)), Math.min(clearSize - 1, Math.max(0, cz + j))];
        return clearBytes[mz * clearSize + mx] / 255;
      };
      const cleared = (mask(0, 0) * (1 - p) + mask(1, 0) * p) * (1 - q) + (mask(0, 1) * (1 - p) + mask(1, 1) * p) * q;
      return ground * (1 - cleared);
    },
    /** Calls `visit(x, z, half)` for the middle of every tile with any grass, and half its side. */
    eachTile(visit) {
      for (let tz = 0; tz < across; tz++) {
        for (let tx = 0; tx < across; tx++) {
          if (grassy[tz * across + tx]) visit(area.x0 + (tx + 0.5) * TILE, area.z0 + (tz + 0.5) * TILE, TILE / 2);
        }
      }
    },
    /** Picks the tiles in view of `camera` and which of them are near. */
    update(camera) {
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(
        viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      );
      const eye = camera.position;
      const cx = Math.floor((eye.x - area.x0) / TILE);
      const cz = Math.floor((eye.z - area.z0) / TILE);
      counts.fill(0);
      changed = false;
      for (let tz = Math.max(0, cz - reach); tz <= Math.min(across - 1, cz + reach); tz++) {
        for (let tx = Math.max(0, cx - reach); tx <= Math.min(across - 1, cx + reach); tx++) {
          if (!grassy[tz * across + tx]) continue;
          const x0 = area.x0 + tx * TILE;
          const z0 = area.z0 + tz * TILE;
          const dx = Math.max(0, x0 - eye.x, eye.x - x0 - TILE);
          const dz = Math.max(0, z0 - eye.z, eye.z - z0 - TILE);
          const distance = Math.sqrt(dx * dx + dz * dz);
          if (distance > FAR) continue;
          sphere.center.set(x0 + TILE / 2, middles[tz * across + tx], z0 + TILE / 2);
          sphere.radius = radii[tz * across + tx];
          if (!frustum.intersectsSphere(sphere)) continue;
          draw(distance < NEAR ? 0 : 1, x0, z0);
          if (fine && distance < CLOSE) draw(2, x0, z0);
        }
      }
      if (drawn !== share) {
        drawn = share;
        // The near tiles lose the tufts that only they have first, so the far ones keep theirs.
        const kept = [Math.max(SHARES[share], FAR_SHARE), Math.min(1, SHARES[share] / FAR_SHARE), share ? 0 : 1];
        lods.forEach((mesh, lod) => mesh.geometry.setDrawRange(0, Math.round((whole[lod] * kept[lod]) / 6) * 6));
      }
      lods.forEach((mesh, lod) => {
        const geometry = mesh.geometry;
        if (geometry.instanceCount !== counts[lod]) changed = true;
        geometry.instanceCount = counts[lod];
        mesh.visible = counts[lod] > 0;
      });
      if (changed) {
        for (const [lod, mesh] of lods.entries()) {
          const tiles = mesh.geometry.attributes.tile;
          tiles.clearUpdateRanges();
          tiles.addUpdateRange(0, counts[lod] * 2);
          tiles.needsUpdate = true;
        }
      }
    },
  };
}
