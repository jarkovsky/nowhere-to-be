// The light in the windows at night. A lit pane is part of its building's own mesh: each of its
// corners carries a number (`glow`) that says how brightly it shines and how early in the dusk it
// comes on, and one value shared by every building says how far the night has come. So no
// building needs a second mesh, or anything done each frame, to light its windows.
import * as THREE from 'three';
import { WINDOW_GLOW, setGlow } from './glow.js';
import { GLOW_PARS } from './shades.js';

/** The colour of the light (red, green, blue), and how far the night has come, from 0 to 1. */
export const WINDOW_LIGHT = { value: new THREE.Vector4(1.2, 0.5, 0.06, 0) };

/** How many turns the panes come on in as it gets dark, one after another. */
export const WINDOW_TURNS = 4;

/**
 * The number a lit pane's corners carry: how bright it is, from 0 to 1, and which `turn` it comes
 * on in (0 is the first, WINDOW_TURNS - 1 the last). 0 is a pane that stays dark.
 */
export const glowOf = (bright, turn = 0) => (bright > 0 ? turn + 0.1 + Math.min(1, bright) * 0.8 : 0);

const lightPanes = shader => {
  shader.uniforms.windowLight = WINDOW_LIGHT;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${GLOW_PARS}\nvarying float vGlow;`)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvGlow = glowHere();');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec4 windowLight;\nvarying float vGlow;')
    .replace(
      '#include <emissivemap_fragment>',
      /* glsl */ `#include <emissivemap_fragment>
	float windowTurn = floor( vGlow );
	float windowOn = smoothstep( 0.34 + windowTurn * 0.07, 0.46 + windowTurn * 0.07, windowLight.w );
	// A pane that is lit shows its own light and hardly any of what falls on it.
	diffuseColor.rgb *= 1.0 - 0.85 * windowOn * step( 0.05, vGlow );
	totalEmissiveRadiance += windowLight.rgb * ( max( vGlow - windowTurn - 0.1, 0.0 ) * 1.25 * windowOn );`,
    );
};

/** What the buildings with lit panes are drawn with: as everything else built of parts, and the light of the panes at night. */
export const windowMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
windowMaterial.onBeforeCompile = lightPanes;
// Nothing in that asks where a corner is (see packing.js).
windowMaterial.userData.packs = true;

/** The same for a building that has a model's parts in it, lit by the normals they carry (see smoothColorMaterial in build.js). */
export const smoothWindowMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, name: 'models with windows' });
smoothWindowMaterial.onBeforeCompile = lightPanes;
smoothWindowMaterial.userData.packs = true;

/** Sets how far the night has come, from 0 (day) to 1, for every lit pane at once. */
export function setWindowNight(night) {
  WINDOW_LIGHT.value.w = night;
  // The soft glow round them comes up once the last of them are on.
  setGlow(WINDOW_GLOW, THREE.MathUtils.smoothstep(night, 0.55, 0.85) * 1.7);
}
