// Fine detail drawn over the ground in its shader, so it doesn't look like it was painted
// with a roller: soft blotches in the grass, and grain and grit in bare earth, gravel and rock. It
// comes from one small tiling noise texture made here, sampled in world space at a few different
// sizes. Where the ground is steep it is drawn as rock, in blocks with joints between them (see ROCK).
import * as THREE from 'three';
import { createRandom } from '../core/math.js';
import { pulled } from './dots.js';
import './shades.js';
import { TRAMPLE_PARS, trampleUniforms } from './trample.js';

const SIZE = 128;

/** Value noise on a lattice `cells` wide that wraps at the texture's edges, at pixel (x, y). */
function tilingNoise(lattice, cellsX, cellsY, x, y) {
  const fx = (x / SIZE) * cellsX;
  const fy = (y / SIZE) * cellsY;
  const [ix, iy] = [Math.floor(fx), Math.floor(fy)];
  const [tx, ty] = [fx - ix, fy - iy];
  const at = (i, j) => lattice[((j % cellsY) * cellsX + (i % cellsX)) % lattice.length];
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * sx;
  const bottom = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * sx;
  return top + (bottom - top) * sy;
}

/**
 * Four kinds of noise, one in each channel: R soft blotches, G a second, unrelated set of
 * blotches, B streaks stretched along X, A fine grain. Every one tiles.
 */
function detailTexture() {
  const random = createRandom(7203);
  const lattice = Float32Array.from({ length: 64 * 64 }, () => random());
  const octaves = (x, y, cells, stretch = 1, offset = 0) => {
    let value = 0;
    let weight = 0.5;
    for (let k = 0; k < 3; k++) {
      const c = cells << k;
      value += weight * tilingNoise(lattice, Math.max(1, c / stretch), c, x + offset, y + offset * 3);
      weight *= 0.5;
    }
    return value / 0.875;
  };
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4;
      data[i] = octaves(x, y, 4) * 255;
      data[i + 1] = octaves(x, y, 4, 1, 37) * 255;
      data[i + 2] = octaves(x, y, 16, 8, 11) * 255;
      data[i + 3] = octaves(x, y, 16, 1, 71) * 255;
    }
  }
  const texture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

const materials = new Map();
let detail = null;

/** The detail texture, as a uniform to share with other shaders. */
export function detailMap() {
  detail ??= { value: detailTexture() };
  return detail;
}

/**
 * How wet the ground is, from 0 to 1, shared by every material drawn on it: the ground, the roads
 * and tracks laid over it, the grass, and what wetsWithGround makes wet with them. The atmosphere
 * sets it as rain falls and dries.
 */
export const WETNESS = { value: 0 };

/** Shared by everything that sways in the wind: the time. */
export const SWAY = { time: { value: 0 } };

/**
 * The ground's material: smooth-shaded, coloured by its vertices, with the detail drawn on
 * top. The trails and roads laid over the ground use it too, with `options` to keep them in
 * front of it.
 */
export function groundMaterial(options = {}) {
  const key = JSON.stringify(options);
  if (materials.has(key)) return materials.get(key);
  const groundDetail = detailMap();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, name: 'ground', ...options });
  if (options.polygonOffset) pulled(material);
  materials.set(key, material);
  material.onBeforeCompile = shader => {
    shader.uniforms.groundDetail = groundDetail;
    shader.uniforms.wetness = WETNESS;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vGround;\nvarying vec3 vGroundNormal;\n${LIE_PARS}\n${VERGE_PARS}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vGround = position;
vGroundNormal = normal;
#ifdef LIES
  vLie = lie;
#endif
#ifdef VERGES
  vVerge = verge;
#endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform sampler2D groundDetail;\nuniform float wetness;\nvarying vec3 vGround;\nvarying vec3 vGroundNormal;\n#ifdef LIES\n  varying vec4 vLie;\n#endif\n#ifdef VERGES\n  varying vec4 vVerge;\n#endif\n${ROCK}\n${NIGHT_LIFT}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>\nfloat wetGloss = 0.0;\nvec3 rockTurn = vec3( 0.0 );\n${GROUND_DETAIL}`,
      )
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n${ROCK_NORMAL}`)
      .replace('#include <opaque_fragment>', `${GROUND_SHEEN}\n#include <opaque_fragment>`);
  };
  return material;
}

/**
 * The material of the ground's tiles, whose corners say how the ground lies there (see LIE_PARS), and
 * of rock that is to look like a part of them. It is one of its own: the tiles' colours are four bytes
 * a point, and a material shared with meshes that have three would have its shader looked up again
 * each time the drawing went between them.
 */
export function tileMaterial() {
  const material = groundMaterial({ name: 'ground tiles' });
  material.defines = { LIES: '' };
  return material;
}

/**
 * Makes `material`, for something lying on the ground but not drawn as part of it, get wet with the
 * ground as rain falls and dry with it: as much darker as `darken` when soaked, and with `gloss` of
 * the sky mirrored in it. Bare earth and gravel take the ground's own; stone and wood less. Snow on
 * it stays white. Returns the material.
 */
export function wetsWithGround(material, { darken = 0.69, gloss = 0.4 } = {}) {
  const amounts = { wetDarken: { value: darken }, wetShine: { value: gloss } };
  material.onBeforeCompile = shader => wetten(shader, amounts);
  return material;
}

/** The shader changes of wetsWithGround. The amounts are uniforms, so whatever is made wet shares the one shader. */
function wetten(shader, amounts) {
  Object.assign(shader.uniforms, amounts, { wetness: WETNESS });
  // The sheen follows the smooth normals even where the faces are drawn flat, so that a ridge
  // between two faces doesn't catch the sky in a bright line.
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWetNormal;')
    .replace(
      '#include <beginnormal_vertex>',
      `#include <beginnormal_vertex>
      #ifdef USE_INSTANCING
        vWetNormal = mat3( modelMatrix ) * mat3( instanceMatrix ) * objectNormal;
      #else
        vWetNormal = mat3( modelMatrix ) * objectNormal;
      #endif`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      '#include <common>\nuniform float wetness;\nuniform float wetDarken;\nuniform float wetShine;\nvarying vec3 vWetNormal;',
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float wetGloss = 0.0;
      {
        float snowy = smoothstep( 0.45, 0.75, min( diffuseColor.r, diffuseColor.b ) );
        ${WET_COLOR}
      }`,
    )
    // The way to the eye in the world, from the view's own.
    .replace(
      '#include <opaque_fragment>',
      `vec3 wetEye = inverseTransformDirection( vViewPosition, viewMatrix );
      vec3 wetUp = normalize( vWetNormal );
      ${WET_SHEEN}
      #include <opaque_fragment>`,
    );
}

/**
 * Wet: as much darker as `wetDarken` and as glossy as `wetShine` at full wetness, except where it is
 * `snowy`.
 */
const WET_COLOR = /* glsl */ `
    diffuseColor.rgb *= 1.0 - wetness * wetDarken * ( 1.0 - snowy );
    wetGloss = wetness * wetShine * ( 1.0 - snowy );
`;

/**
 * The sheen of wet ground: the sky mirrored in it, strongest where the view is low and the sun
 * glows. It is added to the light, so the ground under it keeps its grain. `wetEye` is the way to
 * the eye and `wetUp` the way the ground faces, both in the world.
 */
const WET_SHEEN = /* glsl */ `
  #ifdef USE_FOG
    if ( wetGloss > 0.002 ) {
      vec3 mirrored = reflect( - wetEye, wetUp );
      mirrored.y = abs( mirrored.y );
      float fresnel = 0.04 + 0.96 * pow( 1.0 - max( dot( wetUp, wetEye ), 0.0 ), 5.0 );
      outgoingLight += hazeColor( normalize( mirrored ) ) * wetGloss * ( 0.05 + 0.95 * fresnel );
    }
  #endif
`;

/** The sheen on the ground itself, which is drawn where it is in the world. */
const GROUND_SHEEN = /* glsl */ `
  vec3 wetEye = normalize( cameraPosition - vGround );
  vec3 wetUp = normalize( vGroundNormal );
  ${WET_SHEEN}
`;

/**
 * How much darker than its own colour the ground is drawn under grass, as the roots of the blades
 * are (see grass.js), so that a blade leaves the ground unseen.
 */
export const UNDER_GRASS = 0.1;

/** What a strip laid over the ground gives way to along its edges, and how much of the strip is left (see ribbonGeometry in scenery.js). */
const VERGE_PARS = /* glsl */ `
  #ifdef VERGES
    attribute vec4 verge;
    varying vec4 vVerge;
  #endif
`;

/**
 * What the ground's own tiles say of how it lies (see ground.js): how far it faces up, 1 where it is
 * level, how much snow there is about, how far into the winter it is, and whether steep ground turns from
 * the colour of grass to that of rock: 1, or 0 where a land has given its rock a colour of its own.
 */
const LIE_PARS = /* glsl */ `
  #ifdef LIES
    attribute vec4 lie;
    varying vec4 vLie;
  #endif
`;

/** The difference between snow and what it lies on, and between rock and grass, for drawing where one gives way to the other. */
const SNOW_OVER = 'vec3( 0.52, 0.6, 0.74 )';
const ROCK_OVER = 'vec3( - 0.12, - 0.07, 0.13 )';

/**
 * Rock, drawn in the shader wherever the ground is steep, so that a hillside whose shape is known only
 * every few metres is still made of blocks with a crisp edge to each, however far off it is. The
 * blocks lie in courses: rockCourse gives the block a point is in as chance numbers of its own (xyz),
 * and how far the point is from its edges as a share of it (`within`, 0 to 1 each way). The courses
 * are level in the valley's stone, which lies in beds, and stand on end in the winter's granite, which
 * stands in ribs with gullies between them. Each block faces a little its own way and is rounded over
 * at its edges, for the light, and is a tone of its own; `rockTurn` is how far it faces out of the
 * slope's own way.
 */
const ROCK = /* glsl */ `
  vec3 rockChance( vec2 cell ) {
    vec3 p = fract( cell.xyx * vec3( 0.1031, 0.1030, 0.0973 ) );
    p += dot( p, p.yzx + 33.33 );
    return fract( ( p.xxy + p.yzz ) * p.zyx );
  }
  // The colour of ground that snow makes up part of, drawn as the snow or as what is under it:
  // "snowed" is which, and "winter" how far it is rock and not heath that is under it.
  vec3 snowOrNot( vec3 mixed, float lies, float snowed, float winter ) {
    vec3 under = max( mixed - lies * ${SNOW_OVER}, mix( vec3( 0.2, 0.17, 0.09 ), vec3( 0.08, 0.09, 0.11 ), winter ) );
    return mix( under, mixed + ( 1.0 - lies ) * ${SNOW_OVER}, snowed );
  }
  // How much of ground of this colour is snow, where any lies.
  float snowIn( vec3 mixed ) {
    return clamp( ( mixed.b - 0.2 ) / 0.5, 0.0, 1.0 );
  }
  vec3 rockCourse( vec2 q, out vec2 within, out float bed ) {
    // No two courses are as thick, nor two blocks in one as long, and their ends lean.
    q.y += 0.3 * sin( q.y * 1.7 ) + 0.11 * sin( q.y * 3.7 + 1.3 );
    float course = floor( q.y );
    within.y = q.y - course;
    bed = fract( course * 0.61803 );
    float own = bed * 17.0;
    q.x += own + ( within.y - 0.5 ) * 0.5 * sin( own * 5.0 );
    q.x += 0.32 * sin( q.x * 2.3 + own );
    float block = floor( q.x );
    within.x = q.x - block;
    return rockChance( vec2( block, course ) );
  }
`;

/** Turns the way a steep face takes the light to the way its blocks face. */
const ROCK_NORMAL = /* glsl */ `
  normal = normalize( normal + ( viewMatrix * vec4( rockTurn, 0.0 ) ).xyz );
`;

/**
 * At night the darkest ground of a land with rock of its own takes up a little more light, so that lamps show on black sand: the less,
 * the brighter it is, so that its grain and its stones keep their own tones. `own` is how much of such a land the ground is, and `night` how far it is night. The tiles
 * and the strips laid over them both have it from here, or the edges of a track would stand out black.
 */
const NIGHT_LIFT = /* glsl */ `
  vec3 nightLift( vec3 ground, float own, float night ) {
    // Over so wide a range that what is the brighter of two by day is so by night too: the ruts are to be seen in the sand.
    float dim = 1.0 - min( 1.0, dot( ground, vec3( 0.3, 0.59, 0.11 ) ) / 0.35 );
    return ground + vec3( 0.14, 0.1, 0.045 ) * dim * own * night;
  }
`;

const GROUND_DETAIL = /* glsl */ `
  {
    vec2 p = vGround.xz;
    vec3 facing = normalize( vGroundNormal );
    float up = facing.y;
    float away = distance( vGround, cameraPosition );
    // Fine grain only up close, where it can be made out.
    float near = 1.0 - smoothstep( 60.0, 260.0, away );
    float blotch = texture2D( groundDetail, p / 53.0 ).r;
    float grain = texture2D( groundDetail, p / 9.0 ).a;
    // Grit, as small as gravel, from nearer still.
    float grit = texture2D( groundDetail, p / 1.9 ).a;
    // The ragged edge between two kinds of ground.
    float rough = ( grain - 0.5 ) * 0.7 + ( grit - 0.5 ) * 0.3 * near;
    float patchy = rough * 0.9 + ( blotch - 0.5 ) * 0.4;
    // How grassy the ground is comes in the alpha; roads and tracks, which have none, count as bare.
    float grown = 0.0;
    float ownRock = 0.0;
    #ifdef USE_COLOR_ALPHA
      // On a land's own rock a strip has it from -1 to -2 (see ribbonGeometry in scenery.js).
      ownRock = step( vColor.a, - 0.5 );
      grown = mix( vColor.a, - 1.0 - vColor.a, ownRock );
    #endif
    #ifdef VERGES
      // A way gives way to the ground in tufts and crumbs rather than in a blur.
      float ragged = clamp( ( grain - 0.5 ) * 0.8 + ( grit - 0.5 ) * 0.7, - 0.22, 0.22 );
      float left = smoothstep( 0.22, 0.78, vVerge.a + ragged );
      // Where the ground is partly under snow it is drawn as the ground's own tiles have it (see below).
      vec3 beside = vVerge.rgb;
      if ( beside.b > 0.3 && beside.b > 0.88 * beside.r && beside.b < 1.25 * beside.r ) {
        float some = snowIn( beside );
        // The deep winter's ground is left as it is there too: a strip is blue only that far into the winter (see PACKED_WINTER in scenery.js).
        float deep = smoothstep( 0.2, 0.25, vColor.b - vColor.r );
        beside = mix( snowOrNot( beside, some, smoothstep( 0.45, 0.55, some + patchy * ( 1.0 - abs( 2.0 * some - 1.0 ) ) ), 0.0 ), beside, deep );
      }
      diffuseColor.rgb = mix( beside, diffuseColor.rgb, left );
      grown *= 1.0 - left;
    #endif
    // Under grass the ground is smooth, with only soft blotches; bare earth, gravel and rock have grain.
    float shade = ( blotch - 0.5 ) * 0.14 + ( grain - 0.5 ) * mix( 0.26, 0.05, grown ) * near;
    shade += ( grit - 0.5 ) * 0.14 * ( 1.0 - grown ) * ( 1.0 - smoothstep( 8.0, 34.0, away ) );
    // The grass beyond where its blades are drawn stands in tufts, lit on top and dark between.
    float tufts = smoothstep( 0.3, 0.7, texture2D( groundDetail, p / 37.0 ).a ) - 0.5;
    shade += tufts * 0.17 * grown * smoothstep( 14.0, 60.0, away ) * ( 1.0 - 0.6 * smoothstep( 200.0, 700.0, away ) );
    // Far away, larger blotches, so the distant hills and mountains have some grain too.
    float far = smoothstep( 150.0, 600.0, away );
    shade += far * ( texture2D( groundDetail, p / 470.0 + 0.17 ).r - 0.5 ) * 0.2;
    #ifdef LIES
      up = vLie.x;
      float cover = vLie.y;
      float ribs = step( 0.5, vLie.z );
      float turns = vLie.w;
    #else
      float cover = 0.0;
      float ribs = 0.0;
      float turns = 1.0;
      #ifdef VERGES
        // A way's edge laid up the foot of a bank is not rock: it would lie there as a grey scrap.
        up = max( up, 0.9 );
      #endif
    #endif
    // Where snow lies only in part, or the ground is only partly rock, one gives way to the other along
    // an edge rather than in a blur: how much there is of each is known by how the colours are mixed
    // (see groundcolor.js), and each dot of the picture is drawn as the one or the other.
    float lies = cover > 0.02 ? snowIn( diffuseColor.rgb ) : 0.0;
    #ifdef LIES
      // The deep winter's drifts are left as they are, blue hollows and all.
      lies = mix( lies, 1.0, smoothstep( 0.9, 1.0, vLie.z ) * smoothstep( 0.86, 0.93, up ) );
    #endif
    float bare = smoothstep( 0.86, 0.7, up );
    float edge = patchy;
    // The winter's rock, as against its heath and earth: all that is bare in the high mountains, and only what is steep lower down.
    float granite = 0.0;
    // How sharp the edge between them is: less so where it would be finer than a dot of the picture.
    float crisp = 0.02 + 0.09 * smoothstep( 80.0, 700.0, away );
    if ( up < 0.9 ) {
      // Along the slope and up it. Of the two ways across the map that the slope might run, the one it does.
      float along = facing.x * facing.z > 0.0 ? p.x - p.y : p.x + p.y;
      along *= 0.75;
      // The grain runs over the face of the slope: across the map it would be drawn out down it.
      vec4 face = texture2D( groundDetail, vec2( along, vGround.y ) / 23.0 );
      vec4 close = vec4( 0.5 );
      if ( near > 0.0 ) close = texture2D( groundDetail, vec2( along, vGround.y ) / 5.3 );
      rough = ( face.r - 0.5 ) * 0.6 + ( close.r - 0.5 ) * 0.5 * near;
      // The beds dip and roll, and their edges are worn.
      float dip = ( texture2D( groundDetail, p / 210.0 ).g - 0.5 ) * 9.0;
      float high = vGround.y + dip + ( face.g - 0.5 ) * 2.2 + ( close.g - 0.5 ) * 0.5;
      along += ( face.r - 0.5 ) * 3.0 + ( close.r - 0.5 ) * 0.6;
      vec2 q = ribs > 0.5 ? vec2( high / 13.0, ( along + high * 0.22 ) / 6.5 ) : vec2( along / 9.5, high / 4.6 );
      vec2 within;
      float thick;
      vec3 broad = rockCourse( q / 3.1 + 7.3, within, thick );
      // The blocks run together where they would be too small to be told apart, and from there on only
      // the masses they make up are worked out: a mountain far off fills much of the picture.
      float told = 1.0 - smoothstep( 160.0, 420.0, away );
      vec3 block = vec3( 0.5 );
      vec2 fine = vec2( 0.5 );
      float bed = 0.0;
      if ( told > 0.0 ) block = rockCourse( q, fine, bed );
      vec2 big = within * 2.0 - 1.0;
      vec2 small = fine * 2.0 - 1.0;
      // Rounded over towards the edges: the tops of the blocks catch the light, and under them it is dark.
      vec2 turn = ( broad.xy - 0.5 ) * mix( vec2( 0.6, 0.5 ), vec2( 0.9, 0.7 ), ribs ) + big * big * big * big * big * big * big * 0.4;
      turn += told * ( ( block.xy - 0.5 ) * vec2( 0.6, 0.5 ) + small * small * small * small * small * abs( small ) * vec2( 0.4, 0.7 ) );
      float tone = ( broad.z - 0.5 ) * 0.24 + told * ( block.z - 0.5 ) * 0.26;
      // Dark in the joints: under every block, and between some of them.
      float joint = max( smoothstep( 0.86, 0.99, - small.y ), smoothstep( 0.93, 0.99, abs( small.x ) ) * step( 0.5, fract( block.z * 7.0 ) ) );
      tone -= told * 0.36 * joint;
      // How far up the face of its block a point is, and whether there is a ledge along the top of it.
      float ledge = ribs > 0.5 ? fine.x : fine.y;
      ledge = smoothstep( 0.72, 0.78, ledge + rough * 0.5 + ( block.y - 0.5 ) * 0.3 ) * step( 0.38, ribs > 0.5 ? block.z : bed );
      float shelf = ribs > 0.5 ? within.x : within.y;
      shelf = smoothstep( 0.8, 0.84, shelf + rough * 0.3 + ( broad.y - 0.5 ) * 0.2 ) * step( 0.3, ribs > 0.5 ? broad.z : thick );
      ledge = mix( shelf, max( ledge, shelf ), told ) * smoothstep( 0.3, 0.5, up );
      if ( ribs > 0.5 ) turn = turn.yx;
      // Whether this block is bare: the steeper the ground, the more of them are.
      float held = ( block.x - 0.5 ) * 0.5 * told + ( broad.x - 0.5 ) * 0.45 + rough * 0.25;
      float stone = smoothstep( 0.5 - crisp, 0.5 + crisp, bare + held ) * ( 1.0 - ledge );
      if ( ribs < 0.5 ) diffuseColor.rgb = max( diffuseColor.rgb + ( stone - bare * 0.6 ) * ( 1.0 - lies ) * turns * ${ROCK_OVER}, 0.03 );
      // Turf in the shade of rock is no brighter than the meadow.
      diffuseColor.b = max( diffuseColor.b, diffuseColor.g * 0.36 );
      // And whether snow lies on it: on its ledge, on those that lie back, and in the gullies between the ribs.
      edge = rough * 0.8 + ( block.y - 0.5 ) * 0.7 * told + ( broad.y - 0.5 ) * 0.6 - tone * 0.5;
      edge = edge * ( 1.0 - abs( 2.0 * lies - 1.0 ) ) + ledge * step( 0.02, cover ) * 0.6;
      #ifdef LIES
        granite = ribs * smoothstep( 0.86, 0.82, up ) * max( stone, smoothstep( 0.85, 1.0, vLie.z ) );
      #endif
      float rocky = smoothstep( 0.9, 0.8, up ) * stone * ( 1.0 - smoothstep( 0.5 - crisp, 0.5 + crisp, lies + edge ) );
      shade = mix( shade, ( blotch - 0.5 ) * 0.1 + ( close.a - 0.5 ) * 0.22 * near + tone, rocky );
      shade += ( close.a - 0.5 ) * 0.3 * near * ( 1.0 - rocky ) * ( 1.0 - lies );
      vec2 level = normalize( vec2( facing.z, - facing.x ) + 0.0001 );
      level *= facing.x * facing.z > 0.0 ? sign( level.x - level.y ) : sign( level.x + level.y );
      turn *= ( 0.2 + 0.8 * rocky ) * smoothstep( 0.9, 0.8, up );
      rockTurn = vec3( level.x * turn.x, turn.y, level.y * turn.x );
    } else {
      edge *= 1.0 - abs( 2.0 * lies - 1.0 );
    }
    if ( cover > 0.02 ) {
      float snowed = smoothstep( 0.5 - crisp, 0.5 + crisp, lies + edge );
      // The winter's rock is grey, whatever of the snow's blue is mixed into it.
      vec3 grey = vec3( 0.9, 0.97, 1.12 ) * clamp( dot( diffuseColor.rgb - lies * ${SNOW_OVER}, vec3( 0.3, 0.5, 0.2 ) ), 0.075, 0.24 );
      diffuseColor.rgb = snowOrNot( diffuseColor.rgb, lies, snowed, granite );
      diffuseColor.rgb = mix( diffuseColor.rgb, grey, granite * ( 1.0 - snowed ) * 0.8 );
    }
    // Snow keeps most of its brightness.
    float snowy = smoothstep( 0.45, 0.75, min( diffuseColor.r, diffuseColor.b ) );
    diffuseColor.rgb *= 1.0 + shade * ( 1.0 - 0.7 * snowy );
    // Wet: grass darkens a little, and bare earth, gravel and tarmac a good deal more, with a
    // sheen. Snow stays white.
    float hard = 1.0 - grown;
    float wetDarken = 0.03 + 0.66 * hard;
    float wetShine = 0.4 * hard;
    ${WET_COLOR}
    // Under the grass the ground is a little darker, as the roots are, and so is the grass seen
    // from further off than it is drawn.
    diffuseColor.rgb *= 1.0 - ${UNDER_GRASS.toFixed(2)} * grown;
    #ifdef LIES
      ownRock = 1.0 - vLie.w;
    #endif
    #if defined( LIES ) || defined( VERGES )
      diffuseColor.rgb = nightLift( diffuseColor.rgb, ownRock, shadeLight.a );
    #endif
  }
`;

/**
 * The material for scattered trees (`kind` 'trees', or 'crowns' for trees shaded as one soft
 * crown, see crownShading in scenery.js, or 'boughs' for a crown of single sheets seen from both
 * sides, see addBoughs in trees.js) or grass ('grass', or 'meadow' for grass tinted with the
 * colour of the ground it stands on, which it keeps at its roots as the meadow's blades do, see
 * grass.js): coloured by its
 * vertices, and by each one's own tint where the geometry's `tinted` attribute is 1 (the
 * leaves, but not the trunks), swaying in the wind, and with some grain in the leaves.
 * Grass also lies down where a car has driven through it and bends ahead of one pushing
 * through it (see trample.js), and grows out of the ground as it comes within `range` of the
 * camera, so it doesn't appear all at once. Only for instanced meshes that are never moved, so
 * the position after the instance's matrix is in the world.
 *
 * The stalks of a crop pass `crop`, uniforms of their own: each stands while `cropCut` is
 * between the first two of its `cropSpan` and, once the cut passes the last, is carried
 * `cropSpan.z` times as far as it has gone on along `cropAxis` (see `nearStalks` in fields.js).
 */
export function foliageMaterial(kind, range = 0, crop = null) {
  const key = `foliage|${kind}|${range}`;
  if (!crop && materials.has(key)) return materials.get(key);
  const groundDetail = detailMap();
  const grass = kind === 'grass' || kind === 'meadow';
  const smooth = grass || kind === 'crowns' || kind === 'boughs';
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: !smooth, name: kind });
  if (kind === 'boughs') material.side = THREE.DoubleSide;
  material.defines = { [grass ? 'SWAY_GRASS' : 'SWAY_TREES']: '' };
  // Long grass stands higher than a car's bumper, so the front of a car pushes it over (see SWAY_VERTEX).
  if (kind === 'meadow') material.defines.PUSHED_OVER = '';
  // Trees have more corners in the picture than anything else (see shading.js).
  if (!grass) material.defines.MANY_CORNERS = '';
  if (kind === 'meadow') material.defines.GROUND_ROOTS = '';
  if (range) material.defines.GRASS_RANGE = '';
  if (crop) material.defines.CROP_SPAN = '';
  else materials.set(key, material);
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, crop, trampleUniforms(), { groundDetail, swayTime: SWAY.time, wetness: WETNESS });
    // Not written into the shader, so that one serves grass of every range.
    if (range) shader.uniforms.grassRange = { value: range };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${SWAY_PARS}\n${TRAMPLE_PARS}`)
      // The colour chunk is spelt out here, as the line to change is inside its include.
      .replace('#include <color_vertex>', TINTED_COLOR)
      .replace('#include <project_vertex>', SWAY_VERTEX);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform sampler2D groundDetail;\nuniform float wetness;\n${FOLIAGE_AT}\nvarying float vFoliageHeight;`,
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FOLIAGE_DETAIL}`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n${LEAF_BACKS}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${LEAF_GLOW}`);
  };
  return material;
}

/** three's colour chunk, with each one's own tint only on the parts whose `tinted` is 1. */
export const TINTED_COLOR = THREE.ShaderChunk.color_vertex.replace(
  'vColor.xyz *= instanceColor.xyz;',
  'vColor.xyz *= mix( vec3( 1.0 ), instanceColor.xyz, tinted );',
);

/** Where the leaves are, for a dot of the picture: handed on, or worked out for trees (see shading.js). */
const FOLIAGE_AT = /* glsl */ `
  #if defined( MANY_CORNERS ) && defined( USE_FOG )
    #define vFoliage ( cameraPosition + vFogOffset )
  #else
    varying vec3 vFoliage;
  #endif
`;

const SWAY_PARS = /* glsl */ `
  uniform float swayTime;
  attribute float tinted;
  #if ! defined( MANY_CORNERS ) || ! defined( USE_FOG )
    varying vec3 vFoliage;
  #endif
  varying float vFoliageHeight;
  #ifdef GRASS_RANGE
    uniform float grassRange;
  #endif
  #ifdef CROP_SPAN
    uniform float cropCut;
    uniform vec2 cropAxis;
    attribute vec4 cropSpan;
  #endif
`;

/** How near the camera a tree's boughs and leaves may come, in metres. */
const CLEAR_VIEW = 5;

const SWAY_VERTEX = /* glsl */ `
  vec4 mvPosition = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    vec3 root = instanceMatrix[ 3 ].xyz;
    #ifdef GRASS_RANGE
      // By as much of the picture in each metre (see changing in scatter.js).
      float grassLeft = ( 0.92 - distance( root.xz, cameraPosition.xz ) / grassRange ) / 0.22;
      mvPosition.xyz *= sqrt( clamp( grassLeft, 0.0, 1.0 ) );
    #endif
    #ifdef CROP_SPAN
      mvPosition.xyz *= step( cropSpan.x, cropCut ) * step( cropCut, cropSpan.y );
      vec2 carried = cropAxis * cropSpan.z * max( cropCut - cropSpan.w, 0.0 );
    #else
      vec2 carried = vec2( 0.0 );
    #endif
    mvPosition = instanceMatrix * mvPosition;
    mvPosition.xz += carried;
    root.xz += carried;
  #else
    vec3 root = vec3( 0.0 );
  #endif
  // Each one sways a little out of step with its neighbours.
  float phase = swayTime * 1.1 + root.x * 0.21 + root.z * 0.17;
  #ifdef SWAY_TREES
    mvPosition.xz += vec2( sin( phase ), cos( phase * 0.8 ) ) * position.y * position.y * 0.0012;
  #else
    mvPosition.xz += vec2( sin( phase * 1.7 ), cos( phase * 1.3 ) ) * position.y * 0.06;
    // Laid over where a car has driven through, or bent ahead of one pushing through: every
    // blade goes over from its root the way the stalks there lie, whichever way it leant before.
    #ifdef PUSHED_OVER
      // As a crop's stalks do (see stalks.js): it leans over more and more just ahead of a car,
      // goes right over as the front comes over it and stays in the lane behind, each blade a
      // little more or less over than the next and a little to one side. As the car's tail lets
      // go of it, and where the car only brushed by, it swings back and sways before it settles.
      float clump = fract( sin( dot( root.xz, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
      // A blade's tip is its only corner off the ground, so this is a number of the blade's own.
      float own = fract( clump + position.x * 7.31 + position.z * 11.7 );
      vec3 lay = trampledCrop( root );
      vec2 sprung = trampleSprung( root.xz );
      float swing = sprung.x * exp( -sprung.y * ( 1.2 + 0.8 * clump ) ) * cos( sprung.y * ( 5.5 + 4.0 * clump ) + own );
      // Grass is springy: only what a wheel went over lies flat, and the rest of the lane lies
      // in layers, some blades nearly down and others a third of the way back up.
      float pressed = smoothstep( 0.85, 0.97, lay.x );
      float fall = trampleFall( lay.x ) * ( 1.0 - ( 0.04 + 0.2 * own ) * ( 1.0 - pressed ) )
        + 0.36 * ( 1.0 - 0.7 * lay.x * lay.x ) * swing;
      fall = clamp( fall, -0.45, 1.52 );
      float askew = ( own - 0.5 ) * ( 1.5 - 1.1 * lay.x * lay.x );
      lay.yz = vec2( lay.y * cos( askew ) - lay.z * sin( askew ), lay.y * sin( askew ) + lay.z * cos( askew ) );
    #else
      vec3 lay = trampled( root, 1.0 );
      float fall = pow( lay.x, 0.8 ) * 1.45;
    #endif
    vec3 rel = mvPosition.xyz - root;
    #ifdef PUSHED_OVER
      // A blade that lies does so on its flat: its foot is turned across the way it lies and
      // spread a little wider, and its tip rests on the short grass pressed down under it. It
      // shows paler, as grass combed flat does.
      float lying = smoothstep( 0.55, 1.25, fall );
      float tip = smoothstep( 0.0, 0.3, position.y );
      vec2 across = vec2( -lay.z, lay.y );
      vec2 foot = mix( rel.xz, across * dot( rel.xz, across ) * 1.7 + lay.yz * dot( rel.xz, lay.yz ) * 0.6, lying );
      rel.xz = mix( foot, rel.xz * ( 1.0 - 0.5 * fall / 1.45 ), tip ) + lay.yz * rel.y * sin( fall );
      rel.y = rel.y * cos( fall ) + ( 0.04 + 0.1 * own ) * lying * tip;
      #if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
        vColor.rgb *= 1.0 + 0.14 * lying;
      #endif
    #else
      rel.xz = rel.xz * ( 1.0 - 0.5 * fall / 1.45 ) + lay.yz * rel.y * sin( fall );
      rel.y *= cos( fall );
    #endif
    mvPosition.xyz = root + rel;
  #endif
  #if ! defined( MANY_CORNERS ) || ! defined( USE_FOG )
    vFoliage = mvPosition.xyz;
  #endif
  vFoliageHeight = position.y;
  mvPosition = modelViewMatrix * mvPosition;
  gl_Position = projectionMatrix * mvPosition;
  #ifdef SWAY_TREES
    // A bough that comes between the camera and the car is left out, rather than filling the picture:
    // whatever is this near is put in front of the camera's near plane, where nothing is drawn.
    if ( isPerspectiveMatrix( projectionMatrix ) && gl_Position.w < ${CLEAR_VIEW.toFixed(1)} ) gl_Position.z = - gl_Position.w - 1.0;
  #endif
`;

/**
 * The back of a leaf or a bough takes the light its front does, as the crown there does, and is only
 * darker: it is not lit as a face turned the other way, which would leave dark bits round a sunlit crown.
 */
const LEAF_BACKS = /* glsl */ `
  #ifdef DOUBLE_SIDED
    normal *= faceDirection;
    diffuseColor.rgb *= gl_FrontFacing ? 1.0 : 0.5;
    faceDirection = 1.0;
  #endif
`;

/**
 * The sun shines through leaves: a crown's far side is no dark lump but glows in the leaves' own
 * colour, deeper than on its sunny side. What has little colour (bark, snow) lets nothing through.
 */
const LEAF_GLOW = /* glsl */ `
  #if defined( SWAY_TREES ) && NUM_DIR_LIGHTS > 0
    float brightest = max( max( diffuseColor.r, diffuseColor.g ), max( diffuseColor.b, 0.001 ) );
    vec3 leafHue = diffuseColor.rgb / brightest;
    float leafy = smoothstep( 0.45, 0.8, 1.0 - min( leafHue.r, min( leafHue.g, leafHue.b ) ) );
    float behind = saturate( 0.3 - 0.7 * dot( normal, directionalLights[ 0 ].direction ) );
    reflectedLight.directDiffuse += directionalLights[ 0 ].color * BRDF_Lambert( diffuseColor.rgb * leafHue ) * leafy * behind * GLOW;
  #endif
`.replace('GLOW', '0.75');

const FOLIAGE_DETAIL = /* glsl */ `
  #ifdef SWAY_TREES
    // Clumps of needles and leaves, and darker low in the crown, where less light gets in.
    float clumps = texture2D( groundDetail, vFoliage.xz / 2.3 + vFoliage.y * 0.37 ).a;
    float tufts = texture2D( groundDetail, vec2( vFoliage.x + vFoliage.z, vFoliage.y ) / 1.7 ).r;
    diffuseColor.rgb *= ( 0.84 + 0.32 * mix( clumps, tufts, 0.5 ) ) * ( 0.8 + 0.2 * smoothstep( 1.0, 7.0, vFoliageHeight ) );
  #else
    #ifdef GROUND_ROOTS
      // The ground's colour at the roots, as it is drawn under grass, and lighter at the tips: less
      // so further off, where the meadow is one colour.
      float tipped = mix( ${(0.28 + UNDER_GRASS).toFixed(2)}, ${UNDER_GRASS.toFixed(2)}, smoothstep( 20.0, 90.0, distance( vFoliage, cameraPosition ) ) );
      diffuseColor.rgb *= ${(1 - UNDER_GRASS).toFixed(2)} + tipped * smoothstep( 0.0, 1.0, vFoliageHeight );
    #else
      // Darker at the roots than at the tips.
      diffuseColor.rgb *= 0.62 + 0.45 * smoothstep( 0.0, 1.0, vFoliageHeight );
    #endif
    // And a little darker when wet.
    diffuseColor.rgb *= 1.0 - 0.04 * wetness;
  #endif
`;
