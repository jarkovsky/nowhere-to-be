// Fine detail drawn over the ground in its shader, so it doesn't look like it was painted
// with a roller: soft blotches in the grass, grain and grit in bare earth, gravel and rock, and
// bands in the rock on steep slopes. It all comes from one small tiling noise texture made
// here, sampled in world space at a few different sizes.
import * as THREE from 'three';
import { createRandom } from '../core/math.js';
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
  materials.set(key, material);
  material.onBeforeCompile = shader => {
    shader.uniforms.groundDetail = groundDetail;
    shader.uniforms.wetness = WETNESS;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vGround;\nvarying vec3 vGroundNormal;\n${VERGE_PARS}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vGround = position;
vGroundNormal = normal;
#ifdef VERGES
  vVerge = verge;
#endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D groundDetail;\nuniform float wetness;\nvarying vec3 vGround;\nvarying vec3 vGroundNormal;\n#ifdef VERGES\n  varying vec4 vVerge;\n#endif',
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat wetGloss = 0.0;\n${GROUND_DETAIL}`)
      .replace('#include <opaque_fragment>', `${GROUND_SHEEN}\n#include <opaque_fragment>`);
  };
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

const GROUND_DETAIL = /* glsl */ `
  {
    vec2 p = vGround.xz;
    float up = normalize( vGroundNormal ).y;
    float away = distance( vGround, cameraPosition );
    // Fine grain only up close, where it can be made out.
    float near = 1.0 - smoothstep( 60.0, 260.0, away );
    float blotch = texture2D( groundDetail, p / 53.0 ).r;
    float grain = texture2D( groundDetail, p / 9.0 ).a;
    // Grit, as small as gravel, from nearer still.
    float grit = texture2D( groundDetail, p / 1.9 ).a;
    // How grassy the ground is comes in the alpha; roads and tracks, which have none, count as bare.
    float grown = 0.0;
    #ifdef USE_COLOR_ALPHA
      grown = vColor.a;
    #endif
    #ifdef VERGES
      // A way gives way to the ground in tufts and crumbs rather than in a blur.
      float ragged = clamp( ( grain - 0.5 ) * 0.8 + ( grit - 0.5 ) * 0.7, - 0.22, 0.22 );
      float left = smoothstep( 0.22, 0.78, vVerge.a + ragged );
      diffuseColor.rgb = mix( vVerge.rgb, diffuseColor.rgb, left );
      grown *= 1.0 - left;
    #endif
    // Under grass the ground is smooth, with only soft blotches; bare earth, gravel and rock have grain.
    float shade = ( blotch - 0.5 ) * 0.14 + ( grain - 0.5 ) * mix( 0.26, 0.05, grown ) * near;
    shade += ( grit - 0.5 ) * 0.14 * ( 1.0 - grown ) * ( 1.0 - smoothstep( 8.0, 34.0, away ) );
    // The grass beyond where its blades are drawn stands in tufts, lit on top and dark between.
    float tufts = smoothstep( 0.3, 0.7, texture2D( groundDetail, p / 37.0 ).a ) - 0.5;
    shade += tufts * 0.17 * grown * smoothstep( 14.0, 60.0, away ) * ( 1.0 - 0.6 * smoothstep( 200.0, 700.0, away ) );
    // Bands in the rock where the ground is steep, roughly level like layers of stone.
    float steep = 1.0 - smoothstep( 0.6, 0.84, up );
    float band = texture2D( groundDetail, vec2( ( p.x - p.y ) / 47.0, vGround.y / 5.0 ) ).g;
    // They fade out further off, where they would only be fine level lines across a whole mountain.
    shade += steep * ( band - 0.5 ) * 0.45 * ( 1.0 - 0.85 * smoothstep( 70.0, 320.0, distance( vGround, cameraPosition ) ) );
    // Far away, larger blotches, and streaks running down the steep slopes like gullies and
    // scree, so the distant hills and mountains have some grain too.
    float far = smoothstep( 150.0, 600.0, away );
    float blotchFar = texture2D( groundDetail, p / 470.0 + 0.17 ).r;
    float gullies = texture2D( groundDetail, vec2( ( p.x - p.y ) / 240.0, vGround.y / 900.0 ) ).r;
    shade += far * ( ( blotchFar - 0.5 ) * 0.2 + steep * ( gullies - 0.5 ) * 0.45 );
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
  // Trees have more corners in the picture than anything else (see shading.js).
  if (!grass) material.defines.MANY_CORNERS = '';
  if (kind === 'meadow') material.defines.GROUND_ROOTS = '';
  if (range) material.defines.GRASS_RANGE = range.toFixed(1);
  if (crop) material.defines.CROP_SPAN = '';
  else materials.set(key, material);
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, crop, trampleUniforms(), { groundDetail, swayTime: SWAY.time, wetness: WETNESS });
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
      mvPosition.xyz *= 1.0 - smoothstep( GRASS_RANGE * 0.72, GRASS_RANGE * 0.97, distance( root.xz, cameraPosition.xz ) );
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
    vec3 lay = trampled( root, 1.0 );
    float fall = pow( lay.x, 0.8 ) * 1.45;
    vec3 rel = mvPosition.xyz - root;
    rel.xz = rel.xz * ( 1.0 - 0.5 * fall / 1.45 ) + lay.yz * rel.y * sin( fall );
    rel.y *= cos( fall );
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
