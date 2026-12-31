// The stalks of a standing crop, drawn one by one near the camera. Further off a crop is one
// surface with the grain drawn on it (see standingCrop in landmarks/fields.js); close by, that
// surface sinks down to be the shade among the stalks, and the top of the crop is the stalks
// themselves: sheaves of a few stalks each, sown in the crop's rows, every stalk a thin strip with
// an ear on it that turns to face the camera. So where a car drives in, it is stalks that give
// way: they lean over ahead of its front, go under it, and lie behind it the way it went, flat
// in the wheel tracks and thatched between them, while those it brushed past along its sides
// swing back up and sway before they settle (see trample.js).
//
// They are drawn the way the meadows' grass is (see grass.js): the plot is split into tiles,
// each tile in view is drawn from one shared set of sheaves, and each sheaf finds its place in
// the shader: how high the ground and the crop are there and how ripe it is, from a small
// texture of the plot; whether it still stands, by how far the machine cutting the plot has got;
// and how it bends, from the wind and from the cars. Nothing is worked out per stalk outside
// the graphics card, so a crop costs by the tiles in view, however big its field is.
//
// The stalks are solid triangles rather than pictures with see-through edges, as the grass is.
import * as THREE from 'three';
import { createRandom } from '../core/math.js';
import { SWAY, detailMap } from './detail.js';
import { pulled } from './dots.js';
import { TRAMPLE_PARS, trampleUniforms } from './trample.js';

/**
 * How long a tile is along the rows, in metres; across them it is a whole number of rows, about
 * as wide. Small, so that few sheaves are drawn outside the view or further off than they show.
 */
const TILE = 2.4;
/** How far apart the points are at which a plot's ground, height and ripeness are kept. */
const LATTICE = 1;
/**
 * Tiles `tile` metres long with any part nearer the camera than `near` have every sheaf; further
 * off they keep `share` of them, each of fewer and plainer stalks, out to `far`, where the stalks
 * end. Between the two of `sink`, the crop's surface rises from the shade among the stalks to the
 * top of the crop.
 */
export const STALKS = { tile: TILE, near: 13, far: 34, share: 0.5, sink: [14, 27] };
/**
 * How far in front of where they are the stalks are drawn, the way three.js counts it: further
 * than the stubble under them (see fieldMesh in landmarks/fields.js), which would else show
 * through those lying on it.
 */
const IN_FRONT = -4;
/** How much lower than the top of the crop its surface lies where the stalks are drawn, as a share of its height. */
export const SUNK = 0.42;

/**
 * One tile's sheaves as a geometry, for a crop in rows `row` apart: `stand.sheaf` says how they
 * are sown and what a sheaf is like. A corner's `position` is where it lies on its stalk: x how
 * far out from the middle of it, in metres, y how far up it from 0 at the foot to 1 at the tip,
 * and z how tall the stalk is as a share of its sheaf. `stem` is where the stalk's foot is in the
 * sheaf (x, z) and how far its tip leans out as a share of its height (x, z); `sheaf` is where
 * the sheaf is in the tile (x, z), a number of its own from 0 to 1, and its rank from 0 to 1: a
 * tile far from the camera has only those ranked below `keep`, each of the first `stalks` of its
 * stalks, without their leaves and drawn more plainly. What it leaves out of a sheaf it keeps has
 * a rank over 1 in the near tile, so that goes as the sheaves left out do before a tile changes over.
 */
function tileGeometry(stand, row, keep = 1, stalks = Infinity) {
  const { sheaf } = stand;
  const random = createRandom(7919);
  const rows = Math.max(1, Math.round(TILE / row));
  const lines = Math.max(1, Math.round(row / sheaf.line));
  const along = Math.round(TILE / sheaf.apart);
  const position = [];
  const stem = [];
  const place = [];
  const color = [];
  const index = [];
  const { foot, neck, ear, dusk, tip, leaf } = Object.fromEntries(
    Object.entries(sheaf.colors).map(([name, hex]) => [name, new THREE.Color(hex)]),
  );
  /** Adds the corners [x, t, colour] of one stalk or leaf, and its triangles as corners of those. */
  const add = (corners, triangles, share, at, own) => {
    const first = position.length / 3;
    for (const [x, t, tint] of corners) {
      position.push(x, t, share);
      stem.push(...own);
      place.push(...at);
      color.push(tint.r, tint.g, tint.b);
    }
    for (const corner of triangles) index.push(first + corner);
  };
  const [length, wide] = sheaf.ear ?? [0, 0];
  // Where the ear begins, as a share of the way up a stalk as tall as the crop.
  const necked = 1 - length / stand.height;
  for (let r = 0; r < rows; r++) {
    for (let l = 0; l < lines; l++) {
      // The lines of a row stand either side of its middle, where the top of the crop is highest.
      const across = (r + (l + 0.5) / lines) * row;
      for (let n = 0; n < along; n++) {
        // Every number is drawn whether the sheaf is kept or not, so a far tile's sheaves are the near one's.
        const x = across + (random() - 0.5) * sheaf.line * 0.55;
        const z = (n + 0.15 + random() * 0.7) * (TILE / along);
        const seed = random() * 0.999;
        // Ranked so that any share of them, taken from the lowest up, is spread evenly along the line.
        const rank = (n * 0.618034 + (r * lines + l) * 0.377) % 1;
        const turn = random() * Math.PI * 2;
        const members = Array.from({ length: sheaf.stalks }, (_, k) => {
          const angle = turn + (k * Math.PI * 2) / sheaf.stalks + (random() - 0.5) * 0.9;
          const out = 0.015 + random() * sheaf.spread;
          const lean = sheaf.lean[0] + random() * (sheaf.lean[1] - sheaf.lean[0]);
          const share = k === 0 ? 1 : 0.8 + random() * 0.18;
          return { angle, out, lean, share };
        });
        const leaves = Array.from({ length: sheaf.leaves }, () => ({
          angle: random() * Math.PI * 2,
          lean: 0.5 + random() * 0.5,
          share: 0.42 + random() * 0.22,
        }));
        if (rank >= keep) continue;
        const plain = stalks <= sheaf.far;
        for (const [k, { angle, out, lean, share }] of members.slice(0, stalks).entries()) {
          const at = [x, z, seed, k < sheaf.far ? rank : rank + 1];
          const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
          const own = [cos * out, sin * out, cos * lean, sin * lean];
          const w = sheaf.width;
          if (!length) {
            // A blade of grass: one long triangle.
            add(
              [
                [-w, 0, foot],
                [w, 0, foot],
                [0, 1, tip],
              ],
              [0, 1, 2],
              share,
              at,
              own,
            );
            continue;
          }
          const top = necked + (1 - necked) * 0.36;
          if (plain) {
            // From far off: the stalk a sliver up to where its ear is widest, and the ear a point on it.
            add(
              [
                [-w, 0, foot],
                [w, 0, foot],
                [0, top, neck],
                [-wide, top, ear],
                [wide, top, dusk],
                [0, 1, tip],
              ],
              [0, 1, 2, 3, 4, 5],
              share,
              at,
              own,
            );
            continue;
          }
          // A stalk, thinner towards its neck, and the ear on it: widest a third of the way along,
          // one side of it lighter than the other, as a round ear is in the light.
          add(
            [
              [-w, 0, foot],
              [w, 0, foot],
              [-w * 0.55, necked, neck],
              [w * 0.55, necked, neck],
              [0, necked - 0.01, ear],
              [-wide, top, ear],
              [0, 1, tip],
              [0, necked - 0.01, dusk],
              [wide, top, dusk],
              [0, 1, dusk],
            ],
            [0, 1, 3, 0, 3, 2, 4, 5, 6, 7, 9, 8],
            share,
            at,
            own,
          );
        }
        if (plain) continue;
        const at = [x, z, seed, rank + 1];
        for (const { angle, lean, share } of leaves) {
          const own = [0, 0, Math.cos(angle) * lean, Math.sin(angle) * lean];
          add(
            [
              [-sheaf.width * 1.5, 0.1, foot],
              [sheaf.width * 1.5, 0.1, foot],
              [0, 1, leaf],
            ],
            [0, 1, 2],
            share,
            at,
            own,
          );
        }
      }
    }
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('stem', new THREE.Float32BufferAttribute(stem, 4));
  geometry.setAttribute('sheaf', new THREE.Float32BufferAttribute(place, 4));
  geometry.setAttribute('hue', new THREE.Float32BufferAttribute(color, 3));
  geometry.setIndex(index);
  return { geometry, width: rows * row };
}

/** The tiles' geometries, made once for each kind of crop and width of row: [near, far] and how wide a tile is. */
const tiles = new Map();
function tilesFor(stand, row) {
  const key = `${stand.name}|${row.toFixed(4)}`;
  if (!tiles.has(key)) {
    const near = tileGeometry(stand, row);
    const far = tileGeometry(stand, row, STALKS.share, stand.sheaf.far);
    tiles.set(key, { shapes: [near.geometry, far.geometry], width: near.width });
  }
  return tiles.get(key);
}

const STALK_PARS = /* glsl */ `
  uniform sampler2D stalkField;
  uniform sampler2D groundDetail;
  // The lattice the plot's ground is kept at: where it starts in the plot's frame, and its step.
  uniform vec3 stalkLattice;
  // The plot's frame in the world: where its ( 0, 0 ) is, and a metre across its rows and along them.
  uniform vec2 stalkOrigin;
  uniform vec2 stalkAcross;
  uniform vec2 stalkAlong;
  // The plot ( x0, z0, x1, z1 ); the lanes it is cut in ( width, length, which way the first runs, how many ); how far it is cut.
  uniform vec4 stalkPlot;
  uniform vec4 stalkLanes;
  uniform float stalkCut;
  // The radius of the plot's corners, how far the tallest ear of a sheaf stands above the crop, how
  // much further some do, and how far up a stalk its ear begins.
  uniform vec4 stalkStand;
  // How much paler and deeper the crop is where it is riper and less ripe, and the colour of its straw where it lies.
  uniform vec3 stalkPale;
  uniform vec3 stalkDeep;
  uniform vec3 stalkLaid;
  uniform float swayTime;
  attribute vec2 tile;
  attribute vec4 sheaf;
  attribute vec4 stem;
  attribute vec3 hue;
  varying vec3 vStalkColor;
  ${TRAMPLE_PARS}
`;

const STALK_VERTEX = /* glsl */ `
  vec2 at = tile + sheaf.xy;
  // Each sheaf's own number, different in every tile.
  float seed = fract( sheaf.z + dot( tile, vec2( 0.1731, 0.2917 ) ) );
  // A number of each stalk's own.
  float own = fract( seed * 13.7 + stem.z * 31.0 + stem.w * 17.0 );
  // The ground, the top of the crop and how ripe it is here, between the four nearest points of the lattice.
  vec2 point = ( at - stalkLattice.xy ) / stalkLattice.z;
  ivec2 cell = clamp( ivec2( floor( point ) ), ivec2( 0 ), textureSize( stalkField, 0 ) - 2 );
  vec2 part = clamp( point - vec2( cell ), 0.0, 1.0 );
  vec4 field = mix(
    mix( texelFetch( stalkField, cell, 0 ), texelFetch( stalkField, cell + ivec2( 1, 0 ), 0 ), part.x ),
    mix( texelFetch( stalkField, cell + ivec2( 0, 1 ), 0 ), texelFetch( stalkField, cell + ivec2( 1, 1 ), 0 ), part.x ),
    part.y
  );
  vec2 spot = stalkOrigin + stalkAcross * at.x + stalkAlong * at.y;
  vec3 root = vec3( spot.x, field.r, spot.y );

  // Whether it stands: inside the plot, whose corners are rounded, and not cut yet. A sheaf
  // shrinks away as the cutter comes to it.
  vec2 inner = clamp( at, stalkPlot.xy + stalkStand.x, stalkPlot.zw - stalkStand.x );
  vec2 outward = at - inner;
  float beyond = length( outward );
  float edge = stalkStand.x - beyond;
  outward = beyond > 0.0 ? outward / beyond : vec2( 0.0 );
  float lane = clamp( floor( ( at.x - stalkPlot.x ) / stalkLanes.x ), 0.0, stalkLanes.w - 1.0 );
  float way = mod( lane, 2.0 ) < 0.5 ? stalkLanes.z : -stalkLanes.z;
  float along = lane * stalkLanes.y + ( way > 0.0 ? at.y - stalkPlot.y : stalkPlot.w - at.y );
  float size = step( 0.0, edge ) * smoothstep( stalkCut, stalkCut + 0.35, along );
  // The sheaves that only the tiles near the camera have shrink away before a tile changes
  // over, all of them do where the stalks end, and none stands right in front of the camera.
  float dist = distance( root, cameraPosition );
  size *= 1.0 - step( ${STALKS.share.toFixed(3)}, sheaf.w ) * smoothstep( ${(STALKS.near - 6).toFixed(1)}, ${(STALKS.near - 0.5).toFixed(1)}, dist );
  size *= 1.0 - smoothstep( ${(STALKS.far - 6).toFixed(1)}, ${STALKS.far.toFixed(1)}, dist );
  size *= smoothstep( 0.4, 1.5, dist );

  float t = position.y;
  float tall = ( field.g + stalkStand.y + stalkStand.z * fract( seed * 7.31 ) ) * position.z * size;
  // The wind: the waves that roll over the top of the crop, the gusts that ruffle patches of it
  // (both as the crop's surface has them), and each stalk's own flutter.
  float wave = sin( swayTime * 1.3 - dot( root.xz, vec2( 0.16, 0.1 ) ) )
    + 0.4 * sin( swayTime * 2.1 + dot( root.xz, vec2( 0.07, -0.23 ) ) );
  float gust = texture2D( groundDetail, root.xz / 29.0 - swayTime * vec2( 0.016, 0.01 ) ).r - 0.5;
  float flutter = swayTime * ( 2.3 + own * 1.9 ) + seed * 40.0 + own * 9.0;
  vec2 wind = vec2( 0.87, 0.48 ) * ( 0.075 * wave + 0.3 * gust ) + vec2( sin( flutter ), cos( flutter * 0.83 ) ) * 0.035;

  // How far over it is: as the stalks here lie, each a little more or less and a little to
  // one side; further while a car has hold of it; and swinging back and forth, less each time,
  // once the car has let go.
  vec3 lay = trampledCrop( root );
  vec2 sprung = trampleSprung( root.xz );
  float swing = sprung.x * exp( -sprung.y * ( 1.2 + 0.8 * own ) ) * cos( sprung.y * ( 5.5 + 4.0 * own ) );
  float fall = trampleFall( lay.x ) * ( 1.0 + ( own - 0.5 ) * 0.5 * ( 1.0 - lay.x * lay.x ) )
    + 0.36 * ( 1.0 - 0.7 * lay.x * lay.x ) * swing;
  fall = clamp( fall, -0.45, 1.52 );
  float askew = ( own - 0.5 ) * ( 1.5 - 1.1 * lay.x * lay.x ) + 0.5 * swing * sin( seed * 50.0 );
  vec2 lie = vec2( lay.y * cos( askew ) - lay.z * sin( askew ), lay.y * sin( askew ) + lay.z * cos( askew ) );
  float laid = smoothstep( 0.55, 1.25, fall );
  // Along the edge of the plot the stalks lean out of it.
  vec2 lean = stem.zw + outward * ( 1.0 - smoothstep( 0.0, 0.7, edge ) ) * 0.3 + wind * ( 1.0 - laid );

  // The stalk's middle at this corner and at its tip: it curves over towards the top, the ear
  // nodding, and goes over from its foot as a whole.
  vec3 rel = vec3( lean.x * pow( t, 2.2 ), t, lean.y * pow( t, 2.2 ) ) * tall;
  vec3 top = vec3( lean.x, 1.0, lean.y ) * tall;
  float keep = 1.0 - 0.5 * fall / 1.5;
  rel.xz = rel.xz * keep + lie * rel.y * sin( fall );
  top.xz = top.xz * keep + lie * top.y * sin( fall );
  rel.y *= cos( fall );
  top.y *= cos( fall );
  // Lying, they rest on the stubble and on one another.
  rel.y += ( 0.09 + 0.08 * own ) * laid * smoothstep( 0.0, 0.3, t ) * size;
  vec3 foot = root + vec3( stem.x, -0.03, stem.y ) * size;
  // Turned to face the camera about its own length, and a little wider further off, where there
  // are fewer. Lying, it is the straw that shows, from end to end, more than the ear on it.
  vec3 across = normalize( cross( top + vec3( 0.0, 0.001, 0.0 ), cameraPosition - foot ) );
  float eared = step( stalkStand.w + 0.005, t );
  float wider = ( 1.0 + 0.035 * dist ) * ( 1.0 + laid * mix( 0.7, -0.3, eared ) );
  vec3 stalkPosition = foot + rel + across * position.x * wider * size;

  // Lit as the top of the crop is, whichever way each stalk faces, with a little of its own facing for sparkle.
  vec3 stalkNormal = normalize( vec3( 0.0, 1.0, 0.0 ) + across * ( own - 0.5 ) * 0.5 );

  // Riper and paler in patches, each sheaf a shade of its own; in the shade low down among the
  // others while it stands, and in the light once it lies, its straw pale along all its length
  // and its ear duller, and darker again where the wheels pressed it flat. A gust lightens the
  // ears as it bends them.
  float ripeness = field.b;
  vec3 tint = mix( vec3( 1.0 ), ripeness > 0.5 ? stalkPale : stalkDeep, abs( ripeness - 0.5 ) * 1.6 );
  tint *= 0.8 + 0.28 * fract( seed * 5.31 );
  float shade = mix( 0.3, 1.0, smoothstep( 0.2, 0.86, t ) );
  float pressed = smoothstep( 0.85, 0.97, lay.x );
  vec3 lying = mix( stalkLaid * ( 0.82 + 0.18 * t ), hue * 0.8, eared ) * ( 1.0 - 0.3 * pressed );
  vStalkColor = mix( hue * shade, lying, laid ) * tint * ( 1.0 + gust * 0.3 * t * ( 1.0 - laid ) );
`;

/** The stalks' material: three's cheap Lambert lighting, with each stalk placed as above. */
function stalkMaterial(uniforms) {
  // Drawn a little in front of where they are, so that those lying are in front of the stubble.
  const material = pulled(
    new THREE.MeshLambertMaterial({
      side: THREE.DoubleSide,
      name: 'crop stalks',
      polygonOffset: true,
      polygonOffsetFactor: IN_FRONT,
      polygonOffsetUnits: IN_FRONT,
    }),
  );
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms, trampleUniforms(), { swayTime: SWAY.time, groundDetail: detailMap() });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${STALK_PARS}`)
      .replace('#include <beginnormal_vertex>', `${STALK_VERTEX}\nvec3 objectNormal = stalkNormal;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = stalkPosition;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStalkColor;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vStalkColor;')
      // Both sides of a stalk are lit alike, by its own normal rather than one turned away.
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal = normalize( vNormal );\nnonPerturbedNormal = normal;',
      );
  };
  return material;
}

/** Every crop's stalks, to pick the tiles of in view each frame (see showStalks). */
const crops = new Set();
const sphere = new THREE.Sphere();
const local = new THREE.Vector2();

/**
 * Picks the tiles of every crop's stalks to draw as `camera` sees them, given the `frustum` of
 * its view (without one, every tile near it): called once a frame, before it is drawn.
 */
export function showStalks(camera, frustum) {
  for (const crop of crops) crop.show(camera.position, frustum);
}

/**
 * The stalks of the crop `stand` on `plot`, whose frame `point` maps to the world and whose rows
 * are `row` apart, cut along `lanes` (as laneRoute has them) and whose corners are rounded with
 * the radius `corner`: the two meshes that draw them, and `cut(metres)` to say how far along its
 * lanes the plot is cut. `ground(x, z)` is the height of
 * the ground in the world, and `height(lx, lz)` and `ripeness(lx, lz)` how tall and how ripe the
 * crop is in the plot's frame.
 */
export function cropStalks({ plot, point, lanes, stand, row, corner, ground, height, ripeness }) {
  const { shapes, width } = tilesFor(stand, row);
  const [x0, x1] = [plot.x0, plot.x0 + lanes.lanes * lanes.width];
  const { z0, z1 } = plot;
  const [origin, sideways, onwards] = [point(0, 0), point(1, 0), point(0, 1)];
  const across = new THREE.Vector2(sideways.x - origin.x, sideways.z - origin.z);
  const along = new THREE.Vector2(onwards.x - origin.x, onwards.z - origin.z);

  // The ground, the top of the crop and how ripe it is, at points a little way beyond the plot each way.
  const [columns, rows] = [Math.ceil((x1 - x0) / LATTICE) + 3, Math.ceil((z1 - z0) / LATTICE) + 3];
  const field = new Float32Array(columns * rows * 4);
  let [low, high] = [Infinity, -Infinity];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const [lx, lz] = [x0 + (i - 1) * LATTICE, z0 + (j - 1) * LATTICE];
      const p = point(lx, lz);
      const y = ground(p.x, p.z);
      field.set([y, height(lx, lz), ripeness(lx, lz), 0], (j * columns + i) * 4);
      low = Math.min(low, y);
      high = Math.max(high, y);
    }
  }
  const map = new THREE.DataTexture(field, columns, rows, THREE.RGBAFormat, THREE.FloatType);
  map.needsUpdate = true;

  const { main, pale, deep } = stand.colors;
  const [earLength] = stand.sheaf.ear ?? [0];
  const uniforms = {
    stalkField: { value: map },
    stalkLattice: { value: new THREE.Vector3(x0 - LATTICE, z0 - LATTICE, LATTICE) },
    stalkOrigin: { value: new THREE.Vector2(origin.x, origin.z) },
    stalkAcross: { value: across },
    stalkAlong: { value: along },
    stalkPlot: { value: new THREE.Vector4(x0, z0, x1, z1) },
    stalkLanes: { value: new THREE.Vector4(lanes.width, lanes.length, lanes.way(0), lanes.lanes) },
    stalkCut: { value: -1e6 },
    stalkStand: { value: new THREE.Vector4(corner, stand.poke[0], stand.poke[1], 1 - earLength / stand.height) },
    stalkPale: { value: new THREE.Vector3(pale.r / main.r, pale.g / main.g, pale.b / main.b) },
    stalkDeep: { value: new THREE.Vector3(deep.r / main.r, deep.g / main.g, deep.b / main.b) },
    stalkLaid: { value: new THREE.Color(stand.laid) },
  };
  const material = stalkMaterial(uniforms);

  // The tiles: where each starts in the plot's frame, the ball round it for checking it against
  // the camera's view, and how far along the lanes the plot must be cut for all of it to be gone.
  const [wide, long] = [Math.ceil((x1 - x0 - 0.01) / width), Math.ceil((z1 - z0 - 0.01) / TILE)];
  const count = wide * long;
  const starts = new Float32Array(count * 2);
  const balls = new Float32Array(count * 4);
  const gone = new Float32Array(count);
  const alongAt = (lx, lz) => {
    const lane = Math.min(lanes.lanes - 1, Math.max(0, Math.floor((lx - x0) / lanes.width)));
    return lane * lanes.length + (lanes.way(lane) > 0 ? lz - z0 : z1 - lz);
  };
  for (let k = 0; k < long; k++) {
    for (let i = 0; i < wide; i++) {
      const n = k * wide + i;
      const [tx, tz] = [x0 + i * width, z0 + k * TILE];
      starts.set([tx, tz], n * 2);
      const [ex, ez] = [Math.min(x1, tx + width), Math.min(z1, tz + TILE)];
      const middle = point((tx + ex) / 2, (tz + ez) / 2);
      let [bottom, top] = [Infinity, -Infinity];
      for (const lx of [tx, ex]) {
        for (const lz of [tz, ez]) {
          const p = point(lx, lz);
          const y = ground(p.x, p.z);
          bottom = Math.min(bottom, y);
          top = Math.max(top, y);
        }
      }
      const radius = Math.hypot((ex - tx) / 2, (ez - tz) / 2, (top - bottom) / 2 + stand.height) + 0.6;
      balls.set([middle.x, (bottom + top) / 2 + stand.height / 2, middle.z, radius], n * 4);
      // The last of it to be cut: in each lane it reaches into, the end the machine comes to last.
      for (let lx = tx; lx < ex + lanes.width; lx += lanes.width) {
        for (const lz of [tz, ez]) gone[n] = Math.max(gone[n], alongAt(Math.min(lx, ex - 0.01), lz));
      }
    }
  }

  const meshes = shapes.map((shape, lod) => {
    // Each crop has its own list of tiles to draw, and shares the sheaves themselves.
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(shape.index);
    for (const [name, attribute] of Object.entries(shape.attributes)) geometry.setAttribute(name, attribute);
    const tile = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2);
    tile.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('tile', tile);
    geometry.instanceCount = 0;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = lod ? 'crop stalks, far' : 'crop stalks';
    // Shown while it has tiles to draw, which are picked as the camera sees them: see show below.
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    // Its corners are only where they are drawn once the shader has placed them: a ray finds nothing in it.
    mesh.raycast = () => {};
    return mesh;
  });
  const lists = meshes.map(mesh => mesh.geometry.attributes.tile.array);
  const counts = [0, 0];
  // How much of each list has changed since the graphics card last took it: a list is only taken
  // when its mesh is drawn, which may be some frames after it changed.
  const stale = [0, 0];
  meshes.forEach((mesh, lod) => mesh.geometry.attributes.tile.onUpload(() => (stale[lod] = 0)));
  // Round the whole plot, so nothing is looked at while the camera is nowhere near it.
  const corners = [
    [x0, z0],
    [x1, z0],
    [x0, z1],
    [x1, z1],
  ].map(([lx, lz]) => point(lx, lz));
  const centre = point((x0 + x1) / 2, (z0 + z1) / 2);
  const reach =
    Math.max(...corners.map(p => Math.hypot(p.x - centre.x, p.z - centre.z))) + STALKS.far + (high - low) + 2;
  const middle = new THREE.Vector3(centre.x, (low + high) / 2, centre.z);
  let cutTo = -1e6;

  const crop = {
    show(eye, frustum) {
      counts.fill(0);
      if (eye.distanceTo(middle) < reach) {
        // The camera in the plot's frame.
        local.set(eye.x - origin.x, eye.z - origin.z);
        const [cx, cz] = [local.dot(across), local.dot(along)];
        for (let n = 0; n < count; n++) {
          if (cutTo >= gone[n]) continue;
          const [tx, tz] = [starts[n * 2], starts[n * 2 + 1]];
          const dx = Math.max(0, tx - cx, cx - tx - width);
          const dz = Math.max(0, tz - cz, cz - tz - TILE);
          const distance = Math.hypot(dx, dz);
          if (distance > STALKS.far) continue;
          sphere.center.fromArray(balls, n * 4);
          sphere.radius = balls[n * 4 + 3];
          if (frustum && !frustum.intersectsSphere(sphere)) continue;
          const lod = distance < STALKS.near ? 0 : 1;
          const slot = counts[lod]++ * 2;
          const list = lists[lod];
          if (list[slot] === tx && list[slot + 1] === tz) continue;
          list[slot] = tx;
          list[slot + 1] = tz;
          stale[lod] = Math.max(stale[lod], slot + 2);
        }
      }
      meshes.forEach((mesh, lod) => {
        const { geometry } = mesh;
        geometry.instanceCount = counts[lod];
        mesh.visible = counts[lod] > 0;
        if (!stale[lod]) return;
        const tile = geometry.attributes.tile;
        tile.clearUpdateRanges();
        tile.addUpdateRange(0, stale[lod]);
        tile.needsUpdate = true;
      });
    },
  };
  crops.add(crop);

  return {
    meshes,
    /** Says the plot is cut `metres` along its lanes: the stalks before that are gone. */
    cut(metres) {
      cutTo = metres;
      uniforms.stalkCut.value = metres;
    },
    /** How many tiles are drawn with every sheaf, and how many with a share of them. */
    getState: () => ({ near: counts[0], far: counts[1] }),
  };
}
