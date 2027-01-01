// The rock town's sandstone as it is drawn: its shapes come from Blender (models/rocktowers.py, models/rockwalls.py)
// with only the deepest of its beds cut in, and what is finer is drawn on them here. Its beds are level and run through
// a whole rock, thin and thick ones by turns, some worn in further than others; dark streaks run down below them
// where the rain does, and here and there, where a piece has come off not long ago, the stone is ochre.
import * as THREE from 'three';
import { lerp, smoothstep } from '../../core/math.js';
import { detailMap, wetsWithGround } from '../detail.js';
import { terrainHeight } from '../terrain.js';

/** How much of its own colour the stone throws back into its shade: the pale walls of the street light each other. */
const THROWN = 0.085;

const PARS = /* glsl */ `
  uniform sampler2D groundDetail;
  varying vec3 vStone;
  varying vec3 vStoneNormal;
  float stoneTilt = 0.0;
  // The grain on an upright face, a tile of it "size" metres wide and high: seen along one way of the map or the other, and both of them where the face turns.
  vec4 stoneGrain( float side, vec2 size ) {
    return mix( texture2D( groundDetail, vStone.xy / size ), texture2D( groundDetail, vStone.zy / size + 0.37 ), side );
  }
  float stoneChance( float bed ) { return fract( sin( bed * 12.9898 ) * 43758.5453 ); }
  // The beds of a stack each about "tall" metres: how dark the line under the one a point is in is there, and which way the
  // stone turns beside it, up over the edge below and down under the edge above.
  vec2 stoneBeds( float high, float tall, float worn ) {
    float q = high / tall;
    float bed = floor( q );
    float within = q - bed;
    // Each bed ends at a height of its own, so that there are thin ones and thick ones.
    float end = 0.3 + 0.55 * stoneChance( bed );
    float from = within < end ? 0.0 : end;
    float size = within < end ? end : 1.0 - end;
    float own = stoneChance( bed * 2.0 + ( within < end ? 0.3 : 1.3 ) );
    float up = ( within - from ) * tall;
    float down = size * tall - up;
    float deep = smoothstep( 0.25, 0.8, own + worn );
    float blur = fwidth( high ) * 1.2;
    float thick = 0.035 + 0.05 * deep;
    float line = ( 1.0 - smoothstep( thick * 0.4, thick + blur, up ) ) * thick / ( thick + blur );
    float turn = ( 1.0 - smoothstep( 0.0, 0.16 + blur, down ) ) * 0.9 - ( 1.0 - smoothstep( thick, 0.14 + blur, up ) ) * 0.7;
    return vec2( line * deep, turn * deep * 0.16 / ( 0.16 + blur ) );
  }
`;

const DETAIL = /* glsl */ `
  #include <color_fragment>
  {
    vec3 facing = normalize( vStoneNormal );
    float steep = smoothstep( 0.85, 0.55, abs( facing.y ) );
    vec2 sides = facing.xz * facing.xz;
    float side = smoothstep( 0.3, 0.7, sides.x / max( sides.x + sides.y, 0.0001 ) );
    vec4 broad = stoneGrain( side, vec2( 23.0, 31.0 ) );
    vec4 close = stoneGrain( side, vec2( 3.7, 2.1 ) );
    // The beds dip and roll a little, and each runs out somewhere along the face.
    float high = vStone.y + ( broad.r - 0.5 ) * 0.8 + ( close.g - 0.5 ) * 0.14;
    // And they lie close together at one height and far apart at another.
    high += 0.4 * sin( high * 1.1 ) + 0.18 * sin( high * 2.3 + 1.7 );
    float worn = ( texture2D( groundDetail, vec2( ( vStone.x * 0.8 + vStone.z * 0.6 ) / 11.0, vStone.y / 7.0 ) ).g - 0.5 ) * 1.6;
    vec2 fine = stoneBeds( high, 0.62, worn - 0.1 );
    vec2 thick = stoneBeds( high + 3.3, 2.9, worn + 0.1 );
    // Some thick beds are smooth all through, and the thin lines in the others come and go along the face.
    float plain = smoothstep( 0.42, 0.5, stoneChance( floor( ( high + 3.3 ) / 2.9 ) * 3.7 + 0.4 ) );
    float shown = plain * smoothstep( 0.4, 0.58, texture2D( groundDetail, vec2( ( vStone.x * 0.7 - vStone.z * 0.7 ) / 9.0, floor( high / 0.62 ) * 0.173 ) ).r );
    fine *= shown * ( 0.45 + 0.75 * stoneChance( floor( high / 0.62 ) * 1.9 ) );
    float line = max( fine.x * 0.62, thick.x ) * steep;
    stoneTilt = ( fine.y * 0.6 + thick.y ) * steep;
    // No two beds are quite the same colour.
    diffuseColor.rgb *= 1.0 + 0.07 * ( stoneChance( floor( high / 0.62 ) ) - 0.5 ) * steep;
    // Streaks, thin and long, below the edges the water comes over.
    float run = stoneGrain( side, vec2( 6.0, 70.0 ) ).r;
    float streak = smoothstep( 0.54, 0.68, run ) * smoothstep( 0.4, 0.62, broad.g ) * steep;
    diffuseColor.rgb *= 1.0 - vec3( 0.34, 0.35, 0.36 ) * streak;
    // Ochre where a piece came off, with an edge to it.
    float fresh = smoothstep( 0.69, 0.73, broad.b * 0.35 + broad.r * 0.75 + ( close.r - 0.5 ) * 0.12 ) * steep * ( 1.0 - streak );
    diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 1.04, 0.86, 0.62 ), fresh * 0.6 );
    diffuseColor.rgb *= ( 1.0 - 0.52 * line ) * ( 0.9 + 0.2 * close.a );
  }
`;

const TURN = /* glsl */ `
  #include <normal_fragment_maps>
  normal = normalize( normal + ( viewMatrix * vec4( 0.0, - stoneTilt, 0.0, 0.0 ) ).xyz );
`;

/** Draws the stone's beds, streaks and broken places on a material. */
function stone(material) {
  const wetten = material.onBeforeCompile;
  const detail = detailMap();
  material.onBeforeCompile = shader => {
    shader.uniforms.groundDetail = detail;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStone;\nvarying vec3 vStoneNormal;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        {
          vec4 stonePlace = vec4( position, 1.0 );
          vec3 stoneFacing = normal;
          #ifdef USE_INSTANCING
            stonePlace = instanceMatrix * stonePlace;
            stoneFacing = mat3( instanceMatrix ) * stoneFacing;
          #endif
          vStone = ( modelMatrix * stonePlace ).xyz;
          vStoneNormal = mat3( modelMatrix ) * stoneFacing;
        }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('#include <color_fragment>', DETAIL)
      .replace('#include <normal_fragment_maps>', TURN)
      // What the walls across the way throw back, in the stone's own colour and as bright as the day is.
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          reflectedLight.indirectDiffuse += diffuseColor.rgb * directionalLights[ 0 ].color * ${THROWN.toFixed(2)} * ( 1.0 - 0.5 * abs( normalize( vStoneNormal ).y ) );
        #endif`,
      );
    wetten?.call(material, shader);
  };
  return material;
}

/** The sandstone's own material, which gets wet as the other rock does. */
export const sandstoneMaterial = stone(
  wetsWithGround(new THREE.MeshLambertMaterial({ vertexColors: true, name: 'sandstone' }), {
    darken: 0.4,
    gloss: 0.18,
  }),
);

/** The same where it is under cover and stays dry in the rain. */
export const drySandstoneMaterial = stone(
  new THREE.MeshLambertMaterial({ vertexColors: true, name: 'sandstone under cover' }),
);

/** How dark the stone is where it stands in the ground, and how high the damp comes up in it, in metres. */
const DAMP = new THREE.Color(0.25, 0.27, 0.2);
const RISES = 1.9;

/** One mesh of several shapes, each `{ geometry, place, tint }`, standing about `middle`. */
export function stoneMesh(shapes, middle) {
  const sum = count => shapes.reduce((total, { geometry }) => total + count(geometry), 0);
  const total = sum(geometry => geometry.attributes.position.count);
  const [positions, normals, colors] = [0, 1, 2].map(() => new Float32Array(total * 3));
  const index = new (total > 65535 ? Uint32Array : Uint16Array)(
    sum(geometry => geometry.index?.count ?? geometry.attributes.position.count),
  );
  const [point, turned] = [new THREE.Vector3(), new THREE.Matrix3()];
  let [first, at, corner] = [0, 0, 0];
  for (const { geometry, place, tint } of shapes) {
    const { position, normal, color } = geometry.attributes;
    turned.getNormalMatrix(place);
    for (let i = 0; i < position.count; i++, at += 3) {
      point.fromBufferAttribute(position, i).applyMatrix4(place).toArray(positions, at);
      point.fromBufferAttribute(normal, i).applyMatrix3(turned).normalize().toArray(normals, at);
      // Dark and mossy where it comes out of the ground, whatever way the ground slopes there.
      let damp = 0;
      if (position.getY(i) < 9) {
        const x = positions[at] + middle.x;
        const z = positions[at + 2] + middle.z;
        const over = positions[at + 1] + middle.y - terrainHeight(x, z);
        damp = 1 - smoothstep(over - 0.3 * Math.sin(x * 1.7) * Math.sin(z * 1.9), 0.2, RISES);
      }
      colors[at] = color.getX(i) * tint.r * lerp(1, DAMP.r, damp);
      colors[at + 1] = color.getY(i) * tint.g * lerp(1, DAMP.g, damp);
      colors[at + 2] = color.getZ(i) * tint.b * lerp(1, DAMP.b, damp);
    }
    const corners = geometry.index?.count ?? position.count;
    for (let i = 0; i < corners; i++) index[corner++] = first + (geometry.index?.getX(i) ?? i);
    first += position.count;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  const mesh = new THREE.Mesh(geometry, sandstoneMaterial);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
