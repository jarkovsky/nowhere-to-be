// What the shaders hand on from a shape's corners to the dots of the picture between them. Three.js
// hands on a good deal that says the same thing in different ways: where the point is as the camera
// sees it, where it is in the sun's shadow map, how deep in the haze it is. The graphics chip writes
// all of it to memory for every corner in the picture and reads it back for every dot, sixty times a
// second. A wood has more corners in it than dots to show for them: so for a material defined to have
// MANY_CORNERS only the way from the camera to the point is handed on (`vFogOffset`, see sky.js), and
// the rest is worked out from it for each dot. For everything else, the ground and the mountains above
// all, which have few corners and fill the picture, handing it on costs less.
//
// The light in the shade is here too, as it is worked out where the sun's is: see SHADE.
import * as THREE from 'three';
import './shadows.js';
import './sky.js';
import './tones.js';

/** `text` with `from` changed to `to`, which must be in it. */
function changed(text, from, to) {
  if (!text.includes(from)) throw new Error(`Not in three.js's shaders: ${from}`);
  return text.replace(from, to);
}

const { ShaderChunk, ShaderLib } = THREE;
const LEAN = 'defined( MANY_CORNERS ) && defined( USE_FOG )';
const others = text => `#if ! ( ${LEAN} )\n\t${text}\n#endif\n`;
const either = (lean, text) => `#if ${LEAN}\n\t${lean}\n#else\n\t${text}\n#endif\n`;

// Where the point is as the camera sees it, which the slope of a face drawn flat is worked out from.
const HANDED_ON = 'varying vec3 vViewPosition;';
const AS_SEEN = 'vViewPosition = - mvPosition.xyz;';
for (const kind of ['lambert', 'phong']) {
  const shader = ShaderLib[kind];
  shader.vertexShader = changed(shader.vertexShader, HANDED_ON, `\n${others(HANDED_ON)}`);
  shader.vertexShader = changed(shader.vertexShader, AS_SEEN, `\n${others(AS_SEEN)}`);
  shader.fragmentShader = changed(
    shader.fragmentShader,
    'void main() {',
    `void main() {\n#if ${LEAN}\n\tvViewPosition = - ( viewMatrix * vec4( vFogOffset, 0.0 ) ).xyz;\n#endif`,
  );
  const pars = `lights_${kind}_pars_fragment`;
  ShaderChunk[pars] = changed(ShaderChunk[pars], HANDED_ON, `\n${either('vec3 vViewPosition;', HANDED_ON)}`);
}

// Where it is in the sun's shadow map, a little out along the way the surface faces, so that it isn't in its own shadow.
const IN_SHADOW_MAP = 'varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];';
const PLACED = 'vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;';
ShaderChunk.shadowmap_pars_vertex = changed(
  ShaderChunk.shadowmap_pars_vertex,
  IN_SHADOW_MAP,
  `\n${others(IN_SHADOW_MAP)}`,
);
ShaderChunk.shadowmap_vertex = changed(ShaderChunk.shadowmap_vertex, PLACED, `\n${others(PLACED)}`);
ShaderChunk.shadowmap_pars_fragment = changed(
  ShaderChunk.shadowmap_pars_fragment,
  IN_SHADOW_MAP,
  `\n${either(
    /* glsl */ `uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		vec4 inShadowMap( mat4 shadowMatrix, float normalBias, vec3 normal ) {
			vec3 outward = ( vec4( normal, 0.0 ) * viewMatrix ).xyz;
			return shadowMatrix * vec4( cameraPosition + vFogOffset + outward * normalBias, 1.0 );
		}`,
    IN_SHADOW_MAP,
  )}`,
);
ShaderChunk.lights_fragment_begin = changed(
  ShaderChunk.lights_fragment_begin,
  'vDirectionalShadowCoord[ i ]',
  'IN_SHADOW_MAP( UNROLLED_LOOP_INDEX )',
);
ShaderChunk.shadowmap_pars_fragment += /* glsl */ `
#if ! ( ${LEAN} )
	#define IN_SHADOW_MAP( i ) vDirectionalShadowCoord[ i ]
#elif defined( DOUBLE_SIDED )
	// The normal of a sheet seen from behind has been turned to the camera: this turns it back to its own.
	#define IN_SHADOW_MAP( i ) inShadowMap( directionalShadowMatrix[ i ], directionalLightShadow.shadowNormalBias, faceDirection * geometryNormal )
#else
	#define IN_SHADOW_MAP( i ) inShadowMap( directionalShadowMatrix[ i ], directionalLightShadow.shadowNormalBias, geometryNormal )
#endif
`;

/**
 * The light in the shade. Where the sun does not reach, in a shadow or on a face turned from it, a
 * thing is lit by the sky alone, and its own colour would only go darker and duller there: a golden
 * field in shadow is brown. So the shade has a light of its own, blue-violet by day and a deep blue
 * at dusk, which a thing takes up partly whatever colour it is, as if it were greyer than it is.
 * `light` is that light's red, green and blue, and how much of it falls everywhere, sunlit or not:
 * none by day and all of it at night, when the whole land is in the shade and what the lamps light
 * is all that keeps its colour. One array, shared by every lit material (see HAZE in sky.js).
 */
export const SHADE = { light: new Float32Array(4) };

/** The colour of that light on a clear day, for the atmosphere and for what is lit on its own, away from the world. */
export const SHADE_DAY = '#97a3da';

/** How much of its own colour a thing loses in the shade's light: by day, and at night. */
const GREYED = [0.1, 0.34];
/**
 * A face is out of the shade once it has this share of the sun's light, straight on being all of it:
 * low enough that level ground is, when the sun is low, and keeps its gold at sunset.
 */
const SUNLIT = 0.4;

for (const shader of Object.values(ShaderLib)) {
  if (shader.uniforms.ambientLightColor) shader.uniforms.shadeLight = { value: SHADE.light };
}
ShaderChunk.lights_pars_begin += '\nuniform vec4 shadeLight;\n';

const SUN_HERE = 'getDirectionalLightInfo( directionalLight, directLight );';
const SHADOWED = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]';
/** A face turned from the sun is in the shade anyway, so the shadow maps aren't read for it. */
const FACING = 'directLight.visible && receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0';
const LIT =
  'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
{
  // The sun's part of the chunk: how much of the sun reaches the point is kept, and the shade's light added after its own.
  const [before, sun] = ShaderChunk.lights_fragment_begin.split(SUN_HERE);
  if (sun === undefined) throw new Error(`Not in three.js's shaders: ${SUN_HERE}`);
  ShaderChunk.lights_fragment_begin =
    changed(before, 'IncidentLight directLight;', 'IncidentLight directLight;\nfloat sunOpen = 1.0;') +
    SUN_HERE +
    changed(
      changed(
        sun,
        SHADOWED,
        SHADOWED.replace('*=', '*= sunOpen =').replace('directLight.visible && receiveShadow', FACING),
      ),
      LIT,
      /* glsl */ `${LIT}
		{
			float shaded = 1.0 - saturate( sunOpen * dot( geometryNormal, directLight.direction ) / ${SUNLIT.toFixed(2)} );
			shaded = mix( shaded, 1.0, shadeLight.a );
			vec3 own = material.diffuseColor;
			vec3 greyed = mix( own, vec3( dot( own, vec3( 0.3, 0.59, 0.11 ) ) ), mix( ${GREYED[0].toFixed(2)}, ${GREYED[1].toFixed(2)}, shadeLight.a ) );
			reflectedLight.indirectDiffuse += shadeLight.rgb * shaded * BRDF_Lambert( greyed );
		}`,
    );
}
